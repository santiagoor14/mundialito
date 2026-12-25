// Estadio nocturno: césped, arco con red elástica, tribunas con público, luces y vallas
import * as THREE from "three";
import { sin, cos, PI, abs, max, canvas, tex, grid, rng, g, noise, lerp } from "./util.js";
import { environment, keyLight } from "./stage.js";
export const GOAL = { w: 7.5, h: 5.3, spot: 13 };
const glow = () => tex(canvas(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.18, "rgba(225,238,255,.75)"); r.addColorStop(.5, "rgba(150,190,255,.16)"); r.addColorStop(1, "rgba(120,170,255,0)"); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }));
export function buildStadium() {
  const scene = new THREE.Scene(), T = { value: 0 }, amp = { value: .12 }, r = rng(5);
  scene.environment = environment(); scene.environmentIntensity = .5; scene.fog = new THREE.Fog("#14295c", 45, 120);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 24, 16), new THREE.MeshBasicMaterial({ side: 1, fog: false, map: tex(canvas(512, 512, (c) => { const q = c.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, "#050b26"); q.addColorStop(.32, "#122a6b"); q.addColorStop(.47, "#4a5fb8"); q.addColorStop(.52, "#d98aa0"); q.addColorStop(1, "#1b2a55"); c.fillStyle = q; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${r() * .8})`; c.fillRect(r() * 512, r() * 170, 1.4, 1.4); } })) })); scene.add(sky);
  scene.add(new THREE.HemisphereLight("#bcd2ff", "#2d7a3a", .55)); keyLight(scene, { pos: [-9, 20, 16], int: 2.7, area: 13, target: [0, 0, 7], color: "#fff6e6" });
  const rim = new THREE.DirectionalLight("#9fc0ff", 1.3); rim.position.set(8, 10, -14); scene.add(rim);
  // Césped de 80x80; z=0 es la línea de gol
  const S = 1024, k = S / 80, X = (x) => (x + 40) * k, Z = (z) => (z + 24) * k;
  const grass = tex(canvas(S, S, (c) => {
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? "#3f9d3d" : "#358b36"; c.fillRect(0, i * S / 20, S, S / 20 + 1); }
    for (let i = 0; i < 26000; i++) { c.fillStyle = r() > .5 ? "rgba(190,240,120,.07)" : "rgba(0,40,10,.09)"; c.fillRect(r() * S, r() * S, 1.5, 3 + r() * 4); }
    c.strokeStyle = "rgba(255,255,255,.92)"; c.fillStyle = "#fff"; c.lineWidth = .24 * k;
    c.beginPath(); c.moveTo(0, Z(0)); c.lineTo(S, Z(0)); c.stroke(); c.strokeRect(X(-11), Z(0), 22 * k, 6.5 * k); c.strokeRect(X(-24), Z(0), 48 * k, 19.5 * k);
    c.beginPath(); c.arc(X(0), Z(GOAL.spot), .3 * k, 0, 7); c.fill(); c.beginPath(); c.arc(X(0), Z(GOAL.spot), 10.5 * k, PI * .21, PI * .79); c.stroke();
  }));
  grass.anisotropy = 16; const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: grass, roughness: .95 })); ground.rotation.x = -PI / 2; ground.position.z = 16; ground.receiveShadow = true; scene.add(ground);
  // Arco
  const white = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: .25, clearcoat: .6 }), post = (a, b, rad = .14) => { const v = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, v.length() + rad, 16), white); m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); m.castShadow = true; scene.add(m); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), W = GOAL.w + .14, H = GOAL.h + .14;
  post(V(-W, 0, 0), V(-W, H, 0)); post(V(W, 0, 0), V(W, H, 0)); post(V(-W, H, 0), V(W, H, 0));
  for (const s of [-1, 1]) { post(V(s * W, H, 0), V(s * W, H, -1.4), .05); post(V(s * W, H, -1.4), V(s * W, 0, -3.4), .05); }
  // Red: malla de líneas que se deforma con el golpe
  const nx = 40, ny = 16, pts = [], idx = []; const P = (i, j) => { const u = i / nx, v = j / ny; return [lerp(-W, W, u), v * H, lerp(-3.4, -1.4, v)]; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pts.push(...P(i, j)); const a = j * (nx + 1) + i; if (i < nx) idx.push(a, a + 1); if (j < ny) idx.push(a, a + nx + 1); }
  let o = pts.length / 3; for (const s of [-1, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= 6; i++) { const v = j / ny; pts.push(s * W, v * H, lerp(0, lerp(-3.4, -1.4, v), i / 6)); if (i < 6) idx.push(o, o + 1); if (j < ny) idx.push(o, o + 7); o++; }
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= nx; i++) { pts.push(lerp(-W, W, i / nx), H, -1.4 * j / 4); if (i < nx) idx.push(o, o + 1); if (j < 4) idx.push(o, o + nx + 1); o++; }
  const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); ng.setIndex(idx); const net = new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: "#f2f6ff", transparent: true, opacity: .55 })); net.frustumCulled = false; scene.add(net);
  const rest = pts.slice(), hit = { x: 0, y: 0, a: 0, v: 0 };
  // Tribunas
  const radius = (a, row) => { const s = sin(a), c = cos(a), A = 29 + row * 1.05, B = 27 + row * 1.05, e = 3.2; return Math.pow(Math.pow(abs(s) / A, e) + Math.pow(abs(c) / B, e), -1 / e); };
  const at = (a, row, y) => { const q = radius(a, row); return [sin(a) * q, y, 14 + cos(a) * q]; }, rows = 22, hgt = (q) => 1.3 + q * .72 + (q > 10 ? 2.2 : 0);
  const stand = grid(96, rows, (u, v) => { const q = Math.round(v * rows); return at(u * 2 * PI, q, hgt(q)); }); scene.add(new THREE.Mesh(stand, new THREE.MeshStandardMaterial({ color: "#1c2c66", roughness: .9, side: 2 })));
  const N = 3000, crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.3, .5, 1, 5), new THREE.MeshStandardMaterial({ roughness: .9 }), N), heads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.25, 1), new THREE.MeshStandardMaterial({ roughness: .8 }), N), M = new THREE.Matrix4(), col = new THREE.Color();
  const pal = ["#ffc531", "#ffc531", "#e8323c", "#2b5fe0", "#ffffff", "#ffe27a", "#74b9ea", "#16a05a"], sk = ["#f0bd98", "#a56d49", "#6b4330", "#d99a6c"];
  for (let i = 0; i < N; i++) { const q = 1 + ((r() * (rows - 1)) | 0), a = r() * 2 * PI, p = at(a, q, hgt(q) + .45); M.makeTranslation(...p); crowd.setMatrixAt(i, M); crowd.setColorAt(i, col.set(pal[(r() * pal.length) | 0]).multiplyScalar(.75 + r() * .3)); M.makeTranslation(p[0], p[1] + .68, p[2]); heads.setMatrixAt(i, M); heads.setColorAt(i, col.set(sk[(r() * 4) | 0])); }
  for (const m of [crowd, heads]) { m.material.onBeforeCompile = (s) => { s.uniforms.T = T; s.uniforms.amp = amp; s.vertexShader = "uniform float T, amp;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float ph = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 2.3; transformed.y += abs(sin(T * (4.5 + fract(ph) * 2.5) + ph)) * amp;"); }; m.frustumCulled = false; scene.add(m); }
  // Vallas publicitarias propias
  const ad = tex(canvas(2048, 64, (c) => { const w = ["MUNDIALITO", "★ ★ ★", "¡VAMOS CRACK!", "⚽ ⚽ ⚽"], b = ["#0d2038", "#c9962f", "#0f3f7a", "#0f6b3f"]; for (let i = 0; i < 4; i++) { c.fillStyle = b[i]; c.fillRect(i * 512, 0, 512, 64); c.fillStyle = i === 1 ? "#101d30" : "#f4d98b"; c.font = '800 40px "Barlow Condensed", "Arial Black", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(w[i], i * 512 + 256, 34, 480); } }), { repeat: [5, 1] });
  scene.add(new THREE.Mesh(grid(96, 1, (u, v) => { const a = -u * 2 * PI, q = radius(a, -2.6); return [sin(a) * q, v * 1.35, 14 + cos(a) * q]; }, { flip: false }), new THREE.MeshStandardMaterial({ map: ad, emissiveMap: ad, emissive: "#ffffff", emissiveIntensity: .35, side: 2, roughness: .6 })));
  // Techo y reflectores
  scene.add(new THREE.Mesh(grid(96, 2, (u, v) => { const p = at(u * 2 * PI, 15 + v * 10, 22.5 + v * 2.4); return p; }), new THREE.MeshStandardMaterial({ color: "#dfe7fb", roughness: .5, side: 2 })));
  const gm = new THREE.SpriteMaterial({ map: glow(), blending: 2, depthWrite: false, fog: false });
  for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(gm); s.position.set(...at(i / 26 * 2 * PI, 14.8, 22.2)); s.scale.setScalar(i % 2 ? 5 : 8); scene.add(s); }
  const fl = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(gm.clone()); s.material.opacity = 0; scene.add(s); fl.push(s); }
  const api = { scene, net, ground, hype: 0, hitNet(x, y) { hit.x = x; hit.y = y; hit.a = 1; hit.v = 0; }, tick(dt) {
    T.value += dt; api.hype = max(0, api.hype - dt * .28); amp.value = .1 + api.hype * .85;
    for (const s of fl) { s.material.opacity *= .8; if (Math.random() < dt * (.25 + api.hype * 5)) { const q = 3 + ((Math.random() * 18) | 0); s.position.set(...at(Math.random() * 2 * PI, q, hgt(q) + 1)); s.scale.setScalar(2.2); s.material.opacity = 1; } }
    if (abs(hit.a) > .003 || abs(hit.v) > .003) { hit.v += (-hit.a * 90 - hit.v * 5) * dt; hit.a += hit.v * dt; const p = ng.attributes.position; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const n = (j * (nx + 1) + i) * 3, d = Math.hypot(rest[n] - hit.x, (rest[n + 1] - hit.y) * 1.2), e = j ? 1 : 0; p.array[n + 2] = rest[n + 2] - hit.a * 1.5 * g(d, 1.7) * e; } p.needsUpdate = true; }
  } };
  return api;
}
// Confeti 3D y estela del balón
export function buildFx(scene) {
  const n = 260, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .12), new THREE.MeshBasicMaterial({ side: 2 }), n), P = [], M = new THREE.Object3D(), c = new THREE.Color(), pal = ["#ffc531", "#e8323c", "#2b5fe0", "#ffffff", "#2fd07c"]; m.frustumCulled = false; m.visible = false; scene.add(m);
  for (let i = 0; i < n; i++) { m.setColorAt(i, c.set(pal[i % 5])); P.push({ y: -9 }); }
  const tr = [], tm = new THREE.SpriteMaterial({ map: glow(), blending: 2, depthWrite: false, color: "#ffd46a" }); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(tm.clone()); s.visible = false; scene.add(s); tr.push(s); } let k = 0; const last = new THREE.Vector3(); let fresh = true;
  // Chispas doradas del golpe y anillo de impacto
  const sp = Array.from({ length: 44 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), blending: 2, depthWrite: false, depthTest: false, color: "#ffc84a", fog: false })); s.visible = false; s.renderOrder = 6; s.v = new THREE.Vector3(); scene.add(s); return s; });
  const ringT = tex(canvas(128, 128, (c) => { c.strokeStyle = "rgba(255,226,140,1)"; c.lineWidth = 9; c.shadowColor = "#ffb52e"; c.shadowBlur = 12; c.beginPath(); c.arc(64, 64, 48, 0, 7); c.stroke(); })), ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringT, depthWrite: false, depthTest: false, fog: false })); ring.visible = false; ring.renderOrder = 6; scene.add(ring);
  return {
    burst(x, y, z) { m.visible = true; P.forEach((p) => { const a = Math.random() * 6.28, v = 2 + Math.random() * 7; Object.assign(p, { x: x + (Math.random() - .5) * 8, y, z, vx: cos(a) * v, vy: 5 + Math.random() * 8, vz: sin(a) * v * .6 + 2, r: Math.random() * 6, s: 3 + Math.random() * 9 }); }); },
    color(h) { tr.forEach((s) => s.material.color.set(h)); },
    hit(p, power) { // power 0..1
      ring.position.copy(p); ring.scale.setScalar(.6); ring.material.opacity = 1; ring.visible = true; ring.g = 9 + power * 16;
      const n = Math.round(14 + power * 30); sp.forEach((s, i) => { if (i >= n) return; const a = Math.random() * 6.28, v = (3 + Math.random() * 7) * (.6 + power * .7); s.position.copy(p); s.v.set(cos(a) * v, 1.5 + abs(sin(a)) * v, Math.random() * 3); s.life = 1; s.fade = 1.6 + Math.random() * 1.6; s.big = .22 + Math.random() * .4 * (.6 + power); s.visible = true; }); fresh = true; },
    trail(p, power = .5) { const n = fresh ? 1 : 1 + Math.round(power * 2); for (let i = 1; i <= n; i++) { const s = tr[k++ % tr.length]; s.position.copy(fresh ? p : last).lerp(p, i / n); s.material.opacity = .35 + power * .55; s.scale.setScalar(.8 + power * .95); s.visible = true; } last.copy(p); fresh = false; },
    tick(dt) { tr.forEach((s) => { if (!s.visible) return; s.material.opacity -= dt * 2.4; s.scale.multiplyScalar(1 - dt * 1.5); if (s.material.opacity <= 0) s.visible = false; });
      sp.forEach((s) => { if (!s.visible) return; s.life -= dt * s.fade; s.v.y -= 14 * dt; s.position.addScaledVector(s.v, dt); if (s.position.y < .08) { s.position.y = .08; s.v.y *= -.4; } s.material.opacity = max(0, s.life); s.scale.setScalar(s.big * (.4 + s.life * .6)); if (s.life <= 0) s.visible = false; });
      if (ring.visible) { ring.scale.addScalar(ring.g * dt); ring.material.opacity -= dt * 4.5; if (ring.material.opacity <= 0) ring.visible = false; }
      if (!m.visible) return; let live = 0; P.forEach((p, i) => { if (p.y > -1) { live++; p.vy -= 9 * dt; p.vy = max(p.vy, -2.4); p.vx *= .985; p.vz *= .985; p.x += p.vx * dt + sin(p.r) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.s * dt; } M.position.set(p.x || 0, p.y, p.z || 0); M.rotation.set(p.r || 0, (p.r || 0) * .7, 0); M.updateMatrix(); m.setMatrixAt(i, M.matrix); }); m.instanceMatrix.needsUpdate = true; if (!live) m.visible = false; },
  };
}
