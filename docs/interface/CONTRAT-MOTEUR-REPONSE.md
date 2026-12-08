# Réponse du moteur à l'interface (M1 à M6)

Branche `tribu`, 8 décembre 2026. Ce document répond à `docs/interface/CONTRAT-MOTEUR.md`.

État : commité sur `tribu` (rien de poussé ni de déployé). `npm test` passe en entier : 2 112 tests, 2 111 réussis, 0 échec, 1 « todo ».
Trois relectures adverses (sécurité, contrat, régressions) ont suivi la première version : leurs défauts sont corrigés, chacun avec un test (voir la dernière partie).

Les règles communes de la partie 0 s'appliquent partout :
- fermé par défaut ;
- aucune exception sur une donnée de travers ;
- jamais « 0 » affiché ;
- aucune donnée d'exemple hors des tests.

Phrases ajoutées aux locales (`locales/source/fr.json`, `en.json` et `es.json`, placées avant le bloc Poulpy) :

| fr | en | es |
|---|---|---|
| Membre fondateur | Founding member | Miembro fundador |
| 1 « Merci » reçu | 1 “Thanks” received | 1 «Gracias» recibido |
| {0} « Merci » reçus | {0} “Thanks” received | {0} «Gracias» recibidos |

`scripts/i18n-build.cjs` n'a pas été relancé : il faut le faire à l'intégration.

---

## M1. La story et l'attente (`vis-le-avant-model.js`, `attente-model.js`)

### Livré
`construire` ne change pas. Tests : `tests/contrat-m1.test.js`.

**`VisLeAvantModel.chapitres(spot, sources, options) → Array`**
- Rend `construire(…).chapitres`, ou `[]`.

**`VisLeAvantModel.apercu(spot, sources, options) → {images, etapes, vues360} | null`**
- `images` : 3 médias au plus, au format de `construire`, dans l'ordre des chapitres, sans adresse en double.
- `etapes` et `vues360` viennent de `resume`.
- Rend `null` si le spot n'a pas d'id.

**`VisLeAvantModel.promesses(spot, sources, options) → [{id, titre}]`**
- Les chapitres `etat:'plein'`, 4 au plus.
- `titre` est une clé de `obT`.

**`AttenteModel.pastilles(spot, sources, options) → [{ic, texte, source}]`**
- 3 pastilles au plus, dans l'ordre saison, eau, sac du mois.
- `ic` vaut `'saison'`, `'temperature'` ou `'materiel'`.
- `options` vaut `{mois (0-11), date (AAAA-MM-JJ), maintenant, lang}`.
- Sans `mois`, il est lu dans `sources.mois` ou `sources.date`, sinon pris dans le mois local de `maintenant`.
- `sources` a les mêmes clés que `ligneDuMoment`. La sortie de `VisLeAvantModel.collecterSources` convient telle quelle.
- Une pastille sans source n'est pas rendue. Une donnée de travers rend `[]`.

**`AttenteModel.ligneDuMoment(voyage, sources)`** : seconde forme, choisie quand le premier argument est un objet.
- Le départ est calculé par `prochainDepart([voyage], sources.maintenant)`.
- Le spot est lu dans `sources.spot` (si l'id correspond) ou dans `sources.catalogue` (un tableau, `{spots:[…]}` ou un objet id → spot).
- `VisLeAvantModel.collecterSources` remplit maintenant `catalogue` avec `OCEAN_CATALOG` : sa sortie suffit, sans clé ajoutée à la main.
- Rend `null` sans départ à venir ou sans spot connu.
- L'ancienne forme `(jours, spot, sources)` reste valable.

### Écarts et raisons
1. **Vues Google exclues d'`apercu.images`.** C'est une page Street View intégrée, pas une image, et `construire` l'exclut déjà de l'accroche. Le calcul d'attente du contrat (`flatMap(c => c.medias).slice(0,3)`) peut donc donner autre chose sur ces spots.
2. **Un id vide (`''`) compte comme absent** : `[]` ou `null`. `construire` n'a pas changé.
3. **La pastille saison reprend les phrases de la story** (« C'est maintenant la pleine saison ici. », « Dans {0} mois… »), et non « Tu arrives en pleine saison. ». La fiche n'a pas forcément de voyage.
4. **La pastille sac peut citer « catalogue Ocean Buddy »** sans données d'eau : chaussons si le catalogue signale récif, rochers ou oursins. C'est déjà la règle de `ligneSac`.
5. **La seconde forme de `ligneDuMoment`** précise ce que le contrat ne disait pas : où trouver le spot d'un `spotId`.

### Interrupteurs
Aucun : ce sont des modèles purs.

---

## M2. Voyages (`trips.js`, `trip-model.js`)

### Livré : `window.OceanTrips`
Ces fonctions n'ouvrent aucune fenêtre et n'affichent aucun toast. Elles ne lèvent jamais d'erreur. Si l'écran Voyages est affiché, il se redessine.

| Fonction | Réponse en cas de succès | Erreurs possibles (`{ok:false, erreur}`) |
|---|---|---|
| `get(id)` | copie détachée du voyage, ou `null` | aucune |
| `create({name, destination?, start?, end?}, spotIds?)` | `{ok:true, id}` | `nom_requis`, `dates_invalides`, `spot_inconnu` (un des `spotIds` hors catalogue), `stockage` |
| `addStep(id, spotId)` | `{ok:true}` | `introuvable`, `spot_inconnu`, `stockage` |
| `reorder(id, stepIds)` | `{ok:true}` | `introuvable`, `etapes_differentes`, `stockage` |
| `setDates(id, start, end)` | `{ok:true}` | `introuvable`, `dates_invalides`, `stockage` |
| `addNote(id, {texte, spotId?, source?})` | `{ok:true, noteId}` | `introuvable`, `texte_vide`, `plein` (200 conseils, ou voyage trop lourd), `stockage` |

- `addNote` range la note dans `voyage.conseils` : `[{id:'c_…', texte, ajoute, spotId?, source?}]`.
- `lienAccueil()` rend le bouton `.home-trip-link` « Préparer mon voyage », sans le poser dans la page. L'injection automatique après `.hero-cta` est retirée. Sur cette branche, l'accueil garde son lien vers Voyages : « Ton voyage » de `home-feed.js` (bouton « Voyages »). L'ancien bouton était posé dans `.home-intro`, que `home-feed.js` masque dès son montage.
- Une exception imprévue dans une écriture rend `stockage` (plus jamais un faux `dates_invalides` ou `spot_inconnu`). Une fois le carnet enregistré, l'écriture rend toujours `ok:true`, même si le profil ne se redessine pas.
- `count`, `list`, `openTrip`, `fromSpot`, `open`, `route` et `restoreRoute` ne changent pas.

**Événement `ocean:voyage`**
- Il part sur `document`, avec propagation, après chaque enregistrement réussi, jamais après un échec.
- `detail` vaut `{raison:'cree'|'modifie'|'supprime'|'archive'|'restaure', id, nombre}`.
- Le signal d'avis App Store est conservé.

**`TripModel` (pur)**
Les écritures ne modifient jamais la liste reçue. Elles rendent `{ok:true, trips, id?, noteId?}` ou `{ok:false, erreur}` :
- `creer(trips, fields, spotIds, knownIds, opts)`
- `ajouterEtape(trips, id, spotId, knownIds, maintenant?)`
- `reordonner(trips, id, stepIds, maintenant?)`
- `changerDates(trips, id, start, end, maintenant?)`
- `ajouterConseil(trips, id, note, knownIds, maintenant?)`

Autres fonctions :
- `changement(avant, apres) → {raison, id}`
- `horodater(avant, apres, maintenant?)`
- `fusionner(local, distant)` : la dernière modification gagne, et l'autre version va dans `historique` (5 au plus). Sans horodatage, le voyage local gagne.
- `fusionnerDetail(local, distant) → {voyage, garde}` : `garde:false` si la version perdante ne tient pas dans l'historique.
- `copie(trips, id)`
- `VERSION = 1`, `OCTETS_MAX = 24000`, `poids(voyage)` (octets UTF-8 du JSON)

**Format** : le carnet reste écrit en `version:1`, et `load` lit les versions 1 et 2. `conseils`, `modifie` et `historique` sont des champs **facultatifs** de la version 1, écrits seulement s'ils existent. Une version inconnue n'est jamais écrasée.

**Règle de conflit branchée** : `account-sync-model.js` (`merge`, option `fuseTrip`) l'applique à la synchronisation du compte ; `account-sync.js` lui passe `TripModel.fusionnerDetail`. Quand les deux versions d'un voyage portent `modifie` (hors première connexion), la dernière modifiée gagne, l'autre entre dans `historique` et le résultat repart vers le compte. Sinon (données d'avant, première connexion, ou perdante trop lourde pour l'historique), l'ancienne règle s'applique : le compte gagne et la version locale part en copie dans la Corbeille.

**Poids** : un voyage reste sous 24 000 octets, conseils et historique compris (le serveur refuse un élément de plus de 32 768 octets). L'historique le plus ancien sort d'abord ; au-delà, `addNote` rend `plein`. La synchronisation n'envoie plus un élément refusé d'avance (`AccountModel.sendable`) : il reste sur l'appareil sans bloquer le reste du lot.

### Écarts et raisons
1. **Codes d'erreur en plus.**
   - `create` rend `spot_inconnu` : il refuse plutôt que retirer une étape en silence.
   - `setDates` rend `introuvable`, et `dates_invalides` si une étape datée sortirait des nouvelles dates.
   - `addNote` rend `plein` au-delà de 200 conseils.
   - Toutes les écritures peuvent rendre `stockage`.
2. **`setDates` avec une date vide** (`''` ou `null`) retire la date au lieu de refuser.
3. **`addNote` avec un `spotId` hors catalogue** : le `spotId` est ignoré, la note est gardée.
4. **Voyages archivés.** `get` rend un voyage archivé. Les écritures ne visent que les voyages actifs : un archivé donne `introuvable`.
5. **`ocean:voyage` part souvent**, y compris à chaque frappe dans les champs du voyage (`modifie`). `id` vaut `null` si rien n'a changé.
6. **Pas de `version:2` à l'écriture** (le contrat la demandait). Une version installée de l'app refuse tout carnet qui n'est pas en version 1, puis bloque toute écriture : c'est le cas d'une mise à jour qui revient à un ancien paquet (`resetWhenUpdate`), d'un retour arrière automatique ou d'un ancien `sw.js`. Les champs ajoutés étant facultatifs, la version 1 suffit, et la synchronisation du compte écrit la même.
7. **La règle de conflit ne s'applique qu'aux voyages horodatés** (`modifie` des deux côtés, donc écrits par cette version) : pour les autres, la copie en Corbeille reste, rien n'est perdu.
8. **Les anciennes fonctions** (`create`, `edit`, `load`, `removeTrip`… de `TripModel`) lèvent encore des erreurs, parce que des tests existants s'appuient dessus.
9. **Les conseils restent privés.** `trip-sharing.js` ne les copie pas dans un voyage public.

### À faire par l'intégrateur
- Retirer le relais `annoncerVoyages` d'`app.js` (branche interface), sinon l'événement part deux fois.
- Si le nouvel accueil (lot A) veut le bouton « Préparer mon voyage », appeler `OceanTrips.lienAccueil()` dans `home-feed.js`. Sinon, garder un lien vers Voyages, comme « Ton voyage » aujourd'hui (test : `contrat-m2`, « accueil : un lien vers Voyages reste »).

### Interrupteurs
Aucun : tout reste sur l'appareil.

---

## M3. Récits : `window.OceanRecits` (`recits.js`, `recits-model.js`)

### Livré
`window.OceanRecits` est un objet figé. Le modèle pur est `window.OceanRecitsModel`. `spot-retours.js` expose en plus `OceanSpotRetours.moteur` : des fonctions internes qui existaient déjà, sans changement de comportement.

**`etat() → 'ouvert' | 'ferme'`** (synchrone)
- Prend la lecture la plus récente parmi la mémoire de la façade et les clés de sessionStorage `ob_retours_ouvert_vue` et `ob_retours_ouvert`.
- Sans réponse : `'ferme'`.
- Si la lecture a plus de 5 minutes, il relance une lecture en arrière-plan. Elle ne part qu'à l'appel, jamais au démarrage.

**`garder(recit) → {ok:true, id} | {ok:false, erreur:'champ_invalide'|'stockage'}`**
- Écrit dans `localStorage.ob_recits_v1` : `{v:1, recits, envois}`, 200 récits au plus.
- Lit aussi un simple tableau, au cas où le bouchon l'écrive ainsi.

**`envoyer(recit) → Promise<{etat:'envoye'|'file'|'prive'|'refuse', raison?, detail?}>`**
- Garde toujours le récit, puis l'envoie par `POST /retours`.
- Service fermé : `prive/retours_fermes`, et rien ne part.
- Hors ligne : `file/reseau`. La file garde 5 récits au plus ; au-delà, le plus ancien sort avec `prive/file_pleine`.
- La file se vide à l'événement `online` et après chaque envoi réussi.
- **La file est liée au compte.** Chaque récit en file retient la marque de session du compte connecté (`OceanAccount.state().sid`, tirée à chaque connexion par `account-sync.js`, effacée à la déconnexion), ou `null` sans compte. Un récit mis en file sous un autre compte (ou sans compte) ne part jamais : il redevient privé (`prive/compte_change`) et reste gardé. Sur un appareil partagé, le récit de A ne peut donc pas être publié sous le compte de B.

**`liste(spot) → Promise<{etat:'ferme', raison?} | {etat:'vide'} | {etat:'plein', recits, synthese, suite, horsLigne?}>`**

**`signaler(id, motif, precision?) → Promise<{ok:true} | {ok:false, erreur}>`**
- Motifs : `danger`, `faux`, `insulte`, `perso`, `pub`, `autre`.
- Erreurs : `champ_invalide`, `retours_fermes`, `reseau`, `introuvable`, `rate_limited`, ou le code du serveur.

**`masquer(auteurOuRecitId) → Promise<{ok:true, enAttente?} | {ok:false, erreur}>`**
- Accepte un id `r_…`, une empreinte de 20 caractères ou un objet récit.
- Le masque est posé tout de suite sur l'appareil, puis envoyé par `POST /blocages`. L'auteur d'un id `r_…` se retrouve aussi dans un récit lu par la fiche ou la story (`OceanSpotRetours.moteur.auteurDe`, lectures en mémoire puis cache hors ligne), pas seulement par `liste()`.
- Sans compte ou sans réseau, il est mis en attente et part à la connexion.

**Ajouts hors contrat** : `actualiser() → Promise<'ouvert'|'ferme'>`, `vider()`, `gardes()`.

### Écarts et raisons
1. **`OceanSessionRetourModel.issue` n'existe pas.** La façade utilise la vraie fonction, `lireReponse(status, body)`, qui peut ajouter `detail` (par exemple `lien`).
2. **`liste`** :
   - un spot fermé rend `{etat:'ferme', raison:'spot_ferme'}` ;
   - `plein` porte en plus `synthese`, `suite` et `horsLigne` ;
   - si tous les récits sont masqués, la réponse est `{etat:'vide'}`.
3. **`envoyer`** :
   - un récit invalide rend `refuse/champ_invalide` ;
   - hors ligne, il ne rend `file` que si la dernière lecture disait « ouvert », sinon `prive/retours_fermes` (fermé par défaut) ;
   - si le stockage échoue : `prive/stockage`.
4. **`masquer`** :
   - avec une empreinte seule, le masque reste sur l'appareil, car le serveur exige un id de récit ;
   - service fermé : `{ok:false, erreur:'retours_fermes'}`, et de même pour `signaler`.
5. **`garder` ne vérifie pas la fenêtre des 30 jours.** Un récit privé peut être plus ancien ; seul son partage sera refusé par le serveur.
6. **L'accord du profil n'est jamais donné à la place de la personne** (règles et case « 15 ans et plus »). Sans accord, `envoyer` rend `prive/regles_requises` ou `prive/compte`. L'accord passe par la feuille de `session-retour.js` ou par `OceanSpotRetours.ouvrirMonProfil()`.

### Fait sur cette branche (n'est plus à faire par l'intégrateur)
- `index.html` charge `recits-model.js` puis `recits.js`, juste après `spot-retours.js`.
- `ob_recits_v1` est effacé par « Effacer toutes mes données » (`privacy.js`) et par l'effacement qui suit la suppression du compte (`account-sync.js`).

### À faire par l'intégrateur
- Lancer `python3 scripts/version-assets.py` à l'intégration : les `?v=` des fichiers modifiés (`trips.js`, `spot-retours.js`, CSS…) et `ACCOUNT_V` de `privacy.js` (`account-sync.js` et `account-sync-model.js` ont changé) n'ont pas été recalculés ici.
- `OBKit.envois.traiter('recit', …)` est appelé si l'objet existe au chargement, sinon une fois la page chargée (`load`). Sa signature est supposée et doit être vérifiée contre le lot 0b.

### Interrupteurs
`RETOURS_OUVERTS` du Worker. Il vaut `"0"` aujourd'hui : `etat()` rend `'ferme'` et rien ne part.

---

## M4. Verdicts de tous les spots : `GET /api/v1/verdicts`

### Livré
Fichiers : `server/ob-api/src/verdicts.js`, `src/verdicts-spots.js` (produit), `scripts/build-verdicts-spots.mjs`, `VERDICTS-CONTRAT.md`. Tests : `tests/contrat-m4.test.mjs`.

**Route** : `GET /api/v1/verdicts?ids=a,b,c[&sport=…&niveau=…]`, 200 ids au plus.

Réponse 200 :
```
{ ouvert: true, genere, valideJusqua,
  verdicts: { id: { v, sport, niveau, houleM, ventKmh, creneau, danger,
                    source: "Open-Meteo", at, jour, heures, eauC, demain? } } }
```

Erreurs :

| Statut | Code | Quand |
|---|---|---|
| 503 | `verdicts_fermes` | interrupteur fermé |
| 503 | `verdicts_indisponibles` | pas de KV, rien de calculé, ou calcul de plus de 3 h |
| 400 | `trop_de_spots` | plus de 200 ids |

**Calcul** : le même que sur l'appareil, `OceanVerdict.urls` et `OceanVerdict.compute` de `spot-verdict.js`. Un test vérifie que les deux donnent le même résultat.

**Fonctions exportées**
- `routesVerdicts({json, HttpError})`
- `rafraichirVerdicts(env, deps, logEvent?)` : la tâche horaire
- `reponseVerdicts(etat, {ids, sport, niveau}, now)`
- `entreeContrat`, `calculerSpot`, `configVerdicts`, `ficheSpot`, `adresses`, `choisirSpots`, `lireIds`, `heuresDe`
- Constantes : `CLE_KV = "verdicts:v1"`, `CRON_VERDICTS = "7 * * * *"`, `AGE_MAX` (3 h), `VALIDITE` (1 h), `IDS_MAX` (200)

### Écarts et raisons
1. **`verdicts-spots.js` est produit depuis le catalogue**, avec la jauge de danger tirée de la vraie `dangerGauge` d'`app.js`, car le Worker ne lit pas `app.js`. Il faut relancer `build-verdicts-spots.mjs` après chaque changement du catalogue ; un test le vérifie.
2. **La réponse 200 porte `ouvert:true`** (règle 0.2). La fermeture répond `503 verdicts_fermes` (règle 0.6).
3. **Champs facultatifs en plus** : `jour`, `heures:[début, fin]`, `eauC`, `demain:{v, creneau, heures}`.
4. **`sport` et `niveau` sont des paramètres.** Sans niveau, `v` vaut `null` pour le surf, comme sur l'appareil. Un sport que le spot ne propose pas est remplacé par sa première activité.
5. **Cache variable** : `max-age` vaut le temps restant jusqu'à `valideJusqua`, entre 60 et 3 600 s.
6. **Un spot est absent de la réponse** si son relevé a plus de 3 h ou si son créneau est déjà passé.
7. **100 spots sont recalculés par heure**, les plus anciens d'abord : environ 300 des 774 spots sont servis à un instant donné. Les couvrir tous demande environ 12 500 appels par jour à Open-Meteo, au-delà de l'offre gratuite. Il faudrait alors la clé payante `OPEN_METEO_CLE` (voir `VERDICTS-CONTRAT.md`, § 4).

### Interrupteurs
- `VERDICTS_OUVERTS = "0"`.
- `VERDICTS_SPOTS_PAR_HEURE = "100"`.
- La liaison KV `VERDICTS_KV` est commentée.
- `crons = ["17 3 * * *", "7 * * * *"]`. Le cron horaire ne fait rien tant que l'interrupteur est fermé, et la tâche de la nuit reste sur l'autre déclencheur.

### Attend l'accord écrit du fondateur (rien n'est fait)
1. Créer le KV (`npx wrangler kv namespace create ob-verdicts`) et décommenter `VERDICTS_KV` avec son identifiant.
2. Mesurer le temps de calcul. Sur l'offre gratuite des Workers (10 ms), 100 spots par heure risquent de dépasser : il faudra baisser le débit ou passer à l'offre payante.
3. Choisir le débit et, si besoin, payer la clé Open-Meteo.
4. Passer `VERDICTS_OUVERTS` à `"1"` et déployer le Worker. Le déploiement ajoute aussi le cron horaire.

En attendant, l'interface garde le calcul sur l'appareil.

---

## M5. Pépites par liste de spots, « Merci » reçus, Gardien du spot, membre fondateur

### Livré : serveur
**`GET /api/v1/pepites?spots=a,b,c`** (1 à 10 spots, doublons retirés ; sinon `400 champ_invalide`)

Réponse :
```
{ spots, ouvert,
  pepites: [{id, spot, categorie, texte, distanceKm, photo, auteur, mercis, monMerci, mienne}],
  gardiens: {spot: {pseudo, mercis}} }
```
- Contenu : seulement les pépites publiques publiées, avec une photo validée.
- Jamais de secret, ni de « Ma tribu », ni de « Moi seul », ni de position, de zone ou de `user_id`.
- 10 pépites par spot au plus. Les auteurs masqués par le lecteur sont retirés.
- Un spot inconnu ou fermé par la modération est absent de la réponse, sans erreur.
- Cache : `public, max-age=60` sans compte, `private, no-store` avec un compte.
- Service fermé : `200 {spots, ouvert:false, pepites:[], gardiens:{}}`.

**`GET /profil/moi`** (ajout rétrocompatible)
- `mercisRecus` : un entier, retours et pépites ensemble. Les pépites ne comptent que si elles sont ouvertes.
- `gardien` : `["spot", …]`.
- Ces deux champs sont absents si les retours sont fermés.
- Le membre fondateur reste `profil.fondateur`.

**Fonctions exportées** : `gardiensDe(db, spots)`, `mercisPepitesRecus(db, env, sub)`, `SPOTS_MAX = 10`, `PAR_SPOT_MAX = 10`.

### Livré : modèles purs
**`OceanPepitesModel`**
- `cheminSpots(spots) → '/api/v1/pepites?spots=…' | null`
- `lireListeSpots(data, spots?) → {ouvert:false} | {ouvert:true, spots, pepites, gardiens}` : un Gardien n'est gardé qu'à partir de 5 « Merci ».
- `vueSpots(lect, {max=6, parSpot=3, masques, traduire, lang}) → {etat:'ferme'} | {etat:'vide'} | {etat:'plein', titre, pepites, gardiens}`

**`OceanCommunityModel`**
- `lireReconnaissance(profilMoi) → {ouvert:false} | {ouvert:true, fondateur, mercisRecus, gardien}`
- `vueReconnaissance(lect, o) → {etat:'ferme'|'vide'} | {etat:'plein', fondateur, mercis, gardien}` : zéro « Merci » donne `null`, jamais « 0 ».
- `RECONNAISSANCE` (inclus dans `textes()`).

### Écarts et raisons
1. **Pas de `GET /pepites/pres?lat&lon&rayon`.** La règle 13 l'interdit sans accord du fondateur. Seule la lecture par liste de spots nommés est livrée.
2. **`?spots=` reste public même pour un lecteur connecté.** « Ma tribu » reste sur la fiche du spot (`?spot=`), et `tribu` vaut toujours `false`.
3. **Champs en plus** (`id`, `auteur`, `mercis`, `monMerci`, `mienne`, `gardiens`), nécessaires pour le « Merci » et le Gardien.
4. **`server/ob-api/src/index.js` est touché** (une ligne dans `COMMUNAUTE`), pour éviter un import circulaire entre `retours.js` et `pepites.js`. Ce diff coexiste avec celui de M4.
5. **`mercisRecus` compte aussi les contenus non signés**, car c'est le membre qui lit ses propres données.
6. **La règle 13 n'est pas réécrite** : la section F.1 de `TRIBU-CONTRAT.md` explique pourquoi la lecture par spots la respecte.

### Interrupteurs
`PEPITES_OUVERTES = "0"` et `RETOURS_OUVERTS = "0"`. La liaison R2 `RETOURS_PHOTOS` et les migrations sont aussi requises. Rien ne s'ouvre sans l'accord du fondateur.

---

## M6. Habillage `--ob-*` de `community.css`, `spot-retours.css` et `session-retour.css`

### Livré
- Chaque `var(--ancien)` devient `var(--ob-x, var(--ancien))`. Sans les jetons, le rendu reste identique octet pour octet.
- Couleurs : voir la table du contrat. `--t-alert` devient `--ob-corail-texte` en texte et `--ob-corail-fonce` en fond plein.
- Polices : `--ob-texte` et `--ob-titre`.
- Rayons : `--ob-r-pastille`, `--ob-r-feuille` et `--ob-r-carte`.
- Ombre de la feuille : `--ob-ombre`.
- Tests : `tests/contrat-m6.test.js`.

### Écarts et raisons
1. **Le pétrole suit maintenant les jetons** (relecture adverse : il restait fixe la nuit, sur des fonds qui, eux, passent à la nuit). Texte, filets et teintes mêlées : `var(--ob-lagon-texte, var(--t-petrol))`, lisible en jour comme en nuit ; fonds pleins : `var(--ob-nuit, var(--t-petrol))` ; texte posé sur ces fonds : `var(--ob-sable, var(--t-on-main))`. Teinte en jour : `#074459` devient `#0a6f6a` pour le texte. À l'interface de dire si elle préfère un autre jeton. Restent hors jetons, faute d'équivalent : `--t-shadow` (dans le repli de l'ombre), `--ui-wash`, `--ui-text`, `--ui-gap`, `--fiche-wash` et `--fiche-gap`.
2. **Les tailles de police restent en px.** Passer à `--ob-fs-*` ne peut pas garder le même rendu par simple repli.
3. **Changements visibles quand les jetons sont présents** (voulus par le contrat) :
   - titres en Fraunces ;
   - `--ob-texte` sans le repli `var(--urdu)` : l'ourdou est à vérifier ;
   - soleil `#fdbb53` → `#ffc24b` ;
   - corail `#c2410c` → jetons corail ;
   - ombre de 50 % à 18 % ;
   - rayons de carte à 22 px.
4. **Petits rayons gardés en dur** (3, 6, 12, 14 px et 50 %) : aucun jeton ne leur correspond.

### Interrupteurs
Aucun.

---

## Ce qui attend le fondateur
- **M4** : création du KV, choix du débit, éventuelle clé Open-Meteo payante, `VERDICTS_OUVERTS = "1"` et déploiement du Worker.
- **M3 et M5** : ouverture de `RETOURS_OUVERTS` et `PEPITES_OUVERTES`. Elle se décide hors de ce lot.
- **Pépites autour d'une position** (`/pepites/pres`) : non livré, demande un accord explicite.

---

## Relecture adverse du 8 décembre : ce qui a été corrigé, ce qui a été écarté

Chaque correction a son test (`tests/contrat-m1.test.js`, `contrat-m2`, `contrat-m3`, `contrat-m6`).

**Corrigé**
1. Sécurité : `ob_recits_v1` survivait à « Effacer toutes mes données » et à l'effacement après suppression du compte. Ajouté aux deux listes.
2. Sécurité : la file des récits partait sous le compte connecté au retour du réseau, quel qu'il soit. Elle est liée à la marque de session du compte ; sinon le récit redevient privé.
3. M1 : `ligneDuMoment(voyage, sources)` rendait `null` avec la sortie de `collecterSources`. `catalogue` y est ajouté.
4. M2 : la règle de conflit n'était branchée nulle part. Elle l'est dans la synchronisation du compte (`merge`, `fuseTrip`).
5. M2 : un voyage de plus de 32 Ko bloquait toute la synchronisation. Poids borné à 24 000 octets, éléments trop lourds gardés sur l'appareil sans bloquer le lot.
6. M2 : la `version:2` était illisible par les versions installées (et la synchro réécrivait `version:1`). Le carnet reste en version 1, la version 2 est lue.
7. M2 : codes d'erreur imprécis (une exception imprévue devenait `dates_invalides` ou `spot_inconnu`) : c'est `stockage` désormais. `spot_inconnu` et `plein` sont documentés ci-dessus.
8. M2 : une écriture enregistrée pouvait rendre `stockage` si le profil ne se redessinait pas. Le profil a son propre `try`.
9. M2 : `persist` n'était vérifié que par une recherche de texte. Archiver, restaurer et l'échec avec message sont testés dans le faux navigateur.
10. M3 : `masquer('r_…')` d'un récit lu par la fiche ou la story n'était pas masqué tout de suite. `moteur.auteurDe` retrouve l'auteur.
11. M3 : la façade n'était chargée nulle part, et l'inscription à `OBKit` ratait si `OBKit` arrivait après. Chargée dans `index.html`, inscription refaite au `load`.
12. M6 : `--t-petrol` et `--t-on-main` restaient hors jetons. Ils suivent maintenant `--ob-lagon-texte`, `--ob-nuit` et `--ob-sable`.

**Écarté, avec la preuve**
- « L'accueil perd le bouton Préparer mon voyage » : le bouton était inséré après `.hero-cta`, dans `.home-intro`. Or `home-feed.js` appelle `mountHero()` sans condition au chargement (`home.classList.add('hf-on')`), et `home-feed.css` masque `#home.hf-on .home-intro`. Le bouton n'était donc jamais visible, et l'accueil garde son lien « Voyages » dans « Ton voyage ». Un test vérifie ces trois points, pour qu'une régression réelle soit vue.
