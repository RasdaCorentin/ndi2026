# Musée 2046 — Nuit de l'Info 2026

Le musée des réussites de l'Humanité, de 2006 à 2046, sous forme de jeu.

Jeudi 3 décembre 2026, 16 h 38 : vous tapez n'importe quoi dans le prompt d'une obscure IA et vous voilà en 2046,
dans le musée. Vos souvenirs du futur s'effacent : les tableaux pâlissent. Pour en sauver un, on entre dedans,
on revit le souvenir dans une salle de cinéma en 3D, puis on se réveille par terre, devant le tableau restauré.

## Jouer

Ouvrir `index.html` dans un navigateur récent (double-clic : pas besoin de serveur). Il faut Internet pour
charger Phaser, Three.js et la police.

- `Z` `Q` `S` `D` ou les flèches : marcher ; `Maj` : courir.
- `E` devant un tableau : entrer dedans et revoir le souvenir.
- Clic sur un tableau déjà restauré : sa fiche (photo nette, histoire, crédits, bouton pour revoir le film).
- `Espace` : accélérer ou passer le film ; `M` : couper le son et la voix off.
- Bouton « Version texte » : tout le contenu du musée, sans jeu.
- Après la cinématique du portail, le jeu redirige vers l'adresse configurée par `PORTAL_REDIRECT_URL` dans `endings.js`.

## Le musée

99 réussites dans 9 salles, en anneau autour du grand hall : santé, espace, énergie, technologie,
informatique, aventures humaines, collection insolite, scandales et gaffes, puis la rotonde d'honneur
consacrée à la Nuit de l'Info, avec le portail du retour en 2026.

## Fichiers

| Fichier | Rôle |
|---|---|
| `data1.js`, `data2.js`, `data3.js` | Contenu des salles |
| `photos.js` | Photos (Wikimedia Commons) et résumés (Wikipédia), générés par `tools/` |
| `assets.js` | Images du jeu en data URI, générées par `tools/build-assets.mjs` |
| `common.js` | État du jeu, usure des tableaux, sauvegarde, son |
| `map.js` | Plan du musée, rendu du décor, tableaux en pixels |
| `game.js` | Moteur Phaser : déplacements, collisions, lumières |
| `cinema3d.js` | Salle de cinéma 3D (Three.js) et film documentaire du souvenir |
| `ui.js` | Interface, fiches, séquence du souvenir, accueil |

## Crédits

Graphismes CC0 : DungeonTileset II de 0x72, Zelda-like tilesets d'ArMM1998 (voir `assets/CREDITS.md`).
Photos : Wikimedia Commons, auteur et licence affichés sur chaque fiche. Résumés : Wikipédia (CC BY-SA).
