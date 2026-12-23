from intel.clock import parse_iso, utc_now
from intel.db import row_to_dict


AUDIO_CPV_PREFIXES = ("32341", "32342", "32343", "3235")


def _latest_fact(facts, field):
    matched = [f for f in facts if f["field"] == field]
    return matched[-1] if matched else None


def score_entity(entity, facts, signals):
    """Return an inference score. Never treated as proof of purchase intent."""
    basis = []
    score = 0
    kind = entity.get("kind")

    if kind == "company":
        score += 20
        basis.append("推断：Wikidata 将主体标注为电子零售/消费电子相关企业，品类匹配记 20/30，耳机在售未确认。")
    elif kind == "public_buyer":
        audio = False
        headphone = False
        for signal in signals:
            extra = signal.get("extra") or {}
            for code in extra.get("cpv") or []:
                code = str(code)
                if code.startswith(AUDIO_CPV_PREFIXES) or code.startswith("3234"):
                    audio = True
                if code in ("32342100", "32342200", "32342300"):
                    headphone = True
        if headphone:
            score += 30
            basis.append("推断：公开招标 CPV 含耳机/耳塞编码，品类相关记 30/30。这不是成交保证。")
        elif audio:
            score += 22
            basis.append("推断：公开招标 CPV 属于音响/音频设备，品类相关记 22/30。")
        else:
            score += 10
            basis.append("推断：存在公开采购公告，但 CPV 与耳机主类距离较远，品类记 10/30。")

    if kind == "public_buyer":
        score += 20
        basis.append("推断：公共采购人具备公开采购程序，采购规模信号记 20/20。")
    elif entity.get("website"):
        score += 10
        basis.append("推断：有官网，买方类型未核验为进口商/批发商，规模信号暂记 10/20。")
    else:
        score += 5
        basis.append("推断：规模信息不足，记 5/20。")

    website_title = _latest_fact(facts, "website_title")
    if website_title and website_title.get("value") not in (None, "暂无数据"):
        score += 16
        basis.append("推断：官网可访问并取得页面标题，真实性记 16/20。")
    elif entity.get("website"):
        score += 8
        basis.append("推断：有官网 URL，但尚未成功核验页面内容，真实性记 8/20。")
    elif kind == "public_buyer":
        score += 12
        basis.append("推断：采购方身份来自 TED 官方公告，记 12/20。")
    else:
        basis.append("事实：缺少可核验官网，真实性不加分。")

    contact = _latest_fact(facts, "public_contact")
    if contact and contact.get("value") not in (None, "", "暂无数据"):
        score += 15
        basis.append("事实：已记录官网公开商务联系方式，可达性记 15/15。")
    elif kind == "public_buyer":
        score += 8
        basis.append("推断：招标公告可公开跟进，但未提取到采购方商务邮箱，记 8/15。")
    else:
        basis.append("事实：尚无带出处的公开联系方式，可达性记 0。")

    if entity.get("country_code"):
        score += 10
        basis.append("推断：有国家信息，市场可达性暂记 10/15，合规障碍未逐项核验。")
    else:
        score += 5
        basis.append("推断：国家不明，市场匹配记 5/15。")

    score = max(0, min(100, score))
    return {
        "score": score,
        "kind": "inference",
        "basis": basis,
        "disclaimer": "分数只用于线索排序，不是采购意向证明，也不构成成交预测。",
        "scored_at": utc_now(),
    }


def signal_is_open(signal, now=None):
    current = now or parse_iso(utc_now())
    deadline = parse_iso(signal.get("deadline_at"))
    if deadline is not None:
        return deadline >= current
    published = parse_iso(signal.get("published_at"))
    if published is None:
        return False
    return (current - published).days <= 30
