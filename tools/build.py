"""Arma el juego en un solo HTML.

  dist/artifact.html  → para publicar como enlace (sin <!doctype>, el visor lo envuelve)
  docs/               → app instalable (GitHub Pages): index.html, manifest, service worker e íconos

Uso (desde la carpeta del proyecto): python3 -I tools/build.py
"""
import base64, json, pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, DIST = ROOT / "src", ROOT / "dist"
PWA = ROOT / "docs"  # GitHub Pages publica esta carpeta
PWA.mkdir(parents=True, exist_ok=True)

DIST.mkdir(exist_ok=True)
# Retratos de los personajes 3D (los genera tools/render_heads.js)
R3D = ROOT / "assets/built/r3d"
uri = lambda f: "data:image/webp;base64," + base64.b64encode(f.read_bytes()).decode()
heads = "const HEADS3D=" + json.dumps({f.stem[2:]: uri(f) for f in sorted(R3D.glob("h-*.webp"))}) + ";\nconst HERO3D=" + json.dumps(uri(R3D / "hero.webp")) + ";\n"

body = (SRC / "shell.html").read_text()
# Se insertan con funciones para que las barras invertidas del contenido no se interpreten
for key, text in (("/*STYLE*/", (SRC / "style.css").read_text() + (SRC / "v2.css").read_text()),
                  ("/*ASSETS*/", (ROOT / "assets/built/assets.js").read_text()),
                  ("/*DATA*/", (SRC / "data.js").read_text() + (SRC / "historia.js").read_text()),
                  ("/*GAME3D*/", (ROOT / "assets/built/game3d.js").read_text().replace("</script", "<\\/script")),
                  ("/*V2*/", heads + (SRC / "v2.js").read_text()),
                  ("/*APP*/", (SRC / "app.js").read_text())):
    body = body.replace(key, text, 1)

(DIST / "artifact.html").write_text('<!DOCTYPE html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + body)

head = """<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#142047">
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
(PWA / "index.html").write_text(head + body.replace("<main", "</head>\n<body>\n<main", 1) + sw_reg + "\n</body>\n</html>\n")

(PWA / "manifest.webmanifest").write_text(json.dumps({
    "name": "Mundialito de Leyendas", "short_name": "Mundialito", "lang": "es",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
    "background_color": "#e8eefb", "theme_color": "#142047",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}, ensure_ascii=False, indent=1))

(PWA / "sw.js").write_text("""const CACHE = "mundialito-v2";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// Primero la red para el juego (así llegan las versiones nuevas) y caché si no hay internet.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then((res) => {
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
