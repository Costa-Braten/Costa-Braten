#!/usr/bin/env python3
"""Import the Playful Passage newsletter issues from Ghost into site/content/passage.json.

Uses the public Ghost Content API (read-only key, meant to be public).
German issues carry the tag "playful-passage" or a slug like "n-22-..."; translations use the slug
<german-slug>-en / -es / -fr. On any network error the existing file is kept.
Standard library only.
"""
import html, json, os, re, sys, urllib.parse, urllib.request
from html.parser import HTMLParser

API = "https://playful-passage.ghost.io/ghost/api/content/posts/"
KEY = "e47d990d9e0628d8486fbd474f"
OUT = os.path.join(os.path.dirname(__file__), "..", "site", "content", "passage.json")
LANGS = ("en", "es", "fr")

ALLOWED = {"p", "h2", "h3", "h4", "blockquote", "ul", "ol", "li", "strong", "em", "b", "i",
           "a", "img", "figure", "figcaption", "br", "hr", "code", "pre"}
VOID = {"img", "br", "hr"}
DROP = {"script", "style", "iframe", "form", "noscript", "svg", "button", "input", "video", "audio"}


SKIP_CLASSES = ("kg-signup-card", "kg-cta-card", "kg-button-card", "kg-product-card", "kg-audio-card",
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


def main():
    try:
        posts = fetch_all()
    except Exception as e:
        print("Playful Passage import skipped (%s); keeping existing file." % e)
        return 0
    by_slug = {p["slug"]: p for p in posts}
    out = []
    for p in posts:
        tagged = any(t.get("slug") == "playful-passage" for t in p.get("tags") or [])
        # issues are also recognised by their name: "n. 22 ..." / "n.21 ..."
        if not tagged and not re.match(r"^n-?\d+-", p["slug"]):
            continue
        if re.search(r"-(en|es|fr|is)$", p["slug"]):
            continue
        out.append(entry(p, p["slug"], "de"))
        for l in LANGS:
            tr = by_slug.get(p["slug"] + "-" + l)
            if tr:
                out.append(entry(tr, p["slug"], l))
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
