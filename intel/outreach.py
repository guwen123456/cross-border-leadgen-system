from intel.clock import utc_now
from intel.config import LETTERS_DIR
from intel.query import get_entity

COMPANY_LETTER = """Subject: {subject}

Hi team,

I noticed {company} {hook}. We work with Shenzhen factories on consumer audio products, including model-by-model certification file checks, pre-shipment QC, mixed-model trial orders and custom packaging.

If useful, could you share three things: your best-selling price band, the certification your market requires, and a trial quantity? I will come back with a verified shortlist instead of a generic catalogue.

Best regards,
Richard — Shenzhen, China
"""

BUYER_LETTER = """Subject: {subject}

Hi team,

I read the public procurement notice published by {company}: "{title}" ({published}).
Official subject on the notice: {subject_line}.
Source: {source_url}

We work with Shenzhen factories on consumer audio products. This message is not a bid. If the procedure is still open, could you point me to the tender documents and the permitted way to ask a clarification?

Best regards,
Richard — Shenzhen, China
"""


def _hook_from_detail(detail):
    signals = list(detail.get("signals") or [])
    signals.sort(key=lambda item: (0 if item.get("open") else 1))
    for signal in signals:
        if signal.get("title") and signal.get("source_url"):
            return {
                "hook": signal["title"],
                "source_url": signal["source_url"],
                "published_at": signal.get("published_at"),
                "kind": "fact",
                "signal": signal,
            }
    for field in ("website_description", "description", "website_title"):
        for fact in detail.get("facts") or []:
            if fact["field"] == field and fact.get("value") and fact.get("source_url"):
                return {
                    "hook": f"is described in a public source as: {fact['value']}",
                    "source_url": fact["source_url"],
                    "published_at": fact.get("published_at"),
                    "kind": fact.get("kind") or "fact",
                }
    return None


def generate_draft(conn, entity_id):
    detail = get_entity(conn, entity_id)
    if not detail:
        return {"ok": False, "error": "未找到该对象"}
    hook = _hook_from_detail(detail)
    if not hook:
        return {
            "ok": False,
            "error": "没有可引用的公司事实钩子，按质量门拒绝生成开发信。",
            "entity_id": entity_id,
        }
    earbuds = "Unknown"
    for fact in detail.get("facts") or []:
        if fact["field"] == "sells_bluetooth_earbuds" and fact.get("value"):
            earbuds = fact["value"]

    if detail.get("kind") == "public_buyer":
        signal = hook.get("signal") or {}
        classified = signal.get("classification") or {}
        subject_line = classified.get("subject") or "暂无数据"
        relevance = classified.get("relevance")
        if relevance == "secondary":
            subject_line = (
                f"{subject_line}. An audio-related CPV appears only as a lot code, "
                "not as the notice subject"
            )
        subject = "Public notice follow-up — tender documents request"
        body = BUYER_LETTER.format(
            subject=subject,
            company=detail["name"],
            title=signal.get("title") or hook["hook"],
            published=signal.get("published_at") or "publication date not stated",
            subject_line=subject_line,
            source_url=hook["source_url"],
        )
        disclaimer = (
            "草稿仅供人工审核，系统不会自动发送。公共采购应按公告程序跟进，这封信不是投标文件。"
        )
    else:
        subject = (
            "TWS earbuds — small trial order inquiry"
            if earbuds == "Yes"
            else "Consumer audio sourcing — small trial order inquiry"
        )
        body = COMPANY_LETTER.format(
            subject=subject,
            company=detail["name"],
            hook=hook["hook"],
        )
        disclaimer = "草稿仅供人工审核，系统不会自动发送。品类未确认为 Yes 时，信中不声称对方在售耳机。"

    created = utc_now()
    conn.execute(
        """
        INSERT INTO drafts (entity_id, subject, body, hook, hook_source_url, created_at, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (entity_id, subject, body, hook["hook"], hook["source_url"], created, "draft_review_required"),
    )
    conn.commit()
    LETTERS_DIR.mkdir(parents=True, exist_ok=True)
    path = LETTERS_DIR / f"{entity_id.replace(':', '_')}.md"
    path.write_text(
        f"<!-- DRAFT for {detail['name']} — review before sending. Not sent. -->\n\n{body}",
        encoding="utf-8",
    )
    return {
        "ok": True,
        "entity_id": entity_id,
        "subject": subject,
        "body": body,
        "hook": {k: v for k, v in hook.items() if k != "signal"},
        "earbuds_claim": earbuds,
        "status": "draft_review_required",
        "created_at": created,
        "path": str(path),
        "disclaimer": disclaimer,
    }
