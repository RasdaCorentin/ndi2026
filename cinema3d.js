"use strict";
// Salle de cinéma du souvenir : scène 3D (Three.js) ou, à défaut, projection 2D.
// Le film du souvenir est dessiné dans un canvas 2D qui sert de texture à l'écran 3D.

const MEM_W = 1024, MEM_H = 576;
const memCanvas = document.createElement("canvas");
memCanvas.width = MEM_W; memCanvas.height = MEM_H;
// Canvas accéléré (par défaut) : mesuré, c'est nettement le plus rapide pour l'envoyer ensuite vers la texture 3D
// (un canvas « logiciel » willReadFrequently coûte ~15 ms par envoi au lieu de ~2 ms)
const mg = memCanvas.getContext("2d");

const CURT = REDUCED ? 0.3 : 1.8;   // ouverture des rideaux
const LEAD = REDUCED ? 0 : 2.4;     // compte à rebours de pellicule
const HOLD = 3.2;                    // pause une fois le texte affiché
const OUTRO = 1.3;                   // plongée dans l'écran
const CPS = 40;                      // caractères tapés par seconde

// Police emoji partagée (fallback quand la photo manque)
const EMOJI_FONT = "\"Segoe UI Emoji\",\"Apple Color Emoji\",\"Noto Color Emoji\",sans-serif";

function wrapText(g, text, x, y, maxW, lh) {
  const words = text.split(" "); let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = test;
  }
  if (line) g.fillText(line, x, y);
  return y + lh;
}

function drawLeader(g, t) {
  const n = 3 - Math.floor(t / 0.8), f = (t % 0.8) / 0.8;
  g.fillStyle = "#d9c9a3"; g.fillRect(0, 0, MEM_W, MEM_H);
  g.fillStyle = "#b9a57c"; g.beginPath(); g.moveTo(512, 288);
  g.arc(512, 288, 420, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.fill();
  g.strokeStyle = "#2b2116"; g.lineWidth = 4;
  g.beginPath(); g.arc(512, 288, 200, 0, 6.283); g.stroke();
  g.beginPath(); g.arc(512, 288, 230, 0, 6.283); g.stroke();
  g.beginPath(); g.moveTo(0, 288); g.lineTo(MEM_W, 288); g.moveTo(512, 0); g.lineTo(512, MEM_H); g.stroke();
  g.fillStyle = "#2b2116"; g.font = "800 230px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(Math.max(1, n), 512, 300); g.textBaseline = "alphabetic";
}

// Film « documentaire » : la vraie photo en Ken Burns, qui reprend ses couleurs à mesure que le souvenir revient.
// Les calques (fond flou, photo couleur, photo sépia) sont préparés une seule fois par souvenir.
const DOC = { p: null, bg: null, col: null, sep: null, cover: false };
function prepareDoc(p) {
  if (DOC.p === p) return;
  DOC.p = p;
  const im = PhotoImg[p.id];
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  DOC.bg = mk(MEM_W, MEM_H);
  const bg = DOC.bg.getContext("2d");
  bg.fillStyle = "#120d08"; bg.fillRect(0, 0, MEM_W, MEM_H);
  if (!im) { DOC.col = DOC.sep = null; return; }
  const ar = im.width / im.height;
  DOC.cover = ar > 1.25;
  const k = Math.max(MEM_W / im.width, MEM_H / im.height);
  bg.filter = "blur(22px) brightness(.45) saturate(.7)";
  bg.drawImage(im, (MEM_W - im.width * k) / 2 - 30, (MEM_H - im.height * k) / 2 - 30, im.width * k + 60, im.height * k + 60);
  bg.filter = "none";
  // Photo nette, cadrée plein écran (paysage) ou entière sur fond flou (portrait, logo)
  const fk = DOC.cover ? k : Math.min((MEM_W - 120) / im.width, (MEM_H - 150) / im.height);
  const fw = Math.round(im.width * fk), fh = Math.round(im.height * fk);
  DOC.col = mk(fw, fh); DOC.col.getContext("2d").drawImage(im, 0, 0, fw, fh);
  DOC.sep = mk(fw, fh);
  const sg = DOC.sep.getContext("2d"); sg.filter = "grayscale(1) sepia(.75) contrast(1.1) brightness(.92)"; sg.drawImage(im, 0, 0, fw, fh); sg.filter = "none";
}
const BAR = 46;   // bandes noires « cinémascope »
function emojiCard(g, p) {
  g.fillStyle = "#0e0c14"; g.fillRect(0, 0, MEM_W, MEM_H);
  const grd = g.createRadialGradient(MEM_W/2, MEM_H/2, 80, MEM_W/2, MEM_H/2, 420);
  grd.addColorStop(0, "rgba(250,204,21,.12)"); grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd; g.fillRect(0, 0, MEM_W, MEM_H);
  g.font = `220px ${EMOJI_FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(p.emoji || p.room?.emoji || "🖼️", MEM_W / 2, MEM_H / 2 - 20);
  g.font = "700 28px system-ui"; g.fillStyle = "#fffbea";
  g.fillText(p.title || "", MEM_W / 2, MEM_H / 2 + 160);
}

function drawMemory(g, p, mt, full) {
  prepareDoc(p);
  g.drawImage(DOC.bg, 0, 0);
  if (!DOC.col) emojiCard(g, p);
  if (DOC.col) {
    const z = REDUCED ? 1.04 : 1.02 + Math.min(mt, 18) * 0.009, dir = p.id % 2 ? 1 : -1;
    const w = DOC.col.width * z, h = DOC.col.height * z;
    const x = (MEM_W - w) / 2 + (REDUCED ? 0 : dir * (Math.min(mt, 18) * 3 - 27)), y = (MEM_H - h) / 2 + (DOC.cover ? 0 : 8);
    const a0 = Math.min(1, mt / 1.2), ac = a0 * Math.max(0, Math.min(1, (mt - 1) / 2.6));   // la couleur revient
    g.globalAlpha = a0;
    if (!DOC.cover) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x + 8, y + 10, w, h); }
    if (ac < 1) g.drawImage(DOC.sep, x, y, w, h);        // inutile une fois la couleur revenue : la photo couleur le recouvre
    g.globalAlpha = ac;
    if (ac > 0) g.drawImage(DOC.col, x, y, w, h);
    g.globalAlpha = 1;
  }
  // Bandes noires, carton de titre
  g.fillStyle = "#000"; g.fillRect(0, 0, MEM_W, BAR); g.fillRect(0, MEM_H - BAR, MEM_W, BAR);
  g.textAlign = "left";
  g.fillStyle = "#a89a80"; g.font = "600 15px system-ui";
  g.fillText(`ARCHIVES DU MUSÉE 2046  ·  ${p.room.name.toUpperCase()}`, 28, 29);
  const a = Math.max(0, Math.min(1, (mt - 0.7) / 0.6)), sx = (1 - a) * -30;
  if (a > 0) {
    g.globalAlpha = a;
    g.fillStyle = TITLE_GRD; g.fillRect(0, BAR + 18, 640, 104);
    g.fillStyle = "#facc15"; g.fillRect(28 + sx, BAR + 30, 4, 80);
    g.font = "800 50px system-ui"; g.fillText(p.year, 44 + sx, BAR + 72);
    g.fillStyle = "#fff"; g.font = "700 26px system-ui"; wrapText(g, p.title, 44 + sx, BAR + 104, 560, 30);
    g.globalAlpha = 1;
  }
  // Sous-titres (texte du tableau, tapé pendant que le narrateur le lit)
  const n = Math.max(0, Math.min(p.text.length, Math.floor((mt - 0.8) * CPS)));
  if (n > 0) {
    g.font = "500 23px system-ui"; g.textAlign = "center";
    const lines = [], words = p.text.slice(0, n).split(" "); let line = "";
    for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > 860 && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    const show = lines.slice(-4), y0 = MEM_H - BAR - 18 - (show.length - 1) * 30;
    show.forEach((l, i) => {
      g.lineWidth = 5; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText(l, MEM_W / 2, y0 + i * 30);
      g.fillStyle = "#fffbea"; g.fillText(l, MEM_W / 2, y0 + i * 30);
    });
  }
  // Crédits de la photo, aide
  g.font = "13px system-ui"; g.fillStyle = "#8f8676"; g.textAlign = "left";
  const ph = p.photo;
  if (ph) g.fillText(`Photo : ${(ph.author || "Wikimedia Commons").slice(0, 70)} · ${ph.license || ""} · Wikimedia Commons`, 28, MEM_H - 17);
  g.textAlign = "right"; g.fillStyle = "#cbb89a"; g.font = "15px system-ui";
  g.fillText(full ? "▶ Espace : revenir au musée" : "Espace : accélérer", MEM_W - 28, MEM_H - 17);
}

/* ---------- Narrateur (synthèse vocale du navigateur, en français) ---------- */
// Pour une voix la moins « robot » possible : on classe les voix françaises disponibles et on prend la plus naturelle
// (voix neuronales d'Edge, voix Google, voix Premium d'Apple, puis seulement les voix système), et on lit phrase par phrase.
const Voice = {
  speaking: false, until: 0, gen: 0,
  score(v) {
    const n = v.name || "";
    return (/natural|neural|online/i.test(n) ? 100 : 0) + (/google/i.test(n) ? 80 : 0) + (/premium|enhanced|siri/i.test(n) ? 70 : 0)
      + (/am[ée]lie|thomas|audrey|aur[ée]lie|marie|denise|henri|vivienne|eloise|remy/i.test(n) ? 15 : 0)
      + (/^fr[-_]fr/i.test(v.lang || "") ? 10 : 0) + (v.localService === false ? 5 : 0);
  },
  pick() {
    const list = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^fr/i.test(v.lang || ""));
    return list.sort((a, b) => this.score(b) - this.score(a))[0] || null;   // pas de voix française : on se tait
  },
  // Ce qui se lit mal à voix haute
  clean(s) { return s.replace(/°C/g, " degrés").replace(/km\/h/g, " kilomètres-heure").replace(/[«»"]/g, "").replace(/\s+/g, " ").trim(); },
  say(text, now) {
    this.stop();
    const S = window.speechSynthesis;
    if (!S || !Sound.on || !PR.voice) return;
    const v = this.pick(); if (!v) return;
    const parts = (text.match(/[^.!?…]+(?:[.!?…]+[»"]?|$)/g) || [text]).map(s => this.clean(s)).filter(Boolean);
    const gen = ++this.gen;
    try {
      this.speaking = true; this.until = now + text.length / 11 + parts.length * 0.5 + 3;   // garde-fou si la fin n'est jamais signalée
      parts.forEach((s, i) => {
        const u = new SpeechSynthesisUtterance(s);
        u.voice = v; u.lang = v.lang; u.volume = 1; u.pitch = 1;
        u.rate = v.localService ? 0.93 : 0.97;      // les voix système, plus raides, gagnent à être un peu ralenties
        u.onerror = () => { if (gen === this.gen) this.speaking = false; };
        if (i === parts.length - 1) u.onend = () => { if (gen === this.gen) this.speaking = false; };
        S.speak(u);
      });
    } catch (e) { this.speaking = false; }
  },
  stop() { this.gen++; this.speaking = false; try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* rien */ } },
};
// Dégradés du film, créés une seule fois (et non à chaque image)
const TITLE_GRD = mg.createLinearGradient(0, 0, 640, 0);
TITLE_GRD.addColorStop(0, "rgba(0,0,0,.72)"); TITLE_GRD.addColorStop(1, "rgba(0,0,0,0)");
const VIGNETTE = mg.createRadialGradient(512, 288, 200, 512, 288, 640);
VIGNETTE.addColorStop(0, "rgba(0,0,0,0)"); VIGNETTE.addColorStop(1, "rgba(0,0,0,.65)");
function filmFx(g) {
  g.fillStyle = VIGNETTE; g.fillRect(0, 0, MEM_W, MEM_H);
  if (REDUCED) return;
  for (let i = 0; i < 220; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.12)"; g.fillRect(Math.random() * MEM_W, Math.random() * MEM_H, 2, 2); }
  if (Math.random() < 0.35) { g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(Math.random() * MEM_W, 0, 1.5, MEM_H); }
  g.fillStyle = `rgba(255,245,220,${(Math.random() * 0.05).toFixed(3)})`; g.fillRect(0, 0, MEM_W, MEM_H);
}

const Cinema = {
  active: false, p: null, t: 0, done: null, outroAt: 0, use3D: false, built: false, audio: null,

  textEnd() { return CURT + LEAD + 0.8 + this.p.text.length / CPS; },
  // Fin du film : le temps de lire le texte (environ 16 caractères par seconde), et au moins une pause après la frappe
  holdEnd() { return Math.max(this.textEnd() + HOLD, CURT + LEAD + 0.8 + this.p.text.length / 16 + 1.5); },
  start(p, done) {
    this.p = p; this.done = done; this.t = 0; this.outroAt = 0; this.active = true; this.spoke = false; this.skipped = false; Voice.stop();
    this.ema = 0; this.slowT = 0;
    this.use3D = !!window.THREE && this.build();
    document.getElementById("live").textContent = `Souvenir : ${p.year}, ${p.title}. ${p.text}`;
    if (this.use3D) {
      this.screenLight.color.set(p.room.color).lerp(new THREE.Color(0xffffff), 0.5);
      this.canvas.style.display = "block"; this.resize();
    } else {
      const box = document.getElementById("cinema2d"); box.style.display = "flex";
      if (!box.contains(memCanvas)) box.appendChild(memCanvas);
    }
    this.startAudio();
    this.last = performance.now();
    requestAnimationFrame(n => this.tick(n));
  },
  skip() {
    if (!this.active || this.outroAt) return;
    this.skipped = true;
    const film = CURT + LEAD;
    if (this.t < film) this.t = film;
    else if (this.t < this.textEnd()) this.t = this.textEnd();
    else { this.outroAt = this.t; Voice.stop(); }
  },
  finish() {
    this.active = false; this.stopAudio(); Voice.stop();
    if (this.skipped) PR.st.skips++; else PR.st.films++;
    if (this.canvas) this.canvas.style.display = "none";
    document.getElementById("cinema2d").style.display = "none";
    document.getElementById("flash").style.opacity = 0;
    const cb = this.done; this.done = null; cb && cb();
  },
  // Préparation pendant l'accueil : construction de la salle, compilation des shaders, premier envoi de texture.
  // Sans elle, le tout premier film saccade (≈ 400 ms bloquées sur un GPU intégré).
  warm: false, q: 1,
  prewarm() {
    if (this.warm || this.active || !window.THREE) return;
    this.warm = true;
    if (!this.build()) return;
    try {
      const p = paintings.find(x => PhotoImg[x.id]) || paintings[0];
      this.p = p; this.resize();
      drawLeader(mg, 0.4); prepareDoc(p); drawMemory(mg, p, 3, false); filmFx(mg);
      this.tex.needsUpdate = true;
      this.renderer.compile(this.scene, this.camera);
      this.render3D(0, 0);
    } catch (e) { console.warn("Préparation du cinéma impossible", e); }
    this.p = null;
  },
  tick(now) {
    if (!this.active) return;
    const real = now - this.last, dt = Math.min(0.05, real / 1000); this.last = now; this.t += dt;
    // Résolution adaptative : si le GPU ne suit pas (moins de 48 images/s pendant 1,5 s), on baisse la résolution du rendu 3D
    if (this.use3D && real < 250) {
      this.ema = this.ema ? this.ema * 0.93 + real * 0.07 : real;
      this.slowT = this.ema > 21 ? (this.slowT || 0) + real : 0;
      if (this.slowT > 1500 && this.q > 0.55) { this.q = Math.max(0.55, this.q * 0.8); this.slowT = 0; this.ema = 0; this.resize(); }
    }
    const p = this.p, t = this.t, endText = this.textEnd();
    if (!this.outroAt && t > this.holdEnd() && (!Voice.speaking || t > Voice.until)) this.outroAt = t;
    if (!this.spoke && t - CURT >= LEAD) { this.spoke = true; Voice.say(`${p.year}. ${p.title}. ${p.text}`, t); }
    // Le projecteur se fait plus discret pendant que le narrateur parle
    if (this.audio && this.ducked !== Voice.speaking && Sound.ctx) { this.ducked = Voice.speaking; this.audio.out.gain.setTargetAtTime(Voice.speaking ? 0.4 : 1, Sound.ctx.currentTime, 0.3); }
    // Film sur l'écran
    // Film redessiné à 30 images/s (comme une pellicule) pour économiser le processeur
    const ft = t - CURT;
    this.flip = !this.flip;
    if (this.flip) {
    if (ft < LEAD) { if (ft > 0) drawLeader(mg, ft); else { mg.fillStyle = "#000"; mg.fillRect(0, 0, MEM_W, MEM_H); } }
    else drawMemory(mg, p, ft - LEAD, t >= endText);
    filmFx(mg);
    if (this.use3D) this.tex.needsUpdate = true;
    }
    // Sortie : plongée dans l'écran, flash blanc
    let o = 0;
    if (this.outroAt) {
      o = Math.min(1, (t - this.outroAt) / OUTRO);
      document.getElementById("flash").style.opacity = Math.max(0, (o - 0.45) / 0.55);
      if (o >= 1) { this.finish(); return; }
    }
    if (this.use3D) this.render3D(t, o);
    requestAnimationFrame(n => this.tick(n));
  },

  /* ---------- Scène 3D ---------- */
  build() {
    if (this.built) return true;
    try {
      const T3 = window.THREE;
      this.canvas = document.getElementById("cinema3d");
      const R = this.renderer = new T3.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: "high-performance" });
      R.setPixelRatio(1);
      const S = this.scene = new T3.Scene();
      S.background = new T3.Color(0x07040a); S.fog = new T3.Fog(0x07040a, 12, 36);
      this.camera = new T3.PerspectiveCamera(55, 1, 0.1, 100);
      const std = c => new T3.MeshLambertMaterial({ color: c });
      const add = (geo, mat, x, y, z) => { const m = new T3.Mesh(geo, mat); m.position.set(x, y, z); S.add(m); return m; };

      add(new T3.PlaneGeometry(22, 32), std(0x2a0c12), 0, 0, 2).rotation.x = -Math.PI / 2;
      add(new T3.PlaneGeometry(22, 32), std(0x12060a), 0, 10, 2).rotation.x = Math.PI / 2;
      const wallMat = std(0x3a0f18);
      add(new T3.PlaneGeometry(32, 10), wallMat, -11, 5, 2).rotation.y = Math.PI / 2;
      add(new T3.PlaneGeometry(32, 10), wallMat, 11, 5, 2).rotation.y = -Math.PI / 2;
      add(new T3.PlaneGeometry(22, 10), wallMat, 0, 5, -13);
      add(new T3.PlaneGeometry(22, 10), wallMat, 0, 5, 17).rotation.y = Math.PI;

      // Écran (texture = film du souvenir) et scène
      this.tex = new T3.CanvasTexture(memCanvas); this.tex.colorSpace = T3.SRGBColorSpace;
      const screenPos = new T3.Vector3(0, 4.6, -12.4);
      add(new T3.PlaneGeometry(12.6, 7.3), new T3.MeshBasicMaterial({ color: 0x000000 }), 0, 4.6, -12.45);
      add(new T3.PlaneGeometry(12, 6.75), new T3.MeshBasicMaterial({ map: this.tex, toneMapped: false }), 0, 4.6, -12.4);
      add(new T3.BoxGeometry(18, 0.9, 2.2), std(0x1a0a0e), 0, 0.45, -11.8);

      // Rideaux plissés
      const cg = new T3.PlaneGeometry(7, 8.6, 48, 1), pos = cg.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 4.2) * 0.18);
      cg.computeVertexNormals();
      const cm = new T3.MeshLambertMaterial({ color: 0x9b1020, side: T3.DoubleSide });
      this.curtL = add(cg, cm, -3.5, 4.9, -12); this.curtR = add(cg, cm, 3.5, 4.9, -12);
      add(new T3.BoxGeometry(20, 1.3, 0.6), cm, 0, 9.3, -12);

      // Gradins et fauteuils (instanciés)
      const ROWS_N = 7, COLS_N = 14, seatMat = std(0x7a1020);
      const cush = new T3.InstancedMesh(new T3.BoxGeometry(0.85, 0.28, 0.75), seatMat, ROWS_N * COLS_N);
      const back = new T3.InstancedMesh(new T3.BoxGeometry(0.85, 0.95, 0.16), seatMat, ROWS_N * COLS_N);
      const d = new T3.Object3D(); let k = 0;
      for (let i = 0; i < ROWS_N; i++) {
        const z = -5.5 + i * 1.9, base = i * 0.24;
        add(new T3.BoxGeometry(20, base + 0.02, 1.9), std(0x220a10), 0, base / 2, z);
        for (let j = 0; j < COLS_N; j++) {
          const x = (j - (COLS_N - 1) / 2) * 1.05, zz = z + x * x * 0.015;
          d.rotation.set(0, x * 0.025, 0);
          d.position.set(x, base + 0.45, zz); d.updateMatrix(); cush.setMatrixAt(k, d.matrix);
          d.position.set(x, base + 0.95, zz + 0.38); d.updateMatrix(); back.setMatrixAt(k, d.matrix);
          k++;
        }
      }
      S.add(cush, back);
      // Quelques spectateurs silhouettes
      const sil = new T3.MeshLambertMaterial({ color: 0x050307 });
      [[2, 2], [2, 11], [4, 1], [4, 12], [6, 3], [6, 10]].forEach(([i, j]) => {
        const x = (j - 6.5) * 1.05, z = -5.5 + i * 1.9 + x * x * 0.015, base = i * 0.24;
        add(new T3.SphereGeometry(0.22, 12, 10), sil, x, base + 1.75, z + 0.2);
        add(new T3.BoxGeometry(0.7, 0.55, 0.35), sil, x, base + 1.3, z + 0.25);
      });

      // Projecteur, faisceau et poussière
      const projPos = new T3.Vector3(0, 7.2, 16.6);
      add(new T3.BoxGeometry(0.9, 0.6, 1), std(0x111111), projPos.x, projPos.y, projPos.z + 0.3);
      add(new T3.SphereGeometry(0.16, 12, 10), new T3.MeshBasicMaterial({ color: 0xfff1c1 }), projPos.x, projPos.y, projPos.z - 0.2);
      const L = projPos.distanceTo(screenPos);
      // Faisceau : pyramide du projecteur jusqu'aux bords exacts de l'écran (vue de l'extérieur, sans disque sombre)
      const sw = 6, sh = 3.375, bg = new T3.BufferGeometry();
      bg.setAttribute("position", new T3.Float32BufferAttribute([projPos.x, projPos.y, projPos.z, -sw, screenPos.y - sh, screenPos.z, sw, screenPos.y - sh, screenPos.z, sw, screenPos.y + sh, screenPos.z, -sw, screenPos.y + sh, screenPos.z], 3));
      bg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
      this.beam = new T3.Mesh(bg, new T3.MeshBasicMaterial({ color: 0xfff1c1, transparent: true, opacity: 0.07, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false }));
      S.add(this.beam);
      const dir = screenPos.clone().sub(projPos).normalize(), p1 = new T3.Vector3(1, 0, 0), p2 = dir.clone().cross(p1).normalize();
      const N = 500, arr = new Float32Array(N * 3); this.dust0 = [];
      for (let i = 0; i < N; i++) {
        const u = rand(0.05, 1), rr = Math.sqrt(Math.random()) * 5.4 * u, a = rand(0, 6.283);
        const v = projPos.clone().addScaledVector(dir, u * L).addScaledVector(p1, Math.cos(a) * rr).addScaledVector(p2, Math.sin(a) * rr);
        this.dust0.push([v.x, v.y, v.z, rand(0, 6.283)]);
      }
      this.dustGeo = new T3.BufferGeometry(); this.dustGeo.setAttribute("position", new T3.BufferAttribute(arr, 3));
      S.add(new T3.Points(this.dustGeo, new T3.PointsMaterial({ color: 0xfff6d5, size: 0.05, transparent: true, opacity: 0.75, blending: T3.AdditiveBlending, depthWrite: false })));

      // Lumières : écran, appliques murales, ambiance
      S.add(new T3.AmbientLight(0xffffff, 0.2));
      this.hemi = new T3.HemisphereLight(0xffb36b, 0x220a10, 1.2); S.add(this.hemi);
      this.screenLight = new T3.PointLight(0xffffff, 60, 34, 2); this.screenLight.position.set(0, 4.6, -10.5); S.add(this.screenLight);
      // Appliques murales : simples ampoules lumineuses (pas de vraies lumières, trop coûteuses)
      [-6, 0, 6].forEach(z => [-10.7, 10.7].forEach(x => add(new T3.SphereGeometry(0.15, 10, 8), new T3.MeshBasicMaterial({ color: 0xffb36b }), x, 5.5, z)));
      addEventListener("resize", () => this.active && this.use3D && this.resize());
      this.built = true;
      return true;
    } catch (e) {
      console.warn("3D indisponible, projection 2D", e);
      return false;
    }
  },
  resize() {
    const k = Math.min(1, 720 / innerHeight) * this.q;     // rendu plafonné à 720p (moins si le GPU peine), agrandi par le navigateur
    this.renderer.setSize(Math.round(innerWidth * k), Math.round(innerHeight * k), false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  },
  render3D(t, o) {
    const total = this.textEnd() + HOLD, u = Math.min(1, t / total), e = u * u * (3 - 2 * u);
    // Rideaux qui s'ouvrent, lumières qui baissent
    const c = Math.min(1, t / CURT), ce = c * c * (3 - 2 * c);
    this.curtL.position.x = -3.5 - ce * 7; this.curtR.position.x = 3.5 + ce * 7;
    const dim = 1 - Math.min(1, t / (CURT + 0.8)) * 0.8;
    this.hemi.intensity = 1.2 * dim + 0.1;
    this.screenLight.intensity = REDUCED ? 55 : 50 + Math.random() * 12;
    this.beam.material.opacity = REDUCED ? 0.07 : 0.06 + Math.random() * 0.015;
    // Caméra : travelling vers l'écran puis plongée dedans
    const cam3 = this.camera;
    let x = REDUCED ? 0 : Math.sin(t * 0.5) * 0.15, y = 3.4 - e * 0.4, z = 13 - e * 9;
    if (o > 0) { const oe = o * o; x *= 1 - oe; y += (4.6 - y) * oe; z += (-9.8 - z) * oe; cam3.fov = 55 - oe * 15; }
    else cam3.fov = 55;
    cam3.position.set(x, y, z); cam3.lookAt(0, 4.6, -12.4); cam3.updateProjectionMatrix();
    // Poussière qui flotte
    const a = this.dustGeo.attributes.position.array;
    this.dust0.forEach(([dx, dy, dz, ph], i) => {
      a[i * 3] = dx + Math.sin(t * 0.3 + ph) * 0.12; a[i * 3 + 1] = dy + Math.sin(t * 0.21 + ph * 2) * 0.1; a[i * 3 + 2] = dz;
    });
    this.dustGeo.attributes.position.needsUpdate = true;
    this.renderer.render(this.scene, cam3);
  },

  /* ---------- Ambiance sonore : cliquetis du projecteur + nappe ---------- */
  startAudio() {
    const a = Sound.get(); if (!a) return;
    const out = a.createGain(); out.gain.value = 0; out.connect(Sound.master); this.ducked = false;
    out.gain.linearRampToValueAtTime(1, a.currentTime + 1.5);
    const buf = a.createBuffer(1, a.sampleRate, a.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const noise = a.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2200; bp.Q.value = 3;
    const ng = a.createGain(); ng.gain.value = 0.015;
    const lfo = a.createOscillator(); lfo.type = "square"; lfo.frequency.value = 18;
    const lg = a.createGain(); lg.gain.value = 0.012; lfo.connect(lg).connect(ng.gain);
    noise.connect(bp).connect(ng).connect(out);
    const pad = [220, 277.2, 329.6].map(f => {
      const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.value = 0.018;
      o.connect(g).connect(out); o.start(); return o;
    });
    noise.start(); lfo.start();
    this.audio = { out, nodes: [noise, lfo, ...pad] };
  },
  stopAudio() {
    const a = Sound.ctx, au = this.audio; if (!a || !au) return;
    au.out.gain.cancelScheduledValues(a.currentTime);
    au.out.gain.setValueAtTime(au.out.gain.value, a.currentTime);
    au.out.gain.linearRampToValueAtTime(0, a.currentTime + 0.4);
    au.nodes.forEach(n => n.stop(a.currentTime + 0.45));
    this.audio = null;
  },
};
// Les voix de synthèse se chargent en arrière-plan : on les demande dès le départ
try { if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } } catch (e) { /* rien */ }
