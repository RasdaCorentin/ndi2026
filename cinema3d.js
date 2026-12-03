"use strict";
// Salle de cinéma du souvenir : scène 3D (Three.js) ou, à défaut, projection 2D.
// Le film du souvenir est dessiné dans un canvas 2D qui sert de texture à l'écran 3D.

const MEM_W = 1024, MEM_H = 576;
const memCanvas = document.createElement("canvas");
memCanvas.width = MEM_W; memCanvas.height = MEM_H;
const mg = memCanvas.getContext("2d");

const CURT = REDUCED ? 0.3 : 1.8;   // ouverture des rideaux
const LEAD = REDUCED ? 0 : 2.4;     // compte à rebours de pellicule
const HOLD = 3.2;                    // pause une fois le texte affiché
const OUTRO = 1.3;                   // plongée dans l'écran
const CPS = 40;                      // caractères tapés par seconde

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

function drawMemory(g, p, mt, full) {
  const bg = g.createLinearGradient(0, 0, MEM_W, MEM_H);
  bg.addColorStop(0, "#1c140c"); bg.addColorStop(1, "#3a2a18");
  g.fillStyle = bg; g.fillRect(0, 0, MEM_W, MEM_H);
  g.globalAlpha = 0.22; g.fillStyle = p.room.color; g.fillRect(0, 0, MEM_W, MEM_H); g.globalAlpha = 1;
  const halo = g.createRadialGradient(260, 290, 10, 260, 290, 260);
  halo.addColorStop(0, "rgba(255,240,200,.35)"); halo.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = halo; g.fillRect(0, 0, MEM_W, MEM_H);
  // Emoji en « Ken Burns »
  g.save(); g.translate(260, 290 + (REDUCED ? 0 : Math.sin(mt * 1.2) * 8));
  const z = REDUCED ? 1 : 0.9 + Math.min(mt, 12) * 0.025; g.scale(z, z);
  g.globalAlpha = Math.min(1, mt / 0.6);
  g.drawImage(emojiCard(p), -150, -150);
  g.restore();
  // Année, titre, texte tapé
  g.textAlign = "left"; g.globalAlpha = Math.min(1, mt / 0.5);
  g.fillStyle = "#facc15"; g.font = "800 82px system-ui"; g.fillText(p.year, 500, 140);
  g.fillStyle = "#fff"; g.font = "700 36px system-ui";
  const y = wrapText(g, p.title, 500, 196, 480, 42);
  g.globalAlpha = 1;
  const n = Math.max(0, Math.min(p.text.length, Math.floor((mt - 0.8) * CPS)));
  g.fillStyle = "#efe4cf"; g.font = "24px system-ui";
  wrapText(g, p.text.slice(0, n) + (n < p.text.length && Math.floor(mt * 3) % 2 ? "▌" : ""), 500, y + 16, 480, 32);
  g.fillStyle = "#cbb89a"; g.font = "17px system-ui";
  g.fillText("Souvenir de 2046 · " + p.room.name, 24, MEM_H - 22);
  g.textAlign = "right";
  g.fillText(full ? "▶ Espace : revenir au musée" : "Espace : accélérer", MEM_W - 24, MEM_H - 22);
}

let emojiCacheP = null; const emojiCanvas = document.createElement("canvas"); emojiCanvas.width = emojiCanvas.height = 300;
function emojiCard(p) {
  if (emojiCacheP === p) return emojiCanvas;
  const g = emojiCanvas.getContext("2d"); g.clearRect(0, 0, 300, 300); g.filter = "sepia(.35)";
  g.font = "190px " + EMOJI_FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.emoji, 150, 160);
  g.filter = "none"; emojiCacheP = p; return emojiCanvas;
}
function filmFx(g) {
  const vg = g.createRadialGradient(512, 288, 200, 512, 288, 640);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.65)");
  g.fillStyle = vg; g.fillRect(0, 0, MEM_W, MEM_H);
  if (REDUCED) return;
  for (let i = 0; i < 220; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.12)"; g.fillRect(Math.random() * MEM_W, Math.random() * MEM_H, 2, 2); }
  if (Math.random() < 0.35) { g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(Math.random() * MEM_W, 0, 1.5, MEM_H); }
  g.fillStyle = `rgba(255,245,220,${(Math.random() * 0.05).toFixed(3)})`; g.fillRect(0, 0, MEM_W, MEM_H);
}

const Cinema = {
  active: false, p: null, t: 0, done: null, outroAt: 0, use3D: false, built: false, audio: null,

  textEnd() { return CURT + LEAD + 0.8 + this.p.text.length / CPS; },
  start(p, done) {
    this.p = p; this.done = done; this.t = 0; this.outroAt = 0; this.active = true;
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
    const film = CURT + LEAD;
    if (this.t < film) this.t = film;
    else if (this.t < this.textEnd()) this.t = this.textEnd();
    else this.outroAt = this.t;
  },
  finish() {
    this.active = false; this.stopAudio();
    if (this.canvas) this.canvas.style.display = "none";
    document.getElementById("cinema2d").style.display = "none";
    document.getElementById("flash").style.opacity = 0;
    const cb = this.done; this.done = null; cb && cb();
  },
  tick(now) {
    if (!this.active) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    const p = this.p, t = this.t, endText = this.textEnd();
    if (!this.outroAt && t > endText + HOLD) this.outroAt = t;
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
      const R = this.renderer = new T3.WebGLRenderer({ canvas: this.canvas, antialias: true });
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
      [[2, 3], [2, 9], [3, 6], [4, 1], [4, 11], [5, 7], [6, 4]].forEach(([i, j]) => {
        const x = (j - 6.5) * 1.05, z = -5.5 + i * 1.9 + x * x * 0.015, base = i * 0.24;
        add(new T3.SphereGeometry(0.22, 12, 10), sil, x, base + 1.75, z + 0.2);
        add(new T3.BoxGeometry(0.7, 0.55, 0.35), sil, x, base + 1.3, z + 0.25);
      });

      // Projecteur, faisceau et poussière
      const projPos = new T3.Vector3(0, 7.2, 16.6);
      add(new T3.BoxGeometry(0.9, 0.6, 1), std(0x111111), projPos.x, projPos.y, projPos.z + 0.3);
      add(new T3.SphereGeometry(0.16, 12, 10), new T3.MeshBasicMaterial({ color: 0xfff1c1 }), projPos.x, projPos.y, projPos.z - 0.2);
      const L = projPos.distanceTo(screenPos);
      const bg = new T3.ConeGeometry(6, L, 40, 1, true); bg.translate(0, -L / 2, 0); bg.rotateX(-Math.PI / 2);
      this.beam = new T3.Mesh(bg, new T3.MeshBasicMaterial({ color: 0xfff1c1, transparent: true, opacity: 0.07, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide }));
      this.beam.position.copy(projPos); this.beam.lookAt(screenPos); S.add(this.beam);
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
    this.renderer.setSize(innerWidth, innerHeight, false);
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
    const out = a.createGain(); out.gain.value = 0; out.connect(a.destination);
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
