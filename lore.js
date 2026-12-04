"use strict";
// Lore du musée : visiteurs (PNJ), quêtes secondaires, Oubliés, réserves, pages du catalogue, inscriptions.
//
// Ce qu'on découvre peu à peu (et qui était sous les yeux depuis le début) :
//  - les paupières qui clignent à chaque réveil : on peut fermer les yeux soi-même (touche F, ou rester immobile) ;
//  - les yeux fermés, le musée montre ce qu'il a oublié : des flèches au sol, des Oubliés, des phrases sur les murs ;
//  - les huit flèches, dans l'ordre de la visite, dessinent le chemin qu'on a toujours suivi ;
//  - « 0 / 99 » : il manque un tableau, le n° 100, rangé dans la Salle 0 (les réserves), sous l'entrée ;
//  - « Mnémo » à l'accueil est Mnémosyne, la Mémoire, mère des neuf Muses : neuf Muses, neuf salles ;
//  - toutes les horloges sont arrêtées à 16 h 38 : la minute où vous avez tapé votre phrase.

const restoredTitle = t => { const p = paintings.find(p => p.title === t); return !!(p && p.restored); };
const roomSaved = id => paintings.filter(p => p.room.id === id && p.restored).length;
const roomTotal = id => paintings.filter(p => p.room.id === id).length;
const NDI_TITLES = ["La première Nuit de l'Info", "La 20e édition", "La 40e édition"];

/* ---------- Visiteurs ---------- */
// x, y : case où se tiennent les pieds (en tuiles). talk() renvoie le dialogue selon l'avancement.
const NPC_DEFS = [
  { id: "mnemo", name: "Mnémo", role: "accueil du musée", spr: "mnemo", x: 33, y: 54, holo: true, talk: talkMnemo },
  { id: "gaston", name: "Gaston", role: "gardien de nuit", spr: "gaston", x: 43, y: 42, talk: talkGaston },
  { id: "dormeuse", name: "La dormeuse", role: "sur le banc du hall", spr: "dormeuse", x: 30, y: 44, wide: true, talk: talkDormeuse },
  { id: "bip", name: "Bip", role: "robot de ménage", spr: "bip", x: 34, y: 35, path: [[34, 35], [41, 35], [41, 44], [34, 44]], talk: talkBip },
  { id: "ines", name: "Inès", role: "restauratrice", spr: "ines", x: 7, y: 43, talk: talkInes },
  { id: "lea", name: "Léa", role: "visiteuse, 9 ans", spr: "lea", x: 21, y: 30, talk: talkLea },
  { id: "sam", name: "Sam", role: "développeuse", spr: "sam", x: 69, y: 17, talk: talkSam },
  { id: "paul", name: "Paul II", role: "poulpe devin", spr: "paul", x: 55, y: 50, talk: talkPaul },
  { id: "hector", name: "Hector", role: "critique d'art", spr: "hector", x: 56, y: 62, talk: talkHector },
  { id: "yann", name: "Yann", role: "Nuitudiant de 2007", spr: "yann", x: 45, y: 22, talk: talkYann },
];

function talkMnemo() {
  if (W.f.mnemoEnd) return ["Bonsoir. Enfin… bon après-midi : chez vous, il est 16 h 39.", "Votre tableau est accroché dans la rotonde. Je le regarde souvent."];
  if (W.f.reserves) return ["Vous êtes descendu·e.", "Alors vous savez qu'ici, je ne suis qu'un reflet. Venez me voir en bas. La vraie moi."];
  if (W.f.eyes) return ["Vous avez fermé les yeux, n'est-ce pas ? Je l'ai senti.", "Je ne suis pas censée vous en parler. Mais je suis contente que vous ayez regardé.", "Mnémo, au fait… c'est un diminutif."];
  const s = stats();
  if (s.saved === 0) return [
    "Bienvenue au Musée 2046 ! Je suis Mnémo, l'accueil.",
    "Les tableaux s'effacent. Placez-vous devant l'un d'eux et appuyez sur E : vous revivrez le souvenir, et il reviendra.",
    "La visite fait le tour du grand hall, de la salle 1 à la salle 8. La rotonde d'honneur se garde pour la fin.",
    "Son portail vous ramènera en 2026. Mais il se repère aux souvenirs du musée : tant qu'il en manque, il est instable. Ceux qui le prennent trop tôt se perdent en route.",
    "Perdu·e ? Le téléporteur, là, dans le coin, mène à la salle des pas perdus.",
  ];
  return [
    `${s.saved} souvenir${s.saved > 1 ? "s" : ""} restauré${s.saved > 1 ? "s" : ""}. Le musée respire mieux.`,
    s.saved === TOTAL ? "Le portail de la rotonde ne grésille plus. Il sait où vous ramener : vous pouvez rentrer quand vous voulez." :
      `Le portail de la rotonde grésille encore : il lui manque ${TOTAL - s.saved} souvenir${TOTAL - s.saved > 1 ? "s" : ""} pour retrouver 2026. Sans eux, le chemin du retour est un vrai labyrinthe.`,
    "Chaque salle a son téléporteur, dans un coin. Certains sont… capricieux.",
    "Et si vous croisez Gaston, notre gardien de nuit : il a un problème d'horloges.",
  ];
}

function talkGaston() {
  const q = W.q;
  if (q.clock === 0) return [
    "Bonsoir. Gaston, gardien de nuit. Enfin, de jour. Je ne sais plus.",
    "Toutes les horloges du musée sont arrêtées. Toutes sur la même minute.",
    "Il y en a trois : une à l'entrée, une dans le grand hall… et une dans la salle où personne ne va à pied.",
    "Vous pourriez aller les regarder pour moi ? Mes jambes ne sont plus ce qu'elles étaient.",
    { fn: () => { q.clock = 1; UI.quest("Quête : « L'horloge arrêtée ». Regardez les trois horloges du musée (touche E dessous)."); } },
  ];
  if (q.clock === 1) {
    const n = W.clocks.filter(Boolean).length;
    if (n < 3) return [`Vous en avez vu ${n} sur 3. La troisième est dans la salle où l'on n'arrive qu'en se téléportant.`];
    return [
      "16 h 38. Toutes les trois. Je m'en doutais.",
      "Vous êtes arrivé·e à quelle heure, vous ? 16 h 38. Yann, dans la rotonde, aussi. Mais en 2007.",
      "Le musée ne s'est pas arrêté à 16 h 38. Le musée, c'est 16 h 38. Une seule minute, où tout le monde arrive.",
      "Un conseil, entre nous : quand je fais ma ronde, je ferme parfois les yeux. On voit des choses qu'on ne voit pas autrement.",
      "Restez immobile assez longtemps, ou appuyez sur F. Et ne marchez pas les yeux fermés : dessinez.",
      { fn: () => { q.clock = 2; W.f.eyesHint = true; Ach.unlock("q_clock"); UI.quest("Quête terminée : « L'horloge arrêtée »."); } },
    ];
  }
  if (W.f.reserves) return ["Vous êtes allé·e sous l'entrée ? Moi, en quarante ans de ronde, je n'ai jamais trouvé l'escalier.", "Ou en une minute. Ça dépend comment on compte."];
  return ["16 h 38. Toujours. Je finis par trouver ça reposant.", "Les yeux fermés, n'oubliez pas. On voit mieux."];
}

function talkDormeuse() {
  if (W.f.reserves) return ["Vous êtes descendu·e… Moi, je n'ai jamais osé.", "Racontez-moi, un jour. Pas maintenant : je regarde."];
  if (W.f.eyes) return ["Vous aussi, vous les voyez ? Les Oubliés ?", "Les yeux fermés, on ne marche pas. On dessine.", "Moi, je dessine le même chemin depuis des années. Celui de la visite."];
  return ["Chut… Je ne dors pas. Je regarde.", "Restez immobile assez longtemps. Vous verrez.", "…Ou ne voyez pas. C'est un peu le principe."];
}

function talkBip() {
  const L = [
    ["BIP. Sol propre à 98 %.", "BIP. Poussière de 2026 détectée sur vos chaussures. Nettoyage… terminé."],
    ["BIP BIP. Je nettoie ce musée depuis 16 h 38.", "BIP. C'est-à-dire depuis toujours. Ou depuis tout à l'heure."],
    ["BIP. Interdiction de courir dans le musée.", "BIP. …Je n'ai pas de jambes, je ne peux pas vous rattraper. Courez."],
    ["BIP. Quand vous fermez les yeux, je nettoie aussi les fantômes.", "BIP. Ils ne laissent pas de traces. Je les aime bien."],
  ];
  W.bipLine = ((W.bipLine || 0) + 1) % L.length;
  return L[W.bipLine];
}

function talkInes() {
  const q = W.q, n = W.pages.filter(Boolean).length;
  if (q.pages === 0) return [
    "Inès, restauratrice. Je passe mes nuits à regarder des tableaux pâlir.",
    "Les souvenirs anciens s'effacent pour de vrai : des liens morts, des serveurs éteints, des formats que plus personne ne sait lire.",
    "En 2024, une étude a montré que 38 % des pages web de 2013 avaient déjà disparu. Le web oublie plus vite que nous.",
    "Mais j'ai un autre souci. Mon inventaire compte 100 numéros. Il n'y a que 99 tableaux aux murs.",
    "Le n° 100 est noté « Salle 0 : réserves ». Je n'ai jamais trouvé de salle 0.",
    "Et trois pages ont été arrachées du catalogue. Si vous les trouvez, elles reviendront dans votre version texte.",
    { fn: () => { q.pages = 1; UI.quest("Quête : « Les pages arrachées ». Retrouvez les trois pages du catalogue."); } },
  ];
  if (q.pages === 1 && n < 3) return [
    `${n} page${n > 1 ? "s" : ""} sur 3. Elles sont dans votre version texte, à la fin du catalogue.`,
    n === 0 ? "On m'a dit qu'une feuille traînait dans la salle des pas perdus." :
      !W.pages[1] ? "Le poulpe de la salle 7 avale tout ce qui flotte. Même le papier. Surtout le papier." :
        "La dernière ? Je crois qu'il faut fermer les yeux pour la voir. Et les rouvrir pour la ramasser.",
  ];
  if (q.pages === 1) return [
    "Les trois pages ! Montrez… « Là où tout commence ».",
    "Le n° 100 n'a jamais été dans une salle. Il est sous nos pieds. Depuis le début.",
    { fn: () => { q.pages = 2; Ach.unlock("q_pages"); UI.quest("Quête terminée : « Les pages arrachées »."); } },
  ];
  if (W.f.mnemoEnd) return ["J'ai ajouté une ligne à mon inventaire : « n° 100, don d'un·e visiteur·se de 2026 ».", "C'est la plus belle pièce de la collection. Elle n'est pas encore arrivée."];
  return ["Un tableau tient tant que quelqu'un le regarde. C'est tout le secret de mon métier."];
}

function talkLea() {
  if (W.f.mnemoEnd) return ["Mes parents disent qu'ils ont accroché un tableau, cette nuit-là.", "Ils disent que c'était le leur. Et un peu le mien."];
  if (W.f.reserves) return ["Mes parents disent qu'il manquait un tableau, cette nuit-là.", "Celui qu'ils n'ont pas eu le temps de finir."];
  return [
    "Tu savais qu'en 2038 on a planté un arbre sur Mars ? Enfin… on va. Enfin… je sais plus comment on dit.",
    "Mes parents se sont rencontrés à la Nuit de l'Info 2026. Ils disent que c'est grâce à un musée.",
    "N'importe quoi, hein ?",
  ];
}

function talkSam() {
  return [
    "Une IA a écrit tout ce musée ? Non : des Nuitudiants, en une nuit.",
    "En 2046, on code encore, tu sais. Mais on code surtout ce qu'on veut garder.",
    W.tp.informatique ? "Le téléporteur marche ! Comme quoi, éteindre et rallumer, ça reste la base." : "Le téléporteur du coin ? Il plante. Tu as essayé de l'éteindre et de le rallumer ?",
  ];
}

function talkPaul() {
  if (restoredTitle("Paul le poulpe") && !W.pages[1]) return [
    "Blub. (Paul II vous regarde fixement. Il a reconnu le tableau de son grand-oncle.)",
    "Blub blub. (Il recrache une feuille trempée. Sur la feuille, on lit : « Page 2 ».)",
    { fn: () => { UI.findPage(1); Ach.unlock("poulpe"); } },
  ];
  if (!restoredTitle("Paul le poulpe")) return [
    "Blub. (Paul II, petit-neveu de Paul le poulpe, devin officiel du musée.)",
    "Blub blub. (Il désigne de deux tentacules un tableau effacé de la salle : le portrait de son grand-oncle.)",
    "(Il semble avoir avalé quelque chose de plat. Peut-être du papier.)",
  ];
  const P = W.f.mnemoEnd ? ["Blub. (Il avait prédit cette fin. Il prédit aussi que vous reviendrez.)"] :
    W.f.reserves ? ["Blub. (Il prédit que la vraie fin vous attend tout en bas.)"] :
      ["Blub. (Il prédit que vous allez fermer les yeux. Bientôt.)", "Blub. (Il prédit que le prochain souvenir que vous restaurerez… sera restauré.)", "Blub blub. (Il prédit 99. Puis il barre, et écrit 100.)"];
  return [P[Math.floor(Math.random() * P.length)]];
}

function talkHector() {
  return [
    "Covfefe.",
    "…Personne ne sait ce que ça veut dire. C'est ça, l'art.",
    "Ici, on expose les gaffes. Un musée qui ne garde que ses réussites ment un peu, vous ne trouvez pas ?",
    restoredTitle("La mauvaise enveloppe des Oscars") ? "Le téléporteur de la salle s'est remis à l'heure. Dommage, j'aimais bien ses erreurs." : "Le téléporteur de cette salle se trompe de destination. Comme une certaine enveloppe, en 2017.",
  ];
}

function talkYann() {
  const q = W.q, nd = NDI_TITLES.filter(restoredTitle).length;
  if (q.yann === 0) return [
    "Salut. Yann. J'étais à la première Nuit de l'Info. En 2007.",
    "Vers 16 h 38, j'ai tapé un truc bizarre dans un moteur de recherche. On ne disait pas encore « prompt ».",
    "Et je me suis réveillé ici. Je ne suis jamais rentré.",
    "J'avais peur que le futur ne soit pas à la hauteur. Alors je suis resté dans son musée. C'est plus sûr, un musée.",
    "Tu veux bien restaurer les trois tableaux de la rotonde ? 2007, 2026, 2046. J'aimerais voir ce que c'est devenu.",
    { fn: () => { q.yann = 1; UI.quest("Quête : « Le Nuitudiant de 2007 ». Restaurez les trois tableaux de la rotonde."); } },
  ];
  if (q.yann === 1 && nd < 3) return [`${nd} sur 3. Je les regarde revenir, un par un. C'est bizarre de se voir en tableau.`];
  if (q.yann === 1) return [
    "Vingt ans. Puis quarante. Ils ont continué, sans moi.",
    "Des milliers d'étudiants, chaque année, une nuit entière, pour rien. Enfin, pour tout.",
    "Je devrais rentrer, hein ? Il y a une Nuit qui commence, là-bas, en 2007.",
    { ask: [
      ["Rentre, Yann. Le futur a besoin de toi.", [
        "…Ouais. T'as raison. Si je reste ici, il n'y aura jamais de première Nuit.",
        "Le portail grésille, je sais. Mais 2007, il le retrouvera : mon tableau est revenu. C'est mon repère.",
        "Merci. On se voit dans vingt ans. Enfin, toi tu me verras dans vingt ans. Moi… c'est compliqué.",
        { fn: () => { q.yann = 2; W.f.yannGone = true; Ach.unlock("q_yann"); Game.yannLeaves(); UI.quest("Quête terminée : « Le Nuitudiant de 2007 ». Yann rentre chez lui."); } },
      ]],
      ["Reste, si tu veux. Le musée a besoin d'un gardien.", [
        "…Ouais. Quelqu'un doit garder la rotonde. Et voir la 40e édition depuis le premier rang.",
        "Merci de ne pas m'avoir forcé. Personne ne m'avait jamais demandé ce que je voulais.",
        { fn: () => { q.yann = 2; W.f.yannStay = true; UI.quest("Quête terminée : « Le Nuitudiant de 2007 ». Yann reste dans la rotonde."); } },
      ]],
    ] },
  ];
  return ["Premier rang pour la 40e. Je ne bouge plus.", "Si tu vois Gaston, dis-lui que sa rotonde est bien gardée."];
}

/* ---------- Les Oubliés : visibles seulement les yeux fermés ---------- */
const GHOSTS = [
  { id: "oubliee", name: "L'Oubliée", role: "Salle 6", x: 53, y: 36, talk: talkOubliee },
  { id: "g_sante", name: "Une Oubliée", role: "Salle 1", x: 23, y: 43, talk: () => ["J'étais aide-soignante, en 2020. On nous applaudissait à 20 h.", "Après, on a arrêté d'applaudir. Mais on a continué à soigner.", "Il n'y a pas de tableau pour ça. Ce n'est pas grave. Regardez quand même."] },
  { id: "g_espace", name: "Un Oublié", role: "Salle 2", x: 4, y: 28, talk: () => ["J'ai écrit une des lignes du programme qui a posé Curiosity sur Mars.", "La ligne 48 213. Elle a marché. Personne ne le saura jamais.", "Moi, je le sais. C'est assez."] },
  { id: "g_info", name: "Un Oublié", role: "Salle 5", x: 52, y: 17, talk: () => ["Je maintiens, le soir, après le travail, un petit morceau de code dont dépend la moitié d'Internet.", "Bénévolement. Depuis quinze ans.", "Si j'arrête, des milliers de sites tombent. Alors je n'arrête pas. Bonne nuit."] },
  { id: "g_scandales", name: "Un Oublié", role: "Salle 8", x: 66, y: 61, talk: () => ["C'est moi qui ai tendu la mauvaise enveloppe, aux Oscars, en 2017.", "Une gaffe, et me voilà au musée. Pas sur le tableau : à côté, dans le noir.", "On a tous droit à une erreur. La mienne a juste été filmée."] },
];
function talkOubliee() {
  const q = W.q;
  if (q.ghost === 0) return [
    "Vous me voyez ? Personne ne me voit, d'habitude.",
    "J'étais l'une des milliers de personnes qui ont construit le télescope James Webb. J'ai poli un des miroirs. Le quatorzième.",
    "Il y a un tableau, dans la salle 2. Il n'y a pas mon nom dessus. Il n'y a le nom de personne, en fait.",
    "On m'a dit qu'il existait un mur, quelque part, avec tous nos noms. Vous voulez bien le trouver ?",
    { fn: () => { q.ghost = 1; UI.quest("Quête : « L'Oubliée ». Trouvez le mur où sont écrits les noms des anonymes."); } },
  ];
  if (q.ghost === 1 && !W.f.mur) return ["Le mur des noms… Il doit être là où le musée range ce qu'il ne montre pas."];
  if (q.ghost === 1) return [
    "Alors ? Mon nom y est ?",
    { who: "Vous", text: "Il n'y a qu'un seul mot sur le mur. « Merci »." },
    "…",
    "« Merci ». C'est un beau nom. Je le prends.",
    "Dites à celle qui a construit ce musée que les réussites de l'Humanité, c'est nous. Tous les noms qui ne sont sur aucun tableau.",
    { fn: () => { q.ghost = 2; Ach.unlock("q_ghost"); Game.ghostThanks("oubliee"); UI.quest("Quête terminée : « L'Oubliée »."); } },
  ];
  return ["Merci. C'est mon nom, maintenant."];
}

/* ---------- Inscriptions (yeux fermés) : une flèche par salle, dans l'ordre de la visite ---------- */
// La flèche indique la direction de la salle suivante : le chemin de la visite, que l'on parcourt depuis le début.
const INSCR = [
  { room: "sante", x: 14, y: 43.4, dir: "up" },
  { room: "espace", x: 14, y: 30.4, dir: "up" },
  { room: "energie", x: 14, y: 11.4, dir: "right" },
  { room: "technologie", x: 38, y: 11.4, dir: "right" },
  { room: "informatique", x: 62, y: 17.4, dir: "down" },
  { room: "aventures", x: 62, y: 36.4, dir: "down" },
  { room: "insolite", x: 62, y: 49.4, dir: "down" },
  { room: "scandales", x: 62, y: 62.4, dir: "left" },
];
const CODE = INSCR.map(i => i.dir);
const ARROW = { up: "▲", down: "▼", left: "◀", right: "▶" };
// Phrases écrites sur les murs, visibles seulement les yeux fermés
const DREAM_TEXT = [
  [38, 30.2, "CE QU'ON NE TRANSMET PAS DISPARAÎT"],
  [38, 17.2, "16:38"],
  [38, 54.6, "· ici, tout commence ·"],
  [14, 50.6, "ON NE SE PERD QUE SI L'ON OUBLIE"],
  [62, 4.6, "LE WEB OUBLIE PLUS VITE QUE NOUS"],
  [14, 36.6, "UN SOUVENIR TIENT TANT QUE QUELQU'UN LE REGARDE"],
  [62, 55.6, "UN MUSÉE QUI NE GARDE QUE SES RÉUSSITES MENT UN PEU"],
];

/* ---------- Pages arrachées du catalogue (elles s'ajoutent à la version texte) ---------- */
const PAGES = [
  { title: "Le musée a deux visages", text: "Ceux qui restent immobiles assez longtemps finissent par fermer les yeux. Les yeux fermés, on ne voit plus les tableaux : on voit ce que le musée a oublié. (Touche F pour fermer ou rouvrir les yeux.)" },
  { title: "Huit flèches", text: "Dans chacune des huit salles, une flèche est tracée au sol, invisible les yeux ouverts. Mises bout à bout, dans l'ordre de la visite, de la salle 1 à la salle 8, elles dessinent un chemin. Vous l'avez déjà parcouru." },
  { title: "Là où tout commence", text: "Revenez à l'endroit exact où vous êtes apparu·e. Fermez les yeux. Ne marchez pas : dessinez le chemin avec les touches de marche, une flèche à la fois. Le musée vous ouvrira ses réserves." },
];
const PAGE_SPOTS = [
  { x: 21, y: 51.5 },            // salle des pas perdus, au sol
  null,                          // le poulpe l'a avalée
  { x: 46, y: 26.5, blind: true }, // rotonde, visible seulement les yeux fermés
];

/* ---------- Horloges (quête du gardien) ---------- */
const CLOCKS = [
  { x: 33, y: 48.5, where: "l'entrée" },
  { x: 31.5, y: 29.5, where: "le grand hall" },
  { x: 7, y: 48.5, where: "la salle des pas perdus" },
];

/* ---------- Salle 0 : les réserves ---------- */
// Ce que le musée ne montre pas : celles et ceux qui gardent la mémoire.
const RES_ITEMS = [
  ["🌱", "2008", "La réserve mondiale de semences", "Au Svalbard, en Norvège, une chambre forte creusée dans le permafrost ouvre en 2008. Elle garde aujourd'hui plus d'un million d'échantillons de graines, au cas où une catastrophe ferait disparaître une culture."],
  ["🏚️", "2009", "La fermeture de GeoCities", "Yahoo ferme GeoCities, qui hébergeait des millions de pages personnelles des débuts du web. Des bénévoles de l'Archive Team en copient une grande partie à la dernière minute. Sans eux, tout aurait disparu."],
  ["🧬", "2012", "Un livre écrit dans l'ADN", "Le généticien George Church enregistre un livre entier dans des brins d'ADN. Quelques grammes d'ADN pourraient un jour contenir toutes les données du monde, pour des milliers d'années."],
  ["🌑", "2015", "L'âge sombre du numérique", "Vint Cerf, l'un des pères d'Internet, prévient : si l'on ne fait rien, notre époque pourrait devenir un « âge sombre », car les fichiers d'aujourd'hui deviendront illisibles demain."],
  ["🎵", "2019", "MySpace perd douze ans de musique", "Lors d'un déménagement de serveurs, MySpace perd environ 50 millions de chansons mises en ligne entre 2003 et 2015. Des années de musique amateur, effacées d'un coup."],
  ["🧊", "2020", "Le code enfoui sous la glace", "GitHub dépose 21 téraoctets de logiciels libres sur des films d'archive dans une ancienne mine du Svalbard. Ils sont prévus pour durer mille ans."],
  ["🔗", "2024", "Un tiers du web de 2013 a disparu", "Une étude du Pew Research Center montre que 38 % des pages web qui existaient en 2013 ne sont plus accessibles dix ans plus tard. Les liens meurent en silence."],
  ["🏛️", "2024", "La bibliothèque attaquée", "L'Internet Archive, qui conserve des centaines de milliards de pages web, est victime de cyberattaques et doit couper ses services plusieurs jours. La mémoire du web tient à quelques serveurs."],
];
const MUR_TEXT = "Ici devaient figurer les noms de toutes celles et ceux qui ont rendu possibles les 99 réussites du musée : infirmières, soudeurs, relectrices de Wikipédia, bénévoles, techniciennes de nuit, polisseurs de miroirs… Ils sont des millions. Le mur était trop petit. Alors on a écrit un seul mot : « Merci ».";
const REGISTRE = [
  "Registre des visiteurs du Musée 2046. Une ligne par Nuit de l'Info.",
  "2007 · Yann. Est resté.",
  "2011 · Une équipe a demandé s'il y avait du café. Il n'y en avait pas. Elle est repartie.",
  "2016 · Quelqu'un a passé la nuit à parler au poulpe.",
  "2020 · Visite à distance, depuis une chambre. Le musée était vide. Lui aussi.",
  "2026 · Vous.",
  "2027 · …",
  "La suite du registre est blanche.",
];
