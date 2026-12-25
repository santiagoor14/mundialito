// Balón clásico de 32 paneles, pintado y con relieve por código
import * as THREE from "three";
import { sin, cos, PI, ss, lerp, canvas, tex } from "./util.js";
export function buildBall() {
  const ph = (1 + Math.sqrt(5)) / 2, V = [], F = [];
  for (const a of [-1, 1]) for (const b of [-ph, ph]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, P = V.map(n);
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let l = j + 1; l < 12; l++) { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d(P[i], P[j]) > .4 && d(P[j], P[l]) > .4 && d(P[i], P[l]) > .4) F.push(n([0, 1, 2].map((q) => P[i][q] + P[j][q] + P[l][q]))); }
  const all = [...P.map((p) => [p, .945, 1]), ...F.map((p) => [p, .915, 0])], bump = canvas(512, 256, () => {});
  const bd = bump.getContext("2d"), bi = bd.createImageData(512, 256);
  const c = canvas(512, 256, (x) => { const im = x.createImageData(512, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) {
    const a = (i + .5) / 512 * 2 * PI, t = (j + .5) / 256 * PI, d = [-cos(a) * sin(t), cos(t), sin(a) * sin(t)]; let b1 = -9, b2 = -9, pen = 0;
    for (const [p, w, q] of all) { const e = (d[0] * p[0] + d[1] * p[1] + d[2] * p[2]) / w; if (e > b1) { b2 = b1; b1 = e; pen = q; } else if (e > b2) b2 = e; }
    const s = ss(.004, .02, b1 - b2), v = pen ? 26 : lerp(150, 250, s), q = (j * 512 + i) * 4; im.data[q] = v; im.data[q + 1] = v; im.data[q + 2] = pen ? 32 : v; im.data[q + 3] = 255; const k = 255 * ss(0, .05, b1 - b2); bi.data[q] = bi.data[q + 1] = bi.data[q + 2] = k; bi.data[q + 3] = 255;
  } x.putImageData(im, 0, 0); }); bd.putImageData(bi, 0, 0);
  const m = new THREE.Mesh(new THREE.SphereGeometry(.27, 40, 30), new THREE.MeshPhysicalMaterial({ map: tex(c), bumpMap: tex(bump, { srgb: false }), bumpScale: 4, roughness: .32, clearcoat: .5 }));
  m.castShadow = true; m.receiveShadow = true; return m;
}
