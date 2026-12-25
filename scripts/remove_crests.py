"""Borra escudos, logos y parches de las camisetas y reconstruye la tela debajo.
Lee assets_raw/players_original/ (láminas sin tocar) y escribe assets/players/.  Zonas: scripts/crests.json
  f = tela lisa · x = retoque chico (opcional: punto de donde tomar el color) · v = franjas verticales · h = franjas horizontales · c = estampado (copia la tela de al lado: dx, dy) · m = espejo (eje x) · p = polígono (punto de color, vértices)
Uso: python scripts/remove_crests.py [001 002 …]"""
import json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent; SRC, DST = ROOT / "assets_raw/players_original", ROOT / "assets/players"; Z = json.loads((ROOT / "scripts/crests.json").read_text())
def fit(img, ok, box):  # color liso con sombra suave (plano robusto) según la tela del contorno
    x0, y0, x1, y1 = box; Y, X = np.mgrid[y0:y1, x0:x1]; A = np.stack([np.ones_like(X), X - (x0 + x1) / 2, Y - (y0 + y1) / 2], -1).astype(float); P = img[y0:y1, x0:x1]
    ring = np.ones(X.shape, bool); ring[4:-4, 4:-4] = False; ring &= ok[y0:y1, x0:x1]
    if ring.sum() < 20: return None
    med = np.median(P[ring], 0); keep = ring & (np.abs(P - med).max(-1) < 45)
    if keep.sum() < 15: return None
    for _ in range(4): c, *_ = np.linalg.lstsq(A[keep], P[keep], rcond=None); d = np.abs(P - A @ c).max(-1); keep = ring & (d < 22) if (ring & (d < 22)).sum() > 15 else keep
    return A @ c
def flat(img, ok, box, ref):  # retoque chico: color de la tela alrededor (o de un punto dado) y borde redondeado
    x0, y0, x1, y1 = box; Y, X = np.mgrid[y0:y1, x0:x1]
    if ref: base = np.broadcast_to(np.median(img[ref[1] - 2:ref[1] + 3, ref[0] - 2:ref[0] + 3].reshape(-1, 3), 0), (*X.shape, 3)); e = ((X - (x0 + x1 - 1) / 2) / (x1 - x0) * 2) ** 2 + ((Y - (y0 + y1 - 1) / 2) / (y1 - y0) * 2) ** 2 <= 1.05
    else:
        a, b, c, d = max(0, y0 - 7), y1 + 7, max(0, x0 - 7), x1 + 7; k = ok[a:b, c:d].copy(); k[y0 - a:y1 - a, x0 - c:x1 - c] = False; Q = img[a:b, c:d]; v, u = np.mgrid[a:b, c:d]; k &= np.abs(Q - np.median(Q[k], 0)).max(-1) < 26
        A = lambda u, v: np.stack([np.ones_like(u), u - x0, v - y0], -1).astype(float); w, *_ = np.linalg.lstsq(A(u, v)[k], Q[k], rcond=None); base = A(X, Y) @ w; e = np.ones(X.shape, bool)
    return base, e
def fill(img, mask, base, wall):  # membrana: continúa la tela del borde hacia adentro, sin contagiarse de franjas, dedos o números (wall)
    d = img - base; d[wall] = 0; d[mask] = 0; m = mask[1:-1, 1:-1]
    for _ in range(500): avg = (d[:-2, 1:-1] + d[2:, 1:-1] + d[1:-1, :-2] + d[1:-1, 2:]) / 4; d[1:-1, 1:-1][m] = avg[m]
    out = img.copy(); out[mask] = (base + d)[mask]; return out
def border(mask, depth=7):  # lo que entra desde el borde de la zona es de la figura, no del escudo
    k = np.ones((3, 3), np.uint8); g = np.zeros_like(mask); g[[0, 1, -2, -1]] = True; g[:, [0, 1, -2, -1]] = True; g &= mask
    for _ in range(depth): g = (cv2.dilate(g.astype(np.uint8), k) > 0) & mask
    return g
def work(path):
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED); n = path.stem[:3]; img = im[..., :3].astype(float); ok = im[..., 3] > 200; ok = cv2.erode(ok.astype(np.uint8), np.ones((3, 3))) > 0; h, w = ok.shape
    for e in Z.get(n, []):
        if e[0] == "p":  # polígono relleno con el color de un punto, con sombra lateral suave
            rx, ry = e[1:3]; pts = np.array(e[3:], float).reshape(-1, 2); M = np.zeros((h * 4, w * 4), np.uint8); cv2.fillPoly(M, [(pts * 4).round().astype(np.int32)], 255); M = cv2.resize(M, (w, h), interpolation=cv2.INTER_AREA)[..., None] / 255
            col = np.median(img[ry - 2:ry + 3, rx - 2:rx + 3].reshape(-1, 3), 0); img = img * (1 - M) + (col + np.random.default_rng(7).normal(0, 1.2, (h, w, 1))) * M; continue
        m, x0, y0, x1, y1 = e[:5]; g = 6 if m == "f" else 1 if m == "x" else 2; x0, y0, x1, y1 = max(1, x0 - g), max(1, y0 - g), min(w - 1, x1 + g), min(h - 1, y1 + g); P = img[y0:y1, x0:x1].copy()
        if m == "x":
            base, e2 = flat(img, ok, (x0, y0, x1, y1), e[5:]); mask = (np.abs(P - base).max(-1) > 8) & e2; mask = (cv2.dilate(mask.astype(np.uint8), np.ones((3, 3))) > 0) & e2; new = base
        elif m == "f":
            base = fit(img, ok, (x0, y0, x1, y1))
            if base is None: print("sin tela", n, e); continue
            D = np.abs(P - base).max(-1); inside = im[y0:y1, x0:x1, 3] > 0; wall = border(D > 24) | ~inside; near = cv2.dilate(wall.astype(np.uint8), np.ones((3, 3))) > 0
            mask = cv2.morphologyEx(((D > 10) & ~wall).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7))); mask = cv2.dilate(mask, np.ones((5, 5))) > 0; mask[[0, -1]] = False; mask[:, [0, -1]] = False; mask &= inside & ~wall
            new = fill(P, mask, base, near & ~mask)
        elif m in "vh":
            Q = P if m == "v" else P.transpose(1, 0, 2); a, b = np.median(Q[:3], 0), np.median(Q[-3:], 0); t = np.linspace(0, 1, len(Q))[:, None, None]; new = a * (1 - t) + b * t; new = new if m == "v" else new.transpose(1, 0, 2); mask = np.ones(P.shape[:2], bool)
        else:
            mask = np.ones(P.shape[:2], bool)
            if m == "m": xs = np.clip((2 * e[5] - np.arange(x0, x1)).round().astype(int), 0, w - 1); new = img[y0:y1][:, xs].copy()
            else:
                dx, dy = e[5:]; src = img[y0 + dy:y1 + dy, x0 + dx:x1 + dx].round().astype(np.uint8); H, V = src.shape[:2]
                new = cv2.seamlessClone(src, img.round().astype(np.uint8), np.full((H, V), 255, np.uint8), ((x0 + x1) // 2, (y0 + y1) // 2), cv2.NORMAL_CLONE)[y0:y1, x0:x1].astype(float)
        f = cv2.GaussianBlur(np.pad(mask.astype(np.float32), 2)[2:-2, 2:-2], (3, 3), 0)[..., None]
        if m not in "fx": g = np.minimum.outer(np.r_[0:P.shape[0]], [999] * P.shape[1]); yy, xx = np.mgrid[:P.shape[0], :P.shape[1]]; f = np.clip(np.minimum.reduce([yy, xx, P.shape[0] - 1 - yy, P.shape[1] - 1 - xx]) / 3, 0, 1)[..., None]
        noise = np.random.default_rng(7).normal(0, 1.2, P.shape[:2])[..., None] * mask[..., None]; img[y0:y1, x0:x1] = np.clip(P * (1 - f) + (new + noise) * f, 0, 255)
    im[..., :3] = img.round().astype(np.uint8); out = DST / path.relative_to(SRC); out.parent.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(out), im)
if __name__ == "__main__":
    fs = [f for f in sorted(SRC.rglob("*.png")) if len(sys.argv) < 2 or f.stem[:3] in sys.argv[1:]]
    with ProcessPoolExecutor() as ex: list(ex.map(work, fs))
    print(len(fs), "láminas")
