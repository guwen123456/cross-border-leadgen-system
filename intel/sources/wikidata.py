import urllib.parse

from intel.clock import utc_now
from intel.config import WIKIDATA_LIMIT
from intel.geo import normalize_country, parse_wkt_point
from intel.http_client import fetch_json

SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
CLASS_ELECTRONICS_STORE_CHAIN = "Q76214980"
INDUSTRY_CONSUMER_ELECTRONICS = "Q73768396"


def _sparql(query):
    url = SPARQL_ENDPOINT + "?" + urllib.parse.urlencode({"query": query, "format": "json"})
    result = fetch_json(
        url,
        headers={
            "Accept": "application/sparql-results+json",
            "User-Agent": "CrossBorderLeadgenSystem research contact 2671329805@qq.com",
        },
        timeout=60,
    )
    return result["json"]["results"]["bindings"]


def _val(row, key):
    item = row.get(key) or {}
    return item.get("value")


def _qid(uri):
    if not uri:
        return None
    return uri.rsplit("/", 1)[-1]


def _company_query(where_clause, limit):
    return f"""
    SELECT DISTINCT ?item ?itemLabel ?itemDescription ?website ?countryLabel ?iso ?coord WHERE {{
      {where_clause}
      ?item wdt:P856 ?website .
      FILTER NOT EXISTS {{ ?item wdt:P576 ?dissolved }}
      OPTIONAL {{ ?item wdt:P17 ?country . OPTIONAL {{ ?country wdt:P297 ?iso }} }}
      OPTIONAL {{ ?item wdt:P625 ?coord }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }} LIMIT {int(limit)}
    """


def collect_companies(limit=WIKIDATA_LIMIT):
    rows = []
    errors = []
    queries = [
        _company_query(f"?item wdt:P31 wd:{CLASS_ELECTRONICS_STORE_CHAIN} .", limit),
    ]
    for query in queries:
        try:
            rows.extend(_sparql(query))
        except Exception as exc:
            errors.append(str(exc))
    if not rows and errors:
        raise RuntimeError("; ".join(errors))
    fetched_at = utc_now()
    companies = {}
    for row in rows:
        qid = _qid(_val(row, "item"))
        if not qid:
            continue
        website = _val(row, "website")
        iso2 = normalize_country(_val(row, "iso"))
        point = parse_wkt_point(_val(row, "coord"))
        record = companies.get(qid) or {
            "id": f"wikidata:{qid}",
            "qid": qid,
            "kind": "company",
            "name": _val(row, "itemLabel") or qid,
            "description": _val(row, "itemDescription"),
            "website": website,
            "country_code": iso2,
            "country_name": _val(row, "countryLabel"),
            "lat": point["lat"] if point else None,
            "lng": point["lng"] if point else None,
            "location_precision": "hq" if point else None,
            "source_url": f"https://www.wikidata.org/wiki/{qid}",
            "fetched_at": fetched_at,
        }
        if website and not record.get("website"):
            record["website"] = website
        if iso2 and not record.get("country_code"):
            record["country_code"] = iso2
            record["country_name"] = _val(row, "countryLabel")
        if point and record.get("lat") is None:
            record["lat"] = point["lat"]
            record["lng"] = point["lng"]
            record["location_precision"] = "hq"
        companies[qid] = record
    records = list(companies.values())
    _fill_hq_coordinates(records)
    return records


def _fill_hq_coordinates(records):
    missing = [r for r in records if r.get("lat") is None]
    if not missing:
        return
    qids = [r["qid"] for r in missing[:60]]
    values = " ".join(f"wd:{qid}" for qid in qids)
    query = f"""
    SELECT ?item ?coord WHERE {{
      VALUES ?item {{ {values} }}
      OPTIONAL {{ ?item wdt:P625 ?coord }}
      OPTIONAL {{ ?item wdt:P159 ?hq . ?hq wdt:P625 ?coord }}
    }}
    """
    try:
        rows = _sparql(query)
    except Exception:
        return
    by_qid = {}
    for row in rows:
        qid = _qid(_val(row, "item"))
        point = parse_wkt_point(_val(row, "coord"))
        if qid and point and qid not in by_qid:
            by_qid[qid] = point
    for record in records:
        point = by_qid.get(record["qid"])
        if point and record.get("lat") is None:
            record["lat"] = point["lat"]
            record["lng"] = point["lng"]
            record["location_precision"] = "hq"
            record["location_source_url"] = record["source_url"]


def entity_details(qid):
    url = f"https://www.wikidata.org/wiki/Special:EntityData/{qid}.json"
    result = fetch_json(url, timeout=40)
    entity = (result["json"].get("entities") or {}).get(qid) or {}
    return {
        "qid": qid,
        "source_url": f"https://www.wikidata.org/wiki/{qid}",
        "modified": entity.get("modified"),
        "raw": entity,
        "fetched_at": utc_now(),
    }
