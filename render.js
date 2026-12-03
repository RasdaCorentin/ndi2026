"use strict";
// Rendu 2D du musée : sols, murs vus de 3/4, tableaux abîmés, personnage, particules, mini-carte.

const cv = document.getElementById("game"), ctx = cv.getContext("2d");
const mm = document.getElementById("minimap"), mctx = mm.getContext("2d");
const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) }));
const particles = [];
const EMOJI_FONT = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
const shortName = r => r.name.split(" : ")[1];

function resize() {
  view.dpr = Math.min(devicePixelRatio || 1, 2); view.W = innerWidth; view.H = innerHeight;
  cv.width = view.W * view.dpr; cv.height = view.H * view.dpr;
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

// Image « neuve » d'un tableau, calculée une seule fois
function paintingImage(p) {
  if (p.img) return p.img;
  const c = document.createElement("canvas"); c.width = PW * 2; c.height = PH * 2;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, c.width, c.height);
  gr.addColorStop(0, p.room.color); gr.addColorStop(1, "#1e1b4b");
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.16; g.fillStyle = i % 2 ? "#fff" : "#000";
    g.beginPath(); g.ellipse(rand(0, c.width), rand(0, c.height), rand(8, 30), rand(4, 14), rand(0, 3), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1; g.font = "62px " + EMOJI_FONT; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(p.emoji, c.width / 2, c.height / 2 + 4);
  p.img = c; return c;
}

function drawPaintingAt(g, p, x, y, w, h) {
  const d = p.restored ? 0 : p.decay;
  if (p.lost) {
    g.fillStyle = "#3f3f46"; g.fillRect(x, y, w, h);
    g.fillStyle = "#71717a"; g.font = `700 ${h * 0.5}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("?", x + w / 2, y + h / 2); g.textBaseline = "alphabetic";
    return;
  }
  const img = paintingImage(p);
  g.save();
  if (d > 0.02) g.filter = `grayscale(${Math.min(1, d * 1.2).toFixed(2)}) blur(${(d * 1.4 * w / PW).toFixed(2)}px) brightness(${(1 - d * 0.35).toFixed(2)})`;
  if (p.glitch > 0) {
    for (let i = 0; i < 6; i++) {
      const sy = (img.height / 6) * i, dy = (h / 6) * i;
      g.drawImage(img, 0, sy, img.width, img.height / 6, x + rand(-6, 6) * w / PW, y + dy, w, h / 6);
    }
  } else g.drawImage(img, x, y, w, h);
  g.restore();
  if (d > 0) {
    g.fillStyle = `rgba(110,100,80,${(d * 0.5).toFixed(2)})`; g.fillRect(x, y, w, h);
    const n = Math.min(p.cracks.length, Math.floor(d * p.cracks.length * 1.15));
    g.strokeStyle = "rgba(20,14,8,.85)"; g.lineWidth = Math.max(1, w / PW);
    for (let i = 0; i < n; i++) {
      const c = p.cracks[i]; g.beginPath();
      c.forEach(([cx, cy], k) => {
        const px = x + (cx / PW + 0.5) * w, py = y + (cy / PH + 0.5) * h;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      });
      g.stroke();
    }
  }
}

function drawPainting(p, t) {
  const x = p.x - PW / 2, y = p.cy - PH / 2;
  if (p.restored) { ctx.save(); ctx.shadowColor = "#facc15"; ctx.shadowBlur = 10 + 6 * Math.sin(t / 400 + p.id); }
  ctx.fillStyle = p.restored ? "#d4a017" : p.lost ? "#3f3f46" : "#6b4f2a";
  ctx.fillRect(x - 6, y - 6, PW + 12, PH + 12);
  if (p.restored) ctx.restore();
  ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(x - 2, y - 2, PW + 4, PH + 4);
  drawPaintingAt(ctx, p, x, y, PW, PH);
  if (!p.restored && !p.lost && p.decay > 0.75) {
    ctx.strokeStyle = `rgba(248,113,113,${0.4 + 0.4 * Math.sin(t / 150)})`; ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, y - 8, PW + 16, PH + 16);
  }
  ctx.font = "600 11px system-ui"; ctx.textAlign = "center";
  ctx.fillStyle = p.restored ? "#facc15" : "#94a3b8";
  ctx.fillText(p.restored ? p.year : p.lost ? "perdu" : "? ? ? ?", p.x, p.by - 5);
}

function drawHWall(w) {
  ctx.fillStyle = "#1b2448"; ctx.fillRect(w.x, w.y, w.w, T);
  ctx.fillStyle = "#3b4a8a"; ctx.fillRect(w.x, w.y, w.w, 2);
  if (w.h > T) {
    const g = ctx.createLinearGradient(0, w.y + T, 0, w.y + w.h);
    g.addColorStop(0, "#2c3866"); g.addColorStop(1, "#1a2246");
    ctx.fillStyle = g; ctx.fillRect(w.x, w.y + T, w.w, w.h - T);
    ctx.fillStyle = "#0f1533"; ctx.fillRect(w.x, w.y + w.h - 6, w.w, 6);
    const s = ctx.createLinearGradient(0, w.y + w.h, 0, w.y + w.h + 16);
    s.addColorStop(0, "rgba(0,0,0,.45)"); s.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = s; ctx.fillRect(w.x, w.y + w.h, w.w, 16);
  }
}

function plaque(x, y, w, h, color, lines) {
  ctx.fillStyle = "#0b1026"; ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.textAlign = "center";
  lines.forEach(([txt, font, col], i) => { ctx.font = font; ctx.fillStyle = col; ctx.fillText(txt, x, y - h / 2 + 24 + i * 22); });
}

function drawFloors(t) {
  // Couloirs : tapis rouge et frise du temps
  HALLS.forEach((h, i) => {
    ctx.fillStyle = "#101a3a"; ctx.fillRect(0, h.y, WORLD_W, h.h);
    const cy = h.y + F + (h.h - F) / 2;
    ctx.fillStyle = "#3b0d1a"; ctx.fillRect(T, cy - 34, WORLD_W - 2 * T, 68);
    ctx.fillStyle = "#a16207"; ctx.fillRect(T, cy - 34, WORLD_W - 2 * T, 3); ctx.fillRect(T, cy + 31, WORLD_W - 2 * T, 3);
    ctx.textAlign = "center";
    if (i === 0) {
      ctx.font = "600 14px system-ui"; ctx.fillStyle = "#fcd34d99";
      for (let k = 0; k <= 4; k++) {
        const x = 150 + k * (WORLD_W - 300) / 4;
        ctx.beginPath(); ctx.arc(x, cy, 5, 0, 6.283); ctx.fill(); ctx.fillText(2006 + k * 10, x, cy + 22);
      }
    }
    ctx.font = "800 30px system-ui"; ctx.fillStyle = "#ffffff12"; ctx.fillText(h.name.toUpperCase(), WORLD_W / 2, cy - 4);
  });
  // Salles
  const pulse = 0.5 + 0.5 * Math.sin(t / 700);
  for (const r of ROOMS) {
    ctx.fillStyle = "#0d1430"; ctx.fillRect(r.x, r.y, r.w, r.h);
    const g = ctx.createRadialGradient(r.cx, r.y + r.h / 2, 40, r.cx, r.y + r.h / 2, 520);
    g.addColorStop(0, r.color + "2a"); g.addColorStop(1, r.color + "00");
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = r.color + "12"; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = r.x; x <= r.x + r.w; x += 60) { ctx.moveTo(x, r.y); ctx.lineTo(x, r.y + r.h); }
    for (let y = r.y; y <= r.y + r.h; y += 60) { ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); }
    ctx.stroke();
    ctx.font = "800 46px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = r.color + "16";
    ctx.fillText(shortName(r).toUpperCase(), r.cx, r.y + r.h - 40);
    // Tapis lumineux devant les portes nord (côté couloir)
    if (r.row > 0) {
      ctx.globalAlpha = 0.25 + 0.35 * pulse; ctx.fillStyle = r.color;
      ctx.fillRect(r.cx - DOOR, r.y - 10, DOOR * 2, 6); ctx.globalAlpha = 1;
      ctx.font = "700 15px system-ui"; ctx.fillStyle = r.color;
      ctx.fillText("▼ " + shortName(r), r.cx, r.y - 22);
    }
    if (r.row < 2) {
      ctx.globalAlpha = 0.25 + 0.35 * pulse; ctx.fillStyle = r.color;
      ctx.fillRect(r.cx - DOOR, r.y + RH + F + 4, DOOR * 2, 6); ctx.globalAlpha = 1;
    }
  }
}

function drawSigns() {
  for (const r of ROOMS) {
    if (r.row > 1) continue;
    const fy = r.y + RH + F / 2;
    const done = paintings.filter(p => p.room === r && p.restored).length;
    plaque(r.cx - 240, fy, 290, 62, r.color, [[r.emoji + " " + shortName(r), "700 17px system-ui", "#fff"], [r.sub, "13px system-ui", "#94a3b8"]]);
    plaque(r.cx + 240, fy, 230, 62, r.color, [[`${done} / ${r.items.length} restaurés`, "700 16px system-ui", r.color], ["▲ Entrée", "13px system-ui", "#94a3b8"]]);
  }
}

function drawPlayer(t) {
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
  const closed = player.lying > 0.5;
  if (closed) { ctx.fillRect(-5, -35, 3, 1.5); ctx.fillRect(2, -35, 3, 1.5); }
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
  for (const s of stars) {
    const x = ((s.x * W - cam.x * s.z * 0.12) % W + W) % W, y = ((s.y * H - cam.y * s.z * 0.12) % H + H) % H;
    ctx.globalAlpha = 0.3 + s.z * 0.6; ctx.fillStyle = "#fff"; ctx.fillRect(x, y, s.z * 2, s.z * 2);
  }
  ctx.globalAlpha = 1;
  const vw = W / cam.s, vh = H / cam.s, k = REDUCED ? 1 : 0.12;
  cam.x += (clampCam(player.x, vw, WORLD_W) - cam.x) * k;
  cam.y += (clampCam(player.y - 20, vh, WORLD_H) - cam.y) * k;
  const L = cam.x - vw / 2 - 120, R = cam.x + vw / 2 + 120, Tp = cam.y - vh / 2 - 150, B = cam.y + vh / 2 + 150;
  const visible = o => o.x + (o.w || 0) > L && o.x < R && o.y + (o.h || 0) > Tp && o.y < B;

  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.s, cam.s); ctx.translate(-cam.x, -cam.y);
  drawFloors(t);
  for (const w of walls) if (visible(w)) drawHWall(w);
  drawSigns();
  for (const p of paintings) if (p.x > L && p.x < R && p.cy > Tp && p.cy < B) drawPainting(p, t);
  ctx.fillStyle = "#1b2448"; ctx.strokeStyle = "#3b4a8a"; ctx.lineWidth = 2;
  for (const w of sides) if (visible(w)) { ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h); }

  if (target) {
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t / 120);
    ctx.beginPath(); ctx.ellipse(target.x, target.y, 12, 6, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
  }
  drawPlayer(t);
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
  drawMinimap();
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
    ctx.fillStyle = `rgba(0,0,0,${0.6 * e})`; ctx.fillRect(0, 0, W, H);
    drawPaintingAt(ctx, p, cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = `rgba(255,255,255,${Math.pow(e, 3)})`; ctx.fillRect(0, 0, W, H);
  }
  if (seq.state === "wake") {
    const o = seq.eyes;
    if (o < 1) {
      const hh = (1 - o) * H / 2;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, hh); ctx.fillRect(0, H - hh, W, hh);
    }
  }
}

function drawMinimap() {
  const k = mm.width / WORLD_W;
  mctx.clearRect(0, 0, mm.width, mm.height);
  mctx.fillStyle = "#101a3a"; HALLS.forEach(h => mctx.fillRect(0, h.y * k, mm.width, h.h * k));
  for (const r of ROOMS) {
    mctx.fillStyle = r.color + (r === currentRoom ? "55" : "1e"); mctx.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
    mctx.strokeStyle = r.color; mctx.lineWidth = 1.5; mctx.strokeRect(r.x * k + 1, r.y * k + 1, r.w * k - 2, r.h * k - 2);
  }
  for (const p of paintings) {
    mctx.fillStyle = p.restored ? p.room.color : p.lost ? "#52525b" : p.decay > 0.75 ? "#f87171" : "#ffffff88";
    mctx.fillRect(p.x * k - 2, p.cy * k - 2, 4, 4);
  }
  mctx.fillStyle = "#fde047"; mctx.beginPath(); mctx.arc(player.x * k, player.y * k, 5, 0, 6.283); mctx.fill();
}
