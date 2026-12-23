#!/usr/bin/env python3
"""Command-center HTTP server for public-source intelligence."""

import json
import mimetypes
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from intel.config import PRODUCT_SCOUT_DIR, WEB_DIR
from intel.db import connect, latest_runs
from intel.ingest import ingest_all
from intel.investigate import investigate
from intel.nlp import handle_command
from intel.outreach import generate_draft
from intel.query import catalog_counts, get_entity, list_entities, list_signals
from intel.recommend import daily_recommendations

HOST = "127.0.0.1"
PORT = 8080


def json_bytes(payload, status=200):
    body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    return status, body, "application/json; charset=utf-8"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), format % args))

    def _send(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        query = parse_qs(parsed.query)
        if path.startswith("/api/"):
            self._handle_api("GET", path, query, None)
            return
        if path.startswith("/picklens"):
            self._serve_picklens(path)
            return
        self._serve_web(path)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if not path.startswith("/api/"):
            self._send(*json_bytes({"error": "not found"}, 404))
            return
        try:
            payload = self._read_json()
        except json.JSONDecodeError:
            self._send(*json_bytes({"error": "invalid json"}, 400))
            return
        self._handle_api("POST", path, parse_qs(parsed.query), payload)

    def _handle_api(self, method, path, query, payload):
        conn = connect()
        try:
            if method == "GET" and path == "/api/health":
                self._send(*json_bytes({"ok": True, "service": "intel-command"}))
                return
            if method == "GET" and path == "/api/status":
                counts = catalog_counts(conn)
                self._send(
                    *json_bytes(
                        {
                            "counts": counts,
                            "runs": latest_runs(conn),
                            "empty": counts["entities"] == 0,
                            "disclaimer": "界面只展示已采集的公开事实。没有数据时显示暂无数据。",
                        }
                    )
                )
                return
            if method == "GET" and path == "/api/entities":
                country = (query.get("country") or [None])[0]
                q = (query.get("q") or [None])[0]
                kind = (query.get("kind") or [None])[0]
                self._send(*json_bytes({"items": list_entities(conn, country, q, kind)}))
                return
            if method == "GET" and path.startswith("/api/entities/"):
                entity_id = path[len("/api/entities/") :]
                detail = get_entity(conn, entity_id)
                if not detail:
                    self._send(*json_bytes({"error": "暂无数据"}, 404))
                    return
                self._send(*json_bytes(detail))
                return
            if method == "GET" and path == "/api/signals":
                open_only = (query.get("open") or ["0"])[0] in ("1", "true", "yes")
                self._send(*json_bytes({"items": list_signals(conn, open_only=open_only)}))
                return
            if method == "GET" and path == "/api/recommendations":
                self._send(*json_bytes(daily_recommendations(conn)))
                return
            if method == "POST" and path == "/api/ingest":
                self._send(*json_bytes(ingest_all(conn)))
                return
            if method == "POST" and path.startswith("/api/entities/") and path.endswith("/investigate"):
                entity_id = path[len("/api/entities/") : -len("/investigate")]
                result = investigate(conn, entity_id)
                if not result:
                    self._send(*json_bytes({"error": "暂无数据"}, 404))
                    return
                self._send(*json_bytes({"investigation": result, "entity": get_entity(conn, entity_id)}))
                return
            if method == "POST" and path == "/api/outreach":
                entity_id = (payload or {}).get("entity_id")
                if not entity_id:
                    self._send(*json_bytes({"ok": False, "error": "缺少 entity_id"}, 400))
                    return
                self._send(*json_bytes(generate_draft(conn, entity_id)))
                return
            if method == "POST" and path == "/api/command":
                text = (payload or {}).get("text") or ""
                self._send(*json_bytes(handle_command(conn, text)))
                return
            self._send(*json_bytes({"error": "not found"}, 404))
        except Exception as exc:
            self._send(*json_bytes({"error": str(exc)}, 500))
        finally:
            conn.close()

    def _serve_file(self, file_path):
        if not file_path.exists() or not file_path.is_file():
            self._send(*json_bytes({"error": "not found"}, 404))
            return
        content_type = mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
        if file_path.suffix == ".js":
            content_type = "application/javascript; charset=utf-8"
        elif file_path.suffix == ".css":
            content_type = "text/css; charset=utf-8"
        elif file_path.suffix == ".html":
            content_type = "text/html; charset=utf-8"
        elif file_path.suffix == ".geojson" or file_path.suffix == ".json":
            content_type = "application/json; charset=utf-8"
        body = file_path.read_bytes()
        self._send(200, body, content_type)

    def _serve_web(self, path):
        relative = "index.html" if path in ("", "/") else path.lstrip("/")
        target = (WEB_DIR / relative).resolve()
        if WEB_DIR.resolve() not in target.parents and target != WEB_DIR.resolve():
            self._send(*json_bytes({"error": "not found"}, 404))
            return
        if target.is_dir():
            target = target / "index.html"
        self._serve_file(target)

    def _serve_picklens(self, path):
        relative = "index.html" if path in ("/picklens", "/picklens/") else path[len("/picklens/") :]
        target = (PRODUCT_SCOUT_DIR / relative).resolve()
        if PRODUCT_SCOUT_DIR.resolve() not in target.parents and target != PRODUCT_SCOUT_DIR.resolve():
            self._send(*json_bytes({"error": "not found"}, 404))
            return
        self._serve_file(target)


def main():
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"intel command center on http://{HOST}:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
