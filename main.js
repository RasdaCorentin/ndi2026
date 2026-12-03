"use strict";
// Chef d'orchestre : séquence tableau → cinéma → évanouissement → réveil, interface, entrées, boucle.

const $ = id => document.getElementById(id);
const seq = { state: "intro", t: 0, dur: 0, p: null, eyes: 1 };
let ended = false;

function setState(s) { seq.state = s; G.state = s; seq.t = 0; document.body.classList.toggle("in-cinema", s === "cinema" || s === "black"); }

/* ---------- Interface ---------- */
let toastTimer = 0;
function toast(msg, ms = 3200) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  $("live").textContent = msg;
}
function updateHud() {
  const s = stats();
  ROOMS.forEach(r => { r.done = 0; });
  paintings.forEach(p => { if (p.restored) p.room.done++; });
  $("count").textContent = `${s.saved} / ${TOTAL}`;
  $("barfill").style.width = (s.saved / TOTAL * 100) + "%";
  $("lost").textContent = G.mode === "calme" ? "Visite tranquille" : `${s.lost} perdu${s.lost > 1 ? "s" : ""} · ${s.danger} en danger`;
  $("lost").classList.toggle("warn", G.mode !== "calme" && s.danger > 0);
}
let lastPlace = "";
function updatePlace() {
  const r = roomAt(player.x, player.y), h = r ? null : hallAt(player.y);
  currentRoom = r;
  const key = r ? r.id : h ? h.name : "";
  if (key === lastPlace) return;
  lastPlace = key;
  $("rn-title").textContent = r ? r.emoji + " " + r.name : h ? h.name : "";
  $("rn-sub").textContent = r ? r.sub : h ? h.sub : "";
  if (r) Sound.beep([330, 440], 0.07, "sine", 0.03);
}
let promptKey = "";
function updatePrompt() {
  const p = nearP, show = seq.state === "explore" && p && !p.lost;
  const key = show ? (p.restored ? "E · Revoir le souvenir" : "E · Entrer dans le tableau") : "";
  if (key === promptKey) return;   // ne touche au DOM que si ça change
  promptKey = key;
  const el = $("prompt");
  el.style.display = show ? "block" : "none";
  if (show) el.textContent = key;
}

/* ---------- Séquence du souvenir ---------- */
function startMemory(p) {
  if (seq.state !== "explore" || p.lost) return;
  target = null; pendingP = null; keys.clear(); push = 0;
  setState("zoom"); seq.p = p; seq.dur = REDUCED ? 0.3 : 0.9;
  Sound.beep([392, 523, 659, 784], 0.09, "triangle", 0.05);
}
function enterCinema() {
  setState("cinema");
  Cinema.start(seq.p, afterCinema);
}
function afterCinema() {
  setState("black");
  const b = $("black"); b.classList.add("show");
  setTimeout(() => {
    const p = seq.p, first = !p.restored;
    p.restored = true; p.decay = 0; p.glitch = 0;
    const sp = standPoint(p); player.x = sp.x; player.y = sp.y + 4; player.dir = "down"; player.lying = 1;
    cam.x = player.x; cam.y = player.y;
    b.classList.remove("show");
    setState("wake"); seq.p = p; seq.eyes = 0;
    if (first) { burst(p.x, p.cy, p.room.color, 70); burst(p.x, p.cy, "#facc15", 40); }
    saveGame(); updateHud();
  }, REDUCED ? 600 : 1900);
}
const EYES = [[0, 0], [0.5, 0.35], [0.75, 0.05], [1.3, 0.7], [1.5, 0.15], [2.2, 1]];
function updateWake() {
  const t = REDUCED ? seq.t * 3 : seq.t;
  let o = 1;
  for (let i = 1; i < EYES.length; i++) {
    if (t < EYES[i][0]) { const [t0, a] = EYES[i - 1], [t1, b] = EYES[i]; o = a + (b - a) * (t - t0) / (t1 - t0); break; }
  }
  seq.eyes = o;
  cv.style.filter = o < 1 ? `blur(${((1 - o) * 7).toFixed(1)}px)` : "";
  if (t > 1.0 && !seq.told) {
    seq.told = true; Sound.beep([523, 659, 784, 1047], 0.12, "triangle", 0.05);
    toast(`…Vous vous réveillez par terre. « ${seq.p.title} » (${seq.p.year}) est restauré !`);
  }
  if (t > 2.5) player.lying = Math.max(0, 1 - (t - 2.5) / 0.5);
  if (t > 3.1) { player.lying = 0; cv.style.filter = ""; seq.told = false; setState("explore"); checkEnd(); }
}
function onLost(p) {
  toast(`💨 Un souvenir s'est effacé à jamais : salle « ${shortName(p.room)} ».`);
  Sound.beep([220, 165], 0.18, "sawtooth", 0.03);
  updateHud(); checkEnd();
}
function checkEnd() {
  if (ended || stats().left > 0 || seq.state !== "explore") return;
  ended = true;
  const s = stats();
  $("f-score").textContent = `${s.saved} souvenir${s.saved > 1 ? "s" : ""} sauvé${s.saved > 1 ? "s" : ""} sur ${TOTAL}` + (s.lost ? `, ${s.lost} perdu${s.lost > 1 ? "s" : ""}.` : ". Aucun souvenir perdu, bravo !");
  openOverlay("finale", "f-close");
  Sound.beep([523, 659, 784, 1047, 1319], 0.14, "triangle", 0.06);
}

/* ---------- Fenêtres (avec focus piégé) ---------- */
let lastFocus = null;
function openOverlay(id, focusId) {
  lastFocus = document.activeElement; keys.clear();
  $(id).classList.add("open"); $(focusId).focus();
  if (seq.state === "explore") setState("menu");
}
function closeOverlay(id) {
  $(id).classList.remove("open");
  if (!document.querySelector(".overlay.open") && seq.state === "menu") setState("explore");
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
document.addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const o = document.querySelector(".overlay.open"); if (!o) return;
  const f = [...o.querySelectorAll("button, a[href], [tabindex='0']")].filter(x => x.offsetParent);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});

/* ---------- Entrées ---------- */
addEventListener("keydown", e => {
  if (e.code === "KeyM" && !e.repeat) { toggleSound(); return; }
  if (seq.state === "cinema") {
    if (["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (!e.repeat) Cinema.skip(); }
    if (e.code === "Escape" && !Cinema.outroAt) Cinema.outroAt = Cinema.t;
    return;
  }
  if (e.code === "Escape") { const o = document.querySelector(".overlay.open:not(#intro)"); if (o) closeOverlay(o.id); return; }
  if (seq.state !== "explore") return;
  if (e.code in MOVE) { keys.add(e.code); target = null; pendingP = null; e.preventDefault(); }
  else if (e.key === "Shift") keys.add("Shift");
  else if (["KeyE", "Enter", "Space"].includes(e.code) && nearP && !e.repeat) { e.preventDefault(); startMemory(nearP); }
});
addEventListener("keyup", e => { keys.delete(e.code); if (e.key === "Shift") keys.delete("Shift"); });
addEventListener("blur", () => keys.clear());
cv.addEventListener("pointerdown", e => {
  if (seq.state !== "explore") return;
  const w = toWorld(e.clientX, e.clientY);
  const p = paintings.find(p => Math.abs(w.x - p.x) < PW / 2 + 6 && Math.abs(w.y - p.cy) < PH / 2 + 8);
  if (p) {
    if (p.lost) { toast("Ce souvenir s'est effacé à jamais."); return; }
    if (nearP === p) { startMemory(p); return; }
    target = standPoint(p); pendingP = p;
  } else { target = { x: w.x, y: w.y }; pendingP = null; }
});
$("prompt").addEventListener("click", () => nearP && startMemory(nearP));
$("cinema3d").addEventListener("pointerdown", () => Cinema.skip());
$("cinema2d").addEventListener("pointerdown", () => Cinema.skip());

function toggleSound() {
  Sound.on = !Sound.on;
  const b = $("btn-sound"); b.textContent = Sound.on ? "🔊 Son" : "🔇 Muet"; b.setAttribute("aria-pressed", Sound.on);
}
$("btn-sound").onclick = toggleSound;
$("btn-text").onclick = () => { if (seq.state === "explore") openOverlay("textmode", "tm-close"); };
$("tm-close").onclick = () => closeOverlay("textmode");
$("f-close").onclick = () => closeOverlay("finale");
$("f-reset").onclick = () => { closeOverlay("finale"); restart(); };
$("btn-reset").onclick = () => { if (seq.state === "explore" && confirm("Recommencer la visite depuis le début ?")) restart(); };
function restart() { resetGame(); ended = false; lastPlace = ""; updateHud(); setState("intro"); showIntro(); }
document.querySelectorAll(".overlay").forEach(o => o.addEventListener("pointerdown", e => {
  if (e.target === o && o.id !== "intro") closeOverlay(o.id);
}));

/* ---------- Version texte accessible ---------- */
$("tm-body").innerHTML = ROOMS.map(r =>
  `<h3>${r.emoji} ${r.name}</h3><p class="sub">${r.sub}</p><ul>` +
  r.items.map(i => `<li><b>${i[1]} · ${i[2]}</b> — ${i[3]}</li>`).join("") + "</ul>").join("");

/* ---------- Écran d'accueil : le prompt dans l'IA obscure ---------- */
const PROMPT_TXT = "fais un truc de ouf pour les 20 ans de la nuit de l'info stp";
function showIntro() {
  $("intro").classList.add("open");
  const hasSave = paintings.some(p => p.restored || p.lost);
  $("btn-resume").style.display = hasSave ? "inline-block" : "none";
  const el = $("intro-prompt"), story = $("intro-story");
  story.classList.remove("show"); el.textContent = "";
  if (REDUCED) { el.textContent = PROMPT_TXT; story.classList.add("show"); ($("btn-resume").offsetParent ? $("btn-resume") : $("btn-presse")).focus(); return; }
  let i = 0;
  const iv = setInterval(() => {
    el.textContent = PROMPT_TXT.slice(0, ++i);
    if (i >= PROMPT_TXT.length) {
      clearInterval(iv);
      setTimeout(() => { $("intro-card").classList.add("glitch"); Sound.beep([880, 440, 220, 110], 0.08, "square", 0.03); }, 300);
      setTimeout(() => { $("intro-card").classList.remove("glitch"); story.classList.add("show"); ($("btn-resume").offsetParent ? $("btn-resume") : $("btn-presse")).focus(); }, 1200);
    }
  }, 35);
}
function begin(mode, fresh) {
  if (fresh) { resetGame(); ended = false; }
  G.mode = mode;
  $("intro").classList.remove("open");
  lastPlace = ""; updateHud(); setState("explore"); saveGame();
  Sound.beep([392, 523], 0.12, "triangle");
  toast("Les tableaux s'abîment : entrez dedans pour revivre vos souvenirs de 2046 !", 4500);
  cv.focus();
}
$("btn-presse").onclick = () => begin("presse", true);
$("btn-calme").onclick = () => begin("calme", true);
$("btn-resume").onclick = () => begin(G.mode, false);

/* ---------- Boucle principale ---------- */
let last = performance.now(), hudT = 0, saveT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  seq.t += dt;
  if (seq.state === "explore") {
    updateWorld(dt); updatePlace();
    if ((hudT += dt) > 0.5) { hudT = 0; updateHud(); }
    if ((saveT += dt) > 5) { saveT = 0; saveGame(); }
  } else if (seq.state === "zoom" && seq.t >= seq.dur) enterCinema();
  else if (seq.state === "wake") updateWake();
  if (seq.state !== "cinema" && seq.state !== "black") drawWorld(now, dt);
  updatePrompt();
  requestAnimationFrame(frame);
}
loadGame();
updateHud();
showIntro();
requestAnimationFrame(frame);
addEventListener("beforeunload", () => { if (seq.state !== "intro") saveGame(); });
