"use strict";
// Mundialito de Leyendas: lógica del juego. Depende de data.js (contenido) y assets.js (imágenes y mapa).

// ───────────────────────── Estado guardado ─────────────────────────
const STORE_KEY = "mundialito.v1";
const SHOTS = 8;            // preguntas por partido
const PACK_COST = 10;       // estrellas por sobre
const fresh = () => ({
  name: "", shirt: { color: "#ffc531", num: 10 }, stars: 0, stickers: {}, records: {}, stories: {},
  stats: { goles: 0, golazos: 0, flags: 0, matches: 0, packs: 0, saves: 0 }, p3d: { player: "messi", keeper: "higuita", wins: {}, best: 0 },
  trophies: {}, days: { last: null, streak: 0, best: 0 }, settings: { sound: true, voice: true },
});
let S = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw), base = fresh();
      return { ...base, ...d, stats: { ...base.stats, ...d.stats }, settings: { ...base.settings, ...d.settings }, p3d: { ...base.p3d, ...d.p3d },
        days: { ...base.days, ...d.days }, shirt: { ...base.shirt, ...d.shirt } };
    }
  } catch (e) { /* sin almacenamiento: se juega igual */ }
  return fresh();
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} }

// ───────────────────────── Utilidades ─────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const P = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));
const playersOf = (c) => PLAYERS.filter((p) => p.c === c);
const cname = (c) => COUNTRIES[c].name;
const flag = (c, cls = "fl") => `<img class="${cls}" src="${FLAGS[c]}" alt="Bandera de ${esc(cname(c))}">`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const region = (id) => REGIONS.find((r) => r.id === id);

// Álbum: por región, cada país con su escudo (bandera) y sus jugadores
const ALBUM = [];
REGIONS.forEach((r) => ROUTE.filter((c) => COUNTRIES[c].region === r.id).forEach((c) => {
  ALBUM.push("f-" + c); playersOf(c).forEach((p) => ALBUM.push(p.id));
}));
const stickerNum = (sid) => ALBUM.indexOf(sid) + 1;
const owned = (sid) => (S.stickers[sid] || 0) > 0;
const ownedCount = () => ALBUM.filter(owned).length;
const dupes = () => ALBUM.reduce((n, s) => n + Math.max(0, (S.stickers[s] || 0) - 1), 0);

// ───────────────────────── Sonido y voz ─────────────────────────
const Sfx = (() => {
  let ctx;
  const ac = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  function tone(f, t0, dur, type = "triangle", vol = 0.16) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  const fx = {
    tap: () => tone(700, 0, 0.07, "sine", 0.06),
    ok: () => { tone(523, 0, 0.14); tone(784, 0.1, 0.24); },
    golazo: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.26)),
    miss: () => { tone(330, 0, 0.18, "sine", 0.1); tone(247, 0.15, 0.3, "sine", 0.1); },
    whistle: () => { tone(2200, 0, 0.12, "sine", 0.07); tone(2200, 0.18, 0.4, "sine", 0.07); },
    sparkle: () => [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.07, 0.2, "sine", 0.07)),
  };
  // Ruido filtrado: hinchada, golpe del balón y "fush" de las transiciones
  function burst(dur, f0, f1, vol, q = 0.8, attack = 0.05) {
    const c = ac(); if (!c) return;
    const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = b; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t);
  }
  fx.crowd = () => { burst(2.6, 500, 950, 0.5, 0.6, 0.3); burst(2.2, 1100, 1600, 0.22, 0.9, 0.35); fx.golazo(); };
  fx.kick = () => { tone(130, 0, 0.12, "sine", 0.4); burst(0.09, 900, 300, 0.35, 0.7, 0.005); };
  fx.charge = () => { const c = ac(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = "sawtooth"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.95); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1); };
  fx.whoosh = () => burst(0.35, 400, 1800, 0.16, 1.2, 0.12);
  return { play(n) { if (S.settings.sound) try { fx[n] && fx[n](); } catch (e) {} } };
})();

const Voice = (() => {
  const ok = "speechSynthesis" in window;
  let voice = null;
  const pickVoice = () => {
    const vs = speechSynthesis.getVoices();
    voice = ["es-CO", "es-MX", "es-US", "es-419", "es-ES"].map((l) => vs.find((v) => v.lang.replace("_", "-") === l)).find(Boolean)
      || vs.find((v) => v.lang.startsWith("es")) || null;
  };
  if (ok) { try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) {} }
  return {
    say(text, force) {
      if (!ok || (!S.settings.voice && !force)) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{20E3}]/gu, ""));
        u.lang = voice ? voice.lang : "es-ES"; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.05;
        speechSynthesis.speak(u);
      } catch (e) {}
    },
    stop() { if (ok) try { speechSynthesis.cancel(); } catch (e) {} },
  };
})();

const Confetti = (() => {
  const cv = $("#confetti"), cx = cv.getContext("2d");
  let parts = [], raf = 0;
  const colors = ["#ffc531", "#e8323c", "#2b5fe0", "#16a05a", "#ffffff"];
  const resize = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
  addEventListener("resize", resize); resize();
  function tick() {
    cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.life-- > 0);
    for (const p of parts) {
      p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); cx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
  }
  return {
    burst(n = 90, x = innerWidth / 2, y = innerHeight / 3) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 4 + Math.random() * 5, c: colors[i % 5], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, life: 90 + Math.random() * 50 });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    },
  };
})();

let toastTimer = 0;
const toastQ = [];
function toast(html) { toastQ.push(html); if (!$("#toast")) nextToast(); }
function nextToast() {
  const html = toastQ.shift(); if (!html) return;
  const el = document.createElement("div"); el.id = "toast"; el.innerHTML = html; el.setAttribute("role", "status");
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.remove(); nextToast(); }, 2600);
}

// ───────────────────────── Recompensas ─────────────────────────
function addStars(n) { S.stars += n; save(); const c = $("#starchip"); if (c) c.textContent = "⭐ " + S.stars; }
function award(id) {
  if (S.trophies[id]) return;
  const t = TROPHIES.find((x) => x.id === id); if (!t) return;
  S.trophies[id] = today(); save();
  Sfx.play("sparkle");
  toast(`<span style="font-size:1.6rem">${t.icon}</span> ¡Nuevo trofeo: ${esc(t.name)}!`);
}
function giveSticker(sid) {
  S.stickers[sid] = (S.stickers[sid] || 0) + 1; save();
  const n = ownedCount();
  if (n >= Math.ceil(ALBUM.length / 2)) award("album25");
  if (n === ALBUM.length) award("album100");
}
function touchDay() {
  const t = today(); if (S.days.last === t) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
  S.days.streak = S.days.last === ys ? S.days.streak + 1 : 1;
  S.days.best = Math.max(S.days.best, S.days.streak); S.days.last = t; save();
  if (S.days.streak >= 3) award("racha3");
  if (S.days.streak >= 7) award("racha7");
}

// ───────────────────────── Piezas visuales ─────────────────────────
function textOn(color) { return ["#ffc531", "#ffffff", "#6cc4ff", "#ff7a1a"].includes(color) ? "#142047" : "#ffffff"; }
function shirt(color, num, size = 72) {
  return `<svg class="shirt" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <path d="M32 8 L16 15 L3 33 L17 44 L24 37 L24 93 L76 93 L76 37 L83 44 L97 33 L84 15 L68 8 Q50 22 32 8Z" fill="${color}" stroke="#142047" stroke-width="4" stroke-linejoin="round"/>
    <text x="50" y="76" text-anchor="middle" font-family="Lilita One, Arial Rounded MT Bold, sans-serif" font-size="34" fill="${textOn(color)}">${num}</text></svg>`;
}
function playerCard(p, { foil = false, num = true } = {}) {
  return `<div class="sticker${foil ? " foil" : ""}"><div class="card">
    <img class="ph" src="${fig(p.id)}" alt="${esc(p.name)}" loading="lazy">
    ${num ? `<span class="num">${stickerNum(p.id)}</span>` : ""}
    <img class="flag-corner" src="${FLAGS[p.c]}" alt="">
    <div class="strip">${esc(p.name)}<small>${POS[p.pos]} · ${esc(cname(p.c))}</small></div></div></div>`;
}
function flagCard(c, { foil = false } = {}) {
  return `<div class="sticker${foil ? " foil" : ""}"><div class="card flagcard">
    <span class="num">${stickerNum("f-" + c)}</span><img src="${FLAGS[c]}" alt="Bandera de ${esc(cname(c))}">
    <div class="strip">${esc(cname(c))}<small>Escudo de la selección</small></div></div></div>`;
}
const stickerHTML = (sid, opt) => (sid.startsWith("f-") ? flagCard(sid.slice(2), opt) : playerCard(P[sid], opt));
const stickerName = (sid) => (sid.startsWith("f-") ? cname(sid.slice(2)) : P[sid].name);

// ───────────────────────── Mapa ─────────────────────────
const MAPCODE = (c) => (COUNTRIES[c].map === undefined ? c : COUNTRIES[c].map);
const FROM_MAP = {};
Object.keys(COUNTRIES).forEach((c) => { const m = MAPCODE(c); if (m && WORLD.countries[m] && !FROM_MAP[m]) FROM_MAP[m] = c; });
const onMap = (c) => !!(MAPCODE(c) && WORLD.countries[MAPCODE(c)]);
const WORLD_BOX = [0, 0, WORLD.w, WORLD.h];
let MAP_PATHS = "";
function mapPaths() {
  if (MAP_PATHS) return MAP_PATHS;
  MAP_PATHS = WORLD.land.map((d) => `<path class="land" d="${d}"/>`).join("") +
    Object.entries(WORLD.countries).map(([m, o]) => {
      const c = FROM_MAP[m]; const r = c ? " ctry r-" + COUNTRIES[c].region : "";
      return `<path class="land${r}" data-m="${m}" d="${o.d}"/>`;
    }).join("");
  return MAP_PATHS;
}
function boxFor(regionIds) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  Object.keys(COUNTRIES).forEach((c) => {
    if (!regionIds.includes(COUNTRIES[c].region) || !onMap(c)) return;
    const [bx, by, bw, bh] = WORLD.countries[MAPCODE(c)].b;
    x0 = Math.min(x0, bx); y0 = Math.min(y0, by); x1 = Math.max(x1, bx + bw); y1 = Math.max(y1, by + bh);
  });
  const px = (x1 - x0) * 0.07 + 6, py = (y1 - y0) * 0.07 + 6;
  return [x0 - px, y0 - py, x1 - x0 + 2 * px, y1 - y0 + 2 * py];
}
function mapSVG(box, inner = "", cls = "fixed") {
  return `<div class="map ${cls}"><svg viewBox="${box.join(" ")}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa del mundo">${mapPaths()}${inner}</svg></div>`;
}
const ringFor = (c, box) => { const w = WORLD.countries[MAPCODE(c)]; return `<circle class="ring" cx="${w.c[0]}" cy="${w.c[1]}" r="${(box[2] * 0.035).toFixed(1)}"/>`; };
// Animación suave del viewBox
function animateBox(svg, to, ms = 700, onFrame) {
  const from = svg.getAttribute("viewBox").split(" ").map(Number);
  const t0 = performance.now();
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function step(now) {
    const t = reduce ? 1 : Math.min(1, (now - t0) / ms), k = ease(t);
    const b = from.map((v, i) => v + (to[i] - v) * k);
    svg.setAttribute("viewBox", b.join(" ")); onFrame && onFrame(b);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ───────────────────────── Navegación ─────────────────────────
const screen = $("#screen");
let V = { name: "home" };
function go(name, params = {}) {
  Voice.stop(); M3D.stop();
  $$(".sheet, .overlay").forEach((e) => e.remove());
  V = { name, ...params };
  screen.scrollTop = 0;
  (VIEWS[name] || VIEWS.home)();
}
const back = (to = "home", label = "Volver") => `<button class="icon-btn" data-act="go:${to}" aria-label="${label}">◀</button>`;
const topbar = (title, to = "home") => `<div class="bar">${back(to)}<h2 class="grow">${title}</h2><span class="chip gold" id="starchip">⭐ ${S.stars}</span></div>`;

// ───────────────────────── Modos de juego ─────────────────────────
const MODES = {
  crack: { title: "¿Quién es el crack?", icon: "📸", color: "#2b5fe0",
    desc: "La figura se va aclarando. ¡Adivina quién es!",
    levels: [["Novato", "Los más famosos · 3 opciones"], ["Profesional", "Más cracks · 4 opciones"], ["Leyenda", "Con zoom · solo nombres"]] },
  banderas: { title: "Banderas y mapa", icon: "🚩", color: "#16a05a",
    desc: "Reconoce banderas y encuentra países en el mapa.",
    levels: [["Banderas", "¿De qué país es la bandera?"], ["¿Dónde queda?", "Elige la bandera del país marcado"], ["Toca el país", "Búscalo tú en el mapa"]] },
  pistas: { title: "Adivinanzas", icon: "🔍", color: "#c04bd6",
    desc: "Lee las pistas. ¡Con menos pistas, más estrellas!",
    levels: [["Novato", "Los más famosos · con banderas"], ["Profesional", "Más jugadores · 4 opciones"], ["Leyenda", "Todos · sin banderas"]] },
};
const recKey = (m, l) => `${m}-${l}`;
const levelOpen = (m, l) => l === 0 || ((S.records[recKey(m, l - 1)] || {}).goles || 0) >= 5;
const poolFor = (lvl) => PLAYERS.filter((p) => p.tier <= lvl + 1);

let M = null; // partido en curso
function startMatch(mode, level) {
  M = { mode, level: +level, i: 0, goles: 0, golazos: 0, points: 0, streak: 0, stars: 0, used: new Set(), log: [] };
  go("play"); nextQ();
}
function nextQ() {
  if (M.i >= SHOTS) return endMatch();
  M.q = MAKERS[M.mode](M.level, M.used);
  M.locked = false;
  renderQ();
}
function renderQ() {
  const q = M.q, md = MODES[M.mode];
  const balls = Array.from({ length: SHOTS }, (_, i) => {
    const r = M.log[i];
    return `<i class="${i === M.i ? "now" : ""}${r === false ? " miss" : ""}">${r ? "⚽" : r === false ? "✕" : ""}</i>`;
  }).join("");
  screen.innerHTML = `<div class="wrap">
    <div class="bar">${back("levels:" + M.mode, "Salir del partido")}
      <div class="scoreboard grow"><span class="t">${md.icon} ${esc(md.levels[M.level][0])}</span><span class="balls">${balls}</span><span class="pts">${M.points}</span></div></div>
    <div class="q">
      ${q.top ? `<div style="display:flex;flex-direction:column;gap:12px;min-width:0"><div class="prompt">${q.prompt}</div>${q.extra || ""}</div>` : ""}
      <div class="media">${q.media}</div>
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0">
        ${q.top ? "" : `<div class="prompt">${q.prompt}</div>${q.extra || ""}`}
        <div class="opts ${q.flagOpts ? "grid3" : q.grid ? "grid2" : ""}" id="opts">${(q.options || []).map((o) =>
          `<button class="opt ${q.flagOpts ? "flagopt" : ""}" data-act="answer:${o.key}" data-key="${o.key}">${o.html}</button>`).join("")}</div>
      </div></div></div>`;
  q.t0 = performance.now();
  q.onShow && q.onShow();
}
function answer(key) {
  if (M.locked) return; M.locked = true;
  const q = M.q, ok = key === q.answer;
  const factor = ok ? Math.max(0, Math.min(1, q.bonus ? q.bonus() : 1 - ((performance.now() - q.t0) / 1000 - 2) / 8)) : 0;
  const golazo = ok && factor >= 0.6;
  q.onAnswer && q.onAnswer(ok, key);
  $$("#opts .opt").forEach((b) => {
    const k = b.dataset.key;
    b.classList.add(k === q.answer ? "right" : k === key ? "wrong" : "dim");
  });
  $("#opts") && $("#opts").classList.add("locked");
  M.log[M.i] = ok;
  if (ok) {
    const pts = 100 + Math.round(100 * factor);
    M.goles++; M.points += pts; M.streak++; S.stats.goles++;
    const st = golazo ? 2 : 1; M.stars += st; addStars(st);
    if (golazo) { M.golazos++; S.stats.golazos++; }
    if (M.mode === "banderas") { S.stats.flags++; if (S.stats.flags >= 20) award("banderas20"); }
    award("primer_gol");
    if (M.streak >= 3) award("hat_trick");
    if (S.stats.golazos >= 10) award("golazo10");
    Sfx.play(golazo ? "golazo" : "ok"); Confetti.burst(golazo ? 120 : 60);
    Voice.say(golazo ? "¡Golazo!" : pick(["¡Gol!", "¡Gooool!", "¡Muy bien!"]));
  } else { M.streak = 0; Sfx.play("miss"); Voice.say("¡Casi! " + q.sayAnswer); }
  save();
  const sheet = document.createElement("div");
  sheet.className = "sheet " + (ok ? "ok" : "no");
  sheet.innerHTML = `<div class="in"><div class="msg">${q.thumb || ""}<div><div class="big">${ok ? (golazo ? "¡GOLAZO! ⚡" : "¡GOOOL! ⚽") : "¡Casi!"}</div>
    <div class="sub">${ok ? q.okText : q.noText}</div></div></div>
    <button class="btn ${ok ? "green" : "blue"}" data-act="nextq">${M.i + 1 >= SHOTS ? "Ver marcador" : "Siguiente ▶"}</button></div>`;
  document.body.appendChild(sheet);
  $("button", sheet).focus({ preventScroll: true });
}
function endMatch() {
  const k = recKey(M.mode, M.level), prev = S.records[k] || { goles: 0, points: 0, plays: 0 };
  const newRec = M.points > prev.points;
  S.records[k] = { goles: Math.max(prev.goles, M.goles), points: Math.max(prev.points, M.points), plays: (prev.plays || 0) + 1 };
  S.stats.matches++;
  if (M.goles === SHOTS) { award("partido_perfecto"); addStars(3); M.stars += 3; }
  if (M.level === 2 && M.goles >= 6) award("leyenda");
  const unlocked = M.level < 2 && M.goles >= 5 && !(prev.goles >= 5);
  save();
  Sfx.play("whistle");
  if (M.goles >= 5) Confetti.burst(160);
  go("final", { newRec, unlocked });
}

// ── Generadores de preguntas ──
function choosePlayer(level, used) {
  let pool = poolFor(level).filter((p) => !used.has(p.id));
  if (!pool.length) { used.clear(); pool = poolFor(level); }
  const p = pick(pool); used.add(p.id); return p;
}
function playerOptions(p, level, withFlag) {
  const n = level === 0 ? 3 : 4;
  const same = level === 2 ? PLAYERS.filter((x) => x.id !== p.id && COUNTRIES[x.c].region === COUNTRIES[p.c].region) : [];
  const rest = poolFor(Math.max(level, 1)).filter((x) => x.id !== p.id && !same.includes(x));
  const wrong = shuffle(same).slice(0, 2).concat(shuffle(rest)).slice(0, n - 1);
  return shuffle([p, ...wrong]).map((x) => ({ key: x.id, html: `${withFlag ? flag(x.c) : ""}<span>${esc(x.name)}</span>` }));
}
// El apodo solo se menciona si aporta algo (no "Le dicen Lamine" a Lamine Yamal)
const nickLine = (p) => (p.name.toLowerCase().includes(p.nick.toLowerCase()) ? "" : ` Le dicen "${esc(p.nick)}".`);
const playerThumb = (p) => `<img class="ph" src="${face(p.id)}" alt="">`;
const MAKERS = {
  crack(level, used) {
    const p = choosePlayer(level, used);
    const dur = [6, 8, 10][level];
    const ox = 40 + Math.random() * 20, oy = 18 + Math.random() * 18;
    return {
      answer: p.id, prompt: "¿Quién es este crack?",
      media: `<div class="reveal" id="reveal" style="--dur:${dur}s;--b:${[18, 22, 16][level]}px;--z:${level === 2 ? 2.6 : 1.08};--ox:${ox}%;--oy:${oy}%">
        <div class="sticker"><div class="card"><img class="ph" src="${fig(p.id)}" alt="Jugador misterioso"></div></div></div>`,
      options: playerOptions(p, level, level < 2),
      onShow() { const r = $("#reveal"); requestAnimationFrame(() => requestAnimationFrame(() => { r.classList.add("go"); r.style.setProperty("--b", "0px"); r.style.setProperty("--z", "1"); })); },
      onAnswer() { $("#reveal").classList.add("clear"); },
      thumb: playerThumb(p),
      okText: `Es ${esc(p.name)}, de ${esc(cname(p.c))}.${nickLine(p)}`,
      noText: `Era ${esc(p.name)}, de ${esc(cname(p.c))}.${nickLine(p)}`,
      sayAnswer: `Era ${p.name}.`,
    };
  },
  banderas(level, used) {
    let pool = Object.keys(COUNTRIES).filter((c) => !used.has(c) && (level === 0 || onMap(c)));
    if (level === 0 && pool.some((c) => ROUTE.includes(c)) && Math.random() < 0.6) pool = pool.filter((c) => ROUTE.includes(c));
    const c = pick(pool); used.add(c);
    const info = `${esc(cname(c))}: su capital es ${esc(COUNTRIES[c].capital)}.`;
    const base = { answer: c, thumb: flag(c, "fl"), sayAnswer: `Era ${cname(c)}.`,
      okText: `${info} ${esc(COUNTRIES[c].fact)}`, noText: `Era ${info} ${esc(COUNTRIES[c].fact)}` };
    const distract = (n, sameRegion) => {
      const all = Object.keys(COUNTRIES).filter((x) => x !== c && (level === 0 || onMap(x)));
      const near = all.filter((x) => COUNTRIES[x].region === COUNTRIES[c].region);
      return shuffle(sameRegion && near.length >= n ? near : all).slice(0, n);
    };
    if (level === 0) {
      return { ...base, prompt: "¿De qué país es esta bandera?", media: `<img class="bigflag" src="${FLAGS[c]}" alt="Bandera misteriosa">`,
        options: shuffle([c, ...distract(2, false)]).map((x) => ({ key: x, html: `<span>${esc(cname(x))}</span>` })) };
    }
    const box = boxFor([COUNTRIES[c].region]);
    if (level === 1) {
      return { ...base, prompt: `¿Qué país está marcado en rojo en ${esc(region(COUNTRIES[c].region).name)}?`,
        media: mapSVG(box, ringFor(c, box)), flagOpts: true, grid: false,
        options: shuffle([c, ...distract(2, true)]).map((x) => ({ key: x, html: flag(x) })),
        onShow() { const el = $(`.map [data-m="${MAPCODE(c)}"]`); el && el.classList.add("hl"); } };
    }
    // Nivel 3: tocar el país en el mapa
    return { ...base, top: true, prompt: `Toca <u>${esc(cname(c))}</u> en el mapa`,
      extra: `<div style="display:flex;gap:14px;align-items:center"><img src="${FLAGS[c]}" alt="" style="width:84px;border-radius:8px;border:4px solid #fff;box-shadow:0 4px 12px rgba(20,32,71,.2)"><span class="muted">Pista: está en ${esc(region(COUNTRIES[c].region).name)}.</span></div>`,
      media: mapSVG(box, "", "fixed tap"), options: [],
      onShow() {
        const svg = $(".map svg");
        svg.addEventListener("click", (ev) => {
          if (M.locked) return;
          const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
          const p = pt.matrixTransform(svg.getScreenCTM().inverse());
          const hit = ev.target.closest && ev.target.closest("[data-m]");
          let cand = hit ? FROM_MAP[hit.dataset.m] || "otro" : null;
          // Tolerancia para países pequeños: el centro más cercano cuenta
          let best = null, bd = 1e9;
          Object.keys(COUNTRIES).filter(onMap).forEach((x) => { const w = WORLD.countries[MAPCODE(x)]; const d = Math.hypot(w.c[0] - p.x, w.c[1] - p.y); if (d < bd) { bd = d; best = x; } });
          if (best === c && bd < box[2] * 0.05) cand = c;
          if (!cand) { toast("🌊 ¡Eso es el mar! Toca un país."); return; }
          answer(cand);
        });
      },
      onAnswer(ok, key) {
        const t = $(`.map [data-m="${MAPCODE(c)}"]`); t && t.classList.add("good");
        if (!ok && key && key !== "otro" && onMap(key)) { const w = $(`.map [data-m="${MAPCODE(key)}"]`); w && w.classList.add("bad"); }
        const svg = $(".map svg"); svg.insertAdjacentHTML("beforeend", ringFor(c, box).replace("ring", "ring good-ring"));
      } };
  },
  pistas(level, used) {
    const p = choosePlayer(level, used);
    let shown = 1;
    const clueHTML = () => p.clues.map((t, i) => i < shown
      ? `<div class="clue"><b>${i + 1}</b><span>${esc(t)}</span></div>` : "").join("") +
      (shown < p.clues.length ? `<button class="clue locked" data-act="clue">💡 Otra pista (${p.clues.length - shown} más)</button>` : "");
    return {
      answer: p.id, prompt: "¿Quién soy?",
      media: `<div class="clues" id="clues">${clueHTML()}</div>`,
      options: playerOptions(p, level, level < 2), grid: false,
      more() { if (shown < p.clues.length && !M.locked) { shown++; $("#clues").innerHTML = clueHTML(); Voice.say(p.clues[shown - 1]); } },
      onShow() { Voice.say(p.clues[0]); },
      bonus: () => (p.clues.length - shown) / (p.clues.length - 1),
      thumb: playerThumb(p),
      get okText() { return `¡Es ${esc(p.name)}! Lo adivinaste con ${shown === 1 ? "una sola pista" : shown + " pistas"}.`; },
      get noText() { return `Era ${esc(p.name)}, de ${esc(cname(p.c))}.`; },
      sayAnswer: `Era ${p.name}.`,
    };
  },
};

// ───────────────────────── Aventura ─────────────────────────
const doneIn = (c) => playersOf(c).filter((p) => S.stories[p.id]).length;
const stopPassed = (i) => doneIn(ROUTE[i]) >= Math.ceil(playersOf(ROUTE[i]).length / 2);
const stopUnlocked = (i) => i === 0 || stopPassed(i - 1);
const stopComplete = (c) => doneIn(c) === playersOf(c).length;
// La parada actual es la más lejana que ya está abierta
function currentStop() {
  let cur = 0;
  ROUTE.forEach((c, i) => { if (stopUnlocked(i)) cur = i; });
  return cur;
}
const ZOOMS = [
  ["Mundo", null], ["América", ["sur", "norte"]], ["Europa", ["europa"]], ["África", ["africa"]], ["Asia y Oceanía", ["asia"]],
];
function zoomBox(z) { return z === 0 ? WORLD_BOX : boxFor(ZOOMS[z][1]); }
function zoomForStop(c) { const r = COUNTRIES[c].region; return r === "sur" || r === "norte" ? 1 : r === "europa" ? 2 : r === "africa" ? 3 : 4; }

function layoutPins() {
  const wrap = $("#advmap"); if (!wrap) return;
  const svg = $("svg", wrap), [vx, vy, vw, vh] = svg.getAttribute("viewBox").split(" ").map(Number);
  const W = svg.clientWidth, H = svg.clientHeight, s = Math.min(W / vw, H / vh);
  const ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
  const pins = $$(".pin", wrap).map((el) => {
    const w = WORLD.countries[MAPCODE(el.dataset.c)].c;
    return { el, x: ox + (w[0] - vx) * s, y: oy + (w[1] - vy) * s };
  });
  // Separar pines que se tocan (países vecinos pequeños)
  const min = 44;
  for (let it = 0; it < 14; it++) {
    for (let a = 0; a < pins.length; a++) for (let b = a + 1; b < pins.length; b++) {
      const A = pins[a], B = pins[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < min) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push; }
    }
  }
  pins.forEach(({ el, x, y }) => {
    const off = x < -30 || y < -30 || x > W + 30 || y > H + 30;
    el.style.left = x + "px"; el.style.top = y + "px"; el.style.visibility = off ? "hidden" : "visible";
  });
}

// ───────────────────────── Historias ─────────────────────────
function finishStory(p) {
  const first = !S.stories[p.id];
  S.stories[p.id] = today();
  const got = V.firstTry.filter(Boolean).length;
  const stars = first ? 3 + got : 1;
  addStars(stars);
  let newSticker = false;
  if (first) { newSticker = !owned(p.id); giveSticker(p.id); }
  award("historia1");
  if (stopComplete("co")) award("colombia");
  if (stopUnlocked(ROUTE.indexOf("pt"))) award("continentes");
  let flagSticker = null;
  if (first && stopComplete(p.c) && !owned("f-" + p.c)) { giveSticker("f-" + p.c); flagSticker = p.c; }
  save();
  V.phase = "done"; V.reward = { stars, newSticker, flagSticker, first };
  Sfx.play("sparkle"); Confetti.burst(180);
  VIEWS.story();
}

// ───────────────────────── Sobres ─────────────────────────
function openPack(free) {
  if (!free) { if (S.stars < PACK_COST) return; S.stars -= PACK_COST; }
  const cards = [];
  for (let i = 0; i < 3; i++) {
    const missing = ALBUM.filter((s) => !owned(s) && !cards.includes(s));
    cards.push(missing.length && Math.random() < 0.65 ? pick(missing) : pick(ALBUM));
  }
  const isNew = cards.map((s, i) => !owned(s) && cards.indexOf(s) === i);
  cards.forEach(giveSticker);
  S.stats.packs++; award("sobre1"); save();
  const ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = `<div class="box"><h2>¡Sobre nuevo!</h2><p>Toca el sobre para abrirlo</p>
    <button class="pack" data-act="tear"><b>MUNDIALITO</b><span>⚽</span><b style="font-size:1rem;color:#fff">3 estampas</b></button></div>`;
  document.body.appendChild(ov);
  ov._cards = cards; ov._new = isNew;
}

// ───────────────────────── Vistas ─────────────────────────
const VIEWS = {
  hello() {
    const colors = ["#ffc531", "#2b5fe0", "#e8323c", "#ffffff", "#16a05a", "#222b45", "#ff7a1a", "#6cc4ff"];
    const nums = [1, 7, 9, 10, 11, 14, 19, 23];
    V.color = V.color || S.shirt.color; V.num = V.num || S.shirt.num;
    screen.innerHTML = `<div class="wrap" style="max-width:720px">
      <img class="logo" src="${ui("logo")}" alt="Mundialito">
      <h1>${S.name ? "Tu ficha de jugador" : "¡Bienvenido, crack!"}</h1>
      <p>Vas a recorrer el mundo, conocer las historias de los grandes jugadores y llenar tu álbum de estampas.</p>
      <div class="panel-plain">
        <label class="field"><span class="label">¿Cómo te llamas?</span>
          <input type="text" id="nameInput" maxlength="16" autocomplete="off" placeholder="Escribe tu nombre" value="${esc(S.name)}"></label>
        <div class="field"><span class="label">Color de tu camiseta</span><div class="swatches">${colors.map((c) =>
          `<button class="sw ${c === V.color ? "on" : ""}" style="background:${c}" data-act="color:${c.slice(1)}" aria-label="Color ${c}"></button>`).join("")}</div></div>
        <div class="field"><span class="label">Tu número</span><div class="nums">${nums.map((n) =>
          `<button class="${n === V.num ? "on" : ""}" data-act="num:${n}">${n}</button>`).join("")}</div></div>
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">${shirt(V.color, V.num, 96)}
          <button class="btn red" data-act="saveProfile" style="flex:1">¡A jugar! ⚽</button></div>
      </div></div>`;
  },

  home() {
    const total = ALBUM.length, have = ownedCount();
    const stop = ROUTE[currentStop()];
    const storiesDone = Object.keys(S.stories).length;
    const tile = (act, icon, t, d, color, extra = "", cls = "") =>
      `<button class="tile ${cls}" data-act="${act}"><div class="in" style="--c:${color}"><span class="ico">${icon}</span><div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0"><span class="t">${t}</span><span class="d">${d}</span>${extra}</div></div></button>`;
    const art = (src, cls = "") => `<img class="art ${cls}" src="${src}" alt="">`, star = pl3D(), squad = ["pibe", "cr7", "messi", "maradona", "mbappe"].filter((k) => k !== star).slice(0, 4); squad.splice(2, 0, star);
    screen.innerHTML = `<div class="wrap wide home">
      <div class="bar"><div class="hello grow">${shirt(S.shirt.color, S.shirt.num, 54)}<h2>¡Hola, ${esc(S.name)}!</h2></div>
        <span class="chip gold" id="starchip">⭐ ${S.stars}</span><span class="chip" title="Días seguidos jugando">🔥 ${S.days.streak}</span>
        <button class="icon-btn" data-act="go:settings" aria-label="Ajustes">⚙</button></div>
      <section class="hero-main" style="--bg:url('${ui("estadio")}')"><img class="logo" src="${ui("logo")}" alt="Mundialito"><div class="squad">${squad.map((k) => figure(k)).join("")}</div>
        <div class="hero-btns"><button class="btn green play" data-act="go:penales"><span class="tri"></span>¡Jugar!</button><button class="btn blue" data-act="go:seleccion">Selección de jugador</button></div></section>
      <div class="tiles">
        ${tile("go:adventure", art(ui("torneo")), "Modo Aventura", `Viaja por el mundo y descubre la historia de cada jugador. Próxima parada: ${flag(stop, "fl")} <b>${esc(cname(stop))}</b>`, "#0f6b3f",
          `<div class="progress" aria-label="Historias completadas"><i style="width:${(storiesDone / PLAYERS.length) * 100}%"></i></div><span class="d">${storiesDone} de ${PLAYERS.length} historias</span>`, "wide")}
        ${tile("go:museo", art(fig("pele"), "fig"), "Museo", "Conoce de cerca a las 100 leyendas.", "#4b2a86")}
        ${tile("levels:crack", art(ui("carta")), MODES.crack.title, MODES.crack.desc, "#14508f")}
        ${tile("levels:banderas", art(ui("medalla")), MODES.banderas.title, MODES.banderas.desc, "#0f6b3f")}
        ${tile("levels:pistas", art(ui("cronometro")), MODES.pistas.title, MODES.pistas.desc, "#8a3b12")}
        ${tile("go:album", art(ui("nuevo")), "Mi álbum", `${have} de ${total} estampas · ${S.stars >= PACK_COST ? "¡Puedes abrir un sobre!" : `Sobre: ${PACK_COST} ⭐`}`, "#7a5a14", "", "wide")}
        ${tile("go:vitrina", art(ui("ico_copa")), "Vitrina", `${Object.keys(S.trophies).length} de ${TROPHIES.length} trofeos y tus récords`, "#1d3454")}
      </div></div>`;
    $$(".tile .d img.fl").forEach((i) => { i.style.cssText = "width:28px;vertical-align:-4px;border-radius:3px;margin:0 2px"; });
  },

  levels() {
    const m = MODES[V.mode];
    screen.innerHTML = `<div class="wrap">${topbar(m.icon + " " + m.title)}
      <p>${m.desc} Cada partido tiene ${SHOTS} tiros. Si respondes rápido, ¡es <b>golazo</b> y ganas una estrella extra!</p>
      <div class="levels">${m.levels.map(([n, d], i) => {
        const open = levelOpen(V.mode, i), r = S.records[recKey(V.mode, i)];
        return `<button class="level ${open ? "" : "locked"}" data-act="start:${V.mode}:${i}">
          <span class="stars">${"⭐".repeat(i + 1)}</span><h3>${open ? "" : "🔒 "}${n}</h3><span>${d}</span>
          <span class="rec">${open ? (r ? `Récord: ${r.goles}/${SHOTS} goles · ${r.points} puntos` : "¡Aún sin récord!") : `Haz 5 goles en ${esc(m.levels[i - 1][0])} para abrirlo`}</span></button>`;
      }).join("")}</div></div>`;
  },

  play() { /* se dibuja con renderQ() */ },

  final() {
    const md = MODES[M.mode], r = S.records[recKey(M.mode, M.level)];
    const msg = M.goles === SHOTS ? "¡Partido perfecto!" : M.goles >= 6 ? "¡Jugaste como un crack!" : M.goles >= 4 ? "¡Buen partido!" : "¡Sigue entrenando, campeón!";
    Voice.say(`${msg} Hiciste ${M.goles} goles.`);
    screen.innerHTML = `<div class="wrap"><div class="final">
      <div class="label">${md.icon} ${esc(md.title)} · ${esc(md.levels[M.level][0])}</div>
      <h1>${msg}</h1>
      <div class="score">${M.goles}<small> / ${SHOTS}</small></div>
      ${V.newRec ? `<div class="newrec">¡NUEVO RÉCORD! ${M.points} puntos</div>` : ""}
      <div class="statrow"><span class="chip">⚽ ${M.goles} goles</span><span class="chip">⚡ ${M.golazos} golazos</span><span class="chip gold">⭐ +${M.stars}</span><span class="chip">🏅 ${M.points} pts</span></div>
      ${V.unlocked ? `<p><b>🔓 ¡Desbloqueaste el nivel ${esc(md.levels[M.level + 1][0])}!</b></p>` : ""}
      <p class="muted">Tu récord en este nivel: ${r.goles}/${SHOTS} goles · ${r.points} puntos</p>
      <div class="actions">
        <button class="btn red" data-act="start:${M.mode}:${M.level}">Jugar otra vez</button>
        ${M.level < 2 && levelOpen(M.mode, M.level + 1) ? `<button class="btn blue" data-act="start:${M.mode}:${M.level + 1}">Siguiente nivel ▶</button>` : ""}
        <button class="btn white" data-act="go:home">Inicio</button></div></div></div>`;
  },

  adventure() {
    const cur = currentStop();
    const z = V.zoom ?? zoomForStop(ROUTE[cur]);
    const pts = ROUTE.map((c) => WORLD.countries[MAPCODE(c)].c.join(",")).join(" ");
    screen.innerHTML = `<div class="wrap">${topbar("🗺️ Modo Aventura")}
      <p>Toca una bandera para visitar ese país. Completa la mitad de sus historias para abrir la siguiente parada.</p>
      <div class="tabs" role="tablist">${ZOOMS.map(([n], i) => `<button class="tab ${i === z ? "on" : ""}" data-act="zoom:${i}" role="tab" aria-selected="${i === z}">${n}</button>`).join("")}</div>
      ${mapSVG(WORLD_BOX, `<polyline class="route" points="${pts}"/>`, "adv").replace('class="map adv"', 'class="map adv" id="advmap"').replace("</svg></div>", "</svg>")}
        <div class="pins">${ROUTE.map((c, i) => {
          const open = stopUnlocked(i);
          return `<button class="pin ${open ? "" : "locked"} ${stopComplete(c) ? "done" : ""} ${i === cur ? "current" : ""}" data-c="${c}" data-act="stop:${c}:${i}" aria-label="${esc(cname(c))}${open ? "" : " (bloqueado)"}">${flag(c, "")}</button>`;
        }).join("")}</div></div>
      <div class="fact"><span style="font-size:2rem">${flag(ROUTE[cur], "")}</span><div class="grow"><div class="label">Próxima parada</div><b>${esc(cname(ROUTE[cur]))}</b> · ${doneIn(ROUTE[cur])} de ${playersOf(ROUTE[cur]).length} historias</div>
        <button class="btn small red" data-act="stop:${ROUTE[cur]}:${cur}">Ir ▶</button></div></div>`;
    $(".fact img").style.cssText = "width:56px;border-radius:6px;display:block";
    const svg = $("#advmap svg");
    layoutPins();
    animateBox(svg, zoomBox(z), 900, layoutPins);
    V.zoom = z;
  },

  stop() {
    const c = V.c, ps = playersOf(c), co = COUNTRIES[c];
    screen.innerHTML = `<div class="wrap">${topbar("Parada " + (ROUTE.indexOf(c) + 1) + " de " + ROUTE.length, "adventure")}
      <div class="country-head"><img class="f" src="${FLAGS[c]}" alt="Bandera de ${esc(co.name)}">
        <div><div class="label">${esc(region(co.region).name)}</div><h1>${esc(co.name)}</h1><p>Capital: <b>${esc(co.capital)}</b></p></div></div>
      <div class="fact"><span style="font-size:2rem">💡</span><div class="grow"><div class="label">Dato curioso</div>${esc(co.fact)}</div>
        <button class="icon-btn" data-act="sayfact" aria-label="Escuchar">🔊</button></div>
      <h3>Elige una historia</h3>
      <div class="people">${ps.map((p) => `<button class="person" data-act="story:${p.id}">${playerCard(p, { foil: !!S.stories[p.id], num: false })}
        <div class="tag ${S.stories[p.id] ? "done" : ""}">${S.stories[p.id] ? "✓ Historia leída" : "📖 Leer historia"}</div></button>`).join("")}</div></div>`;
  },

  story() {
    const p = P[V.pid];
    const side = `<div class="side">${playerCard(p, { foil: V.phase === "done", num: false })}<span class="chip">${flag(p.c, "")} ${esc(cname(p.c))}</span></div>`;
    let body = "";
    if (V.phase === "read") {
      const [emo, txt] = p.story[V.page];
      body = `<div class="panel" aria-live="polite"><span class="ribbon">Capítulo ${V.page + 1}</span><div class="emo">${emo}</div><p class="txt">${esc(txt)}</p>
        <div class="row"><div class="dots grow">${p.story.map((_, i) => `<i class="${i === V.page ? "on" : ""}"></i>`).join("")}</div>
          <button class="icon-btn" data-act="sayPage" aria-label="Escuchar">🔊</button>
          ${V.page > 0 ? `<button class="icon-btn" data-act="page:-1" aria-label="Anterior">◀</button>` : ""}
          <button class="btn red" data-act="page:1">${V.page === p.story.length - 1 ? "¡A las preguntas!" : "Siguiente ▶"}</button></div></div>`;
      Voice.say(txt);
    } else if (V.phase === "quiz") {
      const [qq] = p.q[V.qi];
      body = `<div class="panel"><span class="ribbon">Pregunta ${V.qi + 1} de ${p.q.length}</span><p class="txt" style="font-family:var(--display);font-weight:400;font-size:clamp(1.4rem,4vw,1.9rem);line-height:1.15">${esc(qq)}</p>
        <div class="opts" id="opts">${V.opts.map((o, i) => `<button class="opt" data-act="sq:${i}">${esc(o)}</button>`).join("")}</div></div>`;
      Voice.say(qq);
    } else {
      const r = V.reward;
      const i = ROUTE.indexOf(p.c), nextP = playersOf(p.c).find((x) => !S.stories[x.id]);
      body = `<div class="panel" style="align-items:flex-start"><span class="ribbon">¡Historia completada!</span>
        <h2>${r.first ? `¡Ganaste la estampa de ${esc(p.name)}!` : "¡La repasaste otra vez!"}</h2>
        <div class="statrow" style="justify-content:flex-start"><span class="chip gold">⭐ +${r.stars}</span>${r.first ? `<span class="chip">📒 Estampa ${r.newSticker ? "nueva" : "repetida"}</span>` : ""}</div>
        ${r.flagSticker ? `<p>🎉 ¡Completaste ${esc(cname(r.flagSticker))}! También ganaste su escudo para el álbum.</p>` : ""}
        ${stopPassed(i) && i + 1 < ROUTE.length && r.first ? `<p>🔓 La parada <b>${esc(cname(ROUTE[i + 1]))}</b> está abierta.</p>` : ""}
        <div class="row">${nextP ? `<button class="btn red" data-act="story:${nextP.id}">Siguiente historia ▶</button>` : ""}
          <button class="btn blue" data-act="go:adventure">Ver el mapa</button><button class="btn white" data-act="go:album">Ver álbum</button></div></div>`;
      Voice.say(r.first ? `¡Ganaste la estampa de ${p.name}!` : "¡Muy bien!");
    }
    screen.innerHTML = `<div class="wrap">${topbar(esc(p.name), "stop:" + p.c)}<div class="story">${side}${body}</div></div>`;
  },

  album() {
    const tab = V.tab ?? "me";
    const have = ownedCount();
    const tabs = [["me", "Mi ficha"], ...REGIONS.map((r) => [r.id, r.name])];
    let page;
    if (tab === "me") {
      page = `<div class="album-page"><div class="me">
        <div class="sticker foil" style="transform:rotate(-2deg)"><div class="me-card" style="background:${S.shirt.color};color:${textOn(S.shirt.color)}">
          ${shirt(S.shirt.color === "#ffffff" ? "#ffc531" : "#ffffff", S.shirt.num, 110)}<span class="nm">${esc(S.name)}</span><span class="label" style="color:inherit">Estampa nº 0 · Crack</span></div></div>
        <div style="display:flex;flex-direction:column;gap:14px;min-width:0"><h2>Ficha de ${esc(S.name)}</h2>
          <div class="stats">
            <div class="stat"><b>${have}/${ALBUM.length}</b><span>Estampas pegadas</span></div>
            <div class="stat"><b>${dupes()}</b><span>Repetidas</span></div>
            <div class="stat"><b>${S.stars}</b><span>Estrellas</span></div>
            <div class="stat"><b>${Object.keys(S.stories).length}</b><span>Historias leídas</span></div>
            <div class="stat"><b>${S.stats.goles}</b><span>Goles en total</span></div>
            <div class="stat"><b>${S.days.best}</b><span>Mejor racha de días</span></div>
          </div>
          <button class="btn small white" data-act="go:hello" style="align-self:flex-start">✏️ Cambiar nombre o camiseta</button></div></div></div>`;
    } else {
      page = `<div class="album-page">${ROUTE.filter((c) => COUNTRIES[c].region === tab).map((c) => `<section class="nation">
        <h3>${flag(c, "")}${esc(cname(c))} <span class="muted" style="font:700 .9rem var(--body)">${[("f-" + c), ...playersOf(c).map((p) => p.id)].filter(owned).length}/${playersOf(c).length + 1}</span></h3>
        <div class="grid-st">${["f-" + c, ...playersOf(c).map((p) => p.id)].map((sid) => owned(sid)
          ? `<button data-act="sticker:${sid}" aria-label="${esc(stickerName(sid))}">${stickerHTML(sid)}${S.stickers[sid] > 1 ? `<span class="badge rep">x${S.stickers[sid]}</span>` : ""}</button>`
          : `<div class="slot"><b>${stickerNum(sid)}</b><span>${esc(stickerName(sid))}</span></div>`).join("")}</div></section>`).join("")}</div>`;
    }
    const canTrade = dupes() >= 3;
    screen.innerHTML = `<div class="wrap">${topbar("📒 Mi álbum")}
      <div class="album-head"><span class="count-big grow">${have} de ${ALBUM.length} estampas</span>
        <button class="btn small red" data-act="pack" ${S.stars >= PACK_COST ? "" : "disabled"}>🎴 Abrir sobre · ${PACK_COST} ⭐</button>
        ${canTrade ? `<button class="btn small blue" data-act="trade">🔁 Cambiar 3 repetidas por un sobre</button>` : ""}</div>
      ${S.stars < PACK_COST ? `<p class="muted">Juega partidos y lee historias para ganar estrellas. Te faltan ${PACK_COST - S.stars} ⭐ para un sobre.</p>` : ""}
      <div class="tabs" role="tablist">${tabs.map(([id, n]) => `<button class="tab ${id === tab ? "on" : ""}" data-act="atab:${id}" role="tab" aria-selected="${id === tab}">${esc(n)}</button>`).join("")}</div>
      ${page}</div>`;
  },

  vitrina() {
    const rows = LEVELS3D.map(([n], i) => `<tr><td>🥅 Penales</td><td>${n}</td><td class="n">–</td><td class="n">${i ? "" : S.p3d.best || "–"}</td><td class="n">${S.p3d.wins[i] || 0} ganadas</td></tr>`).join("") + Object.entries(MODES).flatMap(([k, m]) => m.levels.map(([n], i) => {
      const r = S.records[recKey(k, i)];
      return `<tr><td>${m.icon} ${esc(m.title)}</td><td>${esc(n)}</td><td class="n">${r ? r.goles + "/" + SHOTS : "–"}</td><td class="n">${r ? r.points : "–"}</td><td class="n">${r ? r.plays : 0}</td></tr>`;
    })).join("");
    screen.innerHTML = `<div class="wrap">${topbar("Vitrina")}
      <h3>Trofeos (${Object.keys(S.trophies).length} de ${TROPHIES.length})</h3>
      <div class="trophies">${TROPHIES.map((t) => `<div class="trophy ${S.trophies[t.id] ? "" : "off"}"><span class="i">${t.icon}</span><b>${esc(t.name)}</b><span>${esc(t.desc)}</span></div>`).join("")}</div>
      <h3>Récords</h3>
      <div class="table-wrap"><table><thead><tr><th>Modo</th><th>Nivel</th><th>Mejores goles</th><th>Mejor puntaje</th><th>Partidos</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted">Racha actual: 🔥 ${S.days.streak} días · Mejor racha: ${S.days.best} días</p></div>`;
  },

  settings() {
    const sw = (k, label, hint) => `<div class="toggle"><div><b>${label}</b><div class="muted" style="font-size:.9rem">${hint}</div></div>
      <button class="switch ${S.settings[k] ? "on" : ""}" data-act="toggle:${k}" role="switch" aria-checked="${S.settings[k]}" aria-label="${label}"></button></div>`;
    screen.innerHTML = `<div class="wrap" style="max-width:820px">${topbar("⚙ Ajustes")}
      <div class="panel-plain">${sw("sound", "Sonidos", "Silbato, goles y efectos.")}${sw("voice", "Narrador", "Lee en voz alta las historias, las pistas y celebra los goles.")}
        <button class="btn small white" data-act="go:hello" style="align-self:flex-start">✏️ Cambiar nombre o camiseta</button></div>
      <div class="panel-plain"><b>Para el adulto</b>
        <p class="muted" style="font-size:.95rem">El progreso se guarda en este dispositivo. Los datos de los jugadores son de su historia conocida hasta 2025; los clubes actuales pueden cambiar.</p>
        <div id="resetZone"><button class="btn small red" data-act="reset1">Borrar todo el progreso</button></div></div>
      <div class="panel-plain"><b>Créditos</b><div class="credits">
        <div>Banderas: flagcdn.com (dominio público). Mapa: Natural Earth vía world-atlas.</div></div></div></div>`;
  },
};

// ───────────────────────── Acciones ─────────────────────────
const ACTIONS = {
  go: (to, arg) => (to === "levels" ? go("levels", { mode: arg }) : to === "stop" ? go("stop", { c: arg }) : to === "seleccion" ? go(to, { from: arg }) : go(to)),
  levels: (mode) => go("levels", { mode }),
  start: (mode, lvl) => startMatch(mode, lvl),
  answer: (key) => answer(key),
  nextq: () => { $$(".sheet").forEach((e) => e.remove()); M.i++; nextQ(); },
  clue: () => M && M.q.more && M.q.more(),
  color: (hex) => { V.color = "#" + hex; S.name = ($("#nameInput").value || "").trim() || S.name; VIEWS.hello(); },
  num: (n) => { V.num = +n; S.name = ($("#nameInput").value || "").trim() || S.name; VIEWS.hello(); },
  saveProfile: () => {
    const name = ($("#nameInput").value || "").trim();
    if (!name) { $("#nameInput").focus(); toast("✏️ Escribe tu nombre para empezar"); return; }
    S.name = name; S.shirt = { color: V.color, num: V.num }; save(); touchDay();
    Sfx.play("whistle"); Voice.say(`¡Hola, ${name}! ¡A jugar!`); go("home");
  },
  zoom: (z) => {
    V.zoom = +z;
    $$(".tab").forEach((t, i) => { t.classList.toggle("on", i === +z); t.setAttribute("aria-selected", i === +z); });
    animateBox($("#advmap svg"), zoomBox(+z), 700, layoutPins);
  },
  stop: (c, i) => {
    if (!stopUnlocked(+i)) { toast(`🔒 Primero completa la mitad de las historias de ${esc(cname(ROUTE[+i - 1]))}`); return; }
    go("stop", { c });
  },
  sayfact: () => Voice.say(`${cname(V.c)}. Su capital es ${COUNTRIES[V.c].capital}. ${COUNTRIES[V.c].fact}`, true),
  story: (pid) => go("story", { pid, page: 0, phase: "read", qi: 0, firstTry: [], tried: false }),
  sayPage: () => Voice.say(P[V.pid].story[V.page][1], true),
  page: (d) => {
    const p = P[V.pid]; V.page += +d;
    if (V.page >= p.story.length) { V.phase = "quiz"; V.qi = 0; V.opts = shuffle(p.q[0].slice(1)); V.tried = false; }
    VIEWS.story();
  },
  sq: (i, _, el) => {
    const p = P[V.pid], q = p.q[V.qi], choice = V.opts[+i];
    if (choice === q[1]) {
      el.classList.add("right"); $("#opts").classList.add("locked");
      V.firstTry[V.qi] = !V.tried; Sfx.play("ok"); Confetti.burst(50); Voice.say("¡Correcto!");
      setTimeout(() => {
        V.qi++; V.tried = false;
        if (V.qi >= p.q.length) finishStory(p);
        else { V.opts = shuffle(p.q[V.qi].slice(1)); VIEWS.story(); }
      }, 1100);
    } else {
      V.tried = true; el.classList.add("wrong"); el.disabled = true; Sfx.play("miss"); Voice.say("¡Intenta otra vez!");
    }
  },
  atab: (t) => { V.tab = t; VIEWS.album(); },
  sticker: (sid) => {
    const ov = document.createElement("div"); ov.className = "overlay";
    const p = P[sid];
    const info = p ? `<h2>${esc(p.name)}</h2><p>"${esc(p.nick)}" · ${POS[p.pos]} · Nació en ${esc(p.born)}</p><p style="max-width:52ch">${esc(p.story[0][1])}</p>`
      : `<h2>${esc(cname(sid.slice(2)))}</h2><p>Capital: ${esc(COUNTRIES[sid.slice(2)].capital)}</p><p style="max-width:52ch">${esc(COUNTRIES[sid.slice(2)].fact)}</p>`;
    ov.innerHTML = `<div class="box"><div style="width:min(280px,70vw)">${stickerHTML(sid, { foil: true })}</div>${info}
      <div class="actions">${p ? `<button class="btn red" data-act="readFrom:${sid}">📖 Leer su historia</button>` : ""}<button class="btn white" data-act="closeOv">Cerrar</button></div></div>`;
    document.body.appendChild(ov);
  },
  readFrom: (pid) => {
    const i = ROUTE.indexOf(P[pid].c);
    if (!stopUnlocked(i)) { toast(`🔒 Llega a ${esc(cname(P[pid].c))} en el Modo Aventura para leer esta historia`); return; }
    ACTIONS.story(pid);
  },
  closeOv: () => { $$(".overlay").forEach((e) => e.remove()); if (V.name === "album") VIEWS.album(); },
  pack: () => { if (S.stars >= PACK_COST) { openPack(false); const c = $("#starchip"); if (c) c.textContent = "⭐ " + S.stars; } },
  trade: () => {
    let need = 3;
    ALBUM.forEach((s) => { while (need > 0 && (S.stickers[s] || 0) > 1) { S.stickers[s]--; need--; } });
    save(); openPack(true);
  },
  tear: (_, __, el) => {
    const ov = el.closest(".overlay"); el.classList.add("open"); Sfx.play("sparkle");
    setTimeout(() => {
      $(".box", ov).innerHTML = `<h2>Toca cada estampa para darle la vuelta</h2>
        <div class="reveal-row">${ov._cards.map((sid, i) => `<button class="flip" data-act="flip:${i}"><div class="inner"><div class="face">${stickerHTML(sid, { foil: ov._new[i] })}${ov._new[i] ? `<span class="badge">¡NUEVA!</span>` : `<span class="badge rep">Repetida</span>`}</div><div class="back">⚽</div></div></button>`).join("")}</div>
        <button class="btn red" data-act="closeOv">¡Pegar en el álbum!</button>`;
    }, 450);
  },
  flip: (i, _, el) => {
    if (el.classList.contains("on")) return;
    el.classList.add("on"); const ov = el.closest(".overlay");
    if (ov._new[+i]) { Sfx.play("golazo"); const r = el.getBoundingClientRect(); Confetti.burst(70, r.left + r.width / 2, r.top + r.height / 2); Voice.say("¡Nueva! " + stickerName(ov._cards[+i])); }
    else Sfx.play("ok");
  },
  toggle: (k) => { S.settings[k] = !S.settings[k]; save(); if (!S.settings.voice) Voice.stop(); VIEWS.settings(); },
  reset1: () => {
    $("#resetZone").innerHTML = `<p><b>¿Seguro? Se borran el álbum, las estrellas, los récords y las historias.</b></p>
      <div class="actions" style="justify-content:flex-start"><button class="btn small red" data-act="reset2">Sí, borrar todo</button><button class="btn small white" data-act="go:settings">No, cancelar</button></div>`;
  },
  reset2: () => { S = fresh(); save(); go("hello"); },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
  const [act, a, b] = el.dataset.act.split(":");
  if (!["answer", "sq", "flip", "tear"].includes(act)) Sfx.play("tap");
  ACTIONS[act] && ACTIONS[act](a, b, el, e);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "nameInput") ACTIONS.saveProfile();
});
addEventListener("resize", () => { if (V.name === "adventure") layoutPins(); });

Object.assign(VIEWS, VIEWS3D); Object.assign(ACTIONS, ACTIONS3D);

// ───────────────────────── Arranque ─────────────────────────
if (S.name) { touchDay(); go("home"); } else go("hello");
