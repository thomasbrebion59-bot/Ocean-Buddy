# Pictos peints : tous les emplacements de l'interface (8 décembre 2026)

Commande de la session interface à la session moteur. Le jeu de pictos est produit par la session moteur, avec un DA Fable et ChatGPT : même lumière, même cadrage, même médaillon rond (fond crème, liseré fin), plusieurs essais par picto et choix du meilleur.

Règles communes :
- Fichier `.webp` carré, fond transparent hors du médaillon.
- Source à 3× la plus grande taille d'affichage, au minimum 256 px.
- Le sujet doit rester lisible à la PLUS PETITE taille indiquée : une seule idée par picto, silhouette nette, pas de détail fin.
- Aucun texte, aucune marque, aucune personne réelle reconnaissable.
- Les tailles sont en px CSS (iPhone 390 et 430 px).

## 1. Barre de navigation : `assets/pictos/onglets-app/` (affichés à 28 px, 34 px quand l'onglet est actif)
| Fichier | Sujet |
|---|---|
| tab-accueil.webp | cabane de plage, planche contre le mur |
| tab-explorer.webp | globe océan, deux îles, petit voilier |
| tab-tribu.webp | trois voyageurs de dos assis face à la mer |
| tab-voyages.webp | sac à dos ouvert, carte dépliée |
| tab-profil.webp | casquette de Poulpy posée sur une serviette (sans Poulpy) |

## 2. Envies de l'accueil : `assets/pictos/envies/` (64 px, 56 px en ligne compacte)
vagues, eau-turquoise, en-famille, loin-de-tout, sous-l-eau, du-vent, au-calme (eau plate, paddle), culture (village côtier, fête).

## 3. Sports : `assets/pictos/sports/` (pastilles 32 px, choix du profil 56 px)
surf, bodyboard, baignade, paddle, kayak, snorkeling, plongee, kitesurf, windsurf, all (tous les sports).
Ils remplacent les fichiers actuels de même nom. Les versions `-mono` restent telles quelles (masques CSS).

## 4. Niveaux : `assets/pictos/niveaux/` (32 px, 48 px dans le profil)
debutant, intermediaire, expert.

## 5. Rubriques de la fiche : `assets/pictos/fiche/` (72 px dans la grille, 40 px dans la barre des rubriques)
conditions, le-coin, nature, securite, saisons, preparer.

## 6. Chiffres clés de la fiche : `assets/pictos/chiffres/` (36 px)
houle, vent, eau, maree, danger, foule.

## 7. Faits de la story « Vis-le avant » et des fiches : `assets/pictos/faits/` (28 px, posés sur photo sombre)
aeroport, conduite, temperature-eau, combinaison, saison, jauge-danger, recif, sortie-grotte, acces, bonjour, merci, a-gouter, la-fete, la-coutume, niveau, especes.

## 8. Actions de fin de story : `assets/pictos/actions/` (32 px)
ajouter-voyage, partager-tribu, pepites, explorer-360, securite, raconter.

## 9. Tribu : `assets/pictos/tribu/` (44 px dans les onglets internes, 24 px dans les cartes)
fil, questions, apprendre, pepites, raconter, merci, repondre, signaler.

## 10. Catégories de pépites : `assets/pictos/pepites/` (40 px)
manger, se-changer, coucher-soleil, avec-enfants, abri-vent, reparer, secret.
Ces 7 clés suivent `CATEGORIES` de pepites-model.js.

## 11. Alertes des retours « Ils y étaient » : `assets/pictos/alertes/` (24 px dans la carte)
courant-fort, baine, rochers, oursins, meduses, foule-tendue, bateaux, eau-sale, vent-rafaleux, acces-difficile, parking-payant.
Pour les 8 alertes de sécurité, le médaillon a un liseré rouge `#E5383B`. Les 3 autres (foule-tendue, acces-difficile, parking-payant) ont un liseré neutre.

## 12. Voyages : `assets/pictos/voyages/` (40 px)
nouveau-voyage, compte-a-rebours, sac, itineraire, carnet, partager.

## 13. Profil : `assets/pictos/profil/` (36 px)
mes-spots, favoris, carnet-tampons, reglages, langue, unites, parle-nous, donnees.

## 14. États : grandes illustrations `assets/etats/` (4:3, 280 × 210 affichés, source 1080 × 810)
vide-voyages, vide-tribu, hors-ligne, erreur, rien-trouve.
Elles ne montrent pas Poulpy : il est ajouté par-dessus, grâce aux clips animés de `assets/poulpy/anim/`.

## Déjà fournis (ne pas refaire)
Illustrations des leçons `assets/apprendre/*`, culture `assets/fiche/faits/*`, scènes `assets/scenes/*`, et les 23 illustrations de la maquette « plein de vie » en cours de génération.
