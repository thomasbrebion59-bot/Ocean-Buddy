# Reprise du projet Ocean Buddy (état au 12 décembre 2026)

Cette fiche sert à quiconque reprend le travail (personne ou assistant). Elle ne contient que des informations
techniques : rien de privé, aucun identifiant. Le dépôt est public.

## Ce que veut le fondateur, en clair

- **Garder le format actuel de l'app** (accueil, Explorer, Pays, Voyages, Profil, fiches de spot) et **l'améliorer** :
  plus de mouvement, plus de fluidité, espace mieux utilisé, plus de contenu utile.
- Deux refontes visuelles ont été **rejetées** le 12 décembre : la refonte « bleu nuit » de la branche `interface`
  et une planche « agence de voyage ». Ne pas les reprendre, ne pas fusionner `interface` sans son accord.
- Pas de décor de Noël. Pas de style enfantin. Vérifier à l'écran (375, 390, 430 px) avant de montrer.
- Rien n'est mis en ligne sans son accord écrit dans la conversation, donné pour le lot en question.

## Où en est le code

- `main` est la version en ligne : site https://oceanbuddy.app (Cloudflare Pages) et GitHub Pages (lu par les apps
  installées, mises à jour directes dans `app-update/`).
- Branche de travail : `motion-plus` (même contenu que `main` après chaque publication).
- Autres branches, non publiées : `interface` (refonte rejetée, garde le bloc « avis en ligne »), `tribu`,
  `prochaine-version`.

## Ce qui a été fait le 12 décembre

1. **Mouvement, seconde couche** : `motion-plus.css` et `motion-plus.js`, branchés dans `index.html` juste après
   `motion.css` et `motion.js`.
   - lié au défilement : photo d'ouverture de l'accueil en profondeur, cartes des rangées qui se posent en glissant,
     profondeur des cartes de pays, blocs qui se posent en entrant par le bas (Pays, liste d'Explorer, Profil, fiche) ;
   - cascades à l'arrivée d'un écran : filtres d'Explorer et de Pays, feuille de la carte, pictogrammes, relevés et
     onglets de la fiche ;
   - chiffres qui montent jusqu'à leur valeur (carnet du mois, relevés de la fiche, compteurs).
   - Règles tenues : rien en mouvement réduit, aucune boucle, aucune hauteur changée, repli immobile si le navigateur
     ne sait pas lier une animation au défilement.
2. **Décor de Noël éteint** : `OUVERT=false` dans `noel-model.js` ; `?saison=noel` le rallume pour un essai.
3. **Place** : en-tête d'Explorer resserré sur la vue Planète (fin de `ui-listes.css`).
4. **Fluidité** : `content-visibility:auto` sur les blocs hors écran de Pays, de l'accueil et du Profil (fin de
   `motion-plus.css`). Mesures, processeur ralenti quatre fois dans Chrome : retour à l'accueil 345 → 149 ms de
   blocage, accueil → Pays 262 → 166 ms, ouverture d'une fiche 655 → 398 ms.

5. **Voyages** (après la dernière mise en ligne, sur la branche `motion-plus`) : carnet vide resserré (les idées de
   voyage remontent à l'écran, fin de `ui-listes.css`), illustration qui se pose, étapes qui s'allument l'une après
   l'autre.

6. **Mise en ligne du 12 décembre au soir** : `main` contient tout ce qui précède (mise à jour directe
   `202612122109`). Contrôle après coup à 375 et 430 px et en anglais : aucun débordement, aucune erreur.

## Fait le 13 décembre : les catégories de spots (« Envies du moment »)

Sur la branche `motion-plus`, **pas encore en ligne** tant que le fondateur n'a pas vu la capture et dit oui.

- `spot-collections.js` (nouveau) : la seule définition des six catégories (lagons, vagues de légende, plongées,
  l'été au frais, pour débuter, îles du bout du monde), avec titre, libellé court, pictogramme peint, photo de
  couverture et règle. `SpotCollectionsModel` (règles pures, testées) et `OceanCollections` (catégorie en cours :
  `open(id)`, `set(id)`, `clear()`, `spots(id)`, `test(id, spot)`). L'ancien tableau `COLLECTIONS` de `home-feed.js`
  lit maintenant ce module.
- Accueil (`home-feed.js`, `typesSection`) : une rubrique « Envies du moment » entre « Où partir en <mois> » et « Les
  pays à découvrir ». Tuiles photo avec le nombre réel de spots pour le sport choisi ; une catégorie de moins de trois
  spots est cachée ; moins de trois tuiles, pas de rubrique. Ordre dans `home-layout-model.js` (`V17`).
- Explorer : la catégorie est un filtre de plus dans `exploreSpots()` (`app.js`), donc dans la liste et sur la planète.
  Sa tuile (pictogramme, libellé court, croix) est en tête de la rangée des sports et reste en vue quand la rangée
  défile ; un toucher la retire. « Effacer les filtres » et la remise à zéro de la planète la retirent aussi. La vue
  « Pays » est un annuaire sans filtre : toucher une catégorie depuis cette vue bascule sur la liste.
- La fenêtre des filtres d'Explorer propose les mêmes six catégories (« Envies du moment », une seule à la fois), pour
  en changer sans repasser par l'accueil.
- La catégorie n'est pas enregistrée : elle vaut pour la visite en cours.
- Aucun classement : une catégorie trie par nature du lieu (un test l'interdit dans les textes).
- Traductions : les six libellés courts ajoutés en anglais et en espagnol (les titres l'étaient déjà).
- Tests : `tests/spot-collections.test.js` (10 tests) ; `accueil-v2`, `danger-gauge` et `seasons` adaptés.

Attention : le fondateur a demandé le 16 novembre « moins d'informations d'un coup ». Cette rubrique est la seule
ajoutée à l'accueil ; ne pas en empiler d'autres sans son avis.

## Fait le 13 décembre : « Autour d'ici », les spots voisins sur la fiche

Sur la branche `motion-plus`, pas encore en ligne.

- `spot-around.js` (nouveau) : `SpotAroundModel` (règles pures : distance du grand cercle, `around()`, `label()`) et
  `OceanAround.update(spot)`, appelé par `openSpot()` dans `app.js`.
- En bas de l'onglet « Le coin », après les replis et avant « J'ai surfé ici » (`order:60` dans `fiche.css`) : jusqu'à
  huit spots dans un rayon de 300 km, du plus proche au plus loin, avec la distance à vol d'oiseau sur une pastille,
  la photo, le nom et les sports. Un toucher ouvre la fiche voisine ; Retour ramène à la précédente.
- Sport choisi : seulement les voisins où il se pratique, s'il y en a au moins deux.
- Spot isolé (moins de deux voisins) : les autres spots du même pays, sous le titre « Dans le même pays » ; rien s'il
  n'y en a pas deux. Sur le catalogue : environ 80 % des fiches ont des voisins, 5 % n'ont pas de bloc.
- Le pays n'est écrit sur une carte que s'il change (voisin de l'autre côté d'une frontière).
- Aucun classement : l'ordre est la distance. Traduit en anglais et en espagnol.
- Juste dessous, « Dans le même esprit » : huit spots de la même catégorie (`spot-collections.js`) ailleurs dans le
  monde, un pays différent par carte d'abord, dans un ordre qui change chaque jour (`alike()`, mélange stable par
  empreinte : une sélection qui tourne, jamais un classement). Jamais un spot déjà montré parmi les voisins. « Tout
  voir » ouvre Explorer sur la catégorie. Une fiche sans catégorie (44 % du catalogue) n'a pas cette rangée.
- Tests : `tests/spot-around.test.js` (14 tests).

## Corrigé le 14 décembre : la photo d'en-tête des fiches était descendue de moitié (défaut EN LIGNE depuis le 12)

`motion-plus.css` (commit 7391c024, publié le 12 décembre) déclarait `scroll-timeline:--mp-page` sur `#screenWrap` et
effaçait ainsi le nom `--ob-wrap` de `polish.css`. L'animation `ob-hero-drift` (légère dérive de la photo au
défilement) n'avait plus de ligne de temps : avec `both`, elle restait sur sa dernière image, la photo descendait de
252 px et le dessin de secours (soleil, colline) apparaissait au-dessus, sur téléphone comme sur ordinateur.
Correctif : les deux noms sont déclarés ensemble. Garde-fou : `tests/lignes-de-defilement.test.js` (toute ligne de
temps utilisée est déclarée ; `#screenWrap` garde tous ses noms). Contrôle à refaire après tout travail de mouvement :
ouvrir une fiche et regarder le haut de page ; `document.getAnimations()` ne doit montrer aucune animation à ligne de
temps nommée dont `timeline` vaut `null`.

## Fait le 14 décembre : fiche sans doublon, photos d'abord, grand écran

- « Dans les environs » (repli de l'onglet Préparer, `field-guide.js`) montrait les mêmes spots que « Autour d'ici » :
  il est caché dès que `OceanAround` existe (le bloc reste dans la page, pour les replis et leurs tests).
- « Dans le même esprit » : les spots qui ont une vraie photo passent devant (`alike()`, option `photo`).
- Grand écran (960 px et plus) : les six médaillons de la fiche occupent toute la largeur (fin de `fiche.css`).
- Accueil sur ordinateur : la colonne de gauche était bien plus haute que celle de droite (moitié droite vide en bas).
  « Envies du moment » et « Les pays à découvrir » passent en pleine largeur sous les deux colonnes (fin de
  `ui-accueil.css` : la première colonne devient `display:contents`, l'ordre du document ne change pas).
- Onglet « Le coin » sur ordinateur : la carte « Ici, on vit comme ça » prend toute la largeur, photo à gauche.

## Fait le 14 décembre : Explorer sur tablette

- La coque passe en mode téléphone jusqu'à 959 px, la carte gardait son panneau d'ordinateur dès 760 px : sur une
  tablette tenue droite, le panneau glissait sous la barre du haut et la planète restait petite. Même seuil partout
  maintenant (`ocean-map.css`, `mobile()` dans `ocean-map.js`), test `tests/carte-tablette.test.js`.
- Feuille ouverte sur la liste des régions : la rangée de cartes des mêmes régions, en doublon, s'efface.

## Fait le 14 décembre : cinq photos pour quatre pays qui n'en avaient pas

- Chuuk (épave du Fujikawa Maru), Yap, Munseom (Corée du Sud), Velika Plaža (Monténégro), Arta Plage (Djibouti) :
  photos Wikimedia Commons sous licence libre, légende, crédit, vignette, pages du site refaites. 722 photos.
- Méthode : `photo` dans `data/catalog.json` (taille exacte de la vignette Commons à 1280 px), puis
  `scripts/fetch-spot-photos.py <id…>`, `build_photo_variants.py`, `build-ai-catalog.cjs`, `build_photo_catalog.py`,
  `build-photo-scores.py`, `build-photo-sky.py`, `build-seo.cjs`, `i18n-extract.cjs`, traductions (légende, nom de
  l'auteur à l'identique, compteur « N photographies locales »), `i18n-build.cjs`, `version-assets.py`.
  `build_photo_variants.py` réécrit parfois des vignettes sans rapport : les remettre avec `git checkout`.
- Troisième lot, 11 photos (748 en tout) : Ginnie Springs, Looe Key, South Padre, Resurrection Bay, Tadoussac,
  Salsa Brava, Utila, Kimbe Bay, Blue Heron Bridge, Bloody Bay Wall, Bahía Salinas. Écartés faute de photo du lieu
  même : Sail Rock (la catégorie Commons est un rocher de Taïwan), Santa María (photos de Malte), Tunnels, Squamish,
  Fly Point, Yongala, Las Flores (photos de Punta Mango), et ceux sans aucun candidat.
- Fiche pays sur ordinateur (`cultures.css`, bloc à la fin, `tests/pays-ordinateur.test.js`) : à partir de 960 px la page
  passe de 720 à 1120 px et ses trois rangées (sports, culture, spots) deviennent des grilles, sans défilement de côté.
- Second lot, 15 photos (737 en tout) : Excenevex, La Malène (gorges du Tarn), Maubuisson, Belharra, Côte Sauvage,
  Pointe Faula, Torö, Ċirkewwa, Zenobia, Kaş, Sal Rei, Balicasag, Yonaguni, île Verte, Providencia. Outil hors dépôt :
  `~/Documents/OceanBuddy-travail-en-cours/outils-verification-ecran/ajoute.py` (un fichier JSON en entrée, fait tout).
- Pas de photo qui montre vraiment le lieu pour Bureh (Sierra Leone) ni Jukdo (Corée du Sud) : laissés sans photo
  plutôt que de montrer une plage voisine. Il reste 52 spots sans photo dans le catalogue.
- Wikimedia limite les requêtes (erreur 429) : une requête toutes les 3 secondes, jamais en rafale.

## Fait le 14 décembre : 99 spots de plus (873), dont 18 au Maroc

Demande du fondateur : des personnes se plaignent du manque de spots, au Maroc d'abord. Le catalogue passe de 774 à
873 spots, tous dans des pays déjà présents (118 pays, aucun nouveau) : Maroc 13 → 31, Europe hors France 19,
Asie 17, Afrique et Moyen-Orient 15, Amérique du Nord et Caraïbes 15, Amérique du Sud et Océanie 15. 69 des 99 fiches
ont une photo Wikimedia Commons du lieu même (817 photos au total) ; les 30 autres n'en ont pas, faute d'image libre
qui montre bien le lieu.

- Fichiers : `data/new-spots-2026-12-b-<zone>.cjs`, `data/new-spot-photos-2026-12-b-<zone>.json`,
  `data/sources/new-spots-2026-12-b-<zone>.md` (six zones : `maroc`, `europe`, `asie`, `afrique`, `amerique-nord`,
  `sud-oceanie`). Même édition `catalogue-2026-12` que les lots « Noël au soleil » : les fiches portent « Nouveau ».
- Règle de recherche : aucun fait sans page lue le 14 décembre 2026, source nommée dans la phrase, niveau « variable »
  quand aucune source ne le donne, phrase prudente quand la surveillance n'est décrite nulle part. Les pages lues et les
  lieux écartés (avec la raison) sont dans les fichiers de sources. Zones déconseillées par France Diplomatie écartées
  (Jordanie, Israël, Venezuela, côte de l'Équateur, nord du Kenya, Cabo Delgado…).
- Climat et accès : `scripts/fetch-climate.py`, `scripts/fetch-access.py`, puis `build-climate.py --only … --merge` et
  `build-access.py --only … --merge` (notice : `docs/climat-nouveaux-spots.md`). Les scripts de téléchargement de novembre
  n'avaient pas été gardés ; ils sont recréés et vérifiés sur 36 spots existants. La faune (« Observé ici ») est calculée
  par lot depuis le 14 décembre au soir : `fetch-wildlife.py` puis `build-wildlife.py --only manquants:wildlife --merge`
  (notice : `docs/faune-nouveaux-spots.md`). 866 fiches ont leur bloc ; 7 restent sans, faute d'au moins trois espèces
  observées (safi, oualidia, lavanono, rishikesh, marmol, cuestadelviento, binelouidane).
- Pièges rencontrés, à connaître pour le prochain lot :
  - Poulpy fait un mot-clé de chaque identifiant, de chaque partie de nom (autour d'un tiret) et de chaque partie de
    région. Un mot courant devient alors un lieu : « Salé » (sale), « Quemado » (quemado, brûlé en espagnol), « Cuesta
    del Viento » (cuesta), « Baby Beach », « Sharp Island », « Doctor's Cave », « Grand Caïman », « Vase Rock ».
    D'où des noms entre parenthèses plutôt qu'avec un tiret, l'identifiant `playaquemado` et la région « Rabat-Salé ».
    Un nom déjà porté par un autre spot rend aussi ce lieu ambigu (« Dakhla », « Sabang », « Soufrière », « Santiago »).
  - `tests/catalog-advice.test.js` refuse « sans danger », « sans risque », « garanti » et le mot « obligatoire » sans
    entrée dans `data/sources`. `tests/danger-icons.test.js` exige un pictogramme connu pour chaque ligne de danger
    (l'emoji sert de clé : 🏊 surveillance, 🏥 secours éloignés, 🦠 pollution, 🥾 marche, 🌙 visibilité…).
  - Le schéma de sécurité « passe » s'affiche pour une plongée dont un danger contient le mot « courant » : ne pas
    l'écrire dans une phrase qui dit qu'aucune source ne décrit les courants.
  - Le guide des pays (`data/country-guide.json`) doit avoir une section par famille de sports du pays : ajouter une
    plongée dans un pays pilote (Maroc, Inde, Égypte…) demande d'écrire sa section.

## Fait le 14 décembre au soir : l’onglet Voyages lit les saisons (pas encore en ligne)

Idées tirées de l’étude des apps de voyage du 14 décembre (Tripsy : le plan vérifié par les données ; Wanderlog : jauge d’avancement ; Tripsy et Wanderlog : voyage d’exemple). Tout est dans `trips.js`, `trip-model.js`, `trips.css`.

- **Carte « Quand partir »** en tête d’un voyage : douze mois (hauteur = part des étapes dans leurs meilleurs mois ; une seule étape : le niveau de sa fiche), la phrase qui en découle (« Tes 3 étapes sont au mieux d’octobre à avril »), puis, pour le mois touché, le niveau de chaque étape, la mer et la combinaison. Voyage daté : le titre devient « Ton voyage en février » et la première phrase dit si le mois est le bon.
- **Ligne de saison dans chaque étape** : niveau du mois de l’étape (sa date, sinon le départ), « hors pleine saison » comme sur la fiche, meilleure période si le mois est peu favorable ; sans date, la meilleure période du sport.
- **Jauge « Prêt à X % »** sous la bannière (`TripModel.readiness` : le plan pèse 60 %, la liste 40 % ; le budget ne compte pas). La toucher mène à la prochaine chose à faire.
- **« Raccourcir le trajet »** (`TripModel.shortestOrder`) : proposé avec au moins trois étapes placées, aucune date d’étape, et un gain de 10 km et 5 % au moins ; le départ ne bouge pas ; « Revenir à mon ordre » pendant 12 s. Parmi les ordres à 3 % du plus court, on garde celui qui laisse les spots voisins ensemble.
- **« Voir un exemple »** quand l’onglet est vide : un voyage étiqueté « Exemple » (drapeau `example`), qui ne compte ni dans le profil, ni sur l’accueil, ni pour la demande de note ; le modifier en fait un vrai voyage.
- **« Partager ce voyage »** (pied du carnet) : un lien `https://oceanbuddy.app/#voyage=<code>` qui porte le voyage lui-même, sans serveur (`TripModel.shareCode` / `fromShareCode`) : nom, destination, identifiants des spots, et les dates seulement si la case est cochée. Jamais les notes, le budget, l’hébergement ni le transport (test dédié). À l’ouverture, le site montre « Voyage partagé » (étapes, photos, phrase de saison) et « Ajouter à mes voyages » ; pour une première visite, le dialogue attend la fin de l’écran de bienvenue. Lien abîmé ou spots inconnus : message, rien d’ajouté. Vérifié le 14 déc. avec un stockage vide.
- **Donnée** : `assets/data/spot-saisons.js` (65 Ko, 14 Ko compressés), générée par `node scripts/build-season-levels.cjs` avec le modèle des fiches (`yearFor`, `level`, `topMonths`), chargée à l’ouverture d’un voyage seulement. `tests/trip-saison.test.js` vérifie qu’elle est à jour et qu’elle dit la même chose que le modèle pour chaque spot et chaque sport. **À relancer après tout changement de `data/climate.json`, du catalogue ou du modèle.** Son adresse est versionnée par `scripts/version-assets.py` (`SEASONS_V` dans `trips.js`).
- Pièges : tout le bloc saison écrit ses phrases lui-même (`tr`, clés à `{0}`) et porte `data-no-i18n` ; les animations de l’écran restent en `transform` et `opacity` (test `voyages-v2`) ; ajouter une expression `${…}` dans un gabarit de `trips.js` renumérote les clés de traduction voisines (`{10} Itinéraire`…) : reprendre leurs traductions.

## Fait le 14 décembre : pages publiques enrichies, en trois langues, et « Où partir quand » (branche `pages-publiques`)

Pas encore fusionné, pas en ligne. Les pages que Google indexe (`spot/<id>/`, `spots/…`) étaient pauvres ; elles
reprennent maintenant ce que l'app sait déjà, à la manière des pages « quand partir » des agences de voyage.

- **Fiche** : grande photo et titre, « En bref » (meilleure période du sport principal, eau au mois le plus froid et
  le plus chaud, niveau, jauge de danger de l'app), « Quand partir » (une frise de douze mois par sport, aux quatre
  niveaux de l'app, avec la période en toutes lettres et une légende écrite, puis le tableau des moyennes mois par
  mois), « Y aller » (trois aéroports et leur distance), dangers, conseil, source, spots voisins.
- **Anglais et espagnol** : toutes les pages existent sous `en/` et `es/`, avec hreflang réciproques (x-default =
  anglais). Un texte du catalogue sans traduction arrête le générateur, qui le nomme.
- **« Où partir quand »** : `quand-partir/<sport>/<mois>/` (et `en/when-to-go/…`, `es/cuando-ir/…`), 9 sports × 12
  mois. Les spots dont le mois fait partie des meilleurs mois (règle `topMonths`, niveau « Bon » au moins), rangés par
  continent, par pays puis par nom (pas un classement), avec les mêmes quatre mesures sur chaque carte, puis « À garder
  pour plus tard » (les pays sans spot en saison ce mois-là, et quand ils le sont).
- **Honnêteté** : les saisons viennent du modèle de l'app (`spot-data-model.js`), jamais d'un second calcul ; ce sont
  des moyennes sur plusieurs années, écrites comme telles avec leurs sources ; un mois sans relevé reste vide ; un
  sport de vent que nos moyennes ne voient pas n'a pas de frise, une phrase le dit.
- **Chaîne** : seul le jeu français reste commité (adresse de secours). `en/`, `es/` et `quand-partir/` sont générés
  à la construction par `scripts/build-static.cjs` (`build-seo.cjs --all --out .build/static`) et ignorés par git.
  Détails, contrôle et limites de poids : `docs/catalog-maintenance.md`, « Pages publiques ».
- **À savoir** : les pages de pays suivent maintenant le champ `country` du catalogue (traduit partout) au lieu du
  dernier mot de `loc`. Treize anciennes adresses de regroupements bancals disparaissent (`spots/na/hawai-usa/`,
  `spots/fr/pyrenees-atlantiques/`, `spots/af/france/`, `spots/oc/tahiti/`…) et `spots/af/la-reunion/` apparaît. Elles
  sont redirigées (301) vers la page du pays par `cloudflare/_redirects`, que `scripts/build-cloudflare.cjs` copie dans
  le dossier publié. Un test (`tests/seo-langues.test.js`) échoue tant que `spot/` et `spots/` ne sont pas régénérés
  après un lot de données : relancer `node scripts/build-seo.cjs`.

## Fait le 14 décembre : la fiche ne charge plus que les données de son pays (branche `fiche-legere`, pas en ligne)

Constat (point 5 de l'audit de fluidité) : la première fiche ouverte téléchargeait le climat, l'accès, la faune et le
carnet des 873 spots, soit 2,8 Mo de JavaScript (0,8 Mo compressé) pour n'en lire qu'un.

- `node scripts/build-spot-shards.cjs` découpe ces quatre jeux par pays dans `assets/data/lots/` : un fichier neutre
  (climat + accès + faune) et un carnet par langue (`ma.js`, `ma.fr.js`, `ma.en.js`, `ma.es.js`), plus `index.js`
  (6 Ko : pays → lot, et l'empreinte de chaque lot pour son `?v=`). 121 lots, 485 fichiers, 5 Mo ; un pays trop lourd
  est recoupé en deux par la géographie (France, États-Unis, Australie), aucun fichier ne dépasse 120 Ko. Le script
  vient après `build-climate.py`, `build-access.py`, `build-wildlife.py` et `build-spot-guides.cjs`, qu'il ne touche
  pas : il relit leurs fichiers complets, qui restent générés et servis.
- Règle à garder en tête : **seule la fiche lit les lots** (`spot-data.js` `forSpot`, `spot-guide.js` `loadFor`).
  Tout ce qui lit plusieurs spots demande le jeu complet, comme avant : Poulpy, la page d'un pays, le comparateur, les
  voyages (`OceanSpotData.load('climate')`, `OceanSpotGuide.load()`). Les lots remplissent les mêmes globales que les
  fichiers complets (`OCEAN_CLIMATE`, `OCEAN_ACCESS`, `OCEAN_WILDLIFE`, `OCEAN_SPOT_GUIDES*`), marquées
  `partial = true` ; le fichier complet, quand il arrive, les remplace. « La globale existe » ne veut donc plus dire
  « tout est chargé » : tester `partial !== true`, ou passer par les deux chargeurs. Sans lot (spot personnel, lot
  injoignable), la fiche se rabat sur le fichier complet.
- Garde-fou : `tests/spot-shards.test.js` échoue si les lots ne correspondent plus aux fichiers complets (spot par
  spot, dans les trois langues), si un fichier dépasse le plafond, ou si un nouveau fichier lit ces globales sans
  passer par les chargeurs. Après tout changement de données : relancer le script, puis `version-assets.py`.
- Piège rencontré : avant, le carnet était là pour tous les spots ou pour aucun. Maintenant une fiche peut s'ouvrir
  sans le sien (lot en route, ou injoignable hors connexion) juste après une fiche déjà peinte : `update` de
  `spot-guide.js` vide donc toutes ses sections avant d'attendre le lot, sinon « Ici, on vit comme ça » et le coût sur
  place du spot précédent restaient affichés. Toute nouvelle section du carnet doit y être vidée aussi (le test le
  rappelle).
- Mesuré (Hossegor, français, cache coupé, processeur ralenti 4 fois) : 4 requêtes et 2 800 Ko deviennent 3 requêtes et
  190 Ko (806 Ko → 48 Ko une fois compressé) ; 4,4 Mo de mémoire en moins. Le blocage de l'écran ne change pas : il vient
  du dessin de la fiche (`openSpot`, environ 0,3 s à cette vitesse), pas des données, qui ne coûtaient que 20 ms.
- Ce que cela change hors connexion sur le site : avant, une fiche ouverte mettait en cache les données de tous les
  spots ; maintenant, seulement celles des pays déjà ouverts. L'app iPhone embarque tous les lots.

## Fait dans la nuit du 14 au 15 décembre : « Ton année d’océan », le bilan de fin d’année (branche `annee-ocean`, pas en ligne)

Idée tirée de l’étude des grandes apps (bilans de fin d’année de Spotify, Strava, Polarsteps) : du 10 décembre au
15 janvier, une bannière en tête de l’onglet Voyages ouvre six à huit cartes plein écran, qu’on passe d’un toucher ou
d’un glissement, puis une image à partager. Tout est calculé sur l’appareil, à partir du carnet de la personne ; rien
n’est envoyé, rien n’est inventé.

- **Fichiers** : `annee-model.js` (calcul pur, testé), `annee.js` (écran et image), `annee.css`. Ils sont chargés à la
  demande par `trips.js` (`YEAR_V`, tenu à jour par `version-assets.py`), seulement pendant la fenêtre : aucun coût le
  reste de l’année. Comme ils ne sont pas dans `index.html`, ils sont nommés à la main dans `scripts/build-static.cjs`
  (site) **et** `scripts/build-mobile.cjs` (app iPhone et mise à jour à distance) ; `tests/annee.test.js` le vérifie.
- **Cartes** (`OceanYearModel.cards`) : couverture, chiffres du carnet, sport de l’année, spot de l’année, mois le plus
  actif, voyages, « Et maintenant ? » (favoris dans leur meilleure période le mois prochain), image à garder. Une carte
  n’apparaît que si le carnet permet de l’affirmer ; à égalité, l’écran le dit (« Un de tes spots de l’année », « à
  égalité avec… »). Jamais de classement des spots, jamais de comparaison avec d’autres personnes.
- **Trois gabarits** : photo d’un spot du carnet et feuille crème ; mosaïque des spots visités ; pleine couleur avec
  Poulpy dans la tenue du sport. Les photos sont celles du catalogue, choisies par taille (`backdrops`, option `pixels`).
- **Image partagée** (1080 × 1350, dessinée dans un canevas) : photo du spot de l’année avec le crédit de son auteur et
  sa licence, les trois chiffres, le sport et le spot. L’aperçu de la dernière carte est l’image elle-même. Sur iPhone,
  le fichier écrit pour la feuille de partage est supprimé à la fermeture.
- **Mouvement** : la carte suivante glisse par-dessus l’ancienne (`oy-push`, `oy-away`), les chiffres comptent en
  entrant, la photo dérive lentement ; `transform` et `opacity` seulement, tout coupé avec « réduire les animations ».
- **Accessibilité** : les deux boutons de navigation précèdent les cartes, le focus arrive sur « Carte suivante », chaque
  carte est annoncée avec son titre et ses chiffres, les flèches du clavier et Échap fonctionnent, les graphiques ont un
  texte de remplacement.
- Pièges : l’extracteur de traductions prend tout littéral qui ressemble à une phrase (éviter les attributs HTML avec
  une espace dans une chaîne à part) ; les libellés seuls (« sessions ») sont tirés des phrases déjà traduites
  (`unit('{0} sessions')`) ; `annee.css` est sous le test `cream-tokens` (aucune couleur en dur).

## État en ligne au 14 décembre au soir

- Site (Cloudflare Pages, https://oceanbuddy.app/ et https://ocean-buddy.pages.dev/) : déployé depuis `motion-plus`
  b3d525fe (873 spots, lot 4 des contributions fusionné mais fermé). Déploiement précédent : a3e0bd9a (12 décembre).
  Un aperçu reste à https://apercu-14-dec.ocean-buddy.pages.dev/.
- `main`, GitHub Pages et `app-update/` : inchangés (2ca71fd9). Les apps installées ne reçoivent donc pas encore ces
  changements : la mise à jour à distance et l'envoi à Apple attendent l'accord du fondateur.
- Le Worker `ob-api` n'est pas déployé : `/api/v1/apports/etat` et `/api/v1/propositions/etat` répondent 404, et les
  écrans de contribution ne s'affichent pas. C'est voulu.

## Fait le 13 décembre : la recherche d'Explorer propose les catégories

Taper « lagon », « plongée », « île », « débuter », « froid » ou « légende » (aussi en anglais et en espagnol) affiche
sous le champ une suggestion : pictogramme, titre de la catégorie, nombre de spots. Un toucher efface la recherche et
ouvre Explorer sur la catégorie (`OceanCollections.open`). Les mots-clés (`keys`) et la règle (`suggest`) sont dans
`spot-collections.js` : seul le premier mot tapé compte, à partir de trois lettres ; « Lagos », « Coolangatta » ou
« North Shore » ne proposent rien. Affichage : `paintSugg` dans `explore-list.js`, styles `.exl-sugg` à la fin de
`ui-listes.css`. Tests : `tests/spot-collections.test.js` (13 tests).

## Corrigé le 13 décembre : sept pays restaient en français en anglais et en espagnol

« Royaume-Uni », « Pays-Bas », « Cap-Vert », « Saint-Martin », « Saint-Vincent-et-les-Grenadines », « Sainte-Lucie »
et « Wallis-et-Futuna » : un nom d'un seul mot à trait d'union est écarté par le filtre de `scripts/i18n-extract.cjs`.
Ils sont forcés dans `KEEP_KEYS` et traduits ; `tests/pays-traduits.test.js` vérifie que chaque pays du catalogue a
sa traduction. À savoir pour toute nouvelle traduction : l'insérer AVANT le bloc de Poulpy qui termine `en.json` et
`es.json` (un test limite ce bloc à 520 phrases).

## Corrigé le 13 décembre : le moteur de traduction ne fabrique plus de phrases à moitié traduites

Relevé de tous les écrans en anglais et en espagnol (18 fiches, tous les onglets, replis ouverts), puis comparaison de
l'ancien et du nouveau moteur sur 11 303 textes réels : tout ce qui change est une amélioration. Dans `i18n.js` :

- une valeur vide ne laisse plus son espace (`fill`) : « Wind of 6 km/h . », « Wind ( km/h ) », « up to 12  km/h  today » ;
- une phrase à gras n'est plus prise par un gabarit général (`richLookup`) : « des vagues plus puissantes and plus
  espacées » dans l'onglet Conditions ; chaque morceau est traduit seul ;
- un gabarit réduit à un mot (« {0} et {1} », « Eau {0} », « En {0} » : `BARE`) ne s'applique plus à de la prose restée
  en français (`loose`) : plus de « Water glaciale » ni de « rapides and lourdes » ;
- un texte traduit par morceaux garde sa ponctuation (`partial`) : « 5–15 June, Punta Roca, La Libertad, El Salvador »
  au lieu de « 5–15 June Punta Roca, La Libertad, Salvador » (la suite, décalée d'un caractère, ne se traduisait plus) ;
  l'espace française devant « : » part dans les autres langues.

Dans la fiche, deux phrases assemblées ont maintenant chacune leur élément : la note de l'onglet Nature (`app.js`) et
la mention « texte du carnet » des dangers propres au spot (`coachText`, `spot-data.js`).
Tests : `tests/i18n-melanges.test.js` (6 tests). Règle à garder : une phrase est traduite en entier, ou laissée telle
quelle. Reste connu : les citations de sources (« Wikipédia, article « … » ») gardent leur libellé français.

## Ce qui a été essayé sans suite

- Première ouverture d'Explorer : le temps part dans l'envoi de l'image de la Terre à la carte graphique
  (`streamTexture`, `ocean-globe.js`), déjà découpé en bandes pendant les moments d'inactivité. Pas de gain simple
  trouvé ; ne pas y passer du temps sans mesure sur un vrai téléphone.
- Test sur le moteur de Safari : aucun simulateur d'iPhone installé, et Safari refuse d'être piloté tant que
  « Autoriser l'automatisation à distance » n'est pas coché dans ses réglages (menu Développement). À faire par le
  fondateur s'il le souhaite.

## Ce qui reste à faire (par ordre d'intérêt)

1. Vérifier sur un vrai iPhone : les animations liées au défilement n'ont été vues que dans Chrome.
4. Place sur l'accueil : rien de changé ; le fondateur l'a demandé (« optimiser l'espace »).
5. Contenu en plus : rien d'ajouté ; il l'a demandé aussi (« tu rajoutes beaucoup plus de choses »).
6. Le calendrier de l'Avent n'existe plus à l'écran ; son code reste, éteint.

## Comment travailler

- Tests : `npm test` (environ 5 minutes, tout doit passer). Contrôle de démarrage : `npm run check:boot`
  (obligatoire avant toute mise à jour directe des apps).
- Après toute modification JavaScript ou CSS : `python3 scripts/version-assets.py`.
- Publication (seulement sur accord écrit) : voir `AGENTS.md`, section « À la fin d'une modification », et
  `docs/ADRESSE-PUBLIQUE.md`. Jamais de `git push --force`.
- Mesurer avant d'optimiser : tâches longues (`PerformanceObserver`, type `longtask`) et durée des images pendant un
  geste, avec le processeur ralenti quatre fois ; comparer avant et après.
- Les règles de `motion.css` et `motion.js` sont tenues par des tests (durées de 120 à 380 ms, aucune boucle) : le
  mouvement nouveau va dans `motion-plus.css` et `motion-plus.js`.
