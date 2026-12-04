// Pour les photos venues de Wikipédia en anglais : récupère le résumé de l'article français équivalent.
import fs from "node:fs";
const f = process.argv[2], meta = JSON.parse(fs.readFileSync(f, "utf8"));
const UA = { "User-Agent": "Musee2046-NuitDeLInfo/1.0 (projet etudiant, hackathon)" };
const j = async u => { try { const r = await fetch(u, { headers: UA }); return r.ok ? r.json() : null; } catch { return null; } };
for (const m of meta) {
  if (!m.url || !m.url.includes("en.wikipedia")) continue;
  const t = decodeURIComponent(m.url.split("/wiki/")[1]);
  const ll = await j(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=langlinks&lllang=fr&titles=${encodeURIComponent(t)}`);
  const pg = ll && Object.values(ll.query.pages)[0], fr = pg && pg.langlinks && pg.langlinks[0] && pg.langlinks[0]["*"];
  if (!fr) { console.log("pas d'article fr :", m.title, "←", t); continue; }
  const s = await j("https://fr.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(fr.replace(/ /g, "_")));
  if (s && s.extract) { m.extract = s.extract; m.art = s.title; m.url = s.content_urls.desktop.page; console.log("fr :", m.title, "→", s.title); }
}
fs.writeFileSync(f, JSON.stringify(meta, null, 1));
