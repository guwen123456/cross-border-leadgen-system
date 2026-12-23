from intel.clock import utc_now
from intel.db import add_fact, finish_run, start_run, upsert_entity, upsert_signal
from intel.geo import country_centroid, normalize_country
from intel.sources import ted, wikidata


def _place_entity(entity):
    iso2 = normalize_country(entity.get("country_code"))
    entity["country_code"] = iso2
    if entity.get("lat") is not None and entity.get("lng") is not None:
        entity.setdefault("location_precision", "hq")
        entity.setdefault("location_source_url", entity.get("source_url"))
        return entity
    centroid = country_centroid(iso2) if iso2 else None
    if centroid:
        entity["lat"] = centroid["lat"]
        entity["lng"] = centroid["lng"]
        entity["location_precision"] = "country"
        entity["location_source_url"] = "https://www.naturalearthdata.com/"
        if not entity.get("country_name"):
            entity["country_name"] = centroid.get("name")
    else:
        entity["location_precision"] = "none"
        entity.setdefault("location_source_url", entity.get("source_url"))
    return entity


def ingest_wikidata(conn):
    run_id = start_run(conn, "wikidata")
    try:
        records = wikidata.collect_companies()
        fetched_at = utc_now()
        deduped = {}
        for record in records:
            key = (record.get("website") or record["id"]).rstrip("/").lower()
            current = deduped.get(key)
            if current is None or (record.get("lat") is not None and current.get("lat") is None):
                deduped[key] = record
        records = list(deduped.values())
        for record in records:
            entity = _place_entity(
                {
                    "id": record["id"],
                    "kind": "company",
                    "name": record["name"],
                    "country_code": record.get("country_code"),
                    "country_name": record.get("country_name"),
                    "website": record.get("website"),
                    "lat": record.get("lat"),
                    "lng": record.get("lng"),
                    "location_precision": record.get("location_precision"),
                    "location_source_url": record.get("location_source_url") or record.get("source_url"),
                    "source_url": record.get("source_url"),
                }
            )
            upsert_entity(conn, entity)
            add_fact(
                conn,
                {
                    "entity_id": entity["id"],
                    "field": "wikidata_id",
                    "value": record["qid"],
                    "kind": "fact",
                    "source_name": "Wikidata",
                    "source_url": record["source_url"],
                    "published_at": None,
                    "fetched_at": record.get("fetched_at") or fetched_at,
                },
            )
            if record.get("description"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity["id"],
                        "field": "description",
                        "value": record["description"],
                        "kind": "fact",
                        "source_name": "Wikidata",
                        "source_url": record["source_url"],
                        "fetched_at": record.get("fetched_at") or fetched_at,
                    },
                )
            if record.get("website"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity["id"],
                        "field": "website",
                        "value": record["website"],
                        "kind": "fact",
                        "source_name": "Wikidata",
                        "source_url": record["source_url"],
                        "fetched_at": record.get("fetched_at") or fetched_at,
                    },
                )
            if record.get("country_code"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity["id"],
                        "field": "country",
                        "value": record.get("country_name") or record["country_code"],
                        "kind": "fact",
                        "source_name": "Wikidata",
                        "source_url": record["source_url"],
                        "fetched_at": record.get("fetched_at") or fetched_at,
                    },
                )
            add_fact(
                conn,
                {
                    "entity_id": entity["id"],
                    "field": "sells_bluetooth_earbuds",
                    "value": "Unknown",
                    "kind": "system",
                    "source_name": "system",
                    "source_url": record["source_url"],
                    "excerpt": "公开条目未确认是否在售蓝牙耳机，按质量门记为 Unknown，不许猜。",
                    "fetched_at": fetched_at,
                },
            )
        conn.commit()
        finish_run(conn, run_id, "ok", records=len(records))
        return {"source": "wikidata", "status": "ok", "records": len(records)}
    except Exception as exc:
        conn.rollback()
        finish_run(conn, run_id, "error", records=0, error=str(exc))
        return {"source": "wikidata", "status": "error", "records": 0, "error": str(exc)}


def ingest_ted(conn):
    run_id = start_run(conn, "ted")
    try:
        payload = ted.collect_notices()
        notices = payload["notices"]
        buyers = {}
        for notice in notices:
            buyer_id = notice["buyer_id"]
            buyers.setdefault(
                buyer_id,
                {
                    "id": buyer_id,
                    "kind": "public_buyer",
                    "name": notice["buyer_name"],
                    "country_code": notice.get("country_code"),
                    "country_name": None,
                    "website": None,
                    "lat": None,
                    "lng": None,
                    "source_url": notice["source_url"],
                },
            )
            entity = _place_entity(buyers[buyer_id])
            upsert_entity(conn, entity)
            add_fact(
                conn,
                {
                    "entity_id": buyer_id,
                    "field": "public_buyer_name",
                    "value": notice["buyer_name"],
                    "kind": "fact",
                    "source_name": "TED",
                    "source_url": notice["source_url"],
                    "published_at": notice.get("published_at"),
                    "fetched_at": notice.get("fetched_at"),
                },
            )
            upsert_signal(
                conn,
                {
                    "id": notice["id"],
                    "entity_id": buyer_id,
                    "signal_type": "public_tender",
                    "title": notice["title"],
                    "summary": f"TED 公告 {notice['publication_number']}，采购方 {notice['buyer_name']}",
                    "source_name": "TED",
                    "source_url": notice["source_url"],
                    "published_at": notice.get("published_at"),
                    "deadline_at": notice.get("deadline_at"),
                    "fetched_at": notice.get("fetched_at"),
                    "extra": {
                        "publication_number": notice["publication_number"],
                        "cpv": notice.get("cpv") or [],
                        "xml_url": notice.get("xml_url"),
                        "query_total": payload.get("total"),
                    },
                },
            )
        conn.commit()
        finish_run(conn, run_id, "ok", records=len(notices))
        return {
            "source": "ted",
            "status": "ok",
            "records": len(notices),
            "total_matching": payload.get("total"),
        }
    except Exception as exc:
        conn.rollback()
        finish_run(conn, run_id, "error", records=0, error=str(exc))
        return {"source": "ted", "status": "error", "records": 0, "error": str(exc)}


def ingest_all(conn):
    results = [ingest_wikidata(conn), ingest_ted(conn)]
    return {
        "fetched_at": utc_now(),
        "results": results,
        "ok": all(item["status"] == "ok" for item in results),
    }
