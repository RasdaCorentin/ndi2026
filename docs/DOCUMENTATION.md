# Musée 2046 : documentation du projet

*Nuit de l'Info 2026, 20e édition.*

## Sommaire

1. [Le projet en bref](#1-le-projet-en-bref)
2. [L'histoire](#2-lhistoire)
3. [Le jeu](#3-le-jeu)
4. [Le contenu](#4-le-contenu)
5. [Lancer le jeu](#5-lancer-le-jeu)
6. [Architecture technique](#6-architecture-technique)
7. [Les systèmes en détail](#7-les-systèmes-en-détail)
8. [Modifier ou enrichir le musée](#8-modifier-ou-enrichir-le-musée)
9. [Accessibilité](#9-accessibilité)
10. [Sources, licences et crédits](#10-sources-licences-et-crédits)

Pour la solution complète (secrets, quêtes, fins, succès), voir [WALKTHROUGH.md](WALKTHROUGH.md).

---

## 1. Le projet en bref

**Musée 2046** est un jeu d'exploration en pixel art, jouable dans le navigateur, pour les 20 ans de la Nuit de l'Info.

Le joueur visite le **musée des réussites de l'Humanité, de 2006 à 2046** : 99 tableaux répartis dans 9 salles (santé, espace, énergie, technologie, informatique, aventures humaines, collection insolite, scandales et gaffes, et une rotonde d'honneur consacrée à la Nuit de l'Info). Les souvenirs s'effacent. Pour en sauver un, on entre dans le tableau et on revit le souvenir dans une salle de cinéma en 3D.

| | |
|---|---|
| Genre | exploration narrative, vue de dessus, pixel art |
| Plateforme | navigateur récent, ordinateur ou mobile (commandes tactiles) |
| Durée | 15 min pour une visite rapide, environ 3 h pour le 100 % |
| Contenu | 99 souvenirs (78 réels, 21 imaginés de 2027 à 2046), 10 personnages, 5 Oubliés, 4 quêtes, 6 fins, 69 succès |
| Technique | HTML, CSS et JavaScript sans étape de compilation ; Phaser 3, Three.js, WebAudio, synthèse vocale, shader WebGL |
| Installation | aucune : on ouvre `index.html` |

### L'idée

Un musée, c'est la mémoire qu'on choisit de garder. Le jeu en tire trois idées :

1. **Ce qu'on ne transmet pas disparaît.** Les tableaux s'effacent vraiment. Le web aussi : liens morts, serveurs éteints, formats illisibles (une étude de 2024 montre que 38 % des pages web de 2013 ont déjà disparu).
2. **Les réussites ont des milliers d'auteurs anonymes.** Les « Oubliés », visibles seulement les yeux fermés, sont ceux dont le nom n'est sur aucun tableau.
3. **Le futur n'est pas un souvenir, c'est une promesse.** Les 21 tableaux d'après 2026 n'existent que si quelqu'un les fait. La vraie fin demande au joueur d'écrire le centième.

---

## 2. L'histoire

> *Jeudi 3 décembre 2026, 16 h 38. Vous tapez n'importe quoi dans le prompt d'une obscure IA… et vous voilà en 2046, dans le musée des réussites de l'Humanité.*

La phrase tapée, c'est « fais un truc de ouf pour les 20 ans de la nuit de l'info stp ». Le joueur se réveille dans un musée où **toutes les horloges sont arrêtées à 16 h 38**. Les tableaux pâlissent. Mnémo, l'hologramme de l'accueil, explique comment les sauver.

En explorant, on découvre peu à peu ce que le musée cache. Les indices étaient là depuis le début :

- les **paupières** qui clignent à chaque réveil : on peut fermer les yeux soi-même, et voir ce que le musée a oublié ;
- le compteur **« 0 / 99 »** : il manque un tableau, le n° 100, rangé dans une **Salle 0** cachée sous l'entrée ;
- **Mnémo** est un diminutif : **Mnémosyne**, la Mémoire dans la mythologie grecque, mère des neuf Muses (neuf Muses, neuf salles) ;
- les horloges : le musée n'est pas en 2046. C'est la mémoire d'une IA dont le dernier souvenir réel date de 16 h 38, le 3 décembre 2026. Tout ce qui vient après, elle l'a imaginé à partir de la phrase du joueur.

### Le portail et le labyrinthe

Au centre de la rotonde, un **portail** ramène en 2026. Pour retrouver le chemin, il se repère aux souvenirs du musée. Tant qu'il en manque, il est **instable** : celui qui le prend trop tôt se perd en route, et le chemin du retour devient un **labyrinthe**. Le jeu redirige alors vers notre jeu de labyrinthe. Un mur du musée l'annonçait déjà : « On ne se perd que si l'on oublie ».

Quand les 99 souvenirs sont restaurés, le portail se **stabilise** et ramène vraiment le joueur à 16 h 39, au moment où la Nuit de l'Info commence.

### Les personnages

| Personnage | Rôle dans l'histoire |
|---|---|
| **Mnémo** | l'accueil ; en réalité Mnémosyne, la mémoire du musée |
| **Gaston** | gardien de nuit ; ses horloges sont arrêtées à 16 h 38 |
| **Inès** | restauratrice ; son inventaire compte 100 numéros pour 99 tableaux |
| **Yann** | étudiant de la première Nuit de l'Info, en 2007, coincé dans le musée par peur du futur |
| **Léa** | enfant de 2037 dont les parents se sont rencontrés à la Nuit de l'Info 2026 |
| **Sam** | développeuse : « En 2046, on code surtout ce qu'on veut garder » |
| **Paul II** | poulpe devin, petit-neveu de Paul le poulpe |
| **Hector** | critique d'art : un musée qui ne garde que ses réussites ment un peu |
| **Bip** | robot de ménage |
| **La dormeuse** | elle ne dort pas : elle regarde, les yeux fermés |
| **Les Oubliés** | une polisseuse de miroir du James Webb, une aide-soignante, un développeur de Curiosity, un mainteneur bénévole, l'homme de la mauvaise enveloppe des Oscars |

---

## 3. Le jeu

### La boucle principale

1. **Explorer** le musée en vue de dessus. Chaque salle a sa couleur, ses tableaux, son téléporteur.
2. **Choisir un tableau** qui s'efface (le mini-plan montre en rouge ceux qui sont en danger).
3. **Entrer dedans** (`E`) : la caméra plonge dans la toile.
4. **Revivre le souvenir** dans une salle de cinéma en 3D : rideaux, compte à rebours de pellicule, puis le film. La vraie photo passe du sépia à la couleur, le texte s'affiche en sous-titres et un narrateur le lit.
5. **Se réveiller** par terre devant le tableau restauré (paupières qui clignent, vue floue).
6. **Lire la fiche** du tableau restauré : photo nette, histoire tirée de Wikipédia, crédits, lien vers l'article.

### Les deux modes

| Mode | Règle |
|---|---|
| ⏳ **Le temps presse** | les souvenirs non restaurés finissent par disparaître ; à 33 souvenirs perdus, le musée s'éteint (fin *L'Oubli*) |
| 🌿 **Visite tranquille** | les tableaux s'abîment jusqu'à 90 % mais ne disparaissent jamais |

### Les mécaniques

- **Téléporteurs** : un par salle, chacun avec sa petite énigme liée au thème de la salle. La salle des énergies a une « batterie à plat », celle de l'informatique affiche une « erreur 404 » qu'on résout en l'éteignant puis en le rallumant, celle des scandales se trompe d'enveloppe… Tous mènent à la salle des pas perdus, un cadran à dix plateformes.
- **Fermer les yeux** (`F`, ou rester immobile 14 s) : le musée montre ce qu'il a oublié (flèches au sol, phrases sur les murs, fantômes). Les yeux fermés, on ne marche plus : les touches de marche dessinent un chemin.
- **Le code des huit flèches** : une flèche cachée par salle, dans l'ordre de la visite. Tracé au point de départ, il ouvre l'escalier de la Salle 0.
- **Les quêtes secondaires** : les horloges de Gaston, les pages arrachées du catalogue d'Inès, le retour de Yann en 2007, le nom de l'Oubliée.
- **La version texte** (le catalogue) : tout le contenu sans jouer. Les pages retrouvées et la Salle 0 s'y ajoutent.

### Les six fins

| Fin | Déclencheur |
|---|---|
| Aller-retour | prendre le portail moins d'une minute après le début |
| Le Labyrinthe | prendre le portail instable (moins de 99 souvenirs) : redirection vers le jeu du labyrinthe |
| L'Oubli | *Le temps presse* : 33 souvenirs perdus |
| La Lumière | 99 souvenirs restaurés |
| Retour en 2026 | prendre le portail stabilisé (99/99) |
| Mnémosyne | les quatre quêtes, puis parler à Mnémosyne dans la Salle 0 ; le joueur écrit le centième tableau |

### Les succès

69 succès, dont 17 secrets. Ils sont rangés par thème : restaurer, souvenirs particuliers, films et fiches, exploration, téléporteurs, secrets, quêtes, fins, divers. Ils sont gardés dans un **profil** qui survit quand on recommence la visite. Détail complet dans [WALKTHROUGH.md](WALKTHROUGH.md#8-les-69-succès).

---

## 4. Le contenu

| Salle | Thème | Souvenirs |
|---|---|---|
| 1 · La santé | soigner et protéger | 11 |
| 2 · L'espace | vers les étoiles | 17 |
| 3 · L'énergie | propre et abondante | 8 |
| 4 · Technologie et mobilité | se déplacer autrement | 7 |
| 5 · L'informatique | le monde devient numérique | 17 |
| 6 · Aventures humaines | ensemble, on va plus loin | 13 |
| 7 · Collection insolite | savants fous, hasards heureux, concours Lépine | 11 |
| 8 · Scandales et gaffes | les célébrités aussi ont des ratés | 12 |
| 9 · La Nuit de l'Info | salle d'honneur : 2007, 2026, 2046 | 3 |
| 0 · Les réserves (cachée) | celles et ceux qui gardent la mémoire | 8 + le n° 100 |

- Les souvenirs jusqu'en 2026 sont **réels** : chacun a une vraie photo (Wikimedia Commons) et un résumé (Wikipédia en français).
- Les souvenirs de 2027 à 2046 sont **imaginés**. Leur fiche le signale et présente « ce que l'on sait aujourd'hui » sur le sujet.
- La **Salle 0** expose ce qui ne se voit pas mais permet aux autres souvenirs de ne pas disparaître : la réserve mondiale de semences, l'Archive Team, l'ADN comme support de stockage, l'archive arctique de GitHub, l'Internet Archive…
- Les **Oubliés** rappellent que chaque réussite a des milliers d'auteurs anonymes.

---

## 5. Lancer le jeu

**Ouvrir `index.html` dans un navigateur récent** (Chrome, Edge, Firefox, Safari). Un double-clic suffit : pas de serveur, pas d'installation.

Une connexion Internet est nécessaire pour charger :

- Phaser 3.80.1 (moteur du jeu) et Three.js 0.170.0 (salle de cinéma), depuis le CDN jsDelivr ;
- la police VT323 (Google Fonts) ;
- les voix de synthèse en ligne, quand le navigateur en propose.

Les images (décor, personnages, 99 photos) sont **intégrées au code** (data URI). Le jeu marche donc aussi depuis le disque (`file://`), où les navigateurs refusent normalement de charger des images dans WebGL.

### Configuration

| Réglage | Fichier | Rôle |
|---|---|---|
| `PORTAL_REDIRECT_URL` | `endings.js` | adresse du jeu du labyrinthe, ouverte à la fin des fins *Le Labyrinthe* et *Aller-retour* |
| `SAVE_KEY` | `common.js` | clé `localStorage` de la visite en cours (la changer efface toutes les visites) |
| `PROFILE_KEY` | `achievements.js` | clé `localStorage` du profil (succès, fins, centième tableau) |

### Pour tout remettre à zéro

Dans la console du navigateur : `localStorage.clear()`, puis recharger la page.

---

## 6. Architecture technique

### Principes

- **Aucune compilation.** Des fichiers `.js` classiques, chargés dans l'ordre par `index.html`, qui partagent des variables globales. On modifie un fichier, on recharge, c'est tout.
- **Aucun fichier son ni image séparé.** Les sons sont synthétisés en direct (WebAudio), les images sont intégrées en data URI, les personnages sont dessinés pixel par pixel dans le code.
- **Rendu en pixels entiers.** Le jeu calcule un facteur d'agrandissement entier selon la taille de l'écran : les pixels restent nets, et l'image remplit toujours toute la fenêtre.

### Les fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | page unique : styles, interface (HUD, fenêtres, dialogues), ordre de chargement des scripts |
| `data1.js`, `data2.js`, `data3.js` | contenu des 9 salles (année, titre, texte de chaque souvenir) |
| `photos.js` | photos et résumés Wikipédia, générés par `tools/` (≈ 3,5 Mo) |
| `assets.js` | tuiles et sprites en data URI, générés par `tools/build-assets.mjs` |
| `common.js` | état global, tableaux et usure, sauvegarde, son (effets, ambiance, musique) |
| `map.js` | plan du musée (grille de tuiles), placement des tableaux, rendu du décor fixe, textures |
| `sprites.js` | personnages et objets dessinés en pixel art (une lettre = une couleur) |
| `lore.js` | personnages et leurs dialogues, quêtes, Oubliés, inscriptions, pages, horloges, Salle 0 |
| `achievements.js` | les 69 succès, les fins découvertes, le profil du joueur |
| `cinema3d.js` | salle de cinéma 3D (Three.js), film du souvenir, narrateur |
| `game.js` | scène Phaser : déplacements, collisions, interactions, téléporteurs, yeux fermés, shader d'ambiance, plans de caméra des fins |
| `endings.js` | les six fins et leurs cinématiques (texte, ciel étoilé, galaxie des souvenirs, labyrinthe) |
| `ui.js` | interface : HUD, mini-plan, dialogues, fiches, séquence du souvenir, accueil, version texte, touches |
| `tools/` | scripts Node pour régénérer `photos.js` et `assets.js` |
| `assets/` | images sources (tuiles CC0) et leurs crédits |
| `docs/` | cette documentation et le walkthrough |

### Ordre de chargement

```
Three.js (module) ─┐
Phaser ────────────┤
data1-3 → photos → assets → common → map → sprites → lore → achievements
        → cinema3d → game → endings → ui   (ui.js lance tout : loadGame, showIntro, Game.start)
```

Chaque fichier peut utiliser ce que les précédents ont déclaré. Les appels croisés (par exemple `game.js` qui appelle `UI.toast`) ne se font qu'à l'exécution, quand tout est chargé.

### Les états du jeu

La variable `G.state` dit ce que fait le joueur. Elle décide quelles touches répondent et si le temps (l'usure des tableaux) avance.

```
intro ──► explore ◄──► dialog
             │  ▲ ◄──► menu (fiche, version texte, succès)
             ▼  │
           zoom ► cinema ► black ► wake ─┘
             │
             └──► ending (fins : cinématique, puis retour au musée ou redirection)
```

L'usure des tableaux et le temps de jeu n'avancent qu'en `explore`.

### Les deux sauvegardes

| Clé `localStorage` | Contenu | Effacée par ⟲ |
|---|---|---|
| `musee2046-dessus-v3` | la visite : mode, usure et état des 99 tableaux, position, quêtes, téléporteurs, drapeaux de l'histoire (`W`) | oui |
| `musee2046-profil` | le profil : succès, fins découvertes, centième tableau, statistiques (distance, films, fiches…), préférence de voix | non |

La visite est sauvegardée toutes les 5 secondes, à chaque événement important et quand on quitte la page.

---

## 7. Les systèmes en détail

### Le plan et le décor (`map.js`)

- Le musée est une grille de 76 × 84 tuiles de 16 px. `SPACES` décrit chaque salle (position, taille, nombre de tableaux au mur du fond, rangées de cimaises), `DOORS` les passages.
- Le décor fixe (sols, murs, ombres, tapis, rosace de la salle des pas perdus) est dessiné **une seule fois** dans un grand canvas avec les tuiles de 0x72, puis affiché comme une seule image. C'est ce qui permet de tenir 60 images par seconde.
- **Placement des tableaux** : les cadres vont d'abord sur le mur du fond, à des emplacements réguliers ; ceux qui ne tombent pas devant une porte sont gardés. Si une porte prend trop de place, `packNorth` range les cadres plus serré de part et d'autre de la porte. Le reste va sur les cimaises.
- **Tableaux en pixels** : chaque photo est réduite à 28 × 18 px, avec une palette réduite. En s'effaçant, elle passe au sépia, pâlit et se troue (bruit fixe par tableau), sur 6 niveaux d'usure.

### Le moteur de jeu (`game.js`)

- Une scène Phaser 3 en WebGL. Le joueur a une petite boîte de collision aux pieds, testée contre la grille et contre une liste d'obstacles (colonnes, personnages, mobilier). Il glisse le long des bords de porte pour ne pas se coincer.
- Chaque chose avec laquelle on peut interagir est un objet `{ near, prompt, act, label }`. À chaque image, la scène cherche ce qui est devant le joueur : tableau, personnage, téléporteur, horloge… L'interface affiche l'étiquette et le bouton d'action correspondants.
- `syncWorld()` met le décor à jour selon l'avancement : téléporteurs allumés, escalier, Salle 0, Yann parti, portail stable ou instable, centième tableau.
- **Yeux fermés** : une valeur `eyes` de 0 à 1 anime les paupières (deux bandes noires en CSS), puis un voile bleu nuit et le calque du rêve (inscriptions, Oubliés, phrases) apparaissent.

### Le shader d'ambiance (`game.js`)

Un shader WebGL (`PostFXPipeline` de Phaser) passe sur toute l'image du musée :

- **étalonnage** des couleurs : ombres un peu bleutées, lumières chaudes, comme un musée la nuit ;
- **halo lumineux** autour des sources claires (spots des tableaux, portail, téléporteurs, fontaines) ;
- **grain** très léger et **vignette** sur les bords ;
- **les yeux fermés** : l'image se désature, passe au bleu, et ondule doucement.

Il travaille à la résolution du jeu (environ 480 × 270 pixels), donc il coûte très peu. Sans WebGL, Phaser passe en Canvas et le jeu s'affiche sans shader. Avec « réduire les animations » activé dans le système, le grain est figé et l'ondulation désactivée.

### Le film du souvenir (`cinema3d.js`)

- Une salle de cinéma en **Three.js** : gradins et fauteuils (instanciés pour être légers), rideaux plissés qui s'ouvrent, faisceau du projecteur avec poussière en suspension, écran éclairé par la couleur de la salle. La caméra avance vers l'écran, puis plonge dedans.
- Le film est dessiné dans un canvas 2D (1024 × 576) qui sert de texture à l'écran : compte à rebours de pellicule, puis la vraie photo en lent travelling, qui passe du sépia à la couleur. Par-dessus : carton de titre, sous-titres, crédits de la photo, grain et rayures de pellicule.
- Sans WebGL, le même film s'affiche à plat (projection 2D).

### Le narrateur

Le texte de chaque souvenir est lu par la **synthèse vocale du navigateur** (Web Speech API), en français. Pour qu'il sonne le moins « robot » possible :

- le jeu **classe les voix françaises** disponibles et prend la plus naturelle : d'abord les voix neuronales (« Natural », « Online », comme celles d'Edge), puis les voix Google, puis les voix « Premium » ou « Enhanced » d'Apple, et seulement ensuite les voix système. Il préfère le français de France. S'il n'y a aucune voix française, le narrateur se tait plutôt que de lire du français avec un accent anglais ;
- le texte est **lu phrase par phrase**, avec une respiration entre les phrases (et cela évite que Chrome coupe les lectures longues) ;
- le débit est un peu ralenti et la voix n'est pas déformée ;
- le bruit du projecteur **baisse** pendant que le narrateur parle ;
- le film attend la fin de la lecture avant de se terminer. Sans narrateur, il laisse le temps de lire (environ 16 caractères par seconde).

Le narrateur se coupe seul avec `V` (ou le bouton « Voix »), sans couper les autres sons. Ce réglage est gardé dans le profil.

### Le son (`common.js`)

Tout est synthétisé avec WebAudio, sans aucun fichier audio. Tous les sons passent par un volume général, coupé par `M`.

| Son | Comment il est fait |
|---|---|
| Pas | bruit filtré très court, avec un léger choc grave ; le son change selon le sol (pierre, tapis feutré, écho dans la Salle 0) et le rythme selon la marche ou la course |
| Ambiance du musée | souffle grave et discret, qui s'assourdit quand on ferme les yeux |
| Fontaines | clapotis (bruit filtré qui varie), plus fort quand on s'approche |
| Portail | bourdonnement qui grésille tant qu'il est instable, plus doux et harmonieux une fois stabilisé, plus fort de près |
| Téléporteur | balayage de fréquence et souffle |
| Feuille ramassée, drap soulevé | froissements (bruit aigu en rafales) |
| Horloge | un seul « tic »… et plus rien : elle est arrêtée |
| Escalier secret | grondement grave |
| Yeux fermés | glissement feutré, puis l'ambiance passe sous l'eau |
| Interface | petites notes (succès, quêtes, dialogues avec une « voix » propre à chaque personnage) |
| Fins | musique générée : nappes d'accords et arpèges, avec un écho |

### Les fins (`endings.js`)

Chaque fin est une fonction `async` qui enchaîne des cartons de texte (`card`), des plans de caméra sur le musée (vue d'ensemble, tableaux qui s'allument ou s'éteignent) et un fond animé dessiné dans un canvas : ciel étoilé, poussière, horloge numérique, galaxie des 99 souvenirs, centième cadre, **labyrinthe qui se dessine** avant la redirection. `Espace` accélère, `Échap` passe tout.

Si le joueur revient du labyrinthe avec le bouton *Précédent*, le navigateur peut remettre la page telle qu'il l'avait laissée. Le jeu le détecte et ramène le joueur dans le musée.

### Les succès (`achievements.js`)

Chaque succès est un objet `{ id, i (icône), n (nom), d (description), s (secret), t (test) }`. Ceux qui ont un test `t` sont vérifiés régulièrement (`Ach.check()`), les autres sont débloqués par le code au bon moment (`Ach.unlock(id)`). Les notifications passent dans une file, une à la fois.

### Performances

Objectif : 60 images par seconde partout, y compris sur un GPU intégré de portable, sans saccade aux transitions. Mesures faites dans Chrome sur un Intel UHD (1600 × 900) :

| Moment | Coût mesuré |
|---|---|
| Musée, en marchant | 60 i/s, environ 3 ms de calcul par image |
| Film du souvenir | 60 i/s, environ 3 ms de calcul par image ; plus de gel de 0,5 s au premier film |
| Fin « labyrinthe » | 60 i/s ; le dessin du labyrinthe passe d'un tracé complet à 0,6 ms par image |
| Fin « galaxie » | 60 i/s |

**Dans le musée (`game.js`)**

- **Décor précalculé** : sols et murs ne forment qu'une seule image (voir plus haut).
- **Culling** : Phaser dessine tous les objets, même hors de l'écran. `cull()` écarte ceux qui sont loin de la caméra (environ 100 objets dessinés sur 470), et ne refait le calcul que si la caméra a bougé de plus de 12 px.
- **Rien n'est créé à chaque image** dans le test de collision, appelé plusieurs fois par image.
- La **poussière décorative** n'est émise que sur la zone visible.
- Le **flou du réveil** passe par le shader. Un flou CSS sur tout le canvas coûtait 40 à 100 ms par image.
- **Qualité automatique** (`watchFps()`) : si le jeu tombe sous 45 i/s pendant 3 s, il retire le shader d'ambiance, puis la poussière si cela ne suffit pas. Un message `Qualité auto` le signale dans la console.
- Pendant un film ou une fin sur fond opaque, le musée est caché : **Phaser est mis en pause** (`Game.sleep()`) et repart à la fermeture.

**Dans le film (`cinema3d.js`)**

- **Préparation pendant l'accueil** (`Cinema.prewarm()`) : construction de la salle, compilation des shaders et premier envoi de texture. Sans elle, le premier film gelait l'écran environ 500 ms.
- Le film est redessiné **une image sur deux** (30 i/s, comme une pellicule). Les dégradés sont créés une seule fois, et un calque invisible (sépia une fois la couleur revenue) n'est pas dessiné.
- **Rendu 3D plafonné à 720p**, agrandi par le navigateur. Si le GPU ne suit pas (moins de 48 i/s pendant 1,5 s), la résolution baisse par paliers, jusqu'à 55 %.
- Le canvas du film reste **accéléré** : la variante « logicielle » (`willReadFrequently`) a été mesurée nettement plus lente (environ 15 ms par envoi de texture au lieu de 2 ms).

**Dans les fins (`endings.js`)**

- Le canvas du fond animé est **plafonné à environ 1920 × 1200** : sur un écran 4K, il coûterait quatre fois plus sans gain visible.
- **Étoiles** : une seule couleur par image, l'éclat de chaque étoile passe par `globalAlpha`.
- **Labyrinthe** : les murs sont tracés une seule fois dans un calque. Quand un mur tombe, seul le petit rectangle autour de lui est effacé puis redessiné. Pendant la plongée finale, les murs repassent en traits vectoriels (pour rester fins), mais seules les cases visibles sont tracées.

**Pour mesurer** : `Game.game.loop.actualFps` dans la console donne les images par seconde du musée.

---

## 8. Modifier ou enrichir le musée

### Ajouter un souvenir

1. Ajouter une ligne dans la bonne salle de `data1.js`, `data2.js` ou `data3.js` :
   ```js
   ["🎯", "2027", "Titre du souvenir", "Le texte affiché sur la fiche et lu par le narrateur."],
   ```
   (l'emoji ne sert plus que de secours, quand il n'y a pas de photo).
2. Pour lui donner une photo : ajouter le titre et l'article Wikipédia correspondant dans `MAP` (`tools/wiki_fetch.mjs`), puis régénérer `photos.js` :
   ```
   node tools/wiki_fetch.mjs . <dossier_temporaire>
   node tools/build_photos.mjs "<chemin de chrome.exe>" <dossier_temporaire>/meta.json photos.js
   ```
3. Vérifier qu'il reste de la place au mur : la console affiche « Salle … : n tableau(x) sans place » sinon. Il faut alors agrandir la salle ou ajouter une rangée de cimaises dans `SPACES` (`map.js`).
4. Le total (`TOTAL`), les compteurs, les succès de salle et la galaxie de la fin s'adaptent tout seuls. Seuls les textes qui disent « 99 » en toutes lettres sont à revoir (fins, succès *Tout est revenu*).

### Modifier un dialogue

Les dialogues sont dans `lore.js`. Chaque personnage a une fonction `talkX()` qui renvoie une liste d'étapes, selon l'avancement :

- une chaîne : une réplique ;
- `{ who: "Vous", text: "…" }` : une réplique d'un autre personnage ;
- `{ fn: () => … }` : une action (lancer une quête, débloquer un succès) ;
- `{ ask: [[choix, étapes], …] }` : un choix.

### Changer de jeu de labyrinthe

Modifier `PORTAL_REDIRECT_URL` en haut de `endings.js`.

### Régénérer les images du décor

Après avoir modifié une image dans `assets/` : `node tools/build-assets.mjs`.

---

## 9. Accessibilité

- **Version texte** : tout le contenu du musée (99 souvenirs, liens Wikipédia, Salle 0, pages retrouvées) dans une page lisible, sans jouer.
- **Lecteurs d'écran** : une zone `aria-live` annonce les messages, les dialogues, les textes des films et des fins. Les fenêtres ont un rôle `dialog` et gardent le focus (`Tab` tourne dedans, `Échap` ferme).
- **Animations réduites** : avec l'option système « réduire les animations », les films, réveils et transitions sont raccourcis, et les effets de mouvement (travelling, grain, ondulations) désactivés.
- **Mobile** : croix directionnelle et bouton d'action tactiles, bouton 👁 pour fermer les yeux.
- **Clavier** : AZERTY et QWERTY (on lit la position physique des touches), flèches, `Entrée` ou `Espace` à la place de `E`.
- **Son** : tout le jeu se joue sans son. Le narrateur se coupe à part (`V`) ; le texte est toujours affiché.
- **Sans pression** : le mode *Visite tranquille* supprime toute perte définitive.

---

## 10. Sources, licences et crédits

- **Graphismes** (domaine public, CC0) :
  - [DungeonTileset II](https://0x72.itch.io/dungeontileset-ii) de 0x72 : sols, murs, colonnes, fontaines, portes ;
  - [Zelda-like tilesets and sprites](https://opengameart.org/content/zelda-like-tilesets-and-sprites) d'ArMM1998 : le personnage du joueur.
  - Les personnages du musée et les objets (horloges, téléporteurs, chevalets…) sont dessinés pixel par pixel dans `sprites.js`.
- **Photos** : Wikimedia Commons. L'auteur et la licence de chaque photo sont affichés sur sa fiche et dans le film.
- **Résumés** : Wikipédia en français, licence CC BY-SA 4.0, avec un lien vers l'article.
- **Salle Informatique** : d'après le projet « Mémoire 2046 » (HarenaFiantso).
- **Bibliothèques** : [Phaser](https://phaser.io) 3.80.1 (MIT), [Three.js](https://threejs.org) 0.170.0 (MIT), police [VT323](https://fonts.google.com/specimen/VT323) (SIL Open Font License).
- **Jeu du labyrinthe** : un projet séparé, ouvert depuis le portail (`PORTAL_REDIRECT_URL`).

*Sur une idée tapée un jeudi, à 16 h 38, dans une IA obscure. Construit en une nuit par une équipe d'étudiants.*
