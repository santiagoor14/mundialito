// Genera assets/built/r3d/*.webp (retratos 3D del menú). Uso: node tools/render_heads.js <bundle de src3d/src/dev.js>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), out = path.join(__dirname, "../assets/built/r3d"); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.setContent('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&display=swap"><div id="s"></div>'); await p.addScriptTag({ path: process.argv[2] });
  const save = (n, u) => fs.writeFileSync(path.join(out, n + ".webp"), Buffer.from(u.split(",")[1], "base64"));
  for (const id of ["messi", "cr7", "mbappe", "pibe", "higuita", "pele"]) save("h-" + id, await p.evaluate((id) => portrait([id], 260, 260, { cam: [0, 3.05, 6.6], look: [0, 2.98, 0], clips: { [id]: "idle" }, fov: id === "pibe" || id === "higuita" ? 23 : 18, ry: [.18] }), id));
  save("hero", await p.evaluate(() => portrait(["mbappe", "pibe", "messi", "cr7"], 1100, 720, { cam: [0, 2.7, 13.2], look: [0, 2.2, 0], fov: 21.5, gap: 1.75, dz: [-.6, -1.6, 1, -.4], ry: [.2, .1, 0, -.2], clips: { messi: "thumb", pibe: "arms", mbappe: "cheer" } })));
  await b.close();
})();
