import json
import sqlite3
from pathlib import Path

from intel.clock import utc_now
from intel.config import DATA_DIR, DB_PATH

SCHEMA = """
CREATE TABLE IF NOT EXISTS ingest_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    status TEXT NOT NULL,
    records INTEGER DEFAULT 0,
    error TEXT
);

CREATE TABLE IF NOT EXISTS entities (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    country_code TEXT,
    country_name TEXT,
    website TEXT,
    lat REAL,
    lng REAL,
    location_precision TEXT,
    location_source_url TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS facts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_id TEXT NOT NULL,
    field TEXT NOT NULL,
    value TEXT,
    kind TEXT NOT NULL,
    source_name TEXT NOT NULL,
    source_url TEXT,
    published_at TEXT,
    fetched_at TEXT NOT NULL,
    excerpt TEXT,
    UNIQUE(entity_id, field, source_url, value)
);

CREATE TABLE IF NOT EXISTS signals (
    id TEXT PRIMARY KEY,
    entity_id TEXT NOT NULL,
    signal_type TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    published_at TEXT,
    deadline_at TEXT,
    fetched_at TEXT NOT NULL,
    extra_json TEXT
);

CREATE TABLE IF NOT EXISTS drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_id TEXT NOT NULL,
    subject TEXT,
    body TEXT NOT NULL,
    hook TEXT,
    hook_source_url TEXT,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL
);
"""


def connect(path=None):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    db_path = Path(path) if path else DB_PATH
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    return conn


def row_to_dict(row):
    return dict(row) if row is not None else None


def upsert_entity(conn, entity):
    entity = dict(entity)
    entity.setdefault("updated_at", utc_now())
    entity.setdefault("country_code", None)
    entity.setdefault("country_name", None)
    entity.setdefault("website", None)
    entity.setdefault("lat", None)
    entity.setdefault("lng", None)
    entity.setdefault("location_precision", None)
    entity.setdefault("location_source_url", None)
    conn.execute(
        """
        INSERT INTO entities (
            id, kind, name, country_code, country_name, website,
            lat, lng, location_precision, location_source_url, updated_at
        ) VALUES (
            :id, :kind, :name, :country_code, :country_name, :website,
            :lat, :lng, :location_precision, :location_source_url, :updated_at
        )
        ON CONFLICT(id) DO UPDATE SET
            kind=excluded.kind,
            name=excluded.name,
            country_code=COALESCE(excluded.country_code, entities.country_code),
            country_name=COALESCE(excluded.country_name, entities.country_name),
            website=COALESCE(excluded.website, entities.website),
            lat=COALESCE(excluded.lat, entities.lat),
            lng=COALESCE(excluded.lng, entities.lng),
            location_precision=COALESCE(excluded.location_precision, entities.location_precision),
            location_source_url=COALESCE(excluded.location_source_url, entities.location_source_url),
            updated_at=excluded.updated_at
        """,
        entity,
    )


def add_fact(conn, fact):
    payload = {
        "entity_id": fact["entity_id"],
        "field": fact["field"],
        "value": fact.get("value"),
        "kind": fact.get("kind") or "fact",
        "source_name": fact["source_name"],
        "source_url": fact.get("source_url"),
        "published_at": fact.get("published_at"),
        "fetched_at": fact.get("fetched_at") or utc_now(),
        "excerpt": fact.get("excerpt"),
    }
    conn.execute(
        """
        INSERT OR IGNORE INTO facts (
            entity_id, field, value, kind, source_name, source_url,
            published_at, fetched_at, excerpt
        ) VALUES (
            :entity_id, :field, :value, :kind, :source_name, :source_url,
            :published_at, :fetched_at, :excerpt
        )
        """,
        payload,
    )


def upsert_signal(conn, signal):
    extra = signal.get("extra")
    conn.execute(
        """
        INSERT INTO signals (
            id, entity_id, signal_type, title, summary, source_name, source_url,
            published_at, deadline_at, fetched_at, extra_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            title=excluded.title,
            summary=excluded.summary,
            published_at=excluded.published_at,
            deadline_at=excluded.deadline_at,
            fetched_at=excluded.fetched_at,
            extra_json=excluded.extra_json
        """,
        (
            signal["id"],
            signal["entity_id"],
            signal["signal_type"],
            signal["title"],
            signal.get("summary"),
            signal["source_name"],
            signal["source_url"],
            signal.get("published_at"),
            signal.get("deadline_at"),
            signal.get("fetched_at") or utc_now(),
            json.dumps(extra, ensure_ascii=False) if extra is not None else None,
        ),
    )


def start_run(conn, source):
    cur = conn.execute(
        "INSERT INTO ingest_runs (source, started_at, status) VALUES (?, ?, ?)",
        (source, utc_now(), "running"),
    )
    conn.commit()
    return cur.lastrowid


def finish_run(conn, run_id, status, records=0, error=None):
    conn.execute(
        """
        UPDATE ingest_runs
        SET finished_at=?, status=?, records=?, error=?
        WHERE id=?
        """,
        (utc_now(), status, records, error, run_id),
    )
    conn.commit()


def latest_runs(conn):
    rows = conn.execute(
        """
        SELECT r.* FROM ingest_runs r
        JOIN (
            SELECT source, MAX(id) AS id FROM ingest_runs GROUP BY source
        ) latest ON latest.id = r.id
        ORDER BY r.source
        """
    ).fetchall()
    return [row_to_dict(r) for r in rows]
