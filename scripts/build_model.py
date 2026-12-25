"""Convierte un modelo de IA (GLB sin huesos, muy pesado) en un jugador animable y liviano.

  python scripts/build_model.py pibe     lee scripts/models/pibe.json y assets_raw/, escribe assets/models/pibe.{glb,png}

1. se queda con una sola figura (si el GLB trae las dos vistas)  2. baja los triángulos
3. repinta la textura proyectando las vistas de frente y espalda  4. pone esqueleto y pesos
"""
import io, json, pathlib, struct, sys
import numpy as np, fast_simplification, xatlas, trimesh
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import binary_erosion, binary_fill_holes, distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
ROOT = pathlib.Path(__file__).resolve().parent.parent; RAW, OUT = ROOT / "assets_raw", ROOT / "assets/models"
SIZE = 2048

def read(path):
    b = path.read_bytes(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]; t = np.dtype({5126: "f4", 5125: "u4", 5123: "u2"}[a["componentType"]])
        w = t.itemsize * c; st = v.get("byteStride", w); r = np.frombuffer(B, "u1", st * (a["count"] - 1) + w, v.get("byteOffset", 0) + a.get("byteOffset", 0))
        return np.lib.stride_tricks.as_strided(r, (a["count"], w), (st, 1)).copy().view(t).reshape(-1, c)
    p = j["meshes"][0]["primitives"][0]; return acc(p["attributes"]["POSITION"]).astype(float), acc(p["indices"]).reshape(-1, 3).astype(int)

def raster(uv, F, W, H, depth=None):
    tid = np.full((H, W), -1, int); bc = np.zeros((H, W, 3), "f4"); zb = np.full((H, W), -1e9); P = uv[F]
    lo = np.floor(P.min(1)).astype(int); hi = np.ceil(P.max(1)).astype(int); d = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1])
    for i in np.nonzero(abs(d) > 1e-12)[0]:
        x0, y0 = max(0, lo[i, 0]), max(0, lo[i, 1]); x1, y1 = min(W, hi[i, 0] + 1), min(H, hi[i, 1] + 1)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); a, b, c = P[i]
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d[i]; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d[i]; w0 = 1 - w1 - w2; m = (w0 >= -.001) & (w1 >= -.001) & (w2 >= -.001)
        if depth is not None: z = w0 * depth[F[i, 0]] + w1 * depth[F[i, 1]] + w2 * depth[F[i, 2]]; m &= z > zb[y0:y1, x0:x1]; zb[y0:y1, x0:x1][m] = z[m]
        tid[y0:y1, x0:x1][m] = i; bc[y0:y1, x0:x1][m] = np.stack([w0, w1, w2], -1)[m]
    return tid, bc, zb

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bilinear(im, x, y):
    H, W = im.shape[:2]; x = np.clip(x - .5, 0, W - 1.001); y = np.clip(y - .5, 0, H - 1.001); i, j = x.astype(int), y.astype(int); u, v = (x - i)[:, None], (y - j)[:, None]
    return im[j, i] * (1 - u) * (1 - v) + im[j, i + 1] * u * (1 - v) + im[j + 1, i] * (1 - u) * v + im[j + 1, i + 1] * u * v

def pelo_cara(p, pelo, col, cx):  # sombras oscuras del pelo proyectadas en las mejillas: se descartan
    return ~(~pelo & (p[:, 1] > 385) & (p[:, 1] < 575) & (abs(p[:, 0] - cx) > 106) & (col.mean(1) < 118) & ~((abs(p[:, 1] - 470) < 32) & (abs(p[:, 0] - cx) < 112)))

def main(name):
    C = json.loads((ROOT / f"scripts/models/{name}.json").read_text()); P, F = read(RAW / C["glb"]); cx, floor = C["centro"], C["piso"]
    if C["lado"]: F = F[(np.sign(P[F][:, :, 0]) == C["lado"]).all(1)]
    m = trimesh.Trimesh(P, F, process=False); m.remove_unreferenced_vertices(); m.merge_vertices(merge_tex=True, merge_norm=True); parts = sorted(m.split(only_watertight=False), key=lambda q: -len(q.faces)); print("piezas", [len(q.faces) for q in parts[:8]])
    m = trimesh.util.concatenate([q for q in parts if len(q.faces) > 150]); V, F = fast_simplification.simplify(m.vertices.astype("f4"), m.faces.astype("u4"), target_count=C["triangulos"], agg=4)
    # todo pasa a píxeles de la imagen: x derecha, y abajo, z hacia la cámara
    k0 = (C["caja_x"][1] - C["caja_x"][0]) / np.ptp(V[:, 0]); k1 = C["alto"] / np.ptp(V[:, 1]); Q = np.stack([C["caja_x"][0] + (V[:, 0] - V[:, 0].min()) * k0, floor - (V[:, 1] - V[:, 1].min()) * k1, V[:, 2] * k0], 1).astype(float)
    vm, F, uv = xatlas.parametrize(np.stack([Q[:, 0], -Q[:, 1], Q[:, 2]], 1).astype("f4"), F.astype("u4")); F = F.astype(int); Q0 = Q; Q = Q[vm]
    tm = trimesh.Trimesh(np.stack([Q0[:, 0], -Q0[:, 1], Q0[:, 2]], 1), vm[F], process=False); N = tm.vertex_normals[vm] * [1, -1, 1]; print("triángulos", len(F), "vértices", len(Q))
    Z = C["zonas"]; zesp = Q[(Q[:, 1] > 660) & (Q[:, 1] < 760) & (abs(Q[:, 0] - cx) < 110), 2].min(); atras = lambda q: (q[:, 1] < Z["cuello"] + 45) & (q[:, 2] < zesp - 2)  # melena que cuelga detrás de la espalda
    # ── textura ──
    tid, bc, _ = raster(uv * SIZE, F, SIZE, SIZE); ok = tid >= 0; fi, b = F[tid[ok]], bc[ok][..., None]; pos = (Q[fi] * b).sum(1); nor = (N[fi] * b).sum(1); nor /= np.linalg.norm(nor, axis=1)[:, None] + 1e-9
    ref = np.asarray(Image.open(RAW / C["vistas"]).convert("RGB")).astype(float); H, W = ref.shape[:2]
    fondo = np.asarray(Image.open(RAW / f"{name}_mascara.png").convert("L")) > 200 if (RAW / f"{name}_mascara.png").exists() else (ref.max(2) - ref.min(2) > 45) | (ref.max(2) < 110)
    limpio = binary_erosion(binary_fill_holes(fondo), iterations=7); near = distance_transform_edt(~limpio, return_distances=False, return_indices=True); far = distance_transform_edt(~limpio); src = ref[near[0], near[1]]
    pares = np.array(C["pares"], float); warp = lambda a: RBFInterpolator(a[:, :2], a[:, 2:] - a[:, :2], kernel="thin_plate_spline", smoothing=30)
    wf, wb = warp(np.vstack([pares, C["cara"]])), warp(pares); pelo = (pos[:, 1] < Z["cuello"] + 14) | atras(pos)
    def visible(sgn):
        x = Q[:, 0] if sgn > 0 else 2 * cx - Q[:, 0]; _, _, zb = raster(np.stack([x, Q[:, 1]], 1), F, 2 * cx, H, sgn * Q[:, 2]); px = pos[:, 0] if sgn > 0 else 2 * cx - pos[:, 0]
        return sgn * pos[:, 2] > zb[np.clip(pos[:, 1].astype(int), 0, H - 1), np.clip(px.astype(int), 0, 2 * cx - 1)] - 12
    p2 = pos[:, :2]; a = p2 + wf(p2); c = p2 + wb(p2); c[:, 0] = C["centro_espalda"] + cx - c[:, 0]
    def look(q): i, j = np.clip(q[:, 1].astype(int), 0, H - 1), np.clip(q[:, 0].astype(int), 0, W - 1); return bilinear(src, q[:, 0], q[:, 1]), far[i, j] < 16
    ca, oa = look(a); cb, ob = look(c); wa = ss(.22, .6, nor[:, 2]) * visible(1) * oa; wc = ss(.22, .6, -nor[:, 2]) * visible(-1) * ob
    # pelo de costado y de arriba: los mismos rizos de la vista de espaldas, vistos desde esa dirección
    zc = pos[pelo, 2].mean(); es = C["centro_espalda"]; lat, _ = look(np.stack([es + (pos[:, 2] - zc) * .95, np.clip(pos[:, 1], 150, 560)], 1)); top, _ = look(np.stack([es + (pos[:, 0] - cx) * .8, 300 + (pos[:, 2] - zc) * .8], 1))
    fr = look(a)[0]; es_pelo = pelo & (np.hypot((pos[:, 0] - cx) / 150, (pos[:, 1] - 440) / 165) > 1)  # fuera del óvalo de la cara
    es_pelo |= pelo & (nor[:, 2] < .1) & (pos[:, 2] < zc)
    ws, wt = ss(.25, .8, abs(nor[:, 0])) * es_pelo, ss(.35, .85, -nor[:, 1]) * es_pelo
    peso = np.stack([wa, wc, ws * .8, wt * .8], 1); tot = peso.sum(1); col = (ca * peso[:, :1] + cb * peso[:, 1:2] + lat * peso[:, 2:3] + top * peso[:, 3:]) / np.maximum(tot, 1e-6)[:, None]
    # lo que ninguna vista muestra: color del punto pintado más cercano (también en espejo), sin cruzar de pelo a piel
    hombro = (pos[:, 1] > Z['cuello']) & (pos[:, 1] < Z['cuello'] + 55) & (abs(pos[:, 0] - cx) > 72) & (nor[:, 1] < -.15) & ~atras(pos)  # ahí la imagen muestra rizos encima de la camiseta
    es_pelo &= ~hombro; tot[hombro] = 0
    tot[~pelo_cara(pos, es_pelo, col, cx)] = 0
    bad = tot < .25; good = np.nonzero(tot > .6)[0][::3]
    for grupo in (es_pelo, ~es_pelo):
        g = good[grupo[good]]; t = np.nonzero(bad & grupo)[0]
        if not len(t) or not len(g): continue
        base = np.hstack([pos[g], nor[g] * 12]); mir = base * [-1, 1, 1, -1, 1, 1] + [2 * cx, 0, 0, 0, 0, 0]; tr = cKDTree(np.vstack([base, mir])); d, i = tr.query(np.hstack([pos[t], nor[t] * 12]), k=12); w = 1 / (d + 2) ** 2; col[t] = (col[np.r_[g, g][i]] * w[..., None]).sum(1) / w.sum(1)[:, None]
    g = good[(pos[good, 1] > Z['cuello'] + 62) & (pos[good, 1] < Z['cuello'] + 125) & (abs(pos[good, 0] - cx) < 190)]; t = np.nonzero(hombro)[0]; _, i = cKDTree(pos[g]).query(pos[t], k=40); col[t] = np.median(col[g][i], 1)
    print("sin vista directa: %.0f%%" % (bad.mean() * 100)); tex = np.zeros((SIZE, SIZE, 3)); tex[ok] = col; i = distance_transform_edt(~ok, return_distances=False, return_indices=True); tex = tex[i[0], i[1]]
    OUT.mkdir(parents=True, exist_ok=True); Image.fromarray(np.clip(tex, 0, 255).astype("u1")).save(OUT / f"{name}.png")
    # ── esqueleto ── (metros: la figura mide 1 de alto, los pies en 0)
    alto = C["alto"]; zm = np.median(Q[(Q[:, 1] > 700) & (Q[:, 1] < 900) & (abs(Q[:, 0] - cx) < 60), 2]); M = lambda x, y, z=0.: [(x - cx) / alto, (floor - y) / alto, z / alto]; B = C["huesos"]; J = [("cadera", None, M(*B["cadera"])), ("torso", "cadera", M(*B["torso"])), ("pecho", "torso", M(*B["pecho"])), ("cabeza", "pecho", M(*B["cabeza"]))]
    zat = lambda x, y, r=28: float(np.median(Q[np.hypot(Q[:, 0] - x, Q[:, 1] - y) < r, 2]) - zm) if (np.hypot(Q[:, 0] - x, Q[:, 1] - y) < r).any() else 0.
    for s, L in ((1, "D"), (-1, "I")):  # D: derecha del jugador (izquierda de la imagen)
        for h, pa in (("hombro", "pecho"), ("codo", "hombro"), ("muneca", "codo"), ("muslo", "cadera"), ("rodilla", "muslo"), ("tobillo", "rodilla")):
            x, y = B[h]; x = x if s > 0 else 2 * cx - x; J.append((h + L, pa if pa in ("pecho", "cadera") else pa + L, M(x, y, zat(x, y) if h != "tobillo" else 0)))
    ix = {n: i for i, (n, _, _) in enumerate(J)}; WT = np.zeros((len(Q), len(J))); x, y = Q[:, 0], Q[:, 1]; ax, ay = Z["axila"]
    head = 1 - ss(Z["cuello"] - 22, Z["cuello"] + 8, y); head = np.where(np.abs(x - cx) > 95, y < Z["cuello"] + 14, head).astype(float); head[atras(Q)] = 1
    legs = ss(Z["tiro"] - 45, Z["tiro"] + 35, y); body = (1 - head); left = np.ones(len(Q)) * body * (1 - legs)
    for s, L in ((1, "D"), (-1, "I")):
        xx = x if s > 0 else 2 * cx - x; lim = ax - np.maximum(0, y - ay) * .1; soft = np.interp(y, [ay - 90, ay, ay + 25], [34, 22, 5]); arm = (1 - ss(-soft, soft, xx - lim)) * body * (y < 990)
        def along(a, b, r):  # 0 antes de la articulación, 1 después
            a, b, u = np.array(B[a], float), np.array(B[b], float), None; d = (b - a) / np.linalg.norm(b - a); return ss(-r, r, (xx - b[0]) * d[0] + (y - b[1]) * d[1])
        e, w = along("hombro", "codo", 30), along("codo", "muneca", 20); WT[:, ix["hombro" + L]] = arm * (1 - e); WT[:, ix["codo" + L]] = arm * e * (1 - w); WT[:, ix["muneca" + L]] = arm * e * w; left -= arm * (1 - legs)
        g = legs * body * (y > 930) * ss(-14, 14, cx - xx); kn, an = ss(B["rodilla"][1] - 16, B["rodilla"][1] + 22, y), ss(B["tobillo"][1] - 16, B["tobillo"][1] + 16, y)
        WT[:, ix["muslo" + L]] = g * (1 - kn); WT[:, ix["rodilla" + L]] = g * kn * (1 - an); WT[:, ix["tobillo" + L]] = g * kn * an
    left = np.clip(left, 0, 1); t1 = ss(B["torso"][1] - 60, B["torso"][1] + 60, y); t2 = ss(B["pecho"][1] - 70, B["pecho"][1] + 70, y); WT[:, ix["cabeza"]] = head; WT[:, ix["cadera"]] += left * t1; WT[:, ix["torso"]] += left * (1 - t1) * t2; WT[:, ix["pecho"]] += left * (1 - t2)
    # melena y camiseta vienen pegadas: se cortan las hebras y se tapa el hueco con tela
    hd = WT[:, ix["cabeza"]]; ce = Q[F].mean(1); cut = (np.ptp(hd[F], 1) > .5) & ((abs(ce[:, 0] - cx) > 78) | (ce[:, 2] < zesp + 12)); D, F = F[cut], F[~cut]
    tela = np.nonzero((abs(y - Z["cuello"] - 85) < 14) & (abs(abs(x - cx) - 85) < 14) & (N[:, 2] > .8))[0]; ref_uv = uv[tela[0]]; pts = np.unique(D[hd[D] < .5]); add_ = []
    if len(pts):
        _, first = np.unique(vm[pts], return_index=True); pts = pts[first]; grp = trimesh.grouping.clusters(Q[pts], 62)
        for g in grp:
            q = pts[np.asarray(g, int)]
            if len(q) < 3: continue
            c = Q[q].mean(0); q = q[np.argsort(np.arctan2(Q[q, 2] - c[2], Q[q, 0] - c[0]))]; b0 = len(Q); Q = np.vstack([Q, c, Q[q]]); up = N[q].mean(0) + [0, -1, 0]; up /= np.linalg.norm(up); N = np.vstack([N, np.tile(up, (len(q) + 1, 1))]); uv = np.vstack([uv, np.tile(ref_uv, (len(q) + 1, 1))]); WT = np.vstack([WT, WT[q].mean(0), WT[q]])
            f = np.array([[b0, b0 + 1 + k, b0 + 1 + (k + 1) % len(q)] for k in range(len(q))]); U = Q * [1, -1, 1]; inv = (np.cross(U[f[:, 1]] - U[f[:, 0]], U[f[:, 2]] - U[f[:, 0]]) @ (up * [1, -1, 1])) < 0; f[inv] = f[inv][:, ::-1]; F = np.vstack([F, f]); add_.append(len(q))
    x, y = Q[:, 0], Q[:, 1]; print("hebras cortadas", len(D), "parches", add_)
    top4 = np.argsort(-WT, 1)[:, :4]; w4 = np.take_along_axis(WT, top4, 1); w4 /= w4.sum(1, keepdims=True); w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); assert WT.sum(1).min() > .05, WT.sum(1).min()
    # ── GLB compacto (la textura va aparte) ──
    X = np.stack([(x - cx) / alto, (floor - y) / alto, (Q[:, 2] - zm) / alto], 1).astype("f4"); n8 = np.round(np.c_[N * [1, -1, 1], np.zeros(len(N))] * 127).astype("i1"); parts, views, accs = [], [], []
    def add(arr, ty, ct, norm=False, target=34962, **k):
        raw = arr.tobytes(); raw += b"\0" * (-len(raw) % 4); st = arr.dtype.itemsize * arr.shape[1] if target == 34962 else None; views.append({"buffer": 0, "byteOffset": sum(map(len, parts)), "byteLength": len(raw), **({"target": target} if target else {}), **({"byteStride": st} if st else {})}); parts.append(raw)
        accs.append({"bufferView": len(views) - 1, "componentType": ct, "count": len(arr), "type": ty, **({"normalized": True} if norm else {}), **k}); return len(accs) - 1
    at = {"POSITION": add(X, "VEC3", 5126, min=X.min(0).tolist(), max=X.max(0).tolist()), "NORMAL": add(n8, "VEC3", 5120, True), "TEXCOORD_0": add(np.round(uv * 65535).astype("u2"), "VEC2", 5123, True), "JOINTS_0": add(top4.astype("u1"), "VEC4", 5121), "WEIGHTS_0": add(w8.astype("u1"), "VEC4", 5121, True)}
    fl = F if np.einsum("ij,ij->i", np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]), (N * [1, -1, 1])[F].mean(1)).sum() > 0 else F[:, ::-1]; idx = add(fl.reshape(-1, 1).astype("u2" if len(Q) < 65536 else "u4"), "SCALAR", 5123 if len(Q) < 65536 else 5125, target=34963)
    ib = np.tile(np.eye(4, dtype="f4"), (len(J), 1, 1)); 
    for i, (_, _, p) in enumerate(J): ib[i, 3, :3] = -np.array(p)
    ibm = add(ib.reshape(len(J), 16), "MAT4", 5126, target=None); at_ = {n: np.array(p) for n, _, p in J}
    nodes = [{"name": n, "translation": (at_[n] - (at_[pa] if pa else 0)).tolist(), **({"children": ch} if (ch := [ix[q] for q, pp, _ in J if pp == n]) else {})} for n, pa, _ in J] + [{"name": "malla", "mesh": 0, "skin": 0}]
    g = {"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0, len(J)]}], "nodes": nodes, "meshes": [{"primitives": [{"attributes": at, "indices": idx}]}], "skins": [{"joints": list(range(len(J))), "inverseBindMatrices": ibm, "skeleton": 0}], "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": sum(map(len, parts))}]}
    js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); bn = b"".join(parts); (OUT / f"{name}.glb").write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(bn)) + struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(bn), b"BIN\0") + bn); print("GLB", (28 + len(js) + len(bn)) // 1024, "KB")
if __name__ == "__main__": main(sys.argv[1])
