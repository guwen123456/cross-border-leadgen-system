import json
import re
from datetime import datetime, timedelta, timezone

from intel.clock import utc_now
from intel.config import TED_LIMIT, TED_LOOKBACK_DAYS
from intel.geo import normalize_country
from intel.http_client import fetch_json

TED_SEARCH = "https://api.ted.europa.eu/v3/notices/search"

# Audio / headphone / sound-equipment CPV codes used by EU public procurement.
AUDIO_CPV = [
    "32340000",
    "32341000",
    "32342000",
    "32342100",
    "32342200",
    "32342300",
    "32342400",
    "32342410",
    "32342420",
    "32351000",
    "32351300",
]


def _pick_text(value):
    if value is None:
        return None
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, list):
        for item in value:
            text = _pick_text(item)
            if text:
                return text
        return None
    if isinstance(value, dict):
        for key in ("eng", "ENG", "en"):
            if key in value:
                text = _pick_text(value[key])
                if text:
                    return text
        for item in value.values():
            text = _pick_text(item)
            if text:
                return text
    return None


def clean_buyer_name(name):
    text = (name or "").strip()
    markers = (
        "anglická verzia názvu je:",
        "english version of the name:",
        "english name:",
        "nom anglais :",
        "nome inglese:",
    )
    lowered = text.lower()
    for marker in markers:
        idx = lowered.find(marker)
        if idx >= 0:
            before = text[:idx].strip(" ,;:-")
            after = text[idx + len(marker):].strip(" ,;:-")
            return before or after or text
    return text


def _slug(text):
    cleaned = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return cleaned[:60] or "buyer"


def collect_notices(limit=TED_LIMIT, lookback_days=TED_LOOKBACK_DAYS):
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=lookback_days)
    cpv_clause = " OR ".join(f"classification-cpv={code}" for code in AUDIO_CPV)
    query = (
        f"publication-date = ({start.strftime('%Y%m%d')} <> {end.strftime('%Y%m%d')}) "
        f"AND ({cpv_clause}) SORT BY publication-date DESC"
    )
    payload = {
        "query": query,
        "fields": [
            "publication-number",
            "publication-date",
            "notice-title",
            "buyer-name",
            "buyer-country",
            "organisation-country-buyer",
            "classification-cpv",
            "deadline-receipt-tender-date-lot",
        ],
        "page": 1,
        "limit": min(int(limit), 100),
        "scope": "ALL",
        "paginationMode": "PAGE_NUMBER",
    }
    result = fetch_json(
        TED_SEARCH,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        timeout=50,
    )
    fetched_at = utc_now()
    notices = []
    for item in result["json"].get("notices") or []:
        number = item.get("publication-number")
        buyer = clean_buyer_name(_pick_text(item.get("buyer-name")))
        title = _pick_text(item.get("notice-title"))
        if not number or not buyer or not title:
            continue
        country = normalize_country(
            _pick_text(item.get("organisation-country-buyer"))
            or _pick_text(item.get("buyer-country"))
        )
        html_url = f"https://ted.europa.eu/en/notice/{number}"
        links = item.get("links") or {}
        html_links = ((links.get("html") or {}).get("ENG")
                      or (links.get("htmlDirect") or {}).get("ENG"))
        if html_links:
            html_url = html_links
        deadline = _pick_text(item.get("deadline-receipt-tender-date-lot"))
        published = _pick_text(item.get("publication-date"))
        cpv = item.get("classification-cpv") or []
        notices.append(
            {
                "id": f"ted:{number}",
                "publication_number": number,
                "buyer_name": buyer,
                "buyer_id": f"ted-buyer:{country or 'XX'}:{_slug(buyer)}",
                "country_code": country,
                "title": title,
                "published_at": published,
                "deadline_at": deadline,
                "cpv": cpv,
                "source_url": html_url,
                "xml_url": ((links.get("xml") or {}).get("MUL")),
                "fetched_at": fetched_at,
            }
        )
    return {
        "query": query,
        "total": result["json"].get("totalNoticeCount"),
        "notices": notices,
        "fetched_at": fetched_at,
        "source_url": "https://ted.europa.eu/",
    }
