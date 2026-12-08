# Contrat entre l'interface et le moteur

**8 décembre 2026, lot 0a.** Ce document applique le § 9.3 de `DIRECTION.md`. **La session moteur le valide avant la vague 1.** Tant qu'elle ne l'a pas validé, chaque demande ci-dessous reste une proposition.

Pour l'écrire, j'ai lu ce qui existe vraiment :
- sur la branche interface : `vis-le-avant-model.js`, `attente-model.js`, `trips.js`, `trip-model.js`, `spot-retours-model.js`, `session-retour-model.js` ;
- sur la branche tribu (`/Users/brebionthomas/Projects/Ocean-Buddy-tribu`, commit `72f57dc1`, en lecture seule) : `spot-retours.js`, `community-model.js`, `questions-model.js`, `pepites-model.js`, `tribu-voyage-model.js`, `server/ob-api/RETOURS-CONTRAT.md` et `server/ob-api/TRIBU-CONTRAT.md`.

Les quatre modèles communautaires sont identiques sur les deux branches.

Dans chaque partie, **« Existe »** décrit ce qui est livré aujourd'hui. **« Demande »** donne ce que l'interface attend du moteur. **« En attendant »** dit ce que l'interface fait sans lui. Une signature marquée *(demandée)* n'existe pas encore.

---

## 0. Règles communes

1. **Une seule session écrit dans un fichier donné** (`VIS-LE-AVANT.md` § 10, `DIRECTION.md` § 9.2). Les fichiers du moteur sont en lecture seule pour l'interface. L'interface n'appelle que des fonctions publiques (`window.X.fonction`, ou `module.exports` dans les tests).
2. **Fermé par défaut.** Si une réponse ne dit pas exactement `ouvert:true`, rien de la partie publique ne s'affiche. C'est aussi le cas si le serveur est injoignable, l'app sur iPhone sans le pont natif, ou la migration absente. L'interface n'affiche jamais « 0 », une liste vide présentée comme réelle, ni une promesse « bientôt ».
3. **Un modèle pur ne lève jamais d'erreur sur une donnée de travers.** Il rend `null`, `{etat:'ferme'}` ou une liste vide. L'interface entoure quand même chaque appel d'un `try` : une exception ne doit jamais casser un écran.
4. **Textes.** Le français sert de clé à `window.obT`. Les chaînes visibles d'un modèle sont dans `locales/source/fr.json` (ou dans le fichier du lot, voir `scripts/i18n-lots.cjs`) avec leurs deux traductions. Le texte d'un membre s'affiche toujours avec `textContent`, jamais comme du HTML. Le mot « IA » n'apparaît jamais à l'écran.
5. **Démarrage.** Aucun appel au moteur ne se fait au démarrage pour un écran qui n'est pas l'accueil. Les lectures réseau ont lieu à la première ouverture de l'écran qui en a besoin (`AGENTS.md`, § 9.1).
6. **Erreurs du serveur** : `{"error":"code"}`, parfois avec `raison`. `OceanCommunityModel.issue(status, body, messages)` rend `{ok, etat:'ok'|'ferme'|'plein'|'texte'|'refuse', code, message}`. Un `503 …_fermes` ou `…_fermees` ferme le service.

---

## 1. Ce qu'app.js expose aux lots (livré par le lot 0a)

Depuis le lot 0a, **plus aucun lot ne modifie `app.js` en vague 1.** Les fonctions de la fiche sont dans `fiche-app.js` (lot D), celles de l'onboarding et des réglages dans `onboarding.js` (lot H). Toutes gardent leur nom global.

### `window.OceanApp` (objet figé)

| Appel | Rend | Cas d'erreur |
|---|---|---|
| `OceanApp.favs()` | une **copie** du tableau des identifiants favoris : la modifier ne change rien | aucun |
| `OceanApp.toggleFav(id)` | `true` si le spot est maintenant favori, `false` sinon. Même effet que le cœur de la fiche : enregistrement, toast, liste et carte redessinées, événement `ocean:fav` | `id` vide ou non textuel : `null`, et rien ne change |
| `OceanApp.openSpot(id)` | `true` après avoir ouvert la fiche (événement `ocean:fiche`) | spot inconnu du catalogue : `false`, et rien ne change |

```js
if (OceanApp.toggleFav('uluwatu')) carte.classList.add('is-fav');
OceanApp.openSpot('hossegor');
```

### Événements

Ils sont posés sur `document` avec propagation : un écouteur sur `document` ou sur `window` les reçoit. Aucun module ne les écoute encore.

| Événement | `detail` | Quand |
|---|---|---|
| `ocean:fav` | `{id, favori}` | cœur touché (fiche, liste, accueil), ou favori archivé retiré dans le Profil |
| `ocean:fiche` | `{id}` | fiche ouverte (`openSpot`), après le passage à l'écran `detail`. Le changement de page de la fiche garde son événement d'avant, `ocean:fiche-page` (sur `window`, `detail` = la page) |
| `ocean:voyage` | `{raison, id, nombre}` | émis par `trips.js` après chaque enregistrement réussi (`raison` : `cree`, `modifie`…). L'ancien relais d'`app.js` (`{nombre}`) est retiré depuis la fusion du 8 décembre ; `poulpy.js` lit encore l'ancienne forme |
| `ocean:retour-envoye` | `{etat}` | émis par `recits.js` (`OceanRecits`) après `garder` réussi (`garde`) ou après `envoyer` (`envoye`, `file`, ou `prive` si le récit est gardé) ; rien sur refus. Poulpy salue (§ 6.4) |
| `ocean:tampon` | `{id, pays, nouveauPays}` | une session est notée sur un spot (« J'ai surfé ici ») : son tampon se pose dans le passeport. `nouveauPays` vaut `true` si aucun spot de ce pays n'était déjà dans le carnet |

```js
document.addEventListener('ocean:fav', e => majCoeur(e.detail.id, e.detail.favori));
window.addEventListener('ocean:tampon', e => { if (e.detail.nouveauPays) OceanPoulpy?.react?.('tampon'); });
```

---

## M1. La story et l'attente : `VisLeAvantModel`, `AttenteModel` (lots D, E, A)

### Existe (modèles purs, `module.exports` ou `window`)

**`VisLeAvantModel.construire(spot, sources, options)`**

- `sources` vient de `VisLeAvantModel.collecterSources(window, extras)`. `extras` contient `{viewpoints, cultures, countryGuide, coords, retoursLecture}` : ce sont les données chargées à la demande.
- `options` : `{mois, niveau, lang, traduire, retoursOuverts, maintenant, jours, masques, mesMercis, urlPhoto}`.
- La fonction rend :
  ```js
  { spot:{id, nom, lieu},
    accroche:{titre, sousTitre, media, fond?},
    chapitres:[{id, titre, etat:'plein'|'leger', medias, faits, texte, …}],  // ordre : VisLeAvantModel.ORDRE
    fin:{actions:[{id, label, ic}], jours?},
    resume:{etapes, vues360} }
  ```
- `ORDRE` vaut `['lieu','arrivee','eau','culture','moment','surprises','ils-y-etaient']`. Un chapitre vide est retiré. Le chapitre `ils-y-etaient` n'est là que si les retours sont ouverts.
- Elle rend `null` si le spot n'a pas d'`id` textuel.
- `VisLeAvantModel.manquantes(sources, lang)` liste les sources attendues qui ne sont pas encore chargées (par exemple `viewpoints.json`, `cultures.fr.json`).

**`AttenteModel`**

- `prochainDepart(trips, maintenant)` rend `{voyage:{id, nom}, spotId, date, jours}`, ou `null` sans voyage daté.
- `ligneDuMoment(jours, spot, sources)` rend `{etape:'saison'|'sac'|'salutation'|'meteo', ic, texte, source, mot?}`, ou `null`. Une ligne n'est jamais inventée.
- `aujourdhui(maintenant)` rend la date du jour, `AAAA-MM-JJ`, en heure locale.

### Demande : des lectures courtes au-dessus de `construire`, sans rien changer à sa sortie

| Signature *(demandée)* | Rend | Pour |
|---|---|---|
| `VisLeAvantModel.chapitres(spot, sources, options)` | `construire(…).chapitres`, ou `[]` | E |
| `VisLeAvantModel.apercu(spot, sources, options)` | `{images:[media, media, media], etapes, vues360}` : 3 images au plus, dans l'ordre des chapitres, jamais deux fois la même ; `etapes` et `vues360` viennent de `resume` | D (bouton story de la fiche), A |
| `VisLeAvantModel.promesses(spot, sources, options)` | les titres des chapitres `plein`, 4 au plus (`[{id, titre}]`), pour la phrase « Le lieu, l'eau, les gens, le bon moment » | D, A |
| `AttenteModel.pastilles(spot, sources, options)` | `[{ic, texte, source}]`, 3 au plus : saison, eau, sac du mois. Chaque pastille a sa source, sinon elle n'existe pas | A, D |
| `AttenteModel.ligneDuMoment(voyage, sources)` | une seconde forme acceptée : `voyage` est un objet de `OceanTrips.list()`, et le calcul passe par `prochainDepart`. La forme `(jours, spot, sources)` reste valable | A |

Exemple :

```js
const src = VisLeAvantModel.collecterSources(window, extras);
const a = VisLeAvantModel.apercu(spot, src, { lang: OB_I18N.lang, niveau: chosenLevel });
// { images:[{src:'assets/spots/uluwatu.jpg', credit:'…'}, …], etapes:6, vues360:2 }
```

**Cas d'erreur.** Un spot sans `id` donne `[]`, ou `null` pour `apercu`. Une source manquante retire seulement ce qui en dépend : jamais d'exception, jamais de texte « undefined ». Avec moins de 3 images, `images` en a moins, et c'est la chaîne de repli de l'interface qui complète.

### En attendant

L'interface lit `construire(…)` elle-même, en lecture seule : `apercu` est égal à `{images: chapitres.flatMap(c => c.medias).slice(0,3), …resume}`. Le lot E ne touche ni `vis-le-avant-model.js` ni `attente-model.js`. Leurs tests (`vis-le-avant-model.test.js`, `attente-model.test.js`) doivent rester verts sans modification.

---

## M2. Voyages : `OceanTrips` et `TripModel` (lots G, A, D)

### Existe

**`trips.js`, `window.OceanTrips`**
- `count()` : nombre de voyages actifs.
- `list()` : les voyages actifs (non archivés, non supprimés). Le tableau est celui du module : à lire, jamais à modifier.
- `openTrip(id)` : ouvre le voyage dans l'onglet ; ne fait rien si l'identifiant est inconnu.
- `fromSpot(spotId)` : ouvre la fenêtre « Dans quel voyage ? ».
- `open()`.
- `route()` : `{selected, view}`. `restoreRoute(r)`.

**`trip-model.js`, `window.TripModel` (pur)**
- `KEY` vaut `'oceanbuddy_trips_v1'`.
- Fonctions : `create(fields, spotIds, opts)`, `edit(trip, fields)`, `addStep(trip, spotId, knownIds)`, `editStep(trip, id, fields)`, `moveStep(trip, id, delta)`, `replaceStep`, `removeTrip`, `restoreTrip`, `load(storage, knownIds)`, `save(storage, trips)`, `countdown(t, today)`, `nextTrip(trips, today)`, `progress(t)`, `duration`, `stepNights`, `lodging`, `defaultChecklist`, `checklistFor`.
- Les données sont au format `version:1`.

**Ce qui manque.** Les écritures passent par `persist()`, une fonction interne à `trips.js`. Aucune fonction publique ne crée de voyage ni n'y ajoute d'étape sans ouvrir une fenêtre. Aucun événement n'est émis : `persist()` appelle seulement `renderProfile()` d'`app.js` et `OceanNoteApp.reussite('voyage', …)`. Enfin, `trips.js` insère lui-même `.home-trip-link` après `.hero-cta` (ligne 351), ce qui est contraire à la règle « un seul propriétaire de l'accueil ».

### Demande

| Signature *(demandée)* | Rend | Erreurs |
|---|---|---|
| `OceanTrips.get(id)` | une copie du voyage, ou `null` | identifiant inconnu : `null` |
| `OceanTrips.create({name, destination?, start?, end?}, spotIds?)` | `{ok:true, id}` | `{ok:false, erreur:'nom_requis'\|'dates_invalides'\|'stockage'}` |
| `OceanTrips.addStep(id, spotId)` | `{ok:true}` | `{ok:false, erreur:'introuvable'\|'spot_inconnu'\|'stockage'}` |
| `OceanTrips.reorder(id, stepIds)` | `{ok:true}` | `{ok:false, erreur:'introuvable'\|'etapes_differentes'}` |
| `OceanTrips.setDates(id, start, end)` | `{ok:true}` | `{ok:false, erreur:'dates_invalides'}` (`end` avant `start`, format autre qu'`AAAA-MM-JJ`) |
| `OceanTrips.addNote(id, {texte, spotId?, source?})` | `{ok:true, noteId}` : c'est « Ajouter ce conseil à mon voyage » | `{ok:false, erreur:'introuvable'\|'texte_vide'\|'stockage'}` |
| événement `ocean:voyage` | `{raison:'cree'\|'modifie'\|'supprime'\|'archive'\|'restaure', id, nombre}`, émis par `persist()` après chaque enregistrement réussi | jamais émis quand l'enregistrement échoue |

Les autres demandes de M2 :

- **Retrait de l'injection `.home-trip-link`** dans `trips.js`. L'accueil (lot A) pose son propre lien dans `home-feed.js`.
- **Format `version:2`**, avec lecture tolérante de la `version:1` : un voyage existant n'est jamais perdu.
- **Règle de conflit** : la dernière modification gagne, et l'autre va dans l'historique.
- **Aucune fenêtre n'est ouverte** par ces fonctions : elles écrivent et rendent un résultat. Les fenêtres actuelles (`fromSpot`, l'éditeur) restent pour l'écran d'aujourd'hui.

Exemple :

```js
const r = OceanTrips.create({ name: 'Bali en mai', start: '2027-05-02', end: '2027-05-16' }, ['uluwatu']);
if (r.ok) OceanTrips.addNote(r.id, { texte: 'Le parking du nord est gratuit avant 9 h.', spotId: 'uluwatu', source: 'carnet' });
```

### En attendant

`voyages-ecran.js` (lot G, posé vide par le lot 0a) n'utilise que `count`, `list`, `openTrip`, `fromSpot`, `route`, ainsi que les fonctions pures de `TripModel` pour l'affichage (`countdown`, `nextTrip`, `progress`). L'historique est masqué. Le bouton « Ajouter ce conseil à mon voyage » est absent.

Pour l'événement : `trips.js` émet lui-même `ocean:voyage {raison, id, nombre}` (§ 1). **Fait le 8 décembre** (fusion 028a7c70) : le relais provisoire d'`app.js` (`annoncerVoyages`, `{nombre}` seul) est retiré.

---

## M3. Récits : `OceanRecits` (lots F, D, H)

### Existe

**Sur la branche tribu.** `session-retour.js` : « Raconte ta session », un retour privé rangé dans la session du carnet, avec une file d'envoi de 5. `spot-retours.js` expose `window.OceanSpotRetours = {mountSpot, ouvrirPasseport, ouvrirMonProfil, demonter, lecture}`. Les routes du serveur sont décrites dans `RETOURS-CONTRAT.md`, §§ 3 à 5 :

- `GET /retours/etat`, `GET /retours?spot=`, `POST /retours` ;
- `POST /retours/retirer` ;
- `POST /retours/signaler` (`{retour, motif, precision?}`, motifs `danger`, `faux`, `insulte`, `perso`, `pub`, `autre`) ;
- `POST /blocages` (`{retour}`).

**Sur la branche interface.** Il n'y a que les modèles purs `session-retour-model.js` et `spot-retours-model.js`. `OceanSessionRetourModel.issue(status, body)` rend `{etat:'envoye'|'file'|'prive'|'refuse', raison}`.

### Demande : une façade unique, `window.OceanRecits` *(demandée)*

| Signature | Rend | Erreurs et cas limites |
|---|---|---|
| `etat()` | `'ferme'` ou `'ouvert'`, lu de façon synchrone (la dernière réponse de `GET /retours/etat`, gardée en mémoire) | rien encore lu, ou serveur injoignable : `'ferme'` |
| `garder(recit)` | `{ok:true, id}`. Le récit est gardé en local, « Moi seul », même hors ligne | `{ok:false, erreur:'champ_invalide'\|'stockage'}` |
| `envoyer(recit)` | `Promise<{etat:'envoye'\|'file'\|'prive'\|'refuse', raison?}>`. C'est la forme de `OceanSessionRetourModel.issue` | fermé : `{etat:'prive', raison:'retours_fermes'}` ; hors ligne : `{etat:'file', raison:'reseau'}` |
| `liste(spot)` | `Promise<{etat:'ferme'}\|{etat:'vide'}\|{etat:'plein', recits}>` | jamais une liste vide présentée comme réelle |
| `signaler(id, motif, precision?)` | `Promise<{ok}>` | motif hors liste : `{ok:false, erreur:'champ_invalide'}` |
| `masquer(auteurOuRecitId)` | `Promise<{ok}>` : masque sur l'appareil tout de suite, puis l'envoie quand le compte est connecté | `404` : `{ok:false, erreur:'introuvable'}` |

Format de `recit`, celui de `POST /retours` (§ 4 de `RETOURS-CONTRAT.md`) : `{id:'r_…', spot, date, moment, activite, niveau, choix, note, ressenti, points, alertes, signe, conseil}`.

```js
const r = OceanRecits.garder({ id: 'r_8f2c41d09a7b4e6f', spot: 'hossegor', date: '2026-11-24', moment: 'matin', activite: 'surf',
  niveau: 'intermediaire', choix: { taille: 'epaule' }, note: 4, ressenti: 'cordes', points: [], alertes: [], signe: false, conseil: null });
if (OceanRecits.etat() === 'ouvert') OceanRecits.envoyer(recit).then(montrerIssue);
```

### En attendant : le bouchon local `raconter-local.js` (lot F, posé vide par le lot 0a)

- `etat()` rend `'ferme'`.
- `garder()` écrit dans `localStorage`, à la clé `ob_recits_v1`.
- `envoyer`, `liste`, `signaler` et `masquer` ne font rien. Ils rendent `{etat:'prive', raison:'retours_fermes'}`, `{etat:'ferme'}` ou `{ok:false, erreur:'retours_fermes'}`, et l'écran le dit.

La file d'envoi `OBKit.envois` (lot 0b) n'a **aucun traitement** enregistré pour `'recit'` sur la branche interface. C'est le moteur qui branchera `OBKit.envois.traiter('recit', fn)`. Les critères 14★, 23, 24 et 25★ ne se valident qu'après la fusion de la branche tribu (§ 9.3).

---

## M4. Verdicts de tous les spots : route du Worker (lots B, C, A)

### Existe

Rien côté serveur. Les verdicts sont calculés sur l'appareil (`spot-verdict.js`, `SpotWeatherModel`) à partir d'Open-Meteo, spot par spot, avec un cache et une pause (`meteoCached`, `meteoPauseUntil` dans `app.js`).

### Demande *(route demandée)*

`GET /api/v1/verdicts?ids=a,b,c` ou `GET /api/v1/verdicts` (tous), servie en cache (`cache-control: public, max-age=3600`), recalculée chaque heure :

```json
{ "genere": 1765180800000, "valideJusqua": 1765184400000,
  "verdicts": { "uluwatu": { "v": "bon", "sport": "surf", "niveau": "expert", "houleM": 1.4, "ventKmh": 12, "creneau": "10 h à 13 h", "danger": 3, "source": "Open-Meteo", "at": 1765180800000 } } }
```

- `v` vaut `"bon"`, `"possible"`, `"non"` ou `null` (pas de calcul pour ce sport ou ce niveau). C'est le vocabulaire de `OceanVerdict` (`spot-verdict.js`), et le serveur reprend les mêmes règles. Un verdict de serveur n'est **jamais plus rassurant** que celui calculé sur l'appareil quand les deux existent.
- Erreurs : `503 verdicts_indisponibles` ; un spot inconnu est absent de `verdicts`, sans erreur. Une réponse de plus de 3 heures est lue comme absente.

### En attendant

La règle des **24 spots visibles** (§ 7.2) s'applique : l'interface calcule le verdict seulement pour les spots à l'écran, 24 au plus. Sur la carte, aucun anneau n'apparaît sans verdict calculé.

---

## M5. Pépites, « Merci », Gardien du spot, membre fondateur (lots A, D, F, H)

### Existe

**Côté serveur**, sur la branche tribu, `TRIBU-CONTRAT.md` partie B. Tout y est **FERMÉ** (`PEPITES_OUVERTES = "0"`) :
- `GET /pepites/etat` et `GET /pepites?spot=ID` (`{spot, ouvert, pepites, secrets, gardien}`) ;
- `POST /pepites/merci` ;
- `GET /pepites/position`, à la demande seulement ;
- le Gardien est rendu dans `GET /pepites?spot=` (`gardien:{pseudo, mercis}`, ou `null` sous 5 « Merci »), dans `synthese.gardien` et dans `GET /profil?pseudo=` (`gardien:[…]`) ;
- le badge « Membre fondateur » est `auteur.fondateur` dans `GET /retours`, et `fondateur` dans le profil.

**Modèle pur**, identique sur les deux branches, `OceanPepitesModel` :
- `lireEtat`, `lireListe` ;
- `vueSpot(lect, o)`, qui rend `{etat:'ferme'|'spot_ferme'|'vide'|'plein', titres, pepites, secrets, gardien, invitations}` ;
- `vuePepite`, `vueSecret`, `prudence`, `rappelVisibilite`, `corpsMerci`, `corpsSignalement`.

Règle absolue : une pépite publique n'a **qu'une distance au spot** (« 4 km »). Elle n'est jamais un point sur une carte. Un secret se dessine comme un **cercle** (la zone floue), jamais comme un point.

### Demande

**Une lecture du voisinage**, `GET /api/v1/pepites/pres?lat=…&lon=…&rayon=…` *(route demandée, pour l'accueil et la carte)* :
- Elle contredit la règle 13 de `TRIBU-CONTRAT.md` (« aucune route par carte ou par rectangle »). Il faut donc soit un **accord explicite de Thomas**, soit renoncer.
- **Décidé (8 déc., accord du moteur) : on renonce à la lecture par position.** Seule la lecture par liste de spots est retenue ; elle respecte la règle 13.
- Proposition qui reste dans la règle : une lecture par **liste de spots**, `GET /pepites?spots=a,b,c` (10 au plus). Elle rend seulement les pépites publiques, sans position ni zone : catégorie, texte, photo validée, `distanceKm`, spot.
- Les « Merci » reçus se lisent par `GET /retours/miens` et `GET /pepites/miennes` (`mercis`). Il manque un total `GET /profil/moi` → `mercisRecus` *(demandé)* pour le Profil (lot H).

### En attendant

Les blocs sont **absents** : aucun emplacement réservé qui resterait vide, aucun « 0 », aucune invitation à un service fermé. L'interface appelle `OceanPepitesModel.vueSpot` seulement quand le service répond `ouvert:true`.

---

## M6. Habillage des feuilles du moteur avec les jetons `--ob-*` (lot F)

### Existe

`community.css` (branche interface), plus `spot-retours.css` et `session-retour.css` (branche tribu) utilisent encore les anciens jetons `--t-*` et des couleurs en dur.

### Demande

Le moteur passe ces trois feuilles aux jetons `--ob-*` de `activity-theme.css` (`DIRECTION.md` § 2.2) et y pose le marqueur `/* @creme-tokens */`, ce qui les fait contrôler par `tests/cream-tokens.test.js`. Les jetons existent depuis le lot 0a, en jour, en nuit et dans `.ob-immersion` ; les alias `--t-*` y renvoient. Correspondance utile :

| Ancien | Nouveau |
|---|---|
| `--t-page` | `--ob-fond` (`--ob-fond-page` pour le dégradé de page) |
| `--t-card` | `--ob-carte` |
| `--t-ink` | `--ob-encre` |
| `--t-ink2` | `--ob-encre-2` |
| `--t-line` | `--ob-ligne` |
| `--t-cta` | `--ob-corail` |
| `--t-cta-ink` | `--ob-sur-corail` |

Les titres passent en Fraunces (`--ob-titre`), le texte en Figtree (`--ob-texte`), et les tailles se règlent par `--ob-fs-*` (`ob-type.css`).

### En attendant

L'interface fournit les jetons et n'écrit dans aucune de ces feuilles. Si un écart de rendu apparaît, il est noté pour le moteur, pas corrigé par copie locale.

---

## Validation

| Demande | État |
|---|---|
| M1 à M6 | proposées le 8 déc. 2026, **à valider par la session moteur** |
| M5, lecture du voisinage | tranché : lecture par liste de spots `GET /pepites?spots=…`, aucune lecture par position (règle 13 respectée) |
| § 1 (`OceanApp`, événements) | livré par le lot 0a ; testé dans `tests/decoupage-lot0a.test.js` |
