from intel.clock import parse_iso, utc_now
from intel.query import get_entity, list_entities, list_signals
from intel.scoring import score_entity


def daily_recommendations(conn, limit=10):
    entities = list_entities(conn)
    if not entities:
        return {
            "generated_at": utc_now(),
            "items": [],
            "empty_reason": "暂无数据。请先采集公开数据源。",
        }
    ranked = []
    for entity in entities:
        detail = get_entity(conn, entity["id"])
        score = detail["score"]["score"]
        signals = detail["signals"]
        open_signals = [s for s in signals if s.get("open")]
        recency = None
        for signal in signals:
            published = parse_iso(signal.get("published_at"))
            if published and (recency is None or published > recency):
                recency = published
        evidence = []
        for fact in detail["facts"][:8]:
            evidence.append(
                {
                    "kind": fact["kind"],
                    "field": fact["field"],
                    "value": fact["value"],
                    "source_name": fact["source_name"],
                    "source_url": fact["source_url"],
                    "published_at": fact["published_at"],
                    "fetched_at": fact["fetched_at"],
                }
            )
        for signal in open_signals[:3]:
            evidence.append(
                {
                    "kind": "fact",
                    "field": "public_tender",
                    "value": signal["title"],
                    "source_name": signal["source_name"],
                    "source_url": signal["source_url"],
                    "published_at": signal["published_at"],
                    "fetched_at": signal["fetched_at"],
                    "deadline_at": signal.get("deadline_at"),
                }
            )
        if not evidence:
            continue
        priority = score
        if open_signals:
            priority += 15
        if entity["kind"] == "public_buyer":
            priority += 5
        if entity.get("location_precision") == "hq":
            priority += 3
        if entity.get("website"):
            priority += 2
        priority += min(5, len(detail["facts"]) // 4)
        ranked.append(
            {
                "entity_id": entity["id"],
                "name": entity["name"],
                "kind": entity["kind"],
                "country_code": entity.get("country_code"),
                "website": entity.get("website"),
                "score": score,
                "score_kind": "inference",
                "priority": priority,
                "open_signals": len(open_signals),
                "why": _why(entity, open_signals, score),
                "evidence": evidence,
                "disclaimer": "推荐依据是已采集的公开事实和可解释推断，不是采购意向或成交预测。",
            }
        )
    ranked.sort(key=lambda item: (-item["priority"], item["name"]))
    buyers = [item for item in ranked if item["kind"] == "public_buyer"]
    companies = [item for item in ranked if item["kind"] == "company"]
    items = []
    while len(items) < limit and (buyers or companies):
        if buyers and (len([i for i in items if i["kind"] == "public_buyer"]) < max(1, limit // 2) or not companies):
            items.append(buyers.pop(0))
        elif companies:
            items.append(companies.pop(0))
        elif buyers:
            items.append(buyers.pop(0))
    return {
        "generated_at": utc_now(),
        "items": items,
        "empty_reason": None if items else "暂无具备出处证据的可推荐对象。",
        "available": len(ranked),
    }


def _why(entity, open_signals, score):
    reasons = []
    if open_signals:
        reasons.append(f"存在 {len(open_signals)} 条仍在截止期内或未写明截止日的公开招标信号")
    if entity["kind"] == "company":
        reasons.append("公开知识库收录的电子零售/消费电子相关企业，需继续核验是否采购耳机")
    reasons.append(f"当前推断匹配分 {score}/100")
    return "；".join(reasons)
