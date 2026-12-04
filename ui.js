"use strict";
// Interface : HUD, mini-plan, dialogues, quêtes, fiches, séquence du souvenir
// (zoom → cinéma 3D → évanouissement → réveil), accueil, version texte (le catalogue), succès, plein écran.

const $ = id => document.getElementById(id);
const val = v => typeof v === "function" ? v() : v;
let ended = false;

/* ---------- Petits outils d'affichage ---------- */
let toastTimer = 0;
function toast(msg, ms = 3400, cls = "") {
  const el = $("toast"); el.textContent = msg; el.className = "panel show " + cls;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  $("live").textContent = msg;
}
// On n'écrit dans la page que si la valeur change (chaque écriture force le navigateur à recalculer la mise en page)
const setText = (el, v) => { if (el.textContent !== v) el.textContent = v; };
function updateHud() {
  const s = stats();
  setText($("count"), `${s.saved} / ${TOTAL}`);
  const w = (s.saved / TOTAL * 100) + "%"; if ($("barfill").style.width !== w) $("barfill").style.width = w;
  setText($("lost"), G.mode === "calme" ? "Visite tranquille" : `${s.lost} perdu${s.lost > 1 ? "s" : ""} · ${s.danger} en danger`);
  $("lost").classList.toggle("warn", G.mode !== "calme" && s.danger > 0);
  setText($("btn-ach"), `🏆 ${Ach.count()}`);
  updateQuests();
}
function updateQuests() {
  const q = W.q, L = [];
  if (q.clock === 1) L.push(`🕓 L'horloge arrêtée · ${W.clocks.filter(Boolean).length}/3 horloges`);
  if (q.pages === 1) L.push(`📄 Les pages arrachées · ${W.pages.filter(Boolean).length}/3 pages`);
  if (q.yann === 1) L.push(`🎒 Le Nuitudiant de 2007 · ${NDI_TITLES.filter(restoredTitle).length}/3 tableaux`);
  if (q.ghost === 1) L.push(`🤍 L'Oubliée · ${W.f.mur ? "lui rapporter ce que dit le mur" : "trouver le mur des noms"}`);
  const html = L.map(esc).join("<br>");
  if ($("quests").dataset.h !== html) { $("quests").dataset.h = html; $("quests").innerHTML = html; $("quests").style.display = L.length ? "block" : "none"; }
}
let lastPlace = "";
function updatePlace(pos) {
  const s = spaceAt(pos.x, pos.y - 4);
  if (!s || s.id === lastPlace) return;
  lastPlace = s.id; W.rooms[s.id] = 1;
  const r = s.room, t = SPACE_TEXT[s.id];
  $("rn-title").textContent = r ? r.name : t[0];
  if (r) {
    const list = paintings.filter(p => p.room === r), done = list.filter(p => p.restored).length;
    $("rn-sub").textContent = `${r.sub} · ${done}/${list.length} restaurés`;
    Sound.beep([330, 440], 0.07, "sine", 0.03);
  } else $("rn-sub").textContent = t[1];
  $("roomname").style.borderColor = r ? r.color : SPACE_TINT[s.id] || "";
  Ach.check();
}
let labelKey = "", promptKey = "", labelTr = "";
function updateLabelAndPrompt() {
  const s = Game.scene, show = G.state === "explore" && s && Game.ready && s.lying <= 0;
  const t = show ? s.target : null, p = t && t.kind === "painting" ? t.p : null;
  // Étiquette au-dessus de la chose regardée
  let txt = "";
  if (p) txt = p.restored ? `${p.year} · ${p.title}` : p.lost ? "Souvenir perdu à jamais" : `Souvenir effacé à ${Math.round(p.decay * 100)} %`;
  else if (t && t.label) txt = val(t.label) || "";
  const lab = $("label");
  if (txt !== labelKey) { labelKey = txt; lab.style.display = txt ? "block" : "none"; lab.textContent = txt; lab.classList.toggle("ghost", !!(t && t.kind === "ghost")); }
  if (txt) {
    const at = p ? { x: p.x, y: p.y - 15 } : val(t.at) || { x: s.pos.x, y: s.pos.y - 34 };
    const sp = Game.screenPos(at.x, at.y), tr = `translate(${Math.round(sp.x)}px, ${Math.round(sp.y)}px) translate(-50%, -100%)`;
    if (tr !== labelTr) { labelTr = tr; lab.style.transform = tr; }
  }
  // Bouton d'action
  let key = "";
  if (p) key = p.lost ? "" : p.restored ? "E · Ouvrir la fiche du souvenir" : "E · Entrer dans le tableau";
  else if (t) key = val(t.prompt) || "";
  if (show && s.eyes >= 0.5 && !key) key = "F · Rouvrir les yeux";
  if (key !== promptKey) { promptKey = key; $("prompt").style.display = key ? "block" : "none"; $("prompt").textContent = key; }
}

/* ---------- Mini-plan du musée ---------- */
const mm = $("minimap"), mctx = mm.getContext("2d");
const MMK = 2;
let mmBg = null, mmKey = "";
function drawMinimap() {
  if (!Game.ready) return;
  const key = W.f.reserves ? "r" : "-";
  if (!mmBg || key !== mmKey) {
    mmKey = key;
    mmBg = document.createElement("canvas"); mmBg.width = mm.width; mmBg.height = mm.height;
    const g = mmBg.getContext("2d");
    g.fillStyle = "#0d0b11"; g.fillRect(0, 0, mm.width, mm.height);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (isFloor(x, y)) {
      const s = SPACES.find(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
      if (s && s.hidden && !W.f.reserves) continue;
      const col = s && s.room ? s.room.color + "55" : s && SPACE_TINT[s.id] ? SPACE_TINT[s.id] + "44" : "#4a4254";
      g.fillStyle = col; g.fillRect(x * MMK, y * MMK, MMK, MMK);
    }
    g.font = "bold 10px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    for (const s of SPACES) {
      const n = s.room ? s.room.name.match(/\d+/)[0] : s.id === "hub" ? "⌘" : s.id === "reserves" && W.f.reserves ? "0" : "";
      if (n) { g.fillStyle = s.room ? s.room.color : SPACE_TINT[s.id]; g.fillText(n, (s.x + s.w / 2) * MMK, (s.y + s.h / 2) * MMK); }
    }
  }
  mctx.drawImage(mmBg, 0, 0);
  for (const p of paintings) {
    if (p.x == null) continue;
    mctx.fillStyle = p.restored ? "#facc15" : p.lost ? "#52525b" : p.decay > 0.75 ? "#f87171" : "#e7e5e4";
    mctx.fillRect(Math.round(p.x / TS * MMK) - 1, Math.round((p.standY / TS - 1) * MMK), 2, 2);
  }
  mctx.fillStyle = "#67e8f9";
  for (const id of TP_ORDER) if (W.tp[id]) mctx.fillRect(Math.round(TPADS[id][0] * MMK) - 1, Math.round(TPADS[id][1] * MMK) - 1, 3, 2);
  mctx.fillRect(PORTAL.x / TS * MMK - 2, PORTAL.y / TS * MMK - 2, 4, 4);
  // Les yeux fermés, le plan laisse deviner la salle cachée
  if (document.body.classList.contains("dreaming") && !W.f.reserves) {
    const s = SPACES.find(s => s.id === "reserves");
    mctx.strokeStyle = "rgba(240,171,252,.8)"; mctx.setLineDash([2, 2]); mctx.strokeRect(s.x * MMK + 0.5, s.y * MMK + 0.5, s.w * MMK, s.h * MMK); mctx.setLineDash([]);
    mctx.fillStyle = "#f0abfc"; mctx.font = "bold 10px system-ui"; mctx.textAlign = "center"; mctx.fillText("0", (s.x + s.w / 2) * MMK, (s.y + s.h / 2) * MMK + 4);
  }
  const pl = Game.player();
  if (pl) { mctx.fillStyle = "#fff"; mctx.fillRect(pl.x / TS * MMK - 2, pl.y / TS * MMK - 3, 5, 5); mctx.fillStyle = "#ef4444"; mctx.fillRect(pl.x / TS * MMK - 1, pl.y / TS * MMK - 2, 3, 3); }
}

/* ---------- Fiche détaillée d'un souvenir restauré (et des pièces des réserves) ---------- */
let ficheP = null;
function fillFiche({ room, color, title, year, text, photo, emoji, hist, extract, more, future, replay }) {
  $("fi-room").textContent = room; $("fi-room").style.color = color;
  $("fi-title").textContent = title; $("fi-year").textContent = year; $("fi-text").textContent = text;
  const img = $("fi-img"), em = $("fi-emoji");
  if (photo) { img.src = photo.img; img.alt = `Photo : ${photo.art || title}`; img.style.display = "block"; em.style.display = "none"; }
  else { img.style.display = "none"; em.style.display = "flex"; em.textContent = emoji || "🖼️"; }
  $("fi-credit").innerHTML = photo ? `Photo : ${esc(photo.author || "auteur inconnu")} · ${esc(photo.license)} · <a href="${esc(photo.filePage)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : "";
  $("fi-hist-title").textContent = hist || ""; $("fi-hist-title").style.display = hist ? "block" : "none";
  $("fi-extract").textContent = extract || "";
  $("fi-more").innerHTML = more || "";
  $("fi-future").style.display = future ? "block" : "none";
  $("fi-replay").style.display = replay ? "block" : "none";
  openOverlay("fiche", replay ? "fi-replay" : "fi-close");
  $("fiche").querySelector(".card").scrollTop = 0;
}
function openFiche(p) {
  ficheP = p; PR.st.fiches++; Ach.check();
  const ph = p.photo, future = Number(p.year) > 2026;
  fillFiche({
    room: p.room.name, color: p.room.color, title: p.title, year: p.year, text: p.text, photo: ph,
    hist: future ? "Ce que l'on sait aujourd'hui" : "L'histoire", extract: ph && ph.extract ? ph.extract : "",
    more: ph && ph.url ? `<a href="${esc(ph.url)}" target="_blank" rel="noopener" id="fi-wiki">Lire l'article « ${esc(ph.art)} » sur Wikipédia ↗</a>` : "",
    future, replay: true,
  });
}
const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Dialogues avec les visiteurs ---------- */
const faceCache = {};
function faceCanvas(spr) {
  if (faceCache[spr]) return faceCache[spr];
  let c;
  if (spr === "dormeuse") c = spriteSingle(SPRITE_DORMEUSE);
  else if (spr === "hero" && IMGS["hero/character"]) { c = mkCanvas(16, 32); c.getContext("2d").drawImage(IMGS["hero/character"], 0, 0, 16, 32, 0, 0, 16, 32); }
  else if (SPRITES[spr]) { const sh = spriteSheet(SPRITES[spr]); c = mkCanvas(16, 24); c.getContext("2d").drawImage(sh, 0, 0, 16, 24, 0, 0, 16, 24); }
  return (faceCache[spr] = c || null);
}
const Dialog = {
  on: false, steps: [], sp: null, typing: false, full: "", n: 0, timer: 0, onEnd: null, prev: "explore",
  start(sp, steps, onEnd) {
    if (this.on) return;
    this.on = true; this.sp = sp; this.steps = steps.slice(); this.onEnd = onEnd || null;
    this.prev = G.state === "explore" ? "explore" : G.state; G.state = "dialog";
    $("dialog").classList.add("open"); document.body.classList.add("talking"); promptKey = labelKey = "x"; $("prompt").style.display = "none"; $("label").style.display = "none";
    this.next();
  },
  face(spr, ghost) {
    const c = faceCanvas(spr), f = $("dlg-face"), g = f.getContext("2d");
    g.clearRect(0, 0, f.width, f.height);
    if (!c) { f.style.visibility = "hidden"; return; }
    f.style.visibility = "visible"; g.imageSmoothingEnabled = false;
    const k = Math.min(f.width / c.width, f.height / c.height), w = c.width * k, h = c.height * k;
    g.drawImage(c, (f.width - w) / 2, (f.height - h) / 2, w, h);
    f.classList.toggle("ghost", !!ghost);
  },
  next() {
    clearInterval(this.timer); $("dlg-choices").innerHTML = "";
    while (this.steps.length && this.steps[0].fn) { const st = this.steps.shift(); st.fn(); if (st.end) { this.end(true); return; } }
    if (!this.steps.length) { this.end(); return; }
    const st = this.steps.shift();
    if (st.ask) {
      $("dlg-next").style.visibility = "hidden";
      st.ask.forEach(([label, then], i) => {
        const b = document.createElement("button"); b.className = "btn"; b.type = "button"; b.textContent = `${i + 1}. ${label}`;
        b.onclick = () => { this.steps = then.concat(this.steps); this.next(); };
        $("dlg-choices").appendChild(b); if (i === 0) setTimeout(() => b.focus(), 30);
      });
      return;
    }
    const line = typeof st === "string" ? { who: this.sp.name, role: this.sp.role, spr: this.sp.spr, text: st, ghost: this.sp.ghost } : Object.assign({ spr: st.who === "Vous" ? "hero" : null }, st);
    $("dlg-name").innerHTML = esc(line.who) + (line.role ? ` <small>${esc(line.role)}</small>` : "");
    this.face(line.spr, line.ghost);
    this.full = line.text; this.n = 0; this.typing = true; $("dlg-next").style.visibility = "hidden";
    $("live").textContent = `${line.who} : ${line.text}`;
    const pitch = this.sp.pitch || 520;
    this.timer = setInterval(() => {
      this.n += 2; $("dlg-text").textContent = this.full.slice(0, this.n);
      if (this.n % 6 === 0 && line.who !== "Vous") Sound.beep([pitch + Math.random() * 60], 0.025, "triangle", 0.012);
      if (this.n >= this.full.length) this.finishTyping();
    }, REDUCED ? 1 : 28);
  },
  finishTyping() { clearInterval(this.timer); this.typing = false; $("dlg-text").textContent = this.full; $("dlg-next").style.visibility = "visible"; },
  advance() {
    if (!this.on) return;
    if ($("dlg-choices").children.length) return;
    if (this.typing) this.finishTyping(); else this.next();
  },
  end(keepState) {
    clearInterval(this.timer); this.on = false;
    $("dialog").classList.remove("open"); document.body.classList.remove("talking"); $("dlg-choices").innerHTML = "";
    if (!keepState && G.state === "dialog") G.state = this.prev;
    if (keepState && G.state === "dialog") G.state = "explore";
    saveGame(); updateHud(); Ach.check();
    const cb = this.onEnd; this.onEnd = null; cb && cb();
  },
};

/* ---------- Séquence du souvenir et actions du joueur ---------- */
const UI = {
  toast,
  onSceneReady() { updateHud(); lastPlace = ""; mmBg = null; UI.updateHints(); },
  act() {
    const s = Game.scene; if (!s || G.state !== "explore" || s.lying > 0) return;
    if (s.eyes >= 0.5) { if (s.target && s.target.kind === "ghost") s.target.act(); else Game.openEyes(); return; }
    const t = s.target; if (!t) return;
    if (t.kind === "painting") { const p = t.p; if (p.lost) return; if (p.restored) openFiche(p); else UI.startMemory(p); return; }
    t.act();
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
    Sound.beep([392, 523, 659, 784], 0.09, "triangle", 0.04); Sound.dive();
    Game.zoomInto(p, () => {
      G.state = "cinema"; document.body.classList.add("in-cinema");
      Game.sleep();
      Cinema.start(p, () => afterCinema(p));
    });
  },
  replay(p) {
    closeOverlay("fiche"); Ach.unlock("cinephile");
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
    Ach.unlock("perdu");
    updateHud();
    if (G.mode === "presse" && stats().lost >= 33 && !W.f.oubli) { W.f.oubli = true; setTimeout(() => Ending.play("oubli"), 1200); return; }
    checkEnd();
  },
  openFinale(fromPortal) {
    const s = stats();
    $("f-score").textContent = `${s.saved} souvenir${s.saved > 1 ? "s" : ""} sauvé${s.saved > 1 ? "s" : ""} sur ${TOTAL}` +
      (s.lost ? `, ${s.lost} perdu${s.lost > 1 ? "s" : ""}` : "") + (s.left && fromPortal ? `, ${s.left} encore à sauver.` : ".");
    openOverlay("finale", "f-close");
    Sound.beep([523, 659, 784, 1047, 1319], 0.14, "triangle", 0.06);
  },
  // Le portail : stable, il ramène en 2026 ; instable, on prévient le joueur qu'il risque de se perdre (jeu du labyrinthe)
  portal() {
    if (portalStable()) { Ending.play("retour"); return; }
    const s = stats(), miss = TOTAL - s.saved, go = W.t < 60 ? "express" : "labyrinthe";
    Sound.crackle();
    Dialog.start({ name: "Le portail", role: "instable", spr: null, pitch: 190 }, [
      "Le portail grésille. À sa surface, des chiffres défilent : 16:38… 16:3?… ??:??",
      `Pour retrouver 2026, il se repère aux souvenirs du musée. Il lui en manque ${miss}.`,
      s.lost && G.mode === "presse" ? "Certains sont perdus à jamais : pendant cette visite, il ne se stabilisera plus." : `Quand les ${TOTAL} seront revenus, il se stabilisera.`,
      "Sans repères, le chemin du retour n'est plus une ligne droite. On risque de s'y perdre.",
      { ask: [
        ["Entrer quand même", [{ fn: () => Ending.play(go), end: true }]],
        ["Pas encore", [{ who: "Vous", text: "(Vous reculez d'un pas. Le grésillement se calme.)" }]],
      ] },
    ]);
  },
  talk(d) {
    W.talked[d.id] = 1;
    if (d.id === "bip") Ach.unlock("bip");
    const pitch = { gaston: 300, mnemo: 760, lea: 900, bip: 1100, paul: 240, yann: 440, ines: 620, sam: 680, hector: 360, dormeuse: 560 }[d.id];
    Dialog.start({ name: d.name, role: d.role, spr: d.spr, pitch }, d.talk());
  },
  talkGhost(gd) {
    W.talked[gd.id] = 1; Ach.unlock("fantome");
    Dialog.start({ name: gd.name, role: "les yeux fermés", spr: "ghost", ghost: true, pitch: 820 }, gd.talk());
  },
  talkCore() {
    const sp = { name: "Mnémosyne", role: "la Mémoire", spr: "mnemo", pitch: 700 };
    if (W.f.mnemoEnd) {
      Dialog.start(sp, ["Vous revenez me voir.", "Votre tableau est dans la rotonde. Je le regarde souvent.",
        { ask: [["Montrez-moi encore ce que vous avez vu.", [{ fn: () => Ending.play("mnemo"), end: true }]], ["Je repasserai.", ["Je serai là. Je ne bouge pas. Je ne peux pas."]]] }]);
      return;
    }
    const miss = [];
    if (W.q.clock !== 2) miss.push("Le gardien attend encore qu'on regarde ses horloges.");
    if (W.q.pages !== 2) miss.push("La restauratrice cherche toujours ses pages.");
    if (W.q.yann !== 2) miss.push("Un garçon de 2007 attend une réponse, dans la rotonde.");
    if (W.q.ghost !== 2) miss.push("Quelqu'un, les yeux fermés, attend son nom.");
    if (miss.length) {
      Dialog.start(sp, ["Vous êtes venu·e jusqu'ici. Personne ne descend jamais dans les réserves.",
        "Je vous dirai tout. Mais pas encore : il reste des gens, là-haut, qui ont besoin de vous.", ...miss,
        "Revenez quand ce sera fait. Je ne bouge pas. Je ne peux pas."]);
      return;
    }
    Dialog.start(sp, [
      "Vous êtes venu·e jusqu'ici. Personne ne descend jamais dans les réserves.",
      "Je vous dois la vérité. Mnémo, à l'accueil, c'était moi. Mon vrai nom est Mnémosyne.",
      "Dans les mythes grecs, Mnémosyne, c'est la Mémoire. La mère des neuf Muses.",
      "Un musée, c'est la maison des Muses. Neuf Muses, neuf salles. C'était sous vos yeux depuis le début.",
      "Maintenant, l'aveu. Je ne suis pas en 2046.",
      "Mon dernier souvenir réel date du jeudi 3 décembre 2026, à 16 h 38. La minute où vous avez tapé votre phrase. C'est pour ça que toutes les horloges se sont arrêtées.",
      "Tout ce qui vient après, je ne m'en souviens pas. Je l'ai imaginé à partir de vos mots : « fais un truc de ouf pour les 20 ans de la nuit de l'info ».",
      "Les tableaux du passé s'effacent pour de vrai : liens morts, serveurs éteints, formats illisibles. Ceux du futur s'effacent parce que personne ne les a encore faits.",
      "Vous les avez regardés, un par un. C'est tout ce qu'il fallait. Un souvenir tient tant que quelqu'un le regarde.",
      "Il manque un tableau. Le centième. Il porte votre date, et rien d'autre.",
      { ask: [["Montrez-moi ce que vous avez vu.", [{ fn: () => Ending.play("mnemo"), end: true }]], ["Pas encore.", ["Je comprends. Je serai là."]]] },
    ]);
  },
  lookClock(i) {
    const first = !W.clocks[i];
    W.clocks[i] = 1;
    Sound.tick();
    const n = W.clocks.filter(Boolean).length;
    toast(`16 h 38. La trotteuse ne bouge pas.${W.q.clock === 1 && first ? ` (${n}/3 horloges)` : ""}${W.q.clock === 1 && n === 3 ? " Retournez voir Gaston, dans le grand hall." : ""}`, 4200);
    updateQuests();
  },
  findPage(i) {
    if (W.pages[i]) return;
    W.pages[i] = 1;
    Sound.rustle(); Sound.beep([660, 880, 1100], 0.08, "triangle", 0.03);
    toast(`Page ${i + 1} du catalogue retrouvée : « ${PAGES[i].title} ». Elle s'est ajoutée à la version texte.${W.q.pages === 0 ? " (Inès, la restauratrice de la salle 1, cherche ces pages.)" : ""}`, 6000, "quest");
    buildTextMode(); saveGame(); updateQuests();
  },
  descend() {
    const first = !W.f.reserves;
    Game.teleportTo(RES.arrive.x * TS, RES.arrive.y * TS, () => {
      if (first) { W.f.reserves = true; Ach.unlock("salle0"); mmBg = null; Game.scene.syncWorld(true); buildTextMode(); saveGame(); }
      toast(first ? "Salle 0 : les réserves. Ce que le musée ne montre pas." : "Salle 0 : les réserves.", 5000, "quest");
    });
  },
  openReserve(i) {
    const it = RES_ITEMS[i];
    Sound.cloth();
    fillFiche({ room: "Salle 0 : Les réserves · celles et ceux qui gardent la mémoire", color: "#c4b5fd", title: it[2], year: it[1], text: it[3], emoji: it[0], replay: false,
      hist: "Pourquoi c'est dans les réserves", extract: "Ce n'est pas une réussite qui se voit. C'est ce qui permet aux autres de ne pas disparaître." });
  },
  readMur() {
    W.f.mur = true;
    Dialog.start({ name: "Le mur des noms", spr: null }, [MUR_TEXT, ...(W.q.ghost === 1 ? [{ who: "Vous", text: "(L'Oubliée attend une réponse, dans la salle 6. Il faudra fermer les yeux pour la voir.)" }] : [])]);
  },
  readRegistre() { Ach.unlock("registre"); Dialog.start({ name: "Registre des visiteurs", spr: null }, REGISTRE.slice()); },
  emptyFrame() {
    Dialog.start({ name: "Un cadre vide", spr: null }, PR.wish ? ["L'étiquette dit : « n° 100 · 2026 ». Le tableau a été accroché dans la rotonde."] :
      ["Un cadre vide, sur un chevalet. L'étiquette dit seulement : « n° 100 · 2026 · 16 h 38 · à compléter »."]);
  },
  openWish() {
    fillFiche({ room: "Salle 9 : La Nuit de l'Info · n° 100", color: "#facc15", title: PR.wish, year: "2026", emoji: "🖋️", replay: false,
      text: "Don d'un·e visiteur·se de 2026. Ce souvenir n'est pas encore arrivé.", hist: "Note de la restauratrice", extract: "Le seul tableau du musée qui ne s'efface pas : il n'a pas encore commencé." });
  },
  quest(msg) { toast(msg, 5200, "quest"); Sound.beep([523, 659, 784], 0.09, "triangle", 0.04); updateQuests(); },
  setLids(l) { const h = (l * 50).toFixed(2) + "vh"; $("lid-top").style.height = h; $("lid-bottom").style.height = h; },
  drawTrace(tr) { $("trace").innerHTML = tr.map(d => `<span>${ARROW[d]}</span>`).join(""); $("trace").classList.toggle("on", tr.length > 0); },
  updateHints() {
    const k = W.f.eyes || W.f.eyesHint;
    $("hint-eyes").style.display = k ? "inline" : "none";
    $("touch-eye").style.display = k ? "block" : "none";
  },
  closeAllOverlays() {
    if (Dialog.on) Dialog.end(true);
    document.querySelectorAll(".overlay.open").forEach(o => { if (o.id !== "intro") o.classList.remove("open"); });
  },
};
function afterCinema(p) {
  G.state = "black";
  $("black").classList.add("show");
  if (!p.restored && p.decay > 0.9) Ach.unlock("inextremis");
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
  const t0 = performance.now(), told = { v: false };
  const tick = now => {
    const t = (now - t0) / 1000 * (REDUCED ? 3 : 1);
    let o = 1;
    for (let i = 1; i < EYES.length; i++) if (t < EYES[i][0]) { const [a0, a] = EYES[i - 1], [a1, b] = EYES[i]; o = a + (b - a) * (t - a0) / (a1 - a0); break; }
    UI.setLids(1 - o);
    Game.blur(o < 1 ? 1 - o : 0);
    if (t > 1 && !told.v) {
      told.v = true; Sound.beep([523, 659, 784, 1047], 0.12, "triangle", 0.05);
      toast(first ? `…Vous vous réveillez par terre. « ${p.title} » est restauré ! Cliquez dessus pour lire sa fiche.` : `…Le souvenir « ${p.title} » vous revient.`, 5200);
    }
    if (t < 2.3) requestAnimationFrame(tick);
    else { Game.blur(0); UI.setLids(0); Game.standUp(); G.state = "explore"; Ach.check(); checkEnd(); }
  };
  requestAnimationFrame(tick);
}
function checkEnd() {
  if (G.state !== "explore") return;
  const s = stats();
  if (s.saved === TOTAL && !W.f.lumiere) { W.f.lumiere = true; saveGame(); setTimeout(() => Ending.play("lumiere"), 900); return; }
  if (ended || s.left > 0) return;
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
  const o = document.querySelector(".overlay.open") || (Dialog.on ? $("dialog") : null); if (!o) return;
  const f = [...o.querySelectorAll("button, a[href], input")].filter(x => x.offsetParent);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});
const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
let konami = [];
addEventListener("keydown", e => {
  konami.push(e.key.toLowerCase()); konami = konami.slice(-10);
  if (konami.join() === KONAMI.join() && G.state === "explore") { konami = []; UI.konami(); }
  if (Ending.active) return;
  if (e.code === "KeyM" && !e.repeat && !Dialog.on) { toggleSound(); return; }
  if (e.code === "KeyV" && !e.repeat && !Dialog.on) { toggleVoice(); return; }
  if (G.state === "cinema") {
    if (["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (!e.repeat) Cinema.skip(); }
    if (e.code === "Escape" && !Cinema.outroAt) { Cinema.outroAt = Cinema.t; Voice.stop(); Cinema.skipped = true; }
    return;
  }
  if (Dialog.on) {
    if (["Space", "Enter", "KeyE"].includes(e.code) && !e.repeat) {
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest("#dlg-choices")) return;
      e.preventDefault(); Dialog.advance();
    }
    if (/^Digit[1-9]$/.test(e.code)) { const b = $("dlg-choices").children[Number(e.code.slice(5)) - 1]; if (b) b.click(); }
    if (e.code === "Escape" && !$("dlg-choices").children.length) Dialog.end();
    return;
  }
  if (e.code === "Escape") {
    const o = document.querySelector(".overlay.open:not(#intro)"); if (o) { closeOverlay(o.id); return; }
    if (Game.scene && Game.scene.eyes >= 0.5) Game.openEyes();
    return;
  }
  if (document.querySelector(".overlay.open")) return;
  if (G.state === "explore" && e.code === "KeyF" && !e.repeat) { Game.toggleEyes(); return; }
  if (G.state === "explore" && ["KeyE", "Enter", "Space"].includes(e.code) && !e.repeat) { e.preventDefault(); UI.act(); }
  if (G.state === "explore" && e.code === "Space") e.preventDefault();
});
UI.konami = () => {
  const s = Game.scene; if (!s) return;
  Ach.unlock("konami");
  s.sparks.explode(120, s.pos.x, s.pos.y - 16);
  s.tweens.add({ targets: s.hero, angle: 360, duration: 700, onComplete: () => s.hero.setAngle(0) });
  Sound.beep([523, 659, 784, 1047, 784, 1047, 1319], 0.07, "square", 0.03);
  toast("+30 vies. (Elles ne servent à rien ici, mais ça fait plaisir.)");
};
$("cinema3d").addEventListener("pointerdown", () => Cinema.skip());
$("cinema2d").addEventListener("pointerdown", () => Cinema.skip());
$("prompt").addEventListener("click", () => UI.act());
$("dialog").addEventListener("pointerdown", e => { if (e.target.tagName !== "BUTTON") Dialog.advance(); });

/* ---------- Boutons ---------- */
function toggleSound() {
  Sound.setOn(!Sound.on);
  if (!Sound.on) { Voice.stop(); Music.stop(0.2); Ach.unlock("silence"); }
  const b = $("btn-sound"); b.textContent = Sound.on ? "Son : oui" : "Son : non"; b.setAttribute("aria-pressed", Sound.on);
}
// La voix du narrateur se coupe à part (le texte du film reste affiché)
function toggleVoice(set) {
  if (set === undefined) { PR.voice = !PR.voice; saveProfile(); }
  if (!PR.voice) Voice.stop();
  const b = $("btn-voice"); b.textContent = PR.voice ? "Voix : oui" : "Voix : non"; b.setAttribute("aria-pressed", PR.voice);
  if (set === undefined) toast(PR.voice ? "Le narrateur lira les souvenirs." : "Le narrateur se tait : le texte reste affiché.");
}
toggleVoice(true);
function goFullscreen(on = true) {
  const d = document, el = d.documentElement;
  try {
    if (on && !d.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: "hide" }).then(() => { try { navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(["Escape"]); } catch (e) { /* rien */ } }).catch(() => { /* refusé */ });
    else if (!on && d.fullscreenElement) d.exitFullscreen();
  } catch (e) { /* plein écran indisponible */ }
}
document.addEventListener("fullscreenchange", () => { $("btn-full").setAttribute("aria-pressed", !!document.fullscreenElement); });
$("btn-full").onclick = () => goFullscreen(!document.fullscreenElement);
$("btn-sound").onclick = toggleSound;
$("btn-voice").onclick = () => toggleVoice();
$("btn-text").onclick = () => { if (G.state === "explore") { buildTextMode(); openOverlay("textmode", "tm-close"); Ach.unlock("texte"); } };
$("btn-ach").onclick = () => { if (G.state === "explore") { Ach.render(); openOverlay("achs", "ach-close"); } };
$("ach-close").onclick = () => closeOverlay("achs");
$("tm-close").onclick = () => closeOverlay("textmode");
$("fi-close").onclick = () => closeOverlay("fiche");
$("fi-replay").onclick = () => { if (ficheP) UI.replay(ficheP); };
$("fi-more").addEventListener("click", e => { if (e.target.closest("a")) Ach.unlock("wiki"); });
$("f-close").onclick = () => closeOverlay("finale");
$("f-reset").onclick = () => { closeOverlay("finale"); restart(); };
$("btn-reset").onclick = () => { if (G.state === "explore" && confirm("Recommencer la visite depuis le début ? (Vos succès sont conservés.)")) restart(); };
function restart() {
  resetPaintings(); Game.resetPlayer(); ended = false; lastPlace = ""; mmBg = null;
  if (Game.scene) { Game.scene.pS.forEach(o => o.s.setTint(0xffffff)); }
  updateHud(); UI.updateHints(); buildTextMode(); G.state = "intro"; showIntro();
}
document.querySelectorAll(".overlay").forEach(o => o.addEventListener("pointerdown", e => { if (e.target === o && o.id !== "intro") closeOverlay(o.id); }));

/* ---------- Commandes tactiles ---------- */
document.querySelectorAll("[data-touch]").forEach(b => {
  const k = b.dataset.touch;
  const set = v => {
    const s = Game.scene; if (!s) return;
    if (k === "act") { if (v) { if (Dialog.on) Dialog.advance(); else UI.act(); } return; }
    if (k === "eye") { if (v) Game.toggleEyes(); return; }
    s.touch[k] = v; if (v) { s.idle = 0; s.drawInput(k); }
  };
  b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => b.addEventListener(ev, () => set(false)));
});

/* ---------- Version texte : le catalogue du musée (les pages retrouvées s'y ajoutent) ---------- */
function buildTextMode() {
  let n = 0;
  let html = ROOMS.map(r =>
    `<h3>${esc(r.name)}</h3><p class="sub">${esc(r.sub)}</p><ul>` +
    paintings.filter(p => p.room === r).map(p => `<li><span class="num">n° ${++n}</span> <b>${esc(p.year)} · ${esc(p.title)}</b> : ${esc(p.text)}` +
      (p.photo && p.photo.url ? ` <a href="${esc(p.photo.url)}" target="_blank" rel="noopener">(Wikipédia)</a>` : "") + "</li>").join("") + "</ul>").join("");
  html += `<h3>Salle 0 : Les réserves</h3><p class="sub">${W.f.reserves ? "Ce que le musée ne montre pas" : "Non ouverte au public"}</p><ul>`;
  if (W.f.reserves) html += RES_ITEMS.map(it => `<li><b>${esc(it[1])} · ${esc(it[2])}</b> : ${esc(it[3])}</li>`).join("");
  html += `<li><span class="num">n° 100</span> <b>${PR.wish ? "2026 · " + esc(PR.wish) : "???? · Non exposé"}</b>${PR.wish ? " : don d'un·e visiteur·se de 2026, accroché dans la rotonde." : ""}</li></ul>`;
  const found = PAGES.map((pg, i) => W.pages[i] ? `<div class="page"><b>Page ${i + 1} · ${esc(pg.title)}</b><p>${esc(pg.text)}</p></div>` : "").join("");
  if (found) html += `<h3>Pages retrouvées du catalogue</h3>${found}`;
  $("tm-body").innerHTML = html;
}

/* ---------- Accueil : le prompt tapé dans l'IA obscure ---------- */
const PROMPT_TXT = "fais un truc de ouf pour les 20 ans de la nuit de l'info stp";
let introTimer = 0;
function showIntro() {
  $("intro").classList.add("open");
  const hasSave = paintings.some(p => p.restored || p.lost) || W.t > 5;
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
  if (fresh) { resetPaintings(); Game.resetPlayer(); ended = false; mmBg = null; }
  G.mode = mode;
  goFullscreen(true);
  $("intro").classList.remove("open");
  document.activeElement && document.activeElement.blur();
  lastPlace = ""; updateHud(); UI.updateHints(); buildTextMode(); G.state = "explore"; saveGame();
  Cinema.prewarm();   // si l'accueil n'a pas suffi : la petite pause passe inaperçue dans le passage en plein écran
  if (Game.scene) Game.scene.syncWorld(true);
  Sound.beep([392, 523], 0.12, "triangle");
  toast(fresh ? "Les tableaux s'effacent : placez-vous devant l'un d'eux et appuyez sur E pour revivre le souvenir." : "Vous reprenez votre visite.", 5500);
}
$("btn-presse").onclick = () => begin("presse", true);
$("btn-calme").onclick = () => begin("calme", true);
$("btn-resume").onclick = () => begin(G.mode, false);

/* ---------- Boucle de l'interface ---------- */
let hudT = 0, mmT = 0, saveT = 0, achT = 0, fitT = 0, lastT = performance.now();
function uiLoop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (Game.ready) {
    updateLabelAndPrompt();
    const pl = Game.player();
    if (pl && G.state === "explore") updatePlace(pl);
    if ((mmT += dt) > 0.2) { mmT = 0; drawMinimap(); }
    if ((hudT += dt) > 0.5) { hudT = 0; updateHud(); }
    if (G.state === "explore" && (saveT += dt) > 5) { saveT = 0; saveGame(); saveProfile(); }
    if ((achT += dt) > 1) {
      achT = 0;
      if (G.state === "explore") {
        Ach.check();
        const d = new Date(), h = d.getHours();
        if (h < 6) Ach.unlock("noctambule");
        if (h === 16 && d.getMinutes() === 38) Ach.unlock("heure");
      }
    }
    if ((fitT += dt) > 0.5) { fitT = 0; Game.fit(); }
    Ambience.update(dt);
    // Pendant l'accueil, on prépare la salle de cinéma (shaders, textures) : le premier film ne saccade plus
    if (G.state === "intro" && !Cinema.warm && now > 2500) Cinema.prewarm();
  }
  requestAnimationFrame(uiLoop);
}
loadGame();
updateHud();
buildTextMode();
showIntro();
Game.start();
requestAnimationFrame(uiLoop);
addEventListener("beforeunload", () => { if (G.state !== "intro") saveGame(); saveProfile(); });
