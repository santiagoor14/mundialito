// Cuerpo, uniforme (sin marcas ni escudos oficiales) y esqueleto articulado
import * as THREE from "three";
import { sin, cos, PI, abs, max, min, clamp, lerp, ss, g, noise, curve, canvas, tex, grid, tube, merge, tint, V3, rng } from "./util.js";
import { buildHead } from "./head.js";

const FONT = '"Lilita One", "Arial Black", Impact, sans-serif';
let weave, wrinkle;
function fabricBump() {
  return weave || (weave = canvas(512, 256, (c, w, h) => {
    const im = c.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = i / w * 2 * PI, x = cos(a), z = sin(a), y = j / h;
      const f = noise(x * 3 + y * 2, y * 5, z * 3) + .5 * noise(x * 7, y * 9 + x * 3, z * 7), k = 130 + 95 * (f - .75) + ((i + j) % 2) * 5;
      const q = (j * w + i) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = k; im.data[q + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  }));
}
const cloth = (map, color = "#fff") => new THREE.MeshPhysicalMaterial({ map, color, roughness: .72, sheen: .45, sheenRoughness: .45, sheenColor: new THREE.Color("#ffffff"), bumpMap: tex(fabricBump(), { srgb: false, repeat: [1, 1] }), bumpScale: 5 });

// Piel con un leve resplandor cálido en los bordes (simula la luz que atraviesa la piel)
export function skinMaterial(color) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .5, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color("#ffb59a") });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
      float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);
      outgoingLight += diffuseColor.rgb * vec3(1.0, .5, .36) * fr * .3;
      #include <opaque_fragment>`);
  };
  return m;
}

function jerseyTexture(k, num) {
  return tex(canvas(1024, 512, (c, W, H) => {
    c.fillStyle = k.base; c.fillRect(0, 0, W, H);
    if (k.stripes) { const n = 10, w = W / n; c.fillStyle = k.stripes; for (let i = 0; i < n; i++) c.fillRect((i + .5) * w - w * .25 - w * .5 * 0, 0, w * .5, H); }
    if (k.sash) { c.fillStyle = k.sash; c.fillRect(0, H * .4, W, 30); }
    if (k.side) { c.fillStyle = k.side; for (const x of [W * .25, W * .75]) c.fillRect(x - 9, 0, 18, H); }
    c.fillStyle = k.trim; c.fillRect(0, H - 14, W, 14);
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(255,255,255,.08)"); gr.addColorStop(1, "rgba(0,0,0,.12)"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // número delante y detrás
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    const N = (x, y, s) => { c.font = `${s}px ${FONT}`; if (k.numEdge) { c.strokeStyle = k.numEdge; c.lineWidth = s * .13; c.strokeText(num, x, y); } c.fillStyle = k.num; c.fillText(num, x, y); };
    N(W / 2, H * .57, 120); c.save(); c.translate(0, H * .52); N(8 + 0, 0, 0.1); c.restore();
    for (const x of [0, W]) N(x, H * .52, 215);
    // escudo propio del Mundialito: estrella
    const x = W / 2 + 92, y = H * .36; c.fillStyle = "#ffc531"; c.strokeStyle = "rgba(20,32,71,.85)"; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 23, y - 25); c.lineTo(x + 23, y - 25); c.lineTo(x + 23, y + 6); c.quadraticCurveTo(x + 18, y + 24, x, y + 33); c.quadraticCurveTo(x - 18, y + 24, x - 23, y + 6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#142047"; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? 6 : 14; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.fill();
  }));
}
const bandTexture = (k, base, trim, extra) => tex(canvas(512, 256, (c, W, H) => { c.fillStyle = base; c.fillRect(0, 0, W, H); if (trim) { c.fillStyle = trim; c.fillRect(0, H - 34, W, 34); } extra && extra(c, W, H); }));

// Sección tipo superelipse
const ring = (u, a, b, e = 2.5) => { const t = (u - .5) * 2 * PI, s = sin(t), c = cos(t); return [Math.sign(s) * Math.pow(abs(s), 2 / e) * a, Math.sign(c) * Math.pow(abs(c), 2 / e) * b]; };

function capsulePath(pts, rad, seg = 14) { return tube(pts, rad, { seg, nrm: () => V3(0, 0, 1) }); }
function limb(len, r0, r1, bulge = 0, bz = 0) {
  const pts = []; for (let i = 0; i <= 12; i++) pts.push(V3(0, -len * i / 12, 0));
  return grid(18, 14, (u, v) => { const s = clamp(v * 1.0), a = -u * 2 * PI, r = lerp(r0, r1, s) + bulge * g(s - .35, .2); return [cos(a) * r, -len * s, sin(a) * r - bz * g(s - .35, .2)]; }, { seam: true, flip: true });
}
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z);

// Mano: palma + 4 dedos + pulgar. pose: relax, fist, open, thumb
function hand(s, pose) {
  const P = [], palm = ball(1, 0, -.085, .004, .042, .085, .07), curl = { relax: .55, fist: 1.75, open: .12, thumb: 1.75 }[pose];
  P.push(palm, ball(.047, 0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const z = .05 - i * .034, L = [.036, .041, .039, .031][i], pts = [V3(0, -.125, z)], a0 = curl * .5; let a = a0, y = -.125, x = 0;
    for (let k = 0; k < 6; k++) { a += curl * .23 * (k ? 1 : .4); y -= cos(a) * L * .62; x -= s * sin(a) * L * .62; pts.push(V3(x, y, z * (pose === "open" ? 1 + k * .1 : 1 - k * .02))); }
    P.push(tube(pts, (q) => { const r = .0215 * Math.sqrt(max(.02, 1 - Math.pow(q, 9))); return [r, r]; }, { seg: 8 }));
    P.push(ball(.0195, ...pts[pts.length - 1].toArray()));
  }
  const up = pose === "thumb", th = up ? [V3(-s * .01, -.05, .05), V3(-s * .01, -.06, .1), V3(-s * .01, -.055, .15), V3(-s * .005, -.045, .2)] : pose === "fist" ? [V3(0, -.05, .05), V3(-s * .04, -.09, .075), V3(-s * .07, -.13, .06), V3(-s * .075, -.15, .03)] : [V3(0, -.045, .04), V3(-s * .015, -.08, .085), V3(-s * .025, -.12, .1), V3(-s * .03, -.15, .105)];
  P.push(tube(th, (q) => { const r = .0255 * (1 - .12 * q); return [r, r]; }, { seg: 8 }), ball(.0225, ...th[3].toArray()));
  return merge(P);
}
function glove(s, col) {
  const G = new THREE.Group(), h = hand(s, "open"), m = new THREE.MeshPhysicalMaterial({ color: col, roughness: .6, sheen: .4 });
  const a = new THREE.Mesh(h, m); a.scale.set(1.7, 1.42, 1.5); G.add(a);
  const c = new THREE.Mesh(grid(16, 3, (u, v) => { const t = -u * 2 * PI, r = .085 + .01 * sin(v * PI); return [cos(t) * r, .1 - v * .13, sin(t) * r]; }, { flip: true, seam: true }), new THREE.MeshStandardMaterial({ color: "#142047", roughness: .7, side: 2 })); G.add(c);
  return G;
}

function shoe(o) {
  const G = new THREE.Group(), col = new THREE.Color(o.shoe[0]), c2 = new THREE.Color(o.shoe[1]);
  // Capellada: secciones a lo largo del pie
  const K = [[0, .06, .1, 0], [.08, .1, .17, 0], [.25, .108, .19, 0], [.42, .108, .155, 0], [.6, .118, .115, 0], [.8, .118, .088, 0], [.93, .09, .062, 0], [1, .03, .03, 0]];
  const up = grid(24, 26, (u, v) => { const [w, h] = curve(K, v), a = u * 2 * PI, x = cos(a) * w, y = sin(a); return [x * (y < 0 ? 1.02 : 1 - .22 * y), y < 0 ? y * .012 : Math.pow(y, .85) * h, -.13 + v * .45]; }, { flip: true, seam: true });
  const p = up.attributes.position, cc = []; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), t = ss(-.02, .02, sin(z * 24 + y * 30 + 1) - .55) * ss(.02, .05, y) * ss(.17, .13, abs(z - .06)), q = col.clone().lerp(c2, o.shoeGrad ? clamp((z + .13) / .45) * .85 : t); cc.push(q.r, q.g, q.b); }
  up.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));
  G.add(new THREE.Mesh(up, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .5, clearcoatRoughness: .3 })));
  const S = [], sole = grid(24, 26, (u, v) => { const [w] = curve(K, v), a = u * 2 * PI; return [cos(a) * (w + .008), -.012 + sin(a) * .02, -.135 + v * .462]; }, { flip: true, seam: true }); S.push(sole);
  for (const [x, z] of [[-.065, .22], [.065, .22], [0, .28], [-.075, .1], [.075, .1], [-.055, -.08], [.055, -.08]]) S.push(new THREE.CylinderGeometry(.021, .014, .04, 10).translate(x, -.045, z));
  G.add(new THREE.Mesh(merge(S), new THREE.MeshStandardMaterial({ color: o.shoe[2] || c2, roughness: .4 })));
  const L = []; for (let i = 0; i < 4; i++) { const z = .035 + i * .034, y = curve(K, (z + .13) / .45)[1] + .004; L.push(tube([V3(-.05, y - .022, z), V3(-.02, y, z + .006), V3(.02, y, z - .006), V3(.05, y - .022, z)], () => [.0085, .0085], { seg: 6 })); }
  G.add(new THREE.Mesh(merge(L), new THREE.MeshStandardMaterial({ color: o.shoe[3] || "#ffffff", roughness: .8 })));
  return G;
}

const TORSO = [[0, .385, .285], [.06, .39, .29], [.3, .355, .275], [.6, .37, .28], [.8, .39, .265], [.92, .36, .235], [1.0, .27, .2], [1.06, .19, .17], [1.1, .15, .145]];

export function buildCharacter(o) {
  const root = new THREE.Group(), rig = { root }, skin = skinMaterial(o.skin), k = o.kit;
  const J = (parent, x, y, z, order) => { const q = new THREE.Group(); q.position.set(x, y, z); if (order) q.rotation.order = order; parent.add(q); return q; };
  const add = (p, geo, mat) => { const m = new THREE.Mesh(geo, mat); p.add(m); return m; };
  rig.body = J(root, 0, 0, 0);
  rig.hips = J(rig.body, 0, 1.36, 0); rig.spine = J(rig.hips, 0, 0, 0);
  // Torso
  add(rig.spine, grid(64, 40, (u, v) => { const y = v * 1.1, [a, b] = curve(TORSO, y), [x, z] = ring(u, a, b, lerp(2.7, 2.1, ss(.7, 1.1, y))); const f = .008 * (noise(x * 6, y * 5, z * 6 + 9) - .5) * (1 - v); return [x * (1 + f * 3), y - .06 * ss(.9, 1.1, y) * max(0, z / b) , z * (1 + f * 4) + .03 * g(y - .75, .2) * max(0, z / b)]; }, { seam: true }), cloth(jerseyTexture(k, o.num)));
  add(rig.spine, grid(48, 1, (u, v) => { const [x, z] = ring(u, .386 * v, .286 * v); return [x, .004, z]; }), new THREE.MeshStandardMaterial({ color: k.base, roughness: .9, side: 2 }));
  // Cuello de la camiseta en V
  const cp = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * 2 * PI, f = max(0, cos(t)); cp.push(V3(sin(t) * (.165 - .02 * Math.pow(f, 6)), 1.065 - .06 * f - .1 * Math.pow(f, 5), cos(t) * .158 + .05 * Math.pow(f, 5))); }
  add(rig.spine, tube(cp, () => [.024, .03], { seg: 8, nrm: () => V3(0, 1, 0) }), cloth(null, k.trim));
  add(rig.spine, limb(.42, .115, .15).translate(0, 1.36, 0), skin);
  add(rig.spine, ball(1, 0, .985, .075, .1, .1, .1), skin);
  rig.head = J(rig.spine, 0, 1.2, 0); const H = buildHead(o, skin); H.group.position.set(0, .45, .035); rig.head.add(H.group); rig.face = H;
  // Brazos
  const sleeve = bandTexture(k, k.sleeve || k.base, k.trim, k.shoulder && ((c, W, H2) => { c.fillStyle = k.shoulder; for (const i of [-1, 0, 1]) c.fillRect(W * .5 + i * 26 - 6, 0, 12, H2 - 34); })), sm = cloth(sleeve);
  rig.arm = [];
  for (const s of [-1, 1]) {
    const sh = J(rig.spine, s * .345, .89, 0, "XYZ"), el = J(sh, 0, -.43, 0), wr = J(el, 0, -.36, 0);
    const sl = grid(28, 14, (u, v) => { const a = -(u - .5) * 2 * PI * s - (s > 0 ? 0 : PI), y = lerp(.13, -.3, v), r = v < .3 ? .15 * Math.sqrt(1 - Math.pow(1 - v / .3, 2) * .98) : lerp(.15, .163, (v - .3) / .7); return [cos(a) * r, y, sin(a) * r * 1.02]; }, { flip: s > 0, seam: true });
    const uv = sl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    sm.side = 2; add(sh, sl, sm);
    add(sh, limb(.43, .1, .083), skin); add(el, ball(.084), skin); add(el, limb(.36, .084, .058, .012), skin);
    let hands = {}, set;
    if (o.gloves) { const q = glove(s, o.gloves); wr.add(q); set = () => {}; }
    else { set = (p) => { if (!hands[p]) hands[p] = add(wr, hand(s, p), skin); for (const n in hands) hands[n].visible = n === p; }; set("relax"); }
    if (o.captain && s > 0) add(sh, grid(28, 2, (u, v) => { const a = -u * 2 * PI, r = .169; return [cos(a) * r, -.13 - v * .1, sin(a) * r]; }, { flip: true, seam: true }), new THREE.MeshStandardMaterial({ color: o.captain, roughness: .6, side: 2 }));
    rig.arm.push({ sh, el, wr, set, s });
  }
  // Pantaloneta y piernas
  const sc = bandTexture(k, k.shorts, k.shortsTrim, null), shm = cloth(sc); shm.side = 2;
  add(rig.hips, grid(48, 12, (u, v) => { const y = lerp(-.15, .1, v), w = lerp(.335, .372, v) * Math.pow(clamp(v * 5 + .05), .35), [x, z] = ring(u, w, .25 * Math.pow(clamp(v * 5 + .05), .35), 2.4); return [x, y, z]; }, { seam: true }), cloth(null, k.shorts));
  rig.leg = [];
  for (const s of [-1, 1]) {
    const hip = J(rig.hips, s * .185, -.09, 0), kn = J(hip, 0, -.53, 0), an = J(kn, 0, -.6, 0);
    const st = tex(canvas(512, 256, (c, W, H2) => { c.fillStyle = k.shorts; c.fillRect(0, 0, W, H2); c.fillStyle = k.shortsTrim || k.trim; c.fillRect(W * (.5 + s * .25) - 9, 0, 18, H2); c.fillRect(0, H2 - 12, W, 12); if (s > 0) { c.font = `84px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = k.shortsNum || k.num; c.save(); c.translate(W * .55, H2 * .66); c.fillText(o.num, 0, 0); c.restore(); } }));
    const lm = cloth(st); lm.side = 2;
    // u=.5 mira al frente; .25 y .75 son los costados
    add(hip, grid(32, 12, (u, v) => { const a = (u - .5) * 2 * PI, r = lerp(.178, .212, Math.pow(1 - v, .7)), y = lerp(-.36, .1, v), rr = v > .8 ? r * Math.sqrt(1 - Math.pow((v - .8) / .2, 2) * .9) : r; return [sin(a) * rr, y, cos(a) * rr * 1.08]; }, { seam: true, flip: false }), lm);
    add(hip, limb(.53, .14, .108), skin); add(kn, ball(.112, 0, 0, .004), skin); add(kn, limb(.2, .109, .112), skin);
    const sock = bandTexture(k, k.sock, null, (c, W, H2) => { c.fillStyle = k.sockTrim; if (k.sockBands) for (const y of [.8, .88]) c.fillRect(0, H2 * (1 - y) - 0, W, 11); else c.fillRect(0, 0, W, 40); });
    const sg = grid(24, 18, (u, v) => { const a = u * 2 * PI, y = lerp(-.6, -.1, v), r = curve([[0, .078], [.15, .082], [.5, .112], [.75, .127], [1, .122]], v)[0]; return [cos(a) * r, y, -sin(a) * r - .012 * g(v - .6, .2)]; }, { seam: true });
    add(kn, sg, cloth(sock));
    const cf = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 2 * PI; cf.push(V3(cos(a) * .118, -.105, sin(a) * .118)); } add(kn, tube(cf, () => [.016, .022], { seg: 8, nrm: () => V3(0, 1, 0) }), cloth(null, k.sockTrim));
    const sh = shoe(o); sh.position.y = -.075; an.add(sh);
    rig.leg.push({ hip, kn, an, s });
  }
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  rig.o = o; rig.update = () => H.update();
  return rig;
}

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
