import re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

from intel.clock import utc_now
from intel.config import USER_AGENT
from intel.http_client import FetchError, fetch

EMAIL_RE = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.I)
CONTACT_HINTS = ("contact", "kontakt", "impressum", "imprint", "about", "company")


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self._in_title = False
        self.description = ""
        self.links = []
        self.mailtos = []
        self.text_parts = []
        self._skip = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "title":
            self._in_title = True
        if tag in ("script", "style", "noscript"):
            self._skip = True
        if tag == "meta":
            name = (attrs.get("name") or attrs.get("property") or "").lower()
            if name in ("description", "og:description") and attrs.get("content"):
                self.description = attrs["content"].strip()
        if tag == "a" and attrs.get("href"):
            href = attrs["href"].strip()
            self.links.append(href)
            if href.lower().startswith("mailto:"):
                self.mailtos.append(href.split(":", 1)[1].split("?")[0].strip())

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag in ("script", "style", "noscript"):
            self._skip = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if not self._skip:
            text = data.strip()
            if text:
                self.text_parts.append(text)


def _allowed(url):
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    parser = RobotFileParser()
    try:
        parser.set_url(robots_url)
        parser.read()
        return parser.can_fetch(USER_AGENT, url)
    except Exception:
        return True


def _parse(html, base_url):
    parser = PageParser()
    try:
        parser.feed(html)
    except Exception:
        pass
    emails = []
    for item in parser.mailtos:
        if item and item not in emails:
            emails.append(item)
    text = " ".join(parser.text_parts)
    for match in EMAIL_RE.findall(text):
        if match not in emails and not match.lower().endswith((".png", ".jpg", ".gif")):
            emails.append(match)
    contact_links = []
    for href in parser.links:
        absolute = urljoin(base_url, href)
        path = urlparse(absolute).path.lower()
        if urlparse(absolute).netloc != urlparse(base_url).netloc:
            continue
        if any(hint in path for hint in CONTACT_HINTS):
            if absolute not in contact_links:
                contact_links.append(absolute)
    return {
        "title": parser.title.strip() or None,
        "description": parser.description or None,
        "emails": emails[:8],
        "contact_links": contact_links[:5],
        "text_excerpt": text[:500] or None,
    }


def inspect_website(url):
    fetched_at = utc_now()
    if not url:
        return {"ok": False, "error": "暂无官网", "fetched_at": fetched_at}
    if not _allowed(url):
        return {
            "ok": False,
            "error": "robots.txt 不允许采集该页面",
            "source_url": url,
            "fetched_at": fetched_at,
        }
    try:
        result = fetch(url, headers={"Accept": "text/html,application/xhtml+xml"})
    except FetchError as exc:
        return {
            "ok": False,
            "error": str(exc),
            "source_url": url,
            "fetched_at": fetched_at,
        }
    html = result["body"].decode("utf-8", errors="replace")
    parsed = _parse(html, result["url"])
    pages = [
        {
            "url": result["url"],
            "title": parsed["title"],
            "description": parsed["description"],
            "emails": parsed["emails"],
            "excerpt": parsed["text_excerpt"],
        }
    ]
    emails = list(parsed["emails"])
    for contact_url in parsed["contact_links"][:2]:
        if not _allowed(contact_url):
            continue
        try:
            contact = fetch(contact_url, headers={"Accept": "text/html"})
        except FetchError:
            continue
        contact_parsed = _parse(
            contact["body"].decode("utf-8", errors="replace"), contact["url"]
        )
        pages.append(
            {
                "url": contact["url"],
                "title": contact_parsed["title"],
                "description": contact_parsed["description"],
                "emails": contact_parsed["emails"],
                "excerpt": contact_parsed["text_excerpt"],
            }
        )
        for email in contact_parsed["emails"]:
            if email not in emails:
                emails.append(email)
    blob = " ".join(
        filter(None, [parsed["title"], parsed["description"], parsed["text_excerpt"]])
    ).lower()
    mentions_earbuds = any(
        token in blob
        for token in ("earbud", "earbuds", "earphones", "headphone", "headphones", "tws", "耳机")
    )
    return {
        "ok": True,
        "source_url": result["url"],
        "fetched_at": fetched_at,
        "title": parsed["title"],
        "description": parsed["description"],
        "emails": emails[:8],
        "pages": pages,
        "mentions_audio_terms": mentions_earbuds,
    }
