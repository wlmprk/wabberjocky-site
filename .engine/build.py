"""Builds wabberjocky.co from the plain-text files in content/ into _site/.

Run locally with `python3 build.py`; GitHub runs it on every push.
"""
import html, json, os, re, shutil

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

about = dict(fields(open(C("about.md"), encoding="utf-8").read().splitlines()))

projects = []
for block in re.split(r"^## ", open(C("projects.md"), encoding="utf-8").read(), flags=re.M)[1:]:
    first, *rest = block.splitlines()
    m = re.match(r"(.+?)\s*\[(\w+)\]\s*$", first.strip())
    if not m:
        continue
    f = fields(rest)
    d = dict(f)
    projects.append({"id": m.group(2), "name": m.group(1), "summary": d.get("summary", ""),
                     "lead": d.get("lead", ""), "rows": [(k, v) for k, v in f if k not in ("summary", "lead")]})

def folder(name):
    items = []
    for fn in os.listdir(C(name)):
        if fn.endswith(".md") and fn.lower() != "readme.md" and not fn.startswith("_"):
            meta, paras = doc(C(name, fn))
            if not meta.get("title"):
                continue  # half-written notes stay off the site until they have a title
            items.append({"id": re.sub(r"\W+", "-", fn[:-3]).strip("-").lower(), "meta": meta, "paras": paras})
    return sorted(items, key=lambda i: i["meta"].get("date", ""), reverse=True)

writing = folder("writing")
logbook = folder("logbook")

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

PHOTOS = sorted(photo_files, key=lambda f: (f == ME, dates.get(f) or "9999"))
def short(d):
    return f"{d[2:4]}.{d[5:7]}.{d[8:10]}" if d else ""
META = {}
for f in PHOTOS:
    c = caps.get(f, {})
    bits = [short(dates.get(f))] + ([html.escape(c["place"])] if c.get("place") else [])
    META[f] = {"date": " · ".join(b for b in bits if b), "cap": inline(c["cap"]) if c.get("cap") else ""}

# ---------- left-side pages ----------

NOTES = {}
for p in projects:
    NOTES[p["id"]] = {"sec": "projects", "lead": inline(p["lead"] or p["name"] + "."),
                      "rows": [[k, inline(v)] for k, v in p["rows"]]}
for w in writing:
    m = w["meta"]
    NOTES["w-" + w["id"]] = {"sec": "writing", "lead": inline(m.get("title", "")) + ".", "date": m.get("date", ""),
                             "body": [inline(x) for x in w["paras"]]}
for l in logbook:
    m = l["meta"]
    NOTES["l-" + l["id"]] = {"sec": "logbook", "lead": f'{inline(m.get("title",""))}, {inline(m.get("by",""))}.',
                             "date": " · ".join(x for x in (m.get("type", ""), m.get("date", "")) if x),
                             "body": [inline(m["thought"])] * bool(m.get("thought")) + [inline(x) for x in l["paras"]]}

NOTES["guestbook"] = {"sec": "about", "lead": "guestbook. leave a note and your name.", "guest": True}
NOTES["book"] = {"sec": "about", "lead": "book a time with me.", "book": True}

# ---------- page ----------

HIDDEN = set()  # rows that stay folded behind ··· until clicked, like madqh's corners

def rows(pairs, cls="rows"):
    def val(k, v):
        return f'<span class="hide"><a class="reveal">···</a><span class="more">{inline(v)}</span></span>' if k in HIDDEN else inline(v)
    return f'<div class="{cls}">' + "".join(f'<span class="l">{k}</span><span>{val(k, v)}</span>' for k, v in pairs) + "</div>"

def views():
    a = about
    lists = {"writing": "", "logbook": ""}
    if writing:
        lists["writing"] = '<ul class="wlist">' + "".join(
            f'<li><span class="mute">{html.escape(w["meta"].get("date",""))}</span><span><a data-note="w-{w["id"]}">{inline(w["meta"].get("title",""))}</a>'
            f'<span class="dek">{inline(w["meta"].get("summary",""))}</span></span></li>' for w in writing) + "</ul>"
    else:
        lists["writing"] = f'<p>the first pieces are on their way. subscribe to <a href="https://wabberjocky.substack.com" target="_blank" rel="noopener">mise en place</a> to get them by email.</p>'
    if logbook:
        lists["logbook"] = '<ul class="wlist">' + "".join(
            f'<li><span class="mute">{html.escape(l["meta"].get("date",""))}</span><span><span class="kind">{html.escape(l["meta"].get("type",""))}</span> '
            f'<a data-note="l-{l["id"]}">{inline(l["meta"].get("title",""))}</a>, {inline(l["meta"].get("by",""))}'
            f'<span class="dek">{inline(l["meta"].get("thought",""))}</span></span></li>' for l in logbook) + "</ul>"
    else:
        lists["logbook"] = "<p>books, films, essays and references, with a line or two on each. the first entries are coming soon.</p>"
    proj = "".join(f'<span class="l"><a data-note="{p["id"]}">{html.escape(p["name"])}</a></span><span>{inline(p["summary"])}</span>' for p in projects)
    sig = a.get("signature photo", "").strip()
    name = html.escape(a.get("name", "")).replace("건", '<span class="k">건</span>')
    name = f'<a class="me" data-photo="{html.escape(sig)}">{name}</a>' if sig else name
    def line(k):
        v = a.get(k, "")
        if k == "find me" and a.get("elsewhere"):  # "here" unfolds the list in place
            v = inline(v).replace('<a data-note="elsewhere">', '<a class="reveal-here">', 1)
            return f'<p class="hide">{v}<span class="more"> {inline(a["elsewhere"])}</span></p>' if v else ""
        return f"<p>{inline(v)}</p>" if v else ""
    letter = (f'<p>{inline(a.get("greeting", ""))}</p><p>{inline(a.get("intro", ""))}</p><div class="gap"></div>'
              + rows([(k, a[k]) for k in ("currently", "background", "dream", "motivation") if a.get(k)])
              + '<div class="gap"></div>' + "".join(line(k) for k in ("message", "find me", "guestbook line"))
              + f'<div class="sign"><p>{inline(a.get("signoff", ""))}</p><p>{name}</p></div>')
    return f'''<section id="v-about" class="panel letter">{letter}</section>
<section id="v-projects" class="panel top"><div class="rows">{proj}</div></section>
<section id="v-writing" class="panel top">{lists["writing"]}</section>
<section id="v-logbook" class="panel top">{lists["logbook"]}</section>
<div id="detail" class="panel"></div>'''

def page():
    css = open(os.path.join(ENGINE, "assets", "style.css"), encoding="utf-8").read()
    js = (open(os.path.join(ENGINE, "assets", "app.js"), encoding="utf-8").read()
          .replace("__PHOTOS__", json.dumps(PHOTOS)).replace("__META__", json.dumps(META, ensure_ascii=False))
          .replace("__NOTES__", json.dumps(NOTES, ensure_ascii=False))
          .replace("__GUESTBOOK__", json.dumps(about.get("guestbook api", "")))
          .replace("__CAL__", json.dumps({"user": about.get("cal username", "").strip(), "call": about.get("call", "30min"), "tour": about.get("tour", "telos-tour"), "email": "email@wabberjocky.co"})))
    cells = "".join(f'<img src="photos/{f}" data-photo="{f}" class="{"tall" if f == ME else ""}" loading="lazy" alt="">' for f in PHOTOS)
    nav = "".join(f'<a href="#{"" if v == "about" else v}" data-v="{v}">{v}</a>' for v in ("about", "projects", "writing", "logbook"))
    mark = '<span class="mark"><span class="a">wabberjocky</span><span class="b">jabberwocky</span></span>'
    name = html.escape(about.get("name", "wabberjocky"))
    desc = html.escape(f'{about.get("name","")}, {about.get("tagline","")}')
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{name}</title><meta name="description" content="{desc}"><meta property="og:title" content="{name}">'
            f'<meta property="og:description" content="{desc}"><meta property="og:image" content="https://wabberjocky.co/photos/{ME}">'
            f'<style>{css}</style></head><body><div class="wrap">'
            f'<div class="left"><div class="pics">{cells}</div><div class="view"><a class="vx" href="#">close ✕</a><img alt=""><div class="vcap"></div></div><div class="note"></div></div>'
            f'<div class="text"><div class="top">{mark}<nav>{nav}</nav></div>{views()}'
            f'<div class="foot"><span>{inline(about.get("place",""))}</span></div></div></div><div class="wash"></div><script>{js}</script></body></html>')

# ---------- write ----------

shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(os.path.join(OUT, "photos"))
for f in PHOTOS:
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
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page())
open(os.path.join(OUT, "CNAME"), "w").write("wabberjocky.co\n")
open(os.path.join(OUT, ".nojekyll"), "w").write("")
print(f"built {len(PHOTOS)} photos, {len(projects)} projects, {len(writing)} writing, {len(logbook)} logbook")

import mise  # wabberjocky.co/mise, the essays
mise.build(OUT)
