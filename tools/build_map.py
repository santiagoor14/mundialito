"""Convierte world-atlas (TopoJSON) a trazos SVG con proyección Miller.

Uso: python3 -I tools/build_map.py <countries-110m.json> <salida.json>
"""
import json, math, sys

NUM2A2 = {
    "170": "co", "032": "ar", "076": "br", "858": "uy", "152": "cl", "218": "ec", "604": "pe",
    "862": "ve", "600": "py", "068": "bo", "484": "mx", "840": "us", "124": "ca", "188": "cr",
    "591": "pa", "388": "jm", "332": "ht", "620": "pt", "250": "fr", "724": "es", "826": "gb",
    "276": "de", "380": "it", "528": "nl", "056": "be", "191": "hr", "616": "pl", "756": "ch",
    "578": "no", "752": "se", "208": "dk", "040": "at", "203": "cz", "688": "rs", "300": "gr",
    "792": "tr", "804": "ua", "818": "eg", "686": "sn", "504": "ma", "566": "ng", "288": "gh",
    "120": "cm", "384": "ci", "012": "dz", "788": "tn", "710": "za", "132": "cv", "410": "kr",
    "392": "jp", "036": "au", "682": "sa", "364": "ir", "634": "qa", "156": "cn", "554": "nz",
    "860": "uz", "400": "jo",
}
W = 1000
LAT_MIN, LAT_MAX = -56.0, 80.0


def miller_y(lat):
    lat = max(LAT_MIN, min(LAT_MAX, lat))
    return 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * math.radians(lat)))


Y_TOP, Y_BOT = miller_y(LAT_MAX), miller_y(LAT_MIN)
SCALE = W / (2 * math.pi)
H = (Y_TOP - Y_BOT) * SCALE


def proj(lon, lat):
    return ((math.radians(lon) + math.pi) * SCALE, (Y_TOP - miller_y(lat)) * SCALE)


def main(src, dst):
    topo = json.load(open(src))
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx; y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(idx):
        pts = []
        for i in idx:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts.extend(a if not pts else a[1:])
        return pts

    out = {"w": W, "h": round(H, 1), "countries": {}, "land": []}
    for geo in topo["objects"]["countries"]["geometries"]:
        if geo.get("id") == "010":  # Antártida
            continue
        polys = geo["arcs"] if geo["type"] == "MultiPolygon" else [geo["arcs"]]
        d = []
        best = None
        for poly in polys:
            for k, r in enumerate(poly):
                raw = ring(r)
                # Los anillos que cruzan la línea de cambio de fecha se "desenrollan" (lon > 180)
                # para que no dibujen una raya por todo el mapa; lo que sobra queda fuera del borde.
                off, prev, fixed = 0, None, []
                for lon, lat in raw:
                    if prev is not None and abs(lon + off - prev) > 180:
                        off += -360 if lon + off > prev else 360
                    fixed.append((lon + off, lat)); prev = lon + off
                pts = [proj(*p) for p in fixed]
                if len(pts) < 3:
                    continue
                d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
                if k == 0:
                    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
                    area = (max(xs) - min(xs)) * (max(ys) - min(ys))
                    if not best or area > best[0]:
                        best = (area, min(xs), min(ys), max(xs), max(ys))
        path = "".join(d)
        a2 = NUM2A2.get(geo.get("id"))
        if a2 and best:
            _, x0, y0, x1, y1 = best
            out["countries"][a2] = {"d": path, "c": [round((x0 + x1) / 2, 1), round((y0 + y1) / 2, 1)],
                                    "b": [round(x0, 1), round(y0, 1), round(x1 - x0, 1), round(y1 - y0, 1)]}
        else:
            out["land"].append(path)
    # Ajustes manuales de centro (países con territorios lejanos)
    fix = {"us": (-98, 39), "fr": (2.5, 46.5), "no": (9, 61), "nl": (5.5, 52.2), "pt": (-8, 39.7),
           "es": (-3.7, 40.2), "gb": (-1.5, 52.5), "nz": (172, -41.5), "ec": (-78.4, -1.5),
           "cl": (-71, -33), "dk": (9.5, 56), "it": (12.5, 42.8), "jp": (138.5, 36.5)}
    for a2, (lon, lat) in fix.items():
        if a2 in out["countries"]:
            x, y = proj(lon, lat)
            out["countries"][a2]["c"] = [round(x, 1), round(y, 1)]
    for a2 in NUM2A2.values():
        if a2 not in out["countries"]:
            print("sin forma en 110m:", a2)
    json.dump(out, open(dst, "w"), separators=(",", ":"))
    print("ok", len(out["countries"]), "países,", len(out["land"]), "resto", "alto", out["h"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
