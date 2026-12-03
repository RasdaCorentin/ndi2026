// Redimensionne les photos (Chrome headless via CDP) et écrit photos.js : photo nette + résumé + crédits, indexés par titre.
// Usage : node build_photos.mjs <chrome.exe> <meta.json> <sortie photos.js>
import { spawn } from "node:child_process";
import fs from "node:fs";
const [, , chrome, metaFile, outFile] = process.argv;
const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
const port = 9341, prof = fs.mkdtempSync(process.env.TEMP + "/cdpph");
const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (targets.find(t => t.type === "page")) break; } catch { } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const mime = b => b[0] === 0x89 ? "image/png" : b[0] === 0x47 ? "image/gif" : b[0] === 0x52 ? "image/webp" : "image/jpeg";
const out = {};
for (const m of meta) {
  if (!m.local || !fs.existsSync(m.local)) { console.log("sans image :", m.title); continue; }
  const b = fs.readFileSync(m.local), src = `data:${mime(b)};base64,${b.toString("base64")}`;
  fs.writeFileSync(prof + "/cur.txt", "");
  await send("Runtime.evaluate", { expression: `window.__src=${JSON.stringify(src)};0` });
  const r = await ev(`new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,512/im.width,400/im.height),w=Math.round(im.width*k),h=Math.round(im.height*k);
    const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.fillStyle="#efe6d2";g.fillRect(0,0,w,h);g.imageSmoothingQuality="high";g.drawImage(im,0,0,w,h);
    res({w,h,src:c.toDataURL("image/jpeg",0.8)})};im.onerror=()=>res(null);im.src=window.__src})`);
  if (!r) { console.log("échec :", m.title); continue; }
  out[m.title] = {
    img: r.src, w: r.w, h: r.h, art: m.art || "", extract: m.extract || "", url: m.url || "",
    author: m.author || "", license: m.license || "", filePage: m.filePage || "",
  };
}
fs.writeFileSync(outFile, "// Photos (Wikimedia Commons) et résumés (Wikipédia), générés par tools/build_photos.mjs\nwindow.PHOTOS = " + JSON.stringify(out) + ";\n");
console.log("photos :", Object.keys(out).length, "taille :", (fs.statSync(outFile).size / 1e6).toFixed(1), "Mo");
ws.close(); proc.kill(); process.exit(0);
