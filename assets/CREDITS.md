# Crédits

## Graphismes (domaine public, CC0)

| Fichier | Pack | Auteur | Source |
|---|---|---|---|
| `dungeon/atlas.png` | DungeonTileset II v1.7 (sols, murs, colonnes, fontaines, portes, visiteurs) | 0x72 | https://0x72.itch.io/dungeontileset-ii |
| `hero/character.png` | Zelda-like tilesets and sprites (le joueur, 4 directions) | ArMM1998 | https://opengameart.org/content/zelda-like-tilesets-and-sprites |

Après avoir ajouté ou modifié une image ici, régénérer `assets.js` : `node tools/build-assets.mjs`.

## Photos des tableaux et résumés

- Photos : Wikimedia Commons. L'auteur et la licence de chaque photo sont affichés sur sa fiche dans le jeu
  et dans le film du souvenir (données dans `photos.js`).
- Résumés « L'histoire » : Wikipédia en français (CC BY-SA 4.0), avec un lien vers l'article sur chaque fiche.

Pour régénérer `photos.js` : `node tools/wiki_fetch.mjs . <dossier>` puis
`node tools/build_photos.mjs <chrome.exe> <dossier>/meta.json photos.js`.
