"""Classify TED notices by the official subject, not by incidental lot codes."""

import re

HEADPHONE_CPV = {"32342100", "32342200", "32342300"}
AUDIO_PRIMARY_PREFIXES = ("3232", "3233", "3234", "3235")
AUDIO_LOT_PREFIXES = ("3232", "3233", "3234", "3235")

HEADPHONE_SUBJECT = re.compile(
    r"\b(headphones?|earphones?|headsets?|earpieces?|earbuds?)\b",
    re.I,
)
AUDIO_SUBJECTS = {
    "sound equipment",
    "acoustic devices",
    "microphones",
    "audio-visual equipment",
    "television and audio-visual equipment",
    "multimedia equipment",
    "apparatus for sound, video-recording and reproduction",
    "television and radio receivers, and sound or video recording or reproducing apparatus",
    "loudspeakers",
    "amplifiers",
}


def official_subject(title):
    parts = re.split(r"\s+[–—-]\s+", title or "", maxsplit=2)
    if len(parts) >= 2 and parts[1].strip():
        return parts[1].strip()
    return None


def _codes(cpv):
    return [str(code) for code in (cpv or []) if code]


def classify_notice(title, cpv):
    """Return how closely a notice's official subject matches audio procurement.

    A headphone CPV buried in a long lot list is not treated as a headphone purchase.
    """
    codes = _codes(cpv)
    primary = codes[0] if codes else None
    subject = official_subject(title)
    subject_key = (subject or "").strip().lower()
    headphone_lot = any(code in HEADPHONE_CPV for code in codes)
    audio_lot = any(code.startswith(AUDIO_LOT_PREFIXES) for code in codes)

    if (subject and HEADPHONE_SUBJECT.search(subject)) or primary in HEADPHONE_CPV:
        relevance = "headphone"
    elif subject_key in AUDIO_SUBJECTS or (
        not subject and primary and primary.startswith(AUDIO_PRIMARY_PREFIXES)
    ):
        relevance = "audio"
    elif audio_lot or headphone_lot:
        relevance = "secondary"
    else:
        relevance = "other"

    return {
        "subject": subject,
        "primary_cpv": primary,
        "relevance": relevance,
        "headphone_lot": headphone_lot,
        "audio_lot": audio_lot,
    }


def relevance_rank(relevance):
    return {"headphone": 3, "audio": 2, "secondary": 1}.get(relevance, 0)
