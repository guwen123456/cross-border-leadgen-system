from intel.clock import parse_iso, utc_now
from intel.notice import classify_notice, relevance_rank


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
        best = None
        for signal in signals:
            classified = signal.get("classification") or classify_notice(
                signal.get("title"), (signal.get("extra") or {}).get("cpv")
            )
            if best is None or relevance_rank(classified["relevance"]) > relevance_rank(best["relevance"]):
                best = classified
        relevance = (best or {}).get("relevance") or "other"
        subject = (best or {}).get("subject") or "暂无数据"
        if relevance == "headphone":
            score += 30
            basis.append("推断：公告主标的或主 CPV 指向耳机/耳塞，品类相关记 30/30。这不是成交保证。")
        elif relevance == "audio":
            score += 20
            basis.append(f"推断：公告主标的为「{subject}」，属于音频/视听设备采购，品类记 20/30。")
        elif relevance == "secondary":
            score += 8
            basis.append(
                f"推断：公告主标的为「{subject}」。音频或耳机编码只出现在标段列表中，品类记 8/30，不能当成耳机采购。"
            )
        else:
            score += 4
            basis.append("推断：存在公开采购公告，但主标的与音频品类距离较远，品类记 4/30。")

    if kind == "public_buyer":
        score += 12
        basis.append("推断：公共采购人具备公开采购程序，合同金额未从公告提取，规模信号记 12/20。")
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
