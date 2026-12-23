from intel.clock import utc_now
from intel.notice import relevance_rank
from intel.query import get_entity, list_entities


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
        best_signal = None
        for signal in open_signals:
            if best_signal is None or relevance_rank(
                (signal.get("classification") or {}).get("relevance")
            ) > relevance_rank((best_signal.get("classification") or {}).get("relevance")):
                best_signal = signal
        latest_signal = signals[0] if signals else None
        evidence = []
        for fact in detail["facts"]:
            if fact.get("source_name") == "system":
                continue
            if not fact.get("source_url"):
                continue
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
            if len(evidence) >= 6:
                break
        for signal in (open_signals or signals[:1])[:3]:
            classified = signal.get("classification") or {}
            evidence.append(
                {
                    "kind": "fact",
                    "field": "public_tender",
                    "value": signal["title"],
                    "subject": classified.get("subject"),
                    "relevance": classified.get("relevance"),
                    "source_name": signal["source_name"],
                    "source_url": signal["source_url"],
                    "published_at": signal["published_at"],
                    "fetched_at": signal["fetched_at"],
                    "deadline_at": signal.get("deadline_at"),
                }
            )
        if not evidence:
            continue
        relevance = ((best_signal or {}).get("classification") or {}).get("relevance")
        priority = score
        if relevance == "headphone":
            priority += 24
        elif relevance == "audio":
            priority += 16
        elif entity["kind"] == "public_buyer" and not open_signals:
            priority -= 20
        if entity.get("location_precision") == "hq":
            priority += 4
        elif entity.get("location_precision") == "country":
            priority += 1
        if entity.get("website"):
            priority += 2
        ranked.append(
            {
                "entity_id": entity["id"],
                "name": entity["name"],
                "kind": entity["kind"],
                "country_code": entity.get("country_code"),
                "website": entity.get("website"),
                "location_precision": entity.get("location_precision"),
                "score": score,
                "score_kind": "inference",
                "priority": priority,
                "open_signals": len(open_signals),
                "relevance": relevance,
                "why": _why(entity, open_signals, best_signal, latest_signal, score),
                "evidence": evidence,
                "disclaimer": "推荐依据是已采集的公开事实和可解释推断，不是采购意向或成交预测。",
            }
        )
    ranked.sort(
        key=lambda item: (
            -item["priority"],
            0 if item.get("location_precision") == "hq" else 1,
            item["name"],
        )
    )
    buyers = [item for item in ranked if item["kind"] == "public_buyer"]
    companies = [item for item in ranked if item["kind"] == "company"]
    items = []
    buyer_slots = min(len(buyers), max(1, limit // 2)) if companies else limit
    company_slots = min(len(companies), limit - buyer_slots)
    items.extend(buyers[:buyer_slots])
    items.extend(companies[:company_slots])
    if len(items) < limit:
        taken = {item["entity_id"] for item in items}
        for item in ranked:
            if item["entity_id"] in taken:
                continue
            items.append(item)
            if len(items) >= limit:
                break
    return {
        "generated_at": utc_now(),
        "items": items,
        "empty_reason": None if items else "暂无具备出处证据的可推荐对象。",
        "available": len(ranked),
    }


def _why(entity, open_signals, best_signal, latest_signal, score):
    reasons = []
    classified = (best_signal or {}).get("classification") or {}
    subject = classified.get("subject")
    relevance = classified.get("relevance")
    if not open_signals and latest_signal:
        closed_subject = ((latest_signal.get("classification") or {}).get("subject")) or latest_signal.get("title")
        reasons.append(f"最近公告主标的为「{closed_subject}」，当前没有仍在截止期内的信号")
    elif best_signal and subject:
        if relevance == "headphone":
            reasons.append(f"开放公告主标的为「{subject}」")
        elif relevance == "audio":
            reasons.append(f"开放公告主标的为「{subject}」，需按公告原文核对是否涉及耳机")
        elif relevance == "secondary":
            reasons.append(f"开放公告主标的为「{subject}」，音频编码只出现在标段中")
        else:
            reasons.append(f"开放公告主标的为「{subject}」")
    elif open_signals:
        reasons.append(f"存在 {len(open_signals)} 条仍可跟进的公开招标信号")
    if entity["kind"] == "company":
        reasons.append("公开知识库收录的电子零售企业，耳机在售与采购需求均未确认")
        if entity.get("location_precision") == "hq":
            reasons.append("Wikidata 提供了总部坐标")
        elif entity.get("location_precision") == "country":
            reasons.append("目前只有国家级定位，不是总部坐标")
    reasons.append(f"当前推断匹配分 {score}/100")
    return "；".join(reasons)
