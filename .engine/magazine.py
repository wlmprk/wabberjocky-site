"""Magazine PDFs in pdfs/ -> page images for the reader on the site.

Each PDF becomes _site/pdfs/<name>/001.jpg, 002.jpg ... plus cover.jpg (small, for the row of thumbnails).
Rendering needs pymupdf; without it the site falls back to showing the PDF itself.
Pages are kept in .engine/_pages between builds, so a PDF is only rendered again when it changes.
"""
import hashlib, json, os, shutil

ENGINE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ENGINE, "_pages")
HEIGHT = 1500   # page height in pixels: sharp on a big screen, still light
COVER = 520

def render(pdf_dir, out_dir=None):
    """Returns {"file.pdf": {"stem", "pages", "ratio"}} for every PDF it could turn into pages."""
    try:
        import pymupdf
    except ImportError:
        print("magazine: pymupdf not installed, issues open as plain pdfs")
        return {}
    found = {}
    for fn in sorted(os.listdir(pdf_dir)) if os.path.isdir(pdf_dir) else []:
        if not fn.lower().endswith(".pdf"):
            continue
        src, stem = os.path.join(pdf_dir, fn), fn[:-4]
        digest = hashlib.sha1(open(src, "rb").read()).hexdigest()[:12]
        cache = os.path.join(CACHE, stem + "-" + digest)
        info = os.path.join(cache, "info.json")
        if not os.path.exists(info):
            shutil.rmtree(cache, ignore_errors=True)
            os.makedirs(cache)
            doc = pymupdf.open(src)
            for i, page in enumerate(doc, 1):
                zoom = HEIGHT / page.rect.height
                page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).save(os.path.join(cache, f"{i:03d}.jpg"), jpg_quality=80)
            zoom = COVER / doc[0].rect.height
            doc[0].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).save(os.path.join(cache, "cover.jpg"), jpg_quality=82)
            r = doc[0].rect
            json.dump({"pages": doc.page_count, "ratio": round(r.width / r.height, 4)}, open(info, "w"))
            print("magazine: rendered", fn, doc.page_count, "pages")
        meta = json.load(open(info))
        if out_dir:
            shutil.copytree(cache, os.path.join(out_dir, stem), ignore=shutil.ignore_patterns("info.json"), dirs_exist_ok=True)
        found[fn] = {"stem": stem, **meta}
    for old in os.listdir(CACHE) if os.path.isdir(CACHE) else []:  # drop pages of PDFs that changed or left
        if not any(old == v["stem"] + "-" + hashlib.sha1(open(os.path.join(pdf_dir, k), "rb").read()).hexdigest()[:12] for k, v in found.items()):
            shutil.rmtree(os.path.join(CACHE, old), ignore_errors=True)
    return found
