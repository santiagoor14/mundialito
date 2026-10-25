"""Empaqueta fotos, banderas, créditos y mapa en assets/built/assets.js (todo como data: URIs).

Uso: python3 -I tools/build_assets.py <carpeta_raw> <map.json> <salida.js> [hoja_contactos.jpg]
"""
import base64, io, json, pathlib, sys
from PIL import Image, ImageOps

RAW, MAP, OUT = pathlib.Path(sys.argv[1]), sys.argv[2], pathlib.Path(sys.argv[3])
SHEET = sys.argv[4] if len(sys.argv) > 4 else None
W, H = 330, 440  # estampa 3:4

# Punto de enfoque (x, y en 0..1) para recortar cerca de la cara cuando la foto es amplia
FOCUS = {}
FOCUS.update(json.loads((pathlib.Path(__file__).parent / "focus.json").read_text()) if (pathlib.Path(__file__).parent / "focus.json").exists() else {})


def crop(img, fx, fy):
    img = ImageOps.exif_transpose(img).convert("RGB")
    iw, ih = img.size
    scale = max(W / iw, H / ih)
    zoom = FOCUS_ZOOM.get(cur, 1.0)
    scale *= zoom
    nw, nh = int(iw * scale + .5), int(ih * scale + .5)
    img = img.resize((nw, nh), Image.LANCZOS)
    left = min(max(int(fx * nw - W / 2), 0), nw - W)
    top = min(max(int(fy * nh - H / 2), 0), nh - H)
    return img.crop((left, top, left + W, top + H))


def uri(img, fmt="JPEG", q=74):
    buf = io.BytesIO()
    img.save(buf, fmt, quality=q, optimize=True) if fmt == "JPEG" else img.save(buf, fmt, optimize=True)
    return f"data:image/{fmt.lower()};base64," + base64.b64encode(buf.getvalue()).decode()


FOCUS_ZOOM = {k: v[2] for k, v in FOCUS.items() if len(v) > 2}
photos, thumbs = {}, []
for p in sorted((RAW / "photos").glob("*.img")):
    cur = p.stem
    fx, fy = FOCUS.get(cur, [0.5, 0.3])[:2]
    img = crop(Image.open(p), fx, fy)
    photos[cur] = uri(img)
    thumbs.append((cur, img))

flags = {}
for p in sorted((RAW / "flags").glob("*.png")):
    im = Image.open(p).convert("RGBA")
    im.thumbnail((200, 200), Image.LANCZOS)
    flags[p.stem] = uri(im, "PNG")

credits = json.loads((RAW / "photos.json").read_text())
world = json.loads(pathlib.Path(MAP).read_text())
js = ("const PHOTOS=" + json.dumps(photos) + ";\nconst FLAGS=" + json.dumps(flags) +
      ";\nconst CREDITS=" + json.dumps(credits, ensure_ascii=False) + ";\nconst WORLD=" +
      json.dumps(world, separators=(",", ":")) + ";\n")
OUT.write_text(js)
print("assets.js", round(len(js) / 1024), "KB ·", len(photos), "fotos ·", len(flags), "banderas")

if SHEET:
    from PIL import ImageDraw
    cols = 9
    rows = (len(thumbs) + cols - 1) // cols
    tw, th = W // 2, H // 2
    sheet = Image.new("RGB", (cols * tw, rows * (th + 16)), "white")
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(thumbs):
        x, y = (i % cols) * tw, (i // cols) * (th + 16)
        sheet.paste(im.resize((tw, th)), (x, y))
        d.text((x + 4, y + th + 2), name, fill="black")
    sheet.save(SHEET, quality=80)
