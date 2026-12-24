import * as THREE from "three";
import { mount, character, keyLight, environment, newBall } from "./stage.js";
import { placeBall } from "./museum.js";
window.dev = (ids, { clip, cam = [0, 2.1, 9.5], look = [0, 2, 0], fov = 32, gap = 2.6, ry = 0, t = 0 } = {}) => {
  const el = document.getElementById("s"), scene = new THREE.Scene(); scene.background = new THREE.Color("#e9eef5"); scene.environment = environment(); scene.environmentIntensity = .55;
  keyLight(scene, { area: 6 }); const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .2 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
  const cs = ids.map((id, i) => { const c = character(id); c.root.position.x = (i - (ids.length - 1) / 2) * gap; c.root.rotation.y = ry; c.anim.play(clip || c.o.pose); c.anim.t = t; c.anim.p = null; c.anim.nb = 9; scene.add(c.root); const b = newBall(); scene.add(b); return [c, b]; });
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 100); camera.position.set(...cam); camera.lookAt(...look);
  mount(el, { scene, camera, tick() { cs.forEach(([c, b]) => { c.anim.update(.0001); placeBall(b, c); }); window.frames3d = (window.frames3d || 0) + 1; } });
};
// Retratos con fondo transparente para el menú
window.portrait = async (ids, w, h, o) => {
  const { renderer } = await import("./stage.js"); const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(w, h); R.setPixelRatio(1); R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true;
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js"); const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .6; keyLight(scene, { area: 6 }); const rim = new THREE.DirectionalLight("#9cc0ff", 2); rim.position.set(-5, 5, -6); scene.add(rim);
  await document.fonts.load('40px "Lilita One"', "10"); ids.forEach((id, i) => { const c = character(id); c.anim.play((o.clips || {})[id] || c.o.pose); c.anim.t = .4; c.anim.p = null; c.anim.nb = 9; c.anim.update(.0001); c.root.position.set((i - (ids.length - 1) / 2) * (o.gap || 2), 0, (o.dz || [])[i] || 0); c.root.rotation.y = (o.ry || [])[i] || 0; scene.add(c.root); const b = newBall(); scene.add(b); placeBall(b, c); });
  const cam = new THREE.PerspectiveCamera(o.fov || 24, w / h, .1, 100); cam.position.set(...o.cam); cam.lookAt(...o.look); R.render(scene, cam); const u = R.domElement.toDataURL("image/webp", .86); scene.clear(); R.dispose(); return u;
};
