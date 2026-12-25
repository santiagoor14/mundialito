// Genera assets/built/estadio.png (fondo del inicio) con el mismo estadio del juego. Uso: node tools/render_backdrop.js  (después, otra vez tools/build.sh)
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), at = (f) => path.join(__dirname, "..", f);
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.setContent("<div></div>"); await p.addScriptTag({ path: at("assets/built/game3d.js") });
  fs.writeFileSync(at("assets/built/estadio.png"), Buffer.from((await p.evaluate(() => M3D.backdrop(1500, 800))).split(",")[1], "base64")); await b.close();
})();
