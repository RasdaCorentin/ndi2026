"use strict";
// Les six fins du musée et leurs cinématiques (texte en surimpression, ciel d'étoiles, galaxie des souvenirs, labyrinthe).
// Adresse du jeu du labyrinthe, où l'on se perd quand on prend le portail trop tôt
const PORTAL_REDIRECT_URL = "https://julien.folio.re/nuit-info/defi-lasergame/";
//   retour     : le portail stabilisé (99 souvenirs restaurés) ramène vraiment en 2026
//   labyrinthe : le portail instable (il manque des souvenirs) : on se perd en route → jeu du labyrinthe
//   express    : prendre le portail moins d'une minute après être arrivé·e → jeu du labyrinthe
//   oubli      : en mode « Le temps presse », laisser s'effacer un tiers des souvenirs
//   lumiere    : restaurer les 99 souvenirs
//   mnemo      : la vraie fin, au fond de la Salle 0

const Ending = {
  active: false, id: null, mode: "black", t0: 0, gal: null, hurryFn: null, skipAll: false, frameText: "",

  /* ---------- Outils de mise en scène ---------- */
  wait(ms) {
    if (this.skipAll) return Promise.resolve();
    return new Promise(res => { const tm = setTimeout(done, ms); function done() { clearTimeout(tm); if (Ending.hurryFn === done) Ending.hurryFn = null; res(); } this.hurryFn = done; });
  },
  hurry() { if (this.hurryFn) this.hurryFn(); },
  async card(lines, hold = 1600, cls = "") {
    const box = document.getElementById("end-text");
    if (/^(clock|frame|galaxy|maze)$/.test(this.mode) && !/low/.test(cls)) cls += " low";
    if (this.mode === "galaxy" || this.mode === "maze") cls += " veil";
    box.className = cls.trim(); box.innerHTML = "";
    for (const l of lines) {
      const p = document.createElement("p"); p.textContent = l; box.appendChild(p);
      requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("on")));
      document.getElementById("live").textContent = l;
      await this.wait(900 + l.length * 42);
    }
    await this.wait(hold);
    for (const p of box.children) p.classList.remove("on");
    await this.wait(700);
  },
  open(bgOpaque = true) {
    this.active = true; this.skipAll = false; G.state = "ending";
    document.body.classList.add("in-ending");
    const el = document.getElementById("ending");
    el.classList.toggle("clear", !bgOpaque); el.classList.add("open");
    if (bgOpaque) Game.sleep();     // le musée est caché derrière : inutile de le dessiner pendant la fin
    document.getElementById("end-btns").innerHTML = ""; document.getElementById("end-text").innerHTML = "";
    this.resize(); this.t0 = performance.now(); this.last = this.t0;
    const id = ++this.loopId;
    requestAnimationFrame(n => this.loop(n, id));
  },
  loopId: 0,
  close() {
    this.active = false; Music.stop(); Game.wake();
    document.getElementById("ending").classList.remove("open", "clear");
    document.body.classList.remove("in-ending");
    document.getElementById("end-text").innerHTML = ""; document.getElementById("end-btns").innerHTML = "";
  },
  buttons(list) {
    const box = document.getElementById("end-btns"); box.innerHTML = "";
    list.forEach(([label, fn, primary], i) => {
      const b = document.createElement("button"); b.className = "btn" + (primary ? " primary" : ""); b.type = "button"; b.textContent = label;
      b.onclick = () => { this.close(); fn(); };
      box.appendChild(b); if (i === 0) setTimeout(() => b.focus(), 50);
    });
  },
  backToMuseum() { Game.cineEnd(); G.state = "explore"; updateHud(); saveGame(); },
  restartAll() { Game.cineEnd(); restart(); },
  // On part vers le labyrinthe : la visite est sauvegardée, on pourra la reprendre au retour
  redirectToNextGame() { saveGame(); saveProfile(); window.location.assign(PORTAL_REDIRECT_URL); },

  /* ---------- Fond animé ---------- */
  resize() {
    // Résolution plafonnée à environ 1920 x 1200 : sur un écran 4K, un canvas plein écran coûterait 4 fois plus cher, pour rien
    const cv = document.getElementById("end-cv"), dpr = Math.max(0.5, Math.min(2, window.devicePixelRatio || 1, 1920 / innerWidth, 1200 / innerHeight));
    this.mazeLayer = null;
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); this.dpr = dpr;
  },
  loop(now, id) {
    if (!this.active || id !== this.loopId) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const t = (now - this.t0) / 1000, cv = document.getElementById("end-cv"), g = cv.getContext("2d");
    const Wd = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mode === "none") g.clearRect(0, 0, Wd, H);
    else { g.fillStyle = this.mode === "dust" ? "#0b0a0e" : "#04030a"; g.fillRect(0, 0, Wd, H); }
    if (this.mode === "stars" || this.mode === "galaxy" || this.mode === "clock" || this.mode === "frame") this.drawStars(g, Wd, H, t);
    if (this.mode === "dust") this.drawDust(g, Wd, H, t);
    if (this.mode === "galaxy" || this.mode === "frame") this.drawGalaxy(g, Wd, H, t, dt);
    if (this.mode === "clock") this.drawClock(g, Wd, H, t);
    if (this.mode === "frame") this.drawFrame(g, Wd, H, t);
    if (this.mode === "maze") { this.drawStars(g, Wd, H, t); this.drawMaze(g, Wd, H, t); }
    requestAnimationFrame(n => this.loop(n, id));
  },
  // Le chemin du retour, sans repères : un labyrinthe qui se creuse à partir de vous (parcours en profondeur)
  prepMaze() {
    const cv = document.getElementById("end-cv"), cell = Math.round(40 * this.dpr);
    const cols = Math.max(9, Math.floor(cv.width / cell) - 2), rows = Math.max(7, Math.floor(cv.height / cell) - 2);
    const right = [], down = [], seen = [], order = [];
    for (let r = 0; r < rows; r++) { right.push(Array(cols).fill(true)); down.push(Array(cols).fill(true)); seen.push(Array(cols).fill(false)); }
    const sr = rows >> 1, sc = cols >> 1, stack = [[sr, sc]], depth = { [sr * cols + sc]: 0 };
    let far = [sr, sc, 0];
    seen[sr][sc] = true;
    while (stack.length) {
      const [r, c] = stack[stack.length - 1];
      const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && x >= 0 && y < rows && x < cols && !seen[y][x]);
      if (!nb.length) { stack.pop(); continue; }
      const [y, x] = nb[Math.floor(Math.random() * nb.length)];
      if (y === r) order.push({ r, c: Math.min(c, x), d: "r" }); else order.push({ r: Math.min(r, y), c, d: "d" });
      seen[y][x] = true; stack.push([y, x]);
      const dd = depth[y * cols + x] = depth[r * cols + c] + 1;
      if ((y === 0 || x === 0 || y === rows - 1 || x === cols - 1) && dd > far[2]) far = [y, x, dd];
    }
    this.maze = { cell, cols, rows, right, down, order, opened: 0, t0: performance.now(), zoom: 0, start: [sr, sc], exit: far };
  },
  // Murs des cases [r0..r1] x [c0..c1] dans un seul chemin (un seul stroke : pas de double opacité aux jonctions)
  mazePath(g, M, ox, oy, r0, r1, c0, c1) {
    const { cell, cols, rows } = M, [er, ec] = M.exit, done = M.opened >= M.order.length;
    // La sortie : une ouverture dans le mur extérieur, du côté où se trouve la case la plus lointaine
    const side = er === 0 ? "top" : ec === 0 ? "left" : er === rows - 1 ? "bottom" : "right";
    const isExit = (r, c, s) => done && r === er && c === ec && s === side;
    g.beginPath();
    for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++) {
      const x = ox + c * cell, y = oy + r * cell;
      if (r === 0 && !isExit(r, c, "top")) { g.moveTo(x, y); g.lineTo(x + cell, y); }
      if (c === 0 && !isExit(r, c, "left")) { g.moveTo(x, y); g.lineTo(x, y + cell); }
      if (M.right[r][c] && !isExit(r, c, "right")) { g.moveTo(x + cell, y); g.lineTo(x + cell, y + cell); }
      if (M.down[r][c] && !isExit(r, c, "bottom")) { g.moveTo(x, y + cell); g.lineTo(x + cell, y + cell); }
    }
  },
  mazeStroke(g, w) {
    g.lineCap = "square";
    g.strokeStyle = "rgba(192,132,252,.16)"; g.lineWidth = 7 * w; g.stroke();
    g.strokeStyle = "rgba(165,243,252,.6)"; g.lineWidth = 2 * w; g.stroke();
  },
  // Quand un mur tombe, on ne redessine dans le calque que le petit rectangle qui l'entoure (avec ses voisins)
  mazePatch(x0, y0, x1, y1, r, c) {
    const L = this.mazeLayer, M = this.maze; if (!L || L.maze !== M) return;
    const g = L.g, m = Math.ceil(3.5 * this.dpr) + 2;
    const rx = Math.floor(Math.min(x0, x1) - m), ry = Math.floor(Math.min(y0, y1) - m);
    const rw = Math.ceil(Math.max(x0, x1) + m) - rx, rh = Math.ceil(Math.max(y0, y1) + m) - ry;
    g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip(); g.clearRect(rx, ry, rw, rh);
    this.mazePath(g, M, L.ox, L.oy, r - 1, r + 2, c - 1, c + 2); this.mazeStroke(g, this.dpr);
    g.restore();
  },
  // Fait tomber les murs jusqu'au n-ième (le parcours en profondeur les a rangés dans l'ordre où il les a creusés)
  openMaze(n) {
    const M = this.maze, L = this.mazeLayer; if (!M || M.opened >= n) return;
    const cell = M.cell, ox = L ? L.ox : 0, oy = L ? L.oy : 0;
    while (M.opened < n) {
      const e = M.order[M.opened++];
      (e.d === "r" ? M.right : M.down)[e.r][e.c] = false;
      if (e.d === "r") { const x = ox + (e.c + 1) * cell, y = oy + e.r * cell; this.mazePatch(x, y, x, y + cell, e.r, e.c); }
      else { const x = ox + e.c * cell, y = oy + (e.r + 1) * cell; this.mazePatch(x, y, x + cell, y, e.r, e.c); }
    }
    if (M.opened >= M.order.length) {
      // Le labyrinthe est complet : la sortie s'ouvre dans le mur extérieur
      const [er, ec] = M.exit, x = ox + ec * cell, y = oy + er * cell;
      if (er === 0) this.mazePatch(x, y, x + cell, y, er, ec);
      else if (ec === 0) this.mazePatch(x, y, x, y + cell, er, ec);
      else if (er === M.rows - 1) this.mazePatch(x, y + cell, x + cell, y + cell, er, ec);
      else this.mazePatch(x + cell, y, x + cell, y + cell, er, ec);
    }
  },
  drawMaze(g, Wd, H, t) {
    const M = this.maze; if (!M) return;
    const { cell, cols, rows } = M, ox = (Wd - cols * cell) / 2, oy = (H - rows * cell) / 2;
    const cx = ox + (M.start[1] + 0.5) * cell, cy = oy + (M.start[0] + 0.5) * cell, z = 1 + M.zoom * M.zoom * 7;
    const flick = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 3.7);
    // Calque des murs : tracé en entier une seule fois, puis retouché mur par mur (au lieu de ~3 000 segments à chaque image)
    let L = this.mazeLayer;
    if (!L || L.maze !== M || L.cv.width !== Wd || L.cv.height !== H) {
      const cv = L && L.cv.width === Wd && L.cv.height === H ? L.cv : document.createElement("canvas");
      cv.width = Wd; cv.height = H;
      L = this.mazeLayer = { cv, g: cv.getContext("2d"), maze: M, ox, oy };
      this.mazePath(L.g, M, ox, oy, 0, rows - 1, 0, cols - 1); this.mazeStroke(L.g, this.dpr);
    }
    this.openMaze(this.skipAll ? M.order.length : Math.min(M.order.length, Math.floor((performance.now() - M.t0) / 6000 * M.order.length)));
    g.save();
    g.translate(Wd / 2, H / 2); g.scale(z, z); g.translate(-cx, -cy);
    if (z < 1.25) { g.globalAlpha = flick; g.drawImage(L.cv, 0, 0); g.globalAlpha = 1; }
    else {
      // Plongée : traits vectoriels pour qu'ils restent fins, mais seulement les cases visibles à l'écran
      const hw = Wd / 2 / z, hh = H / 2 / z;
      this.mazePath(g, M, ox, oy, Math.floor((cy - hh - oy) / cell) - 1, Math.floor((cy + hh - oy) / cell) + 1, Math.floor((cx - hw - ox) / cell) - 1, Math.floor((cx + hw - ox) / cell) + 1);
      g.globalAlpha = flick; this.mazeStroke(g, this.dpr / z); g.globalAlpha = 1;
    }
    // Vous, au centre ; la sortie, quelque part au bord
    const pulse = 0.6 + 0.4 * Math.sin(t * 4);
    g.fillStyle = `rgba(250,204,21,${pulse.toFixed(3)})`; g.beginPath(); g.arc(cx, cy, cell * 0.18, 0, 6.283); g.fill();
    if (M.opened >= M.order.length) {
      const ex = ox + (M.exit[1] + 0.5) * cell, ey = oy + (M.exit[0] + 0.5) * cell;
      const gr = g.createRadialGradient(ex, ey, 0, ex, ey, cell * 1.6); gr.addColorStop(0, "rgba(103,232,249,.55)"); gr.addColorStop(1, "rgba(103,232,249,0)");
      g.fillStyle = gr; g.fillRect(ex - cell * 2, ey - cell * 2, cell * 4, cell * 4);
      g.fillStyle = "#cffafe"; g.font = `${Math.round(cell * 0.42)}px VT323, monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("2026", ex, ey);
    }
    g.restore();
    if (M.zoom > 0) { g.fillStyle = `rgba(4,3,10,${Math.min(1, M.zoom * 1.15).toFixed(3)})`; g.fillRect(0, 0, Wd, H); }
  },
  stars: null,
  drawStars(g, Wd, H, t) {
    if (!this.stars) this.stars = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + 0.3, Math.random() * 6.28]);
    // Une seule couleur par image, l'éclat de chaque étoile passe par globalAlpha (bien moins cher qu'une couleur texte par étoile)
    const gold = this.gal ? this.gal.gold : 0;
    g.fillStyle = gold > 0 ? `rgb(255,${Math.round(240 - 30 * gold)},${Math.round(220 - 120 * gold)})` : "rgb(220,235,255)";
    for (const [x, y, r, ph] of this.stars) {
      g.globalAlpha = 0.35 + 0.45 * Math.sin(t * 1.3 + ph) ** 2;
      g.fillRect(((x + t * 0.004) % 1) * Wd, y * H, r * this.dpr, r * this.dpr);
    }
    g.globalAlpha = 1;
  },
  drawDust(g, Wd, H, t) {
    if (!this.dust) this.dust = Array.from({ length: 220 }, () => [Math.random(), Math.random(), 0.2 + Math.random() * 0.8, Math.random() * 6.28]);
    for (const d of this.dust) {
      const y = ((d[1] + t * 0.02 * d[2]) % 1) * H, x = d[0] * Wd + Math.sin(t * 0.7 + d[3]) * 14 * this.dpr;
      g.fillStyle = `rgba(150,145,140,${0.15 + 0.25 * d[2]})`; g.fillRect(x, y, 2 * this.dpr, 2 * this.dpr);
    }
  },
  // La galaxie des souvenirs : les 99 photos en spirale ; les années à venir sont des cadres vides
  prepGalaxy() {
    const list = paintings.slice().sort((a, b) => a.year - b.year || a.id - b.id);
    this.gal = { year: 2005, future: 0, fill: 0, converge: 0, gold: 0, rot: 0, items: list.map((p, i) => {
      const a = i * 2.39996, r = 0.12 + 0.88 * Math.sqrt((i + 1) / list.length);
      let th = null; const im = PhotoImg[p.id];
      if (im) { th = mkCanvas(64, 44); const tg = th.getContext("2d"), k = Math.max(64 / im.width, 44 / im.height); tg.drawImage(im, (64 - im.width * k) / 2, (44 - im.height * k) / 2, im.width * k, im.height * k); }
      return { p, a, r, th, pop: 0 };
    }) };
  },
  drawGalaxy(g, Wd, H, t, dt) {
    const G_ = this.gal; if (!G_) return;
    G_.rot += dt * 0.03;
    const cx = Wd / 2, cy = H / 2, R = Math.min(Wd, H) * 0.44, s = this.dpr * Math.min(1.25, Math.max(0.7, Math.min(Wd, H) / this.dpr / 760));
    let fontSet = false;
    for (const it of G_.items) {
      const y = Number(it.p.year), past = y <= 2026;
      const show = past ? (y <= G_.year ? 1 : 0) : G_.future;
      it.pop += ((show ? 1 : 0) - it.pop) * Math.min(1, dt * 4);
      if (it.pop < 0.02) continue;
      const k = 1 - G_.converge, ang = it.a + G_.rot, rr = it.r * R * (0.25 + 0.75 * k) * (0.9 + 0.1 * it.pop);
      const x = cx + Math.cos(ang) * rr * 1.25, yy = cy + Math.sin(ang) * rr * 0.78;
      const w = 34 * s * (0.6 + 0.4 * it.pop) * (0.4 + 0.6 * k), h = w * 0.7;
      g.globalAlpha = it.pop * k;
      if (past || G_.fill > 0) {
        if (it.th) { g.globalAlpha = it.pop * k * (past ? 1 : G_.fill * 0.75); g.drawImage(it.th, x - w / 2, yy - h / 2, w, h); }
        g.globalAlpha = it.pop * k; g.strokeStyle = G_.gold ? "#ffd27a" : past ? "#c8962e" : "#67e8f9"; g.lineWidth = 1.5 * this.dpr; g.strokeRect(x - w / 2, yy - h / 2, w, h);
      } else {
        g.setLineDash([4 * this.dpr, 3 * this.dpr]); g.strokeStyle = "rgba(103,232,249,.8)"; g.lineWidth = 1.2 * this.dpr; g.strokeRect(x - w / 2, yy - h / 2, w, h); g.setLineDash([]);
        if (!fontSet) { fontSet = true; g.font = `${12 * s}px VT323, monospace`; g.textAlign = "center"; g.textBaseline = "middle"; }
        g.fillStyle = "rgba(165,243,252,.7)"; g.fillText(it.p.year, x, yy);
      }
    }
    g.globalAlpha = 1;
    // Compteur des années
    if (G_.year >= 2006 && G_.converge < 0.5) {
      g.textAlign = "center"; g.textBaseline = "middle";
      const big = G_.year > 2026 ? "16:38" : String(G_.year);
      g.font = `${Math.round(64 * s)}px VT323, monospace`;
      g.fillStyle = G_.year > 2026 ? `rgba(240,171,252,${0.75 + 0.25 * Math.sin(t * 6)})` : "rgba(250,204,21,.9)";
      g.globalAlpha = 1 - G_.converge * 2;
      g.fillText(big, cx, cy); g.globalAlpha = 1;
    }
  },
  drawClock(g, Wd, H, t) {
    const s = this.dpr * Math.min(1.6, Math.max(0.8, Math.min(Wd, H) / this.dpr / 600));
    const txt = this.clockText || "16:38";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `${Math.round(120 * s)}px VT323, monospace`;
    g.fillStyle = "#1c1a24"; g.fillText("88:88", Wd / 2, H * 0.36);
    g.shadowColor = "#67e8f9"; g.shadowBlur = 24 * s; g.fillStyle = "#a5f3fc"; g.fillText(txt, Wd / 2, H * 0.36); g.shadowBlur = 0;
  },
  drawFrame(g, Wd, H, t) {
    const s = this.dpr * Math.min(1.5, Math.max(0.75, Math.min(Wd, H) / this.dpr / 640));
    const w = 300 * s, h = 210 * s, x = Wd / 2 - w / 2, y = H * 0.36 - h / 2, gold = this.gal ? this.gal.gold : 0;
    if (gold > 0) { const gr = g.createRadialGradient(Wd / 2, H * 0.36, 0, Wd / 2, H * 0.36, w * (1 + gold)); gr.addColorStop(0, `rgba(255,210,122,${0.35 * gold})`); gr.addColorStop(1, "rgba(255,210,122,0)"); g.fillStyle = gr; g.fillRect(0, 0, Wd, H); }
    g.fillStyle = "#2e1d06"; g.fillRect(x - 14 * s, y - 14 * s, w + 28 * s, h + 28 * s);
    g.fillStyle = gold > 0 ? "#e8b84a" : "#8a6a2a"; g.fillRect(x - 10 * s, y - 10 * s, w + 20 * s, h + 20 * s);
    g.fillStyle = "#2e1d06"; g.fillRect(x - 3 * s, y - 3 * s, w + 6 * s, h + 6 * s);
    g.fillStyle = gold > 0 ? "#fffbea" : "#e9dcc0"; g.fillRect(x, y, w, h);
    g.fillStyle = "#5a4a2a"; g.font = `${15 * s}px VT323, monospace`; g.textAlign = "center"; g.textBaseline = "top";
    g.fillText("n° 100 · 2026", Wd / 2, y + h + 18 * s);
    if (this.frameText) {
      g.fillStyle = "#2b2116"; g.font = `italic ${Math.round(19 * s)}px Georgia, serif`; g.textBaseline = "middle";
      const words = this.frameText.split(" "), lines = []; let line = "";
      for (const wd of words) { const tt = line ? line + " " + wd : wd; if (g.measureText(tt).width > w - 40 * s && line) { lines.push(line); line = wd; } else line = tt; }
      if (line) lines.push(line);
      lines.slice(0, 6).forEach((l, i, arr) => g.fillText(l, Wd / 2, y + h / 2 + (i - (arr.length - 1) / 2) * 26 * s));
    } else {
      g.fillStyle = "rgba(90,74,42,.5)"; g.font = `${Math.round(48 * s)}px VT323, monospace`; g.textBaseline = "middle"; g.fillText("?", Wd / 2, y + h / 2);
    }
  },
  async countYears(from, to, ms) {
    for (let y = from; y <= to; y++) { this.gal.year = y; Sound.beep([300 + (y - from) * 22], 0.05, "triangle", 0.025); await new Promise(r => setTimeout(r, this.skipAll ? 0 : ms)); }
  },
  tween(obj, key, to, ms) {
    return new Promise(res => {
      if (this.skipAll) { obj[key] = to; res(); return; }
      const from = obj[key], t0 = performance.now();
      const step = n => { const u = Math.min(1, (n - t0) / ms), e = u * u * (3 - 2 * u); obj[key] = from + (to - from) * e; if (u < 1 && this.active) requestAnimationFrame(step); else { obj[key] = to; res(); } };
      requestAnimationFrame(step);
    });
  },
  askWish() {
    return new Promise(res => {
      this.skipAll = false;
      const box = document.getElementById("end-input"), inp = document.getElementById("end-wish");
      box.hidden = false; inp.value = PR.wish || ""; setTimeout(() => inp.focus(), 50);
      const done = () => {
        const v = inp.value.replace(/\s+/g, " ").trim().slice(0, 110) || "La nuit où tout a commencé.";
        box.hidden = true; inp.onkeydown = null; document.getElementById("end-ok").onclick = null; res(v);
      };
      inp.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); done(); } };
      document.getElementById("end-ok").onclick = done;
    });
  },

  /* ---------- Les fins ---------- */
  play(id) {
    if (this.active) return;
    this.id = id; Voice.stop(); document.activeElement && document.activeElement.blur();
    const first = Ach.ending(id);
    UI.closeAllOverlays(); document.body.classList.add("in-ending");
    this[id](first);
  },

  // La vraie fin du retour : le portail stabilisé par les 99 souvenirs vous ramène à 16 h 39
  async retour() {
    G.state = "ending";
    await new Promise(r => Game.cinePortal(r, false));
    document.getElementById("flash").style.transition = "opacity .5s"; document.getElementById("flash").style.opacity = 1;
    this.open(); this.mode = "clock"; this.clockText = "16:38";
    Music.play([[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], 2.8, 0.04);
    await this.wait(400); document.getElementById("flash").style.opacity = 0;
    await this.wait(1400); this.clockText = "16:39"; Sound.beep([880], 0.06, "square", 0.03);
    await this.card(["Vous rouvrez les yeux.", "Jeudi 3 décembre 2026, 16 h 39.", "Autour de vous, des écrans s'allument. La Nuit de l'Info commence."]);
    this.mode = "stars";
    await this.card([`${TOTAL} souvenirs sur ${TOTAL}. Pas un ne manquait.`, "Le portail s'est repéré à chacun d'eux. Ils ont été votre chemin du retour."]);
    await this.card(["Ces réussites ne sont pas encore toutes arrivées.", "À vous, Nuitudiants, de les construire."], 1800);
    if (!PR.ends.mnemo) await this.card(["…On raconte qu'il manquait un tableau, dans ce musée.", "Le centième."], 1400, "small");
    this.buttons([["Retourner au musée", () => this.backToMuseum(), true], ["Recommencer la visite", () => this.restartAll()]]);
  },

  // Le portail instable : sans assez de souvenirs pour se repérer, le chemin du retour devient un labyrinthe
  async labyrinthe() {
    G.state = "ending";
    const s = stats();
    await new Promise(r => Game.cinePortal(r, true));
    this.open(); this.mode = "clock"; this.clockText = "16:38";
    Music.play([[50, 53, 57], [49, 52, 56], [47, 50, 54], [46, 49, 53]], 3.2, 0.035, false);
    await this.wait(700);
    for (const txt of ["16:3?", "16:??", "?6:3?", "??:??"]) { this.clockText = txt; Sound.crackle(); await this.wait(260); }
    await this.card(["Le portail vous avale…", "puis hésite."], 900);
    this.prepMaze(); this.mode = "maze";
    await this.card(["Pour retrouver 2026, il se repère aux souvenirs du musée.", `Il lui en fallait ${TOTAL}. Vous lui en avez confié ${s.saved}.`]);
    await this.card(["Sans repères, le chemin du retour n'est plus une ligne droite.", "C'est un labyrinthe."]);
    await this.card(["« On ne se perd que si l'on oublie. »", "C'était écrit sur un mur, dans la salle des pas perdus."], 1400);
    await this.card(["Trouvez la sortie : 2026 est au bout.", "Le musée vous attend. Vos souvenirs y sont gardés."], 1600);
    await this.toMaze();
  },

  async express() {
    G.state = "ending";
    const s = stats();
    await new Promise(r => Game.cinePortal(r, true));
    this.open(); this.mode = "clock"; this.clockText = "16:38";
    await this.wait(900);
    await this.card(["16 h 38 et 52 secondes.", "Vous êtes déjà reparti·e.", "Record du monde de la visite de musée la plus courte."]);
    this.clockText = "??:??"; Sound.crackle();
    await this.wait(500);
    this.prepMaze(); this.mode = "maze";
    await this.card(["Le portail n'a même pas eu le temps de savoir d'où vous veniez.",
      s.saved ? "Avec si peu de souvenirs pour se repérer, il vous lâche en chemin." : "Sans un seul souvenir pour se repérer, il vous lâche en chemin."]);
    await this.card(["Vous voilà dans un labyrinthe. Trouvez la sortie.", "Et la prochaine fois, prenez le temps de regarder les tableaux."], 1400);
    await this.toMaze();
  },
  // On plonge dans le labyrinthe, puis on part vers le jeu du labyrinthe
  async toMaze() {
    // On termine le creusement (les murs restants tombent) avant de plonger
    if (this.maze) { this.skipAll = false; this.openMaze(this.maze.order.length); Sound.whoosh(); await this.tween(this.maze, "zoom", 1, REDUCED ? 300 : 1800); }
    Music.stop(0.6);
    this.redirectToNextGame();
  },

  async oubli() {
    G.state = "ending";
    Music.play([[45, 48, 52], [41, 45, 48], [43, 46, 50], [40, 43, 47]], 3.4, 0.035, false);
    await new Promise(r => Game.cineOverview(2600, r));
    await new Promise(r => Game.cineDarken(3800, r));
    this.open(); this.mode = "dust";
    await this.card(["Les tableaux se sont éteints, un à un.", "Un musée sans souvenirs n'est qu'un couloir."]);
    await this.card(["Ce qu'on ne transmet pas disparaît.", "Les sites ferment, les liens meurent, les disques s'effacent.", "Un tiers du web de 2013 n'existe déjà plus."]);
    await this.card(["Mais vous, vous vous souvenez encore de quelques-uns.", "Racontez-les."], 2200);
    this.buttons([["Recommencer la visite", () => this.restartAll(), true], ["Rester dans le musée éteint", () => this.backToMuseum()]]);
  },

  async lumiere() {
    G.state = "ending";
    if (G.mode === "presse" && stats().lost === 0) Ach.unlock("sansperte");
    Music.play([[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], 2.2, 0.045);
    await new Promise(r => Game.cineOverview(3200, r));
    await new Promise(r => Game.cineLights(5200, r));
    this.open(false); this.mode = "none";
    await this.card(["Tout est revenu.", "99 souvenirs, de 2006 à 2046, brillent à nouveau."]);
    await this.card(["Le musée n'a jamais été aussi lumineux.", "Même les gaffes ont l'air fières d'elles."]);
    await this.card(["Dans la rotonde, le portail a cessé de grésiller.", "Il sait enfin où vous ramener."]);
    if (!PR.ends.mnemo) await this.card(["…Pourtant, l'inventaire d'Inès compte 100 numéros.", "Quelque part, sous vos pieds, un tableau attend encore."], 2000);
    this.buttons([["Continuer la visite", () => this.backToMuseum(), true], ["Rentrer en 2026", () => { this.backToMuseum(); setTimeout(() => this.play("retour"), 300); }]]);
  },

  async mnemo() {
    G.state = "ending";
    Music.play([[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], 3.0, 0.045);
    await new Promise(r => Game.cineOverview(3000, r));
    Game.cineFadeWorld(2400);
    await new Promise(r => setTimeout(r, REDUCED ? 200 : 2600));
    this.prepGalaxy(); this.open(); this.mode = "galaxy";
    await this.card(["Voici ce que j'ai vu."], 600);
    await Promise.all([this.countYears(2006, 2026, 260), this.card(["De 2006 à 2026, je me souviens de tout.", "Grâce à celles et ceux qui ont écrit, photographié, archivé, relu.", "Des millions de gens. Presque aucun nom."], 1200)]);
    this.gal.year = 2027; Sound.beep([660, 660], 0.3, "sine", 0.04);
    await this.card(["Puis, jeudi 3 décembre 2026, à 16 h 38…", "plus rien."], 1400);
    this.gal.future = 1;
    await this.card(["Après, ce ne sont plus des souvenirs.", "Ce sont des promesses."], 1400);
    await this.tween(this.gal, "fill", 1, 2400);
    await this.card(["Un vaccin contre toutes les grippes. Un arbre sur Mars. L'école pour tous.", "La 40e Nuit de l'Info.", "Elles n'arriveront que si quelqu'un les fait."], 1600);
    this.mode = "frame"; await this.tween(this.gal, "converge", 1, 2600);
    await this.card(["Il manque un tableau.", "Le centième. Le vôtre."], 1000);
    const wish = await this.askWish();
    PR.wish = wish; saveProfile(); Ach.unlock("voeu");
    this.frameText = wish; Sound.beep([523, 659, 784, 1047, 1319, 1568], 0.12, "triangle", 0.05);
    Music.play([[48, 52, 55, 59], [53, 57, 60, 64], [55, 59, 62, 65], [57, 60, 64, 67]], 2.4, 0.05);
    await this.tween(this.gal, "gold", 1, 1800);
    await this.card(["Ce souvenir n'existe pas encore.", "Il sera accroché dans ce musée, en 2046.", "Si vous le faites."], 1800, "low");
    this.mode = "stars";
    W.f.mnemoEnd = true;
    const ep = [
      ["Gaston", "a éteint la dernière lumière du musée. À 16 h 39, pour la première fois, son horloge a avancé d'une minute."],
      ["Inès", "a ajouté une ligne à son inventaire : « n° 100, don d'un·e visiteur·se de 2026 »."],
      W.f.yannGone ? ["Yann", "est rentré en 2007. Il a participé à la première Nuit de l'Info. Il n'a pas gagné. Il est revenu l'année suivante. Et les dix-neuf d'après."] :
        ["Yann", "est resté dans la rotonde. Premier rang pour la 40e édition. Il dit qu'il a le temps."],
      ["Léa", "naîtra en 2037. Ses parents se seront rencontrés une nuit de décembre 2026, devant un site qui parlait d'un musée. L'un des deux, c'était peut-être vous."],
      ["L'Oubliée", W.q.ghost === 2 ? "n'a toujours pas son nom sur un tableau. Mais elle en a un, maintenant : « Merci »." : "attend toujours, les yeux fermés, que quelqu'un lui trouve un nom."],
      ["Paul II", "avait prédit cette fin. Il prédit aussi que vous reviendrez."],
      ["Mnémosyne", "n'existe pas encore. Quelque part, quelqu'un est en train de l'écrire."],
    ];
    for (const [who, what] of ep) await this.card([who, what], 1500, "epi");
    this.mode = "clock"; this.clockText = "16:38";
    await this.wait(1400); this.clockText = "16:39"; Sound.beep([880], 0.06, "square", 0.03);
    await this.card(["Jeudi 3 décembre 2026, 16 h 39.", "La Nuit de l'Info commence.", "Ce musée a été construit en une nuit.", "Le reste, c'est à vous."], 2400);
    this.mode = "stars";
    await this.credits();
    this.buttons([["Retourner au musée", () => this.backToMuseum(), true], ["Recommencer la visite", () => this.restartAll()]]);
  },
  async credits() {
    const box = document.getElementById("end-text");
    box.className = "credits"; box.innerHTML = `<div class="roll">
      <h3>MUSÉE 2046</h3><p>Nuit de l'Info 2026 · 20e édition</p><br>
      <p>Graphismes : DungeonTileset II de 0x72, Zelda-like tilesets d'ArMM1998 (CC0)</p>
      <p>Personnages dessinés pixel par pixel pour le musée</p>
      <p>Photos : Wikimedia Commons · Résumés : Wikipédia (CC BY-SA)</p><br>
      <p>Sur une idée tapée un jeudi, à 16 h 38, dans une IA obscure.</p><p>Construit en une nuit par une équipe de Nuitudiants.</p><br>
      <p>Merci à toutes celles et ceux dont le nom n'est sur aucun tableau.</p><br>
      <p class="gold">Votre tableau est accroché dans la rotonde.</p></div>`;
    const roll = box.firstChild;
    requestAnimationFrame(() => roll.classList.add("go"));
    await this.wait(REDUCED ? 3000 : 16000);
  },
};
addEventListener("resize", () => Ending.active && Ending.resize());
// Retour du labyrinthe avec « Précédent » : le navigateur peut remettre la page telle qu'on l'a quittée, en pleine fin.
// On ramène alors le joueur dans le musée, à côté du portail.
addEventListener("pageshow", e => {
  if (!e.persisted || !Ending.active) return;
  Ending.close(); document.getElementById("flash").style.opacity = 0; Ending.maze = null; Ending.backToMuseum();
  UI.toast("De retour au musée. Le portail grésille toujours : il lui faut tous les souvenirs.", 5000);
});
addEventListener("keydown", e => {
  if (!Ending.active || !document.getElementById("end-input").hidden) return;
  if (e.code === "Space" || e.code === "Enter") { if (document.activeElement && document.activeElement.tagName === "BUTTON") return; e.preventDefault(); Ending.hurry(); }
  if (e.code === "Escape") { e.preventDefault(); Ending.skipAll = true; Ending.hurry(); }
});
document.getElementById("ending").addEventListener("pointerdown", e => { if (e.target.tagName !== "BUTTON" && e.target.tagName !== "INPUT") Ending.hurry(); });
