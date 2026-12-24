// Versión 2: pantallas que usan el motor 3D (window.M3D). Se carga antes de app.js, que las registra.
const LEVELS3D = [["Novato", "Portero lento y tiros suaves"], ["Profesional", "Más rápido y con más historia"], ["Leyenda", "Tiros con efecto y récords difíciles"]];
const MOVES3D = {
  messi: ["arms", "🙌 A la hinchada", 3.2], cr7: ["spin", "🌀 Salto con giro", 2.6], mbappe: ["cross", "😎 Brazos cruzados", 3],
  pibe: ["arms", "🙌 Brazos abiertos", 3.2], higuita: ["scorpion", "🦂 El escorpión", 2.6], pele: ["cheer", "🚀 Salto de campeón", 3],
};
const ids3D = () => Object.keys(M3D.LOOKS).filter((k) => !M3D.LOOKS[k].hidden);
const sfx3D = (n) => Sfx.play({ goal: "crowd", save: "crowd" }[n] || n);
const no3D = (title) => { screen.innerHTML = `<div class="wrap">${topbar(title)}<div class="panel-plain"><h3>Este dispositivo no puede mostrar los juegos 3D</h3><p>Los demás juegos sí funcionan. Prueba con otra tablet o actualiza el navegador.</p></div></div>`; };
// Carga personajes con barra de progreso; devuelve false si el niño ya salió de la pantalla
async function load3D(ids) {
  const v = V; screen.innerHTML = `<div class="loader3d"><div class="lball">⚽</div><h2>Los cracks salen del vestuario…</h2><div class="lbar"><i></i></div></div>`;
  await M3D.load(ids, (p) => { const b = $(".lbar i"); if (b) b.style.width = Math.round(p * 100) + "%"; }); return V === v;
}
const VIEWS3D = {
  async museo() {
    if (!M3D.supported()) return no3D("🏛️ Museo 3D");
    const all = ids3D(), start = V.pid || S.p3d.player; if (!(await load3D(all))) return;
    screen.innerHTML = `<div class="scene3d" id="scene"><div class="m-top">${back()}<span class="chip gold" id="starchip">⭐ ${S.stars}</span></div>
      <button class="icon-btn m-arrow l" data-act="m3d:-1" aria-label="Jugador anterior">◀</button><button class="icon-btn m-arrow r" data-act="m3d:1" aria-label="Jugador siguiente">▶</button><div class="m-info" id="minfo"></div></div>`;
    V.i = Math.max(0, all.indexOf(start)); V.all = all; V.m = M3D.museum($("#scene"), all[V.i]); minfo3D();
  },
  penales() {
    if (!M3D.supported()) return no3D("🥅 Penales 3D");
    const pl = V.player || S.p3d.player; V.player = pl;
    screen.innerHTML = `<div class="wrap">${topbar("🥅 Penales 3D")}<p>Responde sobre la historia del fútbol para cansar al portero, patea y luego ataja. ¡Cinco tiros cada uno!</p>
      <h3>¿Con quién pateas?</h3><div class="pick3d">${ids3D().map((k) => `<button class="${k === pl ? "on" : ""}" data-act="p3pick:${k}" aria-pressed="${k === pl}"><img src="${HEADS3D[k]}" alt=""><b>${esc(M3D.LOOKS[k].name.split(" ").pop())}</b></button>`).join("")}</div>
      <div class="levels">${LEVELS3D.map(([n, d], i) => { const open = !i || S.p3d.wins[i - 1], w = S.p3d.wins[i] || 0; return `<button class="level ${open ? "" : "locked"}" data-act="p3go:${i}"><span class="stars">${"⭐".repeat(i + 1)}</span><h3>${open ? "" : "🔒 "}${n}</h3><span>${d}</span><span class="rec">${open ? (w ? `Tandas ganadas: ${w}` : "¡Aún sin ganar!") : `Gana una tanda en ${LEVELS3D[i - 1][0]} para abrirlo`}</span></button>`; }).join("")}</div></div>`;
  },
  async tanda() {
    const lv = V.lv, player = S.p3d.player, rival = pick(ids3D().filter((k) => k !== player && k !== "higuita")); if (!(await load3D([player, rival, "rival", "higuita"]))) return;
    screen.innerHTML = `<div class="scene3d dark" id="scene"><div class="m-top">${back("penales", "Salir de la tanda")}</div></div>`;
    let bag = []; const question = () => { if (!bag.length) bag = shuffle(HISTORIA.filter((h) => (lv === 0 ? h.n === 0 : lv === 1 ? h.n <= 1 : h.n >= 1))).sort((a, b) => (lv === 1 ? 0 : 0)); return bag.pop(); };
    M3D.penalty($("#scene"), { player, rival, level: lv, name: S.name, question, sfx: sfx3D, say: (t) => Voice.say(t), onDone(st, ui, card) {
      const stars = st.a + st.saves + st.right + (st.win ? 5 : 0), firstWin = st.win && !S.p3d.wins[lv]; S.stats.goles += st.a; S.stats.saves += st.saves; S.stats.matches++; S.p3d.best = Math.max(S.p3d.best, st.points); if (st.win) S.p3d.wins[lv] = (S.p3d.wins[lv] || 0) + 1; addStars(stars);
      if (st.win) { award("penales1"); if (lv === 2) award("penales3"); } if (S.stats.saves >= 10) award("manos10"); Voice.say(st.win ? `¡Ganaste la tanda, ${S.name}!` : "¡Buen partido! La próxima la ganas.");
      card(`<div class="g3-lab">${LEVELS3D[lv][0]} · ${st.a} – ${st.b}</div><h3>${st.win ? "¡Ganaste la tanda! 🏆" : "¡Qué partidazo! Casi, casi…"}</h3><div class="statrow"><span class="chip">⚽ ${st.a} goles</span><span class="chip">🧤 ${st.saves} atajadas</span><span class="chip">🧠 ${st.right} aciertos</span><span class="chip gold">⭐ +${stars}</span></div>${firstWin && lv < 2 ? `<p><b>🔓 ¡Abriste el nivel ${LEVELS3D[lv + 1][0]}!</b></p>` : ""}
        <div class="actions"><button class="btn red" data-act="p3go:${lv}">Otra tanda</button>${st.win && lv < 2 ? `<button class="btn blue" data-act="p3go:${lv + 1}">Siguiente nivel ▶</button>` : ""}<button class="btn white" data-act="go:home">Inicio</button></div>`);
    } });
  },
};
function minfo3D() {
  const k = V.all[V.i], L = M3D.LOOKS[k], p = P[k];
  $("#minfo").innerHTML = `<div class="m-card"><div class="m-name">${flag(L.c)}<div><h2>${esc(L.name)}</h2><span class="muted">${p ? `${POS[p.pos]} · ${esc(p.born)}` : ""}</span></div><button class="icon-btn" data-act="m3say" aria-label="Escuchar">🔊</button></div><p>${esc(L.fact)}</p>
    <div class="m-btns"><button class="btn small" data-act="m3move:cheer:3">🎉 Celebrar</button><button class="btn small" data-act="m3move:juggle:5">⚽ Dominadas</button><button class="btn small" data-act="m3move:${MOVES3D[k][0]}:${MOVES3D[k][2]}">${MOVES3D[k][1]}</button><button class="btn small red" data-act="m3play:${k}">🥅 Patear penales</button></div></div>`;
  Voice.say(L.name);
}
const ACTIONS3D = {
  m3d: (d) => { V.i = (V.i + +d + V.all.length) % V.all.length; V.m.set(V.all[V.i], +d); Sfx.play("whoosh"); minfo3D(); },
  m3say: () => { const L = M3D.LOOKS[V.all[V.i]]; Voice.say(`${L.name}. ${L.fact}`, true); },
  m3move: (c, s) => { V.m.play(c, +s); if (c !== "juggle") Sfx.play("crowd"); },
  m3play: (k) => { S.p3d.player = k; save(); go("penales", { player: k }); },
  p3pick: (k) => { S.p3d.player = V.player = k; save(); const y = screen.scrollTop; VIEWS.penales(); screen.scrollTop = y; },
  p3go: (l) => go("tanda", { lv: +l }),
};
