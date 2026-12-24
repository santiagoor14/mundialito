// Animación por poses: cada clip devuelve ángulos objetivo y el rig los alcanza con suavizado.
import { sin, cos, PI, abs, max, min, clamp, lerp, ss } from "./util.js";
// Convenciones: arm {f: adelante, o: hacia afuera, t: giro, e: codo, ez: codo hacia adentro}; leg {f, o, k: rodilla, a: tobillo}
const A = (f = 0, o = .16, e = .25, ez = 0, t = 0, h = "relax", wz = 0) => ({ f, o, e, ez, t, h, wz });
const L = (f = 0, o = .06, k = .04, a = 0) => ({ f, o, k, a });
const base = (t) => ({ y: 0, x: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: .015 * sin(t * 1.7), sy: 0, sz: 0, hx: 0, hy: .08 * sin(t * .7), hz: .03 * sin(t * .9), l: A(), r: A(), ll: L(), lr: L() });
export const CLIPS = {
  idle: (t) => ({ ...base(t), l: A(.05 + .04 * sin(t * 1.7), .2), r: A(-.05 + .04 * sin(t * 1.7 + 1), .2) }),
  hips: (t) => ({ ...base(t), hz: .05 * sin(t * .8), l: A(-.32, .86 + .02 * sin(t * 1.7), .1, 1.78, 0, "relax"), r: A(-.32, .86 + .02 * sin(t * 1.7), .1, 1.78, 0, "relax"), ll: L(0, .16), lr: L(0, .16) }),
  thumb: (t) => ({ ...base(t), hz: -.06, hy: .12 + .06 * sin(t), sz: .03, l: A(.35, .5, 1.75 + .08 * sin(t * 3), -.25, 0, "thumb"), r: A(-.08, .2, .25), ll: L(.78, .1, .98, -.16), lr: L(0, .1), ballAt: "footL" }),
  ball: (t) => ({ ...base(t), hz: .05 + .02 * sin(t), l: A(.75, .3, 1.75 + .05 * sin(t * 2), .5, -.4, "open"), r: A(.02, .62, 1.0, .5, .15, "relax"), ll: L(0, .13), lr: L(0, .13), ballAt: "armR" }),
  ready: (t) => { const b = abs(sin(t * 3.2)); return { ...base(t), y: -.13 + .05 * b, sx: .2, hx: -.16, l: A(.75, .55 + .05 * b, .75, -.1), r: A(.75, .55 + .05 * b, .75, -.1), ll: L(.42, .3, .72, -.3), lr: L(.42, .3, .72, -.3) }; },
  cheer: (t) => { const p = (t * 1.5) % 1, j = max(0, sin(p * PI * 1.35)), c = p > .74 ? sin((p - .74) / .26 * PI) : 0; return { ...base(t), y: j * .75 - c * .16, sx: -.12 * j, hx: -.12, l: A(2.75 + .2 * sin(t * 14), .35, .35, 0, 0, "fist"), r: A(2.75 - .2 * sin(t * 14), .35, .35, 0, 0, "fist"), ll: L(.12 * j + c * .35, .16, .55 * j + c * .7), lr: L(-.1 * j + c * .35, .16, .85 * j + c * .7), mouth: 1 }; },
  // salto con giro y brazos abiertos hacia abajo
  spin: (t) => { const T = 2.6, p = t % T, a = ss(0, .35, p) * (1 - ss(.35, .5, p)), j = p > .4 && p < 1.15 ? sin((p - .4) / .75 * PI) : 0, land = ss(1.1, 1.25, p) * (1 - ss(2.3, 2.6, p)); return { ...base(t), y: j * 1.0 - a * .25 - .06 * land, ry: PI * 2 * ss(.42, 1.12, p), hx: -.15 * land, sx: -.1 * land + .2 * a, l: A(-.35 * land + 2.3 * j + .4 * a, .2 + .55 * land, .2, 0, 0, "open"), r: A(-.35 * land + 2.3 * j + .4 * a, .2 + .55 * land, .2, 0, 0, "open"), ll: L(a * .5, .08 + .26 * land, a * .9 + j * .5), lr: L(a * .5, .08 + .26 * land, a * .9 + j * .5), fast: 1 }; },
  arms: (t) => ({ ...base(t), hx: -.22, sx: -.08, sy: .22 * sin(t * 1.3), l: A(.25, 1.55 + .08 * sin(t * 3), .12, 0, 0, "open"), r: A(.25, 1.55 - .08 * sin(t * 3), .12, 0, 0, "open"), ll: L(0, .14), lr: L(0, .14) }),
  cross: (t) => ({ ...base(t), hx: -.05, hz: .06 * sin(t * 1.2), l: A(.72, .12, 1.7, .95, -.55), r: A(.62, .12, 1.7, .95, -.55), ll: L(0, .16), lr: L(0, .16) }),
  juggle: (t) => { const p = (t * 1.35) % 2, s = p < 1, q = p % 1, k = Math.pow(max(0, cos((q > .5 ? q - 1 : q) * PI)), 3); return { ...base(t), hx: .22, sx: .08, y: -.03, l: A(-.1 + .3 * (s ? 0 : k), .6, .5), r: A(-.1 + .3 * (s ? k : 0), .6, .5), ll: s ? L(1.05 * k, .05, 1.0 * k + .08, -.25) : L(0, .08, .1), lr: s ? L(0, .08, .1) : L(1.05 * k, .05, 1.0 * k + .08, -.25), ballAt: "juggle", jp: q, js: s ? 1 : -1 }; },
  run: (t) => { const p = t * 10, s = sin(p), c = cos(p); return { ...base(t), y: abs(c) * .1 - .04, sx: .2, sy: s * .16, hx: -.12, l: A(-s * .95, .18, 1.35, 0, 0, "fist"), r: A(s * .95, .18, 1.35, 0, 0, "fist"), ll: L(s * .95, .03, .35 + max(0, -c) * 1.25, 0), lr: L(-s * .95, .03, .35 + max(0, c) * 1.25, 0), fast: 1 }; },
  // t: 0 carga → .22 golpe → .7 acompaña
  kick: (t) => { const w = ss(0, .16, t) * (1 - ss(.16, .26, t)), h = ss(.17, .28, t), e = ss(.6, 1, t); return { ...base(t), sx: -.1 * w + .22 * h * (1 - e), sy: -.35 * w + .4 * h * (1 - e), sz: -.12 * (1 - e), y: -.05, l: A(.2 * w - .5 * h * (1 - e), 1.0 * (1 - e) + .2, .4), r: A(-.7 * w + .8 * h * (1 - e), .55, .5), lr: L(lerp(-1.05 * w, 1.35 * (1 - e), h), .08, 1.4 * w + .12, .35 * (1 - e)), ll: L(-.12 * h * (1 - e), .07, .22 * (1 - e)), fast: 1 }; },
  sad: (t) => ({ ...base(t), hx: .3, hz: .08 * sin(t * 1.6), sx: .16, l: A(2.15, .55, 2.15, .3), r: A(2.15, .55, 2.15, .3), ll: L(.05, .1, .12), lr: L(.05, .1, .12), brow: -1 }),
  fly: (t) => ({ ...base(t), hx: -.35, l: A(2.75, .16, .1), r: A(2.75, .16, .1), ll: L(-.15, .1, .25), lr: L(.35, .14, .85), fast: 1 }),
  scorpion: (t) => { const T = 2.6, p = min(1, (t % T) / 1.25), a = sin(p * PI), f = ss(.05, .4, p) * (1 - ss(.72, 1, p)); return { ...base(t), y: .95 * a - .2 * ss(0, .1, p) * (1 - ss(.1, .2, p)), z: .15 * f, rx: 1.5 * f, hx: -.65 * f, sx: -.3 * f, l: A(1.35 * f, .3 + .85 * f, .2), r: A(1.35 * f, .3 + .85 * f, .2), ll: L(-.55 * f, .16, 1.75 * f), lr: L(-.55 * f, .16, 1.75 * f), fast: 1, ballAt: "scorpion", sp: p }; },
  wave: (t) => ({ ...base(t), hz: -.08, l: A(2.5, .55, .5 + .1 * sin(t * 8), .35 * sin(t * 8), 0, "open"), r: A(-.3, .75, .1, 1.6), ll: L(0, .1), lr: L(0, .1) }),
};
export class Animator {
  constructor(rig) { this.rig = rig; this.clip = "idle"; this.t = Math.random() * 3; this.p = null; this.nb = 1 + Math.random() * 3; this.speed = 1; this.gz = [0, 0]; }
  play(c, reset = true) { if (this.clip === c && !reset) return; this.clip = c; if (reset) this.t = 0; }
  update(dt) {
    this.t += dt * this.speed; const q = (CLIPS[this.clip] || CLIPS.idle)(this.t), k = this.p ? 1 - Math.exp(-dt * (q.fast ? 26 : 9)) : 1;
    if (!this.p) this.p = JSON.parse(JSON.stringify(q));
    const m = (a, b) => { for (const n in b) if (typeof b[n] === "number") a[n] = lerp(a[n] ?? b[n], b[n], k); else if (typeof b[n] === "object") m(a[n] || (a[n] = {}), b[n]); };
    if (this.clip === "spin" && abs((this.p.ry || 0) - q.ry) > 5) this.p.ry = q.ry; m(this.p, q); const p = this.p, r = this.rig; this.cur = q;
    r.body.position.set(p.x, p.y, p.z); r.body.rotation.set(p.rx, p.ry, p.rz); r.spine.rotation.set(p.sx, p.sy, p.sz); r.head.rotation.set(p.hx + this.gz[1] * .5, p.hy + this.gz[0] * .6, p.hz);
    r.arm.forEach((a) => { const v = a.s > 0 ? p.l : p.r, w = a.s > 0 ? q.l : q.r; a.sh.rotation.set(-v.f, a.s * v.t, a.s * v.o); a.el.rotation.set(-v.e, 0, -a.s * v.ez); a.wr.rotation.set(0, 0, a.s * v.wz); a.set(w.h); });
    r.leg.forEach((l) => { const v = l.s > 0 ? p.ll : p.lr; l.hip.rotation.set(-v.f, 0, l.s * v.o); l.kn.rotation.x = v.k; l.an.rotation.set(v.f - v.k + v.a * 0 - p.rx * 0 + (q.fast ? -(v.f - v.k) * .75 : 0), 0, -l.s * v.o); });
    this.nb -= dt; const f = r.face; if (this.nb < 0) { f.blink = this.nb > -.07 ? -this.nb / .07 : max(0, 1 - (-this.nb - .07) / .09); if (this.nb < -.17) { this.nb = 1.5 + Math.random() * 3.5; f.blink = 0; } }
    f.browUp = lerp(f.browUp, q.brow ?? (q.mouth ? 1 : 0), k); f.look[0] = lerp(f.look[0], this.gz[0], .15); f.look[1] = lerp(f.look[1], this.gz[1], .15); r.update();
  }
}
