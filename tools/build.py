"""Arma el juego en un solo HTML.

  dist/artifact.html  → para publicar como enlace (sin <!doctype>, el visor lo envuelve)
  docs/               → app instalable (GitHub Pages): index.html, manifest, service worker e íconos

Uso (desde la carpeta del proyecto): python3 -I tools/build.py
"""
import base64, json, pathlib, re
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, DIST = ROOT / "src", ROOT / "dist"
PWA = ROOT / "docs"  # GitHub Pages publica esta carpeta
PWA.mkdir(parents=True, exist_ok=True)

DIST.mkdir(exist_ok=True)
# Figuras y kit: PNG de assets/ → WebP livianos en docs/img (p: figura, k: patada sin balón, h: cara, ui: kit)
IMG = PWA / "img"; PLAY, KIT = ROOT / "assets/players", ROOT / "assets/ui"
def webp(src, dst, fit=None, q=86):
    if dst.exists() and dst.stat().st_mtime > max(src.stat().st_mtime, pathlib.Path(__file__).stat().st_mtime): return
    im = Image.open(src); dst.parent.mkdir(parents=True, exist_ok=True)
    if fit: im = fit(im)
    im.save(dst, "WEBP", quality=q, method=5)
def face(im):  # cuadro de la cabeza: desde arriba, centrado en lo más alto de la figura
    a = im.getchannel("A").point(lambda v: 255 * (v > 90)); x0, t, x1, b = a.getbbox(); s = int((b - t) * .47)
    hx = a.crop((130, t, 390, t + s * 3 // 5)).getbbox(); cx = 130 + (hx[0] + hx[2]) // 2
    return im.crop((cx - s // 2, t - 8, cx - s // 2 + s, t - 8 + s)).resize((168, 168), Image.LANCZOS)
roster = json.loads((ROOT / "data/players.json").read_text())
RIGS = json.loads((ROOT / "data/rigs.json").read_text()); RK = ["top", "bot", "hx", "hw", "neck", "cx", "cy", "tw", "fl", "yl", "fr", "yr", "sl", "sr", "cl", "cr", "cm", "al", "ar"]
rig = lambda k: [RIGS[k][q] for q in RK] + [RIGS[k].get("lock", 0), RIGS[k].get("ball", 0), RIGS[k].get("held", 0)]  # articulaciones (scripts/rig_sprites.py)
for p in roster:
    f = pathlib.Path(p["image"]).name; w = f[:-4] + ".webp"
    webp(PLAY / f, IMG / "p" / w); webp(PLAY / f, IMG / "h" / w, face, 82); p["kick"] = (PLAY / "kick" / f).exists()
    if p["kick"]: webp(PLAY / "kick" / f, IMG / "k" / w)
    p["rig"] = rig("p/" + w[:-5])
    if p["kick"]: p["rigk"] = rig("k/" + w[:-5])
    p["file"] = w[:-5]; p["top"] = round((592 - Image.open(PLAY / f).getchannel("A").point(lambda v: 255 * (v > 90)).getbbox()[1]) / 600, 3); p["c"] = p.pop("country"); del p["image"]
for f in [*(f for f in KIT.glob("*.png") if f.stem != "trofeo"), *(ROOT / "assets/built").glob("estadio.png")]: webp(f, IMG / "ui" / (f.stem + ".webp"), q=88)
data = "const ROSTER=" + json.dumps(roster, ensure_ascii=False, separators=(",", ":")) + ";\n"
(IMG / "ui/trofeo.webp").unlink(missing_ok=True)  # copia de un trofeo real y no se usa: no se publica
# El enlace privado va en un solo archivo (imágenes adentro); la app instalable las pide por separado
files = sorted(IMG.rglob("*.webp")); keys = [f.relative_to(IMG).as_posix()[:-5] for f in files]
inline = "const IMGS=" + json.dumps({k: "data:image/webp;base64," + base64.b64encode(f.read_bytes()).decode() for k, f in zip(keys, files)}) + ";\n"

body = (SRC / "shell.html").read_text()
# Se insertan con funciones para que las barras invertidas del contenido no se interpreten
for key, text in (("/*STYLE*/", (SRC / "style.css").read_text() + (SRC / "v2.css").read_text() + (SRC / "skin.css").read_text()),
                  ("/*ASSETS*/", re.sub(r"^const PHOTOS=.*?;\n", "", (ROOT / "assets/built/assets.js").read_text(), count=1, flags=re.S)),
                  ("/*DATA*/", (SRC / "data.js").read_text() + (SRC / "historia.js").read_text() + data + (SRC / "roster.js").read_text()),
                  ("/*GAME3D*/", (ROOT / "assets/built/game3d.js").read_text().replace("</script", "<\\/script")),
                  ("/*V2*/", (SRC / "v2.js").read_text()),
                  ("/*APP*/", (SRC / "app.js").read_text())):
    body = body.replace(key, text, 1)

(DIST / "artifact.html").write_text('<!DOCTYPE html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + body.replace("/*IMGS*/", inline, 1))

head = """<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0a1626">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Mundialito">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}</style>
"""
sw_reg = """<script>if("serviceWorker" in navigator){addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));}</script>"""
(PWA / "index.html").write_text(head + body.replace("/*IMGS*/", "const IMGS={};", 1).replace("<main", "</head>\n<body>\n<main", 1) + sw_reg + "\n</body>\n</html>\n")

(PWA / "manifest.webmanifest").write_text(json.dumps({
    "name": "Mundialito de Leyendas", "short_name": "Mundialito", "lang": "es",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
    "background_color": "#0a1626", "theme_color": "#0a1626",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}, ensure_ascii=False, indent=1))

(PWA / "sw.js").write_text("const IMG = " + json.dumps(["img/" + k + ".webp" for k in keys]) + ";\n" + """const CACHE = "mundialito-v2";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))))); caches.open(CACHE).then((c) => IMG.forEach((u) => c.add(u).catch(() => {}))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  // Si había una versión anterior abierta, la recarga para que pase sola a la nueva.
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (old.length) for (const w of await self.clients.matchAll({ type: "window" })) w.navigate(w.url).catch(() => {});
  })());
});
// Primero la red para el juego (así llegan las versiones nuevas) y caché si no hay internet.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, e.request.mode === "navigate" ? { cache: "no-cache" } : {}).then((res) => {
    const copy = res.clone();
    if (res.ok || res.type === "opaque") caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
""")


def icon(size):
    s = size
    im = Image.new("RGB", (s, s), "#ffc531")
    d = ImageDraw.Draw(im)
    d.rectangle([0, int(s * .72), s, s], fill="#2b5fe0")
    d.rectangle([0, int(s * .86), s, s], fill="#e8323c")
    r = s * .30
    cx, cy = s / 2, s * .45
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill="white", outline="#142047", width=max(2, s // 40))
    import math
    pent = [(cx + r * .42 * math.cos(math.radians(-90 + 72 * k)), cy + r * .42 * math.sin(math.radians(-90 + 72 * k))) for k in range(5)]
    d.polygon(pent, fill="#142047")
    for k in range(5):
        a = math.radians(-90 + 72 * k)
        px, py = cx + r * .86 * math.cos(a), cy + r * .86 * math.sin(a)
        d.ellipse([px - r * .16, py - r * .16, px + r * .16, py + r * .16], fill="#142047")
    return im


for n in (180, 192, 512):
    icon(n).save(PWA / f"icon-{n}.png")

print("artifact.html", round((DIST / "artifact.html").stat().st_size / 1024), "KB · pwa/index.html listo")
