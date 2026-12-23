from intel.clock import utc_now
from intel.db import add_fact, row_to_dict, upsert_entity
import re

from intel.sources import gleif, sec, website, wikidata


def _norm_name(value):
    return re.sub(r"[^a-z0-9]", "", (value or "").lower())


def _names_close(left, right):
    a, b = _norm_name(left), _norm_name(right)
    if not a or not b:
        return False
    if a == b:
        return True
    shorter, longer = (a, b) if len(a) <= len(b) else (b, a)
    if len(shorter) < 8:
        return False
    return shorter in longer and (len(shorter) / len(longer)) >= 0.75


def _facts(conn, entity_id):
    rows = conn.execute(
        "SELECT * FROM facts WHERE entity_id=? ORDER BY id", (entity_id,)
    ).fetchall()
    return [row_to_dict(r) for r in rows]


def investigate(conn, entity_id):
    entity = row_to_dict(
        conn.execute("SELECT * FROM entities WHERE id=?", (entity_id,)).fetchone()
    )
    if not entity:
        return None
    fetched_at = utc_now()
    notes = []

    if entity["id"].startswith("wikidata:"):
        qid = entity["id"].split(":", 1)[1]
        try:
            details = wikidata.entity_details(qid)
            add_fact(
                conn,
                {
                    "entity_id": entity_id,
                    "field": "wikidata_modified",
                    "value": details.get("modified") or "暂无数据",
                    "kind": "fact",
                    "source_name": "Wikidata",
                    "source_url": details["source_url"],
                    "published_at": details.get("modified"),
                    "fetched_at": details["fetched_at"],
                },
            )
        except Exception as exc:
            notes.append(f"Wikidata 详情采集失败：{exc}")

    if entity.get("website"):
        site = website.inspect_website(entity["website"])
        if site.get("ok"):
            if site.get("title"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "website_title",
                        "value": site["title"],
                        "kind": "fact",
                        "source_name": "official_website",
                        "source_url": site["source_url"],
                        "fetched_at": site["fetched_at"],
                    },
                )
            if site.get("description"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "website_description",
                        "value": site["description"],
                        "kind": "fact",
                        "source_name": "official_website",
                        "source_url": site["source_url"],
                        "fetched_at": site["fetched_at"],
                    },
                )
            if site.get("emails"):
                for email in site["emails"]:
                    source_url = site["source_url"]
                    for page in site.get("pages") or []:
                        if email in (page.get("emails") or []):
                            source_url = page["url"]
                            break
                    add_fact(
                        conn,
                        {
                            "entity_id": entity_id,
                            "field": "public_contact",
                            "value": email,
                            "kind": "fact",
                            "source_name": "official_website",
                            "source_url": source_url,
                            "fetched_at": site["fetched_at"],
                            "excerpt": "仅记录页面上公开展示的商务联系方式。",
                        },
                    )
            else:
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "public_contact",
                        "value": "暂无数据",
                        "kind": "fact",
                        "source_name": "official_website",
                        "source_url": site.get("source_url") or entity["website"],
                        "fetched_at": site["fetched_at"],
                        "excerpt": "已检查官网首页及联系页，未发现公开展示的邮箱。",
                    },
                )
            earbuds = "Yes" if site.get("mentions_audio_terms") else "Unknown"
            add_fact(
                conn,
                {
                    "entity_id": entity_id,
                    "field": "sells_bluetooth_earbuds",
                    "value": earbuds,
                    "kind": "inference" if earbuds == "Yes" else "fact",
                    "source_name": "official_website",
                    "source_url": site.get("source_url") or entity["website"],
                    "fetched_at": site["fetched_at"],
                    "excerpt": (
                        "官网文本出现耳机/耳塞相关词，仍需人工打开原页确认在售品类。"
                        if earbuds == "Yes"
                        else "官网已检查文本未出现耳机相关词，品类保持 Unknown。"
                    ),
                },
            )
        else:
            notes.append(site.get("error") or "官网采集失败")
            add_fact(
                conn,
                {
                    "entity_id": entity_id,
                    "field": "website_fetch",
                    "value": site.get("error") or "采集失败",
                    "kind": "fact",
                    "source_name": "official_website",
                    "source_url": entity.get("website"),
                    "fetched_at": site.get("fetched_at") or fetched_at,
                },
            )

    try:
        conn.execute(
            "DELETE FROM facts WHERE entity_id=? AND field IN ('lei', 'legal_city')",
            (entity_id,),
        )
        entity_country = (entity.get("country_code") or "").upper()
        matches = [
            item for item in gleif.search_legal_name(entity["name"])
            if _names_close(entity["name"], item.get("legal_name"))
            and (
                not entity_country
                or not item.get("country_code")
                or item.get("country_code") == entity_country
            )
        ]
        if matches:
            top = matches[0]
            add_fact(
                conn,
                {
                    "entity_id": entity_id,
                    "field": "lei",
                    "value": top.get("lei"),
                    "kind": "inference",
                    "source_name": "GLEIF",
                    "source_url": top.get("source_url"),
                    "published_at": top.get("published_at"),
                    "fetched_at": top.get("fetched_at"),
                    "excerpt": f"按法定名称检索到 {top.get('legal_name')}，需人工确认是否同一法人。",
                },
            )
            if top.get("city"):
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "legal_city",
                        "value": top["city"],
                        "kind": "inference",
                        "source_name": "GLEIF",
                        "source_url": top.get("source_url"),
                        "published_at": top.get("published_at"),
                        "fetched_at": top.get("fetched_at"),
                        "excerpt": "城市来自名称近似匹配的 LEI 记录，需人工确认是否同一法人。",
                    },
                )
        else:
            add_fact(
                conn,
                {
                    "entity_id": entity_id,
                    "field": "lei",
                    "value": "暂无数据",
                    "kind": "fact",
                    "source_name": "GLEIF",
                    "source_url": "https://search.gleif.org/",
                    "fetched_at": fetched_at,
                    "excerpt": "GLEIF 未返回与该名称匹配的 LEI。",
                },
            )
    except Exception as exc:
        notes.append(f"GLEIF 采集失败：{exc}")

    if (entity.get("country_code") or "").upper() == "US":
        try:
            match = sec.find_cik(entity["name"])
            if match:
                submissions = sec.company_submissions(match["cik"])
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "sec_cik",
                        "value": submissions["cik"],
                        "kind": "inference",
                        "source_name": "SEC EDGAR",
                        "source_url": submissions["source_url"],
                        "fetched_at": submissions["fetched_at"],
                        "excerpt": f"名称匹配到 {submissions.get('name')}，需人工确认。",
                    },
                )
                if submissions.get("sic_description"):
                    add_fact(
                        conn,
                        {
                            "entity_id": entity_id,
                            "field": "sec_sic",
                            "value": submissions["sic_description"],
                            "kind": "fact",
                            "source_name": "SEC EDGAR",
                            "source_url": submissions["source_url"],
                            "fetched_at": submissions["fetched_at"],
                        },
                    )
                for filing in submissions.get("filings") or []:
                    if not filing.get("source_url"):
                        continue
                    add_fact(
                        conn,
                        {
                            "entity_id": entity_id,
                            "field": "sec_filing",
                            "value": f"{filing.get('form')} {filing.get('filed_at')}",
                            "kind": "fact",
                            "source_name": "SEC EDGAR",
                            "source_url": filing["source_url"],
                            "published_at": filing.get("filed_at"),
                            "fetched_at": submissions["fetched_at"],
                        },
                    )
            else:
                add_fact(
                    conn,
                    {
                        "entity_id": entity_id,
                        "field": "sec_cik",
                        "value": "暂无数据",
                        "kind": "fact",
                        "source_name": "SEC EDGAR",
                        "source_url": "https://www.sec.gov/edgar/search/",
                        "fetched_at": fetched_at,
                    },
                )
        except Exception as exc:
            notes.append(f"SEC 采集失败：{exc}")

    add_fact(
        conn,
        {
            "entity_id": entity_id,
            "field": "procurement_need",
            "value": "暂无数据" if entity["kind"] != "public_buyer" else "见公开招标信号",
            "kind": "system",
            "source_name": "system",
            "source_url": entity.get("website") or entity.get("location_source_url"),
            "fetched_at": fetched_at,
            "excerpt": (
                "未发现该企业自行公开的采购需求原文。"
                if entity["kind"] != "public_buyer"
                else "采购需求仅以 TED 公告原文为准。"
            ),
        },
    )
    entity["updated_at"] = fetched_at
    upsert_entity(conn, entity)
    conn.commit()
    return {"entity_id": entity_id, "notes": notes, "facts": _facts(conn, entity_id)}
