"use strict";
// Plan du musée en vue de dessus : salles, portes, cimaises, emplacements des tableaux, décor.
// Le décor fixe est dessiné une seule fois dans un grand canvas (tuiles 0x72 DungeonTileset II, CC0).
//
//            ouest                 centre                     est
//   [3 L'énergie     ] [4 Technologie        ] [5 L'informatique   ]
//   [2 L'espace      ] [9 Rotonde d'honneur  ] [6 Aventures humaines]
//   [1 La santé      ] [   Grand hall        ] [7 Collection insolite]
//   [Pas perdus      ] [   Entrée            ] [8 Scandales et gaffes]
//                      [   Salle 0 (cachée)  ]
// Le parcours fait le tour du grand hall dans l'ordre des salles ; la rotonde se garde pour la fin.
// La salle des pas perdus (téléporteurs) et la Salle 0 (réserves) n'ont pas de porte : on s'y téléporte.

const TS = 16, MW = 76, MH = 84;
const mkCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Espaces (intérieur, en tuiles). north : tableaux au mur du fond ; cim : rangées de cimaises.
const SPACES = [
  { id: "energie", x: 2, y: 3, w: 24, h: 10, north: 4, cim: 1 },
  { id: "espace", x: 2, y: 16, w: 24, h: 16, north: 5, cim: 2 },
  { id: "sante", x: 2, y: 35, w: 24, h: 10, north: 5, cim: 1 },
  { id: "technologie", x: 28, y: 3, w: 20, h: 10, north: 3, cim: 1 },
  { id: "nuit", x: 28, y: 16, w: 20, h: 12, north: 3, cim: 0 },
  { id: "hall", x: 28, y: 31, w: 20, h: 16 },
  { id: "entree", x: 28, y: 50, w: 20, h: 9 },
  { id: "informatique", x: 50, y: 3, w: 24, h: 16, north: 5, cim: 2 },
  { id: "aventures", x: 50, y: 22, w: 24, h: 16, north: 5, cim: 2 },
  { id: "insolite", x: 50, y: 41, w: 24, h: 10, north: 5, cim: 1 },
  { id: "scandales", x: 50, y: 54, w: 24, h: 10, north: 6, cim: 1 },
  { id: "hub", x: 4, y: 50, w: 20, h: 12 },
  { id: "reserves", x: 26, y: 66, w: 24, h: 14, cim: 1, hidden: true },
];
const SPACE_TEXT = {
  hall: ["Grand hall", "Les réussites de l'Humanité, 2006 → 2046"],
  entree: ["Entrée du musée", "Bienvenue en 2046"],
  hub: ["Salle des pas perdus", "Téléporteurs : on ne s'y perd plus"],
  reserves: ["Salle 0 : Les réserves", "Ce que le musée ne montre pas"],
};
const SPACE_TINT = { hub: "#67e8f9", reserves: "#8b5cf6" };

/* ---------- Téléporteurs : un dans un coin de chaque salle, un à l'entrée, tous reliés à la salle des pas perdus ---------- */
const TP_ORDER = ["entree", "sante", "espace", "energie", "technologie", "informatique", "aventures", "insolite", "scandales", "nuit"];
const TPADS = {
  entree: [30, 57.4], sante: [4.5, 43.4], espace: [4.5, 30.4], energie: [4.5, 11.4], technologie: [30, 11.4],
  informatique: [71.5, 17.4], aventures: [71.5, 36.4], insolite: [71.5, 49.4], scandales: [71.5, 62.4], nuit: [30, 26.4],
  reserves: [47, 78.4],
};
// Dans la salle des pas perdus : les dix plateformes en cadran d'horloge, l'entrée en bas ; la Salle 0 au centre
const HUB_C = [14, 56.2];
const HUB_PADS = {};
TP_ORDER.forEach((id, i) => { const a = Math.PI / 2 + i * Math.PI / 5; HUB_PADS[id] = [HUB_C[0] + Math.cos(a) * 7.2, HUB_C[1] + Math.sin(a) * 3.7]; });
HUB_PADS.reserves = HUB_C.slice();
const TP_LABEL = { entree: "Entrée", sante: "1 · Santé", espace: "2 · Espace", energie: "3 · Énergie", technologie: "4 · Techno", informatique: "5 · Info", aventures: "6 · Aventures", insolite: "7 · Insolite", scandales: "8 · Scandales", nuit: "9 · Rotonde", reserves: "0 · Réserves" };

/* ---------- Salle 0 : emplacements ---------- */
const RES = {
  north: [29, 32, 44, 47],                    // tableaux couverts, mur du fond (tuile x)
  rack: [29.5, 35.5, 40.5, 46.5],              // tableaux couverts sur la cimaise
  mur: { x: 38, y: 64 },                      // le mur des noms
  stairs: { x: 27, y: 67.6 },                 // l'escalier qui remonte
  easel: { x: 33, y: 77 }, lectern: { x: 43, y: 77 }, core: { x: 38, y: 77.2 },
  arrive: { x: 28.6, y: 68.7 },
};
const EASEL_ROTONDE = { x: 38, y: 20 };       // le centième tableau, une fois écrit
// Portes : [x, y, largeur, hauteur] en tuiles (passages dans les murs)
const DOORS = [
  [26, 7, 2, 3], [48, 7, 2, 3], [26, 39, 2, 3], [48, 42, 2, 3], [48, 55, 2, 3],
  [13, 13, 2, 3], [13, 32, 2, 3], [37, 28, 2, 3], [37, 47, 2, 3], [61, 19, 2, 3], [61, 38, 2, 3], [61, 51, 2, 3],
];
const BANNER = { sante: "green", espace: "blue", energie: "yellow", technologie: "blue", informatique: "red", aventures: "green", insolite: "yellow", scandales: "red", nuit: "yellow", hall: "red", entree: "blue" };
const COLUMNS = [[31, 34], [44, 34], [31, 37], [44, 37], [31, 46], [44, 46], [30, 19], [45, 19], [30, 25], [45, 25]];
const FOUNTAINS = [[34, 29, "blue"], [41, 29, "blue"], [30, 14, "red"], [45, 14, "red"]];
const CARPETS = [[36, 28, 4, 31], [32, 18, 12, 8]];       // nef du hall jusqu'à l'entrée, tapis de la rotonde
const PORTAL = { x: 38 * TS, y: 23 * TS };
const START = { x: 38 * TS, y: 57 * TS };
const SIGNS = [
  [29.5, 40, "◀ 1 · La santé"], [46.5, 43, "7 · Insolite ▶"], [38, 31.6, "▲ 9 · Rotonde d'honneur"],
  [38, 50.6, "▲ Grand hall"], [46.5, 56, "8 · Scandales ▶"], [30, 55.9, "Téléporteur ▼"],
];

const GRID = new Uint8Array(MW * MH);               // 1 = sol, 0 = mur
const isFloor = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && GRID[y * MW + x] === 1;
const isFace = (x, y) => !isFloor(x, y) && y >= 0 && y < MH && (isFloor(x, y + 1) || isFloor(x, y + 2));
const spaceAt = (px, py) => { const tx = Math.floor(px / TS), ty = Math.floor(py / TS); return SPACES.find(s => tx >= s.x && tx < s.x + s.w && ty >= s.y && ty < s.y + s.h) || null; };
const SOLIDS = [];                                   // obstacles en pixels {x0, y0, x1, y1}

/* ---------- Construction du plan et placement des tableaux ---------- */
// Emplacements serrés sur le mur du fond : chaque tronçon de mur plein (entre les coins et les portes)
// reçoit autant de cadres que possible, espacés de 48 px et centrés, avec une marge de 6 px.
function packNorth(s, fy) {
  const ok = x => {
    const a = Math.floor((x - 24) / TS), b = Math.floor((x + 23) / TS);
    for (let tx = a - 1; tx <= b + 1; tx++) {
      if (tx >= a && tx <= b && !isFace(tx, fy)) return false;
      if (isFloor(tx, fy) || isFloor(tx, fy + 1)) return false;
    }
    return true;
  };
  const out = [];
  let lo = null;
  for (let x = s.x * TS; x <= (s.x + s.w) * TS + 2; x += 2) {
    const good = x < (s.x + s.w) * TS && ok(x);
    if (good && lo === null) lo = x;
    if (!good && lo !== null) {
      const hi = x - 2, k = Math.floor((hi - lo) / 48) + 1, x0 = lo + ((hi - lo) - (k - 1) * 48) / 2;
      for (let i = 0; i < k; i++) out.push({ x: Math.round(x0 + i * 48), fy });
      lo = null;
    }
  }
  return out;
}
function pickEven(list, k) {
  if (k >= list.length) return list.slice();
  const out = [];
  for (let i = 0; i < k; i++) out.push(list[Math.min(list.length - 1, Math.floor((i + 0.5) * list.length / k))]);
  return out;
}
function buildMuseum() {
  const carve = (x0, y0, w, h, v) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) GRID[y * MW + x] = v; };
  for (const s of SPACES) carve(s.x, s.y, s.w, s.h, 1);
  for (const [x, y, w, h] of DOORS) carve(x, y, w, h, 1);
  // Cimaises : murs isolés au milieu des salles, avec un passage central
  for (const s of SPACES) {
    s.cims = [];
    for (let r = 0; r < (s.cim || 0); r++) {
      const top = s.y + 3 + 6 * r, L = (s.w - 6) / 2;
      for (const x0 of [s.x + 2, s.x + s.w - 2 - L]) { carve(x0, top, L, 3, 0); s.cims.push({ x: x0, y: top, L }); }
    }
  }
  const byRoom = {};
  paintings.forEach(p => (byRoom[p.room.id] = byRoom[p.room.id] || []).push(p));
  for (const s of SPACES) {
    s.room = ROOMS.find(r => r.id === s.id) || null;
    s.freeNorth = [];
    const list = byRoom[s.id];
    if (!list) continue;
    let north = [];
    const fy = s.y - 2, cx = (s.x + s.w / 2) * TS;
    if (s.id === "nuit") north = [-80, 0, 80].map(d => ({ x: cx + d, fy }));
    else {
      const n = Math.floor((s.w * TS - 12) / 48);
      for (let k = 0; k < n; k++) {
        const x = s.x * TS + (s.w * TS - (n - 1) * 48) / 2 + k * 48;
        // Le cadre doit reposer sur un mur plein, sans passage dessous ni à côté (sinon il flotte au milieu d'une porte)
        let blocked = false;
        for (let tx = Math.floor((x - 18) / TS) - 1; tx <= Math.floor((x + 17) / TS) + 1; tx++) {
          const inFrame = tx >= Math.floor((x - 18) / TS) && tx <= Math.floor((x + 17) / TS);
          if ((inFrame && !isFace(tx, fy)) || isFloor(tx, fy) || isFloor(tx, fy + 1)) { blocked = true; break; }
        }
        if (!blocked) north.push({ x, fy });
      }
    }
    const cim = [];
    for (const c of s.cims) {
      const n = Math.floor(c.L / 3);
      for (let k = 0; k < n; k++) cim.push({ x: c.x * TS + (c.L * TS - (n - 1) * 48) / 2 + k * 48, fy: c.y + 1 });
    }
    // Pas assez de place (une porte coupe le mur du fond) : on range les cadres plus serré, de part et d'autre de la porte
    if (s.id !== "nuit" && Math.min(Math.max(s.north, list.length - cim.length), north.length) + cim.length < list.length) north = packNorth(s, fy);
    const nN = Math.min(north.length, list.length, Math.max(s.north, list.length - cim.length));
    const pn = pickEven(north, nN), pc = pickEven(cim, list.length - nN);
    s.freeNorth = north.filter(o => !pn.includes(o));
    [...pn, ...pc].forEach((o, i) => {
      const p = list[i]; if (!p) return;
      p.x = o.x; p.y = o.fy * TS + 16; p.standY = (o.fy + 2) * TS; p.space = s;
    });
    if (list.length > pn.length + pc.length) console.warn(`Salle ${s.id} : ${list.length - pn.length - pc.length} tableau(x) sans place`);
  }
  for (const [x, y] of COLUMNS) SOLIDS.push({ x0: x * TS + 1, y0: y * TS + 4, x1: x * TS + 15, y1: y * TS + 16 });
  // Visiteurs immobiles (le robot et les Oubliés ne bloquent pas le passage)
  for (const n of NPC_DEFS) {
    if (n.path) continue;
    const w = n.wide ? 15 : 6, cx = n.x * TS + 8;
    n.solid = { x0: cx - w, y0: n.y * TS + 6, x1: cx + w, y1: n.y * TS + 16 };
    SOLIDS.push(n.solid);
  }
  // Mobilier de la Salle 0 et chevalet de la rotonde
  const box = (x, y, hw, h) => { const b = { x0: x * TS - hw, y0: y * TS - h, x1: x * TS + hw, y1: y * TS }; SOLIDS.push(b); return b; };
  for (const [x, y] of RES_CRATES) SOLIDS.push({ x0: x * TS, y0: y * TS - 12, x1: x * TS + 18, y1: y * TS });
  RES.easel.solid = box(RES.easel.x, RES.easel.y, 9, 7);
  RES.lectern.solid = box(RES.lectern.x, RES.lectern.y, 6, 6);
  RES.core.solid = box(RES.core.x, RES.core.y, 10, 8);
  EASEL_ROTONDE.solid = box(EASEL_ROTONDE.x, EASEL_ROTONDE.y, 9, 7);
}

/* ---------- Rendu du décor fixe ---------- */
const C = { void: "#0d0b11", line: "#222222", stone: "#aa8d7a", light: "#d3bfa9" };
function bakeMap(atlas) {
  const c = mkCanvas(MW * TS, MH * TS), g = c.getContext("2d"), rnd = mulberry(2046);
  g.imageSmoothingEnabled = false;
  g.fillStyle = C.void; g.fillRect(0, 0, c.width, c.height);
  const tile = (sx, sy, x, y) => g.drawImage(atlas, sx, sy, 16, 16, x * TS, y * TS, 16, 16);
  const FLOORS = [[16, 64], [32, 64], [48, 64], [16, 80], [32, 80], [48, 80], [16, 96], [32, 96]];
  // Sol
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!isFloor(x, y)) continue;
    const r = rnd(), f = r < 0.8 ? FLOORS[0] : FLOORS[1 + Math.floor(rnd() * 7)];
    tile(f[0], f[1], x, y);
  }
  // Teinte légère de chaque salle (on s'y repère mieux)
  for (const s of SPACES) {
    const col = s.room ? s.room.color : SPACE_TINT[s.id];
    if (!col) continue;
    g.globalAlpha = s.id === "reserves" ? 0.14 : 0.07; g.fillStyle = col; g.fillRect(s.x * TS, s.y * TS, s.w * TS, s.h * TS); g.globalAlpha = 1;
  }
  // Salle des pas perdus : rosace au sol, comme un cadran
  {
    const cx = HUB_C[0] * TS, cy = HUB_C[1] * TS;
    for (let y = -90; y <= 90; y++) for (let x = -150; x <= 150; x++) {
      const r = Math.hypot(x / 7.2 / TS, y / 3.7 / TS);
      const ring = Math.abs(r - 1) < 0.035 || Math.abs(r - 0.45) < 0.03 || Math.abs(r - 0.22) < 0.05;
      if (!ring) continue;
      g.fillStyle = r > 0.9 ? "rgba(103,232,249,.32)" : "rgba(165,243,252,.22)"; g.fillRect(cx + x, cy + y, 1, 1);
    }
    for (let k = 0; k < 10; k++) {
      const a = Math.PI / 2 + k * Math.PI / 5;
      for (let t = 0.3; t < 0.9; t += 0.01) { g.fillStyle = "rgba(103,232,249,.16)"; g.fillRect(Math.round(cx + Math.cos(a) * t * 7.2 * TS), Math.round(cy + Math.sin(a) * t * 3.7 * TS), 1, 1); }
    }
  }
  // Salle 0 : poussière et caisses d'archives
  {
    const s = SPACES.find(s => s.id === "reserves");
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(200,190,170,${(0.03 + rnd() * 0.06).toFixed(3)})`; g.fillRect(s.x * TS + rnd() * s.w * TS, s.y * TS + rnd() * s.h * TS, 1 + rnd() * 2, 1); }
    for (const [x, y] of RES_CRATES) drawCrate(g, x * TS, y * TS);
  }
  // Tapis rouges
  for (const [x, y, w, h] of CARPETS) drawCarpet(g, x * TS + 2, y * TS, w * TS - 4, h * TS);
  // Ombres portées sur le sol au pied des murs
  for (let y = 1; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!isFloor(x, y)) continue;
    if (!isFloor(x, y - 1)) for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(0,0,0,${(0.42 * (1 - i / 6)).toFixed(3)})`; g.fillRect(x * TS, y * TS + i, TS, 1); }
    if (!isFloor(x - 1, y)) { g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x * TS, y * TS, 3, TS); }
    if (!isFloor(x + 1, y)) { g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x * TS + 13, y * TS, 3, TS); }
  }
  // Murs : faces de briques et dessus (arêtes de pierre)
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (isFloor(x, y)) continue;
    if (isFace(x, y)) {
      const r = rnd();
      tile(r < 0.04 ? 48 : 32, r < 0.04 ? (r < 0.02 ? 32 : 48) : 16, x, y);
      const top = !isFace(x, y - 1);
      if (top) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x * TS, y * TS, TS, 2); }
      if (isFloor(x - 1, y) || (!isFace(x - 1, y) && false)) railV(g, x * TS, y * TS, true);
      if (isFloor(x + 1, y)) railV(g, x * TS + 12, y * TS, false);
      if (!isFloor(x, y + 1) && isFloor(x, y + 2)) { /* rangée haute */ }
      else { g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x * TS, y * TS + 15, TS, 1); }
      continue;
    }
    const fl = (dx, dy) => isFloor(x + dx, y + dy) || isFace(x + dx, y + dy);
    if (fl(0, 1)) railH(g, x * TS, y * TS + 12, true);
    if (isFloor(x, y - 1)) railH(g, x * TS, y * TS, false);
    if (fl(-1, 0)) railV(g, x * TS, y * TS, true);
    if (fl(1, 0)) railV(g, x * TS + 12, y * TS, false);
  }
  // Encadrements des portes percées dans les murs du fond (arc en pierre)
  for (const [x, y, w, h] of DOORS) {
    if (h !== 3 || w !== 2 || !isFloor(x, y + 3)) continue;
    g.drawImage(atlas, 16, 240, 16, 32, (x - 1) * TS, (y + 1) * TS, 16, 32);
    g.drawImage(atlas, 64, 240, 16, 32, (x + 2) * TS, (y + 1) * TS, 16, 32);
  }
  // Bannières sur les emplacements libres du mur du fond
  const BAN = { red: [16, 32], blue: [32, 32], green: [16, 48], yellow: [32, 48] };
  for (const s of SPACES) {
    const b = BAN[BANNER[s.id]];
    for (const o of s.freeNorth || []) g.drawImage(atlas, b[0], b[1], 16, 16, Math.round(o.x - 8), o.fy * TS + 6, 16, 16);
  }
  // Petites appliques en laiton au-dessus de chaque tableau
  for (const p of paintings) {
    if (p.x == null) continue;
    const x = Math.round(p.x), y = p.y - 16;
    g.fillStyle = "#3b2a12"; g.fillRect(x - 5, y - 1, 10, 3);
    g.fillStyle = "#c8962e"; g.fillRect(x - 4, y - 1, 8, 1);
    g.fillStyle = "#fff3c4"; g.fillRect(x - 3, y + 1, 6, 1);
  }
  return c;
}
function railH(g, x, y, capBelow) {        // arête horizontale (4 px)
  const rows = capBelow ? [C.line, C.stone, C.stone, C.light] : [C.stone, C.light, C.stone, C.line];
  rows.forEach((col, i) => { g.fillStyle = col; g.fillRect(x, y + i, TS, 1); });
  g.fillStyle = C.line; g.fillRect(x + ((x / TS) % 2 ? 4 : 11), y + (capBelow ? 1 : 0), 1, 2);
}
function railV(g, x, y, left) {             // arête verticale (4 px)
  const cols = left ? [C.line, C.light, C.stone, C.line] : [C.line, C.stone, C.light, C.line];
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(x + i, y, 1, TS); });
  g.fillStyle = C.line; g.fillRect(x + 1, y + ((y / TS) % 2 ? 5 : 12), 2, 1);
}
const RES_CRATES = [[26.2, 78.2], [27.4, 78.2], [26.2, 76.9], [48.3, 73.3], [48.3, 74.6]];
function drawCrate(g, x, y) {                 // caisse d'archives (vue de trois quarts), 18 x 16 px, posée sur (x, y) = coin bas gauche
  g.fillStyle = "#1a1220"; g.fillRect(x, y - 16, 18, 16);
  g.fillStyle = "#8a5a2c"; g.fillRect(x + 1, y - 15, 16, 14);
  g.fillStyle = "#a8743a"; g.fillRect(x + 1, y - 15, 16, 4);
  g.fillStyle = "#6a4220"; g.fillRect(x + 1, y - 7, 16, 1); g.fillRect(x + 8, y - 11, 1, 10);
  g.fillStyle = "#e9dcc0"; g.fillRect(x + 3, y - 9, 4, 3);
}
function drawCarpet(g, x, y, w, h) {
  g.fillStyle = "#2a0a10"; g.fillRect(x, y, w, h);
  g.fillStyle = "#7a1f2b"; g.fillRect(x + 1, y, w - 2, h);
  g.fillStyle = "#c8962e"; g.fillRect(x + 3, y, 1, h); g.fillRect(x + w - 4, y, 1, h);
  g.fillStyle = "#5a1520";
  for (let yy = y + 6; yy < y + h; yy += 12) for (let xx = x + 8; xx < x + w - 8; xx += 12) { g.fillRect(xx, yy, 2, 2); g.fillRect(xx - 2, yy + 2, 2, 2); g.fillRect(xx + 2, yy + 2, 2, 2); g.fillRect(xx, yy + 4, 2, 2); }
  g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x + 4, y, w - 8, h);
}

/* ---------- Tableaux : photo réduite en pixels, qui s'efface avec le temps ---------- */
const PT = { w: 36, h: 26, ix: 4, iy: 4, iw: 28, ih: 18 };
const paintingLevel = p => p.lost ? -1 : p.restored ? 0 : Math.max(1, Math.min(6, Math.ceil(p.decay * 6)));
function paintingPixels(p) {                 // image d'origine (28 x 18 px), calculée une fois
  if (p._px) return p._px;
  const c = mkCanvas(PT.iw, PT.ih), g = c.getContext("2d"), im = PhotoImg[p.id];
  if (im) {
    const k = Math.max(PT.iw / im.width, PT.ih / im.height), w = im.width * k, h = im.height * k;
    g.imageSmoothingQuality = "high";
    g.drawImage(im, (PT.iw - w) / 2, (PT.ih - h) / 2, w, h);
  } else { g.fillStyle = p.room.color; g.fillRect(0, 0, PT.iw, PT.ih); }
  const d = g.getImageData(0, 0, PT.iw, PT.ih), a = d.data;
  for (let i = 0; i < a.length; i += 4) {    // un peu plus de contraste et de couleur, palette réduite
    const l = (a[i] + a[i + 1] + a[i + 2]) / 3;
    for (let j = 0; j < 3; j++) { let v = l + (a[i + j] - l) * 1.25; v = (v - 128) * 1.1 + 128; a[i + j] = Math.max(0, Math.min(255, Math.round(v / 24) * 24)); }
  }
  const rnd = mulberry(p.id * 7919 + 13), noise = new Float32Array(PT.iw * PT.ih);
  for (let y = 0; y < PT.ih; y += 2) for (let x = 0; x < PT.iw; x += 2) {
    const v = rnd();
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) noise[(y + dy) * PT.iw + x + dx] = v * 0.8 + rnd() * 0.2;
  }
  p._px = { data: a, noise };
  return p._px;
}
function drawPaintingTex(p, g) {
  const L = paintingLevel(p), W = PT.w, H = PT.h;
  g.clearRect(0, 0, W, H);
  // Cadre doré (ou terni si le souvenir est perdu)
  const gold = L === -1 ? ["#3a3430", "#6b625a", "#8a8078", "#4a423c"] : L === 0 ? ["#3b2405", "#e8b84a", "#fff0a8", "#9a6a1a"] : ["#2e1d06", "#b88a30", "#e2c070", "#7a5214"];
  g.fillStyle = gold[0]; g.fillRect(0, 0, W, H);
  g.fillStyle = gold[1]; g.fillRect(1, 1, W - 2, H - 2);
  g.fillStyle = gold[2]; g.fillRect(1, 1, W - 2, 1); g.fillRect(1, 1, 1, H - 2);
  g.fillStyle = gold[3]; g.fillRect(1, H - 2, W - 2, 1); g.fillRect(W - 2, 1, 1, H - 2);
  g.fillStyle = gold[0]; g.fillRect(3, 3, W - 6, H - 6);
  for (const [x, y] of [[1, 1], [W - 3, 1], [1, H - 3], [W - 3, H - 3]]) { g.fillStyle = gold[2]; g.fillRect(x, y, 2, 2); }
  // Toile
  const px = paintingPixels(p), img = g.createImageData(PT.iw, PT.ih), o = img.data, d = L <= 0 ? 0 : L / 6;
  const blank = [214, 204, 180];
  for (let i = 0, n = 0; i < o.length; i += 4, n++) {
    let r = px.data[i], gg = px.data[i + 1], b = px.data[i + 2];
    if (L === -1) { const v = 70 + px.noise[n] * 16; r = v; gg = v - 4; b = v - 8; }
    else if (d > 0) {
      const l = 0.3 * r + 0.59 * gg + 0.11 * b, s = Math.min(1, d * 1.1);
      r = r + (l * 1.08 - r) * s; gg = gg + (l * 0.98 - gg) * s; b = b + (l * 0.82 - b) * s;     // sépia
      const fade = d * d * 0.5;
      r += (blank[0] - r) * fade; gg += (blank[1] - gg) * fade; b += (blank[2] - b) * fade;     // pâlit
      if (px.noise[n] < (d - 0.3) * 0.95) { r = blank[0] - 30 * px.noise[n]; gg = blank[1] - 30 * px.noise[n]; b = blank[2] - 30 * px.noise[n]; } // trous
    }
    o[i] = r; o[i + 1] = gg; o[i + 2] = b; o[i + 3] = 255;
  }
  g.putImageData(img, PT.ix, PT.iy);
  if (L === -1) { g.fillStyle = "#2a2622"; g.fillRect(17, 6, 2, 3); g.fillRect(15, 9, 2, 3); g.fillRect(18, 12, 2, 4); g.fillRect(16, 16, 2, 3); }
}
function texGlow() {
  const c = mkCanvas(64, 64), g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
function texCone() {                         // halo d'un spot de musée, du plafond vers le tableau
  const c = mkCanvas(48, 64), g = c.getContext("2d");
  for (let y = 0; y < 64; y++) {
    const w = 10 + y * 0.55, a = 0.55 * Math.pow(1 - y / 64, 1.3);
    g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(24 - w / 2, y, w, 1);
  }
  return c;
}
function texSigil() {                        // cercle du portail, au sol
  const c = mkCanvas(56, 32), g = c.getContext("2d");
  for (let y = 0; y < 32; y++) for (let x = 0; x < 56; x++) {
    const dx = (x - 27.5) / 27, dy = (y - 15.5) / 15, r = Math.sqrt(dx * dx + dy * dy);
    if (r < 1 && r > 0.86) { g.fillStyle = "#67e8f9"; g.fillRect(x, y, 1, 1); }
    else if (r < 0.7 && r > 0.62) { g.fillStyle = "#a5f3fc"; g.fillRect(x, y, 1, 1); }
    else if (r < 0.62) { g.fillStyle = "rgba(103,232,249,.18)"; g.fillRect(x, y, 1, 1); }
  }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.fillStyle = "#f0abfc"; g.fillRect(Math.round(27.5 + Math.cos(a) * 21), Math.round(15.5 + Math.sin(a) * 11.5), 2, 2); }
  return c;
}
