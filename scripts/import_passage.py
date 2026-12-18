#!/usr/bin/env python3
"""Import the Playful Passage newsletter issues from Ghost into site/content/passage.json.

Uses the public Ghost Content API (read-only key, meant to be public).
German issues carry the tag "playful-passage" or a slug like "n-22-...". English comes from Ghost
(<slug>-en) or else from the Substack feed (matched by issue number); Spanish and French come from
Ghost or else are machine-translated once from English and kept in the file.
Translations in Ghost use the slug 
<german-slug>-en / -es / -fr. On any network error the existing file is kept.
Standard library only.
"""
import html, json, os, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

API = "https://playful-passage.ghost.io/ghost/api/content/posts/"
KEY = "e47d990d9e0628d8486fbd474f"
OUT = os.path.join(os.path.dirname(__file__), "..", "site", "content", "passage.json")
LANGS = ("en", "es", "fr")

ALLOWED = {"p", "h2", "h3", "h4", "blockquote", "ul", "ol", "li", "strong", "em", "b", "i",
           "a", "img", "figure", "figcaption", "br", "hr", "code", "pre"}
VOID = {"img", "br", "hr"}
DROP = {"script", "style", "iframe", "form", "noscript", "svg", "button", "input", "video", "audio"}


SKIP_CLASSES = ("button-wrapper", "image-link-expand", "subscription-widget", "kg-signup-card", "kg-cta-card", "kg-button-card", "kg-product-card", "kg-audio-card",
                "kg-video-card", "kg-embed-card", "kg-file-card", "kg-header-card")


class Clean(HTMLParser):
    """Keeps a small allowlist of tags. Ghost bookmark cards become a simple link;
    signup/CTA/embed cards are dropped entirely."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0
        self.stack = []          # open tags while skipping (to find the end of a skipped card)
        self.bm = None           # collecting a bookmark card: {"href", "title", "depth", "in_title"}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class") or ""
        if self.bm is not None:
            if tag not in VOID:
                self.bm["depth"] += 1
            if tag == "a" and not self.bm["href"]:
                self.bm["href"] = a.get("href") or ""
            if "kg-bookmark-title" in cls:
                self.bm["in_title"] = self.bm["depth"]
            return
        if self.skip:
            if tag not in VOID:
                self.skip += 1
            return
        if tag in DROP or any(c in cls for c in SKIP_CLASSES):
            self.skip = 1
            return
        if "kg-bookmark-card" in cls:
            self.bm = {"href": "", "title": "", "depth": 1, "in_title": 0}
            return
        if tag == "h1":
            tag = "h2"
        if tag not in ALLOWED:
            return
        a = dict(attrs)
        extra = ""
        if tag == "a":
            href = a.get("href") or ""
            if not re.match(r"^(https?:|mailto:|#)", href):
                return self.out.append("<a>")
            extra = ' href="%s" target="_blank" rel="noopener"' % html.escape(href)
        if tag == "img":
            src = a.get("src") or ""
            if not src.startswith("https://"):
                return
            extra = ' src="%s" alt="%s" loading="lazy"' % (html.escape(src), html.escape(a.get("alt") or ""))
        self.out.append("<%s%s>" % (tag, extra))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if self.bm is not None:
            if self.bm["in_title"] == self.bm["depth"]:
                self.bm["in_title"] = 0
            self.bm["depth"] -= 1
            if self.bm["depth"] == 0:
                b, self.bm = self.bm, None
                if re.match(r"^https?:", b["href"]) and b["title"].strip():
                    self.out.append('<p class="bookmark"><a href="%s" target="_blank" rel="noopener">→ %s</a></p>'
                                    % (html.escape(b["href"]), html.escape(b["title"].strip(), quote=False)))
            return
        if self.skip:
            if tag not in VOID:
                self.skip -= 1
            return
        if tag == "h1":
            tag = "h2"
        if tag in ALLOWED and tag not in VOID:
            self.out.append("</%s>" % tag)

    def handle_data(self, data):
        if self.bm is not None:
            if self.bm["in_title"]:
                self.bm["title"] += data
            return
        if not self.skip:
            self.out.append(html.escape(data, quote=False))


def clean(raw):
    c = Clean()
    c.feed(raw or "")
    s = "".join(c.out)
    s = re.sub(r"<(p|figure|figcaption|li|h[234])>\s*</\1>", "", s)
    return s.strip()


def fetch_all():
    posts, page = [], 1
    while page:
        q = urllib.parse.urlencode({"key": KEY, "limit": 50, "page": page, "include": "tags",
                                    "formats": "html", "filter": "visibility:public"})
        req = urllib.request.Request(API + "?" + q, headers={"User-Agent": "site-import"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        posts += data["posts"]
        page = data["meta"]["pagination"].get("next")
    return posts


def short(text, n=200):
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= n:
        return text
    return text[:n].rsplit(" ", 1)[0].rstrip(",;:") + " …"


def entry(p, slug, lang):
    return {
        "slug": slug, "lang": lang, "date": (p.get("published_at") or "")[:10],
        "title": p.get("title") or "", "excerpt": short(p.get("custom_excerpt") or p.get("excerpt") or ""),
        "cover": p.get("feature_image") or "", "html": clean(p.get("html")),
        "source": p.get("url") or "", "tags": ["Playful Passage"], "series": "playful-passage",
    }


FEED = "https://playfulpassage.substack.com/feed"


def issue_no(text):
    m = re.match(r"^n[.\s-]*(\d+)\b", (text or "").strip(), re.I)
    return int(m.group(1)) if m else None


def substack_issues():
    """English issues from the public Substack feed, keyed by issue number."""
    req = urllib.request.Request(FEED, headers={
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        "Accept": "application/rss+xml, application/xml;q=0.9, */*;q=0.8"})
    with urllib.request.urlopen(req, timeout=30) as r:
        root = ET.fromstring(r.read())
    out = {}
    for it in root.iter("item"):
        n = issue_no(it.findtext("title"))
        if n is None or n in out:
            continue
        enc = it.find("enclosure")
        out[n] = {"title": (it.findtext("title") or "").strip(),
                  "html": it.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or "",
                  "custom_excerpt": it.findtext("description") or "", "url": it.findtext("link") or "",
                  "feature_image": enc.get("url") if enc is not None else ""}
    return out


GT = "https://translate.googleapis.com/translate_a/t?client=gtx&sl=%s&tl=%s&format=html"


def translate(text, lang, src="en"):
    """Machine translation (Google, keyless). Splits long HTML on block boundaries."""
    parts, buf = [], ""
    for block in re.split(r"(?<=</p>)|(?<=</h2>)|(?<=</h3>)|(?<=</figure>)|(?<=</blockquote>)|(?<=</ul>)|(?<=</ol>)", text):
        if buf and len(buf) + len(block) > 3500:
            parts.append(buf); buf = ""
        buf += block
    if buf:
        parts.append(buf)
    out = []
    for part in parts:
        data = urllib.parse.urlencode({"q": part}).encode()
        for attempt in range(3):
            try:
                req = urllib.request.Request(GT % (src, lang), data=data, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    res = json.load(r)
                break
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(3 * (attempt + 1))
        t = res[0] if isinstance(res, list) else res
        out.append(t[0] if isinstance(t, list) else t)
        time.sleep(0.6)
    s = "".join(out)
    return re.sub(r"\s+([,.;:!?])", r"\1", s)


def textonly(e):
    """Substack issues and their translations: text only, no pictures."""
    h = re.sub(r"<figure>.*?</figure>", "", e["html"], flags=re.S)
    h = re.sub(r"<a [^>]*>\s*(<img[^>]*>\s*)+</a>|<img[^>]*>", "", h)
    h = re.sub(r"<(p|a|figcaption)>\s*</\1>", "", h)
    return dict(e, html=h.strip(), cover="")


def keep_no(title, tr):
    """Translate a title but keep the issue number ("n. 22 ") as it is."""
    m = re.match(r"^(n[.\s-]*\d+\s*)(.*)$", title or "", re.S)
    return m.group(1) + tr(m.group(2)) if m and m.group(2) else tr(title)


def main():
    try:
        posts = fetch_all()
    except Exception as e:
        print("Playful Passage import skipped (%s); keeping existing file." % e)
        return 0
    by_slug = {p["slug"]: p for p in posts}
    try:
        subs = substack_issues()
    except Exception as e:
        print("Substack feed skipped (%s)." % e)
        subs = {}
    try:
        with open(OUT, encoding="utf-8") as f:
            old = {(e["slug"], e["lang"]): e for e in json.load(f)}
    except Exception:
        old = {}

    def auto(base, lang, src="en"):
        """Machine translation from base (English, or German as a last resort); reused while the title stays."""
        prev = old.get((base["slug"], lang))
        if prev and prev.get("auto") == base["title"]:
            return textonly(prev) if "substack.com" in prev.get("source", "") else prev
        try:
            e = dict(base, lang=lang, auto=base["title"], title=keep_no(base["title"], lambda t: html.unescape(translate(html.escape(t), lang, src))),
                     excerpt=html.unescape(translate(html.escape(base["excerpt"]), lang, src)) if base["excerpt"] else "",
                     html=translate(base["html"], lang, src))
            print("Translated %s into %s." % (base["slug"], lang))
            return e
        except Exception as x:
            print("Translation %s/%s skipped (%s)." % (base["slug"], lang, x))
            return prev

    out = []
    for p in posts:
        tagged = any(t.get("slug") == "playful-passage" for t in p.get("tags") or [])
        # issues are also recognised by their name: "n. 22 ..." / "n.21 ..."
        if not tagged and not re.match(r"^n-?\d+-", p["slug"]):
            continue
        if re.search(r"-(en|es|fr|is)$", p["slug"]):
            continue
        out.append(entry(p, p["slug"], "de"))
        en = None
        for l in LANGS:
            tr = by_slug.get(p["slug"] + "-" + l)
            if not tr and l == "en":
                tr = subs.get(issue_no(p.get("title")) or issue_no(p["slug"]))
            prev = old.get((p["slug"], l))
            if not tr and l == "en" and prev and not prev.get("auto"):
                out.append(prev)          # Substack unreachable: keep the English version fetched before
                en = prev
                continue
            if not tr and l == "en":
                e = auto(out[-1], "en", "de")   # last resort until Substack answers again
                if e:
                    out.append(e)
                    en = e
                continue
            if tr:
                e = entry(tr, p["slug"], l)
                if "substack.com" in e["source"]:
                    e = textonly(e)
                e["date"] = e["date"] or (p.get("published_at") or "")[:10]
                out.append(e)
                if l == "en":
                    en = e
            elif en:
                e = auto(en, l)
                if e:
                    out.append(e)
    # links between issues stay on this site
    internal = {}
    for e in out:
        path = urllib.parse.urlparse(e["source"]).path
        internal[path] = "#/%s/blog/%s" % (e["lang"], e["slug"])

    def relink(m):
        u = urllib.parse.urlparse(html.unescape(m.group(1)))
        if u.netloc.endswith("playtipus.games") and u.path in internal:
            return 'href="%s"' % internal[u.path]
        return m.group(0)
    for e in out:
        e["html"] = re.sub(r'href="([^"]+)" target="_blank" rel="noopener"', lambda m: relink(m) if relink(m) != m.group(0) else m.group(0), e["html"])
    out.sort(key=lambda e: (e["date"], e["lang"]), reverse=True)
    if not out:
        print("No Playful Passage posts found; keeping existing file.")
        return 0
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("Imported %d entries (%d issues)." % (len(out), sum(1 for e in out if e["lang"] == "de")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
