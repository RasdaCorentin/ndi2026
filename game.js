"use strict";
// Moteur du musée en vue de dessus (Phaser 3, WebGL, rendu 480x270 agrandi en pixels nets).

const VW = 480, VH = 270, SPEED = 84, RUN = 138;
const HERO_ROWS = { down: 0, right: 1, up: 2, left: 3 };
let IMGS = {};

/* ---------- Clavier : touches physiques (marche en AZERTY comme en QWERTY) ---------- */
const KEYS = {};
const KMAP = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "run", ShiftRight: "run" };
addEventListener("keydown", e => { const k = KMAP[e.code]; if (k) { KEYS[k] = true; if (G.state === "explore" && !document.querySelector(".overlay.open") && e.code.startsWith("Arrow")) e.preventDefault(); } });
addEventListener("keyup", e => { const k = KMAP[e.code]; if (k) KEYS[k] = false; });
addEventListener("blur", () => { for (const k in KEYS) KEYS[k] = false; });

/* ---------- Chargement des images intégrées (data URI : marche aussi en file://) ---------- */
function loadAssetImages() {
  return Promise.all(Object.entries(window.ASSET_DATA || {}).map(([k, src]) => new Promise(res => {
    const im = new Image(); im.onload = () => res([k, im]); im.onerror = () => res([k, null]); im.src = src;
  }))).then(list => { IMGS = Object.fromEntries(list.filter(e => e[1])); });
}

class MuseumScene extends Phaser.Scene {
  constructor() { super("museum"); }

  setupTextures() {
    const T = this.textures, A = this.anims;
    if (!T.exists("atlas")) {
      T.addImage("atlas", IMGS["dungeon/atlas"]);
      const t = T.get("atlas"), add = (n, x, y, w, h) => t.add(n, 0, x, y, w, h);
      add("column", 80, 80, 16, 48); add("arch", 32, 224, 32, 16); add("ftop", 64, 0, 16, 16);
      ["red", "blue"].forEach((c, ci) => { for (let f = 0; f < 3; f++) { add(`fmid_${c}${f}`, 64 + 16 * f, ci ? 48 : 16, 16, 16); add(`fbas_${c}${f}`, 64 + 16 * f, ci ? 64 : 32, 16, 16); } });
      for (const [k, [x, y, w, h]] of Object.entries(NPC_FRAMES)) for (let f = 0; f < 4; f++) add(k + f, x + 16 * f, y, w, h);
    }
    if (!T.exists("hero")) T.addSpriteSheet("hero", IMGS["hero/character"], { frameWidth: 16, frameHeight: 32 });
    if (!T.exists("map")) T.addCanvas("map", bakeMap(IMGS["dungeon/atlas"]));
    const once = (key, fn) => { if (!T.exists(key)) T.addCanvas(key, fn()); };
    once("glow", texGlow); once("cone", texCone); once("sigil", texSigil);
    once("px", () => { const c = mkCanvas(2, 2); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 2, 2); return c; });
    for (const p of paintings) {
      if (!T.exists("pt" + p.id)) T.createCanvas("pt" + p.id, PT.w, PT.h);
      const ct = T.get("pt" + p.id); drawPaintingTex(p, ct.context); ct.refresh(); p._lvl = paintingLevel(p);
    }
    const mk = (key, frames, rate) => { if (!A.exists(key)) A.create({ key, frames, frameRate: rate, repeat: -1 }); };
    for (const [d, r] of Object.entries(HERO_ROWS)) mk("hero-" + d, A.generateFrameNumbers("hero", { start: r * 17, end: r * 17 + 3 }), 8);
    for (const c of ["red", "blue"]) {
      mk("fmid-" + c, [0, 1, 2].map(f => ({ key: "atlas", frame: `fmid_${c}${f}` })), 7);
      mk("fbas-" + c, [0, 1, 2].map(f => ({ key: "atlas", frame: `fbas_${c}${f}` })), 7);
    }
    for (const k of Object.keys(NPC_FRAMES)) mk("npc-" + k, [0, 1, 2, 3].map(f => ({ key: "atlas", frame: k + f })), 6);
  }

  create() {
    this.setupTextures();
    const W = MW * TS, H = MH * TS;
    this.cameras.main.setBounds(0, 0, W, H).setBackgroundColor("#0d0b11");
    this.add.image(0, 0, "map").setOrigin(0).setDepth(0);
    this.glows = [];

    /* Arcs au-dessus des portes : devant le joueur quand il passe dessous */
    for (const [x, y, w, h] of DOORS) if (h === 3 && w === 2 && isFloor(x, y + 3)) this.add.image(x * TS, y * TS, "atlas", "arch").setOrigin(0).setDepth((y + 3) * TS);
    /* Fontaines murales animées */
    for (const [x, y, c] of FOUNTAINS) {
      this.add.image(x * TS, (y - 1) * TS, "atlas", "ftop").setOrigin(0).setDepth(1);
      this.add.sprite(x * TS, y * TS, "atlas", `fmid_${c}0`).setOrigin(0).setDepth(1).play({ key: "fmid-" + c, startFrame: x % 3 });
      this.add.sprite(x * TS, (y + 1) * TS, "atlas", `fbas_${c}0`).setOrigin(0).setDepth(1).play({ key: "fbas-" + c, startFrame: x % 3 });
      this.addGlow(x * TS + 8, (y + 1) * TS + 4, c === "blue" ? 0x60a5fa : 0xff6040, 1.3, 0.3, true);
    }
    /* Colonnes du hall */
    for (const [x, y] of COLUMNS) {
      this.add.image(x * TS, (y + 1) * TS, "atlas", "column").setOrigin(0, 1).setDepth((y + 1) * TS);
      this.add.image(x * TS + 8, (y + 1) * TS + 1, "glow").setScale(0.5, 0.15).setTint(0x000000).setAlpha(0.5).setDepth(1);
    }
    /* Tableaux : spot de musée, flaque de lumière au sol, toile */
    this.pS = paintings.filter(p => p.x != null).map(p => {
      const cone = this.add.image(p.x, p.y - 16, "cone").setOrigin(0.5, 0).setBlendMode("ADD").setTint(0xffd59a).setAlpha(0.22).setDepth(2);
      const pool = this.add.image(p.x, p.standY + 5, "glow").setScale(0.9, 0.32).setBlendMode("ADD").setTint(0xffc870).setAlpha(0.14).setDepth(1);
      const s = this.add.image(p.x, p.y, "pt" + p.id).setDepth(1.5).setInteractive({ useHandCursor: true });
      s.on("pointerdown", () => UI.clickPainting(p));
      return { p, s, cone, pool };
    });
    /* Panneaux d'orientation */
    for (const [x, y, t] of SIGNS) this.add.text(x * TS, y * TS, t, { fontFamily: "VT323", fontSize: "11px", color: "#f5deb3", backgroundColor: "#1a120c", padding: { x: 3, y: 0 } }).setOrigin(0.5).setDepth(3).setAlpha(0.92);
    this.add.text(38 * TS, 48.4 * TS, "MUSÉE 2046", { fontFamily: "VT323", fontSize: "14px", color: "#facc15" }).setOrigin(0.5).setDepth(3).setShadow(0, 0, "#facc15", 4, false, true);
    /* Portail du retour en 2026, au centre de la rotonde */
    this.add.image(PORTAL.x, PORTAL.y, "sigil").setDepth(1);
    this.portalGlow = this.add.image(PORTAL.x, PORTAL.y - 18, "glow").setScale(0.9, 1.6).setTint(0x67e8f9).setBlendMode("ADD").setDepth(PORTAL.y + 1).setAlpha(0.6);
    this.add.particles(PORTAL.x, PORTAL.y - 4, "px", { speedY: { min: -30, max: -10 }, speedX: { min: -4, max: 4 }, lifespan: 1500, quantity: 1, frequency: 60, scale: { start: 1, end: 0 }, tint: [0x67e8f9, 0xf0abfc], blendMode: "ADD", emitZone: { type: "random", source: new Phaser.Geom.Ellipse(0, 0, 44, 22) } }).setDepth(PORTAL.y + 2);
    this.add.text(PORTAL.x, PORTAL.y - 46, "RETOUR EN 2026", { fontFamily: "VT323", fontSize: "11px", color: "#67e8f9" }).setOrigin(0.5).setDepth(5000);
    /* Visiteurs du musée */
    this.npcs = NPCS.map(([k, tx, ty, left, lines]) => {
      const x = tx * TS + 8, y = ty * TS + 16;
      const s = this.add.sprite(x, y, "atlas", k + "0").setOrigin(0.5, 1).setFlipX(left).setDepth(y).play({ key: "npc-" + k, startFrame: tx % 4 });
      this.add.image(x, y - 1, "glow").setScale(0.3, 0.1).setTint(0x000000).setAlpha(0.55).setDepth(1);
      return { s, x, y, lines };
    });

    /* Joueur */
    const st = this.registry.get("pos") || START;
    this.pos = { x: st.x, y: st.y };
    this.hero = this.add.sprite(st.x, st.y, "hero", 34).setOrigin(0.5, 30 / 32);
    this.heroShadow = this.add.image(st.x, st.y, "glow").setScale(0.28, 0.1).setTint(0x000000).setAlpha(0.6).setDepth(1);
    this.lantern = this.add.image(st.x, st.y - 12, "glow").setScale(3.2).setTint(0xffe2b0).setBlendMode("ADD").setAlpha(0.1).setDepth(4000);
    this.dir = "up"; this.stepT = 0; this.lying = 0; this.locked = false; this.near = null; this.nearNpc = null; this.atPortal = false;
    this.touch = { up: false, down: false, left: false, right: false };

    /* Poussière dorée, étincelles du réveil */
    if (!REDUCED) this.add.particles(0, 0, "px", { x: { min: 0, max: VW }, y: { min: 0, max: VH }, lifespan: { min: 4000, max: 9000 }, speedX: { min: -4, max: 4 }, speedY: { min: -4, max: 3 }, alpha: { start: 0.4, end: 0 }, scale: 0.5, frequency: 140, tint: 0xfff0c8, blendMode: "ADD" }).setScrollFactor(0).setDepth(6000);
    this.sparks = this.add.particles(0, 0, "px", { speed: { min: 20, max: 110 }, lifespan: { min: 700, max: 1500 }, gravityY: 40, scale: { start: 1, end: 0 }, tint: [0xfacc15, 0xfff3c4, 0xffffff], blendMode: "ADD", emitting: false }).setDepth(6001);

    /* Caméra */
    this.follow = this.add.zone(st.x, st.y - 8, 1, 1);
    const cam = this.cameras.main;
    cam.startFollow(this.follow, true, 0.12, 0.12);
    cam.setRoundPixels(true);
    if (this.renderer.type === Phaser.WEBGL && cam.postFX) cam.postFX.addVignette(0.5, 0.5, 0.95, 0.35);
    Game.scene = this; Game.ready = true;
    UI.onSceneReady();
  }

  addGlow(x, y, color, scale, alpha, flicker) {
    const g = this.add.image(x, y, "glow").setScale(scale).setTint(color).setBlendMode("ADD").setAlpha(alpha).setDepth(2);
    if (flicker && !REDUCED) this.glows.push({ g, a: alpha, ph: Math.random() * 10 });
    return g;
  }

  // Collision : petite boîte aux pieds du joueur contre les murs et les obstacles
  blocked(x, y) {
    const x0 = x - 5, x1 = x + 5, y0 = y - 6, y1 = y - 1;
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) if (!isFloor(Math.floor(cx / TS), Math.floor(cy / TS))) return true;
    for (const s of SOLIDS) if (x1 > s.x0 && x0 < s.x1 && y1 > s.y0 && y0 < s.y1) return true;
    return false;
  }
  moveBy(dx, dy) {
    const P = this.pos;
    if (dx && !this.blocked(P.x + dx, P.y)) P.x += dx;
    else if (dx && !dy) for (const n of [2, -2, 4, -4, 6, -6]) if (!this.blocked(P.x + dx, P.y + n) && !this.blocked(P.x, P.y + Math.sign(n))) { P.y += Math.sign(n); break; }  // glisse dans les portes
    if (dy && !this.blocked(P.x, P.y + dy)) P.y += dy;
    else if (dy && !dx) for (const n of [2, -2, 4, -4, 6, -6]) if (!this.blocked(P.x + n, P.y + dy) && !this.blocked(P.x + Math.sign(n), P.y)) { P.x += Math.sign(n); break; }
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000), T = this.touch, P = this.pos;
    for (const g of this.glows) g.g.setAlpha(g.a * (0.8 + 0.2 * Math.sin(time / 90 + g.ph) * Math.sin(time / 37 + g.ph * 2)));

    let mx = 0, my = 0;
    if (G.state === "explore" && !this.locked) {
      mx = (KEYS.right || T.right ? 1 : 0) - (KEYS.left || T.left ? 1 : 0);
      my = (KEYS.down || T.down ? 1 : 0) - (KEYS.up || T.up ? 1 : 0);
      if (mx || my) {
        const l = Math.hypot(mx, my), sp = (KEYS.run ? RUN : SPEED) * dt;
        this.moveBy(mx / l * sp, my / l * sp);
        this.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? "right" : "left") : (my > 0 ? "down" : "up");
        if ((this.stepT -= dt) < 0) { this.stepT = KEYS.run ? 0.24 : 0.34; Sound.step(); }
      }
      updateDecay(dt, UI.onLost);
    }

    // Sprite du joueur
    const v = this.hero, moving = mx || my;
    v.setPosition(Math.round(P.x), Math.round(P.y)).setDepth(P.y);
    if (this.lying > 0) {
      v.anims.stop(); v.setFrame(HERO_ROWS.down * 17); v.setAngle(-90 * this.lying); v.y -= 4 * this.lying;
    } else {
      v.setAngle(0);
      if (moving) { if (v.anims.currentAnim?.key !== "hero-" + this.dir || !v.anims.isPlaying) v.play("hero-" + this.dir); }
      else { v.anims.stop(); v.setFrame(HERO_ROWS[this.dir] * 17); }
    }
    this.heroShadow.setPosition(P.x, P.y - 1);
    this.lantern.setPosition(P.x, P.y - 12);
    this.follow.setPosition(P.x, P.y - 8);

    // Ce qu'il y a devant le joueur
    this.near = null; let best = 99;
    if (this.lying <= 0) for (const o of this.pS) {
      const p = o.p, dx = Math.abs(p.x - P.x), dy = P.y - p.standY;
      if (dx < 22 && dy >= 0 && dy < 30) { const d = dx + dy * 0.6 + (this.dir === "up" ? 0 : 6); if (d < best) { best = d; this.near = p; } }
    }
    this.nearNpc = null;
    for (const n of this.npcs) if (Math.abs(n.x - P.x) < 26 && Math.abs(n.y - P.y) < 22) this.nearNpc = n;
    this.atPortal = Math.abs(PORTAL.x - P.x) < 26 && Math.abs(PORTAL.y - P.y) < 16;

    // Tableaux : usure, scintillement, lumière des restaurés
    for (const o of this.pS) {
      const p = o.p, lvl = paintingLevel(p);
      if (lvl !== p._lvl) { const ct = this.textures.get("pt" + p.id); drawPaintingTex(p, ct.context); ct.refresh(); p._lvl = lvl; }
      o.s.x = p.x + (p.glitch > 0 && !p.restored ? Phaser.Math.Between(-1, 1) : 0);
      const danger = !p.restored && !p.lost && p.decay > 0.75;
      o.s.setTint(danger && Math.sin(time / 140) > 0.6 ? 0xff9a9a : 0xffffff);
      o.cone.setAlpha(p.lost ? 0.05 : p.restored ? 0.34 + 0.05 * Math.sin(time / 600 + p.id) : this.near === p ? 0.32 : 0.2);
      o.cone.setTint(p.restored ? 0xffe08a : danger ? 0xff8a7a : 0xffd59a);
      o.pool.setAlpha(p.restored ? 0.22 : this.near === p ? 0.2 : 0.1);
    }
    this.portalGlow.setAlpha(0.5 + 0.2 * Math.sin(time / 300));
  }
}

/* ---------- Interface entre le jeu et l'UI ---------- */
const Game = {
  game: null, scene: null, ready: false,
  async start() {
    if (this.game) return;
    await Promise.all([loadAssetImages(), loadPhotos()]);
    buildMuseum();
    try { await Promise.race([document.fonts.load("12px VT323"), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* police indisponible */ }
    this.game = new Phaser.Game({
      type: Phaser.AUTO, parent: "game-wrap", width: VW, height: VH, pixelArt: true, roundPixels: true,
      backgroundColor: "#0d0b11", scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { keyboard: false }, audio: { noAudio: true }, banner: false,
      scene: [MuseumScene],
    });
    this.game.events.once("ready", () => this.fitMode());
    addEventListener("resize", () => this.fitMode());
  },
  fitMode() {
    if (!this.game) return;
    const r = innerWidth / innerHeight, mode = r > 1.45 && r < 2.4 ? Phaser.Scale.ENVELOP : Phaser.Scale.FIT;
    if (this.game.scale.scaleMode !== mode) { this.game.scale.scaleMode = mode; this.game.scale.refresh(); }
  },
  player() { return this.scene && this.scene.pos; },
  screenPos(x, y) {
    const s = this.scene, c = s.cameras.main, b = s.scale.canvasBounds, k = b.width / VW;
    return { x: b.left + (x - c.worldView.x) * k * c.zoom, y: b.top + (y - c.worldView.y) * k * c.zoom };
  },
  zoomInto(p, done) {
    const s = this.scene, c = s.cameras.main, d = REDUCED ? 200 : 800;
    s.locked = true; s.dir = "up"; c.stopFollow(); c.pan(p.x, p.y, d, "Sine.easeInOut"); c.zoomTo(7, d, "Cubic.easeIn");
    s.time.delayedCall(d, done);
  },
  sleep() { this.game.loop.sleep(); },
  wake() { this.game.loop.wake(); },
  wakeAt(p) {
    this.game.loop.wake();
    const s = this.scene, c = s.cameras.main;
    c.setZoom(1); s.pos.x = p.x - 4; s.pos.y = p.standY + 18;
    if (s.blocked(s.pos.x, s.pos.y)) s.pos.y = p.standY + 8;
    s.follow.setPosition(s.pos.x, s.pos.y - 8); c.startFollow(s.follow, true, 0.12, 0.12); c.centerOn(s.pos.x, s.pos.y - 8);
    s.lying = 1; s.locked = true; s.dir = "up";
    s.sparks.explode(70, p.x, p.y);
  },
  backFrom(p) {                                // après une cinématique revue depuis la fiche
    this.game.loop.wake();
    const s = this.scene, c = s.cameras.main;
    c.setZoom(1); c.startFollow(s.follow, true, 0.12, 0.12); s.locked = false;
  },
  standUp() {
    const s = this.scene;
    s.tweens.add({ targets: s, lying: 0, duration: REDUCED ? 1 : 450, ease: "Sine.easeOut", onComplete: () => { s.locked = false; } });
  },
  resetPlayer() { if (this.scene) { this.scene.registry.set("pos", null); this.scene.pos.x = START.x; this.scene.pos.y = START.y; this.scene.dir = "up"; } },
};
