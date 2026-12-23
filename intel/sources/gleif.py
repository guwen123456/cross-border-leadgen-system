import urllib.parse

from intel.clock import utc_now
from intel.http_client import fetch_json
from intel.geo import normalize_country

GLEIF_SEARCH = "https://api.gleif.org/api/v1/lei-records"


def search_legal_name(name, page_size=5):
    if not name:
        return []
    url = GLEIF_SEARCH + "?" + urllib.parse.urlencode(
        {
            "filter[entity.legalName]": name,
            "page[size]": str(page_size),
        }
    )
    result = fetch_json(url, headers={"Accept": "application/vnd.api+json"})
    fetched_at = utc_now()
    records = []
    for item in result["json"].get("data") or []:
        attrs = item.get("attributes") or {}
        entity = attrs.get("entity") or {}
        legal_name = ((entity.get("legalName") or {}).get("name")) or entity.get("legalName")
        address = entity.get("legalAddress") or {}
        country = normalize_country(address.get("country"))
        lei = item.get("id")
        records.append(
            {
                "lei": lei,
                "legal_name": legal_name,
                "country_code": country,
                "city": address.get("city"),
                "status": ((entity.get("status") or "") if isinstance(entity.get("status"), str) else None),
                "source_url": f"https://search.gleif.org/#/record/{lei}" if lei else "https://search.gleif.org/",
                "api_url": f"https://api.gleif.org/api/v1/lei-records/{lei}" if lei else url,
                "published_at": ((attrs.get("registration") or {}).get("lastUpdateDate")),
                "fetched_at": fetched_at,
            }
        )
    return records
