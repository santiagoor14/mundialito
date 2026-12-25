// Jugadores: figuras recortadas (PNG) dentro del estadio 3D. Cada figura es una malla con huesos
// (cabeza, torso, brazos y piernas; las articulaciones salen de data/rigs.json) y se anima por código.
import * as THREE from "three";
import { sin, cos, PI, abs, max, min, clamp, lerp, ss, canvas, tex } from "./util.js";
export const TALL = 4.95, WIDE = TALL * 520 / 600; // alto del lienzo de 600 px en metros del estadio
const M = TALL / 600, wx = (x) => (x - 260) * M, wy = (y) => (600 - y) * M - .066;
let blobT; const blobTex = () => blobT ||= tex(canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,10,20,.62)"); g.addColorStop(.55, "rgba(0,10,20,.34)"); g.addColorStop(1, "rgba(0,10,20,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));

// ── Poses ── (ángulos en radianes; en piernas y brazos, + = hacia la derecha de la pantalla / hacia arriba)
// y salto · sy estirar · lean inclinar todo (− = hacia el balón) · x correrse · flip giro
// T torso · H cabeza · L/R muslo · l/r pantorrilla · A/B brazo izquierdo/derecho hacia afuera
const ZERO = { y: 0, sy: 1, lean: 0, x: 0, T: 0, H: 0, L: 0, R: 0, l: 0, r: 0, A: 0, B: 0 };
const key = (t, ...ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return lerp(ks[i - 1][1], ks[i][1], ss(ks[i - 1][0], ks[i][0], t)); return ks[ks.length - 1][1]; };
const bow = (a) => ({ L: -a, R: a, l: a * 1.7, r: -a * 1.7 }); // rodillas flexionadas, vistas de frente
// Salto con anticipación: se agacha, despega, flota y amortigua al caer
const hop = (t, T, h) => { const p = (t / T) % 1, a = .2, b = .82, up = p > a && p < b, q = up ? (p - a) / (b - a) : 0, c = p <= a ? sin(p / a * PI) * .9 : p >= b ? sin((p - b) / (1 - b) * PI) : 0; return { y: up ? h * 4 * q * (1 - q) : 0, c, air: up ? sin(q * PI) : 0, q }; };
export const CLIPS = {
  idle: (t) => { const b = sin(t * 2.2), w = sin(t * 1.05); return { sy: 1 + .009 * b, lean: .012 * w, T: .022 * w, H: -.045 * w + .02 * sin(t * .7), A: .035 * b, B: .035 * b, L: -.012 * w, R: -.012 * w }; },
  ready: (t) => { const s = sin(t * 3.6), b = abs(sin(t * 7.2)); return { ...bow(.13 + .07 * (1 - b)), y: .1 * b, lean: .045 * s, T: -.05 * s, H: -.05 * s, A: .22 + .12 * b, B: .22 + .12 * b }; },
  charge: (t, k) => ({ sy: 1 - .05 * k, x: -.14 * k + .01 * k * sin(t * 43), lean: .03 + .1 * k, T: .1 * k, H: -.12 * k, L: .04 * k, l: .08 * k, R: -.34 * k, r: -.5 * k, A: .3 * k, B: .16 * k + .012 * k * sin(t * 37) }),
  run: (t) => { const p = t * 21, s = sin(p), c = cos(p); return { sy: 1.02, lean: -.15, y: .13 * abs(c), T: -.06 + .05 * s, H: .08 - .04 * s, L: .5 * s, R: -.5 * s, l: -.55 * max(0, c) - .1, r: -.55 * max(0, -c) - .1, A: .22 - .3 * s, B: .22 + .3 * s }; },
  // Patada: pierna atrás, latigazo, la pierna sigue de largo, brazos abiertos para equilibrar y vuelta a la calma
  kick: (t) => { const e = ss(.5, 1.0, t), n = 1 - e; return { sy: 1 + .04 * key(t, [0, 0], [.09, 1], [.4, 0]), lean: key(t, [0, -.14], [.08, .04], [.24, .17], [.6, .06], [1, 0]), x: .16 * key(t, [0, 0], [.1, 1], [.7, 0]), y: .2 * key(t, [.03, 0], [.18, 1], [.42, 0]), T: key(t, [0, .14], [.1, -.12], [.3, -.05], [.9, 0]), H: key(t, [0, -.1], [.12, .1], [.4, -.05], [.9, 0]),
    R: key(t, [0, -.45], [.075, .55], [.2, 1.05], [.42, .5], [.75, 0]), r: key(t, [0, -.85], [.075, -.1], [.18, .16], [.4, -.35], [.75, 0]), L: -.1 * n, l: .14 * n, A: key(t, [0, .1], [.1, .62], [.35, .5], [.9, 0]), B: key(t, [0, .5], [.1, .12], [.35, .3], [.9, 0]) }; },
  cheer: (t) => { const j = hop(t, .86, 1.45), w = sin(t * 3.65), f = sin(t * 22) * .07 * j.air, b = bow(.24 * j.c + .1 * j.air); return { ...b, y: j.y, sy: 1 - .06 * j.c + .035 * j.air, lean: .07 * w, T: -.05 * w, H: .1 * w, L: b.L - .1 * j.air, R: b.R + .1 * j.air, A: .5 * j.air + .12 + f, B: .5 * j.air + .12 - f }; },
  spin: (t) => { const j = hop(t, 1.15, 1.95), b = bow(.28 * j.c); return { ...b, y: j.y, sy: 1 - .07 * j.c + .04 * j.air, flip: ss(0, 1, j.q), L: b.L - .16 * j.air, R: b.R + .16 * j.air, A: .55 * j.air - .1 * j.c, B: .55 * j.air - .1 * j.c }; },
  sway: (t) => { const s = sin(t * 4.6), b = abs(cos(t * 4.6)), k = bow(.05 + .09 * b); return { ...k, sy: 1 - .015 * b, x: .1 * s, lean: -.05 * s, T: .11 * s, H: -.14 * s, A: .16 + .24 * s, B: .16 - .24 * s, L: k.L - .05 * s, R: k.R - .05 * s }; },
  juggle: (t) => { const p = (t % .8) / .8, hit = max(0, cos(p * 2 * PI)), k = bow(.16 * (1 - hit)); return { ...k, y: .1 * hit * hit, sy: 1 + .02 * hit, T: .03 * sin(t * 3.9), H: .05 * sin(t * 3.9), A: .28 + .1 * hit, B: .28 + .1 * hit }; },
  sad: (t) => ({ ...bow(.05), sy: .98, lean: .03, T: .06, H: .17 + .07 * sin(t * 4) * Math.exp(-t * .8), A: -.12, B: -.12 }),
  fly: () => ({ sy: 1.03, A: .5, B: .5, L: -.12, R: .16, l: -.2, r: -.25, H: .06 }),
};
CLIPS.wave = (t) => ({ ...CLIPS.idle(t), B: .3 + .16 * sin(t * 8), H: .05 * sin(t * 4) });
// Resortes [rigidez, freno]: piernas firmes; torso, brazos y cabeza llegan un poco después y rebotan
const SPR = { T: [420, 27], H: [210, 13], A: [230, 14], B: [230, 14], L: [1500, 70], R: [1500, 70], l: [1300, 60], r: [1300, 60], lean: [520, 38], x: [520, 40], sy: [620, 30] };
class Animator {
  constructor(rig) { this.rig = rig; this.cur = { ...ZERO }; this.vel = {}; for (const n in SPR) this.vel[n] = 0; this.speed = 1; this.k = 0; this.vy = 0; this.py = 0; this.play("idle"); }
  play(n) { this.name = CLIPS[n] ? n : "idle"; this.t = 0; }
  update(dt, cam) {
    this.t += dt * this.speed; const r = this.rig, c = this.cur, b = r.bones, q = { ...ZERO, flip: 0, ...CLIPS[this.name](this.t, this.k) }, hard = this.name === "kick" || this.name === "run" ? 2.6 : 1;
    const n = max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) for (const m in SPR) { const leg = m === "L" || m === "R" || m === "l" || m === "r" ? hard * hard : 1, [k, d] = SPR[m]; this.vel[m] += ((q[m] - c[m]) * k * leg - this.vel[m] * d * (leg > 1 ? hard : 1)) * h; c[m] += this.vel[m] * h; }
    c.y += (q.y - c.y) * (1 - Math.exp(-dt * 45));
    // El impulso vertical del salto arrastra brazos y cabeza
    const Y = r.root.position.y + c.y, v = (Y - this.py) / max(dt, .001); this.py = Y; this.vy += (clamp(v, -9, 9) - this.vy) * (1 - Math.exp(-dt * 14)); const drag = -this.vy * .028;
    if (cam) { const p = cam.position, o = r.root.position; r.root.rotation.y = Math.atan2(p.x - o.x, p.z - o.z); }
    const g = r.legs, a = r.arms, L = c.L * g, R = c.R * g, l = c.l * g, k = c.r * g;
    b.torso.rotation.z = c.T; b.head.rotation.z = c.H - c.T * .5; b.head.scale.set(1 - drag * .1, 1 + drag * .16, 1); b.L.rotation.z = L; b.R.rotation.z = R; b.l.rotation.z = l; b.r.rotation.z = k; const arm = (v, i) => (r.up[i] && v > 0 ? -v * .35 : v) * a[i]; b.A.rotation.z = -arm(c.A + drag, 0); b.B.rotation.z = arm(c.B + drag, 1); // si la mano ya está arriba, abre hacia afuera y no tapa la cara
    // El pie más bajo queda en el piso
    const reach = (d, u, v) => d[0] - d[1] * cos(u) - d[2] * cos(u + v), drop = min(reach(r.len[0], L, l), reach(r.len[1], R, k)); b.hip.position.y = r.hipY - max(0, drop);
    r.body.rotation.z = c.lean + r.roll; r.body.rotation.y = q.flip * 2 * PI + r.turn; r.body.position.set(c.x, c.y, 0); r.body.scale.set(r.size / Math.pow(max(.5, c.sy), .75), r.size * c.sy, 1);
    const e = max(0, r.root.position.y + c.y), s = 1 / (1 + e * .35); r.blob.position.set(c.x - sin(r.roll) * 1.9, .025 - r.root.position.y, .12); r.blob.scale.set((1.9 + abs(sin(r.roll)) * 2.6) * s, .95 * s, 1); r.blob.material.opacity = s;
  }
}
const cutAt = (a, y, f) => { const i = clamp(y / 5, 0, 119.99) | 0, t = y / 5 - i, p = a[i], q = a[i + 1]; return p > 0 && q > 0 ? f(lerp(p, q, t)) : t < .5 ? f(p) : f(q); };
const NAMES = ["hip", "torso", "head", "A", "B", "L", "R", "l", "r"];
function skin(q) {
  const [top, bot, hx, hw, neck, cx, cy, tw, fl, yl, fr, yr, sl, sr, cl, cr, cm] = q, H = bot - top, geo = new THREE.PlaneGeometry(WIDE, TALL, 104, 120); geo.translate(0, TALL / 2 - .066, 0);
  const pos = geo.attributes.position, n = pos.count, J = new Uint16Array(n * 4), W = new Float32Array(n * 4), hipY = cy - .03 * H, kl = lerp(cy, yl, .46), kr = lerp(cy, yr, .46), mid = (fl + fr) / 2, low = max(yl, yr);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i) / M + 260, y = 600 - (pos.getY(i) + .066) / M, w = new Float32Array(9), tc = lerp(hx, cx, clamp((y - neck) / (cy - neck))), s = x < tc ? -1 : 1, out = s * (x - tc);
    const above = 1 - ss(neck - .035 * H, neck + .025 * H, y), leg = ss(cy - .07 * H, cy + .02 * H, y), low2 = ss(cy - .2 * H, cy - .1 * H, y), sw = s < 0 ? sl : sr;
    // Brazo: se corta por el aire que lo separa del cuerpo; si está pegado, transición suave
    const soft = lerp(ss(lerp(tw * .82, sw + 1, low2), lerp(tw * 1.3, sw + 12, low2), out), ss(hw - 4, hw + 14, s * (x - hx)), above), side = cutAt(s < 0 ? cl : cr, y, (c) => c === 0 ? 0 : c < 0 ? soft : s * (x - c) > 0 ? 1 : 0);
    const arm = side * (1 - ss(cy + .06 * H, cy + .1 * H, y)); w[2] = above * (1 - arm); w[s < 0 ? 3 : 4] = arm; const rest = (1 - w[2] - arm); w[1] = rest * (1 - leg);
    const g = cm[clamp(Math.round(y / 5), 0, 120)], xm = g || lerp(cx, mid, clamp((y - cy) / max(20, low - cy))), bl = lerp(tw * .5, 2, ss(cy - .06 * H, cy + .015 * H, y)), rt = ss(-bl, bl, x - xm); for (const [f, th, sh, ky] of [[1 - rt, 5, 7, kl], [rt, 6, 8, kr]]) { const u = ss(ky - .035 * H, ky + .035 * H, y); w[th] = rest * leg * f * (1 - u); w[sh] = rest * leg * f * u; }
    const o = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), t = o.reduce((a, j) => a + w[j], 0) || 1; o.forEach((j, k) => { J[i * 4 + k] = j; W[i * 4 + k] = w[j] / t; });
  }
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(J, 4)); geo.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4));
  const at = { hip: [cx, hipY], torso: [cx, hipY], head: [hx, neck + .012 * H], A: [hx - tw * .8, neck + .055 * H], B: [hx + tw * .8, neck + .055 * H], L: [cx - tw * .45, hipY], R: [cx + tw * .45, hipY], l: [lerp(cx - tw * .45, fl, .5), kl], r: [lerp(cx + tw * .45, fr, .5), kr] };
  const up = [cl, cr].map((a) => a.slice(0, Math.floor((neck - .08 * H) / 5)).some((v) => v !== 0));
  return { geo, at, up, len: [[yl, kl], [yr, kr]].map(([f, k]) => { const a = (k - hipY) * M, b = (f - k) * M; return [a + b, a, b]; }) };
}
const PARENT = { torso: "hip", head: "torso", A: "torso", B: "torso", L: "hip", R: "hip", l: "L", r: "R" };
export function buildSprite(id, map, info, rigd) {
  const root = new THREE.Group(), body = new THREE.Group(), { geo, at, len, up } = skin(rigd), bones = {}; for (const n of NAMES) { const b = bones[n] = new THREE.Bone(), [x, y] = at[n], p = at[PARENT[n]]; b.position.set(wx(x) - (p ? wx(p[0]) : 0), wy(y) - (p ? wy(p[1]) : 0), 0); if (p) bones[PARENT[n]].add(b); }
  const m = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .04, side: 2, toneMapped: false, fog: false })); m.castShadow = true; m.renderOrder = 3; m.frustumCulled = false;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: 2 });
  m.add(bones.hip); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(NAMES.map((n) => bones[n])));
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, toneMapped: false, fog: false })); blob.rotation.x = -PI / 2; blob.renderOrder = 1;
  const [lock, ball, held] = rigd.slice(19); // piernas pegadas, balón bajo el pie o balón en el brazo: se mueven menos
  body.add(m); root.add(blob, body); const rig = { id, root, body, blob, map, bones, len, up, hipY: bones.hip.position.y, legs: lock ? .3 : ball ? .3 : 1, arms: [rigd[17], rigd[18]].map((a) => held ? a * .4 : a), size: 1, roll: 0, turn: 0, o: info, head: TALL * info.top }; rig.anim = new Animator(rig);
  rig.free = () => { root.removeFromParent(); map.dispose(); geo.dispose(); m.material.dispose(); m.customDepthMaterial.dispose(); m.skeleton.dispose(); blob.geometry.dispose(); blob.material.dispose(); }; return rig;
}
