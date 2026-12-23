import json
import re

from intel.clock import utc_now
from intel.config import CACHE_DIR
from intel.http_client import fetch, fetch_json

TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"
SUBMISSIONS_URL = "https://data.sec.gov/submissions/CIK{cik}.json"


def _normalize(name):
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())


def load_tickers():
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache = CACHE_DIR / "sec_company_tickers.json"
    if cache.exists() and cache.stat().st_size > 1000:
        return json.loads(cache.read_text(encoding="utf-8"))
    result = fetch(TICKERS_URL, headers={"Accept": "application/json"})
    cache.write_bytes(result["body"])
    return json.loads(result["body"].decode("utf-8"))


def find_cik(company_name):
    needle = _normalize(company_name)
    if not needle:
        return None
    tickers = load_tickers()
    exact = None
    partial = None
    for row in tickers.values():
        title = row.get("title") or ""
        normalized = _normalize(title)
        if normalized == needle:
            exact = row
            break
        if needle in normalized or normalized in needle:
            partial = partial or row
    match = exact or partial
    if not match:
        return None
    cik = str(match.get("cik_str")).zfill(10)
    return {
        "cik": cik,
        "title": match.get("title"),
        "ticker": match.get("ticker"),
        "source_url": TICKERS_URL,
    }


def company_submissions(cik):
    url = SUBMISSIONS_URL.format(cik=str(cik).zfill(10))
    result = fetch_json(url, headers={"Accept": "application/json"})
    data = result["json"]
    recent = (data.get("filings") or {}).get("recent") or {}
    filings = []
    forms = recent.get("form") or []
    for idx, form in enumerate(forms[:8]):
        accession = (recent.get("accessionNumber") or [None])[idx]
        filed = (recent.get("filingDate") or [None])[idx]
        primary = (recent.get("primaryDocument") or [None])[idx]
        filing_url = None
        if accession and primary:
            acc = accession.replace("-", "")
            filing_url = (
                f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{acc}/{primary}"
            )
        filings.append(
            {
                "form": form,
                "filed_at": filed,
                "accession": accession,
                "source_url": filing_url,
            }
        )
    return {
        "cik": str(cik).zfill(10),
        "name": data.get("name"),
        "tickers": data.get("tickers") or [],
        "exchanges": data.get("exchanges") or [],
        "sic": data.get("sic"),
        "sic_description": data.get("sicDescription"),
        "website": None,
        "filings": filings,
        "source_url": url,
        "fetched_at": utc_now(),
        "published_at": filings[0]["filed_at"] if filings else None,
    }
