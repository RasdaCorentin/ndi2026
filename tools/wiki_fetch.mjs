// Récupère pour chaque tableau : résumé Wikipédia (fr), image libre (Commons), auteur et licence.
// Usage : node wiki_fetch.mjs <dossier_repo> <dossier_sortie>
import fs from "node:fs";
import vm from "node:vm";
const [, , repo, out] = process.argv;
fs.mkdirSync(out + "/img", { recursive: true });
const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ["data1.js", "data2.js", "data3.js"]) vm.runInContext(fs.readFileSync(repo + "/" + f, "utf8"), ctx);
const UA = { "User-Agent": "Musee2046-NuitDeLInfo/1.0 (projet etudiant, hackathon)", "Api-User-Agent": "Musee2046-NuitDeLInfo/1.0" };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Titre → article Wikipédia (fr). Plusieurs choix possibles : le premier qui a une image libre gagne.
const MAP = {
  "La première cellule synthétique": ["Mycoplasma laboratorium", "Craig Venter"], "CRISPR": ["CRISPR", "Emmanuelle Charpentier"],
  "Guérir l'hépatite C": ["Sofosbuvir", "Hépatite C"], "Un vaccin contre Ebola": ["rVSV-ZEBOV", "Maladie à virus Ebola"],
  "Les vaccins ARN": ["Vaccin à ARN", "Vaccin contre la Covid-19"], "Le premier vaccin contre le paludisme": ["RTS,S", "Paludisme"],
  "Le Nobel de l'ARN": ["Katalin Karikó"], "La première thérapie CRISPR": ["Drépanocytose"],
  "Une piqûre tous les six mois contre le VIH": ["Lénacapavir", "Virus de l'immunodéficience humaine"],
  "Le vaccin universel contre la grippe": ["Virus de la grippe", "Grippe"], "Les organes imprimés": ["Bio-impression", "Impression 3D"],
  "Le télescope Kepler": ["Kepler (télescope spatial)"], "Le boson de Higgs": ["Boson de Higgs", "Grand collisionneur de hadrons"],
  "Curiosity sur Mars": ["Curiosity (rover)"], "Le vrai visage de Pluton": ["Pluton (planète naine)", "New Horizons"],
  "Les ondes gravitationnelles": ["Laser Interferometer Gravitational-Wave Observatory", "Onde gravitationnelle"],
  "La fusée qui revient se poser": ["Falcon 9"], "La première photo d'un trou noir": ["M87*", "Event Horizon Telescope"],
  "Ingenuity vole sur Mars": ["Ingenuity (hélicoptère)"], "Les images du télescope James Webb": ["Télescope spatial James-Webb"],
  "DART dévie un astéroïde": ["Double Asteroid Redirection Test"], "L'Inde au pôle Sud de la Lune": ["Chandrayaan-3"],
  "La fusée rattrapée au vol": ["Super Heavy", "Starship (SpaceX)"], "Le premier arbre martien": ["Mars (planète)"],
  "Hubs et bunkers lunaires": ["Base lunaire", "Lune"], "Communication quantique instantanée": ["Intrication quantique", "Cryptographie quantique"],
  "Téléportation par trous de ver": ["Trou de ver"], "Terraformation de Mars": ["Terraformation de Mars", "Terraformation"],
  "Le Nobel de la batterie lithium-ion": ["Accumulateur lithium-ion", "John B. Goodenough"],
  "Le solaire le moins cher de l'histoire": ["Énergie solaire photovoltaïque", "Panneau solaire"],
  "L'ignition de la fusion": ["National Ignition Facility"], "Mini-réacteurs nucléaires": ["Petit réacteur modulaire", "Réacteur nucléaire"],
  "Batterie sur puce": ["Circuit intégré"], "La fusion nucléaire": ["ITER", "Tokamak"], "Voitures à l'eau": ["Toyota Mirai", "Véhicule à hydrogène"],
  "Générateur de trou noir": ["Trou noir"], "Le record du TGV": ["Record du monde de vitesse sur rail", "TGV"],
  "Le coup d'envoi en exosquelette": ["Exosquelette"], "Les taxis sans chauffeur": ["Waymo", "Voiture autonome"],
  "Livraison par drone": ["Drone de livraison", "Drone"], "Smart Dust": ["Poussière intelligente", "Système microélectromécanique"],
  "Le train sous vide": ["Hyperloop"], "Voitures volantes": ["Voiture volante"],
  "Les réseaux sociaux": ["Facebook", "Réseau social"], "Le premier iPhone": ["IPhone (1re génération)", "IPhone"],
  "Le Bitcoin": ["Bitcoin"], "Les magasins d'applications": ["App Store", "Google Play"], "Watson gagne à Jeopardy!": ["Watson (intelligence artificielle)", "Jeopardy!"],
  "Le Raspberry Pi": ["Raspberry Pi"], "AlphaGo bat le champion de go": ["AlphaGo", "Lee Sedol"], "TikTok et la vidéo courte": ["TikTok"],
  "Le RGPD": ["Règlement général sur la protection des données"], "La suprématie quantique": ["Suprématie quantique", "Calculateur quantique"],
  "La puce Apple M1": ["Apple M1"], "AlphaFold et les protéines": ["AlphaFold", "Protéine"], "Les NFT": ["Jeton non fongible"],
  "Les grands modèles de langage": ["ChatGPT", "Grand modèle de langage"], "Neuralink": ["Neuralink"], "L'IA agentique": ["Agent intelligent", "Intelligence artificielle"],
  "Le vibe coding": ["Vibe coding", "Programmation informatique"],
  "Un million d'articles sur Wikipédia": ["Wikipédia"], "9,58 secondes": ["Usain Bolt"], "Le saut depuis la stratosphère": ["Felix Baumgartner", "Red Bull Stratos"],
  "L'Ice Bucket Challenge": ["Ice Bucket Challenge"], "L'accord de Paris": ["Accord de Paris sur le climat", "Conférence de Paris de 2015 sur les changements climatiques"],
  "Le tour du monde au soleil": ["Solar Impulse"], "Le sauvetage de la grotte de Tham Luang": ["Sauvetage de la grotte de Tham Luang", "Tham Luang"],
  "Un Français aux commandes de l'ISS": ["Thomas Pesquet"], "La couche d'ozone guérit": ["Couche d'ozone", "Protocole de Montréal"],
  "Notre-Dame renaît": ["Cathédrale Notre-Dame de Paris", "Incendie de Notre-Dame de Paris"], "Voyager réparée à 24 milliards de km": ["Voyager 1"],
  "Le grand nettoyage des océans": ["The Ocean Cleanup", "Vortex de déchets du Pacifique nord"], "L'école pour tous": ["École", "Salle de classe"],
  "Pluton n'est plus une planète": ["Planète naine", "Pluton (planète naine)"], "Un Nobel grâce à du ruban adhésif": ["Graphène", "Andre Geim"],
  "Paul le poulpe": ["Paul le poulpe"], "Philae rebondit sur une comète": ["Philae (atterrisseur)", "Rosetta (sonde spatiale)"],
  "Gangnam Style casse YouTube": ["Gangnam Style", "Psy (chanteur)"], "La robe bleue ou blanche": ["La Robe", "The Dress"],
  "Pokémon GO": ["Pokémon Go"], "L'Ever Given bloque le canal de Suez": ["Ever Given", "Obstruction du canal de Suez en 2021"],
  "La chaussette qui ne se perd jamais": ["Concours Lépine", "Chaussette"], "Le parapluie sans parapluie": ["Parapluie"], "Le traducteur pour chats": ["Chat", "Miaulement"],
  "La première Nuit de l'Info": ["Nuit de l'info"], "La 20e édition": ["Nuit de l'info", "Hackathon"], "La 40e édition": ["Hackathon", "Nuit de l'info"],
  "La bravitude": ["Ségolène Royal"], "Les 57 États d'Obama": ["Barack Obama"], "« Imma let you finish »": ["Kanye West", "Taylor Swift"],
  "Le président de la pluie": ["François Hollande"], "Le selfie qui a fait tomber Twitter": ["Ellen DeGeneres", "Égoportrait"],
  "DiCaprio enfin oscarisé": ["Leonardo DiCaprio"], "Le Nobel qui ne répondait pas": ["Bob Dylan"],
  "La mauvaise enveloppe des Oscars": ["89e cérémonie des Oscars", "Moonlight (film, 2016)"], "Covfefe": ["Covfefe", "Donald Trump"],
  "Le Fyre Festival": ["Fyre Festival", "Exuma"], "« Senator, we run ads »": ["Mark Zuckerberg"], "Le gobelet de Game of Thrones": ["Game of Thrones", "Emilia Clarke"],
};

async function getJSON(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: UA }); if (r.status === 404) return null; if (r.ok) return await r.json(); } catch (e) { /* réessaie */ }
    await sleep(800);
  }
  return null;
}
const strip = s => (s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const items = [];
for (const r of ctx.ROOMS) for (const it of r.items) items.push({ room: r.id, title: it[2], year: it[1] });
const FIX = process.env.FIX ? JSON.parse(fs.readFileSync(process.env.FIX, "utf8")) : null;
const prev = FIX ? JSON.parse(fs.readFileSync(out + "/meta.json", "utf8")) : null;
const result = [];
for (const it of items) {
  if (FIX && !FIX[result.length]) { result.push(prev[result.length]); continue; }
  if (FIX) MAP[it.title] = FIX[result.length];
  const cands = MAP[it.title] || [];
  let found = null;
  for (const art of cands) {
    const lang = art.startsWith("en:") ? "en" : "fr", name = art.replace(/^en:/, "");
    const s = await getJSON(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/` + encodeURIComponent(name.replace(/ /g, "_")));
    await sleep(120);
    if (!s || !s.originalimage) { if (s && !found) found = { art: s.title, extract: s.extract, url: s.content_urls?.desktop?.page }; continue; }
    const src = s.originalimage.source;
    if (!src.includes("/wikipedia/commons/")) continue;
    const parts = src.split("?")[0].split("/"), ti = parts.indexOf("thumb");
    const file = decodeURIComponent(ti >= 0 ? parts[ti + 3] : parts.pop());
    const ii = await getJSON("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&titles=" + encodeURIComponent("File:" + file));
    await sleep(120);
    const page = ii && Object.values(ii.query.pages)[0], info = page && page.imageinfo && page.imageinfo[0];
    if (!info) continue;
    const m = info.extmetadata || {};
    found = {
      art: s.title, extract: s.extract, url: s.content_urls?.desktop?.page, file, thumb: info.thumburl || info.url,
      author: strip(m.Artist?.value).slice(0, 120), license: strip(m.LicenseShortName?.value), filePage: info.descriptionurl,
    };
    break;
  }
  const rec = Object.assign({ title: it.title, room: it.room }, found || {});
  if (rec.thumb) {
    const ext = rec.thumb.split(".").pop().split("?")[0].toLowerCase();
    const dest = `${out}/img/${result.length}.${ext}`;
    try { const r = await fetch(rec.thumb, { headers: UA }); if (r.ok) { fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); rec.local = dest; } } catch (e) { /* ignoré */ }
    await sleep(150);
  }
  result.push(rec);
  console.log(`${result.length - 1}\t${rec.local ? "IMG" : "---"}\t${it.title} → ${rec.art || "?"} [${rec.license || ""}]`);
}
fs.writeFileSync(out + "/meta.json", JSON.stringify(result, null, 1));
console.log("images :", result.filter(r => r.local).length, "/", result.length);
