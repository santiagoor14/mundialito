// Cabeza: superficie radial esculpida con funciones; todo lo demás (ojos, boca, pelo) se apoya en ella.
import * as THREE from "three";
import { sin, cos, PI, abs, max, min, sqrt, atan2, clamp, lerp, ss, g, rng, noise, curve, rgb, canvas, tex, grid, tube, merge, tint, V3 } from "./util.js";

export function headShape(o) {
  const W = .55 * (o.w || 1), HH = .66 * (o.h || 1), D = .56, jaw = (o.jaw ?? .3) * .78, nose = o.nose ?? 1, nw = o.noseW ?? 1, cheek = o.cheek ?? 1, chin = o.chin ?? 1;
  return (x, y, z) => {
    const j = ss(.18, 1.05, -y), a = W * (1 - jaw * j), d = D * (1 - .12 * j);
    // superelipse suave: más llena que una elipse
    const e = 2.25;
    let r = Math.pow(Math.pow(abs(x) / a, e) + Math.pow(abs(y) / HH, e) + Math.pow(abs(z) / d, e), -1 / e);
    if (z > 0) {
      const X = abs(x);
      r += .035 * cheek * g(X - .5, .2) * g(y + .32, .2);
      r -= .05 * g(X - .4, .15) * g(y + .12, .13);
      r += .018 * g(X - .32, .2) * g(y - .16, .07);
      r += .1 * nose * g(x, .068 * nw) * g(y + .4, y > -.4 ? .085 : .055);
      r += .045 * nose * g(x, .05) * g(y + .24, .15);
      r += .055 * nose * g(X - .1 * nw, .042 * nw) * g(y + .43, .05);
      r += .035 * chin * g(x, .24) * g(y + .88, .13);
      r += .022 * g(x, .22) * g(y + .64, .1);
    }
    return r;
  };
}
export const at = (R, x, y, z, off = 0) => { const l = Math.hypot(x, y, z), d = [x / l, y / l, z / l], r = R(...d) + off; return V3(d[0] * r, d[1] * r, d[2] * r); };
// Punto del rostro con x, y en unidades del modelo
export function face(R, x, y, off = 0) {
  let z = .5; for (let i = 0; i < 8; i++) { const l = Math.hypot(x, y, z), r = R(x / l, y / l, z / l) + off; z = sqrt(max(.0004, r * r - x * x - y * y)); }
  return V3(x, y, z);
}
const dirOf = (u, v) => { const p = (u - .5) * 2 * PI, t = v * PI; return [sin(p) * sin(t), -cos(t), cos(p) * sin(t)]; };

const LINE = [[0, .56], [.35, .58], [.62, .55], [.86, .42], [1.02, .12], [1.12, -.16], [1.3, -.3], [1.42, -.1], [1.62, .02], [1.85, -.2], [2.2, -.48], [3.15, -.62]];
export function hairMask(o) {
  const L = (o.line || LINE).map((p) => [p[0], p[1] + (o.lineUp || 0) * g(p[0], .5)]);
  return (x, y, z, soft = .05) => { const wob = (noise(x * 14 + 5, y * 14, z * 14 + 3) - .5) * .04; return ss(-soft, soft, y + wob - curve(L, abs(atan2(x, z)))[0]); };
}
export function beardMask(x, y, z, k = 1) {
  const f = abs(atan2(x, z)), X = abs(x);
  const top = curve([[0, -.5], [.2, -.5], [.36, -.6], [.6, -.66], [.85, -.5], [1.05, -.22], [1.2, .1], [1.35, .1]], f)[0];
  let m = ss(.05, -.05, y - top) * ss(1.38, 1.26, f) * ss(-1.02, -.94, y);
  const mouth = ss(.3, .24, X) * ss(-.77, -.71, y) * ss(-.555, -.585, y); m *= 1 - mouth * k;
  const phil = ss(.08, .02, X) * ss(-.52, -.57, y); return clamp(m - phil * .1);
}

function paintHead(o, mask) {
  const W = 512, H = 384, sk = rgb(o.skin), bl = rgb(o.blush || "#e8604a"), hc = rgb(o.hair), bc = rgb(o.beardColor || o.hair);
  return canvas(W, H, (c) => {
    const im = c.createImageData(W, H), a = im.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const [x, y, z] = dirOf((i + .5) / W, 1 - (j + .5) / H), X = abs(x), fr = z > 0 ? 1 : 0;
      let r = sk[0], gg = sk[1], b = sk[2];
      const mix = (c2, t) => { t = clamp(t); r = lerp(r, c2[0], t); gg = lerp(gg, c2[1], t); b = lerp(b, c2[2], t); };
      const k = o.blushAmt ?? .32;
      mix(bl, fr * k * g(X - .52, .17) * g(y + .36, .14)); mix(bl, fr * k * .9 * g(x, .1) * g(y + .42, .08)); mix(bl, k * .5 * g(X - 1, .25) * g(y + .2, .3));
      mix(bl, fr * k * .4 * g(x, .2) * g(y + .95, .15));
      const lum = 1 + .05 * fr * g(x, .4) * g(y - .3, .2) - .07 * ss(-.6, -1, y); r *= lum; gg *= lum; b *= lum;
      mix([sk[0] * .72, sk[1] * .6, sk[2] * .55], fr * .28 * g(X - .38, .13) * g(y + .02, .06));
      const dk = [sk[0] * .5, sk[1] * .36, sk[2] * .32];
      mix(dk, fr * .75 * g(X - .062 * (o.head?.noseW || 1), .022) * g(y + .485, .014)); mix(dk, fr * .4 * g(x, .12) * g(y + .515, .025)); mix(dk, fr * .22 * g(X - .165 * (o.head?.noseW || 1), .018) * g(y + .43, .045));
      mix([255, 240, 225], fr * .22 * g(x, .03) * g(y + .33, .08)); mix(dk, fr * .16 * g(x, .16) * g(y + .74, .025));
      if (o.freckles && fr) mix([150, 80, 50], ss(.73, .78, noise(x * 46, y * 46, z * 46)) * .4 * g(X - .4, .2) * g(y + .33, .1));
      const n = noise(x * 90, y * 90, z * 90);
      if (o.stubble) mix(bc, o.stubble * (.65 + .5 * n) * beardMask(x, y, z));
      if (o.beard) mix(bc, .92 * beardMask(x, y, z));
      let m = mask(x, y, z, o.fadeSoft || .07);
      if (o.fade) m *= lerp(o.fade, 1, ss(-.2, .5, y)) * (.82 + .3 * n);
      if (o.slit) { const s = abs(y - (.36 + (x - .75) * -.25)); if (x > .6 && z > -.1) m *= ss(.008, .02, s); }
      mix(hc, m);
      const q = (j * W + i) * 4; a[q] = r; a[q + 1] = gg; a[q + 2] = b; a[q + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  });
}
const HAIR_BUMP = {};
function hairBump(kind) {
  return HAIR_BUMP[kind] || (HAIR_BUMP[kind] = canvas(256, 256, (c) => {
    const r = rng(7); c.fillStyle = "#777"; c.fillRect(0, 0, 256, 256);
    if (kind === "strand") for (let i = 0; i < 500; i++) { const x = r() * 256, v = (r() * 200 + 28) | 0; c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = .6 + r() * 2.4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }
    else for (let i = 0; i < 5200; i++) { const x = r() * 256, y = r() * 256, v = (r() * 230) | 0, s = 1 + r() * 2.2; c.strokeStyle = `rgba(${v},${v},${v},.7)`; c.lineWidth = 1.1; c.beginPath(); c.arc(x, y, s, r() * 6, r() * 6 + 4); c.stroke(); }
  }));
}
export function hairMat(color, kind = "strand", rep = [1, 1], scale = 1) {
  return new THREE.MeshPhysicalMaterial({ color, vertexColors: true, roughness: kind === "strand" ? .5 : .85, bumpMap: tex(hairBump(kind), { srgb: false, repeat: rep }), bumpScale: scale * (kind === "strand" ? 2.2 : 5), sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#fff"), .35) });
}
// Mechón: hoja curva que nace en el cuero cabelludo
function clump(R, d, flow, len, w, { lift = .5, bend = 0, grav = 0, thick = .5, twist = 0, seg = 9, root = -.03, tip = .06 } = {}) {
  const p0 = at(R, ...d, root), n = V3(...d).normalize(), f = V3(...flow); f.addScaledVector(n, -f.dot(n)).normalize();
  const side = V3().crossVectors(n, f), pts = [], dir = f.clone().multiplyScalar(1 - lift).addScaledVector(n, lift).normalize(), p = p0.clone();
  for (let i = 0; i <= seg; i++) {
    pts.push(p.clone()); const s = i / seg;
    dir.addScaledVector(n, -bend / seg).addScaledVector(side, twist / seg); dir.y -= grav / seg; dir.normalize();
    p.addScaledVector(dir, len / seg);
    const l = p.length(), rr = R(p.x / l, p.y / l, p.z / l) + .02 * (1 - s); if (l < rr) p.multiplyScalar(rr / l);
  }
  const ge = tube(pts, (s) => { const q = w * Math.pow(sin(PI * clamp(.16 + s * .84)), .75) + w * tip * (1 - s); return [q, q * thick]; }, { seg: 8, nrm: () => n });
  const uv = ge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .45 + d[0]);
  return ge;
}
function ringlet(R, d, { len = .4, r = .05, coil = .06, turns = 3, dir, grav = 0, root = 0, seg = 20 }) {
  const p0 = at(R, ...d, root), t = V3(...(dir || d)).normalize(), a = V3(t.y, -t.x, .3).cross(t).normalize(), b = V3().crossVectors(t, a), c = p0.clone(), pts = [];
  const ph = (d[0] * 91 + d[1] * 57) % 6.28;
  for (let i = 0; i <= seg; i++) { const s = i / seg, an = ph + s * turns * 2 * PI, k = coil * ss(0, .2, s); pts.push(c.clone().addScaledVector(a, cos(an) * k).addScaledVector(b, sin(an) * k)); c.addScaledVector(t, len / seg); t.y -= grav / seg; t.normalize(); }
  return tube(pts, (s) => { const q = r * sqrt(max(.02, 1 - Math.pow(abs(s * 2 - 1), 6))); return [q, q]; }, { seg: 6 });
}
function* fib(n) { for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = sqrt(1 - y * y), a = i * 2.39996; yield [sin(a) * r, y, cos(a) * r]; } }

function shell(R, mask, thick, nu = 96, nv = 72) {
  return grid(nu, nv, (u, v) => { const d = dirOf(u, v), m = mask(...d, .09), p = at(R, ...d, m > .02 ? -.012 + thick(...d) * Math.sqrt(m) : -.05); return [p.x, p.y, p.z]; }, { seam: true });
}
const shade = (ge, r, amt) => { const k = 1 - amt / 2 + r() * amt; return tint(ge, k, k, k); };

const HAIR = {
  messi(o, R, mask, r) {
    const G = [];
    G.push(tint(shell(R, mask, (x, y) => .035 + .06 * ss(-.1, .7, y)), .82));
    for (const d of fib(520)) {
      const [x, y, z] = d; if (mask(x, y, z) < .55) continue;
      const top = ss(.3, .75, y), j = () => (r() - .5);
      if (y < .1 && r() < .2) continue;
      const flow = top > .3 ? [.8 + j() * .7, .25 + j() * .4, z > 0 ? .5 + j() * .8 : -.7] : [j() * .4, -1, -.45 + j() * .4];
      G.push(shade(clump(R, d, flow, lerp(.17, .36, top) * (.75 + r() * .5), lerp(.045, .068, top), { lift: lerp(.12, .42, top), bend: lerp(.2, 1.1, top), twist: j() * .9, thick: .5 }), r, .4));
    }
    // flequillo
    for (let i = 0; i < 16; i++) { const a = -.62 + i * .083; G.push(shade(clump(R, [sin(a), .66 + .05 * cos(a * 3), cos(a) * .85], [.75 + r() * .4, .55, .35], .3 + r() * .14, .062, { lift: .62, bend: 1.5, twist: -.5 + r() * .5 }), r, .35)); }
    return new THREE.Mesh(merge(G), hairMat(o.hair));
  },
  cr7(o, R, mask, r) {
    const G = [], top = (x, y, z) => ss(.5, .62, y + .1 * z) * mask(x, y, z);
    G.push(tint(shell(R, top, () => .07), .8));
    for (const d of fib(620)) {
      const [x, y, z] = d; if (top(x, y, z) < .5) continue;
      const f = ss(-.5, .75, z), j = () => r() - .5;
      G.push(shade(clump(R, d, [j() * .5 - x * .9 + .15, .5, -.9 + j() * .3], lerp(.2, .36, f) * (.8 + r() * .4) * (1 - .2 * ss(.3, .6, abs(x))), .05, { lift: lerp(.22, .62, f) * (1 - .25 * ss(.25, .6, abs(x))), bend: lerp(.7, .9, f), twist: j() * .5, thick: .55 }), r, .45));
    }
    for (let i = 0; i < 15; i++) { const a = -.66 + i * .094; G.push(shade(clump(R, [sin(a), .68, cos(a) * .82], [(r() - .5) * .5 + .2 - sin(a) * .8, .9, -.35], .4 + .08 * r() - abs(a) * .12, .062, { lift: .7 - abs(a) * .2, bend: 1.15, twist: (r() - .5) * .6 }), r, .4)); }
    return new THREE.Mesh(merge(G), hairMat(o.hair));
  },
  buzz(o, R, mask) {
    const t = o.hairT || .045;
    return new THREE.Mesh(tint(shell(R, mask, (x, y, z) => t * ss(-.25, .5, y) + .008 + (noise(x * 24, y * 24, z * 24) - .5) * .012), 1), hairMat(o.hair, "curl", [14, 8], 1));
  },
  afro(o, R, mask, r) {
    const G = [tint(shell(R, mask, (x, y) => .05 + .1 * ss(-.2, .6, y)), .85)];
    for (const d of fib(1500)) { if (mask(...d) < .6) continue; const q = new THREE.IcosahedronGeometry(.034 + r() * .02, 1); const p = at(R, ...d, .035 + .1 * ss(-.2, .6, d[1])); q.translate(p.x, p.y, p.z); G.push(shade(index(q), r, .35)); }
    return new THREE.Mesh(merge(G), hairMat(o.hair, "curl", [2, 2], .6));
  },
  pibe(o, R, mask, r) {
    const G = [tint(shell(R, mask, (x, y) => .2 + .1 * ss(-.5, .4, y)), .62)];
    for (const d of fib(980)) {
      const [x, y, z] = d, back = z < .25 && y > -.75; if (mask(x, y, z) < .5 && !(back && abs(x) > .2 && z < 0)) continue;
      const fr = ss(.3, .9, z), out = [x * 1.25, y * .75 + .12, z * (1 - .5 * fr)];
      G.push(shade(ringlet(R, d, { len: lerp(.52, .3, fr) * (.8 + r() * .45), r: .025 + r() * .012, coil: .05 + r() * .02, turns: 3 + r() * 1.2, seg: 22, dir: out, grav: .9 + r() * .5, root: .02 }), r, .5));
    }
    return new THREE.Mesh(merge(G), hairMat(o.hair, "strand", [2, 1], .7));
  },
  higuita(o, R, mask, r) {
    const G = [tint(shell(R, mask, (x, y) => .1 + .06 * ss(-.2, .4, y)), .3)];
    for (const d of fib(820)) {
      const [x, y, z] = d; const back = z < -.05 && y > -.7; if (mask(x, y, z) < .55 && !back) continue;
      const fr = ss(.35, .85, z), low = ss(.5, -.4, y);
      const hl = Math.hypot(x, z) || 1, out = y > .93 ? [x / hl, -.05, z / hl - .3] : [x * (1 + .3 * low), .35 * y - .1, z * (1 - fr * .8) - fr * .3 - .1];
      G.push(shade(ringlet(R, d, { len: lerp(.42, .62, low) * (fr > .3 ? .62 : 1) * (.85 + r() * .4), r: .027 + r() * .01, coil: .042 + r() * .016, turns: 3.4 + r(), seg: 24, dir: out, grav: 2.4, root: .03 }), r, .7));
    }
    return new THREE.Mesh(merge(G), hairMat(o.hair, "strand", [2, 1], .7));
  },
  short(o, R, mask, r) {
    const G = [tint(shell(R, mask, (x, y) => .03 + .05 * ss(-.1, .7, y)), .85)];
    for (const d of fib(560)) { const [x, y, z] = d; if (mask(x, y, z) < .6) continue; const top = ss(.25, .7, y); G.push(shade(clump(R, d, top > .4 ? [.6 + r() * .4, .1, .5 * (r() - .3)] : [0, -1, -.4], lerp(.12, .22, top), .055, { lift: lerp(.1, .3, top), bend: .8, twist: (r() - .5) * .5 }), r, .35)); }
    return new THREE.Mesh(merge(G), hairMat(o.hair));
  },
};
function index(q) { if (q.index) return q; const n = q.attributes.position.count; q.setIndex([...Array(n).keys()]); return q; }

function eyeTexture(iris) {
  return canvas(256, 256, (c) => {
    const gr = c.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, "#fff"); gr.addColorStop(.6, "#fdfaf7"); gr.addColorStop(1, "#d9cfcb"); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#1a0f0a"; c.beginPath(); c.arc(128, 128, 66, 0, 7); c.fill();
    const g2 = c.createRadialGradient(128, 150, 8, 128, 128, 62), [r, g3, b] = rgb(iris);
    g2.addColorStop(0, `rgb(${min(255, r * 1.9 + 30)},${min(255, g3 * 1.8 + 20)},${min(255, b * 1.6 + 10)})`); g2.addColorStop(.75, iris); g2.addColorStop(1, "#1a0f0a"); c.fillStyle = g2; c.beginPath(); c.arc(128, 128, 60, 0, 7); c.fill();
    const q = rng(3); for (let i = 0; i < 70; i++) { const a = q() * 6.28; c.strokeStyle = `rgba(${q() > .5 ? "255,220,170" : "30,10,0"},.16)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(128 + cos(a) * 30, 128 + sin(a) * 30); c.lineTo(128 + cos(a) * 57, 128 + sin(a) * 57); c.stroke(); }
    c.fillStyle = "#080404"; c.beginPath(); c.arc(128, 128, 33, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(150, 101, 15, 0, 7); c.fill(); c.globalAlpha = .75; c.beginPath(); c.arc(106, 156, 7, 0, 7); c.fill();
  });
}

export function buildHead(o, skinMat) {
  const R = headShape(o.head || {}), mask = hairMask(o), group = new THREE.Group(), r = rng(o.seed || 11);
  const mat = skinMat.clone(); mat.color.set("#ffffff"); mat.map = tex(paintHead(o, mask)); mat.onBeforeCompile = skinMat.onBeforeCompile;
  const skull = new THREE.Mesh(grid(112, 88, (u, v) => { const d = dirOf(u, v), p = at(R, ...d); return [p.x, p.y, p.z]; }, { seam: true }), mat); group.add(skull);
  // Orejas
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(), body = new THREE.SphereGeometry(1, 24, 18), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(y, z); p.setXYZ(i, x * .045 - (x > 0 ? .03 * g(rr, .45) : 0), y * .15 * (y < 0 ? .95 : 1), z * (.095 + .025 * y)); }
    body.computeVertexNormals(); ear.add(new THREE.Mesh(body, skinMat));
    const pts = []; for (let i = 0; i <= 20; i++) { const a = -2.2 + i / 20 * 4.2; pts.push(V3(.03, sin(a + PI / 2 + .2) * .135, -cos(a + PI / 2 + .2) * .088)); }
    ear.add(new THREE.Mesh(tube(pts, (q) => { const k = .02 * Math.sqrt(sin(PI * clamp(q, .04, .96))); return [k, k]; }, { seg: 8 }), skinMat));
    if (o.earring) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(.024, 1), new THREE.MeshStandardMaterial({ color: "#fff", metalness: .9, roughness: .05, flatShading: true })); e.position.set(.045, -.13, .02); ear.add(e); }
    const q = at(R, s, -.2, -.02, .03); ear.position.copy(q); ear.scale.x = s; ear.scale.multiplyScalar(o.ear || 1); ear.rotation.y = s * -.55; ear.rotation.z = s * -.12; group.add(ear);
  }
  // Ojos
  const eyes = [], eyeMat = new THREE.MeshPhysicalMaterial({ map: tex(eyeTexture(o.iris || "#6a3a1c")), roughness: .12, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .6 });
  const er = .14 * (o.eye || 1), ex = o.eyeX || .205, ey = -.075;
  for (const s of [-1, 1]) {
    const e = new THREE.Group(), c = face(R, s * ex, ey); e.position.copy(c); e.position.z -= er * .64; e.rotation.y = s * .16; group.add(e);
    const bg = new THREE.SphereGeometry(er, 32, 24), uv = bg.attributes.uv, bp = bg.attributes.position;
    for (let i = 0; i < uv.count; i++) { const x = bp.getX(i) / er, y = bp.getY(i) / er, z = bp.getZ(i) / er, k = Math.acos(clamp(z, -1, 1)) / (PI * .82), l = Math.hypot(x, y) || 1; uv.setXY(i, .5 + x / l * k, .5 + y / l * k); }
    const ball = new THREE.Mesh(bg, eyeMat); e.add(ball);
    const lidG = new THREE.SphereGeometry(er * 1.09, 32, 12, 0, 2 * PI, 0, PI / 2);
    const up = new THREE.Group(); up.add(new THREE.Mesh(lidG, skinMat));
    const lp = []; for (let i = 0; i <= 24; i++) { const a = PI * i / 24; lp.push(V3(cos(a) * er * 1.1, 0, sin(a) * er * 1.1)); }
    up.add(new THREE.Mesh(tube(lp, (q) => { const k = .0135 * Math.sqrt(sin(PI * clamp(q, .1, .9))); return [k, k * .9]; }, { seg: 6 }), new THREE.MeshStandardMaterial({ color: o.lash || "#1c100b", roughness: .7 })));
    e.add(up);
    const low = new THREE.Mesh(lidG, skinMat); low.rotation.x = PI + .74; low.scale.setScalar(.985); e.add(low);
    eyes.push({ ball, up, s });
  }
  // Cejas
  const browMat = hairMat(o.browColor || o.hair, "strand", [1, 1], .6), brows = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group(), pts = [], q = o.brow || {};
    for (let i = 0; i <= 14; i++) { const t = i / 14, x = s * lerp(.085, .335, t), y = .115 + (q.y || 0) + (q.arch ?? .045) * sin(PI * Math.pow(t, .8)) + (q.tilt || 0) * t; pts.push(face(R, x, y, .012)); }
    const ge = tube(pts, (t) => { const k = (q.w || .034) * Math.pow(sin(PI * clamp(.14 + t * .84)), .6) * (1 - .35 * t); return [k, k * .55]; }, { seg: 8, nrm: (t, p) => p.clone().normalize() });
    b.add(new THREE.Mesh(tint(ge, 1), browMat)); group.add(b); brows.push(b);
  }
  // Boca
  const m = { y: -.375, w: .15, smile: .05, open: .085, tilt: 0, ...o.mouth }, mouth = new THREE.Group(); group.add(mouth);
  const upY = (t) => m.y + m.smile * t * t + m.tilt * t, loY = (t) => upY(t) - m.open * Math.pow(max(0, 1 - Math.pow(abs(t), 2.4)), .62);
  const patch = (x0, x1, f0, f1, off, nu = 28, nv = 8) => grid(nu, nv, (u, v) => { const t = lerp(x0, x1, u), y = lerp(f1(t), f0(t), v), p = face(R, t * m.w, y, off); return [p.x, p.y, p.z]; });
  const dark = patch(-1, 1, upY, loY, .006), dc = []; for (let i = 0; i < dark.attributes.uv.count; i++) { const v = dark.attributes.uv.getY(i), k = lerp(.62, .16, v); dc.push(k, k * .16, k * .16); } dark.setAttribute("color", new THREE.Float32BufferAttribute(dc, 3));
  mouth.add(new THREE.Mesh(dark, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })));
  const th = m.teeth ?? .5, tl = (t) => max(loY(t) + .004, upY(t) - m.open * th * Math.pow(max(0, 1 - Math.pow(abs(t), 4)), .5));
  mouth.add(new THREE.Mesh(patch(-.95, .95, upY, tl, .013), new THREE.MeshPhysicalMaterial({ color: "#fffdf8", roughness: .22, clearcoat: .6 })));
  if (m.open > .06) mouth.add(new THREE.Mesh(patch(-.55, .55, (t) => loY(t) + m.open * .3 * sqrt(max(0, 1 - pow4(t / .55))), loY, .01), new THREE.MeshStandardMaterial({ color: "#d8615f", roughness: .45 })));
  const lipM = skinMat.clone(); lipM.color.set(o.lip || o.skin); if (!o.lip) lipM.color.lerp(new THREE.Color("#b5423a"), .38); lipM.roughness = .42;
  const lip = (f, k, dy) => { const pts = []; for (let i = 0; i <= 26; i++) { const t = -1.04 + 2.08 * i / 26, c = clamp(t, -1, 1); pts.push(face(R, t * m.w, f(c) + dy, .004)); } return new THREE.Mesh(tube(pts, (q) => { const w = k * Math.pow(sin(PI * clamp(q, .03, .97)), .5); return [w, w * .85]; }, { seg: 8, nrm: (t, p) => p.clone().normalize() }), lipM); };
  mouth.add(lip(upY, .0125, .006), lip(loY, .019, -.008));
  // Barba y bigote
  if (o.beard) {
    const bm = shell(R, (x, y, z) => beardMask(x, y, z), (x, y, z) => .014 + .06 * ss(-.7, -1, y) + (noise(x * 13, y * 7, z * 13) - .5) * .014, 128, 96), G = [tint(bm, .92)];
    for (const d of fib(1500)) { if (d[2] < -.05 || beardMask(...d) < .8 || d[1] > -.6) continue; const lo = ss(-.62, -.95, d[1]); G.push(shade(clump(R, d, [d[0] * .2 + (r() - .5) * .5, -1, .15], .055 + .075 * lo + .03 * r(), lerp(.016, .028, lo), { lift: .16, bend: .4, root: .004, seg: 5, twist: (r() - .5) }), r, .5)); }
    group.add(new THREE.Mesh(merge(G), hairMat(o.beardColor || o.hair)));
  }
  if (o.mustache) {
    const G = [], q = o.mustache;
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const t = i / 14, p = face(R, s * lerp(.012, .15, t), -.325 - .03 * t); const d = p.clone().normalize(); G.push(shade(clump(R, [d.x, d.y, d.z], [s * (.5 + t * .5), -.75 - (q.droop || 0) * t, 0], .085 + .035 * t, .025, { lift: .22, bend: .5, seg: 5, root: 0 }), r, .4)); }
    group.add(new THREE.Mesh(merge(G), hairMat(o.beardColor || o.hair)));
  }
  group.add(HAIR[o.style](o, R, mask, r));
  let gz = [0, 0];
  const api = { group, blink: 0, squint: 0, look: [0, 0], browUp: 0, update() {
    const open = lerp(o.lid ?? .6, -.62, clamp(api.blink + api.squint));
    eyes.forEach((e) => { e.up.rotation.x = -open; e.ball.rotation.y = api.look[0] - e.s * .1; e.ball.rotation.x = -api.look[1]; });
    brows.forEach((b) => { b.position.y = api.browUp * .035 - api.blink * .01; });
  } };
  api.update(); return api;
}
const pow4 = (x) => x * x * x * x;
