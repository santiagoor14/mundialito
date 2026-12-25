// Versión 2: inicio, selección de los 100 jugadores, museo y penales. Se carga antes de app.js, que registra las pantallas.
const LEVELS3D = [["Novato", "Portero lento y tiros suaves"], ["Profesional", "Más rápido y con más historia"], ["Leyenda", "Tiros con efecto y récords difíciles"]];
const KEEPERS = ROSTER.filter((p) => p.pos === "POR").map((p) => p.id);
const sfx3D = (n) => Sfx.play({ goal: "crowd", save: "crowd" }[n] || n);
const no3D = (title) => { screen.innerHTML = `<div class="wrap">${topbar(title)}<div class="panel-plain"><h3>Este dispositivo no puede mostrar el estadio</h3><p>Los demás juegos sí funcionan. Prueba con otra tablet o actualiza el navegador.</p></div></div>`; };
Object.assign(M3D.players, { info: X, url: IMG });
const pl3D = () => (X[S.p3d.player] ? S.p3d.player : "messi");
// Carga figuras con barra de progreso; devuelve false si el niño ya salió de la pantalla
async function load3D(ids) {
  const v = V; screen.innerHTML = `<div class="loader3d"><img class="lball" src="${ui("balon_oro")}" alt=""><h2>Los cracks salen del vestuario…</h2><div class="lbar"><i></i></div></div>`;
  try { await M3D.load(ids, (p) => { const b = $(".lbar i"); if (b) b.style.width = Math.round(p * 100) + "%"; }); }
  catch (e) { if (V === v) screen.innerHTML = `<div class="wrap">${topbar("Sin conexión")}<div class="panel-plain"><h3>No se pudo cargar a este jugador</h3><p>Revisa el internet e inténtalo otra vez.</p></div></div>`; return false; }
  return V === v;
}
const figure = (id, cls = "") => `<span class="figure ${cls}"><img src="${fig(id)}" alt="${esc(X[id].name)}"></span>`;
const pcard = (p, on) => `<button class="pc ${on ? "on" : ""}" data-act="selpick:${p.id}" aria-pressed="${on}"><span class="pc-n">${p.number}</span><img class="pc-f" src="${xflag(p.c)}" alt="${esc(xc(p.c).name)}"><img class="pc-i" src="${fig(p.id)}" alt="" loading="lazy" decoding="async"><b>${esc(p.short)}</b></button>`;
// ── Filtros de la selección ──
const inFilter = (p) => (V.reg === "todos" || xc(p.c).region === V.reg) && (!V.ctry || p.c === V.ctry);
function selGrid() {
  const list = ROSTER.filter(inFilter), cs = [...new Set(ROSTER.filter((p) => V.reg === "todos" || xc(p.c).region === V.reg).map((p) => p.c))];
  $("#regs").innerHTML = [["todos", "Todos"], ...REGIONS.filter((r) => ROSTER.some((p) => xc(p.c).region === r.id)).map((r) => [r.id, r.name])].map(([id, n]) => `<button class="tab ${V.reg === id ? "on" : ""}" data-act="selreg:${id}" aria-pressed="${V.reg === id}">${n}</button>`).join("");
  $("#ctrys").innerHTML = cs.map((c) => `<button class="cflag ${V.ctry === c ? "on" : ""}" data-act="selctry:${c}" aria-pressed="${V.ctry === c}"><img src="${xflag(c)}" alt=""><span>${esc(xc(c).name)}</span></button>`).join("");
  $("#pgrid").innerHTML = list.map((p) => pcard(p, p.id === V.sel)).join(""); $("#pcount").textContent = `${list.length} ${list.length === 1 ? "jugador" : "jugadores"}`;
}
function selSide() {
  const p = X[V.sel]; $("#selside").innerHTML = `${figure(p.id, "idle")}<div class="selinfo"><h2>${esc(p.name)}</h2><p><img class="fl" src="${xflag(p.c)}" alt=""> ${esc(xc(p.c).name)} · ${POS[p.pos]} · <b class="nw">N.º ${p.number}</b></p>
    <div class="selbtns"><button class="btn green" data-act="selgo:penales">⚽ ¡Patear con ${esc(p.short)}!</button><button class="btn blue small" data-act="selgo:museo">Ver en el museo</button></div></div>`;
}
const factOf = (id) => { const p = P[id]; return p ? p.story[Math.min(2, p.story.length - 1)][1] : ""; };
const VIEWS3D = {
  seleccion() {
    V.sel = V.sel || pl3D(); V.reg = V.reg || "todos"; V.ctry = V.ctry || "";
    screen.innerHTML = `<div class="wrap wide">${topbar("Selección de jugador", V.from || "home")}<div class="selwrap"><aside class="selside" id="selside"></aside><div class="selmain"><div class="tabs" id="regs"></div><div class="tabs flags" id="ctrys"></div><p class="muted" id="pcount" aria-live="polite"></p><div class="pgrid" id="pgrid"></div></div></div></div>`;
    selGrid(); selSide();
  },
  async museo() {
    if (!M3D.supported()) return no3D("Museo");
    const all = ROSTER.map((p) => p.id), start = X[V.pid] ? V.pid : pl3D(); if (!(await load3D([[start, false]]))) return;
    screen.innerHTML = `<div class="scene3d dark" id="scene"><div class="m-top">${back()}<button class="chip" data-act="go:seleccion">Ver los 100</button></div>
      <button class="icon-btn m-arrow l" data-act="m3d:-1" aria-label="Jugador anterior">◀</button><button class="icon-btn m-arrow r" data-act="m3d:1" aria-label="Jugador siguiente">▶</button><div class="m-info" id="minfo"></div></div>`;
    V.i = all.indexOf(start); V.all = all; V.m = M3D.museum($("#scene"), start, { onSwipe: (d) => ACTIONS3D.m3d(d) }); minfo3D();
  },
  penales() {
    if (!M3D.supported()) return no3D("Penales");
    const p = X[pl3D()], gk = X[S.p3d.keeper] || X.higuita;
    screen.innerHTML = `<div class="wrap wide">${topbar("Tanda de penales")}<div class="penwrap"><div class="penhero">${figure(p.id, "idle big")}<div class="penname"><img src="${xflag(p.c)}" alt=""><b>${esc(p.short)}</b><i>${p.number}</i></div><button class="btn blue" data-act="go:seleccion:penales">Cambiar jugador</button></div>
      <div class="penside"><p>Responde sobre la historia del fútbol para cansar al portero, patea y luego ataja. ¡Cinco tiros cada uno!</p>
      <h3>Tu portero</h3><div class="gks">${KEEPERS.map((k) => `<button class="gk ${k === gk.id ? "on" : ""}" data-act="p3gk:${k}" aria-pressed="${k === gk.id}" aria-label="${esc(X[k].name)}"><img src="${face(k)}" alt=""><span>${esc(X[k].short)}</span></button>`).join("")}</div>
      <h3>¿Qué nivel?</h3><div class="levels">${LEVELS3D.map(([n, d], i) => { const open = !i || S.p3d.wins[i - 1], w = S.p3d.wins[i] || 0; return `<button class="level ${open ? "" : "locked"}" data-act="p3go:${i}"><span class="stars">${"★".repeat(i + 1)}</span><h3>${open ? "" : "🔒 "}${n}</h3><span>${d}</span><span class="rec">${open ? (w ? `Tandas ganadas: ${w}` : "¡Aún sin ganar!") : `Gana una tanda en ${LEVELS3D[i - 1][0]} para abrirlo`}</span></button>`; }).join("")}</div></div></div></div>`;
  },
  async tanda() {
    const lv = V.lv, player = pl3D(), keeper = X[S.p3d.keeper] ? S.p3d.keeper : "higuita", rivalKeeper = pick(KEEPERS.filter((k) => k !== player && k !== keeper)), rival = pick(ROSTER.filter((p) => p.pos !== "POR" && p.id !== player && p.c !== X[player].c)).id;
    if (!(await load3D([[player, true], [rival, true], [rivalKeeper, false], [keeper, false]]))) return;
    screen.innerHTML = `<div class="scene3d dark" id="scene"><div class="m-top">${back("penales", "Salir de la tanda")}</div></div>`;
    let bag = []; const question = () => { if (!bag.length) bag = shuffle(HISTORIA.filter((h) => (lv === 0 ? h.n === 0 : lv === 1 ? h.n <= 1 : h.n >= 1))); return bag.pop(); };
    M3D.penalty($("#scene"), { player, rival, keeper, rivalKeeper, level: lv, name: S.name, question, sfx: sfx3D, img: IMG, flag: xflag, say: (t) => Voice.say(t), onDone(st, _, card) {
      const stars = st.a + st.saves + st.right + (st.win ? 5 : 0), firstWin = st.win && !S.p3d.wins[lv]; S.stats.goles += st.a; S.stats.saves += st.saves; S.stats.matches++; S.p3d.best = Math.max(S.p3d.best, st.points); if (st.win) S.p3d.wins[lv] = (S.p3d.wins[lv] || 0) + 1; addStars(stars);
      if (st.win) { award("penales1"); if (lv === 2) award("penales3"); } if (S.stats.saves >= 10) award("manos10"); Voice.say(st.win ? `¡Ganaste la tanda, ${S.name}!` : "¡Buen partido! La próxima la ganas.");
      card(`<div class="g3-lab">${LEVELS3D[lv][0]} · ${st.a} – ${st.b}</div><h3>${st.win ? "¡Ganaste la tanda!" : "¡Qué partidazo! Casi, casi…"}</h3><div class="statrow"><span class="chip">⚽ ${st.a} goles</span><span class="chip">🧤 ${st.saves} atajadas</span><span class="chip">🧠 ${st.right} aciertos</span><span class="chip gold">⭐ +${stars}</span></div>${firstWin && lv < 2 ? `<p><b>🔓 ¡Abriste el nivel ${LEVELS3D[lv + 1][0]}!</b></p>` : ""}
        <div class="actions"><button class="btn green" data-act="p3go:${lv}">Otra tanda</button>${st.win && lv < 2 ? `<button class="btn blue" data-act="p3go:${lv + 1}">Siguiente nivel ▶</button>` : ""}<button class="btn white" data-act="go:home">Inicio</button></div>`);
    } });
  },
};
function minfo3D() {
  const k = V.all[V.i], p = X[k], h = P[k], f = factOf(k);
  $("#minfo").innerHTML = `<div class="m-card"><div class="m-name"><img src="${xflag(p.c)}" alt="${esc(xc(p.c).name)}"><div><h2>${esc(p.name)}</h2><span class="muted">${POS[p.pos]} · N.º ${p.number} · ${h ? esc(h.born) : esc(xc(p.c).name)}</span></div>${f ? `<button class="icon-btn" data-act="m3say" aria-label="Escuchar">🔊</button>` : ""}</div><p>${f ? esc(f) : "Su historia llega muy pronto al museo."}</p>${p.model ? `<p class="m-tip">👆 ¡En 3D! Gíralo con el dedo</p>` : ""}
    <div class="m-btns"><button class="btn small" data-act="m3move:cheer:3">Celebrar</button><button class="btn small" data-act="m3move:spin:3.1">Salto con giro</button><button class="btn small" data-act="m3move:juggle:6">Cabecitas</button><button class="btn small green" data-act="m3play:${k}">Patear penales</button></div></div>`;
  Voice.say(p.name);
}
const ACTIONS3D = {
  selreg: (r) => { V.reg = r; V.ctry = ""; selGrid(); },
  selctry: (c) => { V.ctry = V.ctry === c ? "" : c; selGrid(); },
  selpick: (k) => { V.sel = k; $$(".pc").forEach((b) => { const on = b.dataset.act === "selpick:" + k; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); selSide(); Voice.say(X[k].name); },
  selgo: (to) => { if (to === "penales") { S.p3d.player = V.sel; save(); } go(to, { pid: V.sel }); },
  m3d: (d) => { V.i = (V.i + +d + V.all.length) % V.all.length; V.m.set(V.all[V.i], +d); Sfx.play("whoosh"); minfo3D(); },
  m3say: () => { const k = V.all[V.i]; Voice.say(`${X[k].name}. ${factOf(k)}`, true); },
  m3move: (c, s) => { V.m.play(c, +s); if (c !== "juggle") Sfx.play("crowd"); },
  m3play: (k) => { S.p3d.player = k; save(); go("penales"); },
  p3gk: (k) => { S.p3d.keeper = k; save(); const y = screen.scrollTop, x = $(".gks").scrollLeft; VIEWS.penales(); screen.scrollTop = y; $(".gks").scrollLeft = x; },
  p3go: (l) => go("tanda", { lv: +l }),
};
