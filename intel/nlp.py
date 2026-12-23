import re

from intel.geo import normalize_country
from intel.ingest import ingest_all
from intel.investigate import investigate
from intel.outreach import generate_draft
from intel.query import get_entity, list_entities, list_signals
from intel.recommend import daily_recommendations

COUNTRY_ALIASES = {
    "德国": "DE", "德国客户": "DE", "germany": "DE",
    "法国": "FR", "france": "FR",
    "英国": "GB", "uk": "GB",
    "美国": "US", "usa": "US",
    "日本": "JP", "japan": "JP",
    "波兰": "PL",
    "荷兰": "NL",
    "西班牙": "ES",
    "意大利": "IT",
    "挪威": "NO",
    "瑞典": "SE",
    "以色列": "IL",
    "印度": "IN",
    "韩国": "KR",
    "澳洲": "AU", "澳大利亚": "AU",
    "新西兰": "NZ",
    "阿联酋": "AE",
}


def _find_entity(conn, text):
    entities = list_entities(conn)
    lowered = text.lower()
    hits = [e for e in entities if e["name"] and e["name"].lower() in lowered]
    if hits:
        hits.sort(key=lambda e: -len(e["name"]))
        return hits[0]
    # fallback: last token match
    tokens = re.findall(r"[A-Za-z0-9][A-Za-z0-9\-\.& ]{1,40}", text)
    for token in sorted(tokens, key=len, reverse=True):
        token = token.strip()
        if len(token) < 3:
            continue
        for entity in entities:
            if token.lower() in entity["name"].lower():
                return entity
    return None


def handle_command(conn, text):
    raw = (text or "").strip()
    if not raw:
        return {"ok": False, "reply": "请输入指令。可说：今日推荐、采集数据、显示信号、调查 公司名、生成开发信 公司名。"}
    lowered = raw.lower()

    if any(key in raw for key in ("帮助", "指令", "怎么用")) or lowered in ("help", "?"):
        return {
            "ok": True,
            "action": "help",
            "reply": "可用指令：采集数据 / 刷新；今日推荐；显示信号；地球或客户列表；调查 <名称>；生成开发信 <名称>；筛选 <国家>。",
        }

    if any(key in raw for key in ("采集", "刷新数据", "同步数据")) or "ingest" in lowered:
        result = ingest_all(conn)
        return {"ok": result["ok"], "action": "ingest", "reply": "已完成公开数据采集。", "data": result}

    if any(key in raw for key in ("今日推荐", "推荐客户", "最值得联系")) or "recommend" in lowered:
        data = daily_recommendations(conn)
        if not data["items"]:
            return {"ok": True, "action": "recommend", "reply": data.get("empty_reason") or "暂无数据", "data": data}
        names = "、".join(item["name"] for item in data["items"])
        return {"ok": True, "action": "recommend", "reply": f"今日推荐 {len(data['items'])} 个对象：{names}", "data": data}

    if any(key in raw for key in ("信号", "招标", "商机")) or "signal" in lowered:
        signals = list_signals(conn, open_only=True)
        if not signals:
            return {"ok": True, "action": "signals", "reply": "暂无数据", "data": []}
        return {"ok": True, "action": "signals", "reply": f"当前开放或未标明截止日的公开信号 {len(signals)} 条。", "data": signals[:30]}

    country = None
    for alias, code in COUNTRY_ALIASES.items():
        if alias in raw or alias in lowered:
            country = code
            break
    if country is None:
        match = re.search(r"\b([A-Z]{2})\b", raw)
        if match:
            country = normalize_country(match.group(1))

    if any(key in raw for key in ("调查", "背调", "分析")) or "investigate" in lowered:
        entity = _find_entity(conn, raw)
        if not entity:
            return {"ok": False, "action": "investigate", "reply": "没有匹配到已采集对象。请先采集数据，并使用完整名称。"}
        data = investigate(conn, entity["id"])
        detail = get_entity(conn, entity["id"])
        return {
            "ok": True,
            "action": "investigate",
            "reply": f"已完成对 {entity['name']} 的公开信息调查。采购需求若无原文则显示暂无数据。",
            "data": detail,
            "notes": data.get("notes") if data else [],
        }

    if any(key in raw for key in ("开发信", "写信", "outreach")):
        entity = _find_entity(conn, raw)
        if not entity:
            recs = daily_recommendations(conn, limit=1)
            if recs["items"]:
                entity = {"id": recs["items"][0]["entity_id"], "name": recs["items"][0]["name"]}
        if not entity:
            return {"ok": False, "action": "outreach", "reply": "暂无数据，无法生成开发信。"}
        draft = generate_draft(conn, entity["id"])
        if not draft.get("ok"):
            return {"ok": False, "action": "outreach", "reply": draft.get("error"), "data": draft}
        return {"ok": True, "action": "outreach", "reply": f"已为 {entity['name']} 生成待审核草稿，系统不会自动发送。", "data": draft}

    if country or any(key in raw for key in ("客户", "买家", "地球", "列表", "显示")):
        entities = list_entities(conn, country=country)
        if not entities:
            return {"ok": True, "action": "list", "reply": "暂无数据", "data": []}
        label = f"{country} " if country else ""
        return {
            "ok": True,
            "action": "list",
            "reply": f"{label}已采集对象 {len(entities)} 个。",
            "data": entities,
            "filter": {"country": country},
        }

    entity = _find_entity(conn, raw)
    if entity:
        detail = get_entity(conn, entity["id"])
        return {"ok": True, "action": "select", "reply": f"已定位 {entity['name']}。", "data": detail}

    return {
        "ok": False,
        "action": "unknown",
        "reply": "无法执行该指令。可以说「帮助」查看可用操作。系统不会编造未采集到的商业情报。",
    }
