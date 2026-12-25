import { supported, loadCharacter, players, stop, quality } from "./stage.js";
import { museum } from "./museum.js";
import { penalty } from "./penalty.js";
// ids: lista de [id, conVersiónDePatada]
async function load(ids, onStep) { let n = 0; onStep && onStep(0); await Promise.all(ids.map(async ([id, kick]) => { await loadCharacter(id, kick); onStep && onStep(++n / ids.length); })); }
window.M3D = { supported, load, players, museum, penalty, stop, quality };
// Fondo del estadio para el inicio (tools/render_backdrop.js lo guarda como imagen)
import * as THREE from "three"; import { renderer } from "./stage.js"; import { buildStadium } from "./stadium.js";
window.M3D.backdrop = (w, h) => { const R = renderer(), s = buildStadium(), c = new THREE.PerspectiveCamera(46, w / h, .1, 260); c.position.set(0, 4.6, 34); c.lookAt(0, 5.4, 0); R.setPixelRatio(1); R.setSize(w, h, false); s.tick(.1); R.render(s.scene, c); return R.domElement.toDataURL("image/png"); };
