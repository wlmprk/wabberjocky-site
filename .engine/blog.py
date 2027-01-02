"""Reads the blog: essays in content/blog/essays plus the substack feed.

build.py uses essays() for the blog tab and calls build() to copy essay photos to _site/blog/images.
"""
import datetime, html, json, os, re, shutil

ENGINE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ENGINE)
SRC = os.path.join(ROOT, "content", "blog")
SITE = "https://wabberjocky.co"

try:
    from PIL import Image, ImageOps
except ImportError:
    Image = None

# ---------- reading the notes ----------

def split_props(raw):
    """Obsidian properties (--- block at the top) -> dict, body."""
    raw = raw.lstrip("﻿").lstrip()
    if not raw.startswith("---"):
        return {}, raw
    _, head, body = (raw.split("---", 2) + ["", ""])[:3]
    props = {}
    for ln in head.splitlines():
        m = re.match(r"^([A-Za-z][\w ]*?):\s*(.*)$", ln.strip())
        if m:
            props[m.group(1).lower()] = m.group(2).strip().strip('"').strip("'")
    return props, body

def ticked(v):
    return str(v).lower() in ("true", "yes", "y", "1", "x")

def inline(text):
    t = html.escape(text, quote=False)
    def link(m):
        ext = "" if m.group(2).startswith(("mailto:", "#", "/")) else ' target="_blank" rel="noopener"'
        return f'<a href="{html.escape(m.group(2))}"{ext}>{m.group(1)}</a>'
    t = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, t)
    t = re.sub(r"\[\[([^\]|]+)\|([^\]]+)\]\]", r"\2", t)   # [[note|words]] -> words
    t = re.sub(r"\[\[([^\]]+)\]\]", r"\1", t)              # [[note]] -> note
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])[*_](?!\s)(.+?)(?<!\s)[*_](?![\w*])", r"<em>\1</em>", t)
    return t

IMG = re.compile(r"^!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$|^!\[[^\]]*\]\(([^)\s]+)\)$")

def blocks(body, images, absolute=False):
    """Essay body -> list of HTML blocks. Collects image names into `images`."""
    out = []
    for b in re.split(r"\n\s*\n", body.strip()):
        b = b.strip()
        if not b or b == "---":
            continue
        first, _, rest = b.partition("\n")
        m = IMG.match(first.strip())
        if m:  # a photo; any lines right under it (no blank line) are its caption
            name = os.path.basename(m.group(1) or m.group(2))
            images.add(name)
            src = (SITE + "/blog/images/" if absolute else "images/") + name
            cap = " ".join(l.strip().strip("*_") for l in rest.splitlines() if l.strip())
            out.append(f'<figure><img src="{html.escape(src)}" alt="{html.escape(re.sub(r"<[^>]+>|[*_]", "", cap))}" loading="lazy">'
                       + (f"<figcaption>{inline(cap)}</figcaption>" if cap else "") + "</figure>")
        elif b.startswith("#"):
            out.append(f'<h2>{inline(b.lstrip("#").strip())}</h2>')
        elif all(l.startswith(">") for l in b.splitlines()):
            out.append("<blockquote>" + "<br>".join(inline(l.lstrip("> ").strip()) for l in b.splitlines()) + "</blockquote>")
        elif all(re.match(r"^[-*] ", l) for l in b.splitlines()):
            out.append("<ul>" + "".join(f"<li>{inline(l[2:].strip())}</li>" for l in b.splitlines()) + "</ul>")
        else:
            out.append("<p>" + "<br>".join(inline(l.strip()) for l in b.splitlines()) + "</p>")
    return out

def when(d):
    """'27.01.24' or '2027-01-24' -> date, or None."""
    for fmt in ("%y.%m.%d", "%Y-%m-%d", "%Y.%m.%d"):
        try:
            return datetime.datetime.strptime(d.strip(), fmt).date()
        except (ValueError, AttributeError):
            pass
    return None

def short(d):
    return d.strftime("%y.%m.%d") if d else ""

def fields(path):
    """label: text lines -> dict, plus `wk N: text` lines in order."""
    f, weeks = {}, []
    if not os.path.exists(path):
        return f, weeks
    for ln in open(path, encoding="utf-8"):
        w = re.match(r"^wk\s*(\d+)\s*:\s*(.*)$", ln.strip(), re.I)
        m = re.match(r"^([a-z][a-z ]*?):\s*(.*)$", ln.strip())
        if w:
            weeks.append((int(w.group(1)), w.group(2).strip()))
        elif m:
            f[m.group(1)] = m.group(2).strip()
    return f, weeks

def essays():
    folder = os.path.join(SRC, "essays")
    found = []
    for fn in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if not fn.endswith(".md") or fn.startswith("_"):
            continue
        props, body = split_props(open(os.path.join(folder, fn), encoding="utf-8").read())
        if not props.get("title") or not ticked(props.get("publish", "")):
            continue  # drafts stay private until publish is ticked
        found.append({"props": props, "body": body, "date": when(props.get("date", "")) or datetime.date.today(), "fn": fn})
    mine = {re.sub(r"\W+", "", e["props"]["title"].lower()) for e in found}
    for post in substack_posts():  # essays already on substack join the list, unless the same essay came from obsidian
        if re.sub(r"\W+", "", post["props"]["title"].lower()) not in mine:
            found.append(post)
    found.sort(key=lambda e: (e["date"], e["fn"]))
    for i, e in enumerate(found, 1):
        e["no"] = f"{i:03d}"
    return found

FRAME = "display:block;width:100%;max-width:100%;border:0;border-radius:12px;"  # inline, so the player sits right even if a browser holds an old stylesheet

def _attrs(tag):
    m = re.search(r'data-attrs="([^"]*)"', tag)
    try:
        return json.loads(html.unescape(m.group(1))) if m else {}
    except ValueError:
        return {}

def _elink(href, words):
    return f'<p class="elink"><a href="{html.escape(href)}" target="_blank" rel="noopener">{words}</a></p>'

def tidy(body, post_link):
    """Substack's post html -> plain html that reads the same here: clean photos, and links for what can't play on this site."""
    def pic(m):  # one photo: the real file, its true shape, and the width substack showed it at
        fig = m.group(0)
        img = re.search(r"<img\b[^>]*>", fig)
        if not img:
            return fig
        a = _attrs(img.group(0))
        src = html.unescape((re.search(r'\ssrc="([^"]+)"', img.group(0)) or [None, ""])[1])
        w, h = a.get("width") or 0, a.get("height") or 0
        cap = re.search(r"(?is)<figcaption[^>]*>(.*?)</figcaption>", fig)
        shape = f"aspect-ratio:{w}/{h};" if w and h else ""
        most = f"max-width:{min(int(a.get('resizeWidth') or w or 1456), 1456)}px;" if (a.get("resizeWidth") or w) else ""
        return (f'<figure class="pic"><img src="{html.escape(src)}" alt="{html.escape(a.get("alt") or "")}" loading="lazy"'
                + (f' width="{int(w)}" height="{int(h)}"' if w and h else "")
                + f' style="display:block;width:100%;{most}height:auto;{shape}">'
                + (f"<figcaption>{cap.group(1)}</figcaption>" if cap and cap.group(1).strip() else "") + "</figure>")
    body = re.sub(r"(?is)<figure>(?:(?!</figure>).)*?<img\b.*?</figure>", pic, body)
    body = re.sub(r'(?is)<div class="captioned-image-container">\s*(<figure class="pic">.*?</figure>)\s*</div>', r"\1", body)
    # a button substack drew (like "donate here") -> a plain link
    body = re.sub(r'(?is)<p class="button-wrapper"[^>]*>.*?</p>',
                  lambda m: _elink(_attrs(m.group(0)).get("url", post_link), html.escape(_attrs(m.group(0)).get("text", "link")) + " ↗"), body)
    # a file to download
    def file(m):
        t = m.group(0)
        href = (re.search(r'file-embed-button[^"]*" href="([^"]+)"', t) or [None, post_link])[1]
        name = re.sub(r"<[^>]+>", "", (re.search(r'(?is)file-embed-details-h1">(.*?)</div>', t) or [None, "file"])[1])
        meta = re.sub(r"<[^>]+>", "", (re.search(r'(?is)file-embed-details-h2">(.*?)</div>', t) or [None, ""])[1])
        return _elink(html.unescape(href), f'↓ {name}' + (f' <span class="mute">({meta})</span>' if meta else ""))
    body = re.sub(r'(?is)<div class="file-embed-wrapper".*?file-embed-button narrow".*?</a>\s*</div>\s*</div>', file, body)
    # video uploaded straight to substack: it only plays there
    body = re.sub(r'(?is)<div class="native-video-embed"[^>]*>\s*</div>', _elink(post_link, "▶ watch the video on substack ↗"), body)
    # instagram and tiktok posts -> links
    body = re.sub(r'(?is)<div class="instagram-embed-wrap"[^>]*>\s*</div>',
                  lambda m: _elink(f'https://www.instagram.com/p/{_attrs(m.group(0)).get("instagram_id", "")}/',
                                   "◎ " + html.escape(_attrs(m.group(0)).get("title") or "a post on instagram") + " ↗"), body)
    body = re.sub(r'(?is)<div[^>]*class="tiktok-wrap[^"]*"[^>]*>.*?</iframe>\s*</div>',
                  lambda m: _elink(_attrs(m.group(0)).get("url", post_link),
                                   "▶ " + html.escape(("tiktok by " + _attrs(m.group(0)).get("author", "")).strip()) + " ↗"), body)
    body = re.sub(r"(?is)<image\b[^>]*>(</image>)?", "", body)
    body = re.sub(r'(?i)<mark[^>]*>', "<mark>", body)  # highlights keep their place but lose substack's yellow
    return body

def embed(m):
    """A substack iframe -> a spotify player or youtube video with a plain link under it, or nothing."""
    tag = m.group(0)
    src = html.unescape((re.search(r'\ssrc="([^"]+)"', tag) or [None, ""])[1])
    try:
        attrs = json.loads(html.unescape((re.search(r'data-attrs="([^"]*)"', tag) or [None, "{}"])[1]))
    except ValueError:
        attrs = {}
    if "open.spotify.com/embed/" in src:
        kind = src.split("/embed/")[1].split("/")[0]
        url = attrs.get("url") or src.replace("/embed/", "/")
        name = " · ".join(x for x in (attrs.get("title", ""), attrs.get("subtitle", "")) if x) or "listen on spotify"
        tall = 152 if kind == "track" else 352
        return (f'<div class="song"><iframe src="{html.escape(src.split("?")[0])}?theme=0" height="{tall}" loading="lazy" style="{FRAME}height:{tall}px" '
                f'allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>'
                f'<p class="songline"><a class="songlink" href="{html.escape(url)}" target="_blank" rel="noopener">♫ {html.escape(name)} ↗</a></p></div>')
    if re.search(r"youtube(-nocookie)?\.com/embed/", src):
        vid = src.split("/embed/")[1].split("?")[0]
        return (f'<div class="song vid"><iframe src="https://www.youtube-nocookie.com/embed/{html.escape(vid)}?rel=0" loading="lazy" allowfullscreen style="{FRAME}aspect-ratio:16/9;height:auto" '
                f'allow="autoplay; encrypted-media; picture-in-picture"></iframe>'
                f'<p class="songline"><a class="songlink" href="https://www.youtube.com/watch?v={html.escape(vid)}" target="_blank" rel="noopener">▶ watch on youtube ↗</a></p></div>')
    return ""

def substack_fixes():
    """content/blog/_fixes.md: `## title` then `- old >> new` lines -> {squashed title: [(old, new)]}."""
    path, out, key = os.path.join(SRC, "_fixes.md"), {}, None
    if not os.path.exists(path):
        return out
    for ln in open(path, encoding="utf-8"):
        ln = ln.strip()
        if ln.startswith("## "):
            key = re.sub(r"\W+", "", ln[3:].lower())
        elif key and ln.startswith("- ") and " >> " in ln:
            old, new = ln[2:].split(" >> ", 1)
            out.setdefault(key, []).append((old, new))
    return out

def substack_posts():
    """Published posts from the substack's public feed (empty if it's private or offline)."""
    import urllib.request, email.utils, xml.etree.ElementTree as ET
    sub = fields(os.path.join(SRC, "settings.md"))[0].get("substack", "https://wabberjocky.substack.com").rstrip("/")
    snap = os.path.join(SRC, "substack-feed.xml")  # last good copy; substack sometimes blocks github's servers
    root = None
    for url in (sub + "/feed", "https://wabberjocky-guestbook.wabberjocky-guestbook.workers.dev/feed"):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; wabberjocky.co)"})
            raw = urllib.request.urlopen(req, timeout=20).read()
            root = ET.fromstring(raw)
            if len(list(root.iter("item"))):
                open(snap, "wb").write(raw)
                break
        except Exception as err:
            print("blog: feed not available from", url, err)
            root = None
    if root is None and os.path.exists(snap):
        print("blog: using the saved copy of the substack feed")
        root = ET.parse(snap).getroot()
    if root is None:
        return []
    ns = {"content": "http://purl.org/rss/1.0/modules/content/"}
    fixes = substack_fixes()
    posts = []
    for it in root.iter("item"):
        title = html.unescape((it.findtext("title") or "").strip())
        body = it.findtext("content:encoded", namespaces=ns) or ""
        body = tidy(body, it.findtext("link") or sub)
        body = re.sub(r"(?is)<iframe\b[^>]*>.*?</iframe>", embed, body)  # songs and videos stay; other embeds go
        body = re.sub(r"(?is)<(script|style|form)\b.*?</\1>", "", body)
        body = re.sub(r'(?is)<div class="subscription-widget.*?</div>\s*</div>', "", body)
        body = re.sub(r"(?is)<(svg|button)\b.*?</\1>", "", body)
        body = re.sub(r"&#(8211|8212|8216|8217|8220|8221|8230);", lambda m: chr(int(m.group(1))), body)  # typographic marks as plain characters, so fixes can match them
        for old, new in fixes.get(re.sub(r"\W+", "", title.lower()), []):
            if body.count(old) == 1:
                body = body.replace(old, new)
            else:
                print(f"blog: fix not applied to {title!r} ({body.count(old)} matches):", old)
        try:
            d = email.utils.parsedate_to_datetime(it.findtext("pubDate")).date()
        except Exception:
            d = datetime.date.today()
        if title:
            posts.append({"props": {"title": title, "summary": html.unescape((it.findtext("description") or "").strip())},
                          "html": body, "link": it.findtext("link") or sub, "date": d, "fn": "~" + title,
                          "cover": (it.find("enclosure").get("url") if it.find("enclosure") is not None else "")})
    return posts

def build(out_root):
    """Copies essay photos into _site/blog/images and leaves a forwarding page at the old /mise address."""
    images = set()
    for e in essays():
        if "html" not in e:
            blocks(e["body"], images)
    out = os.path.join(out_root, "blog", "images")
    os.makedirs(out, exist_ok=True)
    for name in images:
        src = os.path.join(SRC, "images", name)
        if not os.path.exists(src):
            src = os.path.join(ROOT, "photos", name)
        if not os.path.exists(src):
            print("blog: missing image", name)
            continue
        dst = os.path.join(out, name)
        if Image and os.path.getsize(src) > 900_000:
            try:
                im = ImageOps.exif_transpose(Image.open(src))
                im.thumbnail((1800, 1800))
                im.convert("RGB").save(dst, "JPEG", quality=82)
                continue
            except Exception:
                pass
        shutil.copy2(src, dst)
    old = os.path.join(out_root, "mise")  # old links to wabberjocky.co/mise land on the blog tab
    os.makedirs(old, exist_ok=True)
    open(os.path.join(old, "index.html"), "w", encoding="utf-8").write(
        '<!doctype html><meta charset="utf-8"><title>will’s blog</title><meta name="robots" content="noindex">'
        '<script>var h=location.hash.slice(1);location.replace("/#blog"+(/^\\d{3}$/.test(h)?"/"+h:""))</script>'
        '<a href="/#blog">will’s blog has moved</a>')
    print(f"blog: {len(images)} photo(s)")

if __name__ == "__main__":
    build(os.path.join(ENGINE, "_site"))
