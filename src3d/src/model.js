// Jugadores 3D de verdad: malla con esqueleto (scripts/build_model.py) y animación procedural hueso por hueso.
// Misma interfaz que las figuras planas de sprite.js, así los penales y el museo usan cualquiera de los dos.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { sin, cos, PI, abs, max, min, clamp, lerp, ss } from "./util.js";
import { TALL, blobTex } from "./sprite.js";
// Pose: y salto · sy estirar · px/py/pz cuerpo (inclinar, girar, ladear) · tx/ty/tz torso · hx/hy/hz cabeza
// Brazos D/I: u subir (0 = pose A), f adelante, e doblar codo, v doblar hacia arriba · Piernas D/I: t muslo adelante, o abrir, k rodilla, a pie
const ZERO = Object.fromEntries("y sy px py pz tx ty tz hx hy hz Du Df De Dv Iu If Ie Iv Dt Do Dk Da It Io Ik Ia".split(" ").map((k) => [k, 0]));
const sit = (a) => ({ Dt: a, It: a, Dk: a * 1.9, Ik: a * 1.9, Da: a * .9, Ia: a * .9 }); // flexión de rodillas
const REST = { Du: -.42, Iu: -.42, De: .25, Ie: .25 };
const key = (t, ...ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return lerp(ks[i - 1][1], ks[i][1], ss(ks[i - 1][0], ks[i][0], t)); return ks[ks.length - 1][1]; };
const jump = (t, T, h) => { const p = (t / T) % 1, up = p < .7, q = up ? p / .7 : 0, c = up ? 0 : sin((p - .7) / .3 * PI); return { y: up ? h * 4 * q * (1 - q) : 0, c, air: up ? sin(q * PI) : 0, sy: up ? .05 * sin(q * PI) : -.07 * c }; };
export const POSES = {
  idle: (t) => { const b = sin(t * 2.1), w = sin(t * .8); return { ...REST, sy: .008 * b, tx: .02 * b, pz: .025 * w, tz: -.035 * w, hz: .03 * sin(t * .8 + .6), hy: .16 * sin(t * .55), hx: .02 * b, Du: -.42 + .04 * b, Iu: -.42 + .04 * b, Io: .04, Do: .04 }; },
  ready: (t) => { const s = sin(t * 7); return { ...sit(.42 + .08 * s), px: .16, hx: -.12, Du: .25, Iu: .25, Df: .5, If: .5, De: .5, Ie: .5, Do: .16, Io: .16, pz: .05 * sin(t * 3.5), y: .02 * max(0, s) }; },
  charge: (t, k) => { const j = .012 * k * sin(t * 40); return { ...sit(.12 + .34 * k), px: -.06 - .13 * k + j, ty: -.3 * k, tx: .05, hy: .22 * k, hx: .1, Df: -.7 * k, If: .55 * k, Du: -.25 + .2 * k, Iu: -.2 + .5 * k, De: .5, Ie: .35, Dt: .1 - .55 * k, Dk: .25 + .85 * k, Da: .2, pz: j }; },
  run: (t) => { const p = t * 19, s = sin(p), c = cos(p); return { px: .24, ty: .22 * s, hx: -.16, hy: -.1 * s, Dt: .15 + .95 * s, It: .15 - .95 * s, Dk: .55 + .75 * max(0, -c) + .2, Ik: .55 + .75 * max(0, c) + .2, Da: -.1, Ia: -.1, Df: -1.0 * s, If: 1.0 * s, Du: -.45, Iu: -.45, De: 1.2, Ie: 1.2, y: .05 * abs(c) }; },
  // Golpe con la derecha: la pierna baja como látigo, el brazo contrario equilibra y el cuerpo acompaña
  kick: (t) => { const back = key(t, [0, 1], [.09, 0]), fol = key(t, [.05, 0], [.17, 1], [.42, .55], [.8, 0]), end = ss(.42, .95, t); return { px: lerp(-.1 - .16 * fol, 0, end), pz: .1 * (1 - end), ty: lerp(-.35, .4, 1 - back) * (1 - end), tx: .2 * fol, hx: .2 * (1 - end), Dt: lerp(-1.05, 1.0, 1 - back) * (1 - end) + .55 * fol * (1 - end), Dk: key(t, [0, 1.6], [.08, .25], [.2, .1], [.45, .6], [.8, 0]), Da: .55 * (1 - end), It: .22 * (1 - end), Ik: .42 * (1 - end), Ia: .2 * (1 - end), Du: lerp(-.1, -.42, end), Df: lerp(-1.1 * (1 - back) - .1, 0, end), De: .3, Iu: lerp(.75, -.42, end), If: lerp(-.4 + 1.3 * (1 - back), 0, end), Ie: .3, y: .16 * fol * (1 - end) }; },
  cheer: (t) => { const j = jump(t, .74, 1.25), f = sin(t * 17) * .12; return { ...sit(.65 * j.c + .75 * j.air), y: j.y, sy: j.sy, Du: 1.95 + f, Iu: 1.95 - f, Dv: .5 * j.c + .25, Iv: .5 * j.c + .25, Do: .2 * j.air, Io: .2 * j.air, hx: -.2, pz: .07 * sin(t * 4.25), px: .06 * j.c, tx: -.08 * j.air }; },
  spin: (t) => { const j = jump(t, 1.05, 1.75), p = (t % 1.05) / 1.05; return { ...sit(.7 * j.c + .35 * j.air), y: j.y, sy: j.sy, flip: p < .7 ? p / .7 : 0, Du: lerp(-.3, .75, j.air), Iu: lerp(-.3, .75, j.air), De: .4 * j.c, Ie: .4 * j.c, Do: .25 * j.air + .1, Io: .25 * j.air + .1, tx: -.12 * j.air, hx: -.15 * j.air }; },
  sway: (t) => { const s = sin(t * 5), b = abs(cos(t * 5)); return { ...sit(.14 + .22 * b), pz: .1 * s, tz: -.18 * s, hz: .16 * s, ty: .25 * s, Du: .3 + .55 * s, Iu: .3 - .55 * s, Dv: .9, Iv: .9, Df: .3, If: .3, Do: .1, Io: .1 }; },
  juggle: (t) => { const p = (t % .8) / .8, hit = max(0, cos(p * 2 * PI)); return { ...sit(.32 - .3 * hit), hx: -.34 + .22 * hit, tx: -.05, Du: .3 + .12 * hit, Iu: .3 + .12 * hit, Df: .25, If: .25, De: .5, Ie: .5, ty: .08 * sin(t * 3.9), Do: .1, Io: .1 }; },
  sad: (t) => ({ ...sit(.13), tx: .26, hx: .14 + .03 * sin(t * 2), hy: .28 * sin(t * 3) * Math.exp(-t * .5), Du: -.62, Iu: -.62, Df: .12, If: .12, De: .1, Ie: .1 }),
  fly: () => ({ sy: .05, Du: 2.15, Iu: 2.15, Dt: .2, Dk: .5, It: -.12, Ik: .15, Da: -.4, Ia: -.4, hx: -.2, tx: -.1 }),
};
POSES.wave = (t) => ({ ...POSES.idle(t), Du: 1.75 + .1 * sin(t * 9), Dv: .35 * sin(t * 9), hz: -.08 });
const GOAL = { charge: 1, run: 1, kick: 1 }, FAST = { run: 26, kick: 60, charge: 14 };
const E = new THREE.Euler(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), W = new THREE.Vector3(), near = (a, b) => ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
class ModelAnimator {
  constructor(rig) { this.rig = rig; this.cur = { ...ZERO, ...REST }; this.speed = 1; this.k = 0; this.dir = 0; this.vy = 0; this.bob = 0; this.play("idle"); }
  play(n) { this.name = POSES[n] ? n : "idle"; this.t = 0; }
  update(dt, cam) {
    this.t += dt * this.speed; const r = this.rig, c = this.cur, b = r.bones, q = { ...ZERO, ...POSES[this.name](this.t, this.k) }, k = 1 - Math.exp(-dt * (FAST[this.name] || 13)), y0 = c.y;
    for (const n in ZERO) c[n] += (q[n] - c[n]) * (n === "y" ? 1 - Math.exp(-dt * 40) : k);
    // Mira a la cámara, menos al patear: ahí encara el arco
    const p = cam.position, o = r.root.position, want = GOAL[this.name] ? r.heading : Math.atan2(p.x - o.x, p.z - o.z) + r.turn; this.dir = r.snap ? want : this.dir + near(this.dir, want) * (1 - Math.exp(-dt * (GOAL[this.name] ? 12 : 9))); r.snap = false;
    r.root.rotation.y = this.dir; r.body.rotation.set(0, 0, r.roll); const sy = 1 + c.sy, H = r.height * r.size; r.body.scale.set(H / Math.sqrt(sy), H * sy, H / Math.sqrt(sy));
    const set = (n, x, y, z) => b[n].quaternion.setFromEuler(E.set(x, y, z));
    set("cadera", c.px, c.py + (q.flip || 0) * 2 * PI, c.pz); set("torso", c.tx * .5, c.ty * .5, c.tz * .5); set("pecho", c.tx * .5, c.ty * .5, c.tz * .5); set("cabeza", c.hx, c.hy, c.hz);
    for (const [L, s] of [["D", 1], ["I", -1]]) {
      set("hombro" + L, -c[L + "f"], 0, -s * c[L + "u"]); const ax = r.arm[L];
      b["codo" + L].quaternion.setFromAxisAngle(A.set(ax.y, -ax.x, 0), c[L + "e"]).multiply(Q.setFromEuler(E.set(0, 0, -s * c[L + "v"])));
      set("muslo" + L, -c[L + "t"], 0, -s * c[L + "o"]); set("rodilla" + L, c[L + "k"], 0, 0); set("tobillo" + L, c[L + "a"] - (c[L + "k"] - c[L + "t"]) * .9, 0, s * c[L + "o"]);
    }
    // El pelo y la cabeza rebotan un poco con los saltos
    const v = (c.y - y0) / max(dt, .001); this.vy += (clamp((v - this.v0 || 0) * .012, -.09, .09) - this.vy * .35 - this.bob * .5) * min(1, dt * 30); this.v0 = v; this.bob += this.vy * min(1, dt * 30); this.bob = clamp(this.bob, -.05, .05); b.cabeza.scale.set(1 + this.bob * .6, 1 - this.bob, 1 + this.bob * .6);
    // Pies en el piso: se mide el punto más bajo y se acomoda la cadera
    b.cadera.position.copy(r.hip); b.cadera.updateMatrixWorld(true); let low = 9; const inv = r.inv.copy(r.arma.matrixWorld).invert();
    for (const L of ["D", "I"]) for (const z of r.sole) { W.set(0, -r.ankle, z).applyMatrix4(b["tobillo" + L].matrixWorld).applyMatrix4(inv); low = min(low, W.y); }
    b.cadera.position.y -= low; r.body.position.set(0, c.y, 0); r.body.updateMatrixWorld(true);
    const h = max(0, o.y + c.y), s = 1 / (1 + h * .35); r.blob.rotation.z = 0; r.blob.position.set(-sin(r.roll) * 1.9, .025 - o.y, 0); r.blob.scale.set((1.75 + abs(sin(r.roll)) * 2.6) * s, 1.25 * s, 1); r.blob.material.opacity = s * .8;
  }
}
const bytes = async (url) => { if (!url.startsWith("data:")) return (await fetch(url)).arrayBuffer(); const s = atob(url.slice(url.indexOf(",") + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
export async function loadModel(id, info, url) {
  const [g, map] = await Promise.all([bytes(url("m/" + id + ".glb")).then((b) => new GLTFLoader().parseAsync(b, "")), new THREE.TextureLoader().loadAsync(url("m/" + id))]);
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
  const root = new THREE.Group(), body = new THREE.Group(), arma = g.scene, bones = {}; let mesh; arma.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
  mesh.material.dispose(); mesh.material = new THREE.MeshStandardMaterial({ map, roughness: .78, metalness: 0, envMapIntensity: .55, side: 2 }); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, toneMapped: false, fog: false })); blob.rotation.x = -PI / 2; blob.renderOrder = 1;
  body.add(arma); root.add(blob, body); const head = TALL * info.top, arm = {}; for (const L of ["D", "I"]) arm[L] = bones["codo" + L].position.clone().setZ(0).normalize();
  const ank = new THREE.Vector3(); arma.updateMatrixWorld(true); bones.tobilloD.getWorldPosition(ank);
  const rig = { id, solid: true, root, body, blob, map, mesh, bones, arma, arm, size: 1, roll: 0, turn: 0, heading: PI, snap: true, o: info, head, height: head, hip: bones.cadera.position.clone(), ankle: ank.y, sole: [-.03, .075], inv: new THREE.Matrix4() }; rig.anim = new ModelAnimator(rig);
  rig.free = () => { root.removeFromParent(); map.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.skeleton.dispose(); blob.geometry.dispose(); blob.material.dispose(); }; return rig;
}
