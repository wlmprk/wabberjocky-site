"""Builds wabberjocky.co/mise (the mise en place essays) from content/mise/ into _site/mise/.

build.py calls build(); run it alone with `python3 .engine/mise.py` to preview.
"""
import datetime, html, json, os, re, shutil

ENGINE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ENGINE)
SRC = os.path.join(ROOT, "content", "mise")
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
            src = (SITE + "/mise/images/" if absolute else "images/") + name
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
            print("mise: feed not available from", url, err)
            root = None
    if root is None and os.path.exists(snap):
        print("mise: using the saved copy of the substack feed")
        root = ET.parse(snap).getroot()
    if root is None:
        return []
    ns = {"content": "http://purl.org/rss/1.0/modules/content/"}
    posts = []
    for it in root.iter("item"):
        title = html.unescape((it.findtext("title") or "").strip())
        body = it.findtext("content:encoded", namespaces=ns) or ""
        body = re.sub(r"(?is)<(script|style|iframe|form)\b.*?</\1>", "", body)
        body = re.sub(r'(?is)<div class="subscription-widget.*?</div>\s*</div>', "", body)
        body = re.sub(r"(?is)<(svg|button)\b.*?</\1>", "", body)
        try:
            d = email.utils.parsedate_to_datetime(it.findtext("pubDate")).date()
        except Exception:
            d = datetime.date.today()
        if title:
            posts.append({"props": {"title": title, "summary": html.unescape((it.findtext("description") or "").strip())},
                          "html": body, "link": it.findtext("link") or sub, "date": d, "fn": "~" + title,
                          "cover": (it.find("enclosure").get("url") if it.find("enclosure") is not None else "")})
    return posts

def notes():
    path = os.path.join(SRC, "notes.md")
    if not os.path.exists(path):
        return []
    out = []
    for chunk in re.split(r"^## ", open(path, encoding="utf-8").read(), flags=re.M)[1:]:
        first, _, rest = chunk.partition("\n")
        if rest.strip():
            out.append((first.strip(), blocks(rest, set())))
    return out

# ---------- the page ----------

def build(out_root):
    settings, weeks = fields(os.path.join(SRC, "settings.md"))
    es, ns = essays(), notes()
    images = set()
    sub = settings.get("substack", "https://wabberjocky.substack.com").rstrip("/")

    data = {}
    for e in es:
        p = e["props"]
        if "html" in e:  # came from substack
            words = len(re.sub(r"<[^>]+>", " ", e["html"]).split())
            data[e["no"]] = {"no": e["no"], "title": html.escape(p["title"]), "summary": html.escape(p.get("summary", "")),
                             "date": short(e["date"]), "min": max(1, round(words / 230)), "body": [f'<div class="ss">{e["html"]}</div>'],
                             "copy": "", "link": e["link"]}
            continue
        body = blocks(e["body"], images)
        words = len(re.sub(r"<[^>]+>", " ", " ".join(body)).split())
        data[e["no"]] = {
            "no": e["no"], "title": inline(p["title"]), "summary": inline(p.get("summary", "")),
            "date": short(e["date"]), "min": max(1, round(words / 230)), "body": body,
            "copy": f'<h1>{inline(p["title"])}</h1>' + (f'<h3>{inline(p["summary"])}</h3>' if p.get("summary") else "")
                    + "".join(blocks(e["body"], set(), absolute=True))
                    + f'<p><em>also at <a href="{SITE}/mise/#{e["no"]}">wabberjocky.co/mise</a></em></p>',
        }
    order = [e["no"] for e in reversed(es)]  # newest first

    today = datetime.date.today()
    start = max(today, es[-1]["date"]) + datetime.timedelta(days=1) if es else today + datetime.timedelta(days=1)
    nxt = start + datetime.timedelta(days=(6 - start.weekday()) % 7)  # the next sunday with nothing out yet
    nxt_no = f"{len(es) + 1:03d}"

    def rows(pairs):
        return '<div class="rows">' + "".join(f'<span class="l">{k}</span><span>{v}</span>' for k, v in pairs if v) + "</div>"

    form = (f'<form class="sub" action="{html.escape(sub)}/subscribe" method="get" target="_blank">'
            f'<input type="email" name="email" placeholder="your email" required><button>subscribe</button></form>')

    items = "".join(
        f'<li><a href="#{n}"><span class="n">{n}</span><span class="t">{data[n]["title"]}<span class="dek">{data[n]["summary"]}</span></span>'
        f'<span class="d">{data[n]["date"]}</span></a></li>' for n in order)
    upcoming = f'<li class="soon"><span class="n">{nxt_no}</span><span class="t">coming sunday</span><span class="d">{short(nxt)}</span></li>'
    essay_list = f'<p class="h">essays</p><ul class="list">{upcoming}{items}</ul>'

    note_list = ("".join(f'<div class="nt"><span class="mute">{html.escape(d)}</span><div>{"".join(b)}</div></div>' for d, b in ns)
                 or '<p class="mute">the first notes are coming soon.</p>')

    week_rows = "".join(
        f'<div class="week{" now" if n == len(es) + 1 else ""}"><span class="w">wk {n}</span><span>{inline(t)}</span></div>'
        for n, t in weeks)

    views = f'''<section id="v-essays" class="panel">
<p class="lead">{inline(settings.get("lead", "will’s blog."))}</p>
{form}
<p class="small">free, by email, sunday mornings. sent through substack.</p>
<div class="gap"></div>
{rows([("term", inline(settings.get("term", ""))), ("next", f"{nxt_no}, sunday {nxt.strftime('%b').lower()} {nxt.day}")])}
<div class="gap"></div>
{essay_list}
</section>'''

    empty = ""  # the left side stays blank until an essay is opened

    lead_plain = re.sub(r"<[^>]+>", "", inline(settings.get("lead", "will’s blog")))
    css = open(os.path.join(ENGINE, "assets", "mise.css"), encoding="utf-8").read()
    js = (open(os.path.join(ENGINE, "assets", "mise.js"), encoding="utf-8").read()
          .replace("__SUB__", json.dumps(sub)).replace("__ESSAYS__", json.dumps(data, ensure_ascii=False)).replace("__ORDER__", json.dumps(order))
          .replace("__EMPTY__", json.dumps(empty)).replace("__FORM__", json.dumps(form)))
    nav = "".join(f'<a href="#{v}" data-v="{v}">{v}</a>' for v in ("essays",))
    page = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>will’s blog</title><meta name="description" content="{html.escape(lead_plain)}">'
            f'<meta property="og:title" content="will’s blog"><meta property="og:description" content="{html.escape(lead_plain)}">'
            f'<link rel="alternate" type="application/rss+xml" title="will’s blog" href="{html.escape(sub)}/feed">'
            f'<style>{css}</style></head><body data-v="essays"><div class="wrap">'
            f'<article class="reader" id="reader"></article>'
            f'<div class="text"><div class="top"><a class="mark" href="#" aria-label="will’s blog">'+"".join(f'<span{" class=d" if c == "·" else ""}>{c}</span>' for c in "will’s·blog")+f'</a><nav>{nav}</nav></div>'
            f'{views}<p class="foot"><a href="/">↼ wabberjocky.co</a> &nbsp; <span class="clock"></span></p></div></div><div class="wash"></div><script>{js}</script></body></html>')

    out = os.path.join(out_root, "mise")
    os.makedirs(os.path.join(out, "images"), exist_ok=True)
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
    for name in images:
        src = os.path.join(SRC, "images", name)
        if not os.path.exists(src):
            src = os.path.join(ROOT, "photos", name)
        if not os.path.exists(src):
            print("mise: missing image", name)
            continue
        dst = os.path.join(out, "images", name)
        if Image and os.path.getsize(src) > 900_000:
            try:
                im = ImageOps.exif_transpose(Image.open(src))
                im.thumbnail((1800, 1800))
                im.convert("RGB").save(dst, "JPEG", quality=82)
                continue
            except Exception:
                pass
        shutil.copy2(src, dst)
    print(f"mise: {len(es)} published essay(s), {len(ns)} note(s)")

if __name__ == "__main__":
    build(os.path.join(ENGINE, "_site"))
