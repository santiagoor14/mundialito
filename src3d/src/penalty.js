// Tanda de penales. Turno A: responder → mantener presionado (apuntar y cargar) → soltar. Turno B: atajar.
import * as THREE from "three";
import { sin, cos, PI, abs, max, min, clamp, lerp, ss } from "./util.js";
import { mount, character, newBall, players } from "./stage.js";
import { buildStadium, buildFx, GOAL } from "./stadium.js";
const LV = [{ speed: 1.35, reach: 2.5, fly: 1.65 }, { speed: 2.0, reach: 3.1, fly: 1.2 }, { speed: 2.6, reach: 3.7, fly: .92 }];
let ST;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function penalty(el, opt) {
  const S = ST || (ST = (() => { const s = buildStadium(); s.fx = buildFx(s.scene); s.ball = newBall(); s.ball.scale.setScalar(1.3); s.scene.add(s.ball); s.aim = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: "#ffd257", transparent: true, depthTest: false, toneMapped: false }); s.aim.add(new THREE.Mesh(new THREE.RingGeometry(.52, .68, 40), m), new THREE.Mesh(new THREE.CircleGeometry(.13, 20), m)); s.aim.renderOrder = 5; s.scene.add(s.aim); return s; })());
  const lv = LV[opt.level], scene = S.scene, ball = S.ball, aim = S.aim, fx = S.fx, BR = .35, camera = new THREE.PerspectiveCamera(40, 1, .1, 260);
  const me = character(opt.player, true), foe = character(opt.rival, true), foeGK = character(opt.rivalKeeper), myGK = character(opt.keeper), cast = [...new Set([me, foe, foeGK, myGK])];
  cast.forEach((c) => scene.add(c.root)); let live = true, time = 0, slow = 1, shake = 0, flow = null, cam = { p: new THREE.Vector3(0, 5, 24), l: new THREE.Vector3(0, 2, 0) }, want = null, keeper = foeGK, kx = 0, osc = 0, sway = false, onAim = null, aiming = false, dbg = 0, power = 0, freeze = 0, zoom = 0;
  const st = { me: [], foe: [], points: 0, saves: 0, right: 0, round: 0 };
  const show = (...a) => cast.forEach((c) => { c.root.visible = a.includes(c); });
  const wait = (s) => new Promise((ok) => { const t = time + s; waits.push([t, ok]); }), waits = [], runs = [];
  const anim = (dur, fn, real) => new Promise((ok) => runs.push({ t: 0, dur, fn, ok }));
  const view = (name, snap) => { want = name; if (snap) { const [p, l] = CAM[name](); cam.p.copy(p); cam.l.copy(l); } };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), por = () => camera.aspect < 1;
  // Cámara en diagonal: el golpe se ve de perfil, de izquierda a derecha, y el arco queda al fondo
  const CAM = {
    shoot: () => por() ? [V(5, 7.4, 29.5), V(-.95, 3, 2)] : [V(9, 5.2, 27.4), V(-1.7, 1.7, 4)],
    ask: () => { const a = time * .12; return por() ? [V(3.4 + sin(a) * .7, 3.4, 27), V(-.4, .6, 12)] : [V(6.6 + sin(a) * .9, 3.2, 25.2), V(1.3, 2.1, 11)]; },
    save: () => por() ? [V(3.6, 6.4, 25), V(.2, 2.6, 1)] : [V(5.2, 5, 24.2), V(.2, 1.9, 2)],
    hero: () => { const a = time * .4, p = heroC.root.position; return [V(p.x + 1.6 * sin(a), 2.6, p.z + (por() ? 10.8 : 9.4)), V(p.x, 2.7, p.z)]; },
    net: () => [V(ball.position.x * .5 + 3.6, 3.2, 10.5), V(ball.position.x * .7, 2.2, -1)],
  };
  let heroC = me; const I = players.info, img = opt.img;
  // ── Interfaz ──
  const ui = document.createElement("div"); ui.className = "g3"; el.append(ui);
  ui.innerHTML = `<div class="hud"><div class="hud-t"><img src="${opt.flag(I[opt.player].c)}" alt=""><b>${esc(opt.name)}</b><span class="g3-dots" data-k="me"></span></div><div class="hud-n"><small data-r>TIRO 1</small><span><i data-n="me">0</i><em>-</em><i data-n="foe">0</i></span></div><div class="hud-t r"><b>${esc(I[opt.rival].short)}</b><img src="${opt.flag(I[opt.rival].c)}" alt=""><span class="g3-dots" data-k="foe"></span></div></div>
    <div class="g3-power" hidden><b>⚡</b><div><i></i></div></div><div class="g3-tip" hidden></div><div class="g3-zones" hidden>${["Izquierda", "Centro", "Derecha"].map((n, i) => `<button data-z="${i}" aria-label="Lanzarse: ${n}"><span>${"⬅●➡"[i]}</span></button>`).join("")}</div><div class="g3-card" hidden></div><div class="g3-flash"></div>`;
  const q = (s) => ui.querySelector(s), dots = () => { for (const k of ["me", "foe"]) { const n = max(5, st.me.length, st.foe.length); q(`[data-k=${k}]`).innerHTML = Array.from({ length: n }, (_, i) => `<i class="${st[k][i] === undefined ? "" : st[k][i] ? "ok" : "no"}"></i>`).slice(-7).join(""); q(`[data-n=${k}]`).textContent = st[k].filter(Boolean).length; } }; dots();
  const tip = (t) => { const e = q(".g3-tip"); e.hidden = !t; e.innerHTML = t || ""; if (t) { e.classList.remove("in"); void e.offsetWidth; e.classList.add("in"); } };
  const banner = (t, cls = "") => { const b = document.createElement("div"); b.className = "g3-banner " + cls; b.textContent = t; ui.append(b); setTimeout(() => b.remove(), 1900); };
  const gfx = (name, cls = "") => { const b = document.createElement("img"); b.src = img("ui/" + name); b.alt = ""; b.className = "g3-gfx " + cls; ui.append(b); setTimeout(() => b.remove(), 2100); };
  const card = (html) => { const c = q(".g3-card"); c.hidden = !html; c.innerHTML = html || ""; if (html) { c.classList.remove("in"); void c.offsetWidth; c.classList.add("in"); } return c; };
  const click = (sel) => new Promise((ok) => { ui.querySelectorAll(sel).forEach((b) => b.addEventListener("click", () => ok(b), { once: true })); });
  // ── Apuntar con el dedo o con las flechas ──
  const ray = new THREE.Raycaster(), pl = new THREE.Plane(V(0, 0, 1), 0), pt = new THREE.Vector2();
  const toGoal = (e) => { const b = el.getBoundingClientRect(); pt.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(pt, camera); return ray.ray.intersectPlane(pl, V(0, 0, 0)); };
  const setAim = (p) => { aim.position.set(clamp(p.x, -6.9, 6.9), clamp(p.y, .45, 4.75), .15); aim.visible = true; };
  const setPower = (p) => { power = p; const e = q(".g3-power"); e.hidden = !p; e.classList.toggle("max", p >= 1); e.querySelector("i").style.width = p * 100 + "%"; me.anim.k = p; };
  const charge = () => { aiming = true; setPower(.02); me.anim.play("charge"); opt.sfx("charge"); };
  const down = (e) => { if (!onAim || e.target.closest("button")) return; const p = toGoal(e); if (p) { try { el.setPointerCapture(e.pointerId); } catch (_) {} setAim(p); charge(); } }, move = (e) => { if (onAim && (aiming || e.pointerType === "mouse")) { const p = toGoal(e); p && setAim(p); } };
  const up = (e) => { if (!onAim || !aiming) return; aiming = false; const p = toGoal(e); if (!p || abs(p.x) > 9.5 || p.y > 7.5 || p.y < -2.5) { setPower(0); me.anim.play("idle"); tip("¡Apunta dentro del arco! 🥅"); return; } setAim(p); fire(); };
  const cancel = () => { if (onAim && aiming) { aiming = false; setPower(0); me.anim.play("idle"); } };
  const fire = () => { const f = onAim, pw = max(.3, power); onAim = null; aiming = false; q(".g3-power").hidden = true; f({ t: aim.position.clone().setZ(0), pw }); };
  const key = (e) => { if (!onAim) return; const d = { ArrowLeft: [-.6, 0], ArrowRight: [.6, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }[e.key]; if (d) { setAim(V(aim.position.x + d[0], aim.position.y + d[1], 0)); e.preventDefault(); } else if ((e.key === "Enter" || e.key === " ") && e.target.tagName !== "BUTTON") { e.preventDefault(); if (!aiming) charge(); } }, keyup = (e) => { if (onAim && aiming && (e.key === "Enter" || e.key === " ")) fire(); };
  el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", cancel); addEventListener("keydown", key); addEventListener("keyup", keyup);
  // ── Coreografía ──
  const place = (c, x, z, _, clip = "idle") => { c.root.position.set(x, 0, z); c.roll = 0; c.anim.play(clip); };
  const setKeeper = (c) => { keeper = c; place(c, 0, .5, 0, "ready"); kx = 0; };
  const resetBall = () => { ball.position.set(0, BR, GOAL.spot); ball.visible = true; };
  const MARK = [-1.15, GOAL.spot + 2.7];
  // Impulso y golpe: carrera corta, estirón, pausa de 40 ms y, recién ahí, sale el balón
  async function runUp(c, pw = .5) {
    const [x0, z0] = MARK, x1 = c.solid ? -.3 : -1.05, z1 = GOAL.spot + (c.solid ? .95 : .35); c.anim.play("run"); opt.sfx("whoosh");
    await anim(.34 - .1 * pw, (t) => { const e = t * t; c.root.position.set(lerp(x0 - .1, x1, e), 0, lerp(z0, z1, e)); }); c.anim.play("kick"); await wait(.07);
    freeze = .04; fx.hit(ball.position.clone().add(V(0, .1, .3)), pw); opt.sfx("kick", pw); if (pw > .6) shake = max(shake, .1 + pw * .22); zoom = .35 + pw * .65; await wait(.001);
  }
  // El portero vuela para que sus manos lleguen (o casi) a la pelota
  function dive(c, tx, ty, reach, dur) {
    const x0 = c.root.position.x, dx = tx - x0, s = Math.sign(dx) || 1, L = 4.25;
    if (abs(dx) < 1.3) { if (ty > 3) { c.anim.play("fly"); return anim(dur, (t) => { c.root.position.x = lerp(x0, tx, t) ; c.root.position.y = max(0, ty - L) * 0 + (reach ? max(0, ty - 3.9) : 0) * sin(t * PI * .5) + .25 * sin(t * PI); }); } return anim(dur, (t) => { c.root.position.x = lerp(x0, reach ? tx : x0, t); }); }
    c.anim.play("fly"); const th = clamp(max(Math.acos(clamp(ty / L, 0, 1)), abs(dx) / L * .9), .5, 1.42), ex = tx - s * sin(th) * L, ey = max(.12, ty - cos(th) * L), k = reach ? 1 : .62;
    return anim(dur, (t) => { const e = ss(0, 1, t); c.roll = -s * th * (reach ? 1 : .92) * e; c.root.position.x = lerp(x0, lerp(x0, ex, k), e); c.root.position.y = lerp(0, ey, e) + .5 * sin(t * PI); });
  }
  const land = (c) => { const y = c.root.position.y, r0 = c.roll, s = Math.sign(r0); return anim(.35, (t) => { c.root.position.y = lerp(y, abs(r0) > .3 ? .32 : 0, t * t); if (abs(r0) > .3) c.roll = lerp(r0, s * 1.5, t); }); };
  const fly = (to, dur, { bend = 0, arc = .5, pw = .5, onFrame } = {}) => { const a = ball.position.clone(); return anim(dur, (t) => { ball.position.set(lerp(a.x, to.x, t) + bend * sin(t * PI), lerp(a.y, to.y, t) + arc * sin(t * PI), lerp(a.z, to.z, t)); ball.rotation.x -= .45 * slow; ball.rotation.z += bend * .05; fx.trail(ball.position, pw); onFrame && onFrame(t); }); };
  const drop = (z) => { const p = ball.position.clone(), y = p.y; return anim(.8, (t) => { const b = abs(cos(t * PI * 1.5)) * (1 - t); ball.position.set(p.x, BR + (y - BR) * b, lerp(p.z, z, t)); }); };
  const deflect = (s, dir) => { const p = ball.position.clone(); return anim(.8, (t) => { ball.position.set(p.x + s * t * 5, max(BR, p.y + 2.6 * t - 7 * t * t), p.z + dir * t * 6); ball.rotation.x += .3; }); };

  async function ask() {
    show(me, foeGK); setKeeper(foeGK); sway = false; resetBall(); place(me, ...MARK, 0, "idle"); q("[data-r]").textContent = st.round >= 5 ? "MUERTE SÚBITA" : "TIRO " + (st.round + 1); view("ask", st.round === 0);
    const Q = opt.question(), os = [Q.a, ...Q.w].map((t, i) => ({ t, ok: !i })).sort(() => Math.random() - .5);
    tip(""); const c = card(`<div class="g3-lab">Tiro ${st.me.length + 1} · Responde para cansar al portero</div><h3>${esc(Q.q)}</h3><div class="g3-opts">${os.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.t)}</button>`).join("")}</div>`); opt.say(`${Q.q} ${os.map((o) => o.t).join(", ")}.`);
    const b = await click(".g3-card .opt"), ok = os[+b.dataset.i].ok; c.querySelectorAll(".opt").forEach((e, i) => { e.classList.add(os[i].ok ? "right" : e === b ? "wrong" : "dim"); e.disabled = true; });
    opt.sfx(ok ? "ok" : "miss"); if (ok) { st.right++; st.points += 50; me.anim.play("cheer"); foeGK.anim.play("sad"); }
    c.insertAdjacentHTML("beforeend", `<p class="g3-why">${ok ? "<b>¡Correcto!</b>" : `<b>Era ${esc(Q.a)}.</b>`} ${esc(Q.e)}</p><button class="btn ${ok ? "green" : "blue"} g3-go">${ok ? "¡Portero cansado! A patear" : "¡Igual puedes patear!"}</button>`); opt.say(`${ok ? "¡Correcto!" : "Era " + Q.a + "."} ${Q.e}`); c.querySelector(".g3-go").focus({ preventScroll: true }); await click(".g3-go"); card(""); return ok;
  }
  async function shoot(tired) {
    place(me, ...MARK, 0, "idle"); foeGK.anim.play("ready"); view("shoot"); sway = lv.speed * (tired ? .8 : 1.35); osc = Math.random() * 6; opt.sfx("whistle");
    tip("👆 Mantén el dedo en el arco y <b>suelta para patear</b>"); if (!st.round) opt.say("Pon el dedo en el arco, lejos del portero. Mantenlo para cargar, y suelta para patear."); setAim(V(0, 2.4, 0));
    const { t, pw } = await new Promise((ok) => { onAim = ok; }); sway = false; tip(""); me.heading = PI - Math.atan2(t.x - MARK[0], GOAL.spot) * .8; const x = foeGK.root.position.x, reach = lv.reach + (tired ? 0 : 1) - (t.y > 3.3 ? .7 : 0) - (pw - .3) * 1.1, saved = abs(t.x - x) < reach;
    aim.visible = false; fx.color(pw > .92 ? "#ff8a2a" : pw > .6 ? "#ffc84a" : "#cfe2ff"); await runUp(me, pw); setPower(0); if (pw > .92) gfx("supertiro", "side"); foeGK.anim.speed = 1; const hot = !saved;
    const T = .62 - pw * .22; dive(foeGK, t.x, t.y, saved, T); const z = saved ? .75 : 0; await fly(V(t.x, t.y, z), T, { pw, bend: t.x * .12, arc: .9 - pw * .45, onFrame: (p) => { if (p > .45 && slow === 1) { slow = .3; view("net"); } } });
    if (saved) { opt.sfx("save"); shake = .25; banner("¡La atajó!", "blue"); slow = .5; deflect(Math.sign(t.x - x) || 1, 1); await wait(.35); slow = 1; land(foeGK); me.anim.play("sad"); foeGK.anim.play("fly"); opt.say("¡Uy, la atajó!"); await wait(.9); }
    else { S.hitNet(t.x, t.y); opt.sfx("goal"); shake = .35 + pw * .35; S.hype = 1; flash(); fly(V(t.x, t.y, -1.9 - (1 - t.y / 5) * 1.2), .14, { arc: 0 }).then(() => drop(-2.2)); gfx("goool"); fx.burst(t.x * .5, 4, 3); opt.say("¡Gooool!"); st.points += 100; await wait(.35); slow = 1; land(foeGK); await wait(.6); }
    st.me.push(!saved); dots(); if (!saved) { heroC = me; me.anim.play(st.me.filter(Boolean).length % 2 ? "cheer" : "spin"); show(me, foeGK); fx.burst(me.root.position.x, 5, me.root.position.z); view("hero"); await wait(2.4); } else await wait(.5);
  }
  async function save() {
    show(foe, myGK); setKeeper(myGK); resetBall(); place(foe, ...MARK, 0, "idle"); view("save", true); slow = 1;
    const col = dbg = (Math.random() * 3) | 0; // 0 izquierda de la pantalla
    const X = [-4.9, 0, 4.9][col], Y = [1, 2.3, 3.9][(Math.random() * 3) | 0], trick = opt.level === 2 && Math.random() < .5 ? (col === 1 ? 1 : -1) * 3 * (Math.random() < .5 ? 1 : 1) : 0;
    let pick = -1, open = false; const z = q(".g3-zones"); z.hidden = false; z.className = "g3-zones"; tip("🧤 ¡Mira el balón y toca el lado al que va!"); if (!st.round) opt.say("Ahora ataja tú. Mira el balón y toca el lado al que va.");
    z.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (!open) { if (pick < 0) tip("✋ ¡Espera a que patee!"); return; } if (pick < 0) { pick = +b.dataset.z; b.classList.add("on"); opt.sfx("tap"); const s = pick === col; dive(myGK, s ? X : [-4.9, 0, 4.9][pick], s ? Y : 2, true, .32); } };
    await wait(1.1 + Math.random() * 1.1); opt.sfx("whistle"); await wait(.45); foe.anim.play("charge"); await anim(.45, (t) => { foe.anim.k = t; }); fx.color("#ff7a5c"); await runUp(foe, .45 + opt.level * .2); open = true; z.classList.add("live"); tip("¡AHORA!");
    let done = false; await fly(V(X, Y, .9), lv.fly, { arc: .9, bend: trick, onFrame: (p) => { if (p > .8) slow = .55; } }); open = false; z.hidden = true; tip("");
    const saved = pick === col, wide = !saved && st.round >= 7; // tras 3 rondas de muerte súbita el rival falla: la tanda no se eterniza
    if (wide) { opt.sfx("save"); S.hype = 1; banner("¡La mandó afuera!", "gold"); opt.say("¡La mandó afuera!"); fly(V(X * 1.3, 9, -9), .5, { arc: 0 }); await wait(.5); slow = 1; if (pick >= 0) land(myGK); foe.anim.play("sad"); }
    else if (saved) { opt.sfx("save"); S.hype = 1; shake = .35; flash(); banner("¡ATAJADÓN!", "gold"); opt.say("¡Atajadón!"); st.points += 100; st.saves++; deflect(X ? Math.sign(X) : 1, 1); await wait(.4); slow = 1; land(myGK); foe.anim.play("sad"); }
    else { opt.sfx("miss"); banner("Gol del rival", "blue"); opt.say(pick < 0 ? "¡Muy rápido! La próxima la atajas." : "¡Casi! La próxima es tuya."); fly(V(X, Y, -2.2), .2, { arc: 0 }); await wait(.4); slow = 1; if (pick >= 0) land(myGK); foe.anim.play("cheer"); }
    st.foe.push(!saved && !wide); dots(); await wait(1.1); if (saved) { show(myGK); place(myGK, 0, 1.4, 0, "cheer"); heroC = myGK; view("hero", true); ball.visible = false; fx.burst(0, 5, 2); await wait(1.9); }
  }
  const flash = () => { const f = q(".g3-flash"); f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); };
  async function game() {
    resetBall(); aim.visible = false; S.net.visible = true;
    for (;;) { const ok = await ask(); await shoot(ok); await save(); st.round++; const a = st.me.filter(Boolean).length, b = st.foe.filter(Boolean).length; if (st.round >= 5 && a !== b) { st.win = a > b; st.a = a; st.b = b; break; } if (st.round >= 5) { banner("¡Muerte súbita!", "gold"); opt.say("¡Empate! El próximo gol decide."); await wait(1.6); } }
    show(me); ball.visible = false; place(me, 0, 8, 0, st.win ? "cheer" : "wave"); heroC = me; view("hero", true); if (st.win) { gfx("campeones", "top"); S.hype = 1.6; opt.sfx("goal"); fx.burst(0, 6, 9); wait(1).then(() => fx.burst(0, 6, 9)); }
    if (st.win) await wait(1.9); // deja ver "¡CAMPEONES!" antes de la tarjeta
    opt.onDone(st, ui, card);
  }
  mount(el, { scene, camera, resize(w, h) { const a = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.39) / a) * 180 / PI, 40, 78); }, tick(rdt) {
    if (!live) return; if (freeze > 0) { freeze -= rdt; return; } if (aiming && onAim && power < 1) setPower(min(1, power + rdt / .95)); const dt = rdt * slow; time += dt;
    for (let i = waits.length; i--;) if (waits[i][0] <= time) waits.splice(i, 1)[0][1]();
    for (const r of [...runs]) { r.t += dt; const p = min(1, r.t / r.dur); r.fn(p); if (p >= 1) { runs.splice(runs.indexOf(r), 1); r.ok(); } }
    if (sway) { osc += dt * sway; keeper.root.position.x = 4.3 * sin(osc); } cast.forEach((c) => { if (c.root.visible) c.anim.update(dt, camera); });
    if (aim.visible) aim.scale.setScalar(1 + .1 * sin(time * 7));
    S.tick(dt); fx.tick(dt); const [p, l] = CAM[want](), k = 1 - Math.exp(-rdt * 4); cam.p.lerp(p, k); cam.l.lerp(l, k); shake = max(0, shake - rdt); camera.position.copy(cam.p); if (shake) camera.position.add(V((Math.random() - .5) * shake * .5, (Math.random() - .5) * shake * .5, 0)); camera.lookAt(cam.l); zoom = max(0, zoom - rdt * 3.2); const zf = 1 + .07 * zoom + .05 * (aiming ? power : 0); if (abs(camera.zoom - zf) > .001) { camera.zoom = zf; camera.updateProjectionMatrix(); }
  }, dispose() { live = false; el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel); removeEventListener("keydown", key); removeEventListener("keyup", keyup); cast.forEach((c) => c.root.removeFromParent()); ui.remove(); } });
  el.keeperX = () => foeGK.root.position.x; el.debugCol = () => dbg; el.project = (x, y) => { const v = V(x, y, 0).project(camera), b = el.getBoundingClientRect(); return [(v.x + 1) / 2 * b.width, (1 - v.y) / 2 * b.height, x]; }; // solo para pruebas automáticas
  view("ask", true); game(); return st;
}
