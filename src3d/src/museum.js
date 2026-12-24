// Museo de las Leyendas: vitrina 3D con giro, celebraciones y jugadas
import * as THREE from "three";
import { sin, cos, PI, lerp, clamp, max, canvas, tex, grid } from "./util.js";
import { mount, character, keyLight, environment, newBall } from "./stage.js";
import { buildFx } from "./stadium.js";
const v = new THREE.Vector3();
export function placeBall(b, c) {
  const q = c.anim.cur, r = c.root; b.visible = true; r.updateMatrixWorld(true);
  if (q.ballAt === "footL") { r.localToWorld(v.set(.42, .27, .5)); b.position.copy(v); }
  else if (q.ballAt === "armR") { c.arm[0].el.localToWorld(v.set(.27, -.33, .1)); b.position.copy(v); }
  else if (q.ballAt === "juggle") { const h = 4 * q.jp * (1 - q.jp); r.localToWorld(v.set(lerp(q.js, -q.js, q.jp) * .2, .72 + h * 1.15, .72)); b.position.copy(v); b.rotation.x += .1; }
  else if (q.ballAt === "scorpion") { const p = q.sp, a = p < .5 ? p / .5 : (1 - p) / .5; r.localToWorld(v.set(0, lerp(3.4, 2.95, a), lerp(6, -.75, a))); b.position.copy(v); b.rotation.x += .2; b.visible = p < .98; }
  else b.visible = false;
}
let MS;
export function museum(el, id) {
  const S = MS || (MS = (() => {
    const scene = new THREE.Scene(); scene.environment = environment(); scene.environmentIntensity = .55; scene.background = tex(canvas(1024, 768, (c, W, H) => {
      const q = c.createRadialGradient(W / 2, H * .5, 40, W / 2, H * .5, W * .62); q.addColorStop(0, "#ffffff"); q.addColorStop(.55, "#dfe9fb"); q.addColorStop(1, "#a9c0ea"); c.fillStyle = q; c.fillRect(0, 0, W, H);
      c.lineWidth = 2; for (let i = 0; i < 7; i++) { c.strokeStyle = `rgba(90,120,185,${.2 - i * .015})`; c.beginPath(); c.ellipse(W / 2, H * .1 - i * 13, W * .72, H * (.42 - i * .028), 0, 0, PI); c.stroke(); } for (let i = 0; i <= 26; i++) { const a = PI * i / 26, x = W / 2 + cos(a) * W * .72, y = H * .1 + sin(a) * H * .42; c.strokeStyle = "rgba(90,120,185,.16)"; c.beginPath(); c.moveTo(x, y); c.lineTo(W / 2 + cos(a) * W * .72, H * .1 - 78 + sin(a) * H * .25); c.stroke(); }
    }));
    keyLight(scene, { area: 4.2, pos: [3.4, 8, 6] }); const rim = new THREE.DirectionalLight("#9cc0ff", 1.5); rim.position.set(-5, 5, -6); scene.add(rim); scene.add(new THREE.HemisphereLight("#fff", "#b9c8ea", .35));
    const pod = new THREE.Group(), gold = new THREE.MeshPhysicalMaterial({ color: "#ffc531", metalness: .65, roughness: .25, clearcoat: .5 }), blue = new THREE.MeshPhysicalMaterial({ color: "#1b3a9e", roughness: .35, clearcoat: .6 });
    const cyl = (r, h, y, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 72), m); q.position.y = y; q.receiveShadow = true; q.castShadow = true; pod.add(q); }; cyl(1.75, .1, -.05, new THREE.MeshPhysicalMaterial({ color: "#f5f8ff", roughness: .3, clearcoat: .5 })); cyl(1.82, .07, -.135, gold); cyl(2.1, .3, -.32, blue); cyl(2.16, .06, -.49, gold); scene.add(pod);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .2 })); fl.rotation.x = -PI / 2; fl.position.y = -.52; fl.receiveShadow = true; scene.add(fl);
    const b = newBall(); scene.add(b); return { scene, b, fx: buildFx(scene) };
  })());
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100); let cur = null, old = null, t = 1, dir = 1, spin = .0, vel = 0, drag = null, revert = 0, time = 0, small = false;
  const set = (nid, d = 1) => { if (old) old.root.removeFromParent(); old = cur; cur = character(nid); if (old === cur) old = null; S.scene.add(cur.root); cur.anim.play("wave"); revert = 1.7; dir = d; t = 0; spin = 0; vel = 0; };
  const down = (e) => { if (e.target.closest("button")) return; drag = e.clientX; }, move = (e) => { if (drag !== null) { vel = (e.clientX - drag) * .012; spin += vel; drag = e.clientX; } }, up = () => { drag = null; };
  el.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  set(id); mount(el, { scene: S.scene, camera, resize(w, h) { small = w / h < .95; camera.fov = small ? 34 : 30; camera.setViewOffset(w, h, w >= 760 && w > h ? 170 : 0, small ? h * (w < 560 ? .19 : .13) : w < 760 ? h * .1 : 0, w, h); }, tick(dt) {
    time += dt; t = Math.min(1, t + dt * 2.2); const e = 1 - Math.pow(1 - t, 3), bump = 1 + .12 * sin(t * PI);
    if (drag === null) { spin += vel; vel *= .93; spin = lerp(spin, Math.round(spin / (2 * PI)) * 2 * PI, abs2(vel) < .002 ? dt * 1.2 : 0); }
    cur.root.position.x = (1 - e) * 6 * dir; cur.root.rotation.y = spin + (1 - e) * 5 * dir; cur.root.scale.set(1 / Math.sqrt(bump), bump, 1 / Math.sqrt(bump)); cur.anim.update(dt);
    if (old) { old.root.position.x = -e * 7 * dir; old.root.rotation.y = -e * 4 * dir; old.anim.update(dt); if (t >= 1) { old.root.removeFromParent(); old = null; } }
    if (revert > 0 && (revert -= dt) <= 0) cur.anim.play(cur.o.pose); placeBall(S.b, cur); S.fx.tick(dt);
    const d = small ? 15 : 11.6; camera.position.set(sin(time * .25) * .5, 2.7, d); camera.lookAt(0, small ? 1.55 : 1.85, 0);
  }, dispose() { el.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); [cur, old].forEach((c) => c && c.root.removeFromParent()); } });
  return { set, play(clip, s) { cur.anim.play(clip); revert = s; if (clip === "cheer" || clip === "spin") S.fx.burst(0, 4, 0); } };
}
const abs2 = Math.abs;
