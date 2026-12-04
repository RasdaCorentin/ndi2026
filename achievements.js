"use strict";
// Succès (69), fins découvertes et profil du joueur. Le profil survit quand on recommence la visite.

const PROFILE_KEY = "musee2046-profil";
const PR = { a: {}, ends: {}, wish: "", voice: true, st: { dist: 0, run: 0, fiches: 0, films: 0, skips: 0, tps: 0, play: 0 } };
(function loadProfile() {
  try {
    const s = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
    if (s) { Object.assign(PR.a, s.a || {}); Object.assign(PR.ends, s.ends || {}); PR.wish = s.wish || ""; Object.assign(PR.st, s.st || {}); if (typeof s.voice === "boolean") PR.voice = s.voice; }
  } catch (e) { /* profil illisible : on repart de zéro */ }
})();
function saveProfile() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(PR)); } catch (e) { /* stockage indisponible */ } }

const ROOM_ACH = [
  ["sante", "🩺", "Serment d'Hippocrate"], ["espace", "🚀", "La tête dans les étoiles"], ["energie", "⚡", "Énergie renouvelable"],
  ["technologie", "🚄", "En voiture, Simone !"], ["informatique", "💾", "Hello, World!"], ["aventures", "🤝", "Tous ensemble"],
  ["insolite", "🦄", "Prix du concours Lépine"], ["scandales", "🙈", "Faute avouée"], ["nuit", "🌙", "Vingt ans déjà"],
];
const decade = p => Math.floor(Number(p.year) / 10);
const ENDINGS = [
  ["retour", "Retour en 2026"], ["labyrinthe", "Le Labyrinthe"], ["express", "Aller-retour"], ["oubli", "L'Oubli"], ["lumiere", "La Lumière"], ["mnemo", "Mnémosyne"],
];
const PUBLIC_SPACES = ["sante", "espace", "energie", "technologie", "informatique", "aventures", "insolite", "scandales", "nuit", "hall", "entree", "hub"];
const TP_IDS = ["entree", "sante", "espace", "energie", "technologie", "informatique", "aventures", "insolite", "scandales", "nuit"];

const ACH = [
  // Restaurer des souvenirs
  { id: "premier", i: "🖼️", n: "Premier souvenir", d: "Restaurer un premier souvenir.", t: () => stats().saved >= 1 },
  { id: "dix", i: "🔟", n: "Mémoire vive", d: "Restaurer 10 souvenirs.", t: () => stats().saved >= 10 },
  { id: "vingtcinq", i: "🧠", n: "Mémoire de travail", d: "Restaurer 25 souvenirs.", t: () => stats().saved >= 25 },
  { id: "cinquante", i: "🌗", n: "À mi-chemin", d: "Restaurer 50 souvenirs.", t: () => stats().saved >= 50 },
  { id: "septantecinq", i: "🐘", n: "Mémoire d'éléphant", d: "Restaurer 75 souvenirs.", t: () => stats().saved >= 75 },
  { id: "tous", i: "🌟", n: "Tout est revenu", d: "Restaurer les 99 souvenirs.", t: () => stats().saved >= TOTAL },
  ...ROOM_ACH.map(([r, i, n]) => ({ id: "r_" + r, i, n, d: `Restaurer toute la ${ROOMS.find(x => x.id === r).name.replace(" : ", " (")}).`, t: () => roomSaved(r) === roomTotal(r) })),
  { id: "covfefe", i: "🐦", n: "Covfefe", d: "Restaurer « Covfefe ». Personne ne sait pourquoi.", t: () => restoredTitle("Covfefe") },
  { id: "robe", i: "👗", n: "Bleue et noire", d: "Restaurer la robe. Elle est blanche et dorée.", t: () => restoredTitle("La robe bleue ou blanche") },
  { id: "gangnam", i: "🕺", n: "2 147 483 647", d: "Restaurer le souvenir qui a cassé le compteur de YouTube.", t: () => restoredTitle("Gangnam Style casse YouTube") },
  { id: "alphago", i: "♟️", n: "Le 37e coup", d: "Restaurer la victoire d'AlphaGo.", t: () => restoredTitle("AlphaGo bat le champion de go") },
  { id: "decennies", i: "⏳", n: "Cinq décennies", d: "Restaurer un souvenir de chaque décennie, des années 2000 aux années 2040.", t: () => new Set(paintings.filter(p => p.restored).map(decade)).size >= 5 },
  { id: "an2046", i: "🎆", n: "Rendez-vous en 2046", d: "Restaurer la 40e édition de la Nuit de l'Info.", t: () => restoredTitle("La 40e édition") },
  { id: "inextremis", i: "😰", n: "In extremis", d: "Restaurer un souvenir effacé à plus de 90 %." },
  { id: "sansperte", i: "🛡️", n: "Sans perte", d: "En mode « Le temps presse », tout restaurer sans perdre un seul souvenir." },
  { id: "perdu", i: "🥀", n: "Ce qui s'efface", d: "Laisser un souvenir disparaître à jamais.", s: true },
  // Films et fiches
  { id: "cinephile", i: "🎬", n: "Cinéphile", d: "Revoir une cinématique depuis une fiche." },
  { id: "patient", i: "🍿", n: "Jusqu'au générique", d: "Regarder 5 films du souvenir en entier, sans accélérer.", t: () => PR.st.films >= 5 },
  { id: "zapping", i: "⏩", n: "Zappeur fou", d: "Accélérer 15 films du souvenir.", t: () => PR.st.skips >= 15 },
  { id: "lecteur", i: "📖", n: "Rat de bibliothèque", d: "Ouvrir 20 fiches de souvenirs.", t: () => PR.st.fiches >= 20 },
  { id: "wiki", i: "🔗", n: "Pour aller plus loin", d: "Ouvrir un article Wikipédia depuis une fiche." },
  { id: "texte", i: "📜", n: "Le catalogue", d: "Ouvrir la version texte du musée." },
  { id: "silence", i: "🔇", n: "Silence, on tourne", d: "Couper le son." },
  // Explorer
  { id: "explorateur", i: "🧭", n: "Explorateur", d: "Visiter toutes les salles du musée, salle des pas perdus comprise.", t: () => PUBLIC_SPACES.every(s => W.rooms[s]) },
  { id: "marathon", i: "👟", n: "Marathon du musée", d: "Parcourir 2 km dans le musée.", t: () => PR.st.dist >= 32000 },
  { id: "sprint", i: "🏃", n: "On ne court pas au musée", d: "Courir pendant 2 minutes au total.", t: () => PR.st.run >= 120 },
  { id: "bavard", i: "💬", n: "Bavard", d: "Parler à tous les visiteurs du musée.", t: () => NPC_DEFS.every(n => W.talked[n.id]) },
  { id: "bip", i: "🤖", n: "Bip bip", d: "Faire nettoyer vos chaussures par Bip." },
  { id: "poulpe", i: "🐙", n: "Le poulpe a parlé", d: "Recevoir quelque chose de Paul II." },
  { id: "fidele", i: "⌛", n: "Fidèle au poste", d: "Passer 30 minutes dans le musée.", t: () => PR.st.play >= 1800 },
  // Téléporteurs
  { id: "tp1", i: "🌀", n: "Premier saut", d: "Utiliser un téléporteur.", t: () => PR.st.tps >= 1 },
  { id: "tpall", i: "🗺️", n: "Réseau complet", d: "Activer les dix téléporteurs.", t: () => TP_IDS.every(id => W.tp[id]) },
  { id: "tpinfo", i: "🔌", n: "Éteindre et rallumer", d: "Réparer le téléporteur de la salle informatique." },
  { id: "tptech", i: "🚅", n: "Grande vitesse", d: "Activer le téléporteur de la salle 4 en arrivant en courant." },
  { id: "tpins", i: "⏳", n: "Chargement… 99 %", d: "Attendre la fin du chargement du téléporteur insolite." },
  { id: "tpscan", i: "✉️", n: "Mauvaise enveloppe", d: "Être envoyé·e au mauvais endroit par le téléporteur des scandales." },
  // Secrets
  { id: "yeux", i: "👁️", n: "Paupières lourdes", d: "Fermer les yeux dans le musée.", s: true },
  { id: "inscription", i: "✨", n: "Ce que le musée a oublié", d: "Voir une inscription cachée.", s: true },
  { id: "huit", i: "🧩", n: "Les huit flèches", d: "Voir les huit inscriptions cachées.", s: true, t: () => W.seen.length >= 8 },
  { id: "passage", i: "🕳️", n: "Là où tout commence", d: "Ouvrir le passage sous l'entrée.", s: true },
  { id: "salle0", i: "🗝️", n: "Salle 0", d: "Entrer dans les réserves du musée.", s: true },
  { id: "fantome", i: "👻", n: "Les Oubliés", d: "Parler à un Oublié.", s: true },
  { id: "tousfantomes", i: "🕯️", n: "Mémoire des anonymes", d: "Parler aux cinq Oubliés.", s: true, t: () => GHOSTS.every(g => W.talked[g.id]) },
  { id: "registre", i: "📒", n: "Le registre", d: "Lire le registre des visiteurs.", s: true },
  // Quêtes
  { id: "q_clock", i: "🕓", n: "16 h 38", d: "Terminer la quête du gardien de nuit." },
  { id: "q_pages", i: "📄", n: "Le manuel", d: "Retrouver les trois pages arrachées du catalogue." },
  { id: "q_yann", i: "🎒", n: "Rentre chez toi", d: "Convaincre Yann de rentrer en 2007." },
  { id: "q_ghost", i: "🤍", n: "Merci", d: "Trouver un nom pour l'Oubliée.", s: true },
  { id: "quetes", i: "🏅", n: "Bonne âme", d: "Terminer les quatre quêtes secondaires.", t: () => W.q.clock === 2 && W.q.pages === 2 && W.q.yann === 2 && W.q.ghost === 2 },
  // Fins
  { id: "f_retour", i: "🌅", n: "Fin : Retour en 2026", d: "Rentrer en 2026 par le portail stabilisé, une fois les 99 souvenirs restaurés." },
  { id: "f_labyrinthe", i: "🌀", n: "Fin : Le Labyrinthe", d: "Emprunter le portail instable, avant d'avoir restauré tous les souvenirs." },
  { id: "f_express", i: "💨", n: "Fin : Aller-retour", d: "Rentrer en 2026 moins d'une minute après être arrivé·e.", s: true },
  { id: "f_oubli", i: "🌑", n: "Fin : L'Oubli", d: "Laisser le musée s'éteindre.", s: true },
  { id: "f_lumiere", i: "☀️", n: "Fin : La Lumière", d: "Restaurer tous les souvenirs du musée." },
  { id: "f_mnemo", i: "💠", n: "Fin : Mnémosyne", d: "Découvrir la vérité sur le musée.", s: true },
  { id: "f_toutes", i: "🎭", n: "Toutes les fins", d: "Voir les six fins.", s: true, t: () => ENDINGS.every(([e]) => PR.ends[e]) },
  { id: "voeu", i: "🖋️", n: "Le centième tableau", d: "Écrire votre souvenir du futur.", s: true },
  // Divers
  { id: "noctambule", i: "🦉", n: "Noctambule", d: "Visiter le musée entre minuit et 6 h, comme une vraie Nuit de l'Info." },
  { id: "heure", i: "🕟", n: "Il est 16 h 38", d: "Être dans le musée à 16 h 38, pour de vrai.", s: true },
  { id: "konami", i: "🎮", n: "Haut haut bas bas", d: "Un vieux code de triche. Il marche encore.", s: true },
  { id: "collection", i: "🏆", n: "Collectionneur", d: "Débloquer 50 succès.", t: () => Object.keys(PR.a).length >= 50 },
];

const Ach = {
  queue: [], showing: false,
  has(id) { return !!PR.a[id]; },
  count() { return Object.keys(PR.a).filter(id => ACH.some(a => a.id === id)).length; },
  unlock(id) {
    if (PR.a[id]) return;
    const a = ACH.find(a => a.id === id); if (!a) return;
    PR.a[id] = Date.now(); saveProfile();
    this.queue.push(a); this.next();
    this.check();
  },
  check() { for (const a of ACH) if (a.t && !PR.a[a.id]) { try { if (a.t()) this.unlock(a.id); } catch (e) { /* état pas encore prêt */ } } },
  next() {
    if (this.showing || !this.queue.length) return;
    const a = this.queue.shift(), el = document.getElementById("achtoast");
    this.showing = true;
    el.innerHTML = `<span class="ai">${a.i}</span><span><small>Succès débloqué · ${this.count()} / ${ACH.length}</small><b>${esc(a.n)}</b><em>${esc(a.d)}</em></span>`;
    el.classList.add("show");
    document.getElementById("live").textContent = `Succès débloqué : ${a.n}`;
    Sound.beep([784, 988, 1175, 1568], 0.07, "square", 0.025);
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => { this.showing = false; this.next(); }, 450); }, 3600);
  },
  ending(id) {
    const first = !PR.ends[id];
    PR.ends[id] = PR.ends[id] || Date.now(); saveProfile();
    this.unlock("f_" + id); this.check();
    return first;
  },
  // Fenêtre de la collection de succès
  render() {
    const n = this.count();
    document.getElementById("ach-count").textContent = `${n} / ${ACH.length} succès · ${ENDINGS.filter(([e]) => PR.ends[e]).length} / ${ENDINGS.length} fins`;
    document.getElementById("ach-bar").style.width = (n / ACH.length * 100) + "%";
    document.getElementById("ach-ends").innerHTML = ENDINGS.map(([e, name]) => `<span class="end ${PR.ends[e] ? "on" : ""}">${PR.ends[e] ? esc(name) : "???"}</span>`).join("");
    document.getElementById("ach-grid").innerHTML = ACH.map(a => {
      const got = PR.a[a.id], hide = a.s && !got;
      return `<div class="ach ${got ? "got" : ""}" title="${hide ? "Succès secret" : esc(a.d)}"><span class="ai">${hide ? "❔" : a.i}</span><span><b>${hide ? "Succès secret" : esc(a.n)}</b><em>${hide ? "Continuez d'explorer…" : esc(a.d)}</em></span></div>`;
    }).join("");
  },
};
