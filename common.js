"use strict";
// Socle commun : état du jeu, tableaux (avec leur photo), usure des souvenirs, sauvegarde, son.

const rand = (a, b) => a + Math.random() * (b - a);
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const shortName = r => r.name.split(" : ")[1];

// Ordre de visite des salles (le parcours fait le tour du grand hall, la salle d'honneur à la fin)
const ROOM_ORDER = ["sante", "espace", "energie", "technologie", "informatique", "aventures", "insolite", "scandales", "nuit"];
ROOMS.sort((a, b) => ROOM_ORDER.indexOf(a.id) - ROOM_ORDER.indexOf(b.id));

const PHOTOS = window.PHOTOS || {};
const paintings = [];
ROOMS.forEach(r => r.items.forEach(it => paintings.push({
  id: paintings.length, room: r, year: it[1], title: it[2], text: it[3], photo: PHOTOS[it[2]] || null,
  decay: rand(0.06, 0.4), life: rand(1200, 2700), restored: false, lost: false, glitch: 0,
})));
const TOTAL = paintings.length;

const G = { mode: "presse", state: "intro" };

const stats = () => {
  let saved = 0, lost = 0, danger = 0;
  for (const p of paintings) { if (p.restored) saved++; else if (p.lost) lost++; else if (p.decay > 0.75) danger++; }
  return { saved, lost, danger, left: TOTAL - saved - lost };
};

// Les souvenirs s'effacent avec le temps (seulement pendant l'exploration)
function updateDecay(dt, onLost) {
  for (const p of paintings) {
    if (p.restored || p.lost) continue;
    p.decay += dt / p.life;
    if (G.mode === "calme") p.decay = Math.min(p.decay, 0.9);
    else if (p.decay >= 1) { p.decay = 1; p.lost = true; onLost(p); }
    if (p.decay > 0.55 && Math.random() < p.decay * 0.006) p.glitch = 0.18;
    if (p.glitch > 0) p.glitch -= dt;
  }
}

/* ---------- Sauvegarde ---------- */
const SAVE_KEY = "musee2046-dessus-v3";
function saveGame(extra) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({
      mode: G.mode,
      p: paintings.map(p => [Math.round(p.decay * 1000) / 1000, p.restored ? 1 : 0, p.lost ? 1 : 0]),
    }, extra || {})));
  } catch (e) { /* stockage indisponible */ }
}
function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!s || !Array.isArray(s.p) || s.p.length !== TOTAL) return null;
    G.mode = s.mode === "calme" ? "calme" : "presse";
    s.p.forEach(([d, r, l], i) => { const p = paintings[i]; p.decay = d; p.restored = !!r; p.lost = !!l; });
    return s;
  } catch (e) { return null; }
}
function resetPaintings() {
  paintings.forEach(p => { p.decay = rand(0.06, 0.4); p.restored = false; p.lost = false; p.glitch = 0; });
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ }
}

/* ---------- Photos : chargées une fois (data URI : marche aussi en file://) ---------- */
const PhotoImg = {};
function loadPhotos() {
  return Promise.all(paintings.filter(p => p.photo).map(p => new Promise(res => {
    const im = new Image(); im.onload = () => { PhotoImg[p.id] = im; res(); }; im.onerror = res; im.src = p.photo.img;
  })));
}

/* ---------- Son (WebAudio, sans fichier) ---------- */
const Sound = {
  on: true, ctx: null,
  get() {
    if (!this.on) return null;
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  beep(freqs, dur = 0.12, type = "sine", vol = 0.06) {
    const a = this.get(); if (!a) return;
    freqs.forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + i * dur;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.6);
      o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur * 1.7);
    });
  },
  // Petit pas feutré
  step() { const a = this.get(); if (!a) return; this.beep([rand(90, 120)], 0.03, "triangle", 0.025); },
};
