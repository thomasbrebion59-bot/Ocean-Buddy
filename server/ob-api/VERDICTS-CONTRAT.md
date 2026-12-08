# Verdicts de tous les spots : contrat de route (ob-api)

**8 décembre 2026.** Répond à la partie M4 de `docs/interface/CONTRAT-MOTEUR.md`. Code : `src/verdicts.js`. Tests : `tests/contrat-m4.test.mjs`.

**FERMÉ PAR DÉFAUT.** Rien n'est déployé ni ouvert sans l'accord écrit de Thomas.

## 1. Interrupteur et mise en service

| Réglage | Où | Effet |
|---|---|---|
| `VERDICTS_OUVERTS` | `wrangler.toml [vars]`, livré à `"0"` | Seul `"1"` exactement ouvre la route **et** la tâche horaire. Toute autre valeur : `503 verdicts_fermes`, et la tâche ne fait rien (aucun appel à Open-Meteo, aucune écriture). |
| `VERDICTS_KV` | liaison KV, **commentée** dans `wrangler.toml` | Sans elle : `503 verdicts_indisponibles`, tâche sans effet. À créer avec `npx wrangler kv namespace create ob-verdicts`. |
| `VERDICTS_SPOTS_PAR_HEURE` | `wrangler.toml [vars]`, `"100"` | Spots rafraîchis à chaque heure, d'abord ceux sans relevé, puis les plus anciens. |
| `OPEN_METEO_CLE` | secret, facultatif | Clé de l'offre payante d'Open-Meteo : les demandes passent alors par `customer-api` et `customer-marine-api`. Jamais journalisée. |

Ordre de mise en service : créer le KV, décommenter la liaison avec son `id`, choisir le débit (voir § 4), puis passer `VERDICTS_OUVERTS` à `"1"` avec l'accord écrit de Thomas.

## 2. Route

`GET /api/v1/verdicts` (tous les spots) ou `GET /api/v1/verdicts?ids=a,b,c`, avec en option `&sport=surf&niveau=debutant`.

- Sans compte, sans cookie, aucune donnée personnelle lue ni écrite. Limite par IP commune à tout le Worker (300 requêtes par 5 min).
- `ids` : 200 au plus (au-delà : `400 trop_de_spots`). Un id mal formé est ignoré, un spot inconnu est absent de `verdicts`, sans erreur. `?ids=` vide rend `verdicts: {}`.
- `sport` : une activité du catalogue. Si le spot ne la propose pas, ou sans `sport`, c'est sa première activité, comme la fiche (`detailAct`).
- `niveau` : `debutant`, `intermediaire` ou `expert`. Toute autre valeur vaut « pas de niveau » (alors `v: null` pour le surf, comme l'appareil).
- En-tête `cache-control: public, max-age=N`, où N est le temps restant jusqu'à `valideJusqua` (3 600 s au plus, 60 s au moins).

Réponse 200 :

```json
{ "ouvert": true, "genere": 1765184400000, "valideJusqua": 1765188000000,
  "verdicts": { "hossegor": { "v": "bon", "sport": "surf", "niveau": "intermediaire", "houleM": 0.9, "ventKmh": 8,
    "creneau": "9 h à 12 h", "danger": 4, "source": "Open-Meteo", "at": 1765184400000,
    "jour": "today", "heures": [9, 12], "eauC": 15 } } }
```

| Champ | Sens |
|---|---|
| `v` | `"bon"`, `"possible"`, `"non"` ou `null` (pas de calcul pour ce sport ou ce niveau, ou prévision incomplète). Vocabulaire de `OceanVerdict`. |
| `houleM`, `ventKmh` | Valeurs du moment au relevé (`null` si inconnues ; houle toujours `null` sur un plan d'eau). |
| `creneau` | Heures du spot, en français (`"10 h à 13 h"`, `"10 h"`), ou `null`. |
| `danger` | Jauge de la fiche (`dangerGauge` d'app.js), 0 à 4, `null` = non évalué (jamais « sans danger »). |
| `at` | Heure du relevé Open-Meteo de ce spot (ms). |
| *ajout* `jour` | `"today"` ou `"tomorrow"` (le soir, le créneau de demain), `null` sans verdict. |
| *ajout* `heures` | `[début, fin]` en chiffres, pour écrire le créneau dans la langue de l'app ; `null` sans créneau. |
| *ajout* `eauC` | Eau du moment, arrondie, `null` sur un plan d'eau ou si inconnue. |
| *ajout* `demain` | Seulement si `v = "non"` aujourd'hui et qu'un créneau existe demain : `{ v: "bon"\|"possible", creneau, heures }` (comme `entrée.next`). |

Erreurs (`{"error":"code"}`, `cache-control: no-store`) :

| Statut | Code | Sens |
|---|---|---|
| 503 | `verdicts_fermes` | Interrupteur fermé : l'interface n'affiche rien du serveur. |
| 503 | `verdicts_indisponibles` | Pas de KV, rien de calculé, ou dernier calcul de plus de 3 h. |
| 400 | `trop_de_spots` | Plus de 200 ids. |
| 429 | `rate_limited` | Limite par IP (en-tête `retry-after`). |

## 3. Calcul : aucune règle nouvelle

- Demandes à Open-Meteo : `OceanVerdict.urls` (`spot-verdict.js`), les mêmes que l'appareil, par lots de `OceanVerdict.LOT` (10) lieux, mer et plans d'eau séparés.
- Verdict : `OceanVerdict.compute`, le calcul de l'appareil (`SpotWeatherModel.bestSlot` puis `SpotFitModel.slotSummary`), pour chaque activité du spot et chaque niveau. Le serveur n'est donc **jamais plus rassurant** que l'appareil pour les mêmes données.
- Fiche des spots : `src/verdicts-spots.js`, produit par `node server/ob-api/scripts/build-verdicts-spots.mjs` depuis `data/catalog.json` et `app.js` (activités de `spotSports`, `isInland`, et la fonction `dangerGauge` elle-même, exécutée et non recopiée). À relancer après chaque changement du catalogue ; le test le vérifie.
- Prudence :
  - un spot dont le relevé a plus de 3 h est absent ;
  - un créneau déjà terminé (fin réelle dépassée) rend le spot absent, plutôt qu'un vieux « Bon » ;
  - en mer, sans réponse marine, l'ancien relevé est gardé, jamais remplacé par un relevé partiel ;
  - sur un refus 429 ou 503 d'Open-Meteo, la tâche s'arrête jusqu'à l'heure suivante.

## 4. Tâche horaire et coûts

- Cron `7 * * * *` (`CRON_VERDICTS`). La tâche de la nuit (`17 3 * * *`) ne tourne jamais à cette occasion, et inversement.
- KV : une seule clé (`verdicts:v1`), une écriture par heure au plus (24 par jour ; offre gratuite : 1 000). Lecture avec `cacheTtl` de 300 s.
- Open-Meteo : un spot de mer coûte 2 appels, un plan d'eau 1. Avec 100 spots par heure, environ 4 800 appels par jour, et chaque spot est rafraîchi toutes les 8 h environ, donc **environ 300 spots sur 774 servis à un instant donné** (règle des 3 h). Pour couvrir les 774 spots, il faut 260 spots par heure, soit environ 12 500 appels par jour. C'est au-delà de l'offre gratuite (10 000 par jour, usage non commercial) : il faut `OPEN_METEO_CLE`. Les adresses IP de sortie de Cloudflare sont partagées, donc l'offre gratuite peut refuser plus tôt.
- Temps de calcul : chaque heure, environ 8 calculs par spot rafraîchi. Sur l'offre gratuite des Workers (10 ms de calcul), 100 spots par heure risquent de dépasser. Il faut mesurer avant d'ouvrir, et baisser `VERDICTS_SPOTS_PAR_HEURE` ou passer à l'offre payante.
- Journal : `{evt:"verdicts", status:"ok"|"pause"|"sans_kv"|"erreur", spots, appels}`. Jamais d'adresse, de clé ni de position.
