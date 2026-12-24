import * as THREE from "three";
export const { sin, cos, PI, abs, max, min, exp, sqrt, atan2, hypot, floor, pow } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const g = (x, s) => exp(-(x * x) / (2 * s * s));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const H = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const L = (a) => lerp(lerp(H(i, j, k + a), H(i + 1, j, k + a), u), lerp(H(i, j + 1, k + a), H(i + 1, j + 1, k + a), u), v);
  return lerp(L(0), L(1), w);
}
// Interpolación por puntos de control [x, valor...]
export function curve(pts, x) {
  if (x <= pts[0][0]) return pts[0].slice(1);
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const a = pts[i - 1], b = pts[i], t = (x - a[0]) / (b[0] - a[0]);
    // Catmull-Rom no uniforme simplificado: pendientes por diferencias finitas
    const p = pts[i - 2] || a, n = pts[i + 1] || b, h = b[0] - a[0];
    return a.slice(1).map((av, k) => {
      k++; const m0 = p === a ? (b[k] - av) / h : (b[k] - p[k]) / (b[0] - p[0]), m1 = n === b ? (b[k] - av) / h : (n[k] - av) / (n[0] - a[0]);
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * av + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * m1;
    });
  }
  return pts[pts.length - 1].slice(1);
}
export const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
export function tex(c, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// Malla de rejilla: fn(u, v) -> [x, y, z]
export function grid(nu, nv, fn, { flip = false, seam = false } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  if (seam) { // une las normales de la costura u=0 / u=1
    const n = geo.attributes.normal;
    for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu; const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  }
  return geo;
}
// Tubo de radio variable por una lista de puntos; rad(s) -> [ancho, grosor]; nrm(s) orienta la sección
export function tube(points, rad, { seg = 8, nrm, caps = true } = {}) {
  const n = points.length - 1, T = [], N = [], B = [];
  let pn = new THREE.Vector3();
  points.forEach((p, i) => {
    const t = new THREE.Vector3().subVectors(points[min(n, i + 1)], points[max(0, i - 1)]).normalize();
    let nn = nrm ? nrm(i / n, p).clone() : i ? pn.clone() : abs(t.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    nn.addScaledVector(t, -nn.dot(t)).normalize(); pn = nn; T.push(t); N.push(nn); B.push(new THREE.Vector3().crossVectors(t, nn));
  });
  return grid(seg, n, (u, v) => {
    const i = Math.round(v * n), a = -u * 2 * PI, [w, h] = rad(v), p = points[i];
    return [0, 1, 2].map((k) => p.getComponent(k) + B[i].getComponent(k) * cos(a) * w + N[i].getComponent(k) * sin(a) * h);
  }, { seam: true });
}
export function merge(geos) {
  let nv = 0, ni = 0; geos.forEach((q) => { nv += q.attributes.position.count; ni += q.index.count; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), I = new Uint32Array(ni);
  let o = 0, k = 0;
  geos.forEach((q) => {
    P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (q.attributes.uv) U.set(q.attributes.uv.array, o * 2); if (q.attributes.color) C.set(q.attributes.color.array, o * 3);
    const ix = q.index.array; for (let i = 0; i < ix.length; i++) I[k++] = ix[i] + o; o += q.attributes.position.count;
  });
  const r = new THREE.BufferGeometry();
  r.setAttribute("position", new THREE.BufferAttribute(P, 3)); r.setAttribute("normal", new THREE.BufferAttribute(N, 3)); r.setAttribute("uv", new THREE.BufferAttribute(U, 2)); r.setAttribute("color", new THREE.BufferAttribute(C, 3)); r.setIndex(new THREE.BufferAttribute(I, 1));
  return r;
}
export function tint(geo, r, g2 = r, b = r) { const n = geo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = g2; c[i * 3 + 2] = b; } geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); return geo; }
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
