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

// État du monde pour la visite en cours : quêtes, téléporteurs, secrets découverts, salles visitées.
const W_DEFAULT = () => ({
  f: {},                       // drapeaux : eyes, eyesHint, stairs, reserves, mur, yannGone, yannStay, mnemoEnd…
  q: { clock: 0, pages: 0, yann: 0, ghost: 0 },   // 0 inconnue, 1 en cours, 2 terminée
  clocks: [0, 0, 0], pages: [0, 0, 0], seen: [], tp: {}, talked: {}, rooms: {},
  t: 0, pos: null, bipLine: 0, tpInfo: 0,
});
let W = W_DEFAULT();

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
    const pl = typeof Game !== "undefined" && Game.player();
    if (pl) W.pos = { x: Math.round(pl.x), y: Math.round(pl.y) };
    localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({
      mode: G.mode,
      p: paintings.map(p => [Math.round(p.decay * 1000) / 1000, p.restored ? 1 : 0, p.lost ? 1 : 0]),
      w: W,
    }, extra || {})));
  } catch (e) { /* stockage indisponible */ }
}
function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!s || !Array.isArray(s.p) || s.p.length !== TOTAL) return null;
    G.mode = s.mode === "calme" ? "calme" : "presse";
    s.p.forEach(([d, r, l], i) => { const p = paintings[i]; p.decay = d; p.restored = !!r; p.lost = !!l; });
    if (s.w) { const d = W_DEFAULT(); W = Object.assign(d, s.w, { f: Object.assign(d.f, s.w.f), q: Object.assign(d.q, s.w.q) }); }
    return s;
  } catch (e) { return null; }
}
function resetPaintings() {
  paintings.forEach(p => { p.decay = rand(0.06, 0.4); p.restored = false; p.lost = false; p.glitch = 0; });
  W = W_DEFAULT();
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ }
}

/* ---------- Photos : chargées une fois (data URI : marche aussi en file://) ---------- */
const PhotoImg = {};
function loadPhotos() {
  return Promise.all(paintings.filter(p => p.photo).map(p => new Promise(res => {
    const im = new Image(); im.onload = () => { PhotoImg[p.id] = im; res(); }; im.onerror = res; im.src = p.photo.img;
  })));
}

const portalStable = () => stats().saved === TOTAL;   // le portail se repère aux souvenirs : il lui faut les 99

/* ---------- Son (WebAudio, sans fichier) ---------- */
// Tous les sons passent par un volume général (master) : la touche M coupe tout, même les sons déjà lancés.
const Sound = {
  on: true, ctx: null, master: null, _noise: null, _echo: null, foot: false,
  get() {
    if (!this.on) return null;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      }
    } catch (e) { return null; }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  setOn(v) {
    this.on = v;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, 0.05);
    if (v) this.get();
  },
  beep(freqs, dur = 0.12, type = "sine", vol = 0.06) {
    const a = this.get(); if (!a) return;
    freqs.forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + i * dur;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.6);
      o.connect(g).connect(this.master); o.start(t0); o.stop(t0 + dur * 1.7);
    });
  },
  // Deux secondes de bruit blanc, base de tous les bruitages
  noise() {
    const a = this.ctx;
    if (!this._noise) {
      const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this._noise = b;
    }
    return this._noise;
  },
  // Rafale de bruit filtré (pas, froissements, souffles, grondements)
  burst({ t = 0, dur = 0.08, type = "bandpass", freq = 1000, freqTo = 0, q = 1, vol = 0.05, attack = 0.004, rate = 1, dest = null }) {
    const a = this.get(); if (!a) return;
    const t0 = a.currentTime + t, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = this.noise(); src.playbackRate.value = rate;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t0);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(dest || this.master);
    src.start(t0, Math.random() * 1.6); src.stop(t0 + dur + 0.05);
  },
  // Petit choc grave (talon, objet posé)
  thud(vol = 0.04, f0 = 110, dur = 0.09, dest = null) {
    const a = this.get(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  // Écho de cave, pour la Salle 0
  echo() {
    if (this._echo) return this._echo;
    const a = this.ctx, inp = a.createGain(), dl = a.createDelay(1), fb = a.createGain(), lp = a.createBiquadFilter();
    dl.delayTime.value = 0.19; fb.gain.value = 0.38; lp.type = "lowpass"; lp.frequency.value = 1400;
    inp.connect(this.master); inp.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.master);
    return (this._echo = inp);
  },
  // Pas : pierre (talon sec + choc), tapis (feutré), Salle 0 (pierre avec écho). On alterne pied gauche et pied droit.
  step(surface = "stone", run = false) {
    const a = this.get(); if (!a) return;
    this.foot = !this.foot;
    const k = this.foot ? 1 : 0.88, v = run ? 1.3 : 1;
    if (surface === "carpet") { this.burst({ dur: 0.08, type: "lowpass", freq: 380 * k, q: 0.6, vol: 0.045 * v, attack: 0.008 }); return; }
    const dest = surface === "echo" ? this.echo() : null;
    this.burst({ dur: 0.04, type: "bandpass", freq: rand(1700, 2300) * k, q: 1.8, vol: 0.028 * v, attack: 0.002, dest });
    this.thud(0.03 * v, 95 * k, 0.07, dest);
  },
  // Glissement du téléporteur : sifflement qui monte et souffle
  whoosh() {
    const a = this.get(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = "sine"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(1800, t + 0.45);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.65);
    this.burst({ dur: 0.7, type: "bandpass", freq: 400, freqTo: 3200, q: 1.1, vol: 0.06, attack: 0.2 });
  },
  // On plonge dans le tableau
  dive() { this.burst({ dur: 0.9, type: "bandpass", freq: 250, freqTo: 2600, q: 0.9, vol: 0.05, attack: 0.6 }); },
  // Feuille ramassée : quelques froissements secs
  rustle() { for (let i = 0; i < 6; i++) this.burst({ t: i * 0.045 + Math.random() * 0.03, dur: 0.05 + Math.random() * 0.05, type: "highpass", freq: rand(2400, 4200), q: 0.7, vol: 0.03 }); },
  // Drap soulevé
  cloth() {
    this.burst({ dur: 0.55, type: "bandpass", freq: 500, freqTo: 2200, q: 0.8, vol: 0.05, attack: 0.18 });
    this.burst({ t: 0.3, dur: 0.4, type: "bandpass", freq: 1800, freqTo: 700, q: 0.8, vol: 0.025, attack: 0.08 });
  },
  // L'horloge : un seul « tic »… et plus rien, elle est arrêtée
  tick() {
    this.burst({ dur: 0.03, type: "bandpass", freq: 3400, q: 7, vol: 0.07, attack: 0.001 });
    this.burst({ dur: 0.05, type: "bandpass", freq: 1300, q: 4, vol: 0.03, attack: 0.001 });
  },
  // L'escalier secret qui s'ouvre
  rumble(dur = 1.8) {
    this.burst({ dur, type: "lowpass", freq: 220, freqTo: 55, q: 1, vol: 0.2, attack: 0.3, rate: 0.5 });
    this.thud(0.08, 70, 0.6);
  },
  // Les paupières qui se ferment (le monde s'assourdit) ou se rouvrent
  eyes(close) { this.burst({ dur: 0.8, type: "lowpass", freq: close ? 1800 : 260, freqTo: close ? 240 : 1800, q: 0.6, vol: 0.04, attack: 0.3 }); },
  // Grésillement d'un tableau qui s'efface
  crackle() { for (let i = 0; i < 3; i++) this.burst({ t: i * 0.03 + Math.random() * 0.02, dur: 0.025, type: "highpass", freq: 4500, q: 0.7, vol: 0.018, attack: 0.001 }); },
};

/* ---------- Ambiance du musée : souffle de la salle, fontaines, portail (sons continus, réglés selon la position) ---------- */
const Ambience = {
  n: null, k: 0, crackT: 0,
  start() {
    const a = Sound.get(); if (!a || this.n) return;
    const bus = a.createGain(), lp = a.createBiquadFilter();
    bus.gain.value = 0; lp.type = "lowpass"; lp.frequency.value = 9000;
    bus.connect(lp).connect(Sound.master);
    const loop = () => { const s = a.createBufferSource(); s.buffer = Sound.noise(); s.loop = true; s.start(0, Math.random() * 1.8); return s; };
    const chain = (src, type, f, q, vol) => { const fl = a.createBiquadFilter(), g = a.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol; src.connect(fl).connect(g).connect(bus); return { fl, g }; };
    // Souffle de la grande salle (ventilation lointaine) et bourdonnement très grave
    const room = loop(); chain(room, "lowpass", 240, 0.5, 0.05);
    const hum = a.createOscillator(); hum.frequency.value = 55; const hg = a.createGain(); hg.gain.value = 0.005; hum.connect(hg).connect(bus); hum.start();
    // Fontaines : bruit passe-bande dont la fréquence tremble (clapotis)
    const wat = loop(), water = chain(wat, "bandpass", 1300, 0.9, 0);
    const wl = a.createOscillator(), wlg = a.createGain(); wl.frequency.value = 6.3; wlg.gain.value = 450; wl.connect(wlg).connect(water.fl.frequency); wl.start();
    // Portail : deux dents de scie à peine désaccordées (battement), grésillement, et une note claire quand il est stable
    const p1 = a.createOscillator(), p2 = a.createOscillator(), pf = a.createBiquadFilter(), pg = a.createGain();
    p1.type = p2.type = "sawtooth"; p1.frequency.value = 73.4; p2.frequency.value = 74.6; pf.type = "lowpass"; pf.frequency.value = 420; pg.gain.value = 0;
    p1.connect(pf); p2.connect(pf); pf.connect(pg).connect(bus); p1.start(); p2.start();
    const pc = loop(), crack = chain(pc, "highpass", 3200, 0.7, 0);
    const s1 = a.createOscillator(), s2 = a.createOscillator(), sg = a.createGain();
    s1.frequency.value = 587.3; s2.frequency.value = 880; sg.gain.value = 0; s1.connect(sg); s2.connect(sg); sg.connect(bus); s1.start(); s2.start();
    bus.gain.linearRampToValueAtTime(1, a.currentTime + 2.5);
    this.n = { bus, lp, water: water.g, pg, p2, crack: crack.g, sg };
  },
  // Appelé à chaque image par la boucle de l'interface
  update(dt) {
    if (!Sound.on || !Sound.ctx || !Game.ready) return;
    if (!this.n) { if (G.state !== "intro") this.start(); return; }
    if ((this.k += dt) < 0.06) return;
    this.k = 0;
    const a = Sound.ctx, n = this.n, now = a.currentTime, s = Game.scene, P = s.pos;
    const set = (param, v, tc = 0.15) => param.setTargetAtTime(v, now, tc);
    const live = /^(explore|dialog|menu|wake|zoom)$/.test(G.state) && !(s.cine);
    set(n.bus.gain, live ? (G.state === "explore" ? 1 : 0.6) : 0, 0.4);
    set(n.lp.frequency, 9000 - 8400 * Math.min(1, s.eyes * 1.4), 0.2);   // yeux fermés : tout passe sous l'eau
    const near = (x, y, r) => { const d = Math.hypot(x - P.x, y - P.y); return Math.max(0, 1 - d / r) ** 2; };
    let w = 0;
    for (const [fx, fy] of FOUNTAINS) w = Math.max(w, near(fx * TS + 8, (fy + 1) * TS + 8, 150));
    set(n.water.gain, w * 0.07);
    const pn = near(PORTAL.x, PORTAL.y, 190), stable = s.portalStable;
    set(n.pg.gain, pn * (stable ? 0.018 : 0.03));
    set(n.p2.frequency, stable ? 73.6 : 74.6 + Math.sin(now * 3) * 1.4, 0.1);
    this.crackT -= 0.06;
    let c = 0;
    if (!stable && pn > 0 && this.crackT <= 0 && Math.random() < 0.3) { c = 0.05 * pn; this.crackT = 0.12; }
    set(n.crack.gain, c, 0.02);
    set(n.sg.gain, stable ? pn * 0.012 : 0, 0.3);
  },
};

// Musique d'ambiance pour les fins : nappes d'accords et arpèges, avec un écho (WebAudio, sans fichier)
const Music = {
  timer: 0, out: null,
  play(chords, beat = 2.6, vol = 0.05, arp = true) {
    this.stop();
    const a = Sound.get(); if (!a) return;
    const out = a.createGain(); out.gain.setValueAtTime(0, a.currentTime); out.gain.linearRampToValueAtTime(vol, a.currentTime + 2.5);
    const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2200;
    const dl = a.createDelay(1); dl.delayTime.value = 0.36; const fb = a.createGain(); fb.gain.value = 0.38;
    lp.connect(out); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(out); out.connect(Sound.master);
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const note = (m, t0, dur, type, v) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(0.8, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(lp); o.start(t0); o.stop(t0 + dur + 0.05);
    };
    let i = 0, t = a.currentTime + 0.1;
    const sched = () => {
      while (t < a.currentTime + 4) {
        const ch = chords[i++ % chords.length];
        note(ch[0] - 12, t, beat * 1.1, "triangle", 0.5);
        ch.forEach(m => note(m, t, beat * 1.05, "sine", 0.22));
        if (arp) ch.concat(ch[1] + 12).forEach((m, k) => note(m + 12, t + k * beat / 4, beat / 2, "triangle", 0.09));
        t += beat;
      }
    };
    sched(); this.timer = setInterval(sched, 900); this.out = out;
  },
  stop(fade = 1.5) {
    clearInterval(this.timer); this.timer = 0;
    const a = Sound.ctx, o = this.out; this.out = null;
    if (a && o) { o.gain.cancelScheduledValues(a.currentTime); o.gain.setValueAtTime(o.gain.value, a.currentTime); o.gain.linearRampToValueAtTime(0, a.currentTime + fade); setTimeout(() => o.disconnect(), fade * 1000 + 200); }
  },
};
