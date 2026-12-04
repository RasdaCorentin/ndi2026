"use strict";
// Personnages et objets dessinés à la main, pixel par pixel (16 x 24).
// Chaque lettre est une couleur ; le contour sombre est ajouté automatiquement autour des pixels pleins.
// Deux images par personnage : normale et « respiration » (le haut du corps descend d'un pixel).

const SPR_BASE = {
  s: "#f2c6a0", S: "#d89c7c", t: "#c08a64", T: "#9a6646", n: "#8a5a3c", N: "#6a4028",
  e: "#24182c", m: "#c0565f", w: "#f5efe6", W: "#d9d6de", g: "#9a98a8", G: "#5f5c70",
};
const OUTLINE = "#1a1220";

const SPRITES = {
  // Mnémo, l'hologramme d'accueil : couronne de laurier, longue robe, flotte au-dessus du sol
  mnemo: {
    hip: 11, glow: true,
    pal: { l: "#facc15", L: "#a3e635", c: "#9ff6ff", C: "#4cc9f0", d: "#2a7fb8", f: "#e6fdff", e: "#0b3a5a" },
    rows: [
      "................",
      ".....L.ll.L.....",
      "....LcccccclL...",
      "....cccccccc....",
      "...cCccccccCc...",
      "...cCffffffCc...",
      "...cCfeffefCc...",
      "...cCffffffCc...",
      "...cCCffffCCc...",
      "...cCCCffCCCc...",
      "....cCccccCc....",
      "...fcCccccCcf...",
      "...fcccCCcccf...",
      "....ccccccccc...",
      "....cCccccCcc...",
      "....cCccccCcc...",
      "....cCCccCCcc...",
      "....dCccccCcd...",
      ".....dccccccd...",
      ".....d.cdc.d....",
      "......d.d.d.....",
      "................",
      "................",
      "................",
    ],
  },
  // Gaston, gardien de nuit : casquette à écusson, moustache grise, uniforme à boutons dorés
  gaston: {
    hip: 16,
    pal: { k: "#26345e", K: "#3a5290", y: "#e8c170", b: "#141a30", u: "#2d3f78", U: "#4660a8", p: "#1f2440", P: "#2c3358", h: "#141018", d: "#3a2a18" },
    rows: [
      "................",
      "................",
      ".....kkkkkk.....",
      "....kKKyyKKk....",
      "....kkkkkkkk....",
      "...bbbbbbbbbb...",
      "....WssssssW....",
      "....WseSSesW....",
      "....sssssssS....",
      "....sWWWWWWS....",
      ".....SssssS.....",
      "......wSSw......",
      "...uuUuwwuUuu...",
      "..uUuuuyuuuuUu..",
      "..uUuuuuuuuuUu..",
      "..uUuuuyuuuuUu..",
      "..uuddddyddduu..",
      "..ss.pppppp.ss..",
      ".....pppPpp.....",
      ".....ppp.Ppp....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      "....hhhh.hhhh...",
      "................",
    ],
  },
  // Inès, restauratrice : chignon, lunettes rondes, tablier taché de peinture, pinceau
  ines: {
    hip: 16,
    pal: { h: "#3b2416", H: "#5a3a24", o: "#e8c170", a: "#e9dcc0", A: "#c9b896", c: "#2a9d8f", C: "#1f776c", r: "#e05a47", b: "#3a7bd5", y: "#f2c14e", p: "#3a3550", z: "#2a2030", k: "#8b5a2b" },
    rows: [
      "......hhh.......",
      ".....hHHhh......",
      ".....hhhhh......",
      "....hhHhhhhh....",
      "...hhHhhhhhhh...",
      "...hhttttttthh..",
      "...hoooteoootH..",
      "...hoeotteoetH..",
      "...hhtttttttTh..",
      "....htttmtttTh..",
      ".....TtttttT....",
      "......tTTt......",
      "...cccaaaaccc...",
      "..cCcaaaaaacCc..",
      "..cCcaaraaacCc..",
      "..cCcaaaabacCc..",
      "..cCcaaaaaacCck.",
      "..tt.aaayaaa.tk.",
      ".....aaaaaaA..k.",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      "....zzzz.zzzz...",
      "................",
    ],
  },
  // Yann, Nuitudiant de 2007 : cheveux en bataille, cernes, t-shirt « 07 », ordinateur sous le bras
  yann: {
    hip: 16,
    pal: { h: "#6b4226", H: "#8a5a34", c: "#2b2b36", C: "#3c3c4c", o: "#ff9f1c", j: "#3a5a8c", J: "#2c4670", l: "#b8bcc8", L: "#7a7e8c", z: "#e8e8ee", Z: "#b04040", u: "#7a6a8a" },
    rows: [
      "................",
      "......h.h.h.....",
      ".....hHhhHhh....",
      "....hhhHhhhHh...",
      "....hHhhhhhhhh..",
      "....hssssssssh..",
      "....hsessssesh..",
      "....hsuessuesh..",
      "....ssssssssSs..",
      ".....sssmmssS...",
      ".....SssssssS...",
      "......sSSSs.....",
      "...cccccccccc...",
      "..cCccoocoocCc..",
      "..cCccoocoocCc..",
      "..cCccccccccLLl.",
      "..cCccccccccLLl.",
      "..ss.jjjjjj.ssl.",
      ".....jjjJjj.....",
      ".....jjj.Jjj....",
      ".....jjj.jjj....",
      ".....jjj.jjj....",
      "....zZzz.zZzz...",
      "................",
    ],
  },
  // Léa, petite visiteuse : couettes rousses, ciré violet à étoile, sac à dos
  lea: {
    hip: 17,
    pal: { h: "#d9622b", H: "#f08a4b", v: "#7c4dcc", V: "#5d36a3", y: "#ffd84d", p: "#2f3a68", z: "#e84a5f", b: "#e0a030" },
    rows: [
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "...hh.hhhh.hh...",
      "..hHhhHhhHhhHh..",
      "..hh.hsssssh.hh.",
      "..h..hsesesh..h.",
      ".....hssssss....",
      "......smmsS.....",
      "......SsssS.....",
      ".....bvvvvvvb...",
      "....bvVvyyvVvb..",
      "....bvVvyyvVvb..",
      "....bvVvvvvVv...",
      ".....ss.vv.ss...",
      "......vvvvvv....",
      "......pp..pp....",
      "......pp..pp....",
      ".....zzz..zzz...",
      "................",
      "................",
    ],
  },
  // Sam, développeuse de 2046 : cheveux roses courts, casque autour du cou, sweat vert, tablette
  sam: {
    hip: 16,
    pal: { h: "#ff7eb6", H: "#ffa8cf", k: "#2a2a3a", K: "#4a4a62", g: "#3fbf7f", G: "#2a8a5a", a: "#9ff0ff", p: "#2b2d42", z: "#f5efe6" },
    rows: [
      "................",
      "................",
      ".....hhhhhh.....",
      "....hHhhHhhh....",
      "...hhhhhhHhhh...",
      "...hhddddddhh...",
      "...hhdeddedhh...",
      "....hddddddD....",
      "....dddddddD....",
      ".....dddmdD.....",
      "....kKdddDDk....",
      "....kkKddKkk....",
      "...ggggggggggg..",
      "..gGgggggggggGg.",
      "..gGggggggggaaa.",
      "..gGggggggggaaa.",
      "..gGgGggggggGgg.",
      "..dd.pppppp.dd..",
      ".....pppppp.....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      "....zzzz.zzzz...",
      "................",
    ],
    extra: { d: "#a86b4c", D: "#87523a" },
  },
  // Hector, critique d'art : costume bordeaux, lunettes noires, cheveux plaqués, tablette
  hector: {
    hip: 16,
    pal: { h: "#1b1b24", H: "#34344a", b: "#0e0e14", r: "#7a1f3d", R: "#9b2d50", w: "#f5efe6", y: "#e8c170", p: "#1d1d28", a: "#9ff0ff", k: "#3a3a48" },
    rows: [
      "................",
      "................",
      ".....hhhhhhh....",
      "....hHHhhhhhh...",
      "....hhhhhhhhh...",
      "....hssssssss...",
      "....sbbbsbbbS...",
      "....sbbbsbbbS...",
      "....ssssssssS...",
      ".....sssmmsS....",
      ".....SssssSS....",
      "......sSSs......",
      "...rrRwyywRrr...",
      "..rRrrwyywrrRr..",
      "..rRrrrwwrrrRr..",
      "..rRrrrrrrrkkk..",
      "..rRrrrrrrrkak..",
      "..ss.pppppp.ss..",
      ".....pppppp.....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      ".....ppp.ppp....",
      "....bbbb.bbbb...",
      "................",
    ],
  },
  // Bip, robot de ménage : carrosserie blanche, visière bleue, balai
  bip: {
    hip: 12, bob: true,
    pal: { w: "#eef2f6", W: "#c4ccd8", g: "#8a94a6", v: "#38bdf8", V: "#0e7490", r: "#ef4444", y: "#facc15", k: "#5a4632" },
    rows: [
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      ".......r........",
      ".......g........",
      ".....wwwww......",
      "....wwwwwwW.....",
      "...wvvvVvvvW....",
      "...wvVvvvVvW....",
      "...wwwwwwwwW....",
      "..gwwwwwwwwWg...",
      "..gwwWwwwwWWgk..",
      "...wwwwwwwwW.k..",
      "...WWWWWWWWW.k..",
      "....gg...gg..kk.",
      "....gg...gg.kkkk",
      "................",
      "................",
      "................",
    ],
  },
  // Paul II, le poulpe devin, dans son aquarium
  paul: {
    hip: 24, still: true,
    pal: { a: "#7dd3fc", A: "#38bdf8", q: "#1e5a8a", o: "#fb7185", O: "#e11d48", y: "#fde68a", k: "#5a3d26", K: "#3d2817", b: "#e0f7ff", g: "#4ade80" },
    rows: [
      "................",
      "................",
      "................",
      "..bbbbbbbbbbbb..",
      "..baaaaaaaaaab..",
      "..baaaaabaaaab..",
      "..baaaooooaaab..",
      "..baaoooooOaab..",
      "..baaoyoyoOaab..",
      "..baaooooooaab..",
      "..baaaooooaaab..",
      "..baaoOoOoOaab..",
      "..baoaoaoaoaab..",
      "..bAoAAoAAoAAb..",
      "..bAgAAAAAgAAb..",
      "..bgggAAAggggb..",
      "..bqqqqqqqqqqb..",
      "..kkkkkkkkkkkk..",
      "...kKkkkkkkKk...",
      "...k........k...",
      "...k........k...",
      "...k........k...",
      "..KK........KK..",
      "................",
    ],
  },
  // Un Oublié : silhouette de lumière
  ghost: {
    hip: 14, glow: true,
    pal: { c: "#dff6ff", C: "#a5d8ff", d: "#6aa8d8", e: "#2a4a6a" },
    rows: [
      "................",
      "................",
      ".....cccccc.....",
      "....cccccccc....",
      "....ccCccCcc....",
      "....cceccecC....",
      "....ccccccCC....",
      ".....ccccCC.....",
      "......cCCC......",
      "....cccccccC....",
      "...cccccccccC...",
      "..ccCccccccCCc..",
      "..ccCccccccCCc..",
      "..cCcCcccccCCc..",
      "..c.cCcccccC.c..",
      "....cccccccC....",
      "....ccccccCC....",
      "....cCcccCCd....",
      ".....cccCCd.....",
      ".....dCcCdd.....",
      "......d.d.......",
      "................",
      "................",
      "................",
    ],
  },
};

// La dormeuse, allongée sur un banc (32 x 16)
const SPRITE_DORMEUSE = {
  pal: { k: "#7a4a24", K: "#5a3418", h: "#2a1f3d", H: "#3e2f5c", b: "#e76f51", B: "#c4553a", p: "#264653", z: "#f5efe6", s: "#f2c6a0", S: "#d89c7c", e: "#24182c" },
  rows: [
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "......hhh.......................",
    ".....hHhhhbbbbbbbbbbpppppppzz...",
    ".....hssshbBbbbbbbbbbpppppppzz..",
    ".....hsessbbbbbbbbbbbppppppppz..",
    ".....hsSssbBbbbbbbbbbpppppppp...",
    "...kkkkkkkkkkkkkkkkkkkkkkkkkkkk.",
    "...KKKKKKKKKKKKKKKKKKKKKKKKKKKK.",
    "....k...........k...........k...",
    "....k...........k...........k...",
    "....K...........K...........K...",
    "................................",
  ],
};

/* ---------- Rendu : couleurs, contour automatique, image « respiration » ---------- */
function paintGrid(rows, pal, g, ox) {
  const H = rows.length, Wd = rows[0].length, filled = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const ch = rows[y][x];
    if (ch === "." || ch === " ") continue;
    const col = pal[ch] || SPR_BASE[ch];
    if (!col) continue;
    g.fillStyle = col; g.fillRect(ox + x, y, 1, 1); filled.push(y * Wd + x);
  }
  // Contour : tout pixel vide qui touche un pixel plein (4 voisins)
  const set = new Set(filled);
  g.fillStyle = OUTLINE;
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    if (set.has(y * Wd + x)) continue;
    if ((x > 0 && set.has(y * Wd + x - 1)) || (x < Wd - 1 && set.has(y * Wd + x + 1)) || (y > 0 && set.has((y - 1) * Wd + x)) || (y < H - 1 && set.has((y + 1) * Wd + x))) g.fillRect(ox + x, y, 1, 1);
  }
}
function breatheRows(rows, hip) {          // le haut du corps descend d'un pixel, les jambes restent
  if (hip >= rows.length) return rows.slice();
  return [rows[0].replace(/./g, "."), ...rows.slice(0, hip), ...rows.slice(hip + 1)];
}
// Feuille de 2 images (2 x largeur) pour un personnage
function spriteSheet(def) {
  const rows = def.rows, Wd = rows[0].length, H = rows.length;
  const c = document.createElement("canvas"); c.width = Wd * 2; c.height = H;
  const g = c.getContext("2d"), pal = Object.assign({}, def.pal, def.extra || {});
  paintGrid(rows, pal, g, 0);
  paintGrid(def.still ? rows : breatheRows(rows, def.hip), pal, g, Wd);
  return c;
}
function spriteSingle(def) {
  const rows = def.rows, c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
  paintGrid(rows, def.pal, c.getContext("2d"), 0); return c;
}

/* ---------- Objets dessinés au pinceau ---------- */
function px(g, col, x, y, w = 1, h = 1) { g.fillStyle = col; g.fillRect(x, y, w, h); }
// Horloge murale arrêtée à 16 h 38
function texClock() {
  const c = mkCanvas(15, 15), g = c.getContext("2d");
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const r = Math.hypot(x - 7, y - 7);
    if (r <= 7.4) px(g, r > 6.2 ? "#3b2a12" : r > 5.4 ? "#c8962e" : "#f5efe0", x, y);
  }
  for (const [x, y] of [[7, 2], [12, 7], [7, 12], [2, 7]]) px(g, "#5a4a3a", x, y);
  // aiguille des heures vers 4 h 45, minutes vers 38 min
  px(g, "#1a1220", 8, 8); px(g, "#1a1220", 9, 8); px(g, "#1a1220", 10, 9);
  px(g, "#1a1220", 6, 8); px(g, "#1a1220", 5, 9); px(g, "#1a1220", 5, 10); px(g, "#1a1220", 4, 11);
  px(g, "#c0392b", 7, 7);
  return c;
}
// Plateforme de téléporteur (vue de dessus, en ellipse)
function texPad(on) {
  const c = mkCanvas(30, 16), g = c.getContext("2d");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 30; x++) {
    const dx = (x - 14.5) / 14.5, dy = (y - 7.5) / 7.5, r = Math.hypot(dx, dy);
    if (r > 1) continue;
    let col = r > 0.86 ? "#2a2438" : r > 0.74 ? (on ? "#e8f8ff" : "#8a8698") : r > 0.62 ? "#3a3450" : r > 0.32 ? "#4a4362" : (on ? "#ffffff" : "#5e5872");
    if (r > 0.74 && r <= 0.86 && ((Math.atan2(dy, dx) * 4 / Math.PI + 8) % 1 < 0.35)) col = on ? "#9ff6ff" : "#6a6680";
    px(g, col, x, y);
  }
  return c;
}
// Feuille de catalogue tombée au sol
function texPage() {
  const c = mkCanvas(10, 12), g = c.getContext("2d");
  px(g, "#1a1220", 0, 0, 10, 12); px(g, "#f5ecd6", 1, 1, 8, 10); px(g, "#d9caa6", 7, 1, 2, 2);
  for (let y = 3; y < 10; y += 2) px(g, "#8a7a5a", 2, y, y === 9 ? 3 : 5, 1);
  return c;
}
// Chevalet avec un cadre (le centième tableau)
function texEasel(filled) {
  const c = mkCanvas(24, 34), g = c.getContext("2d");
  px(g, "#5a3418", 4, 10, 2, 24); px(g, "#5a3418", 18, 10, 2, 24); px(g, "#7a4a24", 11, 4, 2, 30);
  px(g, "#7a4a24", 3, 24, 18, 2);
  px(g, "#1a1220", 1, 0, 22, 22); px(g, filled ? "#e8b84a" : "#8a7a5a", 2, 1, 20, 20); px(g, filled ? "#fff0a8" : "#a89a7a", 2, 1, 20, 1);
  px(g, "#1a1220", 4, 3, 16, 16); px(g, filled ? "#fffbea" : "#e9dcc0", 5, 4, 14, 14);
  if (filled) { for (let y = 6; y < 17; y += 2) px(g, "#6b5a3a", 7, y, y === 16 ? 6 : 10, 1); }
  else { px(g, "#c9b896", 11, 8, 2, 4); px(g, "#c9b896", 11, 13, 2, 2); }
  return c;
}
// Pupitre avec le registre des visiteurs
function texLectern() {
  const c = mkCanvas(16, 22), g = c.getContext("2d");
  px(g, "#1a1220", 1, 0, 14, 8); px(g, "#f5ecd6", 2, 1, 5, 6); px(g, "#e9dcc0", 9, 1, 5, 6); px(g, "#7a1f2b", 7, 1, 2, 6);
  for (let y = 2; y < 7; y += 2) { px(g, "#8a7a5a", 3, y, 3, 1); px(g, "#8a7a5a", 10, y, 3, 1); }
  px(g, "#1a1220", 5, 8, 6, 14); px(g, "#7a4a24", 6, 8, 4, 13); px(g, "#1a1220", 2, 19, 12, 3); px(g, "#5a3418", 3, 19, 10, 2);
  return c;
}
// Socle du cœur de Mnémosyne
function texPedestal() {
  const c = mkCanvas(22, 20), g = c.getContext("2d");
  px(g, "#1a1220", 2, 0, 18, 20); px(g, "#3a3450", 3, 1, 16, 18); px(g, "#4a4362", 3, 1, 16, 3);
  px(g, "#67e8f9", 6, 8, 10, 1); px(g, "#a5f3fc", 8, 11, 6, 1); px(g, "#67e8f9", 6, 14, 10, 1);
  px(g, "#1a1220", 0, 17, 22, 3); px(g, "#2a2438", 1, 17, 20, 2);
  return c;
}
// Escalier qui descend sous le tapis
function texStairs() {
  const c = mkCanvas(32, 28), g = c.getContext("2d");
  px(g, "#1a1220", 0, 0, 32, 28);
  for (let i = 0; i < 6; i++) { const y = 2 + i * 4, sh = 120 - i * 18; px(g, `rgb(${sh},${sh - 14},${sh - 24})`, 2 + i, y, 28 - 2 * i, 3); px(g, "#0a0710", 2 + i, y + 3, 28 - 2 * i, 1); }
  px(g, "#c8962e", 0, 0, 32, 1); px(g, "#c8962e", 0, 0, 1, 28); px(g, "#c8962e", 31, 0, 1, 28);
  return c;
}
// Toile couverte d'un drap (réserves)
function texCovered(emoji, color) {
  const c = mkCanvas(PT.w, PT.h), g = c.getContext("2d");
  px(g, "#2e1d06", 0, 0, PT.w, PT.h); px(g, "#8a6a2a", 1, 1, PT.w - 2, PT.h - 2); px(g, "#2e1d06", 3, 3, PT.w - 6, PT.h - 6);
  px(g, color || "#3a3450", 4, 4, PT.w - 8, PT.h - 8);
  if (emoji) {
    const t = mkCanvas(14, 14), tg = t.getContext("2d");
    tg.font = "12px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"; tg.textAlign = "center"; tg.textBaseline = "middle"; tg.fillText(emoji, 7, 8);
    g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, 14, 14, 11, 6, 14, 14);
  }
  // drap blanc à moitié tiré, en coin
  g.fillStyle = "rgba(240,234,220,.92)"; g.beginPath(); g.moveTo(4, 4); g.lineTo(18, 4); g.lineTo(4, 16); g.closePath(); g.fill();
  px(g, "#c9c2b0", 4, 15, 2, 1); px(g, "#c9c2b0", 16, 4, 2, 1);
  return c;
}
