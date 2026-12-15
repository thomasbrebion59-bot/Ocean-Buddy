# « Ils y étaient » : contrat du serveur (ob-api)

Contrat que l'app et le site suivent pour les retours des membres sur les spots, les photos, le profil public (passeport) et la modération. Code : `src/retours.js` (routes), `src/retours-filtre.js` (conseils et pseudos), `src/retours-synthese.js` (synthèse et prudence), `src/retours-images.js` (photos), `migrations/0003_retours.sql`. Tests : `tests/ob-api-retours.test.mjs`, `tests/retours-filtre.test.mjs`. Conception : `Ocean-Buddy-orga-docs/prochaine-version/CONCEPTION-AVIS-SPOTS.md`. Mise en service : `docs/retours/MISE-EN-SERVICE.md`.

Toutes les routes sont sous `https://oceanbuddy.app/api/v1`. Réponses JSON, erreurs sous la forme `{"error":"code"}` (plus `raison` pour quelques refus, voir plus bas).

## 0. Les règles que l'app doit tenir aussi

1. **Fermé par défaut.** L'app appelle `GET /retours/etat` (ou lit `ouvert` dans `GET /retours`). Tant que `ouvert` vaut `false`, **aucune partie publique ne s'affiche** : pas de chapitre « Ils y étaient » public, pas de bouton « Partager », pas de profil public. Le carnet privé (« Raconte ta session ») marche seul, comme avant.
2. **Prudence seulement.** Un retour ne change jamais le niveau du spot, la jauge de danger, le verdict, « Ton créneau » ni le classement. La synthèse ne contient que des comptes de ressentis. Le chapitre se place après « Sécurité ».
3. **Jamais d'écran vide.** Spot sans retour : `synthese.retours` vaut `0` et `recents` est vide ; l'app affiche « Sois le premier à raconter » (fr), « Be the first to tell » (en), « Sé el primero en contarlo » (es). La carte « Sur place ces dernières 24 h » n'existe que si `synthese.jour` n'est pas `null`.
4. **Pas de moyenne sous 5 retours** : `synthese.note` vaut `null` ; l'app n'affiche pas de chiffre.
5. **Aucun faux retour.** L'app n'affiche que ce que le serveur renvoie. Les exemples n'existent que dans `tests/`.
6. **15 ans et plus pour publier** (case à cocher au premier partage) ; la lecture est libre, sans compte.
7. **Aucune mention d'IA** dans les textes de l'app.
8. Le texte des membres s'affiche **toujours comme du texte** (jamais en HTML).

## 1. Interrupteurs et réglages (wrangler.toml, secrets)

| Nom | Valeur livrée | Effet |
|---|---|---|
| `RETOURS_OUVERTS` | `"0"` | `"1"` exactement = ouvert. Toute autre valeur = fermé : écritures `503 retours_fermes`, lecture `200` vide avec `ouvert:false`. |
| `RETOURS_BUDGET_JOUR` | `"300"` | Retours publiés par jour pour tout le service, puis `503 retours_pleins`. |
| `RETOURS_PHOTOS_BUDGET_JOUR` | `"100"` | Photos demandées par jour pour tout le service, puis `503 photos_pleines`. |
| `RETOURS_REGLES_VERSION` | `"2026-12"` | Version des règles de la communauté. La changer redemande l'accord de tous (`403 regles_requises`). |
| `OUVERTURE_PUBLIQUE` | `""` | Jour d'ouverture (`AAAA-MM-JJ`). Vide = pas encore ouverte : tout nouveau profil reçoit le badge « Membre fondateur ». Rempli : seuls les comptes créés **avant** ce jour le reçoivent (à vie). |
| `OWNER_SUB` (secret) | absent | Identifiant de compte du fondateur, seul modérateur. Absent : les routes de modération répondent `404`. |
| Liaison R2 `RETOURS_PHOTOS` | en commentaire | Absente : photos fermées (`503 photos_fermees`, `etat.photos:false`), les retours marchent sans photo. |

Si la migration `0003_retours.sql` n'est pas appliquée, tout se comporte comme fermé (et la suppression du compte marche toujours).

## 2. Les routes

| Méthode et chemin | Qui | Rôle |
|---|---|---|
| `GET /retours/etat` | tous | `{ouvert, photos, regles, ageMin, photosParRetour, photoMaxOctets, typesPhoto}` |
| `GET /retours?spot=ID&niveau=N&apres=C&n=K` | tous | synthèse, retours des 24 h, retours récents (pages) |
| `POST /retours` | compte + profil | publier un retour |
| `POST /retours/retirer` | auteur | effacer son retour (pour de vrai, photos comprises) |
| `GET /retours/miens` | compte | mes retours, leur état, le motif d'un refus ou d'un masquage |
| `POST /retours/merci` | compte | « Merci, ça m'a aidé » (ou le retirer) |
| `POST /retours/signaler` | tous (compte facultatif) | signaler un retour |
| `POST /retours/photos/demande` | auteur | réserver la place d'une photo (1 à 3 par retour) |
| `PUT /retours/photos?id=P` | auteur | envoyer les octets de la photo |
| `GET /retours/photo?id=P` | tous | une photo **validée** (sinon 404) |
| `GET /blocages` | compte | auteurs masqués |
| `POST /blocages` | compte | masquer ou rétablir un auteur |
| `GET /profil?pseudo=X` | tous | passeport public |
| `GET /profil/moi` | compte | mon profil public (et, pour le fondateur, le compteur « À modérer ») |
| `PUT /profil/moi` | compte | créer ou modifier mon profil public |
| `GET /moderation` | fondateur | file de modération |
| `POST /moderation` | fondateur | une décision |
| `GET /moderation/page` | fondateur | page HTML de modération (site seulement) |
| `GET /moderation/photo?id=P` | fondateur | voir une photo en attente |

Origine et CSRF : comme le compte. Site : cookie HttpOnly, en-tête `X-OB-CSRF: 1` sur les écritures. App iPhone : requêtes natives sans `Origin`, `Authorization: Bearer`. **À faire côté app** : ajouter ces chemins à la liste fermée `ACCOUNT_PATH` de `mobile/client.js`, et permettre `PUT` (corps JSON pour `/profil/moi`, corps binaire pour `/retours/photos`).

## 3. Lecture : `GET /retours?spot=hossegor&niveau=intermediaire`

Paramètres : `spot` (obligatoire, identifiant du catalogue), `niveau` (`debutant`, `intermediaire`, `expert`, ou absent / `tous`), `apres` (curseur donné par `suite`), `n` (1 à 20, 10 par défaut). Réponse cachable (`cache-control: public, max-age=60`) quand la requête n'a pas de compte ; avec un compte, `private, no-store` (la réponse retire les auteurs que cette personne a masqués).

```json
{
  "spot": "hossegor",
  "ouvert": true,
  "synthese": {
    "retours": 23, "auteurs": 19, "fenetre": "12m", "note": 4.3, "noteMin": 5,
    "ressenti": { "debutant": { "cordes": 2, "limite": 3, "trop": 4 }, "intermediaire": { "cordes": 6, "limite": 2, "trop": 0 }, "expert": { "cordes": 5, "limite": 1, "trop": 0 } },
    "foule": { "personne": 1, "quelques": 6, "monde": 11, "bonde": 5 },
    "taille": { "plat": 0, "genou": 2, "taille": 7, "epaule": 9, "tete": 4, "plus": 1 },
    "vent": { "aucun": 0, "leger": 0, "moyen": 0, "fort": 0 },
    "eau": { "chaude": 0, "bonne": 0, "fraiche": 0, "froide": 0 },
    "visibilite": { "moins5": 0, "5a10": 0, "10a20": 0, "plus20": 0 },
    "surface": { "lisse": 0, "clapot": 0, "agitee": 0 },
    "courant": { "aucun": 0, "leger": 0, "fort": 0 },
    "combi": { "mois": 11, "valeur": "4/3", "n": 6, "base": "mois" },
    "alertes": [{ "id": "courant_fort", "n": 4, "dernier": "2026-11" }],
    "points": [{ "id": "vagues_propres", "n": 12 }],
    "securite": { "alerte": "courant_fort", "n": 3, "jours": 30, "verifie": false },
    "jour": { "n": 3, "taille": "epaule", "foule": "monde", "alerte": "courant_fort" }
  },
  "recents24h": [],
  "recents": [
    {
      "id": "r_8f2c41d09a7b4e6f",
      "spot": "hossegor",
      "auteur": { "h": "a1b2c3d4e5f6a7b8c9d0", "pseudo": null, "niveau": "intermediaire", "fondateur": false },
      "date": "2026-11", "moment": "matin", "activite": "surf",
      "choix": { "taille": "epaule", "vent": "leger", "eau": "fraiche", "combi": "4/3", "foule": "monde", "courant": "leger" },
      "note": 4, "ressenti": "cordes",
      "points": ["vagues_propres"], "alertes": ["courant_fort"],
      "conseil": null,
      "photos": [{ "id": "p_0a1b2c3d4e5f60718293a4b5", "url": "/api/v1/retours/photo?id=p_0a1b2c3d4e5f60718293a4b5" }],
      "monMerci": false
    }
  ],
  "suite": "r_8f2c41d09a7b4e6f",
  "genere": 1764150000000
}
```

Lecture des champs :
- `synthese` porte sur 12 mois ; les retours restent visibles 24 mois, puis sont effacés.
- `note` : `null` sous 5 retours.
- `combi.base` : `"mois"` (combinaison la plus portée ce mois-ci, toutes années, dès 5 retours de ce mois) ou `"annee"` (afficher « sur l'année »).
- À égalité, la valeur la plus prudente gagne (plus de vagues, plus de monde, combinaison plus épaisse, eau plus froide).
- `alertes` (« À savoir ») d'abord, en couleur d'alerte, puis `points` (« Points forts »). Sur un spot au-dessus des repères de la personne (`SpotFitModel.fit` rend `stretch` ou `above`), l'app ouvre le chapitre sur le bandeau de prudence, puis « À savoir » et le ressenti des débutants ; la moyenne et les points forts viennent après.
- `securite` : `null`, ou **une** ligne à poser dans le chapitre Sécurité : « Signalé par des membres ce mois-ci : courant fort. Non vérifié. » Elle ajoute de la prudence, elle ne retire jamais rien.
- `jour` : `null` sans retour depuis 24 h (pas de carte), sinon la carte « Sur place ces dernières 24 h » (sous le bandeau de danger, jamais au-dessus).
- `auteur.h` : empreinte publique (20 caractères), qui ne permet pas de retrouver le compte. Retour **signé** : la même sur tous les retours signés de cette personne (elle va déjà avec le pseudo). Retour **non signé** : propre à ce retour ; rien ne le relie au pseudo ni aux autres retours de la même personne. L'app s'en sert seulement pour cacher tout de suite, sur l'appareil, un retour qu'on vient de masquer.
- `auteur.pseudo` : `null` si le retour n'est pas signé. `auteur.fondateur` : badge « Membre fondateur », seulement sur un retour signé.
- `conseil` : `null` tant que le fondateur ne l'a pas validé.
- `photos` : seulement les photos **validées**. L'URL est relative au site.
- `monMerci` : la personne qui lit a dit « Merci » (toujours `false` sans compte). **Jamais le nombre de « Merci »**
  (`GENS-CONTRAT.md` § 2.5), ni ici, ni dans `synthese.gardien` (`{pseudo}` seulement).
- `suite` : curseur de la page suivante (l'identifiant du dernier retour lu), ou `null`. `recents24h` n'est rempli que sur la première page.
- **Dates et ordre** (`GENS-CONTRAT.md`, G4) : `date` et `alertes[].dernier` sont au **mois** (`AAAA-MM`) pour **tous** les
  retours, signés ou non ; `recents` est rangé par mois de séance décroissant, puis par identifiant (tiré au hasard par
  l'app), jamais par jour. Ainsi ni un champ, ni le rang d'un retour signé entre des retours dont on connaît le jour ne
  disent le jour de sa séance. Un retour rendu signé n'entre ni dans `recents24h`, ni dans `synthese.jour`.
- Spot fermé aux retours (école, club, réserve) : `ouvert:true, ferme:true`, listes vides ; afficher « Les retours sont fermés sur ce spot. »
- Fermé : `{ "spot": "...", "ouvert": false, "synthese": null, "recents24h": [], "recents": [], "suite": null }`.
- Erreurs : `400 champ_invalide`, `404 spot_inconnu`, `429 rate_limited`.

## 4. Publier : `POST /retours`

Avant le premier partage : `PUT /profil/moi` avec `regles` et `age15:true` (voir § 7). Corps (2 Ko au plus) :

```json
{
  "id": "r_8f2c41d09a7b4e6f",
  "spot": "hossegor",
  "date": "2026-11-24",
  "moment": "matin",
  "activite": "surf",
  "niveau": "intermediaire",
  "choix": { "taille": "epaule", "vent": "leger", "eau": "fraiche", "combi": "4/3", "foule": "monde", "courant": "leger" },
  "note": 4,
  "ressenti": "cordes",
  "points": ["vagues_propres"],
  "alertes": ["courant_fort"],
  "signe": false,
  "conseil": "Le parking du nord est gratuit avant 9 h."
}
```

| Champ | Valeurs |
|---|---|
| `id` | donné par l'app : `r_` puis 16 à 32 caractères `[a-z0-9]`. Un renvoi du même `id` ne crée pas de doublon (réponse `200` identique). |
| `spot` | identifiant du catalogue (`src/spots-retours.js`, produit depuis `data/catalog.json`). Jamais un spot personnel. |
| `date` | `AAAA-MM-JJ`, des 30 derniers jours (demain toléré pour les fuseaux). |
| `moment` | `matin`, `midi`, `soir` ou `null`. Jamais d'heure exacte. |
| `activite` | `surf`, `bodyboard`, `windsurf`, `kitesurf`, `plongee`, `snorkeling`, `baignade`, `kayak`, `paddle` |
| `niveau` | `debutant`, `intermediaire`, `expert` |
| `choix` | clés facultatives ; absente ou `null` = « Je ne sais pas ». `taille` : plat, genou, taille, epaule, tete, plus ; `visibilite` : moins5, 5a10, 10a20, plus20 ; `surface` : lisse, clapot, agitee ; `vent` : aucun, leger, moyen, fort ; `eau` : chaude, bonne, fraiche, froide ; `combi` : aucune, shorty, 3/2, 4/3, 5/4 ; `foule` : personne, quelques, monde, bonde ; `courant` : aucun, leger, fort. |
| `note` | 1 à 5 (la session ce jour-là, dessinée en vagues) |
| `ressenti` | `cordes` (« Dans mes cordes »), `limite` (« À ma limite »), `trop` (« Trop fort pour moi ») |
| `points` | 3 au plus : vagues_propres, longues_vagues, plusieurs_pics, vent_regulier, grand_plan_eau, eau_claire, belle_faune, beau_cadre, ambiance, peu_de_monde, acces_simple, parking_proche, snack_proche. Aucune pastille rassurante n'existe. |
| `alertes` | 3 au plus : courant_fort, baine, rochers, oursins, meduses, foule_tendue, bateaux, eau_sale, vent_rafaleux, acces_difficile, parking_payant |
| `signe` | `true` = afficher le pseudo (il faut un pseudo). Éteint par défaut. |
| `conseil` | facultatif, 3 à 140 caractères. Filtré par le serveur, puis **toujours** en attente du fondateur. Sans décision après 7 jours, il disparaît (le retour reste). |

Réponses :
- `201 {"id","etat":"visible","conseil":"aucun"|"attente"}` ; renvoi du même `id` : `200`, même corps.
- `400 champ_invalide`, `400 spot_inconnu`, `400 pseudo_requis` (signé sans pseudo).
- `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`, `403 spot_ferme`.
- `409 deja_publie` (un retour par spot, par date et par compte).
- `422 conseil_refuse` avec `raison` : `lien`, `email`, `telephone`, `pseudo` (« @quelqu'un »), `coordonnees`, `mot`, `longueur`, `format`, `doublon` (même texte déjà publié sur un autre spot). L'app garde le retour et propose de corriger le conseil.
- `429 rate_limited` (en-tête `retry-after`), `503 retours_pleins`, `503 retours_fermes`.

Textes d'erreur conseillés : lien, e-mail, téléphone, « @ », coordonnées → « Pas de lien, d'adresse, de numéro ni de position dans un conseil. » ; mot → « Ce mot n'est pas accepté. » ; doublon → « Ce conseil est déjà publié sur un autre spot. »

## 5. Mes retours, retirer, merci, signaler, masquer

- `GET /retours/miens` → `{ouvert, retours:[{id, spot, date, moment, activite, niveau, choix, note, ressenti, points, alertes, signe, conseil, conseilEtat, etat, motif, mercis, photos:[{id, rang, etat, motif}], creeLe}]}`. `etat` : `visible` ou `masque` ; `conseilEtat` : `aucun`, `attente`, `publie`, `refuse`, `masque` ; `motif` : `danger`, `faux`, `insulte`, `perso`, `pub`, `hors_sujet`, `photo_personne`, `photo_qualite`, `delai`, `signalements`, `autre`. L'auteur voit toujours pourquoi un contenu est masqué ou refusé (DSA art. 17).
- `POST /retours/retirer {"id"}` → `200 {"ok":true}` ; `404 introuvable` si ce n'est pas le sien. Effacé pour de vrai, photos comprises. Marche même quand les retours sont fermés.
- `POST /retours/merci {"retour", "merci": true|false}` → `{ok, merci}` (jamais le nombre, `GENS-CONTRAT.md` § 2.5) ; `403 propre_retour` ; `404 introuvable`. 100 par jour.
- `POST /retours/signaler {"retour", "motif", "precision"?}` → `202 {"ok":true}`. Motifs : `danger` (« Conseil dangereux »), `faux` (« Faux ou trompeur »), `insulte` (« Insulte ou harcèlement »), `perso` (« Donnée personnelle »), `pub` (« Pub ou spam »), `autre`. `precision` : 300 caractères au plus. Sans compte : 5 par jour et par IP, et ils ne masquent jamais seuls. Avec compte : 10 par heure, 30 par jour. Masquage automatique : 3 comptes différents masquent le retour ; sur un spot à 3 ou 4 sur 4, un seul « Conseil dangereux » masque le conseil (les choix restent).
- « Masquer cet auteur » : `POST /blocages {"retour":"r_…"}` → `{auteurs:["<clé>", …]}`. Le serveur retrouve l'auteur lui-même ; `400` sur son propre retour, `404` si le retour n'existe pas. Les clés rendues sont **opaques** (jamais égales à une empreinte publique) : elles servent seulement à rétablir. Ensuite `GET /retours` avec ce compte ne contient plus ses retours. Masquer depuis un retour signé cache ses retours signés ; depuis un retour non signé, **ce retour seulement** (clé `bloc-anon|sub|<id>` : une clé commune à tous ses retours anonymes dirait, en masquant deux retours, s'ils sont du même auteur). Un masque ne fait jamais disparaître l'autre « visage » de la personne, sinon il trahirait qui a écrit le retour anonyme. Seulement un retour visible : sinon `404`.
- Rétablir : `POST /blocages {"auteur":"<clé>","masque":false}`, ou tout : `{"tous":true,"masque":false}`. `GET /blocages` → `{auteurs:[…]}`. 30 par jour, 500 au plus. Sans compte, l'app masque sur l'appareil et envoie le masque à la connexion.

## 6. Photos (1 à 3 par retour)

Photos invisibles au public tant que le fondateur ne les a pas validées. Le serveur vérifie le type réel par les octets et **retire les métadonnées** (EXIF, position GPS, XMP, commentaires) avant de stocker ; un JPEG est coupé après sa première image (images MPF, vidéo des Motion Photos et blocs de fin retirés). L'app compresse avant l'envoi (JPEG, environ 1600 px de large ; 2 Mo au plus).

1. `POST /retours/photos/demande {"retour", "type": "image/jpeg"|"image/png"|"image/webp", "octets": 812345}` → `201 {"photo":"p_…","rang":1,"envoi":"/api/v1/retours/photos?id=p_…","type","maxOctets","expireLe"}`. Seulement sur son propre retour visible, dans les 7 jours qui suivent sa publication. Erreurs : `503 photos_fermees`, `415 photo_type`, `413 photo_trop_lourde`, `404 introuvable`, `403 photos_closes`, `409 photos_completes`, `503 photos_pleines`, `429`.
2. `PUT <envoi>` avec le corps binaire et `content-type` identique au type demandé, dans l'heure → `200 {"photo","etat":"attente"}`. Erreurs : `415 photo_type` (type réel différent ou image illisible), `413`, `409 envoi_expire` (déjà envoyée ou trop tard).
3. L'auteur suit l'état dans `GET /retours/miens` (`attente`, `validee`, `refusee` avec motif). Une photo refusée libère sa place. Sans décision après 30 jours : refusée (`delai`) et effacée.
4. Public : `GET /retours/photo?id=` sert seulement une photo validée d'un retour visible (`cache-control: public, max-age=300` : une photo retirée ou refusée ne reste pas en cache ; `cross-origin-resource-policy: cross-origin` pour que l'app iPhone, servie depuis `capacitor://localhost`, puisse l'afficher).

## 7. Profil public = passeport

- `PUT /profil/moi` (2 Ko au plus ; champs du profil enrichi et niveaux de visibilité : `GENS-CONTRAT.md` § 4) : `{"pseudo"?: "Lea_surf"|null, "activites"?: ["surf","plongee"], "niveau"?: "intermediaire"|null, "regles"?: "2026-12", "age15"?: true}`. À la création, `regles` (version en cours) et `age15:true` sont obligatoires. Réponse : `{ouvert, profil:{pseudo, activites, niveau, fondateur, regles, restreint, creeLe}, regles, aJour, ageMin}`.
  - Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, `.`, `-`, `_` ; unique sans tenir compte des majuscules. Erreurs : `400 pseudo_refuse` avec `raison` (`format`, `mot`, `reserve`), `409 pseudo_pris`. 5 changements par jour. Retirer son pseudo (`null`) dé-signe tous ses retours.
  - `403 regles_requises`, `400 regles_perimees`, `403 age_requis`.
- `GET /profil/moi` → même forme, `profil:null` sans profil ; `aJour:false` si les règles ont changé (redemander l'accord). Pour le fondateur seulement : `moderation:{aModerer:n}` (pastille « À modérer : 3 » dans les Réglages).
- Quand on peut l'écrire : `PUT /profil/moi` répond `503 retours_fermes` sauf si `RETOURS_OUVERTS = "1"` ou si les tribus sont ouvertes. Les apports aux fiches (`APPORTS_OUVERTS`, APPORTS-CONTRAT.md) demandent eux-mêmes `RETOURS_OUVERTS = "1"` : dès qu'ils sont ouverts, le profil l'est aussi ; tout fermé, jamais d'écriture. `GET /profil/moi` se lit même fermé (`ouvert:false`) ; l'app n'ouvre alors aucune feuille (test : tests/ob-api-apports.test.mjs).
- Écran (app) : feuille « Ton profil public » de `contrib.js` (modèle `profil-model.js`), ouverte une fois par visite en touchant « Contribuer » si `profil` est `null` ou `aJour` faux, et depuis un refus `profil_requis` ou `regles_requises`. Les cases « 15 ans ou plus » et « règles » ne sont jamais cochées d'avance. Le chemin `/profil/moi` (GET, PUT) est dans la liste fermée `ACCOUNT_PATH` de `mobile/client.js`.
- `GET /profil?pseudo=Lea_surf` (cachable 60 s sans compte) → `{pseudo, fondateur, verifie, gardien:true|false, membreDepuis:"2026-12", activites, niveau, retours, aide, vu}` ; chaque champ suit le niveau de visibilité choisi par la personne et un champ caché est **absent** (nouveau profil : tout à « personne » ; profil créé avant la migration 0010 : activités, niveau et passeport à « tous ») ; `aide` (« A aidé des voyageurs ») remplace le nombre de « Merci » ; plus de liste de spots (`GENS-CONTRAT.md` § 4). **Seuls les contenus signés** comptent : un retour non signé ne rejoint jamais le pseudo. `404 profil_introuvable` (aussi pour un compte restreint, un profil sans 18 ans confirmés, et entre deux personnes qui se bloquent).

## 8. Modération (le fondateur seul)

- `GET /moderation` → `{aModerer, conseils:[{retour, spot, danger, niveau, activite, texte, etat, etiquettes, creeLe}], masques:[…], photos:[{photo, retour, rang, spot, url, creeLe}], signalements:[{retour, spot, motif, precision, avecCompte, etatRetour, conseil, creeLe}]}`. Étiquettes d'aide : `prudence` (mots qui minimisent le danger), `pub`.
- `POST /moderation {"action", "cible", "motif"?}`. Actions sur un retour (`cible` = id du retour) : `publier_conseil`, `refuser_conseil`, `masquer`, `retablir`, `classer_signalements`, `restreindre` (l'auteur ne peut plus publier), `lever`. Sur une photo (`cible` = id de photo) : `valider_photo`, `refuser_photo` (effacée de R2 ; une photo refusée ne se valide plus : `409 photo_refusee`). Sur un spot (`cible` = id du spot) : `fermer_spot`, `ouvrir_spot`. Tout est inscrit au journal (jamais d'identifiant de compte).
- `GET /moderation/page` : page servie par le Worker sur le site (pas dans l'app). Une carte par élément, deux gros boutons, le motif en une touche.
- Pour tout autre compte, ces routes répondent `404`.

## 9. Compte : export et suppression

- `GET /account/export` contient `retours: {profil, retours, photos (sans les fichiers), mercisDonnes, signalements, auteursMasques, questions, reponses}` (ou `null` si la fonction n'est pas en service).
- `DELETE /account` efface en un seul lot : retours, photos (fichiers R2 effacés tout de suite, sinon repris la nuit), mercis donnés et reçus, signalements faits et reçus, blocages, profil public, questions et réponses. Les synthèses des spots touchés sont recalculées.
- Couper la sauvegarde (`DELETE /consent`) ne retire pas les retours publics : ce sont deux choix différents, l'écran doit le dire.

## 10. Limites (Guard)

| Action | Limite |
|---|---|
| Toutes routes | 300 par 5 min et par IP (existant) |
| Écritures | 20 par minute et par compte |
| Publier | 3 par minute, 10 par jour et par compte ; 1 par spot et par date ; 300 par jour pour tout le service |
| Lire | 120 par minute et par IP |
| Signaler | compte : 10 par heure, 30 par jour ; sans compte : 5 par jour et par IP |
| Merci | 100 par jour |
| Masquer un auteur | 30 par jour |
| Pseudo | 5 changements par jour |
| Photos | 10 demandes par heure, 30 par jour et par compte ; 100 par jour pour tout le service |

## 11. Prévu, non exposé

Tables `questions_spots` et `reponses_questions` (« Demander à ceux qui y étaient », étape 2) : créées, effacées avec le compte, présentes dans l'export, **sans aucune route** pour l'instant.

## 12. DSA : exposé des motifs, suivi des signalements, motif « illegal » (migration 0006, `src/motifs.js`)

Sans la migration 0006 : `GET /decisions` → `{decisions:[], nonLues:0}`, `GET /signalements` → `{signalements:[]}`, motif `illegal` → `400 champ_invalide`, aucun exposé stocké ; le reste marche.

**Signaler** (`POST /retours/signaler`, `/questions/signaler`, `/pepites/signaler`, `/tribus/signaler`, et `/apports/signaler` : `APPORTS-CONTRAT.md`) : motifs `danger, faux, insulte, perso, pub, illegal, autre` (+ `local` pour les contenus de l'étape 2).
- Motif `illegal` : compte obligatoire (`401 compte_requis`), `explication` texte de 10 à 1 000 caractères (`400 explication_requise` si absente ou trop courte, `400 explication_trop_longue` au-delà), `bonneFoi: true` exactement (`400 bonne_foi_requise`). Corps jusqu'à 6 Ko.
- Si la personne avait déjà signalé ce contenu, un signalement `illegal` remplace le motif, enregistre l'explication et rouvre le signalement (jamais perdu) ; un autre motif refait est ignoré.
- Réponse `202 {ok:true, accuse?}` ; `accuse` (avec un compte seulement) = `{id:"s_…", cible:{type, id}, motif, recuLe, etat:"en_examen"|"decide", texte}`. Pas d'`accuse` sans compte, si le compte n'existe plus, ou si aucun signalement ouvert de cette personne n'existe (déjà classé : l'accusé renvoyé est alors celui du suivi existant, `etat:"decide"`).

**Mes décisions** (art. 17) : `GET /decisions` (compte, 60 par heure) → `{decisions:[{id:"m_…", cible:{type, id, spot}, decision, motif, automatique, expose, creeLe, lu}], nonLues}` (100 dernières). `type` : `retour, conseil, photo, question, reponse, pepite, compte, gardien, tribu`, et `apport` depuis la migration 0007 (`APPORTS-CONTRAT.md`). `decision` : `refus, masquage, mise_en_retrait, discret, restriction, perte_gardien, retablissement, levee_restriction, tribu_fermee`. `automatique` : `aucune, detection, decision`. `expose` = `{version:1, decision:{code, cible, texte, portee}, faits, automatisation:{code, texte}, regle:{code, motif, source:"regles"|"loi", texte, lien}, recours:{texte, contact, delaiMois:6, juge:true, lien}}`.
- `POST /decisions/lues {ids:[…]}` (50 au plus, ids `m_…`) ou `{tous:true}` → `{ok:true, nonLues}` ; `400 champ_invalide` sinon.

**Mes signalements** (art. 16) : `GET /signalements` (compte, 60 par heure) → `{signalements:[{id, cible:{type, id}, motif, recuLe, etat, texte, decision:null|"retire"|"maintenu"|"contenu_retire", decideLe, expose}]}` (200 derniers ; `expose` a la même forme que ci-dessus, sans jamais nommer l'auteur ni les autres signaleurs).

**Modération** (`POST /moderation`, fondateur) : champ `faits` (texte, 500 caractères au plus, `400 champ_invalide` au-delà). `400 faits_requis` quand un exposé va être écrit sans fait concret : `restreindre` (compte pas encore restreint), motif absent ou `autre`, motif `illegal`. « Classer » un contenu masqué = le laisser masqué : les signaleurs reçoivent `retire`, et l'auteur d'un contenu masqué automatiquement reçoit l'exposé définitif `masquage`. Publier ou refuser un conseil informe ceux qui l'ont signalé « danger ». Action `identite_supprimee` (`cible` = identifiant listé dans `GET /moderation` → `identites:[{id, demandeLe, essais, abandonnee, alerteLe}]`) : à appuyer après la suppression à la main chez Supabase ; `404 introuvable` si déjà fait.

**Export** : `moderation: {decisions, signalementsSuivis}` (ou `null`), `communaute.signalements:[{cible, motif, precision, explication, bonneFoiLe, ouvert, le}]`, `retours.signalements[].explication/bonneFoiLe`.

**Nuit** : suivi dont le contenu a disparu → `contenu_retire` ; exposés effacés 12 mois après la décision (sauf restriction en cours) ; suivis décidés effacés 12 mois après la décision, suivis sans décision gardés tant que le signalement est ouvert. Suppression d'identité abandonnée après 20 essais : une alerte e-mail à Thomas (le nombre seulement), la ligne reste jusqu'à `identite_supprimee`.
