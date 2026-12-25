"""Recorta las láminas de assets_raw/ y deja PNG transparentes en assets/.

Uso:  pip install "rembg[cpu]" pillow scipy numpy
      python3 scripts/process_assets.py [players] [ui]      (sin argumentos: todo)

players_AAA_BBB.jpg  2 filas x 5 columnas → assets/players/NNN_nombre.png (520x600, pies abajo, misma escala)
ui_kit.jpg           → assets/ui/*.png (cajas en scripts/ui_boxes.json)
Los datos de cada jugador salen de scripts/players_src.txt y se escriben en data/players.json
"""
import json, pathlib, re, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW, OUT, UI = ROOT / "assets_raw", ROOT / "assets/players", ROOT / "assets/ui"
W, H = 520, 600                       # lienzo final
CX = [322, 805, 1288, 1771, 2254]     # centro de cada columna
ROWS = [(146, 726), (796, 1364)]      # alto útil de cada fila, sin el nombre
HALF = 244
_s = None


def session():
    global _s
    if _s is None:
        from rembg import new_session
        _s = new_session("isnet-general-use")
    return _s


def clean(im):
    """Quita restos sueltos: deja las piezas grandes (figura, balón) y borra lo casi transparente."""
    a = np.array(im); al = a[..., 3].astype(float)
    al = np.clip((al - 20) * 255 / 215, 0, 255)
    lab, n = nd.label(al > 60)
    if n > 1:
        size = nd.sum(al > 60, lab, range(1, n + 1)); big = [i + 1 for i, s in enumerate(size) if s > max(size) * .015]
        al *= nd.binary_dilation(np.isin(lab, big), iterations=2)
    a[..., 3] = al.astype("uint8"); return Image.fromarray(a)


def cut(job):
    sheet, k, name = job
    from rembg import remove
    im = Image.open(RAW / sheet).convert("RGB"); r, c = divmod(k, 5); y0, y1 = ROWS[r]; im = im.crop((CX[c] - HALF, y0, CX[c] + HALF, y1))
    I = np.asarray(im).astype(float); mf = RAW / ".masks" / name; mf.parent.mkdir(exist_ok=True)
    if not mf.exists(): remove(im, session=session(), only_mask=True).save(mf)   # lo lento se hace una sola vez
    al = np.asarray(Image.open(mf)).astype(float) / 255
    bg = np.median(I[al < .02], 0)
    al = np.clip((al - .08) / .84, 0, 1)
    # tarima: es gris y semitransparente, solo cerca de los pies
    ys = np.nonzero(al.max(1) > .9)[0]; low = np.arange(I.shape[0])[:, None] > ys.max() - (110 if name.startswith("006") else 60); odd = name.startswith("006"); gray = I.max(2) - I.min(2) < (34 if odd else 14)
    al = np.where(low & ((al < .85) | odd) & gray & (I.mean(2) > 95), 0, al)
    # huecos encerrados donde la máscara dudó (dientes, blancos): se rellenan; los vacíos reales quedan en 0
    lab, n = nd.label(al < .8); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    for i, sl in enumerate(nd.find_objects(lab), 1):
        if i in edge: continue
        q = lab[sl] == i
        if al[sl][q].mean() > .3: al[sl][q] = 1
    big, n = nd.label(al > .25); size = nd.sum(al > .25, big, range(1, n + 1)); keep = np.isin(big, [i + 1 for i, v in enumerate(size) if v > max(size) * (.5 if odd else .015)])
    al *= nd.binary_dilation(keep, iterations=2)
    rgb = np.clip((I - (1 - al[..., None]) * bg) / np.maximum(al, .3)[..., None], 0, 255); rgb = np.where(al[..., None] < .02, I, rgb)
    o = Image.fromarray(np.dstack([rgb, al * 255]).round().astype("uint8"))
    x0, t, x1, b = o.getchannel("A").point(lambda v: 255 * (v > 100)).getbbox(); x0 -= 2; t -= 2; x1 += 2; b += 1
    out = Image.new("RGBA", (W, H)); out.paste(o.crop((x0, t, x1, b)), ((W - x1 + x0) // 2, H - 8 - (b - t))); out.save(OUT / name)
    raw = Image.new("RGB", (W, H)); raw.paste(im.crop((x0, t, x1, b)), ((W - x1 + x0) // 2, H - 8 - (b - t))); raw.save(mf.with_suffix(".rgb.png"))
    return name, x1 - x0, b - t


def fix_balls():
    """Rellena los balones con parches y crea la versión sin balón para la patada (scripts/balls.json: [cx, cy, r, tipo])."""
    (OUT / "kick").mkdir(exist_ok=True); yy, xx = np.mgrid[0:H, 0:W]
    for n, (cx, cy, r, kind) in json.loads((ROOT / "scripts/balls.json").read_text()).items():
        f = next(OUT.glob(f"{int(n):03d}_*.png")); a = np.array(Image.open(f)); d = np.hypot(xx - cx, yy - cy)
        a[..., 3] = np.maximum(a[..., 3], np.clip(r - d, 0, 1) * 255 * (yy > cy - r * (.82 if kind == "foot" else 2)))
        raw = np.asarray(Image.open(RAW / ".masks" / f"{f.stem}.rgb.png")); a[..., :3] = np.where((d < r + 1)[..., None], raw, a[..., :3]); Image.fromarray(a).save(f)
        if kind == "held": continue
        cut = (d < r + 6) & (yy > cy - r + 7) if kind == "foot" else d < r + 3
        if kind == "foot": cut |= (yy > cy) & (abs(xx - cx) < r + 8)
        a[..., 3] = a[..., 3] * nd.gaussian_filter((~cut).astype(float), .7); lab, m = nd.label(a[..., 3] > 60); size = nd.sum(a[..., 3] > 60, lab, range(1, m + 1))
        a[..., 3] *= nd.binary_dilation(lab == 1 + int(np.argmax(size)), iterations=2)
        if n == "33":  # Roberto Carlos: el balón tapa el botín; se completa con el otro pie en espejo
            ax = 262; a[478:, ax:] = a[478:, ax - 1:2 * ax - W - 1:-1] if 2 * ax - W - 1 >= 0 else a[478:, ax:]
        Image.fromarray(a).save(OUT / "kick" / f.name)


def off_panel(im, fill):
    """Separa del panel oscuro del kit: estima el fondo con el borde del recorte y mide la diferencia.
    fill=True rellena el interior (botones y marcos cerrados); fill=False conserva el brillo suave."""
    a = np.asarray(im).astype(float); h, w, _ = a.shape; y, x = np.mgrid[0:h, 0:w]; x = x / w; y = y / h
    m = np.zeros((h, w), bool); m[:4] = m[-4:] = True; m[:, :4] = m[:, -4:] = True
    med = np.median(a[m], 0); m &= np.abs(a - med).sum(2) < 45          # descarta borde tocado por la figura
    B = np.stack([np.ones_like(x), x, y, x * y], 2); bg = np.stack([B @ np.linalg.lstsq(B[m], a[m][:, i], rcond=None)[0] for i in range(3)], 2)
    d = np.abs(a - bg).max(2); al = np.clip((d - (14 if fill else 12)) / (22 if fill else 70), 0, 1)
    if fill:
        solid = nd.binary_fill_holes(nd.binary_closing(np.pad(al > .55, 6), iterations=3))[6:-6, 6:-6]
        solid = nd.binary_opening(solid, iterations=2); lab, n = nd.label(solid); size = nd.sum(solid, lab, range(1, n + 1))
        solid = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > max(size) * .02]); al = nd.gaussian_filter(solid.astype(float), .8)
        rgb = a
    else:
        rgb = np.clip(bg + (a - bg) / np.maximum(al, .25)[..., None], 0, 255)  # quita el azul del panel en el brillo
    return Image.fromarray(np.dstack([rgb, al * 255]).astype("uint8"))


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip("_")


def roster():
    ps = []
    for ln in (ROOT / "scripts/players_src.txt").read_text().splitlines():
        if not ln.strip() or ln[0] == "#": continue
        name, short, country, num, pos, gid = [x.strip() for x in ln.split("|")]; n = len(ps) + 1
        ps.append({"n": n, "id": gid, "name": name, "short": short, "country": country, "number": int(num), "pos": pos, "image": f"assets/players/{n:03d}_{slug(short)}.png"})
    return ps


if __name__ == "__main__":
    what = sys.argv[1:] or ["players", "ui"]
    if "players" in what:
        OUT.mkdir(parents=True, exist_ok=True); ps = roster(); assert len(ps) == 100, len(ps)
        sheets = {int(f.stem.split("_")[1]): f.name for f in RAW.glob("players_*.jpg")}
        jobs = [(sheets[(i // 10) * 10 + 1], i % 10, pathlib.Path(p["image"]).name) for i, p in enumerate(ps)]
        only = [int(x) for x in what if x.isdigit()]; jobs = [j for i, j in enumerate(jobs) if not only or i + 1 in only]
        with ProcessPoolExecutor(3) as ex:
            for name, w, h in ex.map(cut, jobs): print(name, w, h, flush=True)
        if (ROOT / "scripts/balls.json").exists() and not only: fix_balls()
        (ROOT / "data").mkdir(exist_ok=True); (ROOT / "data/players.json").write_text(json.dumps(ps, ensure_ascii=False, indent=1) + "\n")
    if "balls" in what: fix_balls()
    if "ui" in what:
        UI.mkdir(parents=True, exist_ok=True)
        from rembg import remove
        kit = Image.open(RAW / "ui_kit.jpg").convert("RGB")
        for name, (box, mode) in json.loads((ROOT / "scripts/ui_boxes.json").read_text()).items():
            if "keep" in what and mode == "cut": continue  # rápido: solo los que no usan rembg
            o = kit.crop(box)
            if mode == "cut": o = clean(remove(o, session=session())); o = o.crop(o.getchannel("A").getbbox())
            elif mode != "raw": o = off_panel(o, mode == "panel"); o = o.crop(o.getchannel("A").point(lambda v: 255 * (v > 30)).getbbox())
            o.save(UI / f"{name}.png", optimize=True); print(name, o.size, flush=True)
