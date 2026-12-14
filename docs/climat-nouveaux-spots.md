# Climat et accès d'un lot de nouveaux spots

Étape 4 de « Ajouter un lot de spots » (`docs/catalog-maintenance.md`) : remplir `data/climate.json` et `data/access.json` pour les seuls nouveaux spots, sans changer un octet des autres fiches.

Sources ouvertes, sans compte ni clé : NASA POWER, NOAA OISST, WaveWatch III (PacIOOS), ERA5 (Open-Meteo), OurAirports, mledoze/countries, table ISO 639-3 (SIL). Seules les coordonnées partent vers ces services ; l'agent utilisateur est `spot-climate-fetch/1.0`.

Il faut `python3` avec `numpy` et `netCDF4` (lecture des normales NOAA), et `node` seulement si la liste est un lot `.cjs`.

## Commandes, dans l'ordre

Le lot est déjà dans `data/catalog.json` (étape 1 : `node scripts/add-spots.cjs …`). Le dossier de cache est hors du dépôt et se garde d'un lot à l'autre.

```sh
CACHE=~/Documents/OceanBuddy-travail-en-cours/climat-cache/lots

# 1. Télécharger pour les fiches du catalogue qui n'ont pas encore de climat ou d'accès
python3 scripts/fetch-climate.py "$CACHE" --spots manquants:climate
python3 scripts/fetch-access.py  "$CACHE" --spots manquants:access

# 2. Calculer à blanc et lire le résultat (rien n'est écrit dans le dépôt)
python3 scripts/build-climate.py "$CACHE" --only manquants:climate --out "$CACHE/climat-lot.json"
python3 scripts/build-access.py  "$CACHE" --only manquants:access  --out "$CACHE/acces-lot.json"

# 3. Fusionner dans le dépôt
python3 scripts/build-climate.py "$CACHE" --only manquants:climate --merge
python3 scripts/build-access.py  "$CACHE" --only manquants:access  --merge

# 4. Ce qui dépend du climat, après les carnets (étape 5 de catalog-maintenance.md)
node scripts/build-seasons.cjs
python3 scripts/build-home-ambient.py
node --test tests/spot-data-model.test.js tests/seasons.test.js tests/saisons-mains-c1.test.js \
  tests/accueil-v2.test.js tests/onglet-pays.test.js tests/home-ambient-lcp.test.js tests/wildlife-render.test.js
```

À l'étape 2, chaque spot a sa ligne : `air oui`, la distance de la maille de mer, la source des vagues. Un spot « sea » marqué `vagues aucune` n'a ni maille WaveWatch III ni valeur ERA5 : c'est permis (138 fiches sont dans ce cas), mais à regarder.

Après l'étape 3, `git status` ne doit montrer que `data/climate.json`, `data/access.json`, `assets/data/spot-climate.js`, `assets/data/spot-climate-lite.js`, `assets/data/spot-access.js` et `spot-data.js` (empreintes `?v=`).

Autres façons de donner la liste (`--spots` et `--only`) : un fichier `.json` d'identifiants ou d'objets `{"id","lat","lon","waterType","country"}`, un lot `data/new-spots-<édition>-<lot>.cjs`, `edition:catalogue-2026-12`, ou `id1,id2`. Les étapes 1 et 2 marchent donc avant l'ajout au catalogue ; la fusion refuse un spot qui n'y est pas. Une fiche du catalogue prend toujours ses coordonnées dans le catalogue.

Durées mesurées le 14 décembre 2026 : NASA POWER 3 à 5 s par spot ; normales NOAA 46 Mo, une fois ; WaveWatch III deux cartes de 9 Mo, une fois, puis 30 s à une minute par boîte (les spots voisins partagent une boîte) ; ERA5 trois requêtes par spot ; fuseau une requête par spot.

## Ce que font les scripts

| Script | Rôle |
| --- | --- |
| `scripts/fetch-climate.py` | Remplit le cache lu par `build-climate.py` : `power/<id>.json`, `sst.mon.ltm.1991-2020.nc`, `ww3_mask.json`, `ww3_plan.json`, `ww3/box_*.csv`, `era5/<id>.json`. |
| `scripts/fetch-access.py` | Remplit le cache lu par `build-access.py` : `airports.csv`, `mledoze.json`, `iso-639-3.tab`, `tz.json`. |
| `scripts/build-climate.py --only <liste> --merge` | Calcule les spots de la liste avec les fonctions du calcul complet et les ajoute à la fin de `data/climate.json`, puis régénère les deux vues et leurs empreintes. |
| `scripts/build-access.py --only <liste> --merge` | Même chose pour `data/access.json` et `assets/data/spot-access.js`. Un pays déjà présent n'est pas recalculé. |
| `… --only <liste> --out <fichier>` | Calcul à part, sans toucher au dépôt. |
| `scripts/compare-lot.py climate\|access <fichier>` | Compare un calcul à part avec les fiches du dépôt, champ par champ. |
| `scripts/lot_outils.py` | Lecture des listes de spots et téléchargements polis (une requête à la fois, pause, `Retry-After`). |

Garde-fous de la fusion. Une fiche déjà présente est laissée telle quelle (`--replace` la recalcule, pour les seuls identifiants de la liste). Chaque fiche existante est comparée octet pour octet avant l'écriture et le début du fichier doit être inchangé. Rien n'est écrit si un spot de la liste n'a pas de cache NASA POWER, pas de température de mer, pas de fuseau, pas de pays, ou si sa boîte WaveWatch III manque.

Arrêt et reprise. Rien de ce qui est en cache n'est redemandé. Un service qui refuse encore après plusieurs attentes arrête le script avec le code 2 : relancer la même commande reprend où il en était. Un spot dont les coordonnées ont changé est redemandé.

## Vagues : trois méthodes ont servi, le défaut reprend celle d'octobre

| Fiches du dépôt | Source réelle | Options qui les redonnent |
| --- | --- | --- |
| 287 fiches `ww3` (octobre 2026) | WaveWatch III global de PacIOOS, maille en mer la plus proche (60 km au plus), un relevé toutes les 72 h du 2 janvier 2017 au 29 décembre 2025 | `--waves auto` (défaut) |
| 86 fiches `era5` 2022-2024 (mers fermées, octobre) | ERA5, `models=era5_ocean`, jours 8 à 21 de chaque mois | `--waves auto` (défaut) |
| 166 fiches `era5` 2023-2024 (octobre) | même chose sur deux ans, pour des spots qui avaient pourtant une maille WaveWatch III | `--waves era5 --era5-years 2023-2024` |
| 45 fiches `era5` 2023-2024 (novembre, « Noël au soleil ») | pas ERA5 : modèle par défaut d'Open-Meteo (MFWAM de Météo-France, maille côtière de 8 km), mois entiers, sans période | `--waves era5 --era5-model best_match --era5-years 2023-2024 --era5-days all` |

Pour un nouveau lot, garder le défaut : neuf ans de WaveWatch III au large quand une maille existe, ERA5 sur trois ans sinon, tous deux avec la période de la houle. La méthode de novembre donne des hauteurs plus basses (maille côtière abritée : 1,35 m en janvier à Agadir, contre 2,2 m à Anchor Point en ERA5) et laisse la période vide : la fiche affiche alors « période moyenne – s » et la note de surf perd son critère de période. Elle n'est gardée que pour reproduire ces 45 fiches.

Conséquence à connaître : deux spots voisins peuvent afficher des houles différentes parce qu'ils n'ont pas la même source.

## Les autres données dérivées

| Script | À relancer après un lot ? | Cache externe ? | Si la donnée manque |
| --- | --- | --- | --- |
| `build-climate.py`, `build-access.py` | Oui (ci-dessus). | Oui, le dossier de cache. | Sans climat, la fiche dit « Les normales climatiques de ce spot ne sont pas encore disponibles » et le planificateur par mois n'a rien pour ce spot. Sans accès, le bloc « Y aller » est caché. **`tests/spot-data-model.test.js` échoue dès que `climate.json` couvre moins de 95 % du catalogue** : avec 774 fiches de climat, à partir du 41ᵉ spot ajouté sans climat. |
| `build-seasons.cjs` (qui appelle `build-seasons-prudent.cjs`) | Oui, après la fusion du climat et après les carnets (`spot-guides.json`). | Non. | `tests/seasons.test.js` exige que `data/seasons.json` soit exactement la sortie du générateur : sans relance, il échoue dès qu'un nouveau spot a un mois. Un spot sans mois sort seulement du filtre « En saison ». |
| `build-home-ambient.py` | Oui : il lit le catalogue, le climat et les saisons (pays du mois, vent). | Non. | L'accueil garde l'ancienne sélection. |
| `build-spot-extras.cjs` | Non. Il ne lit que le dossier de collecte OpenStreetMap. | Oui, `~/Projects/Ocean-Buddy-orga-docs/donnees-spots` ; sans lui, `data/spot-extras.json` est repris tel quel. | 74 spots sur 774 ont des lieux « Sur place » ; les autres n'ont pas le bloc. Aucun test ne demande de couverture. |
| `build-wildlife.py` | Non, et surtout pas avec un cache partiel : il reconstruit tout le fichier depuis les seuls spots du cache et effacerait la faune des 722 spots qui en ont. | Oui (iNaturalist, WoRMS, OBIS), et `fetch-wildlife.py` est perdu. | Le bloc « Observé ici » est caché et le repli « Pour identifier… » reste. Aucun test ne demande de couverture. C'est l'état des 46 spots de novembre. |
| `build-sst-atlas.py` | Non : carte mondiale de la température de l'eau, indépendante des spots. | Le même `sst.mon.ltm.1991-2020.nc`. | Sans objet. |

Faune des nouveaux spots : le plus simple est de la laisser absente, comme en novembre. La remettre demande de réécrire `fetch-wildlife.py` (espèces observées autour du spot dans iNaturalist, rayon de 12 km porté à 30 km quand il y a peu d'espèces ; fiches des espèces ; milieu WoRMS ; mois des espèces phares ; compte OBIS) et d'ajouter `--only … --merge` à `build-wildlife.py`. Ce calcul ne pourra pas être vérifié à l'identique comme le climat : iNaturalist change chaque jour.

## Contrôle de l'outillage (14 décembre 2026)

36 spots existants (mer avec WaveWatch III, mer avec ERA5 des trois sortes, lacs, rivières, hémisphère sud, îles du Pacifique) ont été retéléchargés dans un cache neuf et recalculés.

- Climat : 9 180 valeurs comparées. Température, pluie, soleil, vent, humidité, altitude, mer et vagues sont identiques pour les 36 spots. Seul écart : `air.wdir` (direction du vent dominant), 98 mois sur 276, et seulement sur les fiches calculées le 5 octobre 2026 (21 des 23 testées). Les 13 fiches calculées le 29 octobre ou le 4 novembre sont identiques en tout, alors que trois d'entre elles (Le Prévent, Les Estagnots, Santocha) sont dans la même maille NASA POWER qu'Hossegor, fiche du 5 octobre : les données de direction du vent lues le 5 octobre n'étaient pas celles que NASA POWER sert aujourd'hui (cause non retrouvée, le script de téléchargement d'alors est perdu).
- Accès : 695 valeurs comparées, fuseaux et pays identiques, 2 écarts d'aéroports dus aux mises à jour d'OurAirports (un aéroport reclassé, une distance d'un kilomètre). Sur les 774 fiches, le fichier OurAirports du jour en change 35.
- Fusion : dans une copie du dépôt, les trois dernières fiches ont été retirées de `climate.json` et `access.json`, retéléchargées puis fusionnées : les six fichiers écrits sont identiques à ceux du dépôt, octet pour octet.

Pour refaire le contrôle (le cache `validation` est gardé) :

```sh
V=~/Documents/OceanBuddy-travail-en-cours/climat-cache
python3 scripts/build-climate.py "$V/validation" --only "$V/validation-listes/tous.json" --out "$V/validation/climat-recalcul.json"
python3 scripts/compare-lot.py climate "$V/validation/climat-recalcul.json"
python3 scripts/build-access.py "$V/validation" --only "$V/validation-listes/tous.json" --out "$V/validation/acces-recalcul.json"
python3 scripts/compare-lot.py access "$V/validation/acces-recalcul.json"
```

Deux corrections faites au passage dans `build-access.py` : « Saint-Martin » donnait le code de Sint Maarten (SX) au lieu de la partie française (MF, celle des fiches du dépôt) ; sans le paquet `pycountry`, les langues sortaient en codes à trois lettres (`ara` au lieu de `ar`), d'où la table `iso-639-3.tab`.
