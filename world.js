"use strict";
// Monde du Musée 2046 : plan, murs, tableaux, joueur, physique, sauvegarde, son.

/* ---------- Dimensions (vue 2D de 3/4) ---------- */
const RW = 900, RH = 700;          // taille d'une salle
const HH = 240;                    // hauteur d'un couloir (hall)
const T = 22, F = 90;              // épaisseur du dessus d'un mur, hauteur de sa face visible
const DOOR = 70;                   // demi-largeur d'une porte
const PW = 72, PH = 58;            // taille d'un tableau
const WORLD_W = RW * 3, WORLD_H = RH * 3 + HH * 2;
const rowY = r => r * (RH + HH);
const HALLS = [{ y: RH, h: HH, name: "Hall du temps", sub: "2006 → 2046" }, { y: RH * 2 + HH, h: HH, name: "Galerie des souvenirs", sub: "Le temps presse..." }];

const walls = [];      // murs horizontaux avec face : { x, y, w, h }
const sides = [];      // murs verticaux : { x, y, w, h }
const paintings = [];
const rand = (a, b) => a + Math.random() * (b - a);

function hwall(x, y, w, h, doorX) {
  if (doorX == null) { walls.push({ x, y, w, h }); return; }
  walls.push({ x, y, w: doorX - DOOR - x, h });
  walls.push({ x: doorX + DOOR, y, w: x + w - doorX - DOOR, h });
}

function makeCracks() {
  const list = [];
  for (let i = 0; i < 8; i++) {
    let x = rand(-PW / 2, PW / 2), y = rand(-PH / 2, PH / 2);
    const pts = [[x, y]];
    let a = rand(0, Math.PI * 2);
    for (let k = 0; k < 5; k++) {
      a += rand(-0.9, 0.9); x += Math.cos(a) * rand(5, 12); y += Math.sin(a) * rand(5, 12);
      pts.push([Math.max(-PW / 2, Math.min(PW / 2, x)), Math.max(-PH / 2, Math.min(PH / 2, y))]);
    }
    list.push(pts);
  }
  return list;
}

function addPainting(room, item, x, wy) {
  paintings.push({
    id: paintings.length, room, emoji: item[0], year: item[1], title: item[2], text: item[3],
    x, wy, fy: wy + T, cy: wy + T + F / 2 - 6, by: wy + T + F,
    decay: rand(0.12, 0.5), life: rand(1200, 2700), restored: false, lost: false,
    cracks: makeCracks(), glitch: 0, img: null,
  });
}

/* ---------- Construction du plan ---------- */
// Murs extérieurs gauche/droite sur toute la hauteur
sides.push({ x: 0, y: 0, w: T, h: WORLD_H }, { x: WORLD_W - T, y: 0, w: T, h: WORLD_H });

ROOMS.forEach(r => {
  r.x = r.col * RW; r.y = rowY(r.row); r.w = RW; r.h = RH; r.cx = r.x + RW / 2;
  const northDoor = r.row > 0;
  // Mur nord (porte vers le couloir pour les rangées 1 et 2) : ses tableaux regardent la salle
  hwall(r.x, r.y, RW, T + F, northDoor ? r.cx : null);
  // Mur sud : face tournée vers le couloir (enseigne de la salle) sauf pour la dernière rangée
  if (r.row < 2) hwall(r.x, r.y + RH - T, RW, T + F, r.cx);
  else hwall(r.x, r.y + RH - T, RW, T, null);
  // Cloisons entre salles voisines
  if (r.col > 0) sides.push({ x: r.x - T / 2, y: r.y, w: T, h: RH });

  // Emplacements des tableaux : mur nord, puis cimaises (murs d'exposition) au milieu
  const n = r.items.length;
  const northSlots = northDoor ? [-160, 160, -265, 265, -370, 370] : null;
  const maxNorth = northDoor ? 6 : 7;
  const kN = Math.min(n, maxNorth);
  const offs = northDoor ? northSlots.slice(0, kN).sort((a, b) => a - b)
                         : Array.from({ length: kN }, (_, i) => (i - (kN - 1) / 2) * 110);
  let idx = 0;
  offs.forEach(o => addPainting(r, r.items[idx++], r.cx + o, r.y));

  const rest = n - kN;
  if (rest > 0) {
    const cims = Math.ceil(rest / 6);
    const ys = cims === 1 ? [r.y + 330] : [r.y + 262, r.y + 480];
    const per = Math.ceil(rest / cims);
    ys.forEach((cy, ci) => {
      const k = Math.min(per, n - idx);
      if (k <= 0) return;
      const w = k * 110 + 30;
      walls.push({ x: r.cx - w / 2, y: cy, w, h: T + F, cim: true });
      for (let i = 0; i < k; i++) addPainting(r, r.items[idx++], r.cx + (i - (k - 1) / 2) * 110, cy);
    });
  }
});
const TOTAL = paintings.length;

/* ---------- État du jeu ---------- */
const G = { mode: "presse", state: "intro", t: 0 };
const START = { x: WORLD_W / 2, y: RH + F + 75 };
const player = { x: START.x, y: START.y, r: 14, dir: "down", walk: 0, moving: false, lying: 0 };
const cam = { x: player.x, y: player.y, s: 1 };
const view = { W: innerWidth, H: innerHeight, dpr: 1 };
const keys = new Set();
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
let target = null, pendingP = null, nearP = null, push = 0, currentRoom = null;

const roomAt = (x, y) => ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || null;
const hallAt = y => HALLS.find(h => y >= h.y && y < h.y + h.h) || null;
const toWorld = (sx, sy) => ({ x: (sx - view.W / 2) / cam.s + cam.x, y: (sy - view.H / 2) / cam.s + cam.y });
const standPoint = p => ({ x: p.x, y: p.by + player.r + 4 });
const stats = () => {
  let saved = 0, lost = 0, danger = 0;
  for (const p of paintings) { if (p.restored) saved++; else if (p.lost) lost++; else if (p.decay > 0.75) danger++; }
  return { saved, lost, danger, left: TOTAL - saved - lost };
};

/* ---------- Physique ---------- */
function hitRect(x, y, r, w) {
  const cx = Math.max(w.x, Math.min(x, w.x + w.w)), cy = Math.max(w.y, Math.min(y, w.y + w.h));
  return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
}
function blocked(x, y) {
  if (x < T || x > WORLD_W - T || y < 0 || y > WORLD_H) return true;
  for (const w of walls) if (hitRect(x, y, player.r, w)) return true;
  for (const w of sides) if (hitRect(x, y, player.r, w)) return true;
  return false;
}
function findNear() {
  let best = null, bd = 1e9;
  for (const p of paintings) {
    const dx = Math.abs(player.x - p.x), dy = player.y - p.by;
    if (dx < 46 && dy > 0 && dy < 62 && dx + dy < bd) { bd = dx + dy; best = p; }
  }
  return best;
}

// Déplacement + détection du tableau proche + « entrer dedans » en poussant contre lui
function updateWorld(dt) {
  let dx = 0, dy = 0;
  keys.forEach(k => { const m = MOVE[k]; if (m) { dx += m[0]; dy += m[1]; } });
  if (!dx && !dy && target) {
    const tx = target.x - player.x, ty = target.y - player.y, d = Math.hypot(tx, ty);
    if (d < 6) {
      target = null;
      if (pendingP) { const p = pendingP; pendingP = null; if (!p.lost) { player.dir = "up"; startMemory(p); return; } }
    } else { dx = tx / d; dy = ty / d; }
  }
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len) {
    dx /= len; dy /= len;
    player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }
  const sp = keys.has("Shift") ? 400 : 240;
  const nx = player.x + dx * sp * dt, ny = player.y + dy * sp * dt;
  let bx = false, by = false;
  if (!blocked(nx, player.y)) player.x = nx; else bx = !!dx;
  if (!blocked(player.x, ny)) player.y = ny; else by = !!dy;
  if (target && len && (bx || !dx) && (by || !dy)) { target = null; pendingP = null; }
  if (player.moving) player.walk += dt * 11;

  nearP = findNear();
  if (nearP && !nearP.lost && dy < -0.5 && by) {
    push += dt;
    if (push > 0.35) { push = 0; startMemory(nearP); return; }
  } else push = 0;

  // Les souvenirs s'effacent avec le temps
  for (const p of paintings) {
    if (p.restored || p.lost) continue;
    p.decay += dt / p.life;
    if (G.mode === "calme") p.decay = Math.min(p.decay, 0.9);
    else if (p.decay >= 1) { p.decay = 1; p.lost = true; onLost(p); }
    if (p.decay > 0.55 && Math.random() < p.decay * 0.01) p.glitch = 0.15;
    if (p.glitch > 0) p.glitch -= dt;
  }
}

/* ---------- Sauvegarde ---------- */
const SAVE_KEY = "musee2046-v2";
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      mode: G.mode, p: paintings.map(p => [Math.round(p.decay * 1000) / 1000, p.restored ? 1 : 0, p.lost ? 1 : 0]),
    }));
  } catch (e) { /* stockage indisponible */ }
}
function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!s || !Array.isArray(s.p) || s.p.length !== TOTAL) return false;
    G.mode = s.mode === "calme" ? "calme" : "presse";
    s.p.forEach(([d, r, l], i) => { const p = paintings[i]; p.decay = d; p.restored = !!r; p.lost = !!l; });
    return true;
  } catch (e) { return false; }
}
function resetGame() {
  paintings.forEach(p => { p.decay = rand(0.12, 0.5); p.restored = false; p.lost = false; });
  player.x = START.x; player.y = START.y; target = null; pendingP = null;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ }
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
};
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
