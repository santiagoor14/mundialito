// Jugadores: figuras recortadas (PNG) dentro del estadio 3D, con animación procedural.
// La figura siempre mira a la cámara; todo el movimiento sale de estirar, comprimir, inclinar y saltar.
import * as THREE from "three";
import { sin, cos, PI, abs, max, clamp, lerp, ss, canvas, tex } from "./util.js";
export const TALL = 4.95, WIDE = TALL * 520 / 600; // alto del lienzo de 600 px en metros del estadio
const geo = new THREE.PlaneGeometry(WIDE, TALL); geo.translate(0, TALL / 2 - .066, 0);
let blobT; export const blobTex = () => blobT ||= tex(canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,10,20,.62)"); g.addColorStop(.55, "rgba(0,10,20,.34)"); g.addColorStop(1, "rgba(0,10,20,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
// Cada pose devuelve { y: salto, sy: estirar, lean: inclinar (− = hacia el balón), x, flip }
const hop = (t, T, h) => { const p = (t / T) % 1, up = p < .72, q = up ? p / .72 : 0, land = up ? 0 : sin((p - .72) / .28 * PI); return { y: up ? h * 4 * q * (1 - q) : 0, sy: 1 + (up ? .07 * sin(q * PI) : -.13 * land) }; };
export const CLIPS = {
  idle: (t) => ({ sy: 1 + .017 * sin(t * 2.6), lean: .012 * sin(t * 1.3) }),
  ready: (t) => ({ sy: .965 + .03 * sin(t * 7), lean: .05 * sin(t * 3.5), y: .06 * abs(sin(t * 7)) }),
  charge: (t, k) => ({ sy: 1 - .15 * k + .006 * k * sin(t * 34), lean: .05 + .2 * k, x: -.18 * k + .012 * k * sin(t * 41) }),
  run: (t) => ({ sy: 1.05 + .05 * sin(t * 26), lean: -.2 + .05 * sin(t * 26), y: .22 * abs(sin(t * 13)) }),
  kick: (t) => { const s = ss(0, .07, t), r = ss(.16, .62, t), o = sin(clamp((t - .3) / .5) * PI) * .1; return { sy: 1 + .13 * s * (1 - r) - o * .6, lean: lerp(lerp(-.2, -.52, s), 0, r) + o, x: .42 * s * (1 - r), y: .28 * s * (1 - r) }; },
  cheer: (t) => ({ ...hop(t, .72, 1.35), lean: .13 * sin(t * 4.36) }),
  spin: (t) => ({ ...hop(t, 1.05, 1.9), flip: t % 1.05 < .756 ? (t % 1.05) / .756 : 0 }),
  sway: (t) => ({ sy: 1 + .03 * sin(t * 8), lean: .17 * sin(t * 4), y: .12 * abs(sin(t * 4)) }),
  juggle: (t) => ({ sy: 1 - .05 * max(0, cos((t % .8) / .8 * 2 * PI)) + .02, lean: .04 * sin(t * 3.9) }),
  sad: (t) => ({ sy: .93 + .012 * sin(t * 2), lean: .1 + .02 * sin(t * 1.6) }),
  fly: () => ({ sy: 1.08 }),
};
class Animator {
  constructor(rig) { this.rig = rig; this.cur = { y: 0, sy: 1, lean: 0, x: 0 }; this.speed = 1; this.k = 0; this.play("idle"); }
  play(n) { this.name = CLIPS[n] ? n : "idle"; this.t = 0; }
  update(dt, cam) {
    this.t += dt * this.speed; const r = this.rig, c = this.cur, q = { y: 0, sy: 1, lean: 0, x: 0, flip: 0, ...CLIPS[this.name](this.t, this.k) }, k = 1 - Math.exp(-dt * (this.name === "kick" || this.name === "run" ? 40 : 16));
    for (const n of ["y", "sy", "lean", "x"]) c[n] += (q[n] - c[n]) * k;
    if (cam) { const p = cam.position, o = r.root.position; r.root.rotation.y = Math.atan2(p.x - o.x, p.z - o.z); }
    r.body.rotation.z = c.lean + r.roll; r.body.rotation.y = q.flip * 2 * PI + r.turn; r.body.position.set(c.x, c.y, 0); r.body.scale.set(r.size / Math.pow(max(.5, c.sy), .75), r.size * c.sy, 1);
    const h = max(0, r.root.position.y + c.y), s = 1 / (1 + h * .35); r.blob.position.set(c.x - sin(r.roll) * 1.9, .025 - r.root.position.y, .12); r.blob.scale.set((1.9 + abs(sin(r.roll)) * 2.6) * s, .95 * s, 1); r.blob.material.opacity = s;
  }
}
export function buildSprite(id, map, info) {
  const root = new THREE.Group(), body = new THREE.Group();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .04, side: 2, toneMapped: false, fog: false })); m.castShadow = true; m.renderOrder = 3;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: 2 });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, toneMapped: false, fog: false })); blob.rotation.x = -PI / 2; blob.renderOrder = 1;
  body.add(m); root.add(blob, body); const rig = { id, root, body, blob, map, size: 1, roll: 0, turn: 0, o: info, head: TALL * info.top }; rig.anim = new Animator(rig);
  rig.free = () => { root.removeFromParent(); map.dispose(); m.material.dispose(); m.customDepthMaterial.dispose(); blob.geometry.dispose(); blob.material.dispose(); }; return rig;
}
