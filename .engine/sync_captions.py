"""Saves captions written in the caption game (wabberjocky.co/caption) into content/photos.md.

GitHub runs this before each build. It prints the saved file names, one per line, so the
workflow can clear them from the guestbook worker afterwards.
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://wabberjocky-guestbook.wabberjocky-guestbook.workers.dev"
path = os.path.join(ROOT, "content", "photos.md")

try:
    live = json.load(urllib.request.urlopen(urllib.request.Request(API + "/captions", headers={"User-Agent": "wabberjocky.co"}), timeout=20))
except Exception as err:
    print("no captions fetched:", err, file=sys.stderr)
    sys.exit(0)
if not live:
    sys.exit(0)

lines = open(path, encoding="utf-8").read().split("\n")
seen = set()
out, i = [], 0
while i < len(lines):
    ln = lines[i]
    m = re.match(r"^\s*!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]", ln)
    out.append(ln)
    i += 1
    if m and m.group(1).strip() in live:
        f = m.group(1).strip()
        seen.add(f)
        while i < len(lines) and re.match(r"^\s*(place|caption):", lines[i]):
            i += 1  # replace the old place/caption lines
        out += [f"place: {live[f]['place']}", f"caption: {live[f]['cap']}"]
for f in live:
    if f not in seen:  # a photo that wasn't in the note yet
        out += ["---", "", f"![[{f}|400]]", f"place: {live[f]['place']}", f"caption: {live[f]['cap']}", ""]
open(path, "w", encoding="utf-8").write("\n".join(out))
print("\n".join(live))
