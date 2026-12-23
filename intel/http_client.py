import json
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

from intel.config import HTTP_TIMEOUT, USER_AGENT

_CTX = ssl.create_default_context()


class FetchError(Exception):
    def __init__(self, url, message, status=None):
        super().__init__(message)
        self.url = url
        self.status = status


def fetch(url, data=None, headers=None, timeout=HTTP_TIMEOUT, retries=2):
    req_headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/html;q=0.8, */*;q=0.5",
    }
    if headers:
        req_headers.update(headers)
    last_error = None
    for attempt in range(retries + 1):
        request = urllib.request.Request(url, data=data, headers=req_headers)
        try:
            with urllib.request.urlopen(request, timeout=timeout, context=_CTX) as response:
                body = response.read()
                return {
                    "url": response.geturl() or url,
                    "status": response.status,
                    "headers": dict(response.headers),
                    "body": body,
                }
        except urllib.error.HTTPError as exc:
            last_error = FetchError(url, f"HTTP {exc.code} for {url}", status=exc.code)
            if exc.code in (429, 500, 502, 503, 504) and attempt < retries:
                time.sleep(1.2 * (attempt + 1))
                continue
            raise last_error
        except Exception as exc:
            last_error = FetchError(url, f"{type(exc).__name__}: {exc}")
            if attempt < retries:
                time.sleep(1.0 * (attempt + 1))
                continue
            raise last_error
    raise last_error


def fetch_json(url, data=None, headers=None, timeout=HTTP_TIMEOUT):
    result = fetch(url, data=data, headers=headers, timeout=timeout)
    try:
        payload = json.loads(result["body"].decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise FetchError(url, f"Invalid JSON from {url}: {exc}")
    result["json"] = payload
    return result


def encode_query(params):
    return urllib.parse.urlencode(params, doseq=True)
