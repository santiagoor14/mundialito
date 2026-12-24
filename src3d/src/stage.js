import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildCharacter, buildBall } from "./body.js";
import { LOOKS } from "./players.js";
import { Animator } from "./anim.js";
let R, env, host, loopId = 0, active = null, ro;
export const quality = { ratio: 1.75, slow: 0, steps: 1, info: () => R && R.info.render };
export function supported() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; } }
export function renderer() {
  if (R) return R;
  R = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const p = new THREE.PMREMGenerator(R); env = p.fromScene(new RoomEnvironment(), .04).texture; p.dispose();
  R.domElement.className = "gl"; return R;
}
export const environment = () => { renderer(); return env; };
const cache = {};
export function character(id) { if (!cache[id]) { const rig = buildCharacter(LOOKS[id]); rig.id = id; rig.anim = new Animator(rig); cache[id] = rig; } const c = cache[id]; c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.scale.setScalar(1); c.root.visible = true; c.anim.speed = 1; c.anim.gz = [0, 0]; c.body.rotation.order = "XYZ"; return c; }
export const newBall = () => buildBall();
// Monta una escena { scene, camera, tick(dt), resize?(w, h) } en un elemento
export function mount(el, view) {
  stop(); renderer(); host = el; active = view; el.prepend(R.domElement);
  const size = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio || 1, quality.ratio)); R.setSize(w, h, false); view.camera.aspect = w / h; view.resize && view.resize(w, h); view.camera.updateProjectionMatrix(); };
  ro = new ResizeObserver(size); ro.observe(el); size();
  let last = performance.now(), acc = 0, n = 0;
  const step = (now) => {
    if (active !== view) return; if (!el.isConnected) return stop();
    loopId = requestAnimationFrame(step); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw);
    for (let i = 0; i < quality.steps; i++) view.tick(dt); if (active !== view) return; R.render(view.scene, view.camera);
    // Calidad adaptable: si la tablet va lenta se baja la resolución y luego las sombras
    if (raw < .3) { acc += raw; if (++n === 50) { if (acc / n > .031) { if (quality.ratio > 1) { quality.ratio = Math.max(.9, quality.ratio - .35); size(); } else if (R.shadowMap.enabled && ++quality.slow > 1) { R.shadowMap.enabled = false; view.scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; }); } } acc = n = 0; } }
  };
  loopId = requestAnimationFrame(step);
}
export function stop() { cancelAnimationFrame(loopId); ro && ro.disconnect(); active && active.dispose && active.dispose(); active = null; }
export function keyLight(scene, { pos = [4, 9, 7], int = 2.6, area = 5, color = "#fff4e4", size = 2048, target = [0, 1.8, 0] } = {}) {
  const l = new THREE.DirectionalLight(color, int); l.position.set(...pos); l.target.position.set(...target); l.castShadow = true; l.shadow.mapSize.set(size, size); const c = l.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.near = 1; c.far = 40; l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.radius = 5; scene.add(l, l.target); return l;
}
