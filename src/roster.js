// Las 100 figuras (ROSTER sale de data/players.json). Países que solo existen en el plantel, no en la ruta de aventura.
const IMG = (k) => (typeof IMGS !== "undefined" && IMGS[k]) || "img/" + k + (k.endsWith(".glb") ? "" : ".webp");
const svgFlag = (s) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40">${s}</svg>`);
const bands = (...c) => svgFlag(c.map((x, i) => `<rect width="60" height="${40 / c.length + .2}" y="${i * 40 / c.length}" fill="${x}"/>`).join(""));
const star = (x, y, r, f) => `<path fill="${f}" d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .4 : r; return (x + q * Math.cos(a)).toFixed(2) + " " + (y + q * Math.sin(a)).toFixed(2); }).join("L")}Z"/>`;
const XC = {
  hu: { name: "Hungría", region: "europa", flag: bands("#cd2a3e", "#ffffff", "#436f4d") },
  bg: { name: "Bulgaria", region: "europa", flag: bands("#ffffff", "#00966e", "#d62612") },
  su: { name: "Unión Soviética", region: "europa", flag: svgFlag(`<rect width="60" height="40" fill="#cc0000"/>` + star(12, 10, 6, "#ffd700") + star(12, 10, 3, "#cc0000")) },
  lr: { name: "Liberia", region: "africa", flag: svgFlag(Array.from({ length: 11 }, (_, i) => `<rect width="60" height="3.7" y="${i * 40 / 11}" fill="${i % 2 ? "#fff" : "#bf0a30"}"/>`).join("") + `<rect width="18.2" height="18.2" fill="#002868"/>` + star(9.1, 9.4, 6.5, "#fff")) },
};
const X = Object.fromEntries(ROSTER.map((p) => [p.id, p]));
const xc = (c) => XC[c] || COUNTRIES[c];
const xflag = (c) => (XC[c] ? XC[c].flag : FLAGS[c]);
const fig = (id) => IMG("p/" + X[id].file), face = (id) => IMG("h/" + X[id].file), ui = (n) => IMG("ui/" + n);
