"use strict";
// Interface : HUD, mini-plan, fiche détaillée des tableaux, séquence du souvenir
// (zoom → cinéma 3D → évanouissement → réveil), accueil, version texte, fin, commandes tactiles.

const $ = id => document.getElementById(id);
let ended = false;

/* ---------- Petits outils d'affichage ---------- */
let toastTimer = 0;
function toast(msg, ms = 3400) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  $("live").textContent = msg;
}
function updateHud() {
  const s = stats();
  $("count").textContent = `${s.saved} / ${TOTAL}`;
  $("barfill").style.width = (s.saved / TOTAL * 100) + "%";
  $("lost").textContent = G.mode === "calme" ? "Visite tranquille" : `${s.lost} perdu${s.lost > 1 ? "s" : ""} · ${s.danger} en danger`;
  $("lost").classList.toggle("warn", G.mode !== "calme" && s.danger > 0);
}
let lastPlace = "";
function updatePlace(pos) {
  const s = spaceAt(pos.x, pos.y - 4);
  if (!s || s.id === lastPlace) return;
  lastPlace = s.id;
  const r = s.room, t = SPACE_TEXT[s.id];
  $("rn-title").textContent = r ? r.name : t[0];
  if (r) {
    const list = paintings.filter(p => p.room === r), done = list.filter(p => p.restored).length;
    $("rn-sub").textContent = `${r.sub} · ${done}/${list.length} restaurés`;
    Sound.beep([330, 440], 0.07, "sine", 0.03);
  } else $("rn-sub").textContent = t[1];
  $("roomname").style.borderColor = r ? r.color : "";
}
let labelKey = "", promptKey = "", npcLine = 0, npcT = 0, lastNpc = null;
function updateLabelAndPrompt(dt) {
  const s = Game.scene, show = G.state === "explore" && s && Game.ready && s.lying <= 0;
  const p = show ? s.near : null, npc = show && !p ? s.nearNpc : null, portal = show && s.atPortal;
  if (npc !== lastNpc) { lastNpc = npc; npcLine = 0; npcT = 0; }
  if (npc && (npcT += dt) > 3.2) { npcT = 0; npcLine = (npcLine + 1) % npc.lines.length; }
  // Étiquette au-dessus du tableau, ou bulle du visiteur
  const lk = p ? `p${p.id}:${p.restored}:${p.lost}:${Math.round(p.decay * 100)}` : npc ? `n${npc.x}:${npcLine}` : "";
  const lab = $("label");
  if (lk !== labelKey) {
    labelKey = lk;
    lab.style.display = lk ? "block" : "none";
    lab.classList.toggle("bubble", !!npc);
    if (p) lab.textContent = p.restored ? `${p.year} · ${p.title}` : p.lost ? "Souvenir perdu à jamais" : `Souvenir effacé à ${Math.round(p.decay * 100)} %`;
    else if (npc) lab.textContent = "« " + npc.lines[npcLine] + " »";
  }
  if (p || npc) {
    const sp = p ? Game.screenPos(p.x, p.y - 15) : Game.screenPos(npc.x, npc.y - 30);
    lab.style.transform = `translate(${Math.round(sp.x)}px, ${Math.round(sp.y)}px) translate(-50%, -100%)`;
  }
  // Bouton d'action
  const key = p && !p.lost ? (p.restored ? "E · Ouvrir la fiche du souvenir" : "E · Entrer dans le tableau") : portal ? "E · Rentrer en 2026" : "";
  if (key !== promptKey) { promptKey = key; $("prompt").style.display = key ? "block" : "none"; $("prompt").textContent = key; }
}

/* ---------- Mini-plan du musée ---------- */
const mm = $("minimap"), mctx = mm.getContext("2d");
const MMK = 2;
let mmBg = null;
function drawMinimap() {
  if (!Game.ready) return;
  if (!mmBg) {
    mmBg = document.createElement("canvas"); mmBg.width = mm.width; mmBg.height = mm.height;
    const g = mmBg.getContext("2d");
    g.fillStyle = "#0d0b11"; g.fillRect(0, 0, mm.width, mm.height);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (isFloor(x, y)) {
      const s = SPACES.find(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
      g.fillStyle = s && s.room ? s.room.color + "55" : "#4a4254"; g.fillRect(x * MMK, y * MMK, MMK, MMK);
    }
    g.font = "bold 10px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    for (const s of SPACES) if (s.room) { g.fillStyle = s.room.color; g.fillText(s.room.name.match(/\d+/)[0], (s.x + s.w / 2) * MMK, (s.y + s.h / 2) * MMK); }
  }
  mctx.drawImage(mmBg, 0, 0);
  for (const p of paintings) {
    if (p.x == null) continue;
    mctx.fillStyle = p.restored ? "#facc15" : p.lost ? "#52525b" : p.decay > 0.75 ? "#f87171" : "#e7e5e4";
    mctx.fillRect(Math.round(p.x / TS * MMK) - 1, Math.round((p.standY / TS - 1) * MMK), 2, 2);
  }
  mctx.fillStyle = "#67e8f9"; mctx.fillRect(PORTAL.x / TS * MMK - 2, PORTAL.y / TS * MMK - 2, 4, 4);
  const pl = Game.player();
  if (pl) { mctx.fillStyle = "#fff"; mctx.fillRect(pl.x / TS * MMK - 2, pl.y / TS * MMK - 3, 5, 5); mctx.fillStyle = "#ef4444"; mctx.fillRect(pl.x / TS * MMK - 1, pl.y / TS * MMK - 2, 3, 3); }
}

/* ---------- Fiche détaillée d'un souvenir restauré ---------- */
let ficheP = null;
function openFiche(p) {
  ficheP = p;
  const ph = p.photo;
  $("fi-room").textContent = p.room.name;
  $("fi-room").style.color = p.room.color;
  $("fi-title").textContent = p.title;
  $("fi-year").textContent = p.year;
  $("fi-text").textContent = p.text;
  const img = $("fi-img");
  if (ph) { img.src = ph.img; img.alt = `Photo : ${ph.art || p.title}`; img.style.display = "block"; } else img.style.display = "none";
  $("fi-credit").innerHTML = ph ? `Photo : ${esc(ph.author || "auteur inconnu")} · ${esc(ph.license)} · <a href="${esc(ph.filePage)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : "";
  const future = Number(p.year) > 2026;
  $("fi-hist-title").textContent = future ? "Ce que l'on sait aujourd'hui" : "L'histoire";
  $("fi-extract").textContent = ph && ph.extract ? ph.extract : "";
  $("fi-more").innerHTML = ph && ph.url ? `<a href="${esc(ph.url)}" target="_blank" rel="noopener">Lire l'article « ${esc(ph.art)} » sur Wikipédia ↗</a>` : "";
  $("fi-future").style.display = future ? "block" : "none";
  openOverlay("fiche", "fi-replay");
  $("fiche").querySelector(".card").scrollTop = 0;
}
const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Séquence du souvenir ---------- */
const UI = {
  onSceneReady() { updateHud(); lastPlace = ""; mmBg = null; },
  act() {
    const s = Game.scene; if (!s || G.state !== "explore" || s.lying > 0) return;
    if (s.near) { if (s.near.restored) openFiche(s.near); else UI.startMemory(s.near); }
    else if (s.atPortal) UI.openFinale(true);
    else if (s.nearNpc) { npcT = 99; }
  },
  clickPainting(p) {
    if (G.state !== "explore" || document.querySelector(".overlay.open")) return;
    if (p.restored) { openFiche(p); return; }
    if (p.lost) { toast("Ce souvenir est perdu à jamais…"); return; }
    if (Game.scene.near === p) UI.startMemory(p);
    else toast("Approchez-vous du tableau pour entrer dedans.");
  },
  startMemory(p) {
    if (G.state !== "explore" || p.lost) return;
    G.state = "zoom"; promptKey = labelKey = "x";
    Sound.beep([392, 523, 659, 784], 0.09, "triangle", 0.05);
    Game.zoomInto(p, () => {
      G.state = "cinema"; document.body.classList.add("in-cinema");
      Game.sleep();
      Cinema.start(p, () => afterCinema(p));
    });
  },
  replay(p) {
    closeOverlay("fiche");
    G.state = "cinema"; promptKey = labelKey = "x";
    document.body.classList.add("in-cinema");
    Game.sleep();
    Cinema.start(p, () => {
      $("black").classList.add("show");
      setTimeout(() => {
        Game.backFrom(p);
        document.body.classList.remove("in-cinema");
        $("black").classList.remove("show");
        G.state = "explore";
      }, REDUCED ? 300 : 900);
    });
  },
  onLost(p) {
    toast(`Un souvenir s'est effacé à jamais : salle « ${shortName(p.room)} ».`);
    Sound.beep([220, 165], 0.18, "sawtooth", 0.03);
    updateHud(); checkEnd();
  },
  openFinale(fromPortal) {
    const s = stats();
    $("f-score").textContent = `${s.saved} souvenir${s.saved > 1 ? "s" : ""} sauvé${s.saved > 1 ? "s" : ""} sur ${TOTAL}` +
      (s.lost ? `, ${s.lost} perdu${s.lost > 1 ? "s" : ""}` : "") + (s.left && fromPortal ? `, ${s.left} encore à sauver.` : ".");
    openOverlay("finale", "f-close");
    Sound.beep([523, 659, 784, 1047, 1319], 0.14, "triangle", 0.06);
  },
};
function afterCinema(p) {
  G.state = "black";
  $("black").classList.add("show");
  setTimeout(() => {
    const first = !p.restored;
    p.restored = true; p.decay = 0; p.glitch = 0;
    Game.wakeAt(p);
    document.body.classList.remove("in-cinema");
    $("black").classList.remove("show");
    G.state = "wake"; saveGame(); updateHud(); lastPlace = "";
    wakeUp(p, first);
  }, REDUCED ? 600 : 1900);
}
// Réveil : paupières qui clignent, vue floue, puis on se relève
const EYES = [[0, 0], [0.5, 0.35], [0.75, 0.05], [1.3, 0.7], [1.5, 0.15], [2.2, 1]];
function wakeUp(p, first) {
  const t0 = performance.now(), cvs = $("game-wrap"), told = { v: false };
  const tick = now => {
    const t = (now - t0) / 1000 * (REDUCED ? 3 : 1);
    let o = 1;
    for (let i = 1; i < EYES.length; i++) if (t < EYES[i][0]) { const [a0, a] = EYES[i - 1], [a1, b] = EYES[i]; o = a + (b - a) * (t - a0) / (a1 - a0); break; }
    const h = ((1 - o) * 50).toFixed(1) + "vh";
    $("lid-top").style.height = h; $("lid-bottom").style.height = h;
    cvs.style.filter = o < 1 ? `blur(${((1 - o) * 6).toFixed(1)}px)` : "";
    if (t > 1 && !told.v) {
      told.v = true; Sound.beep([523, 659, 784, 1047], 0.12, "triangle", 0.05);
      toast(first ? `…Vous vous réveillez par terre. « ${p.title} » est restauré ! Cliquez dessus pour lire sa fiche.` : `…Le souvenir « ${p.title} » vous revient.`, 5200);
    }
    if (t < 2.3) requestAnimationFrame(tick);
    else { cvs.style.filter = ""; Game.standUp(); G.state = "explore"; checkEnd(); }
  };
  requestAnimationFrame(tick);
}
function checkEnd() {
  if (ended || stats().left > 0 || G.state !== "explore") return;
  ended = true; UI.openFinale(false);
}

/* ---------- Fenêtres (focus piégé) ---------- */
let lastFocus = null, stateBeforeMenu = "explore";
function openOverlay(id, focusId) {
  lastFocus = document.activeElement;
  if (G.state === "explore") { stateBeforeMenu = "explore"; G.state = "menu"; }
  $(id).classList.add("open"); $(focusId).focus();
}
function closeOverlay(id) {
  $(id).classList.remove("open");
  if (!document.querySelector(".overlay.open") && G.state === "menu") G.state = stateBeforeMenu;
  if (document.activeElement) document.activeElement.blur();
}
document.addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const o = document.querySelector(".overlay.open"); if (!o) return;
  const f = [...o.querySelectorAll("button, a[href]")].filter(x => x.offsetParent);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});
addEventListener("keydown", e => {
  if (e.code === "KeyM" && !e.repeat) { toggleSound(); return; }
  if (G.state === "cinema") {
    if (["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (!e.repeat) Cinema.skip(); }
    if (e.code === "Escape" && !Cinema.outroAt) { Cinema.outroAt = Cinema.t; Voice.stop(); }
    return;
  }
  if (e.code === "Escape") { const o = document.querySelector(".overlay.open:not(#intro)"); if (o) closeOverlay(o.id); return; }
  if (document.querySelector(".overlay.open")) return;
  if (G.state === "explore" && ["KeyE", "Enter", "Space"].includes(e.code) && !e.repeat) { e.preventDefault(); UI.act(); }
  if (G.state === "explore" && e.code === "Space") e.preventDefault();
});
$("cinema3d").addEventListener("pointerdown", () => Cinema.skip());
$("cinema2d").addEventListener("pointerdown", () => Cinema.skip());
$("prompt").addEventListener("click", () => UI.act());

/* ---------- Boutons ---------- */
function toggleSound() {
  Sound.on = !Sound.on;
  if (!Sound.on) Voice.stop();
  const b = $("btn-sound"); b.textContent = Sound.on ? "Son : oui" : "Son : non"; b.setAttribute("aria-pressed", Sound.on);
}
$("btn-sound").onclick = toggleSound;
$("btn-text").onclick = () => { if (G.state === "explore") openOverlay("textmode", "tm-close"); };
$("tm-close").onclick = () => closeOverlay("textmode");
$("fi-close").onclick = () => closeOverlay("fiche");
$("fi-replay").onclick = () => { if (ficheP) UI.replay(ficheP); };
$("f-close").onclick = () => closeOverlay("finale");
$("f-reset").onclick = () => { closeOverlay("finale"); restart(); };
$("btn-reset").onclick = () => { if (G.state === "explore" && confirm("Recommencer la visite depuis le début ?")) restart(); };
function restart() { resetPaintings(); Game.resetPlayer(); ended = false; updateHud(); G.state = "intro"; showIntro(); }
document.querySelectorAll(".overlay").forEach(o => o.addEventListener("pointerdown", e => { if (e.target === o && o.id !== "intro") closeOverlay(o.id); }));

/* ---------- Commandes tactiles ---------- */
document.querySelectorAll("[data-touch]").forEach(b => {
  const k = b.dataset.touch;
  const set = v => { const s = Game.scene; if (!s) return; if (k === "act") { if (v) UI.act(); return; } s.touch[k] = v; };
  b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => b.addEventListener(ev, () => set(false)));
});

/* ---------- Version texte accessible ---------- */
$("tm-body").innerHTML = ROOMS.map(r =>
  `<h3>${esc(r.name)}</h3><p class="sub">${esc(r.sub)}</p><ul>` +
  paintings.filter(p => p.room === r).map(p => `<li><b>${esc(p.year)} · ${esc(p.title)}</b> : ${esc(p.text)}` +
    (p.photo && p.photo.url ? ` <a href="${esc(p.photo.url)}" target="_blank" rel="noopener">(Wikipédia)</a>` : "") + "</li>").join("") + "</ul>").join("");

/* ---------- Accueil : le prompt tapé dans l'IA obscure ---------- */
const PROMPT_TXT = "fais un truc de ouf pour les 20 ans de la nuit de l'info stp";
let introTimer = 0;
function showIntro() {
  $("intro").classList.add("open");
  const hasSave = paintings.some(p => p.restored || p.lost);
  $("btn-resume").style.display = hasSave ? "inline-block" : "none";
  const el = $("intro-prompt"), story = $("intro-story");
  story.classList.remove("show"); el.textContent = ""; clearInterval(introTimer);
  const reveal = () => { story.classList.add("show"); (hasSave ? $("btn-resume") : $("btn-presse")).focus(); };
  if (REDUCED) { el.textContent = PROMPT_TXT; reveal(); return; }
  let i = 0;
  introTimer = setInterval(() => {
    el.textContent = PROMPT_TXT.slice(0, ++i);
    if (i >= PROMPT_TXT.length) {
      clearInterval(introTimer);
      setTimeout(() => { $("intro-card").classList.add("glitch"); Sound.beep([880, 440, 220, 110], 0.08, "square", 0.03); }, 300);
      setTimeout(() => { $("intro-card").classList.remove("glitch"); reveal(); }, 1200);
    }
  }, 35);
}
function begin(mode, fresh) {
  if (fresh) { resetPaintings(); Game.resetPlayer(); ended = false; }
  G.mode = mode;
  $("intro").classList.remove("open");
  document.activeElement && document.activeElement.blur();
  lastPlace = ""; updateHud(); G.state = "explore"; saveGame();
  Sound.beep([392, 523], 0.12, "triangle");
  toast("Les tableaux s'effacent : placez-vous devant l'un d'eux et appuyez sur E pour revivre le souvenir.", 5500);
}
$("btn-presse").onclick = () => begin("presse", true);
$("btn-calme").onclick = () => begin("calme", true);
$("btn-resume").onclick = () => begin(G.mode, false);

/* ---------- Boucle de l'interface ---------- */
let hudT = 0, mmT = 0, saveT = 0, lastT = performance.now();
function uiLoop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (Game.ready) {
    updateLabelAndPrompt(dt);
    const pl = Game.player();
    if (pl && G.state === "explore") updatePlace(pl);
    if ((mmT += dt) > 0.2) { mmT = 0; drawMinimap(); }
    if ((hudT += dt) > 0.5) { hudT = 0; updateHud(); }
    if (G.state === "explore" && (saveT += dt) > 5) { saveT = 0; saveGame(); }
  }
  requestAnimationFrame(uiLoop);
}
loadGame();
updateHud();
showIntro();
Game.start();
requestAnimationFrame(uiLoop);
addEventListener("beforeunload", () => { if (G.state !== "intro") saveGame(); });
