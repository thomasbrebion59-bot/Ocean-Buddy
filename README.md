# Ocean Buddy — Surf trips

Application de découverte des destinations nautiques et de préparation des voyages, maintenue sur la branche `codex/ocean-redesign`.

## Ouvrir l’application

Depuis ce dossier :

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Ouvrir http://127.0.0.1:8765/. Aucun build ni installation npm n’est nécessaire.

## Cette version

La palette associe cobalt, sable, corail et citron vert. Les cartes de destinations ont une photographie lumineuse et un cartouche blanc ; le lieu représenté est indiqué. La navigation reste latérale sur ordinateur et inférieure sur téléphone.

L’aquarium est remplacé par **Surf trips** : plusieurs voyages, dates facultatives, étapes à choisir parmi les 718 spots ou les favoris, ordre modifiable, carte, notes par étape, checklist personnalisable, hébergements, transports et budget. Chaque fiche de spot propose « Ajouter à un voyage ». Trois idées de départ sont proposées sans créer de voyage automatiquement : côte basque, Portugal et Bali.

Les voyages sont enregistrés dans le stockage du navigateur. Ils peuvent être archivés puis restaurés et exportés en JSON. Le bouton **Supprimer** est disponible sur les cartes de voyages, dans les fiches et dans les archives. Après confirmation, le voyage rejoint une **corbeille locale** : il disparaît des voyages disponibles et reste récupérable avec ses étapes, notes et préparatifs. La restauration remet un voyage archivé dans les archives. Aucune suppression définitive automatique n’est appliquée. Il n’y a pas de synchronisation entre appareils ni de moteur de réservation. La ligne de la carte relie les étapes ; elle ne calcule pas un trajet routier. Les données de profil, favoris, progression et sessions sont conservées.

Les sept couvertures de destinations et 278 photographies principales sont locales ; deux spots n’ont pas encore de photo locale. Vingt-quatre spots proposent déjà 29 vues supplémentaires. La galerie peut, après une action de l’utilisateur, chercher d’autres images sur Wikimedia Commons et n’afficher que les fichiers portant une licence réutilisable avec leurs crédits. Ces résultats restent des suggestions : le lieu représenté doit être vérifié. Les fiches s’ouvrent sur un grand panorama, avec une galerie plein écran qui conserve l’image entière. Les auteurs, sources et licences locales sont accessibles dans `photos.html`. Les paysages sont des photographies réelles sans transformation générative ; Poulpy conserve son identité illustrée.

Les fiches proposent des repères colorés, une checklist adaptée à l’activité, un carnet personnel, un comparateur de trois lieux et une carte 2D de secteur qui s’ouvre à la demande. Un lien facultatif cherche aussi des vidéos du lieu sur YouTube. Les notes sont privées au navigateur ; elles ne sont pas envoyées à l’assistant. Les conditions proviennent du modèle Open-Meteo quand il est disponible ; les lacs ne reçoivent pas de données de houle ou de marée océanique. Les coordonnées situent un secteur, pas une mise à l’eau validée ; la carte n’affiche donc pas de point de courant ou de mise à l’eau inventé.

Douze petits Poulpy illustrent maintenant les neuf activités et les trois niveaux dans les filtres, les fiches, la carte, les voyages et le choix initial. Les illustrations et leurs prompts sont documentés dans [assets/poulpy/icons/README.md](assets/poulpy/icons/README.md).

Dans chaque fiche, **Prends tes repères** associe une photographie ouvrable en grand, trois repères adaptés à l’activité et des explications sur le vent, les vagues, la marée, l’eau et le niveau. Les schémas interactifs sont pédagogiques : ils ne représentent ni la géographie du spot, ni une mesure locale. Les prévisions disponibles sont identifiées séparément. Le contenu est adapté aux plans d’eau intérieurs ; les sources RNLI, NOAA et Open-Meteo sont liées auprès des explications. Les onglets et le curseur de marée fonctionnent au clavier.

Poulpy répond uniquement avec le guide intégré, sur l’appareil, sans aucun service en ligne ni IA. Aucun serveur n’est contacté : voir [backend/README.md](backend/README.md).

## Voyage dans le spot

`spot-voyage.js` et `spot-voyage.css` ouvrent une immersion plein écran façon « stories » depuis chaque fiche (« Mode immersion », bandeau « Vis … ») et depuis le rail « Pars en immersion » de l’accueil :

- **Scènes animées** : photographies en mouvement lent, embruns lumineux, son de l’océan synthétisé, avancée automatique avec barres de progression, pause au toucher, flèches et clavier.
- **Panoramas** (`spot-panoramas.js`) : 27 vues larges réelles en travelling et 2 sphères 360° (Pannellum, chargé à la demande), toutes prises à moins de 4 km du spot, vérifiées à la main, avec auteur et licence.
- **Balade libre** : Google Street View autour des coordonnées du spot, chargé seulement après un appui sur « Lancer la balade ».
- **Scènes IA** (`spot-scenes.js`) : emplacement prêt pour les images créées avec ChatGPT, toujours marquées « Scène illustrée par IA ». Procédure : [docs/prompts-images-chatgpt.md](docs/prompts-images-chatgpt.md) puis `python3 scripts/add_ai_images.py`.
- Guide Poulpy : description, conseil, points de vigilance et conditions en direct sur chaque scène, avec « Ajouter à un voyage ».

## Catalogue de septembre 2026

152 spots ajoutés (432 au total) sur les sept régions, dont La Réunion, la Guadeloupe, la Martinique, la Polynésie et la Nouvelle-Calédonie. 109 ont une photographie Wikimedia Commons vérifiée ; les 43 autres, avec Tamarindo et Byron Bay, attendent une illustration (liste dans le document de prompts). Chaque spot porte désormais un champ `country` : Hawaï est rattaché à l’Amérique du Nord, et les pays qui tombaient dans « Autres destinations » ont leur propre entrée. Les fiches ajoutées sont marquées « à vérifier localement » (`editorialStatus: unverified`). Migration : `scripts/add-spots.cjs`. Cinq photos en noir et blanc (Trestles, Nazaré, Pipeline, Ocean Beach) ont été remplacées par des vues en couleur ; Coxos attend encore la sienne.

## Catalogue de fin septembre 2026 (lot 2)

286 spots ajoutés (718 au total), surtout dans les régions peu couvertes : Caraïbes et Amérique centrale, Mer Rouge et Moyen-Orient, Asie, Océanie et Pacifique, Amérique du Sud, pays nordiques, îles méditerranéennes, lacs et rivières pour le paddle, le kayak et la baignade, et quelques spots français manquants (calanques, Corse, lacs, gorges, outre-mer). Chaque position a été contrôlée avec Wikipédia, Wikidata, OpenStreetMap ou les coordonnées GPS de photos Commons ; la source figure en commentaire dans `data/new-spots-2026-09b.cjs`. 199 fiches ont une photographie Wikimedia Commons libre (CC BY, CC BY-SA, CC0 ou domaine public) vérifiée sur planche contact ; les 87 autres affichent l’illustration de secours. Les textes restent « à vérifier localement » (`editorialStatus: unverified`) et ces spots portent le badge « Nouveau ». Fusion : `node scripts/add-spots.cjs data/new-spots-2026-09b.cjs data/new-spot-photos-2026-09b.json catalogue-2026-09b`. Au passage, Todos Santos et Cabo Pulmo sont rattachés au Mexique, et le numéro d’urgence ne confond plus le Mexique ni les noms contenant « usa » (Lampedusa, Musandam) avec les États-Unis.

## Cockpit d’accueil

En haut de l’accueil, `ocean-hub.js` et `ocean-hub.css` rassemblent ce qui fait revenir :

- **Salut et niveau** : salutation selon l’heure, date dans la langue choisie et anneau de progression vers le niveau suivant.
- **Ta semaine** : les jours d’ouverture de la semaine et la série en cours, avec l’invitation à revenir le lendemain.
- **Prochain départ** : le voyage en cours, sinon le prochain départ daté, sinon un voyage sans dates. La carte affiche le compte à rebours, les étapes, l’avancement de la checklist et l’action suivante. Sans voyage, elle propose d’en créer un.
- **Reprendre** et **Tes favoris** : les derniers spots ouverts (clé `oceanbuddy_recent_v1`, douze au plus) et les favoris.

Une personne qui n’a encore rien fait voit seulement le salut et sa semaine. Les cartes de voyages affichent aussi « J-12 », « Jour 2 · en route » et une barre de préparation. Terminer la checklist déclenche une petite célébration, supprimée avec « Réduire les animations ». Sur les fiches de spot, une barre flottante garde le favori et « Ajouter à un voyage » à portée de pouce une fois le grand visuel dépassé.

`TripModel.countdown`, `nextTrip` et `progress` portent cette logique et sont couverts par `tests/trip-model.test.js`.

## Progression, immersion et hors connexion

- **Progression réelle** (`progression.js`) : dix niveaux (de Moussaillon à Légende du large), série de jours consécutifs, défis renouvelés chaque lundi et badges calculés à partir de l’activité réelle. Les défis mesurables (« Explorateur », « Régularité ») affichent leur avancement et ne se valident qu’une fois l’objectif atteint. Aucun chiffre de démonstration n’est affiché.
- **Immersion** (`polish.js`, `polish.css`) : cartes qui apparaissent au défilement, images en fondu, panorama en parallaxe sur les fiches, en-tête réactif, retours tactiles. Tout est désactivé avec « Réduire les animations ».
- **Ambiance sonore** (`ocean-sound.js`) : houle et déferlement synthétisés dans le navigateur, sans fichier audio. Désactivée par défaut, activable depuis la barre du haut ou les réglages.
- **Partage** : chaque fiche propose « Partager ce spot » ; le lien `#spot=<id>` ouvre directement la fiche.
- **Application installable** (`manifest.webmanifest`, `sw.js`) : installation sur l’écran d’accueil et consultation hors connexion des pages déjà visitées. Les prévisions et services en ligne ne sont jamais mis en cache. Le service worker n’est pas utilisé dans l’application native.
- Les personnes qui reviennent arrivent directement dans l’application ; l’activité se change depuis l’accueil ou l’étape 1 d’Explorer.

## Langues

L’application est écrite en français et traduite en 44 autres langues (toutes les langues proposées par l’App Store). La langue suit celle de l’appareil ; elle se change dans **Profil → Réglages → Langue**. Une langue sans dictionnaire affiche l’anglais. L’arabe, l’hébreu et l’ourdou s’affichent de droite à gauche.

- `i18n.js` (chargé en premier) choisit la langue, charge `locales/<langue>.js` et traduit à l’affichage le texte des pages, les éléments ajoutés ensuite, les attributs (`placeholder`, `title`, `aria-label`, `alt`) et les boîtes de dialogue. Les dates et nombres suivent la langue choisie.
- Un élément marqué `translate="no"` ou `data-no-i18n` n’est pas traduit (contenu saisi par l’utilisateur, noms de langues).

Après avoir ajouté ou modifié du texte :

```sh
node scripts/i18n-extract.cjs              # met à jour locales/source/fr.json
python3 scripts/i18n-translate.py --all    # traduit seulement les nouveaux textes (ChatGPT via Codex CLI)
node scripts/i18n-build.cjs                # compile locales/<langue>.js et leur version dans i18n.js
python3 scripts/version-assets.py
```

Les textes traduits sont conservés dans `locales/translations/<langue>.json` ; ils peuvent être corrigés à la main avant `i18n-build`. La fiche App Store traduite se trouve dans `mobile/store/localizations/` (`python3 scripts/store-translate.py --all`). Côté iOS, chaque langue a un dossier `ios/App/App/<langue>.lproj/InfoPlist.strings` (demande de localisation), ce qui déclare aussi les langues auprès de l’App Store.

## Fichiers principaux

- `index.html` : structure des écrans.
- `i18n.js`, `locales/` : langues et dictionnaires de traduction.
- `base.css`, `design.css`, `adventure.css` : structure et couches historiques de styles.
- `coastal.css`, `trips.css` : palette actuelle et carnet de voyage.
- `app.js` : catalogue, conditions, défis, profil et progression.
- `design.js` : navigation, recherche globale et accès au clavier.
- `trip-model.js`, `trips.js` : données et interface des voyages.
- `ocean-hub.js`, `ocean-hub.css` : cockpit d’accueil, barre d’action des fiches et palette unifiée (dernière couche de styles).
- `field-guide.js`, `field-guide.css` : fiches immersives, préparation et repères pratiques.
- `poulpy-icons.js`, `spot-immersion-model.js`, `spot-immersion.js`, `spot-immersion.css` : petits Poulpy et explications interactives des caractéristiques.
- `spot-gallery.js`, `spot-notebook-model.js`, `spot-notebook.js` : galerie, comparaison et notes personnelles.
- `poulpy-assistant.js` (interface), `poulpy-brain.js` (compréhension et réponses), `poulpy-knowledge.js` (repères généraux et aide), `poulpy-chat.css` : discussion avec Poulpy, le guide d’Ocean Buddy. Réponses calculées sur l’appareil à partir des données de l’app. Voir `docs/poulpy/CONCEPTION.md` et `docs/poulpy/ESSAIS.md`.
- `photo-catalog.js`, `photos.html`, `assets/spots/` : photographies locales et provenance.
- `scripts/build_photo_catalog.py` : reconstruit le catalogue et les crédits depuis le manifeste.
- `tests/trip-model.test.js` : validation des dates, persistance, ordre des étapes et cas d’erreur.

```sh
node --test tests/*.test.js tests/*.test.mjs
```

## Publication

Application statique compatible avec GitHub Pages et le chemin `/Ocean-Buddy/`. Publier l’ensemble des fichiers HTML, CSS et JavaScript à la racine, ainsi que le dossier `assets`. Pour Cloudflare Pages, `scripts/build-cloudflare.cjs` (via `scripts/build-static.cjs`) prépare un dossier public explicite dans `.build/static` puis `.cloudflare/publish` ; il n’y a aucun code serveur. Aucun secret ne doit être placé dans le dépôt.

Adresse publique : [Ocean Buddy](https://thomasbrebion59-bot.github.io/Ocean-Buddy/). GitHub Pages publie automatiquement la branche principale.

Les conditions Open-Meteo, les cartes OpenStreetMap, Google Fonts et Leaflet nécessitent une connexion. La prévisualisation localhost et GitHub Pages ont chacune leur stockage. Le carnet de voyages utilise une clé indépendante (`oceanbuddy_trips_v1`) pour préserver les anciennes données de progression.
