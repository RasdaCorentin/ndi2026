// Regroupe les images de assets/ dans assets.js (data URI), pour que le jeu marche
// aussi en ouvrant index.html en double-clic : WebGL refuse les images chargées en file://.
// Usage : node tools/build-assets.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const dir = path.join(root, "assets");
const out = {};
for (const sub of fs.readdirSync(dir)) {
  const p = path.join(dir, sub);
  if (!fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p).sort()) {
    if (!f.endsWith(".png")) continue;
    out[`${sub}/${f.replace(/\.png$/, "")}`] = "data:image/png;base64," + fs.readFileSync(path.join(p, f)).toString("base64");
  }
}
const js = "// Fichier généré par tools/build-assets.mjs : ne pas modifier à la main.\n" +
  "window.ASSET_DATA = " + JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + ";\n";
fs.writeFileSync(path.join(root, "assets.js"), js);
console.log(`assets.js : ${Object.keys(out).length} images, ${(js.length / 1024).toFixed(0)} Ko`);
