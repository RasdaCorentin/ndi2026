"use strict";
// Rendu 2D du musée, optimisé :
// - le décor fixe (sols, murs, enseignes) est dessiné UNE fois dans des tuiles de 1024 px ;
// - chaque tableau garde en cache son image abîmée, recalculée seulement quand son usure change de palier ;
// - aucun filtre ni ombre floue n'est calculé à chaque image.

const cv = document.getElementById("game"), ctx = cv.getContext("2d", { alpha: false });
const mm = document.getElementById("minimap"), mctx = mm.getContext("2d");
const stars = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) }));
const particles = [];
const EMOJI_FONT = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
const shortName = r => r.name.split(" : ")[1];
const mkCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

function resize() {
  view.dpr = Math.min(devicePixelRatio || 1, 1.5); view.W = innerWidth; view.H = innerHeight;
  cv.width = Math.round(view.W * view.dpr); cv.height = Math.round(view.H * view.dpr);
  cam.s = Math.max(0.55, Math.min(1.25, Math.min(view.W / 1050, view.H / 680)));
}
addEventListener("resize", resize);
resize();

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = rand(40, 260);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rand(0.8, 1.6), max: 1.6, color, size: rand(2, 5) });
  }
}

/* ---------- Tableaux : images en cache ---------- */
function paintingBase(p) {
  if (p.base) return p.base;
  const c = mkCanvas(PW * 2, PH * 2), g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, c.width, c.height);
  gr.addColorStop(0, p.room.color); gr.addColorStop(1, "#1e1b4b");
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.16; g.fillStyle = i % 2 ? "#fff" : "#000";
    g.beginPath(); g.ellipse(rand(0, c.width), rand(0, c.height), rand(8, 30), rand(4, 14), rand(0, 3), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1; g.font = "62px " + EMOJI_FONT; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(p.emoji, c.width / 2, c.height / 2 + 4);
  return (p.base = c);
}
// Image abîmée selon l'usure, recalculée seulement quand le palier change (12 paliers)
function paintingInner(p) {
  const key = p.lost ? "L" : p.restored ? "R" : Math.round(p.decay * 12);
  if (p.inner && p.innerKey === key) return p.inner;
  const c = p.inner || mkCanvas(PW * 2, PH * 2), g = c.getContext("2d"), W2 = c.width, H2 = c.height;
  g.clearRect(0, 0, W2, H2); g.filter = "none";
  if (p.lost) {
    g.fillStyle = "#3f3f46"; g.fillRect(0, 0, W2, H2);
    g.fillStyle = "#71717a"; g.font = "700 60px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", W2 / 2, H2 / 2);
  } else {
    const d = p.restored ? 0 : key / 12;
    if (d > 0.02) g.filter = `grayscale(${Math.min(1, d * 1.2).toFixed(2)}) blur(${(d * 2.4).toFixed(2)}px) brightness(${(1 - d * 0.35).toFixed(2)})`;
    g.drawImage(paintingBase(p), 0, 0);
    g.filter = "none";
    if (d > 0) {
      g.fillStyle = `rgba(110,100,80,${(d * 0.5).toFixed(2)})`; g.fillRect(0, 0, W2, H2);
      const n = Math.min(p.cracks.length, Math.floor(d * p.cracks.length * 1.15));
      g.strokeStyle = "rgba(20,14,8,.85)"; g.lineWidth = 2;
      for (let i = 0; i < n; i++) {
        g.beginPath();
        p.cracks[i].forEach(([cx, cy], k) => { const x = (cx / PW + 0.5) * W2, y = (cy / PH + 0.5) * H2; k ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.stroke();
      }
    }
  }
  p.inner = c; p.innerKey = key;
  return c;
}
// Halo doré pré-calculé (remplace shadowBlur)
const GLOW = (() => {
  const c = mkCanvas(160, 140), g = c.getContext("2d"), r = g.createRadialGradient(80, 70, 20, 80, 70, 75);
  r.addColorStop(0, "rgba(250,204,21,.55)"); r.addColorStop(1, "rgba(250,204,21,0)");
  g.fillStyle = r; g.fillRect(0, 0, 160, 140); return c;
})();

function drawPaintingAt(g, p, x, y, w, h) {
  const img = paintingInner(p);
  if (p.glitch > 0 && !p.restored) {
    for (let i = 0; i < 6; i++) g.drawImage(img, 0, (img.height / 6) * i, img.width, img.height / 6, x + rand(-6, 6) * w / PW, y + (h / 6) * i, w, h / 6);
  } else g.drawImage(img, x, y, w, h);
}

function drawPainting(p, t) {
  const x = p.x - PW / 2, y = p.cy - PH / 2;
  if (p.restored) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 400 + p.id); ctx.drawImage(GLOW, p.x - 80, p.cy - 70); ctx.globalAlpha = 1; }
  ctx.fillStyle = p.restored ? "#d4a017" : p.lost ? "#3f3f46" : "#6b4f2a";
  ctx.fillRect(x - 6, y - 6, PW + 12, PH + 12);
  ctx.fillStyle = "#000"; ctx.fillRect(x - 2, y - 2, PW + 4, PH + 4);
  drawPaintingAt(ctx, p, x, y, PW, PH);
  if (!p.restored && !p.lost && p.decay > 0.75) {
    ctx.strokeStyle = `rgba(248,113,113,${(0.4 + 0.4 * Math.sin(t / 150)).toFixed(2)})`; ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, y - 8, PW + 16, PH + 16);
  }
  ctx.fillStyle = p.restored ? "#facc15" : "#94a3b8";
  ctx.fillText(p.restored ? p.year : p.lost ? "perdu" : "? ? ? ?", p.x, p.by - 5);
}

/* ---------- Décor fixe pré-rendu ---------- */
function drawHWall(g, w) {
  g.fillStyle = "#1b2448"; g.fillRect(w.x, w.y, w.w, T);
  g.fillStyle = "#3b4a8a"; g.fillRect(w.x, w.y, w.w, 2);
  if (w.h > T) {
    const gr = g.createLinearGradient(0, w.y + T, 0, w.y + w.h);
    gr.addColorStop(0, "#2c3866"); gr.addColorStop(1, "#1a2246");
    g.fillStyle = gr; g.fillRect(w.x, w.y + T, w.w, w.h - T);
    g.fillStyle = "#0f1533"; g.fillRect(w.x, w.y + w.h - 6, w.w, 6);
    const s = g.createLinearGradient(0, w.y + w.h, 0, w.y + w.h + 16);
    s.addColorStop(0, "rgba(0,0,0,.45)"); s.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = s; g.fillRect(w.x, w.y + w.h, w.w, 16);
  }
}
function plaque(g, x, y, w, h, color, lines) {
  g.fillStyle = "#0b1026"; g.strokeStyle = color; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 8); g.fill(); g.stroke();
  g.textAlign = "center";
  lines.forEach(([txt, font, col], i) => { g.font = font; g.fillStyle = col; g.fillText(txt, x, y - h / 2 + 24 + i * 22); });
}
function drawStatic(g) {
  HALLS.forEach((h, i) => {
    g.fillStyle = "#101a3a"; g.fillRect(0, h.y, WORLD_W, h.h);
    const cy = h.y + F + (h.h - F) / 2;
    g.fillStyle = "#3b0d1a"; g.fillRect(T, cy - 34, WORLD_W - 2 * T, 68);
    g.fillStyle = "#a16207"; g.fillRect(T, cy - 34, WORLD_W - 2 * T, 3); g.fillRect(T, cy + 31, WORLD_W - 2 * T, 3);
    g.textAlign = "center";
    if (i === 0) {
      g.font = "600 14px system-ui"; g.fillStyle = "#fcd34d99";
      for (let k = 0; k <= 4; k++) { const x = 150 + k * (WORLD_W - 300) / 4; g.beginPath(); g.arc(x, cy, 5, 0, 6.283); g.fill(); g.fillText(2006 + k * 10, x, cy + 22); }
    }
    g.font = "800 30px system-ui"; g.fillStyle = "#ffffff12"; g.fillText(h.name.toUpperCase(), WORLD_W / 2, cy - 4);
  });
  for (const r of ROOMS) {
    g.fillStyle = "#0d1430"; g.fillRect(r.x, r.y, r.w, r.h);
    const gr = g.createRadialGradient(r.cx, r.y + r.h / 2, 40, r.cx, r.y + r.h / 2, 520);
    gr.addColorStop(0, r.color + "2a"); gr.addColorStop(1, r.color + "00");
    g.fillStyle = gr; g.fillRect(r.x, r.y, r.w, r.h);
    g.strokeStyle = r.color + "12"; g.lineWidth = 1; g.beginPath();
    for (let x = r.x; x <= r.x + r.w; x += 60) { g.moveTo(x, r.y); g.lineTo(x, r.y + r.h); }
    for (let y = r.y; y <= r.y + r.h; y += 60) { g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); }
    g.stroke();
    g.font = "800 46px system-ui"; g.textAlign = "center"; g.fillStyle = r.color + "16";
    g.fillText(shortName(r).toUpperCase(), r.cx, r.y + r.h - 40);
    g.fillStyle = r.color + "88";
    if (r.row > 0) {
      g.fillRect(r.cx - DOOR, r.y - 10, DOOR * 2, 6);
      g.font = "700 15px system-ui"; g.fillStyle = r.color; g.fillText("▼ " + shortName(r), r.cx, r.y - 22);
    }
    g.fillStyle = r.color + "88";
    if (r.row < 2) g.fillRect(r.cx - DOOR, r.y + RH + F + 4, DOOR * 2, 6);
  }
  for (const w of walls) drawHWall(g, w);
  for (const r of ROOMS) {
    if (r.row > 1) continue;
    const fy = r.y + RH + F / 2;
    plaque(g, r.cx - 240, fy, 290, 62, r.color, [[r.emoji + " " + shortName(r), "700 17px system-ui", "#fff"], [r.sub, "13px system-ui", "#94a3b8"]]);
    plaque(g, r.cx + 240, fy, 230, 62, r.color, [["", "1px system-ui", "#000"], ["▲ Entrée", "13px system-ui", "#94a3b8"]]);
  }
  g.fillStyle = "#1b2448"; g.strokeStyle = "#3b4a8a"; g.lineWidth = 2;
  for (const w of sides) { g.fillRect(w.x, w.y, w.w, w.h); g.strokeRect(w.x, w.y, w.w, w.h); }
}
const CH = 1024, chunks = [];
for (let cy = 0; cy < WORLD_H; cy += CH) for (let cx = 0; cx < WORLD_W; cx += CH) {
  const c = mkCanvas(Math.min(CH, WORLD_W - cx), Math.min(CH, WORLD_H - cy)), g = c.getContext("2d");
  g.translate(-cx, -cy); drawStatic(g);
  chunks.push({ x: cx, y: cy, c });
}

/* ---------- Éléments dynamiques ---------- */
function drawProgressSigns(L, R, Tp, B) {
  ctx.font = "700 16px system-ui"; ctx.textAlign = "center";
  for (const r of ROOMS) {
    if (r.row > 1) continue;
    const x = r.cx + 240, y = r.y + RH + F / 2 - 7;
    if (x < L || x > R || y < Tp || y > B) continue;
    ctx.fillStyle = r.color; ctx.fillText(`${r.done || 0} / ${r.items.length} restaurés`, x, y);
  }
}
function drawPlayer() {
  ctx.save(); ctx.translate(player.x, player.y);
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(player.lying * -16, 2, 14 + player.lying * 14, 6, 0, 0, 6.283); ctx.fill();
  ctx.rotate(-Math.PI / 2 * player.lying);
  const s = player.moving ? Math.sin(player.walk) : 0, dir = player.dir;
  ctx.fillStyle = "#1e3a8a"; ctx.fillRect(-7, -11 + s * 2, 5, 11); ctx.fillRect(2, -11 - s * 2, 5, 11);
  ctx.fillStyle = "#facc15"; ctx.fillRect(-13, -25 - s * 2, 4, 12); ctx.fillRect(9, -25 + s * 2, 4, 12);
  ctx.beginPath(); ctx.roundRect(-10, -28, 20, 19, 5); ctx.fill();
  ctx.fillStyle = "#0b1026"; ctx.font = "700 7px system-ui"; ctx.textAlign = "center";
  if (dir !== "up") ctx.fillText("NDI", 0, -16);
  ctx.fillStyle = "#f1c27d"; ctx.beginPath(); ctx.arc(0, -36, 9, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#3b2f2f"; ctx.beginPath();
  if (dir === "up") ctx.arc(0, -36, 9.5, 0, 6.283); else ctx.arc(0, -38, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#111";
  if (player.lying > 0.5) { ctx.fillRect(-5, -35, 3, 1.5); ctx.fillRect(2, -35, 3, 1.5); }
  else if (dir === "down") { ctx.fillRect(-4, -36, 2, 3); ctx.fillRect(2, -36, 2, 3); }
  else if (dir === "left") ctx.fillRect(-6, -36, 2, 3);
  else if (dir === "right") ctx.fillRect(4, -36, 2, 3);
  ctx.restore();
}
function drawNearLabel() {
  const p = nearP; if (!p || G.state !== "explore") return;
  const txt = p.restored ? `${p.year} · ${p.title}` : p.lost ? "Souvenir perdu à jamais" : `Souvenir effacé à ${Math.round(p.decay * 100)} %`;
  ctx.font = "700 14px system-ui"; ctx.textAlign = "center";
  const w = ctx.measureText(txt).width + 22, y = p.fy - 34;
  ctx.fillStyle = "#0b1026ee"; ctx.strokeStyle = p.room.color; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(p.x - w / 2, y, w, 26, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.fillText(txt, p.x, y + 18);
}

const clampCam = (v, vw, world) => vw >= world ? world / 2 : Math.max(vw / 2, Math.min(world - vw / 2, v));

function drawWorld(t, dt) {
  const { W, H, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#050816"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  for (const s of stars) {
    const x = ((s.x * W - cam.x * s.z * 0.12) % W + W) % W, y = ((s.y * H - cam.y * s.z * 0.12) % H + H) % H;
    ctx.globalAlpha = 0.3 + s.z * 0.6; ctx.fillRect(x, y, s.z * 2, s.z * 2);
  }
  ctx.globalAlpha = 1;
  const vw = W / cam.s, vh = H / cam.s, k = REDUCED ? 1 : 0.12;
  cam.x += (clampCam(player.x, vw, WORLD_W) - cam.x) * k;
  cam.y += (clampCam(player.y - 20, vh, WORLD_H) - cam.y) * k;
  const L = cam.x - vw / 2 - 90, R = cam.x + vw / 2 + 90, Tp = cam.y - vh / 2 - 90, B = cam.y + vh / 2 + 90;

  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.s, cam.s); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  for (const c of chunks) if (c.x + c.c.width > L && c.x < R && c.y + c.c.height > Tp && c.y < B) ctx.drawImage(c.c, c.x, c.y);
  drawProgressSigns(L, R, Tp, B);
  ctx.font = "600 11px system-ui"; ctx.textAlign = "center";
  for (const p of paintings) if (p.x > L && p.x < R && p.cy > Tp && p.cy < B) drawPainting(p, t);
  if (target) {
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t / 120);
    ctx.beginPath(); ctx.ellipse(target.x, target.y, 12, 6, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
  }
  drawPlayer();
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy = p.vy * 0.96 + 40 * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  drawNearLabel();
  ctx.restore();
  drawSequenceFx();
  if (t - mmLast > 200) { mmLast = t; drawMinimap(); }
}

// Effets plein écran : zoom dans le tableau, paupières au réveil
function drawSequenceFx() {
  const { W, H } = view;
  if (seq.state === "zoom") {
    const p = seq.p, k = Math.min(1, seq.t / seq.dur), e = k * k * (3 - 2 * k);
    const sx = (p.x - cam.x) * cam.s + W / 2, sy = (p.cy - cam.y) * cam.s + H / 2;
    const w0 = PW * cam.s, h0 = PH * cam.s, w1 = Math.max(W, H * PW / PH) * 1.1, h1 = w1 * PH / PW;
    const w = w0 + (w1 - w0) * e, h = h0 + (h1 - h0) * e;
    const cx = sx + (W / 2 - sx) * e, cy = sy + (H / 2 - sy) * e;
    ctx.fillStyle = `rgba(0,0,0,${(0.6 * e).toFixed(2)})`; ctx.fillRect(0, 0, W, H);
    drawPaintingAt(ctx, p, cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = `rgba(255,255,255,${Math.pow(e, 3).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  }
  if (seq.state === "wake" && seq.eyes < 1) {
    const hh = (1 - seq.eyes) * H / 2;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, hh); ctx.fillRect(0, H - hh, W, hh);
  }
}

/* ---------- Mini-carte (fond pré-rendu, redessinée 5 fois par seconde) ---------- */
let mmLast = -1e9;
const mmBg = (() => {
  const c = mkCanvas(mm.width, mm.height), g = c.getContext("2d"), k = mm.width / WORLD_W;
  g.fillStyle = "#101a3a"; HALLS.forEach(h => g.fillRect(0, h.y * k, mm.width, h.h * k));
  for (const r of ROOMS) {
    g.fillStyle = r.color + "1e"; g.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
    g.strokeStyle = r.color; g.lineWidth = 1.5; g.strokeRect(r.x * k + 1, r.y * k + 1, r.w * k - 2, r.h * k - 2);
  }
  return c;
})();
function drawMinimap() {
  const k = mm.width / WORLD_W;
  mctx.clearRect(0, 0, mm.width, mm.height); mctx.drawImage(mmBg, 0, 0);
  if (currentRoom) { mctx.fillStyle = currentRoom.color + "40"; mctx.fillRect(currentRoom.x * k, currentRoom.y * k, RW * k, RH * k); }
  for (const p of paintings) {
    mctx.fillStyle = p.restored ? p.room.color : p.lost ? "#52525b" : p.decay > 0.75 ? "#f87171" : "#ffffff88";
    mctx.fillRect(p.x * k - 2, p.cy * k - 2, 4, 4);
  }
  mctx.fillStyle = "#fde047"; mctx.beginPath(); mctx.arc(player.x * k, player.y * k, 5, 0, 6.283); mctx.fill();
}

// Pré-calcul des images de tableaux en tâche de fond (évite les à-coups la première fois qu'on les voit)
(function warm(i) {
  if (i >= paintings.length) return;
  for (let k = i; k < Math.min(i + 6, paintings.length); k++) paintingInner(paintings[k]);
  setTimeout(() => warm(i + 6), 30);
})(0);
