import { LOOKS } from "./players.js";
import { supported, character, stop, quality } from "./stage.js";
import { museum } from "./museum.js";
import { penalty } from "./penalty.js";
let ready;
// Espera la fuente de los números y arma los personajes poco a poco para no congelar la pantalla
async function load(ids, onStep) {
  ready ||= Promise.race([Promise.all(['40px "Lilita One"'].map((f) => document.fonts.load(f, "10"))).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); await ready;
  for (let i = 0; i < ids.length; i++) { onStep && onStep(i / ids.length); await new Promise((r) => setTimeout(r, 20)); character(ids[i]); } onStep && onStep(1);
}
window.M3D = { LOOKS, supported, load, museum, penalty, stop, quality };
