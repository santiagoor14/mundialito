"""Encuentra las articulaciones de cada figura plana (cuello, cadera, piernas, hombros) mirando su silueta.
Escribe data/rigs.json: {"p/001_x": {...}, "k/001_x": {...}} en píxeles del lienzo de 520×600.  Uso: python scripts/rig_sprites.py"""
import json, pathlib
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent; P = ROOT / "assets/players"
balls = json.loads((ROOT / "scripts/balls.json").read_text()); fijos = json.loads(f.read_text()) if (f := ROOT / "scripts/rigs_fijos.json").exists() else {}
def runs(row):
    d = np.diff(np.r_[0, row.astype(int), 0]); return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))
def rig(path, n, kick):
    m = np.asarray(Image.open(path).getchannel("A")) > 90; ys = np.nonzero(m.any(1))[0]; top, bot = int(ys[0]), int(ys[-1]); H = bot - top; at = lambda f: int(top + f * H)
    bl = balls.get(str(n)); held = bool(bl) and bl[3] == "held"; ball = bool(bl) and not held and not kick
    if ball: Y, X = np.mgrid[:600, :520]; m = m & (np.hypot(X - bl[0], Y - bl[1]) > bl[2] + 3)
    head = m[at(.1):at(.34)]; col = head.sum(0); hx = float((np.arange(520) * col ** 2).sum() / (col ** 2).sum())
    best = (999, at(.38))
    for y in range(at(.33), at(.41)):
        r = [q for q in runs(m[y]) if q[0] - 4 <= hx <= q[1] + 4]
        if r and r[0][1] - r[0][0] < best[0]: best = (r[0][1] - r[0][0], y)
    neck = min(best[1], at(.378)); ws = [q for y in range(at(.1), at(.26)) for q in runs(m[y]) if q[0] <= hx <= q[1]]; hw = float(np.median([max(hx - a, b - hx) for a, b in ws])) + 9; crotch = None
    for y in range(at(.95), at(.72), -1):  # el hueco entre las piernas, siguiéndolo hacia arriba
        r = [q for q in runs(m[y]) if q[1] - q[0] > 9]; g = [(a[1], b[0]) for a, b in zip(r, r[1:]) if b[0] - a[1] >= 3]
        if crotch: g = [v for v in g if v[0] - 12 <= crotch[1] <= v[1] + 12]
        g = [v for v in g if abs((v[0] + v[1]) / 2 - hx) < .13 * H]
        if g: q = min(g, key=lambda v: abs((v[0] + v[1]) / 2 - hx)); crotch = (y, (max(q[0], hx - .12 * H) + min(q[1], hx + .12 * H)) / 2)
        elif crotch and crotch[0] - y > 6: break
    lock = crotch is None or crotch[0] > at(.88); cy, cx = crotch if not lock else (at(.78), hx); r = [q for q in runs(m[max(0, int(cy) - 8)]) if q[0] - 6 <= cx <= q[1] + 6]
    tw = float(np.clip((r[0][1] - r[0][0]) / 2 if r else .13 * H, .1 * H, .145 * H)); foot, fy = [], []
    for s in (-1, 1):
        a = np.argwhere(m[int(cy) + 12:bot + 1]); a = a[(a[:, 1] - cx) * s > 0]; a = a[a[:, 0] > a[:, 0].max() - 32] if len(a) else a; foot.append(float(a[:, 1].mean()) if len(a) else cx + s * tw * .6); fy.append(int(cy) + 12 + int(a[:, 0].max()) if len(a) else bot)
    rr = [q for y in range(int(cy) + 2, int(cy) + 14, 3) for q in runs(m[min(599, y)]) if q[1] - q[0] > 9 and abs((q[0] + q[1]) / 2 - cx) < .15 * H]  # borde de la pantaloneta a cada lado
    sl, sr = [float(np.clip(v, .11 * H, .19 * H)) for v in (cx - min([q[0] for q in rr], default=cx - tw), max([q[1] for q in rr], default=cx + tw) - cx)]
    out = dict(top=top, hx=round(hx), neck=neck, cx=round(cx), cy=int(cy), tw=round(tw), hw=round(hw), sl=round(sl), sr=round(sr), bot=bot, fl=round(foot[0]), fr=round(foot[1]), yl=fy[0], yr=fy[1]); 
    if lock: out["lock"] = 1
    if ball: out["ball"] = 1
    if held: out["held"] = 1
    return (out := out | fijos.get(path.stem[:3], {})) | cuts(m, out)
def cuts(m, q):
    """Por dónde pasa el aire entre brazo y cuerpo (izquierda, derecha) y entre las piernas, cada 5 px.
    0 = no hay brazo en esa fila; -1 = el brazo está pegado al cuerpo. Devuelve también si cada brazo está libre."""
    H = q["bot"] - q["top"]; L, R, C, E = [], [], [], []; stuck = [0, 0]; pit = q["neck"] + .17 * H
    for i in range(121):
        y = min(599, i * 5); r = [v for v in runs(m[y]) if v[1] - v[0] > 3]; t = min(1, max(0, (y - q["neck"]) / (q["cy"] - q["neck"]))); c = q["hx"] + (q["cx"] - q["hx"]) * t; e = [0, 0]; mid = 0; ed = [None, None]
        if y <= q["cy"] + .1 * H and r:
            if y < q["cy"] - .17 * H: body = [v for v in r if v[0] - 6 <= c <= v[1] + 6]
            else: body = [v for v in r if not (L[-1] > 0 and (v[0] + v[1]) / 2 < L[-1]) and not (R[-1] > 0 and (v[0] + v[1]) / 2 > R[-1])]  # debajo de la cadera solo es brazo lo que ya venía siendo brazo
            if y < q["neck"]: r = [v for v in r if v in body or min(abs(v[0] - q["hx"]), abs(v[1] - q["hx"])) > q["hw"] + 6]  # rizos sueltos: son cabeza, no brazo
            if body:
                a, b = min(v[0] for v in body), max(v[1] for v in body); lim = q["hw"] + .1 * H if y < q["neck"] else None if y < pit else .045 * H
                ed = [a, b]
                for s, (edge, w, out) in enumerate([(a, c - a, [a - v[1] for v in r if v[1] <= a]), (b, b - c, [v[0] - b for v in r if v[0] >= b])]):
                    gap = min(out, default=None); wide = lim is not None and w > lim + (0 if y < q["neck"] else max(q["tw"], [q["sl"], q["sr"]][s] if y > q["cy"] - .12 * H else 0))
                    if y >= q["neck"] and y < pit: e[s] = -1
                    elif wide or (gap is not None and gap < 9): e[s] = -1; stuck[s] += 1
                    elif gap is not None: e[s] = round(edge + (gap / 2 if s else -gap / 2))
                    elif q["neck"] < y < q["cy"] - .15 * H and w > q["tw"] + .02 * H: e[s] = -1
        if y > q["cy"]:
            g = [(u[1] + v[0]) / 2 for u, v in zip(r, r[1:]) if v[0] - u[1] >= 3 and u[1] > q["cx"] - .16 * H and v[0] < q["cx"] + .16 * H]
            prev = C[-1] if any(C) else 0; g = [v for v in g if not prev or abs(v - prev) < 14]  # sin saltar a los huecos entre los taches
            if g: mid = round(min(g, key=lambda v: abs(v - (prev or q["cx"]))))
            elif prev:
                mid = prev
                for u in r:
                    if u[0] - 5 < mid < u[1] + 5: z = (u[0] + u[1]) / 2; mid = u[1] + 6 if abs(z - q["fl"]) < abs(z - q["fr"]) else u[0] - 6
        L.append(e[0]); R.append(e[1]); C.append(int(mid)); E.append(ed)
    for A, s in ((L, 0), (R, 1)):  # el corte sigue un poco más allá de la punta de cada mano
        src = list(A)
        for i in range(121):
            if src[i] == 0:
                for d in (1, -1, 2, -2, 3, -3, 4, -4):
                    v = src[i + d] if 0 <= i + d < 121 else 0
                    if v > 0: o = E[i][s]; A[i] = v if o is None else max(v, int(o) + 6) if s else min(v, int(o) - 6); break
    return dict(cl=L, cr=R, cm=C, al=.22 if stuck[0] > 1 else 1, ar=.22 if stuck[1] > 1 else 1)
if __name__ == "__main__":
    res = {}
    for f in sorted(P.glob("*.png")):
        n = int(f.stem[:3]); res["p/" + f.stem] = rig(f, n, False)
        if (P / "kick" / f.name).exists(): res["k/" + f.stem] = rig(P / "kick" / f.name, n, True)
    (ROOT / "data/rigs.json").write_text("{\n" + ",\n".join(f' "{k}": {json.dumps(v)}' for k, v in res.items()) + "\n}\n"); print(len(res), "figuras · piernas fijas:", [k for k, v in res.items() if v.get("lock")])
