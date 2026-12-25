// Museo: pedestal con reflectores. La figura se inclina con el dedo; deslizar cambia de jugador.
import * as THREE from "three";
import { sin, cos, PI, lerp, clamp, max, abs, canvas, tex } from "./util.js";
import { mount, character, loadCharacter, keyLight, environment, newBall } from "./stage.js";
import { buildFx } from "./stadium.js";
let MS;
export function museum(el, id, { onSwipe } = {}) {
  const S = MS || (MS = (() => {
    const scene = new THREE.Scene(); scene.environment = environment(); scene.environmentIntensity = .4; scene.background = tex(canvas(1024, 768, (c, W, H) => {
      const q = c.createRadialGradient(W / 2, H * .45, 30, W / 2, H * .5, W * .7); q.addColorStop(0, "#2f5c8f"); q.addColorStop(.4, "#17314f"); q.addColorStop(1, "#070f1b"); c.fillStyle = q; c.fillRect(0, 0, W, H); c.globalCompositeOperation = "lighter";
      for (const [x, a] of [[.12, .34], [.34, .13], [.66, -.13], [.88, -.34]]) { const g = c.createLinearGradient(W * x, 0, W * (x + a), H * .9); g.addColorStop(0, "rgba(190,220,255,.34)"); g.addColorStop(1, "rgba(120,170,255,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(W * x - 8, -4); c.lineTo(W * x + 8, -4); c.lineTo(W * (x + a) + 120, H * .92); c.lineTo(W * (x + a) - 120, H * .92); c.fill(); }
    }));
    keyLight(scene, { area: 4.2, pos: [3.4, 8, 6] }); const rim = new THREE.DirectionalLight("#9cc0ff", 1.5); rim.position.set(-5, 5, -6); scene.add(rim);
    const gold = new THREE.MeshPhysicalMaterial({ color: "#e0ab3c", metalness: .85, roughness: .25, clearcoat: .5 }), navy = new THREE.MeshPhysicalMaterial({ color: "#12263f", metalness: .3, roughness: .35, clearcoat: .6 });
    const cyl = (r, h, y, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 72), m); q.position.y = y; q.receiveShadow = true; scene.add(q); }; cyl(1.75, .1, -.05, new THREE.MeshPhysicalMaterial({ color: "#35608c", roughness: .3, clearcoat: .5 })); cyl(1.82, .07, -.135, gold); cyl(2.1, .3, -.32, navy); cyl(2.16, .06, -.49, gold);
    const b = newBall(); b.scale.setScalar(1.15); scene.add(b); return { scene, b, fx: buildFx(scene) };
  })());
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100); let cur = null, old = null, t = 1, dir = 1, turn = 0, t0 = 0, x0 = null, revert = 0, time = 0, small = false, ask = 0, juggleZoom = 0, hold = 0;
  const show = (nid, d) => { if (old) old.root.removeFromParent(); old = cur; cur = character(nid); if (old === cur) old = null; S.scene.add(cur.root); cur.anim.play("sway"); revert = 1.5; dir = d; t = 0; turn = 0; hold = 0; };
  const set = async (nid, d = 1) => { const k = ++ask; await loadCharacter(nid); if (k === ask && el.isConnected) show(nid, d); };
  const down = (e) => { if (!e.target.closest("button")) { x0 = e.clientX; t0 = turn; } }, move = (e) => { if (x0 !== null) turn = cur.solid ? t0 + (e.clientX - x0) * .011 : clamp((e.clientX - x0) * .006, -.75, .75); }, up = (e) => { if (x0 !== null && abs(e.clientX - x0) > 90 && onSwipe && !cur.solid) onSwipe(e.clientX < x0 ? 1 : -1); x0 = null; };
  el.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  show(id, 1); mount(el, { scene: S.scene, camera, resize(w, h) { small = w / h < .95; camera.fov = small ? 34 : 30; camera.setViewOffset(w, h, w >= 760 && w > h ? 170 : 0, small ? h * (w < 560 ? .19 : .13) : w < 760 ? h * .1 : 0, w, h); }, tick(dt) {
    time += dt; t = Math.min(1, t + dt * 2.2); const e = 1 - Math.pow(1 - t, 3); if (x0 === null) { if (cur.solid) { hold = max(0, hold - dt); if (!hold) { turn = ((turn + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; turn = lerp(turn, .35 * sin(time * .6), 1 - Math.exp(-dt * 1.6)); } } else turn = lerp(turn, .1 * sin(time * .8), 1 - Math.exp(-dt * 6)); } else hold = 2.5;
    cur.root.position.x = (1 - e) * 6 * dir; cur.turn = turn; cur.size = lerp(.6, 1, e); cur.anim.update(dt, camera);
    if (old) { old.root.position.x = -e * 8 * dir; old.anim.update(dt, camera); if (t >= 1) { old.root.removeFromParent(); old = null; } }
    if (revert > 0 && (revert -= dt) <= 0) cur.anim.play("idle");
    const j = cur.anim.name === "juggle"; S.b.visible = j; if (j) { const p = (cur.anim.t % .8) / .8; S.b.position.set(.12 * sin(cur.anim.t * 3.9), cur.head + .28 + 4 * p * (1 - p) * .7, .15); S.b.rotation.x += dt * 5; }
    juggleZoom = lerp(juggleZoom, j ? 2.2 : 0, 1 - Math.exp(-dt * 5)); S.fx.tick(dt); const d = (small ? 15.5 : 12.4) + juggleZoom; camera.position.set(sin(time * .25) * .4, 2.7, d); camera.lookAt(0, small ? 1.7 : 2.1, 0);
  }, dispose() { ask++; el.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); [cur, old].forEach((c) => c && c.root.removeFromParent()); } });
  return { set, play(clip, s) { cur.anim.play(clip); revert = s; if (clip === "cheer" || clip === "spin") S.fx.burst(0, 4, 0); } };
}
