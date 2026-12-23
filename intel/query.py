import json

from intel.db import row_to_dict
from intel.notice import classify_notice
from intel.scoring import score_entity, signal_is_open


def list_entities(conn, country=None, q=None, kind=None):
    sql = "SELECT * FROM entities WHERE 1=1"
    params = []
    if country:
        sql += " AND country_code=?"
        params.append(country.upper())
    if kind:
        sql += " AND kind=?"
        params.append(kind)
    if q:
        sql += " AND name LIKE ?"
        params.append(f"%{q}%")
    sql += " ORDER BY name"
    items = []
    for row in conn.execute(sql, params).fetchall():
        item = row_to_dict(row)
        source = conn.execute(
            """
            SELECT source_url FROM facts
            WHERE entity_id=? AND source_url IS NOT NULL AND source_url != ''
            ORDER BY id LIMIT 1
            """,
            (item["id"],),
        ).fetchone()
        item["source_url"] = source["source_url"] if source else item.get("website")
        items.append(item)
    return items


def get_entity(conn, entity_id):
    entity = row_to_dict(
        conn.execute("SELECT * FROM entities WHERE id=?", (entity_id,)).fetchone()
    )
    if not entity:
        return None
    facts = [
        row_to_dict(r)
        for r in conn.execute(
            "SELECT * FROM facts WHERE entity_id=? ORDER BY id", (entity_id,)
        ).fetchall()
    ]
    signals = list_signals(conn, entity_id=entity_id)
    entity["facts"] = facts
    entity["signals"] = signals
    entity["score"] = score_entity(entity, facts, signals)
    entity["procurement_need"] = (
        "见公开招标信号" if signals else "暂无数据"
    )
    return entity


def list_signals(conn, entity_id=None, open_only=False):
    sql = "SELECT * FROM signals"
    params = []
    if entity_id:
        sql += " WHERE entity_id=?"
        params.append(entity_id)
    sql += " ORDER BY published_at DESC"
    rows = []
    for row in conn.execute(sql, params).fetchall():
        item = row_to_dict(row)
        extra = item.pop("extra_json", None)
        item["extra"] = json.loads(extra) if extra else {}
        item["classification"] = classify_notice(item.get("title"), item["extra"].get("cpv"))
        item["open"] = signal_is_open(item)
        if open_only and not item["open"]:
            continue
        rows.append(item)
    return rows


def catalog_counts(conn):
    entities = conn.execute("SELECT COUNT(*) AS n FROM entities").fetchone()["n"]
    companies = conn.execute(
        "SELECT COUNT(*) AS n FROM entities WHERE kind='company'"
    ).fetchone()["n"]
    buyers = conn.execute(
        "SELECT COUNT(*) AS n FROM entities WHERE kind='public_buyer'"
    ).fetchone()["n"]
    signals = conn.execute("SELECT COUNT(*) AS n FROM signals").fetchone()["n"]
    facts = conn.execute("SELECT COUNT(*) AS n FROM facts").fetchone()["n"]
    mapped = conn.execute(
        "SELECT COUNT(*) AS n FROM entities WHERE lat IS NOT NULL AND lng IS NOT NULL"
    ).fetchone()["n"]
    return {
        "entities": entities,
        "companies": companies,
        "public_buyers": buyers,
        "signals": signals,
        "facts": facts,
        "mapped": mapped,
    }
