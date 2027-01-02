"""Builds wabberjocky.co from the plain-text files in content/ into _site/.

Run locally with `python3 build.py`; GitHub runs it on every push.
"""
import base64, datetime, html, json, os, re, shutil
from zoneinfo import ZoneInfo

ENGINE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ENGINE)
OUT = os.path.join(ENGINE, "_site")
C = lambda *p: os.path.join(ROOT, "content", *p)
ME = "4H9A3813.jpg"

try:
    from PIL import Image  # available on GitHub; optional locally
except ImportError:
    Image = None

# ---------- tiny parsers ----------

def inline(text):
    """[words](url) -> link. (#id) opens a project on the left; (#photo/file) opens a photo."""
    text = html.escape(text, quote=False)
    def link(m):
        words, url = m.group(1), m.group(2)
        if url.startswith("#photo/"):
            return f'<a data-photo="{url[7:]}">{words}</a>'
        if url.startswith("#"):
            return f'<a data-note="{url[1:]}">{words}</a>'
        ext = "" if url.startswith(("mailto:", "/")) else ' target="_blank" rel="noopener"'
        return f'<a href="{url}"{ext}>{words}</a>'
    return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, text)

KEY = re.compile(r"^([a-z][a-z .]*?):\s*(.*)$")

def fields(lines):
    out = []
    for ln in lines:
        m = KEY.match(ln.strip())
        if m:
            out.append((m.group(1), m.group(2).strip()))
    return out

def doc(path):
    """key: value lines, then optional --- and a body."""
    raw = open(path, encoding="utf-8").read().lstrip()
    if raw.startswith("---"):          # Obsidian properties block
        _, head, body = (raw.split("---", 2) + ["", ""])[:3]
    else:
        head, _, body = raw.partition("\n---")
    meta = dict(fields(head.splitlines()))
    paras = [p.strip() for p in body.strip().split("\n\n") if p.strip()]
    return meta, paras

# ---------- content ----------

_about = fields(open(C("about.md"), encoding="utf-8").read().splitlines())
about = dict(_about)
ELSEWHERE = [v for k, v in _about if k == "elsewhere" and re.search(r"\]\(\S+\)", v)]  # only lines with a link

projects = []
era = "current"
for chunk in re.split(r"^(?=#{1,2} )", open(C("projects.md"), encoding="utf-8").read(), flags=re.M):
    first, *rest = chunk.splitlines() or [""]
    if re.match(r"^# (current|past)\s*$", first.strip(), re.I):
        era = first.strip()[2:].lower()
        continue
    if not first.startswith("## "):
        continue
    m = re.match(r"(.+?)\s*\[(\w+)\]\s*$", first[3:].strip())
    if not m:
        continue
    f = fields(rest)
    d = dict(f)
    issues = []
    for k, v in f:
        if k == "issue":  # issue: name | file.pdf | your role on it | featured p48 (the page your feature starts on)
            bits = [b.strip() for b in v.split("|")]
            feat = re.search(r"(\d+)", bits[3]) if len(bits) > 3 and "feat" in bits[3].lower() else None
            issues.append({"name": bits[0], "pdf": bits[1] if len(bits) > 1 else "", "role": bits[2] if len(bits) > 2 else "",
                           "feature": int(feat.group(1)) if feat else 0})
    projects.append({"id": m.group(2), "name": m.group(1), "era": era, "summary": d.get("summary", ""), "lead": [v for k, v in f if k == "lead"],  # several lead lines = several paragraphs
                     "issues": issues, "film": d.get("film", ""), "rows": [(k, v) for k, v in f if k not in ("summary", "lead", "issue", "film")]})

def tags(t):
    return sorted(set(x.lower() for x in re.findall(r"(?<![\w&])#([a-z][\w-]*)", t, re.I)))

cryptics = []  # cryptics.md, newest first: "## date" then clue:, answer:, definition:, hint: (many), explanation:, draft:
if os.path.exists(C("cryptics.md")):
    for chunk in re.split(r"^## ", open(C("cryptics.md"), encoding="utf-8").read(), flags=re.M)[1:]:
        when, _, body = chunk.partition("\n")
        f = fields(body.splitlines())
        d = dict(f)
        if not d.get("clue") or not d.get("answer") or d.get("draft", "").lower() in ("yes", "true", "y", "1"):
            continue
        ans = d["answer"].strip()
        enum = ",".join("-".join(str(len(re.sub(r"[^A-Za-z]", "", p))) for p in w.split("-")) for w in ans.split())  # new york city -> 3,4,4
        cryptics.append({"date": when.strip(), "clue": re.sub(r"\s*\([\d,\- ]+\)\s*$", "", d["clue"]).strip(), "enum": enum,
                         "answer": re.sub(r"[^A-Za-z]", "", ans).upper(), "shape": re.sub(r"[A-Za-z]", "_", ans.upper()),
                         "definition": d.get("definition", ""), "hints": [v for k, v in f if k == "hint"], "explanation": d.get("explanation", "")})

shop = []  # giftshop.md: "## name [id]" then price:, kind:, blurb:, buy:, hidden:
shop_meta = {}
if os.path.exists(C("giftshop.md")):
    head, *chunks = re.split(r"^## ", open(C("giftshop.md"), encoding="utf-8").read(), flags=re.M)
    shop_meta = dict(fields(l for l in head.splitlines() if not l.startswith("#")))
    for chunk in chunks:
        first, _, body = chunk.partition("\n")
        m = re.match(r"(.+?)\s*\[(\w+)\]\s*$", first.strip())
        d = dict(fields(l for l in body.splitlines() if not l.startswith("#")))
        if not m or d.get("hidden", "").lower() in ("yes", "true", "y", "1"):
            continue
        price = re.sub(r"[^\d.]", "", d.get("price", "")) or "0"
        price = f"{float(price):,.2f}".removesuffix(".00")
        preview = []  # preview: a file in content/shop, shown free on the item's page (paragraphs split by blank lines)
        if d.get("preview") and os.path.exists(C("shop", d["preview"])):
            text = "\n".join(l for l in open(C("shop", d["preview"]), encoding="utf-8").read().splitlines() if not l.startswith("# "))
            for para in re.split(r"\n\s*\n", text.strip()):
                para = " ".join(para.split())
                it_ = re.fullmatch(r"\*(.+)\*", para)
                if para.startswith("## "):
                    preview.append(f'<p class="sh">{inline(para[3:])}</p>')
                elif para == "*":
                    preview.append('<p class="star">*</p>')
                else:
                    para = f"<em>{inline(it_.group(1))}</em>" if it_ else inline(para)
                    preview.append("<p>" + re.sub(r"~~(.+?)~~", r'<span class="redact" tabindex="0">\1</span>', para) + "</p>")
        shop.append({"id": m.group(2), "name": m.group(1), "price": price, "kind": d.get("kind", ""), "blurb": d.get("blurb", ""), "buy": d.get("buy", "").strip(), "preview": preview,
                     "preview_label": d.get("preview label", "read the opening"), "preview_end": d.get("preview end", "")})

# ---------- the blog (essays from content/blog and the substack feed) ----------
import sys
sys.path.insert(0, ENGINE)
import blog as _blog
blog_settings = _blog.fields(C("blog", "settings.md"))[0]
SUB = blog_settings.get("substack", "https://wabberjocky.substack.com").rstrip("/")
blog = []
for e in reversed(_blog.essays()):  # newest first
    p = e["props"]
    if "html" in e:  # from substack: drop its own buttons and widgets
        body = re.sub(r"(?is)<(svg|button)\b.*?</\1>", "", e["html"])  # substack's icons and buttons; their empty wrappers are hidden by css
        cover = e.get("cover", "")
    else:
        imgs = set()
        body = "".join(_blog.blocks(e["body"], imgs, absolute=True))
        first = re.search(r'<img src="([^"]+)"', body)
        cover = first.group(1) if first else ""
    words = len(re.sub(r"<[^>]+>", " ", re.sub(r'(?is)<(p) class="(?:songline|elink)".*?</\1>|<figcaption.*?</figcaption>', " ", body)).split())
    blog.append({"words": words, "no": e["no"], "title": html.escape(p["title"]), "summary": html.escape(p.get("summary", "")), "date": _blog.short(e["date"]),
                 "min": max(1, round(words / 230)), "cover": cover, "link": e.get("link", ""), "body": body})

LISTDIR = C("lists")
list_images = set()

def list_img(name):
    list_images.add(name)
    return f'lists/{html.escape(name)}'

def split_props(raw):
    raw = raw.lstrip()
    if not raw.startswith("---"):
        return {}, raw
    _, head, body = (raw.split("---", 2) + ["", ""])[:3]
    return dict(fields(head.splitlines())), body

IMG = re.compile(r"!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]")
lists = []
for fn in sorted(os.listdir(LISTDIR)) if os.path.isdir(LISTDIR) else []:
    if not fn.endswith(".md") or fn.startswith("_"):
        continue
    props, body = split_props(open(os.path.join(LISTDIR, fn), encoding="utf-8").read())
    if props.get("hidden", "").lower() in ("yes", "true", "y", "1"):
        continue  # ready but not shown yet
    body = re.sub(r"%%.*?%%", "", body, flags=re.S)
    lst = {"id": "list-" + re.sub(r"\W+", "-", fn[:-3].lower()).strip("-"), "title": props.get("title") or fn[:-3],
           "group": props.get("group", "lists").lower(), "order": int(props.get("order", "99") or 99), "items": [], "posts": []}
    if lst["group"] == "log":
        for chunk in re.split(r"^## ", body, flags=re.M)[1:]:
            when, _, b = chunk.partition("\n")
            if b.strip():
                lst["items"].append({"when": when.strip(), "tags": tags(b), "body": b.strip()})
    elif lst["group"].startswith("portfolio"):
        for blk in re.split(r"\n\s*\n", body):
            first, _, rest = blk.strip().partition("\n")
            m = IMG.fullmatch(first.strip())
            if m:
                lst["items"].append({"img": m.group(1).strip(), "cap": " ".join(l.strip() for l in rest.splitlines() if l.strip())})
    else:
        for ln in body.splitlines():
            m = re.match(r"^\s*[-*]\s+(.*)$", ln)
            if m and m.group(1).strip():
                t = m.group(1)
                im = IMG.search(t)
                fav = bool(re.search(r"(?<!\w)#fav\b", t, re.I))
                t = re.sub(r"(?<!\w)#fav\b", "", IMG.sub("", t), flags=re.I).strip()
                lst["items"].append({"text": t, "img": im.group(1).strip() if im else "", "fav": fav})
    lists.append(lst)
lists.sort(key=lambda l: ({"log": 0, "portfolios": 1}.get(l["group"], 2), l["order"], l["title"]))

# photos: captions from photos.md, dates from the camera (EXIF) or dates.json
caps = {}
cur = None
for ln in open(C("photos.md"), encoding="utf-8"):
    emb = re.match(r"^\s*!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*(.*)$", ln)
    if emb:  # ![[photo.jpg|400]] starts a photo; place: and caption: lines below fill it in
        cur = emb.group(1).strip()
        caps.setdefault(cur, {"place": "", "cap": ""})
        rest = [p.strip() for p in emb.group(2).split("|")]
        if len(rest) >= 2:  # old one-line style: ![[file]] | place | caption
            caps[cur] = {"place": rest[1], "cap": rest[2] if len(rest) > 2 else ""}
        continue
    m = re.match(r"^\s*(place|caption):\s*(.*)$", ln)
    if m and cur:
        caps[cur]["place" if m.group(1) == "place" else "cap"] = m.group(2).strip()
        continue
    parts = [p.strip() for p in ln.split("|")]
    if len(parts) >= 2 and parts[0].lower().endswith((".jpg", ".jpeg", ".png")):  # old style: file | place | caption
        caps[parts[0]] = {"place": parts[1], "cap": parts[2] if len(parts) > 2 else ""}
        cur = None

dates = json.load(open(os.path.join(ENGINE, "dates.json")))
photo_files = [f for f in os.listdir(os.path.join(ROOT, "photos")) if f.lower().endswith((".jpg", ".jpeg", ".png"))]

def exif_date(path):
    if not Image:
        return None
    try:
        ex = Image.open(path).getexif()
        return ex.get_ifd(0x8769).get(0x9003) or ex.get(0x0132)
    except Exception:
        return None

for f in photo_files:
    if f not in dates:
        dates[f] = exif_date(os.path.join(ROOT, "photos", f))

SIG = about.get("signature photo", "").strip()  # opens from the name at the bottom of the letter
SIG = SIG if SIG in photo_files else ""
OFFWALL = [f.strip() for f in about.get("off the wall", "").split(",") if f.strip() in photo_files]  # on the site, but not on the wall
PHOTOS = sorted((f for f in photo_files if f not in OFFWALL), key=lambda f: (f == ME, dates.get(f) or "9999"))
EXTRA = [f for f in OFFWALL + [SIG] if f and f not in PHOTOS]
def short(d):
    return f"{d[2:4]}.{d[5:7]}.{d[8:10]}" if d else ""
META = {}
for f in PHOTOS + EXTRA:
    c = caps.get(f, {})
    bits = [short(dates.get(f))] + ([html.escape(c["place"])] if c.get("place") else [])
    META[f] = {"date": " · ".join(b for b in bits if b), "cap": inline(c["cap"]) if c.get("cap") else "", "d": short(dates.get(f))}

# ---------- left-side pages ----------

import magazine
MAGS = magazine.render(os.path.join(ROOT, "pdfs"))  # issue pdfs -> page images for the reader

NOTES = {}
for p in projects:
    yt = re.search(r"(?:youtu\.be/|[?&]v=|/embed/|/shorts/)([\w-]{11})", p["film"])  # film: a youtube link plays on the page
    NOTES[p["id"]] = {"sec": "projects", "lead": '</p><p class="lead">'.join(inline(x) for x in (p["lead"] or [p["name"] + "."])), "yt": yt.group(1) if yt else "",
                      "rows": [[k, inline(v)] for k, v in p["rows"]],
                      "issues": [{"name": inline(i["name"]), "pdf": i["pdf"], "role": html.escape(i["role"]), "feature": i["feature"], "mag": MAGS.get(i["pdf"])} for i in p["issues"]]}
def list_note(l):
    if l["group"] == "log":
        if not l["items"]:
            return "<p>a running log of things i like, read, watch and think about. the first posts are coming soon.</p>"
        alltags = sorted({t for p in l["items"] for t in p["tags"]})
        filt = ('<p class="tags"><a class="tag on" data-tag="">all</a>' + "".join(f' <a class="tag" data-tag="{t}">{t}</a>' for t in alltags) + "</p>") if alltags else ""
        return filt + '<ul class="feed">' + "".join(f'<li data-tags="{" ".join(p["tags"])}"><span class="mute">{html.escape(p["when"])}</span><div>{post_html(p["body"])}</div></li>' for p in l["items"]) + "</ul>"
    if not l["items"]:
        return '<p class="mute">coming soon.</p>'
    if l["group"].startswith("portfolio"):
        return '<div class="pf">' + "".join(f'<figure><img src="{list_img(i["img"])}" loading="lazy" alt="{html.escape(i["cap"])}">'
                                            + (f'<figcaption>{inline(i["cap"])}</figcaption>' if i["cap"] else "") + "</figure>" for i in l["items"]) + "</div>"
    def item(i):
        img = f'<img src="{list_img(i["img"])}" loading="lazy" alt="">' if i["img"] else ""
        fav = ' <span class="fav">fav</span>' if i["fav"] else ""
        return f"<li>{img}<span>{inline(i['text'])}{fav}</span></li>"
    return '<ul class="li">' + "".join(item(i) for i in l["items"]) + "</ul>"

for l in lists:
    NOTES[l["id"]] = {"sec": "lists", "lead": html.escape(l["title"]) + ".", "html": list_note(l)}

for it in shop:
    NOTES["shop/" + it["id"]] = {"sec": "shop", "lead": "", "item": {"name": html.escape(it["name"]), "price": it["price"], "kind": html.escape(it["kind"]),
                                 "blurb": inline(it["blurb"]), "buy": it["buy"] if it["buy"].startswith("https://") else "",
                                 "preview": it["preview"], "plabel": html.escape(it["preview_label"]), "pend": inline(it["preview_end"])}}

for b in blog:
    NOTES["blog/" + b["no"]] = {"sec": "blog", "lead": "", "essay": {k: b[k] for k in ("no", "title", "summary", "date", "words", "link")}}

NOTES["guestbook"] = {"sec": "about", "lead": "guestbook. leave a note, your name, and a selfie if you like.", "guest": True}
NOTES["book"] = {"sec": "about", "lead": "book a call with me.", "book": True}
NOTES["cryptic"] = {"sec": "about", "lead": "cryptic.", "cryptic": True}
NOTES["game"] = {"sec": "about", "lead": "", "game": True}
NOTES["circle"] = {"sec": "about", "lead": "draw a perfect circle.", "circle": True}
NOTES["angle"] = {"sec": "about", "lead": "guess the angle.", "angle": True}

# ---------- page ----------

SHOW_LISTS = False  # the lists tab is put away for now; its notes stay in content/lists
HIDDEN = set()  # rows that stay folded behind ··· until clicked, like madqh's corners

def rows(pairs, cls="rows"):
    def val(k, v):
        return f'<span class="hide"><a class="reveal">···</a><span class="more">{inline(v)}</span></span>' if k in HIDDEN else inline(v)
    return f'<div class="{cls}">' + "".join(f'<span class="l">{k}</span><span>{val(k, v)}</span>' for k, v in pairs) + "</div>"

def post_html(t):
    out = []
    for blk in re.split(r"\n\s*\n", t):
        blk = blk.strip()
        m = re.match(r"^!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$", blk)
        if m:
            out.append(f'<img class="pimg" src="{list_img(m.group(1).strip())}" loading="lazy" alt="">')
        elif blk:
            h = "<br>".join(inline(l) for l in blk.splitlines())
            out.append("<p>" + re.sub(r"(?<![\w&])#([a-z][\w-]*)", lambda x: f'<a class="tag" data-tag="{x.group(1).lower()}">#{x.group(1)}</a>', h, flags=re.I) + "</p>")
    return "".join(out)

def views():
    a = about
    favs = [(l, i) for l in lists if l["group"] == "lists" for i in l["items"] if i["fav"]]
    def group(name, label):
        ls = [l for l in lists if l["group"] == name or (name == "lists" and l["group"] == "log")]
        if not ls:
            return ""
        def count(l):
            n = len(l["items"])
            return f'{n} {"photo" if name == "portfolios" else "post" if l["group"] == "log" else "thing"}{"s" if n != 1 else ""}' if n else "coming soon"
        return (f'<p class="h">{label}</p><div class="rows lrows">' + "".join(
            f'<span class="l"><a data-note="{l["id"]}">{html.escape(l["title"])}</a></span><span class="mute">{count(l)}</span>' for l in ls) + '</div><div class="gap"></div>')
    feed = ((f'<p class="h">favorites</p><ul class="plain favs">' + "".join(
                f'<li>{inline(i["text"])} <a class="mute" data-note="{l["id"]}">· {html.escape(l["title"])}</a></li>' for l, i in favs) + '</ul><div class="gap"></div>') if favs else "") \
        + group("portfolios", "portfolios") + group("lists", "lists")
    def plist(era):
        ps = [p for p in projects if p["era"] == era]
        return (f'<p class="h">{era}</p><div class="rows">' + "".join(
            f'<span class="l"><a data-note="{p["id"]}">{html.escape(p["name"])}</a></span><span>{inline(p["summary"])}</span>' for p in ps)
            + '</div><div class="gap"></div>') if ps else ""
    proj = plist("current") + plist("past")
    sub_form = ('<form class="subf"><input type="email" name="email" placeholder="your email" required autocomplete="email">'
                '<button>subscribe</button><span class="submsg mute"></span></form>')
    _rows = [(k, v) for k, v in _blog.fields(C("blog", "settings.md"))[0].items() if k not in ("title", "substack", "lead")]
    if blog:
        first = _blog.when(blog[-1]["date"])
        auto = (first.strftime("%B %Y").lower() + " · " if first else "") + f'{len(blog)} essay{"s" if len(blog) != 1 else ""}'
        _rows = [(k, v or auto) if k == "since" else (k, v) for k, v in _rows]
    blog_rows = ('<div class="gap"></div><div class="rows">' + "".join(f'<span class="l">{k}</span><span>{_blog.inline(v)}</span>' for k, v in _rows if v)
                 + '</div>') if any(v for _, v in _rows) else ""
    blogview = (f'<p class="btitle">{html.escape(blog_settings.get("title", "will’s blog"))}</p>{blog_rows}<div class="gap"></div><div class="gap"></div>{sub_form}'
                '<p class="mute sm">free, by email, sunday mornings. sent through substack.</p><div class="gap"></div><div class="gap"></div>'
                '<ol class="bl">' + "".join(f'<li><a data-note="blog/{b["no"]}"><span class="bn">{b["no"]}</span><span class="bt">{b["title"]}</span>'
                f'<span class="bd">{b["date"]}</span></a></li>' for b in blog) + '</ol>'
                + f'<div class="gap"></div><p class="mute sm">also on <a href="{SUB}" target="_blank" rel="noopener">substack ↗</a></p>')
    tag = lambda it: f'<li><a data-note="shop/{it["id"]}"><span class="nm">{html.escape(it["name"])}</span><i></i><span class="pr">${it["price"]}</span></a></li>'
    giftshop = (f'<p class="h">gift shop</p><p>{inline(shop_meta.get("intro", ""))}</p><div class="gap"></div>'
                + '<ul class="shelf">' + "".join(tag(it) for it in shop) + '</ul><div class="gap"></div>'
                + f'<p class="mute">{inline(shop_meta.get("outro", ""))}</p>') if shop else '<p class="mute">the gift shop opens soon.</p>'
    sig = a.get("signature photo", "").strip()
    name = html.escape(a.get("name", "")).replace("건", '<span class="k">건</span>')
    name = f'<a class="me" data-photo="{html.escape(sig)}">{name}</a>' if sig else name
    def line(k):
        v = a.get(k, "")
        if k == "find me" and ELSEWHERE:  # "here" drops down the list of links
            v = inline(v).replace('<a data-note="elsewhere">', '<a class="reveal-here">', 1)
            return f'<div class="hide"><p>{v}</p><ul class="drop more">' + "".join(f"<li>{inline(x)}</li>" for x in ELSEWHERE) + "</ul></div>" if v else ""
        if k == "random line":  # a random note from the guestbook, then leave one for the next person
            return f'<div class="rnd"><p>{inline(v)}</p><div class="rnd-box"></div></div>' if v and a.get("guestbook api") else ""
        return f"<p>{inline(v)}</p>" if v else ""
    def lrows(pairs):  # " | " starts a new line inside a row
        return '<div class="rows">' + "".join(f'<span class="l">{k}</span><span>{"<br>".join(inline(x.strip()) for x in v.split(" | "))}</span>' for k, v in pairs) + "</div>"
    letter = (f'<p>{inline(a.get("greeting", ""))}</p><p>{inline(a.get("intro", ""))}</p><div class="gap"></div>'
              + lrows([(k, a[k]) for k in ("currently", "background", "dream", "motivation") if a.get(k)])
              + '<div class="gap"></div>' + "".join(line(k) for k in ("message", "find me", "guestbook line", "random line"))
              + f'<div class="sign"><p>{inline(a.get("signoff", ""))}</p><p>{name}</p></div>')
    return f'''<section id="v-about" class="panel letter">{letter}</section>
<section id="v-projects" class="panel top">{proj}</section>
<section id="v-lists" class="panel top">{feed}</section>
<section id="v-shop" class="panel top">{giftshop}</section>
<section id="v-blog" class="panel top">{blogview}</section>
<div id="detail" class="panel"></div>'''

def page():
    css = open(os.path.join(ENGINE, "assets", "style.css"), encoding="utf-8").read()
    js = (open(os.path.join(ENGINE, "assets", "app.js"), encoding="utf-8").read()
          .replace("__PHOTOS__", json.dumps(PHOTOS)).replace("__META__", json.dumps(META, ensure_ascii=False))
          .replace("__NOTES__", json.dumps(NOTES, ensure_ascii=False))
          .replace("__CRYPTICS__", json.dumps([{**c, "answer": base64.b64encode(c["answer"].encode()).decode()} for c in cryptics], ensure_ascii=False))
          .replace("__SUB__", json.dumps(SUB)).replace("__BUILD__", json.dumps(datetime.datetime.now().strftime("%y%m%d%H%M")))
          .replace("__GUESTBOOK__", json.dumps(about.get("guestbook api", "")))
          .replace("__CAL__", json.dumps({"user": about.get("cal username", "").strip(), "page": about.get("booking page", "").strip(), "call": about.get("call", "30min"), "tour": about.get("tour", "telos-tour"), "email": "email@wabberjocky.co"})))
    def fit(url):  # near-square covers (like the lebron gif) show whole instead of cropped, so their words stay readable
        m = re.search(r"_(\d+)x(\d+)\.\w+$", url)
        return ' class="whole"' if m and 0.9 < int(m.group(1)) / int(m.group(2)) < 1.3 else ""
    bcells = "".join(f'<a data-note="blog/{b["no"]}" data-no="{b["no"]}">' + (f'<img src="{html.escape(b["cover"])}"{fit(b["cover"])} loading="lazy" alt="">' if b["cover"] else f'<span>{b["title"]}</span>') + '</a>' for b in blog)
    cells = "".join(f'<img src="photos/{f}" data-photo="{f}" class="{"tall" if f == ME else ""}" loading="lazy" alt="">' for f in PHOTOS)
    tabs = [("about", "about"), ("projects", "projects"), ("blog", "blog")] + [("lists", "lists")] * SHOW_LISTS + [("shop", "gift shop")] * bool(shop)
    nav = "".join(f'<a href="#{"" if v == "about" else v}" data-v="{v}">{label}</a>' for v, label in tabs)
    mark = '<a class="mark" href="#"><span class="a">wabberjocky</span><span class="b">jabberwocky</span></a>'
    name = html.escape(about.get("name", "wabberjocky"))
    desc = html.escape(f'{about.get("name","")}, {about.get("tagline","")}')
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{name}</title><meta name="description" content="{desc}"><meta property="og:title" content="{name}">'
            f'<meta property="og:description" content="{desc}"><meta property="og:image" content="https://wabberjocky.co/photos/{ME}">'
            f'<style>{css}</style></head><body><div class="wrap">'
            f'<div class="left"><div class="pics">{cells}</div><div class="bwall">{bcells}</div><div class="view"><a class="vx" href="#">close ✕</a><img alt=""><div class="vcap"></div></div><div class="note"></div></div>'
            f'<div class="text"><div class="top">{mark}<nav>{nav}</nav></div>{views()}'
            f'<div class="foot"><span class="clock" title="new york">{datetime.datetime.now(ZoneInfo("America/New_York")).strftime("%Y.%m.%d %H:%M")}</span></div></div></div><script>{js}</script></body></html>')

# ---------- write ----------

shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(os.path.join(OUT, "photos"))
for f in PHOTOS + EXTRA:
    src, dst = os.path.join(ROOT, "photos", f), os.path.join(OUT, "photos", f)
    if Image and os.path.getsize(src) > 900_000:  # shrink big uploads for the web
        try:
            im = Image.open(src)
            from PIL import ImageOps
            im = ImageOps.exif_transpose(im)
            im.thumbnail((1800, 1800))
            im.convert("RGB").save(dst, "JPEG", quality=82)
            continue
        except Exception:
            pass
    shutil.copy2(src, dst)
os.makedirs(os.path.join(OUT, "caption"), exist_ok=True)  # the private caption game at /caption
open(os.path.join(OUT, "caption", "index.html"), "w", encoding="utf-8").write(
    open(os.path.join(ENGINE, "assets", "caption.html"), encoding="utf-8").read()
    .replace("__PHOTOS__", json.dumps(PHOTOS))
    .replace("__CAPS__", json.dumps({f: {"place": caps.get(f, {}).get("place", ""), "cap": caps.get(f, {}).get("cap", ""), "d": short(dates.get(f))} for f in PHOTOS}, ensure_ascii=False))
    .replace("__GB__", json.dumps(about.get("guestbook api", ""))))
if os.path.isdir(os.path.join(ROOT, "pdfs")):
    shutil.copytree(os.path.join(ROOT, "pdfs"), os.path.join(OUT, "pdfs"), ignore=shutil.ignore_patterns(".*"))
    magazine.render(os.path.join(ROOT, "pdfs"), os.path.join(OUT, "pdfs"))
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page())
os.makedirs(os.path.join(OUT, "blog"), exist_ok=True)  # each essay's text, fetched when it's opened
for b in blog:
    json.dump({"body": b["body"]}, open(os.path.join(OUT, "blog", b["no"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
open(os.path.join(OUT, "CNAME"), "w").write("wabberjocky.co\n")
open(os.path.join(OUT, ".nojekyll"), "w").write("")
os.makedirs(os.path.join(OUT, "lists"), exist_ok=True)
for name in list_images:  # photos used in lists: from lists/images, else the photo wall
    src = next((p for p in (os.path.join(LISTDIR, "images", name), os.path.join(ROOT, "photos", name)) if os.path.exists(p)), None)
    if not src:
        print("lists: missing image", name)
        continue
    dst = os.path.join(OUT, "lists", name)
    if Image and os.path.getsize(src) > 900_000:
        try:
            from PIL import ImageOps
            im = ImageOps.exif_transpose(Image.open(src)); im.thumbnail((1800, 1800)); im.convert("RGB").save(dst, "JPEG", quality=82)
            continue
        except Exception:
            pass
    shutil.copy2(src, dst)
print(f"built {len(PHOTOS)} photos, {len(projects)} projects, {len(lists)} lists")

_blog.build(OUT)  # essay photos, and the old /mise address forwards to the blog tab
