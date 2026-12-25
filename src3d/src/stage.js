import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildBall } from "./ball.js";
import { buildSprite } from "./sprite.js";
import { loadModel } from "./model.js";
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
// Figuras: las texturas se cargan al usarlas y se liberan las más viejas (100 a la vez no caben en una tablet)
export const players = { info: {}, url: (k) => k };
const cache = new Map(), KEEP = 9;
const failed = new Set(), keyOf = (id, kick) => id + (players.info[id].model && !failed.has(id) ? "*" : kick && players.info[id].kick ? "+" : "");
export async function loadCharacter(id, kick = false) {
  const info = players.info[id], key = keyOf(id, kick);
  if (info.model && !failed.has(id) && !cache.has(key)) { try { const r = await loadModel(id, info, players.url); if (!cache.has(key)) cache.set(key, r); else r.free(); } catch (e) { console.warn("modelo 3D no disponible:", id, e); failed.add(id); return loadCharacter(id, kick); } }
  if (!cache.has(key)) { const map = await new THREE.TextureLoader().loadAsync(players.url((kick && info.kick ? "k/" : "p/") + info.file)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; if (!cache.has(key)) cache.set(key, buildSprite(id, map, info)); else map.dispose(); }
  const c = cache.get(key); cache.delete(key); cache.set(key, c);
  if (cache.size > KEEP) for (const [k, r] of cache) { if (cache.size <= KEEP) break; if (!r.root.parent) { r.free(); cache.delete(k); } }
  return c;
}
export function character(id, kick = false) { const c = cache.get(keyOf(id, kick)); c.snap = true; c.heading = Math.PI; c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.visible = true; c.anim.speed = 1; c.anim.k = 0; c.roll = c.turn = 0; c.size = 1; c.anim.play("idle"); return c; }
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
