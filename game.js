"use strict";
// Moteur du musée en vue de dessus (Phaser 3, WebGL). Le rendu remplit toute la fenêtre :
// on choisit un facteur d'agrandissement entier (pixels nets) et la taille du monde visible en découle.

const VW = 480, VH = 270, SPEED = 84, RUN = 138;
const HERO_ROWS = { down: 0, right: 1, up: 2, left: 3 };
let IMGS = {};

/* ---------- Clavier : touches physiques (marche en AZERTY comme en QWERTY) ---------- */
const KEYS = {};
const KMAP = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "run", ShiftRight: "run" };
addEventListener("keydown", e => {
  const k = KMAP[e.code];
  if (k) { KEYS[k] = true; if (G.state === "explore" && !document.querySelector(".overlay.open") && e.code.startsWith("Arrow")) e.preventDefault(); }
  if (Game.scene) Game.scene.idle = 0;
  if (k && k !== "run" && !e.repeat && Game.scene) Game.scene.drawInput(k);
});
addEventListener("keyup", e => { const k = KMAP[e.code]; if (k) KEYS[k] = false; });
addEventListener("blur", () => { for (const k in KEYS) KEYS[k] = false; });
addEventListener("pointerdown", () => { if (Game.scene) Game.scene.idle = 0; });

/* ---------- Chargement des images intégrées (data URI : marche aussi en file://) ---------- */
function loadAssetImages() {
  return Promise.all(Object.entries(window.ASSET_DATA || {}).map(([k, src]) => new Promise(res => {
    const im = new Image(); im.onload = () => res([k, im]); im.onerror = () => res([k, null]); im.src = src;
  }))).then(list => { IMGS = Object.fromEntries(list.filter(e => e[1])); });
}

/* ---------- Shader d'ambiance (WebGL) : un musée la nuit ---------- */
// Passe sur toute l'image du musée, à la résolution du jeu (≈ 480 x 270) : il ne coûte presque rien.
//  - halo autour des sources claires (spots, portail, téléporteurs, fontaines) ;
//  - étalonnage : ombres bleutées, lumières chaudes, un peu de contraste ;
//  - vignette et grain de pellicule très léger ;
//  - les yeux fermés (uDream) : image désaturée, bleu nuit, qui ondule doucement.
const AMBIANCE_FS = `
#define SHADER_NAME MUSEE_AMBIANCE_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uTime;
uniform float uDream;
uniform float uMotion;
uniform float uBlur;
varying vec2 outTexCoord;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 bright(vec2 uv) {
  vec3 c = texture2D(uMainSampler, uv).rgb;
  return c * smoothstep(0.5, 0.95, dot(c, vec3(0.299, 0.587, 0.114)));
}
void main() {
  vec2 uv = outTexCoord;
  uv.x += sin(uv.y * 22.0 + uTime * 1.7) * 0.0022 * uDream * uMotion;
  vec3 c = texture2D(uMainSampler, uv).rgb;
  vec2 px = 1.0 / uRes;
  if (uBlur > 0.0) {   // vue floue du réveil (bien moins cher qu'un flou CSS sur toute la page)
    vec2 r = px * (0.6 + 2.2 * uBlur);
    vec3 s = texture2D(uMainSampler, uv + vec2(r.x, 0.0)).rgb + texture2D(uMainSampler, uv - vec2(r.x, 0.0)).rgb
           + texture2D(uMainSampler, uv + vec2(0.0, r.y)).rgb + texture2D(uMainSampler, uv - vec2(0.0, r.y)).rgb
           + texture2D(uMainSampler, uv + r).rgb + texture2D(uMainSampler, uv - r).rgb
           + texture2D(uMainSampler, uv + vec2(r.x, -r.y)).rgb + texture2D(uMainSampler, uv + vec2(-r.x, r.y)).rgb;
    c = mix(c, (c + s) / 9.0, min(1.0, uBlur * 1.6));
  }
  vec3 b = bright(uv + vec2(2.0, 0.0) * px) + bright(uv - vec2(2.0, 0.0) * px) + bright(uv + vec2(0.0, 2.0) * px) + bright(uv - vec2(0.0, 2.0) * px);
  b += 0.7 * (bright(uv + vec2(3.0, 3.0) * px) + bright(uv - vec2(3.0, 3.0) * px) + bright(uv + vec2(3.0, -3.0) * px) + bright(uv - vec2(3.0, -3.0) * px));
  b += 0.45 * (bright(uv + vec2(6.0, 0.0) * px) + bright(uv - vec2(6.0, 0.0) * px) + bright(uv + vec2(0.0, 6.0) * px) + bright(uv - vec2(0.0, 6.0) * px));
  c += b * 0.07;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * vec3(0.88, 0.92, 1.1) + vec3(0.0, 0.003, 0.016), 1.0 - smoothstep(0.0, 0.45, l));
  c = mix(c, c * vec3(1.06, 1.0, 0.9), smoothstep(0.45, 1.0, l));
  c = (c - 0.5) * 1.06 + 0.5;
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(g * 0.72, g * 0.95, g * 1.3), uDream * 0.55);
  vec2 q = outTexCoord - 0.5;
  c *= 1.0 - dot(q, q) * (0.75 + 0.6 * uDream);
  c += (hash(floor(outTexCoord * uRes) + floor(uTime * 10.0) * uMotion) - 0.5) * 0.022;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
class AmbiancePipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) { super({ game, name: "MuseeAmbiance", fragShader: AMBIANCE_FS }); this.dream = 0; this.blur = 0; }
  onPreRender() {
    this.set1f("uTime", this.game.loop.time / 1000);
    this.set1f("uDream", this.dream);
    this.set1f("uBlur", this.blur);
    this.set1f("uMotion", REDUCED ? 0 : 1);
    this.set2f("uRes", this.renderer.width, this.renderer.height);
  }
}

/* ---------- Règles des téléporteurs (plus ou moins faciles à allumer) ---------- */
const TP_RULES = {
  entree: { ok: () => true },
  sante: { ok: () => roomSaved("sante") >= 1, hint: "Éteint. Il s'allumera quand un souvenir de la salle 1 sera restauré." },
  espace: { ok: () => roomSaved("espace") >= 2, hint: "Éteint. Il faut restaurer deux souvenirs de la salle 2 pour l'allumer." },
  energie: { ok: () => restoredTitle("Le Nobel de la batterie lithium-ion") || restoredTitle("Le solaire le moins cher de l'histoire"), hint: "« Batterie à plat. » Il lui faudrait un souvenir… rechargeable. Ou solaire." },
  technologie: { special: "run", hint: "« Réservé aux voyageurs pressés. » Il faut arriver dessus en courant (touche Maj)." },
  informatique: { special: "reboot" },
  aventures: { ok: () => roomSaved("aventures") >= 3, hint: "« Ensemble, on va plus loin. » Trois souvenirs de la salle 6 doivent être restaurés." },
  insolite: { special: "wait", hint: "« Invention brevetée. Restez dessus pendant le chargement. »" },
  scandales: { ok: () => true },
  nuit: { ok: () => roomSaved("nuit") >= 1, hint: "Éteint. Il s'allumera quand un souvenir de la rotonde sera restauré." },
  reserves: { ok: () => !!W.f.reserves },
};
const tpOn = id => !!W.tp[id];

class MuseumScene extends Phaser.Scene {
  constructor() { super("museum"); }

  setupTextures() {
    const T = this.textures, A = this.anims;
    if (!T.exists("atlas")) {
      T.addImage("atlas", IMGS["dungeon/atlas"]);
      const t = T.get("atlas"), add = (n, x, y, w, h) => t.add(n, 0, x, y, w, h);
      add("column", 80, 80, 16, 48); add("arch", 32, 224, 32, 16); add("ftop", 64, 0, 16, 16);
      ["red", "blue"].forEach((c, ci) => { for (let f = 0; f < 3; f++) { add(`fmid_${c}${f}`, 64 + 16 * f, ci ? 48 : 16, 16, 16); add(`fbas_${c}${f}`, 64 + 16 * f, ci ? 64 : 32, 16, 16); } });
    }
    if (!T.exists("hero")) T.addSpriteSheet("hero", IMGS["hero/character"], { frameWidth: 16, frameHeight: 32 });
    if (!T.exists("map")) T.addCanvas("map", bakeMap(IMGS["dungeon/atlas"]));
    const once = (key, fn) => { if (!T.exists(key)) T.addCanvas(key, fn()); };
    once("glow", texGlow); once("cone", texCone); once("sigil", texSigil);
    once("px", () => { const c = mkCanvas(2, 2); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 2, 2); return c; });
    once("clock", texClock); once("pad0", () => texPad(false)); once("pad1", () => texPad(true)); once("page", texPage);
    once("easel0", () => texEasel(false)); once("easel1", () => texEasel(true)); once("lectern", texLectern); once("pedestal", texPedestal); once("stairs", texStairs);
    once("dormeuse", () => spriteSingle(SPRITE_DORMEUSE));
    once("plaque", texPlaque); once("startglyph", texStartGlyph);
    for (const d of ["up", "down", "left", "right"]) once("glyph_" + d, () => texGlyph(d));
    RES_ITEMS.forEach((it, i) => once("res" + i, () => texCovered(it[0], ["#2a3a5a", "#3a2a4a", "#2a4a3a", "#4a3a2a"][i % 4])));
    for (const [id, def] of Object.entries(SPRITES)) {
      const key = "npc_" + id;
      if (!T.exists(key)) { const t = T.addCanvas(key, spriteSheet(def)); t.add(0, 0, 0, 0, 16, 24); t.add(1, 0, 16, 0, 16, 24); }
    }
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
    for (const id of Object.keys(SPRITES)) mk("npc-" + id, [0, 1].map(f => ({ key: "npc_" + id, frame: f })), id === "bip" ? 4 : 1.6);
  }

  create() {
    this.setupTextures();
    const W_ = MW * TS, H_ = MH * TS;
    this.cameras.main.setBounds(0, 0, W_, H_).setBackgroundColor("#0d0b11");
    this.mapImg = this.add.image(0, 0, "map").setOrigin(0).setDepth(0);
    this.glows = []; this.inter = []; this.npcs = [];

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
    for (const [x, y, t] of SIGNS) this.label(x * TS, y * TS, t, "#f5deb3", 3);
    this.add.text(38 * TS, 48.4 * TS, "MUSÉE 2046", { fontFamily: "VT323", fontSize: "14px", color: "#facc15" }).setOrigin(0.5).setDepth(3).setShadow(0, 0, "#facc15", 4, false, true);
    /* Portail du retour en 2026, au centre de la rotonde : instable (violet, il grésille) tant qu'il manque des souvenirs */
    this.portalSigil = this.add.image(PORTAL.x, PORTAL.y, "sigil").setDepth(1);
    this.portalGlow = this.add.image(PORTAL.x, PORTAL.y - 18, "glow").setScale(0.9, 1.6).setTint(0x67e8f9).setBlendMode("ADD").setDepth(PORTAL.y + 1).setAlpha(0.6);
    const zone = { type: "random", source: new Phaser.Geom.Ellipse(0, 0, 44, 22) };
    this.portalFxOk = this.add.particles(PORTAL.x, PORTAL.y - 4, "px", { speedY: { min: -30, max: -10 }, speedX: { min: -4, max: 4 }, lifespan: 1500, quantity: 1, frequency: 60, scale: { start: 1, end: 0 }, tint: [0x67e8f9, 0xfacc15, 0xffffff], blendMode: "ADD", emitZone: zone }).setDepth(PORTAL.y + 2);
    this.portalFxBad = this.add.particles(PORTAL.x, PORTAL.y - 4, "px", { speedY: { min: -46, max: -6 }, speedX: { min: -18, max: 18 }, lifespan: { min: 300, max: 1300 }, quantity: 1, frequency: 45, scale: { start: 1.2, end: 0 }, tint: [0xc084fc, 0xf472b6, 0x67e8f9], blendMode: "ADD", emitZone: zone }).setDepth(PORTAL.y + 2);
    this.portalLabel = this.add.text(PORTAL.x, PORTAL.y - 46, "RETOUR EN 2026", { fontFamily: "VT323", fontSize: "11px", color: "#67e8f9" }).setOrigin(0.5).setDepth(5000);
    this.portalStable = null;
    this.addPortal();

    this.buildNpcs();
    this.buildTeleporters();
    this.buildObjects();
    this.buildReserves();

    /* Joueur */
    const st = (W.pos && isFloor(Math.floor(W.pos.x / TS), Math.floor((W.pos.y - 3) / TS))) ? W.pos : START;
    this.pos = { x: st.x, y: st.y };
    this.hero = this.add.sprite(st.x, st.y, "hero", 34).setOrigin(0.5, 30 / 32);
    this.heroShadow = this.add.image(st.x, st.y, "glow").setScale(0.28, 0.1).setTint(0x000000).setAlpha(0.6).setDepth(1);
    this.lantern = this.add.image(st.x, st.y - 12, "glow").setScale(3.2).setTint(0xffe2b0).setBlendMode("ADD").setAlpha(0.1).setDepth(4000);
    this.dir = "up"; this.stepT = 0; this.lying = 0; this.locked = false; this.target = null; this.atPortal = false;
    this.touch = { up: false, down: false, left: false, right: false };
    this.idle = 0; this.eyes = 0; this.eyesTo = 0; this.eyesAuto = false; this.trace = []; this.traceT = 0; this.padT = 0; this.syncT = 0;

    this.buildDream();

    /* Poussière dorée (seulement dans l'écran : avant, 97 % des grains naissaient hors champ), étincelles du réveil */
    const dd = Game.dims();
    if (!REDUCED) this.dust = this.add.particles(0, 0, "px", { x: { min: 0, max: dd.w + 60 }, y: { min: 0, max: dd.h + 40 }, lifespan: { min: 4000, max: 9000 }, speedX: { min: -4, max: 4 }, speedY: { min: -4, max: 3 }, alpha: { start: 0.4, end: 0 }, scale: 0.5, frequency: 550, tint: 0xfff0c8, blendMode: "ADD" }).setScrollFactor(0).setDepth(6000);
    this.sparks = this.add.particles(0, 0, "px", { speed: { min: 20, max: 110 }, lifespan: { min: 700, max: 1500 }, gravityY: 40, scale: { start: 1, end: 0 }, tint: [0xfacc15, 0xfff3c4, 0xffffff], blendMode: "ADD", emitting: false }).setDepth(6001);
    this.tpSparks = this.add.particles(0, 0, "px", { speed: { min: 30, max: 140 }, lifespan: { min: 400, max: 1000 }, scale: { start: 1.2, end: 0 }, tint: [0x67e8f9, 0xa5f3fc, 0xffffff], blendMode: "ADD", emitting: false }).setDepth(6001);

    /* Caméra */
    this.follow = this.add.zone(st.x, st.y - 8, 1, 1);
    const cam = this.cameras.main;
    cam.startFollow(this.follow, true, 0.12, 0.12);
    cam.setRoundPixels(true);
    this.fx = null;
    if (this.renderer.type === Phaser.WEBGL) {
      try {
        this.renderer.pipelines.addPostPipeline("MuseeAmbiance", AmbiancePipeline);
        cam.setPostPipeline("MuseeAmbiance");
        const fx = cam.getPostPipeline("MuseeAmbiance");
        this.fx = Array.isArray(fx) ? fx[0] : fx;
      } catch (e) { console.warn("Shader d'ambiance indisponible", e); }
      if (!this.fx && cam.postFX) cam.postFX.addVignette(0.5, 0.5, 0.95, 0.35);
    }
    this.syncWorld(true);
    Game.scene = this; Game.ready = true;
    UI.onSceneReady();
  }

  label(x, y, t, color, depth, size = 11, bg = "#1a120c") {
    return this.add.text(x, y, t, { fontFamily: "VT323", fontSize: size + "px", color, backgroundColor: bg, padding: { x: 3, y: 0 } }).setOrigin(0.5).setDepth(depth).setAlpha(0.92);
  }
  addGlow(x, y, color, scale, alpha, flicker) {
    const g = this.add.image(x, y, "glow").setScale(scale).setTint(color).setBlendMode("ADD").setAlpha(alpha).setDepth(2);
    if (flicker && !REDUCED) this.glows.push({ g, a: alpha, ph: Math.random() * 10 });
    return g;
  }
  // Ajoute un objet avec lequel on peut interagir (touche E)
  addInter(o) { this.inter.push(o); return o; }

  addPortal() {
    this.addInter({
      kind: "portal", x: PORTAL.x, y: PORTAL.y, near: P => Math.abs(PORTAL.x - P.x) < 26 && Math.abs(PORTAL.y - P.y) < 16,
      prompt: () => this.portalStable ? "E · Rentrer en 2026" : "E · Emprunter le portail instable", act: () => UI.portal(),
    });
  }
  // Le portail se stabilise quand les 99 souvenirs sont restaurés
  syncPortal() {
    const ok = portalStable(), s = stats();
    const txt = ok ? "RETOUR EN 2026" : `PORTAIL INSTABLE · ${s.saved}/${TOTAL}`;
    if (this.portalLabel.text !== txt) this.portalLabel.setText(txt);
    if (ok === this.portalStable) return;
    this.portalStable = ok;
    this.portalLabel.setColor(ok ? "#67e8f9" : "#f0abfc");
    this.portalSigil.setTint(ok ? 0xffffff : 0xe9d5ff);
    this.portalGlow.setTint(ok ? 0x67e8f9 : 0xc084fc);
    if (ok) { this.portalFxBad.stop(); this.portalFxOk.start(); } else { this.portalFxOk.stop(); this.portalFxBad.start(); }
  }

  /* ---------- Visiteurs ---------- */
  buildNpcs() {
    for (const d of NPC_DEFS) {
      const x = d.x * TS + 8, y = d.y * TS + 16;
      let s;
      if (d.id === "dormeuse") s = this.add.image(x, y, "dormeuse").setOrigin(0.5, 1).setDepth(y);
      else s = this.add.sprite(x, y, "npc_" + d.spr, 0).setOrigin(0.5, 1).setDepth(y).play({ key: "npc-" + d.spr, startFrame: d.x % 2 });
      if (d.holo) { s.setAlpha(0.85); this.add.image(x, y - 2, "glow").setScale(0.7, 0.35).setTint(0x67e8f9).setBlendMode("ADD").setAlpha(0.5).setDepth(1); }
      if (d.id === "paul" && !REDUCED) this.add.particles(x, y - 22, "px", { speedY: { min: -12, max: -6 }, speedX: { min: -2, max: 2 }, lifespan: 1300, frequency: 500, scale: { start: 0.6, end: 0.2 }, alpha: { start: 0.8, end: 0 }, tint: 0xe0f7ff, emitZone: { type: "random", source: new Phaser.Geom.Rectangle(-5, 0, 10, 4) } }).setDepth(y + 1);
      const shadow = this.add.image(x, y - 1, "glow").setScale(d.wide ? 0.6 : 0.3, 0.1).setTint(0x000000).setAlpha(0.55).setDepth(1);
      const n = { d, s, x, y, shadow, pi: 0, pt: 0, hidden: false };
      this.npcs.push(n);
      this.addInter({
        kind: "npc", npc: n, near: P => !n.hidden && Math.abs(n.x - P.x) < (d.wide ? 30 : 22) && Math.abs(n.y - P.y) < 22,
        label: () => d.role ? `${d.name} · ${d.role}` : d.name, at: () => ({ x: n.x, y: n.y - (d.wide ? 18 : 28) }),
        prompt: () => `E · Parler à ${d.name}`, act: () => UI.talk(d, n),
      });
    }
  }
  yannLeaves() {
    const n = this.npcs.find(n => n.d.id === "yann"); if (!n) return;
    n.leaving = true;
    this.tweens.add({ targets: n.s, x: PORTAL.x, y: PORTAL.y, duration: REDUCED ? 10 : 2200, ease: "Sine.easeInOut", onUpdate: () => n.s.setDepth(n.s.y),
      onComplete: () => { this.tpSparks.explode(40, PORTAL.x, PORTAL.y - 10); Sound.whoosh(); this.tweens.add({ targets: n.s, alpha: 0, scaleY: 1.6, duration: 500, onComplete: () => { n.leaving = false; this.syncWorld(true); } }); } });
  }

  /* ---------- Téléporteurs ---------- */
  buildTeleporters() {
    this.pads = [];
    const mkPad = (id, tx, ty, inHub) => {
      const x = tx * TS, y = ty * TS;
      const img = this.add.image(x, y, "pad0").setDepth(1.2);
      const glow = this.add.image(x, y - 6, "glow").setScale(0.75, 0.9).setTint(0x67e8f9).setBlendMode("ADD").setAlpha(0).setDepth(y + 2);
      const lab = inHub ? this.label(x, y + 13, TP_LABEL[id], "#a5f3fc", 3, 10, "#0c1626") : null;
      const pad = { id, x, y, inHub, img, glow, lab };
      this.pads.push(pad);
      this.addInter({
        kind: "pad", pad, near: P => pad.vis !== false && Math.hypot((P.x - x) / 15, (P.y - y) / 9) < 1,
        label: () => inHub ? TP_LABEL[id] : null, at: () => ({ x, y: y - 14 }),
        prompt: () => this.padPrompt(pad), act: () => this.padAct(pad),
      });
      return pad;
    };
    for (const id of TP_ORDER) mkPad(id, TPADS[id][0], TPADS[id][1], false);
    mkPad("reserves", TPADS.reserves[0], TPADS.reserves[1], false);
    for (const id of TP_ORDER) mkPad(id, HUB_PADS[id][0], HUB_PADS[id][1], true);
    mkPad("reserves", HUB_PADS.reserves[0], HUB_PADS.reserves[1], true);
    this.add.particles(0, 0, "px", { lifespan: 900, speedY: { min: -26, max: -10 }, scale: { start: 0.8, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0x67e8f9, 0xa5f3fc], blendMode: "ADD", frequency: 140, emitting: !REDUCED,
      emitCallback: null, emitZone: { type: "random", source: { getRandomPoint: v => { const on = this.pads.filter(p => p.vis !== false && tpOn(p.id)); const p = on[Math.floor(Math.random() * on.length)] || { x: -99, y: -99 }; v.x = p.x + (Math.random() - 0.5) * 22; v.y = p.y + (Math.random() - 0.5) * 8; return v; } } } }).setDepth(2000);
  }
  padPrompt(pad) {
    const id = pad.id;
    if (!tpOn(id)) {
      if (id === "insolite" && !pad.inHub && this.padT > 0) return `Chargement… ${this.loadPct()} %`;
      return pad.inHub ? `${TP_LABEL[id]} · pas encore activé` : "E · Téléporteur éteint";
    }
    return pad.inHub ? `E · Aller : ${TP_LABEL[id]}` : "E · Téléporteur → salle des pas perdus";
  }
  loadPct() { const t = this.padT; return t < 1.4 ? Math.floor(t / 1.4 * 64) : t < 2.2 ? 12 : t < 4.6 ? Math.floor(12 + (t - 2.2) / 2.4 * 85) : t < 5.8 ? 97 + Math.floor((t - 4.6) / 0.6) : 99; }
  padAct(pad) {
    const id = pad.id, R = TP_RULES[id];
    if (!tpOn(id)) {
      if (pad.inHub) { UI.toast(`Ce téléporteur s'allume depuis sa salle. ${R.hint ? R.hint.replace(/^Éteint\. /, "") : ""}`); return; }
      if (R.special === "reboot") {
        W.tpInfo = (W.tpInfo || 0) + 1;
        if (W.tpInfo === 1) UI.toast("« Erreur 404 : téléporteur introuvable. » Avez-vous essayé de l'éteindre et de le rallumer ?");
        else if (W.tpInfo === 2) { UI.toast("Vous l'éteignez. Clic. Plus rien ne bouge."); Sound.beep([300, 150], 0.1, "square", 0.03); }
        else { this.activatePad("informatique", "Vous le rallumez… Ça marche !"); Ach.unlock("tpinfo"); }
        return;
      }
      UI.toast(R.hint || "Ce téléporteur est éteint.");
      return;
    }
    if (pad.inHub) { this.teleportTo(TPADS[id][0] * TS, TPADS[id][1] * TS + 6); return; }
    if (id === "scandales" && !restoredTitle("La mauvaise enveloppe des Oscars")) {
      const others = TP_ORDER.filter(o => o !== "scandales" && tpOn(o));
      const dest = others[Math.floor(Math.random() * others.length)] || "entree";
      this.teleportTo(TPADS[dest][0] * TS, TPADS[dest][1] * TS + 6, () => { UI.toast(`« Et la destination est… la salle des pas perdus ! » Ah non, pardon. Mauvaise enveloppe : ${TP_LABEL[dest]}.`, 5000); Ach.unlock("tpscan"); });
      return;
    }
    this.teleportTo(HUB_PADS[id][0] * TS, HUB_PADS[id][1] * TS + 6);
  }
  activatePad(id, msg) {
    if (W.tp[id]) return;
    W.tp[id] = true;
    if (msg !== false) {
      for (const p of this.pads.filter(p => p.id === id)) this.tpSparks.explode(24, p.x, p.y - 4);
      Sound.beep([523, 784, 1047], 0.08, "triangle", 0.04);
      UI.toast(msg || `Téléporteur activé : ${TP_LABEL[id]}. Il est relié à la salle des pas perdus.`);
      saveGame();
    }
    Ach.check();
  }
  teleportTo(x, y, after) {
    if (this.locked) return;
    const cam = this.cameras.main, P = this.pos;
    this.locked = true; Sound.whoosh();
    this.tpSparks.explode(36, P.x, P.y - 10);
    cam.flash(260, 103, 232, 249);
    this.hero.setAlpha(0);
    this.time.delayedCall(REDUCED ? 60 : 240, () => {
      P.x = x; P.y = y; this.follow.setPosition(x, y - 8); cam.centerOn(x, y - 8);
      this.tpSparks.explode(36, x, y - 10);
      this.tweens.add({ targets: this.hero, alpha: 1, duration: 260 });
      this.locked = false; PR.st.tps++; Ach.check(); after && after();
    });
  }

  /* ---------- Horloges, pages, escalier ---------- */
  buildObjects() {
    CLOCKS.forEach((c, i) => {
      this.add.image(c.x * TS, c.y * TS, "clock").setDepth(1.6);
      this.addInter({
        kind: "clock", near: P => Math.abs(P.x - c.x * TS) < 14 && P.y - c.y * TS > 14 && P.y - c.y * TS < 46,
        prompt: () => "E · Regarder l'horloge", act: () => UI.lookClock(i),
      });
    });
    // Page 1, au sol de la salle des pas perdus
    const p1 = PAGE_SPOTS[0];
    this.page1 = this.add.image(p1.x * TS, p1.y * TS, "page").setDepth(1.3).setAngle(-12);
    this.addInter({ kind: "page", near: P => !W.pages[0] && Math.hypot(P.x - p1.x * TS, P.y - p1.y * TS - 6) < 16, prompt: () => "E · Ramasser la feuille", act: () => UI.findPage(0) });
    // Page 3 : invisible les yeux ouverts, on la trouve à tâtons
    const p3 = PAGE_SPOTS[2];
    this.addInter({ kind: "page", near: P => !W.pages[2] && W.f.page3seen && Math.hypot(P.x - p3.x * TS, P.y - p3.y * TS - 6) < 16, prompt: () => "E · Tâtonner sur le sol", act: () => UI.findPage(2) });
    // Escalier secret, là où tout commence
    this.stairs = this.add.image(START.x, START.y + 4, "stairs").setOrigin(0.5, 0.75).setDepth(1.25).setVisible(false);
    this.addInter({ kind: "stairs", near: P => W.f.stairs && Math.hypot(P.x - START.x, P.y - START.y) < 18, prompt: () => "E · Descendre dans la Salle 0", act: () => UI.descend() });
    // Le centième tableau, une fois écrit, dans la rotonde
    this.easelRot = this.add.image(EASEL_ROTONDE.x * TS, EASEL_ROTONDE.y * TS, "easel1").setOrigin(0.5, 1).setDepth(EASEL_ROTONDE.y * TS).setVisible(false);
    this.easelGlow = this.add.image(EASEL_ROTONDE.x * TS, EASEL_ROTONDE.y * TS - 20, "glow").setScale(1.2).setTint(0xffd27a).setBlendMode("ADD").setAlpha(0).setDepth(2);
    this.addInter({
      kind: "wish", near: P => !!PR.wish && Math.abs(P.x - EASEL_ROTONDE.x * TS) < 22 && P.y - EASEL_ROTONDE.y * TS > 0 && P.y - EASEL_ROTONDE.y * TS < 26,
      label: () => "n° 100 · 2026", at: () => ({ x: EASEL_ROTONDE.x * TS, y: EASEL_ROTONDE.y * TS - 36 }), prompt: () => "E · Lire le centième tableau", act: () => UI.openWish(),
    });
  }

  /* ---------- Salle 0 : les réserves ---------- */
  buildReserves() {
    const s = SPACES.find(s => s.id === "reserves");
    const items = [...RES.north.map(x => ({ x: x * TS, fy: s.y - 2 })), ...RES.rack.map(x => ({ x: x * TS, fy: s.y + 4 }))];
    items.forEach((o, i) => {
      const y = o.fy * TS + 16, standY = (o.fy + 2) * TS;
      this.add.image(o.x, y - 16, "cone").setOrigin(0.5, 0).setBlendMode("ADD").setTint(0xc4b5fd).setAlpha(0.16).setDepth(2);
      this.add.image(o.x, y, "res" + i).setDepth(1.5);
      const it = RES_ITEMS[i];
      this.addInter({
        kind: "res", near: P => Math.abs(P.x - o.x) < 22 && P.y - standY >= 0 && P.y - standY < 30,
        label: () => `${it[1]} · ${it[2]}`, at: () => ({ x: o.x, y: y - 15 }), prompt: () => "E · Soulever le drap", act: () => UI.openReserve(i),
      });
    });
    const m = RES.mur;
    this.add.image(m.x * TS, m.y * TS + 8, "plaque").setDepth(1.5);
    this.addInter({ kind: "mur", near: P => Math.abs(P.x - m.x * TS) < 34 && P.y - (m.y + 2) * TS >= 0 && P.y - (m.y + 2) * TS < 30, label: () => "Le mur des noms", at: () => ({ x: m.x * TS, y: m.y * TS - 6 }), prompt: () => "E · Lire le mur", act: () => UI.readMur() });
    const st = RES.stairs;
    this.add.image(st.x * TS, st.y * TS, "stairs").setOrigin(0.5, 0.75).setDepth(1.25).setFlipY(true);
    this.addInter({ kind: "up", near: P => Math.hypot(P.x - st.x * TS, P.y - st.y * TS) < 20, prompt: () => "E · Remonter à l'entrée", act: () => this.teleportTo(START.x, START.y + 18) });
    const e = RES.easel, l = RES.lectern, c = RES.core;
    this.add.image(e.x * TS, e.y * TS, "easel0").setOrigin(0.5, 1).setDepth(e.y * TS);
    this.addInter({ kind: "easel", near: P => Math.abs(P.x - e.x * TS) < 20 && P.y - e.y * TS > 0 && P.y - e.y * TS < 26, label: () => "n° 100 · ????", at: () => ({ x: e.x * TS, y: e.y * TS - 36 }), prompt: () => "E · Regarder le cadre vide", act: () => UI.emptyFrame() });
    this.add.image(l.x * TS, l.y * TS, "lectern").setOrigin(0.5, 1).setDepth(l.y * TS);
    this.addInter({ kind: "lectern", near: P => Math.abs(P.x - l.x * TS) < 18 && P.y - l.y * TS > 0 && P.y - l.y * TS < 26, label: () => "Registre des visiteurs", at: () => ({ x: l.x * TS, y: l.y * TS - 26 }), prompt: () => "E · Lire le registre", act: () => UI.readRegistre() });
    this.add.image(c.x * TS, c.y * TS, "pedestal").setOrigin(0.5, 1).setDepth(c.y * TS);
    this.orb = this.add.image(c.x * TS, c.y * TS - 30, "glow").setScale(0.9).setTint(0x67e8f9).setBlendMode("ADD").setDepth(c.y * TS + 1);
    this.orbCore = this.add.image(c.x * TS, c.y * TS - 30, "glow").setScale(0.32).setTint(0xffffff).setBlendMode("ADD").setDepth(c.y * TS + 2);
    this.add.particles(c.x * TS, c.y * TS - 30, "px", { speed: { min: 4, max: 16 }, lifespan: 1600, frequency: 120, scale: { start: 0.7, end: 0 }, tint: [0x67e8f9, 0xf0abfc, 0xffffff], blendMode: "ADD" }).setDepth(c.y * TS + 3);
    this.addInter({ kind: "core", near: P => Math.abs(P.x - c.x * TS) < 22 && P.y - c.y * TS > 0 && P.y - c.y * TS < 28, label: () => "Mnémosyne", at: () => ({ x: c.x * TS, y: c.y * TS - 50 }), prompt: () => "E · Parler à Mnémosyne", act: () => UI.talkCore() });
    // Tant qu'on ne l'a pas découverte, la Salle 0 est recouverte de vide
    this.cover = [
      this.add.rectangle((s.x - 2) * TS, (s.y - 3) * TS, (s.w + 2) * TS, (s.h + 5) * TS, 0x0d0b11).setOrigin(0).setDepth(3000),
      this.add.rectangle((s.x + s.w) * TS, (s.y - 2) * TS, 8, (s.h + 4) * TS, 0x0d0b11).setOrigin(0).setDepth(3000),
    ];
  }

  /* ---------- Les yeux fermés : ce que le musée a oublié ---------- */
  buildDream() {
    this.veil = this.add.rectangle(-50, -50, 5000, 5000, 0x050818).setOrigin(0).setScrollFactor(0).setDepth(7000).setAlpha(0);
    const D = this.dream = this.add.container(0, 0).setDepth(7100).setAlpha(0);
    INSCR.forEach((ins, i) => {
      const x = ins.x * TS, y = ins.y * TS;
      D.add(this.add.image(x, y, "glyph_" + ins.dir).setBlendMode("ADD").setTint(0x9ff6ff));
      D.add(this.add.text(x, y + 19, ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][i], { fontFamily: "VT323", fontSize: "10px", color: "#cffafe" }).setOrigin(0.5).setAlpha(0.8));
    });
    D.add(this.add.image(START.x, START.y - 2, "startglyph").setBlendMode("ADD").setTint(0xf0abfc));
    for (const [x, y, t] of DREAM_TEXT) D.add(this.add.text(x * TS, y * TS, t, { fontFamily: "VT323", fontSize: t.length < 8 ? "28px" : "11px", color: "#a5f3fc" }).setOrigin(0.5).setAlpha(t.length < 8 ? 0.35 : 0.75));
    const p3 = PAGE_SPOTS[2];
    this.page3 = this.add.image(p3.x * TS, p3.y * TS, "page").setBlendMode("ADD").setTint(0xcffafe).setAngle(8);
    D.add(this.page3);
    // Contour de la salle cachée, sous l'entrée
    const s = SPACES.find(s => s.id === "reserves"), g = this.add.graphics();
    g.lineStyle(1, 0xf0abfc, 0.55);
    for (let x = s.x * TS; x < (s.x + s.w) * TS; x += 8) { g.lineBetween(x, s.y * TS, x + 4, s.y * TS); g.lineBetween(x, (s.y + s.h) * TS, x + 4, (s.y + s.h) * TS); }
    for (let y = s.y * TS; y < (s.y + s.h) * TS; y += 8) { g.lineBetween(s.x * TS, y, s.x * TS, y + 4); g.lineBetween((s.x + s.w) * TS, y, (s.x + s.w) * TS, y + 4); }
    this.resOutline = g; D.add(g);
    this.resText = this.add.text((s.x + s.w / 2) * TS, (s.y + 2) * TS, "0", { fontFamily: "VT323", fontSize: "40px", color: "#f0abfc" }).setOrigin(0.5).setAlpha(0.4);
    D.add(this.resText);
    // Les Oubliés
    this.ghosts = GHOSTS.map(gd => {
      const x = gd.x * TS + 8, y = gd.y * TS + 16;
      const s = this.add.sprite(x, y, "npc_ghost", 0).setOrigin(0.5, 1).setBlendMode("ADD").setAlpha(0.85).play({ key: "npc-ghost", startFrame: gd.x % 2 });
      const halo = this.add.image(x, y - 12, "glow").setScale(0.9, 1.3).setTint(0x67e8f9).setBlendMode("ADD").setAlpha(0.35);
      D.add(halo); D.add(s);
      return { d: gd, s, halo, x, y };
    });
  }
  // Une touche de marche pendant que les yeux sont fermés : on dessine le chemin au lieu de marcher
  drawInput(dir) {
    if (this.eyes < 0.5 || G.state !== "explore") { if (this.eyesAuto && this.eyes < 0.5) { this.eyesTo = 0; this.eyesAuto = false; } return; }
    this.trace.push(dir); this.traceT = 0;
    Sound.beep([{ up: 784, right: 659, down: 523, left: 587 }[dir]], 0.12, "sine", 0.05);
    UI.drawTrace(this.trace);
    if (this.trace.length >= CODE.length) this.checkTrace();
  }
  checkTrace() {
    const tr = this.trace, P = this.pos;
    const ok = tr.length === CODE.length && tr.every((d, i) => d === CODE[i]);
    let pre = 0; while (pre < tr.length && tr[pre] === CODE[pre]) pre++;
    const atStart = Math.hypot(P.x - START.x, P.y - START.y) < 20;
    if (ok && atStart && !W.f.stairs) this.openPassage();
    else if (ok && atStart) UI.toast("L'escalier est déjà ouvert, sous vos pieds.");
    else if (ok) UI.toast("Le chemin est juste… mais ce n'est pas ici que tout commence.", 5000);
    else if (atStart && pre >= 4) { UI.toast("Le sol frémit sous vos pieds… puis plus rien.", 4000); this.cameras.main.shake(300, 0.002); }
    else Sound.beep([200, 160], 0.14, "sine", 0.03);
    this.time.delayedCall(700, () => { this.trace = []; UI.drawTrace(this.trace); });
  }
  openPassage() {
    W.f.stairs = true; saveGame();
    Ach.unlock("passage");
    this.cameras.main.shake(900, 0.006);
    Sound.rumble(); Sound.beep([98, 92, 87, 82, 73], 0.22, "sawtooth", 0.025);
    this.time.delayedCall(900, () => {
      this.eyesTo = 0; this.eyesAuto = false;
      this.stairs.setVisible(true).setAlpha(0); this.tweens.add({ targets: this.stairs, alpha: 1, duration: 1200 });
      this.sparks.explode(60, START.x, START.y - 4);
      UI.toast("Sous le tapis, un escalier s'ouvre. Là où tout commence.", 5500);
    });
  }
  ghostThanks(id) {
    const g = this.ghosts.find(g => g.d.id === id); if (!g) return;
    this.tweens.add({ targets: g.s, y: g.y - 6, duration: 1600, ease: "Sine.easeOut" });
    g.s.setTint(0xffe9a8); g.halo.setTint(0xffd27a).setAlpha(0.6);
    this.sparks.explode(50, g.x, g.y - 14);
  }

  // Collision : petite boîte aux pieds du joueur contre les murs et les obstacles
  blocked(x, y) {                               // appelé jusqu'à 15 fois par image : aucune allocation
    const x0 = x - 5, x1 = x + 5, y0 = y - 6, y1 = y - 1;
    const tx0 = Math.floor(x0 / TS), tx1 = Math.floor(x1 / TS), ty0 = Math.floor(y0 / TS), ty1 = Math.floor(y1 / TS);
    if (!isFloor(tx0, ty0) || !isFloor(tx1, ty0) || !isFloor(tx0, ty1) || !isFloor(tx1, ty1)) return true;
    for (let i = 0; i < SOLIDS.length; i++) { const s = SOLIDS[i]; if (!s.off && x1 > s.x0 && x0 < s.x1 && y1 > s.y0 && y0 < s.y1) return true; }
    return false;
  }
  // Culling : Phaser dessine tous les objets de la scène, même hors de l'écran. On écarte ceux qui sont loin de la caméra
  // (filtre de caméra, indépendant de la visibilité réglée par le jeu). Le musée compte environ 470 objets ; à l'écran, une centaine.
  cull() {
    const cam = this.cameras.main, v = cam.worldView, z = cam.zoom, c = this._cv || (this._cv = { x: 1e9, y: 1e9, z: 0, n: 0 });
    const n = this.children.list.length;
    if (Math.abs(c.x - v.x) < 12 && Math.abs(c.y - v.y) < 12 && c.z === z && c.n === n) return;
    c.x = v.x; c.y = v.y; c.z = z; c.n = n;
    const m = 56 / z, x0 = v.x - m, y0 = v.y - m, x1 = v.right + m, y1 = v.bottom + m, id = cam.id, list = this.children.list;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.scrollFactorX !== 1 || o === this.mapImg || o.displayWidth === undefined || o.type === "ParticleEmitter" || o.type === "Container") continue;
      const w = o.displayWidth, h = o.displayHeight, L = o.x - o.originX * w, T = o.y - o.originY * h;
      const f = (L > x1 || L + w < x0 || T > y1 || T + h < y0) ? (o.cameraFilter | id) : (o.cameraFilter & ~id);
      if (f !== o.cameraFilter) o.cameraFilter = f;
    }
  }
  // Qualité automatique : si l'ordinateur n'arrive pas à suivre (moins de 45 images/s pendant 3 s), on retire les effets
  // les plus coûteux, un par un : d'abord le shader d'ambiance, puis les particules décoratives.
  watchFps() {
    const now = performance.now(), delta = now - (this._lt || now); this._lt = now;
    if (!delta || delta > 250 || G.state !== "explore") { this.slowT = 0; return; }
    this.fpsAvg = this.fpsAvg ? this.fpsAvg * 0.95 + delta * 0.05 : delta;
    this.slowT = this.fpsAvg > 22 ? (this.slowT || 0) + delta / 1000 : 0;
    if (this.slowT < 3) return;
    this.slowT = 0; this.fpsAvg = 0;
    if (this.fx) { this.cameras.main.resetPostPipeline(); this.fx = null; console.info("Qualité auto : shader d'ambiance désactivé"); }
    else if (this.dust) { this.dust.stop(); this.dust = null; console.info("Qualité auto : poussière désactivée"); }
  }
  // Sol sous les pieds, pour le bruit des pas : tapis, pierre, ou pierre qui résonne (Salle 0)
  surfaceAt(x, y) {
    const tx = x / TS, ty = (y - 3) / TS;
    if (CARPETS.some(([cx, cy, w, h]) => tx >= cx && tx < cx + w && ty >= cy && ty < cy + h)) return "carpet";
    const s = spaceAt(x, y - 4);
    return s && s.id === "reserves" ? "echo" : "stone";
  }
  moveBy(dx, dy) {
    const P = this.pos;
    if (dx && !this.blocked(P.x + dx, P.y)) P.x += dx;
    else if (dx && !dy) for (const n of [2, -2, 4, -4, 6, -6]) if (!this.blocked(P.x + dx, P.y + n) && !this.blocked(P.x, P.y + Math.sign(n))) { P.y += Math.sign(n); break; }  // glisse dans les portes
    if (dy && !this.blocked(P.x, P.y + dy)) P.y += dy;
    else if (dy && !dx) for (const n of [2, -2, 4, -4, 6, -6]) if (!this.blocked(P.x + n, P.y + dy) && !this.blocked(P.x + Math.sign(n), P.y)) { P.x += Math.sign(n); break; }
  }

  // Met le décor à jour selon l'avancement (escalier, Salle 0, Yann, téléporteurs, centième tableau…)
  syncWorld(force) {
    this.syncPortal();
    for (const id of Object.keys(TP_RULES)) {
      const R = TP_RULES[id];
      if (!W.tp[id] && R.ok && R.ok()) this.activatePad(id, force || id === "entree" || id === "scandales" || id === "reserves" ? false : undefined);
    }
    for (const p of this.pads) {
      const vis = p.id !== "reserves" || !!W.f.reserves;
      p.vis = vis; p.img.setVisible(vis); p.lab && p.lab.setVisible(vis);
      const on = vis && tpOn(p.id);
      if (p.on !== on) { p.on = on; p.img.setTexture(on ? "pad1" : "pad0"); if (p.lab) p.lab.setColor(on ? "#a5f3fc" : "#6a6680"); }
    }
    const yann = this.npcs.find(n => n.d.id === "yann");
    if (yann && !yann.leaving) {
      const gone = !!W.f.yannGone;
      yann.hidden = gone; yann.s.setVisible(!gone).setAlpha(1).setScale(1); yann.shadow.setVisible(!gone); yann.d.solid.off = gone;
      if (!gone) yann.s.setPosition(yann.x, yann.y).setDepth(yann.y);
    }
    for (const c of this.cover) c.setVisible(!W.f.reserves);
    if (this.resOutline) { this.resOutline.setVisible(!W.f.reserves); this.resText.setVisible(!W.f.reserves); }
    if (!this.stairs.visible || force) this.stairs.setVisible(!!W.f.stairs).setAlpha(1);
    this.page1.setVisible(!W.pages[0]); this.page3.setVisible(!W.pages[2]);
    this.easelRot.setVisible(!!PR.wish); this.easelGlow.setAlpha(PR.wish ? 0.25 : 0); EASEL_ROTONDE.solid.off = !PR.wish;
    const og = this.ghosts.find(g => g.d.id === "oubliee");
    if (og) { const done = W.q.ghost === 2; og.s.setTint(done ? 0xffe9a8 : 0xffffff); og.halo.setTint(done ? 0xffd27a : 0x67e8f9); }
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000), T = this.touch, P = this.pos;
    for (const g of this.glows) g.g.setAlpha(g.a * (0.8 + 0.2 * Math.sin(time / 90 + g.ph) * Math.sin(time / 37 + g.ph * 2)));
    const exploring = G.state === "explore" && !this.locked && this.lying <= 0;

    /* Yeux fermés : on s'endort si l'on reste immobile, ou touche F */
    if (exploring && this.eyesTo === 0 && !document.querySelector(".overlay.open")) {
      this.idle += dt;
      if (this.idle > 14) { this.eyesTo = 1; this.eyesAuto = true; Sound.eyes(true); }
    } else if (!exploring && this.eyes < 0.5) { this.idle = 0; if (this.eyesTo === 1 && G.state !== "explore") this.eyesTo = 0; }
    const sp = this.eyesAuto && this.eyesTo === 1 ? 0.45 : 1.8;
    const before = this.eyes;
    this.eyes += Math.sign(this.eyesTo - this.eyes) * Math.min(Math.abs(this.eyesTo - this.eyes), sp * dt);
    if (this.eyes !== before || this._lid !== undefined) this.applyEyes(before);
    const blind = this.eyes >= 0.5;

    let mx = 0, my = 0;
    if (exploring && !blind) {
      mx = (KEYS.right || T.right ? 1 : 0) - (KEYS.left || T.left ? 1 : 0);
      my = (KEYS.down || T.down ? 1 : 0) - (KEYS.up || T.up ? 1 : 0);
      if (mx || my) {
        const l = Math.hypot(mx, my), spd = (KEYS.run ? RUN : SPEED) * dt;
        const ox = P.x, oy = P.y;
        this.moveBy(mx / l * spd, my / l * spd);
        const moved = Math.hypot(P.x - ox, P.y - oy);
        PR.st.dist += moved; if (KEYS.run && moved > 0) PR.st.run += dt;
        this.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? "right" : "left") : (my > 0 ? "down" : "up");
        if ((this.stepT -= dt) < 0) { this.stepT = KEYS.run ? 0.24 : 0.34; if (moved > 0.2) Sound.step(this.surfaceAt(P.x, P.y), KEYS.run); }
        this.idle = 0;
      }
    }
    if (G.state === "explore") { updateDecay(dt, UI.onLost); W.t += dt; PR.st.play += dt; }

    // Sprite du joueur
    const v = this.hero, moving = mx || my;
    v.setPosition(Math.round(P.x), Math.round(P.y)).setDepth(blind ? 7050 : P.y);
    v.setTint(blind ? 0x9fd8ff : 0xffffff);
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

    // Robot de ménage : il fait sa ronde (sauf pendant qu'on lui parle)
    for (const n of this.npcs) {
      if (!n.d.path || G.state === "dialog") continue;
      const path = n.d.path, tgt = path[(n.pi + 1) % path.length], tx = tgt[0] * TS + 8, ty = tgt[1] * TS + 16;
      const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy), stepv = 22 * dt;
      if (d < stepv) { n.x = tx; n.y = ty; n.pi = (n.pi + 1) % path.length; }
      else { n.x += dx / d * stepv; n.y += dy / d * stepv; if (Math.abs(dx) > 0.5) n.s.setFlipX(dx < 0); }
      n.s.setPosition(Math.round(n.x), Math.round(n.y)).setDepth(n.y); n.shadow.setPosition(n.x, n.y - 1);
    }
    // Hologramme : il flotte et grésille
    for (const n of this.npcs) if (n.d.holo) { n.s.y = n.y - 2 + Math.sin(time / 500) * 1.5; n.s.setAlpha(0.72 + (Math.random() < 0.04 ? -0.4 : 0.12 * Math.sin(time / 70))); }
    for (const n of this.npcs) if (!n.d.path && !n.d.holo && n.d.id !== "dormeuse" && n.d.id !== "paul" && !n.leaving) n.s.setFlipX(P.x < n.x - 4);

    // Ce qu'il y a devant le joueur (tableau, visiteur, téléporteur, objet…)
    this.target = null;
    if (this.lying <= 0 && !this.locked) {
      if (blind) {
        let best = 80;
        for (const g of this.ghosts) { const d = Math.hypot(g.x - P.x, g.y - P.y); if (d < best) { best = d; this.target = { kind: "ghost", g, label: g.d.name, at: { x: g.x, y: g.y - 30 }, prompt: `E · Parler à ${g.d.name}`, act: () => UI.talkGhost(g.d, g) }; } }
      } else {
        let best = 99;
        for (const o of this.pS) {
          const p = o.p, dx = Math.abs(p.x - P.x), dy = P.y - p.standY;
          if (dx < 22 && dy >= 0 && dy < 30) { const d = dx + dy * 0.6 + (this.dir === "up" ? 0 : 6); if (d < best) { best = d; this.target = { kind: "painting", p }; } }
        }
        if (!this.target) for (const it of this.inter) if (it.near(P)) { this.target = it; break; }
      }
    }
    this.near = this.target && this.target.kind === "painting" ? this.target.p : null;
    this.atPortal = !!(this.target && this.target.kind === "portal");

    // Téléporteurs à activation spéciale
    const onPad = id => { const t = this.target; return t && t.kind === "pad" && !t.pad.inHub && t.pad.id === id; };
    if (!W.tp.technologie && onPad("technologie") && KEYS.run && moving) { this.activatePad("technologie", "Grande vitesse ! Le téléporteur s'allume."); Ach.unlock("tptech"); }
    if (!W.tp.insolite && onPad("insolite") && !blind) {
      this.padT += dt;
      if (this.padT > 6.2) { this.padT = 0; this.activatePad("insolite", "Chargement terminé. (Il était à 99 % depuis 2031.)"); Ach.unlock("tpins"); }
    } else this.padT = 0;

    // Yeux fermés : inscriptions vues, page cachée repérée
    if (blind) {
      const here = spaceAt(P.x, P.y - 4);
      if (here) INSCR.forEach((ins, i) => { if (ins.room === here.id && !W.seen.includes(i)) { W.seen.push(i); Ach.unlock("inscription"); Ach.check(); } });
      if (here && here.id === "nuit" && !W.pages[2] && !W.f.page3seen) { W.f.page3seen = true; UI.toast("Là, dans un coin de la rotonde, une feuille qui brille… Il faudra la retrouver à tâtons, les yeux ouverts.", 5500); }
      if ((this.traceT += dt) > 3 && this.trace.length) { this.trace = []; UI.drawTrace(this.trace); }
    }

    // Tableaux : usure, scintillement, lumière des restaurés
    for (const o of this.pS) {
      const p = o.p, lvl = paintingLevel(p);
      if (lvl !== p._lvl) { const ct = this.textures.get("pt" + p.id); drawPaintingTex(p, ct.context); ct.refresh(); p._lvl = lvl; }
      if (this.cine) continue;
      o.s.x = p.x + (p.glitch > 0 && !p.restored ? Phaser.Math.Between(-1, 1) : 0);
      const danger = !p.restored && !p.lost && p.decay > 0.75;
      o.s.setTint(danger && Math.sin(time / 140) > 0.6 ? 0xff9a9a : 0xffffff);
      o.cone.setAlpha(p.lost ? 0.05 : p.restored ? 0.34 + 0.05 * Math.sin(time / 600 + p.id) : this.near === p ? 0.32 : 0.2);
      o.cone.setTint(p.restored ? 0xffe08a : danger ? 0xff8a7a : 0xffd59a);
      o.pool.setAlpha(p.restored ? 0.22 : this.near === p ? 0.2 : 0.1);
    }
    // Portail : pulsation calme s'il est stable ; sinon il grésille (lumière qui saute, étiquette qui tremble)
    if (this.portalStable) { this.portalGlow.setAlpha(0.5 + 0.2 * Math.sin(time / 300)); this.portalSigil.setAlpha(1); this.portalLabel.setX(PORTAL.x); }
    else if (!REDUCED) {
      const drop = Math.random() < 0.07;
      this.portalGlow.setAlpha(drop ? 0.12 : 0.45 + 0.25 * Math.sin(time / 90) * Math.sin(time / 37));
      this.portalSigil.setAlpha(drop ? 0.45 : 0.85 + 0.15 * Math.sin(time / 50));
      this.portalLabel.setX(PORTAL.x + (Math.random() < 0.05 ? Phaser.Math.Between(-2, 2) : 0));
    } else this.portalGlow.setAlpha(0.45);
    // Un tableau qui grésille sous vos yeux fait un petit bruit d'électricité statique
    const np = this.near;
    if (np && np.glitch > 0 && !np._crk && !np.restored) { np._crk = true; Sound.crackle(); }
    if (np && np.glitch <= 0) np._crk = false;
    // Shader : les yeux fermés, l'image passe au bleu et ondule
    if (this.fx) this.fx.dream = this.eyes >= 0.5 ? Math.min(1, (this.eyes - 0.5) * 2.2) : 0;
    this.cull();
    this.watchFps();
    for (const p of this.pads) p.glow.setAlpha(p.on ? 0.22 + 0.08 * Math.sin(time / 260 + p.x) : 0);
    this.orb.setScale(0.9 + 0.08 * Math.sin(time / 400)); this.orbCore.setAlpha(0.7 + 0.3 * Math.sin(time / 230));
    if (PR.wish) this.easelGlow.setAlpha(0.22 + 0.06 * Math.sin(time / 500));
    if ((this.syncT += dt) > 0.4) { this.syncT = 0; this.syncWorld(false); }
  }

  // Paupières : elles se ferment jusqu'au noir, puis la vision « intérieure » s'ouvre
  applyEyes(before) {
    const e = this.eyes, lid = Math.max(0, 1 - Math.abs(2 * e - 1));
    if (this._lid !== lid) { this._lid = lid; UI.setLids(lid); }
    const dreamA = e >= 0.5 ? Math.min(1, (e - 0.5) * 2.2) : 0;
    this.veil.setAlpha(e >= 0.5 ? 0.86 : 0); this.dream.setAlpha(dreamA);
    document.body.classList.toggle("dreaming", e >= 0.5);
    if (before < 1 && e >= 1) {
      if (!W.f.eyes) { W.f.eyes = true; UI.toast("Les yeux fermés, le musée vous montre ce qu'il a oublié. (F ou Échap : rouvrir les yeux)", 6500); }
      Ach.unlock("yeux"); UI.updateHints();
    }
    if (before >= 0.5 && e < 0.5) { this.trace = []; UI.drawTrace(this.trace); }
    if (e === 0) this._lid = undefined;
  }
  toggleEyes() {
    if (G.state !== "explore" || this.locked || this.lying > 0) return;
    this.eyesTo = this.eyesTo ? 0 : 1; this.eyesAuto = false; this.idle = 0;
    Sound.eyes(!!this.eyesTo); Sound.beep(this.eyesTo ? [392, 330] : [330, 392], 0.1, "sine", 0.018);
  }
}

/* ---------- Textures des objets du rêve ---------- */
function texGlyph(dir) {                      // flèche tracée au sol, dans un cercle
  const c = mkCanvas(40, 40), g = c.getContext("2d");
  g.strokeStyle = "#fff"; g.lineWidth = 1;
  g.setLineDash([3, 3]); g.beginPath(); g.arc(20, 20, 18, 0, 6.283); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(20, 20, 14, 0, 6.283); g.stroke();
  g.translate(20, 20); g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -10); g.lineTo(8, 1); g.lineTo(3, 1); g.lineTo(3, 9); g.lineTo(-3, 9); g.lineTo(-3, 1); g.lineTo(-8, 1); g.closePath(); g.fill();
  return c;
}
function texStartGlyph() {                    // le cercle « là où tout commence »
  const c = mkCanvas(48, 26), g = c.getContext("2d");
  g.strokeStyle = "#fff"; g.lineWidth = 1;
  for (const r of [1, 0.75, 0.42]) { g.beginPath(); g.ellipse(24, 13, 22 * r, 11 * r, 0, 0, 6.283); g.stroke(); }
  g.fillStyle = "#fff"; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.fillRect(Math.round(24 + Math.cos(a) * 17) - 1, Math.round(13 + Math.sin(a) * 8.5) - 1, 2, 2); }
  return c;
}
function texPlaque() {                        // le mur des noms : une grande plaque gravée
  const c = mkCanvas(84, 26), g = c.getContext("2d");
  g.fillStyle = "#1a1220"; g.fillRect(0, 0, 84, 26); g.fillStyle = "#8a7a5a"; g.fillRect(1, 1, 82, 24); g.fillStyle = "#c9b896"; g.fillRect(3, 3, 78, 20);
  g.fillStyle = "#8a7a5a"; for (let y = 6; y < 21; y += 3) for (let x = 6; x < 78; x += 7 + ((x * y) % 5)) g.fillRect(x, y, 3 + ((x + y) % 3), 1);
  g.fillStyle = "#5a4a2a"; g.font = "bold 9px serif"; g.textAlign = "center"; g.fillText("MERCI", 42, 16);
  return c;
}

/* ---------- Interface entre le jeu et l'UI ---------- */
const Game = {
  game: null, scene: null, ready: false,
  // Facteur d'agrandissement entier en pixels physiques : pixels nets, et le jeu remplit toujours toute la fenêtre
  dims() {
    const dpr = window.devicePixelRatio || 1, w = innerWidth, h = innerHeight;
    const kd = Math.max(1, Math.round(Math.min(w * dpr / VW, h * dpr / VH)));
    const z = kd / dpr;
    return { z, w: Math.ceil(w / z), h: Math.ceil(h / z) };
  },
  async start() {
    if (this.game) return;
    await Promise.all([loadAssetImages(), loadPhotos()]);
    buildMuseum();
    try { await Promise.race([document.fonts.load("12px VT323"), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* police indisponible */ }
    const d = this.dims();
    this.game = new Phaser.Game({
      type: Phaser.AUTO, parent: "game-wrap", width: d.w, height: d.h, pixelArt: true, roundPixels: true, powerPreference: "high-performance",
      backgroundColor: "#0d0b11", scale: { mode: Phaser.Scale.NONE, zoom: d.z },
      input: { keyboard: false }, audio: { noAudio: true }, banner: false,
      scene: [MuseumScene],
    });
    const refit = () => this.fit();
    addEventListener("resize", refit);
    document.addEventListener("fullscreenchange", () => setTimeout(refit, 60));
    if (window.visualViewport) visualViewport.addEventListener("resize", refit);
  },
  fit() {
    if (!this.game || !this.game.scale || !this.game.isBooted) return;
    const d = this.dims(), sc = this.game.scale;
    if (Math.abs(sc.zoom - d.z) > 1e-6) sc.setZoom(d.z);
    if (sc.width !== d.w || sc.height !== d.h) sc.resize(d.w, d.h);
    const cv = this.game.canvas;
    if (cv && (Math.abs(parseFloat(cv.style.width) - d.w * d.z) > 1 || Math.abs(parseFloat(cv.style.height) - d.h * d.z) > 1)) sc.refresh();
  },
  player() { return this.scene && this.scene.pos; },
  screenPos(x, y) {
    const s = this.scene, c = s.cameras.main, b = s.scale.canvasBounds, k = b.width / s.scale.width;
    return { x: b.left + (x - c.worldView.x) * k * c.zoom, y: b.top + (y - c.worldView.y) * k * c.zoom };
  },
  zoomInto(p, done) {
    const s = this.scene, c = s.cameras.main, d = REDUCED ? 200 : 800;
    s.locked = true; s.dir = "up"; c.stopFollow(); c.pan(p.x, p.y, d, "Sine.easeInOut"); c.zoomTo(7, d, "Cubic.easeIn");
    s.time.delayedCall(d, done);
  },
  sleep() { if (this.game) this.game.loop.sleep(); },
  wake() { if (this.game) this.game.loop.wake(); },
  // Vue floue (réveil) : par le shader si possible, sinon en CSS
  blur(k) {
    const fx = this.scene && this.scene.fx;
    if (fx) fx.blur = k; else document.getElementById("game-wrap").style.filter = k > 0 ? `blur(${(k * 6).toFixed(1)}px)` : "";
  },
  wakeAt(p) {
    this.game.loop.wake();
    const s = this.scene, c = s.cameras.main;
    c.setZoom(1); s.pos.x = p.x - 4; s.pos.y = p.standY + 18;
    if (s.blocked(s.pos.x, s.pos.y)) s.pos.y = p.standY + 8;
    s.follow.setPosition(s.pos.x, s.pos.y - 8); c.startFollow(s.follow, true, 0.12, 0.12); c.centerOn(s.pos.x, s.pos.y - 8);
    s.lying = 1; s.locked = true; s.dir = "up";
    s.sparks.explode(70, p.x, p.y);
  },
  backFrom() {                                 // après une cinématique revue depuis la fiche
    this.game.loop.wake();
    const s = this.scene, c = s.cameras.main;
    c.setZoom(1); c.startFollow(s.follow, true, 0.12, 0.12); s.locked = false;
  },
  standUp() {
    const s = this.scene;
    s.tweens.add({ targets: s, lying: 0, duration: REDUCED ? 1 : 450, ease: "Sine.easeOut", onComplete: () => { s.locked = false; } });
  },
  resetPlayer() {
    const s = this.scene; if (!s) return;
    s.pos.x = START.x; s.pos.y = START.y; s.dir = "up"; s.eyes = 0; s.eyesTo = 0; s.idle = 0; s.applyEyes(0);
    s.follow.setPosition(START.x, START.y - 8); s.cameras.main.centerOn(START.x, START.y - 8);
    s.syncWorld(true);
  },
  yannLeaves() { this.scene && this.scene.yannLeaves(); },
  ghostThanks(id) { this.scene && this.scene.ghostThanks(id); },
  toggleEyes() { this.scene && this.scene.toggleEyes(); },
  openEyes() { const s = this.scene; if (s && s.eyesTo) { s.eyesTo = 0; s.eyesAuto = false; } },
  teleportTo(x, y, after) { this.scene && this.scene.teleportTo(x, y, after); },

  /* ---------- Plans de cinéma pour les fins ---------- */
  cineOverview(ms, done) {
    const s = this.scene, c = s.cameras.main;
    s.cine = true; s.locked = true; c.stopFollow(); c.removeBounds();
    const hT = W.f.reserves ? 82 : 65, z = Math.min(c.width / (80 * TS), c.height / (hT * TS));
    c.pan(39 * TS, hT / 2 * TS, ms, "Sine.easeInOut"); c.zoomTo(z, ms, "Sine.easeInOut");
    s.time.delayedCall(ms, () => done && done());
  },
  cineLights(ms, done) {                       // les tableaux s'allument un à un, dans l'ordre chronologique
    const s = this.scene, list = s.pS.slice().sort((a, b) => a.p.year - b.p.year || a.p.id - b.p.id);
    list.forEach((o, i) => s.time.delayedCall(i * ms / list.length, () => {
      o.cone.setAlpha(0.9).setTint(0xfff1b8); o.pool.setAlpha(0.5); o.s.setTint(0xffffff);
      s.sparks.explode(10, o.p.x, o.p.y);
      if (i % 3 === 0) Sound.beep([392 * Math.pow(2, (i % 24) / 12)], 0.08, "triangle", 0.025);
    }));
    s.time.delayedCall(ms + 400, () => done && done());
  },
  cineDarken(ms, done) {                       // L'Oubli : les tableaux s'éteignent un à un
    const s = this.scene, list = s.pS.slice().sort(() => Math.random() - 0.5);
    list.forEach((o, i) => s.time.delayedCall(i * ms / list.length, () => { o.cone.setAlpha(0); o.pool.setAlpha(0); o.s.setTint(0x2a2830); if (i % 4 === 0) Sound.beep([110 - i % 30], 0.12, "sine", 0.02); }));
    s.tweens.add({ targets: s.mapImg, alpha: 0.25, duration: ms });
    s.time.delayedCall(ms + 300, () => done && done());
  },
  cineFadeWorld(ms) {                          // Mnémosyne : les murs s'effacent, il ne reste que les tableaux
    const s = this.scene;
    s.tweens.add({ targets: [s.mapImg, ...s.npcs.map(n => n.s), s.hero], alpha: 0, duration: ms });
    for (const o of s.pS) { o.cone.setAlpha(0.6).setTint(0xfff1b8); }
  },
  cineEnd() {                                  // retour à la normale après une fin
    const s = this.scene, c = s.cameras.main;
    s.cine = false; s.locked = false; s.mapImg.setAlpha(1); s.hero.setAlpha(1);
    for (const n of s.npcs) n.s.setAlpha(1);
    c.setZoom(1); c.setBounds(0, 0, MW * TS, MH * TS); c.startFollow(s.follow, true, 0.12, 0.12); c.centerOn(s.pos.x, s.pos.y - 8);
    s.syncWorld(true);
  },
  cinePortal(done, unstable) {                 // on entre dans le portail (s'il est instable, il secoue et vire au violet)
    const s = this.scene, c = s.cameras.main;
    s.locked = true; c.stopFollow();
    s.tweens.add({ targets: s.pos, x: PORTAL.x, y: PORTAL.y + 2, duration: 600, ease: "Sine.easeInOut" });
    c.pan(PORTAL.x, PORTAL.y - 10, 900, "Sine.easeInOut"); c.zoomTo(4, 1400, "Cubic.easeIn");
    s.time.delayedCall(700, () => {
      s.tpSparks.explode(80, PORTAL.x, PORTAL.y - 10); Sound.whoosh(); s.tweens.add({ targets: s.hero, alpha: 0, duration: 500 });
      if (unstable) { if (!REDUCED) c.shake(700, 0.006); c.flash(400, 192, 132, 252); Sound.crackle(); Sound.rumble(1); }
    });
    s.time.delayedCall(1400, () => done && done());
  },
};
