# Faune « Observé ici » d'un lot de nouveaux spots

Suite de l'étape 4 de « Ajouter un lot de spots » (`docs/catalog-maintenance.md`) : remplir `data/wildlife.json` pour les seuls nouveaux spots, sans changer un octet des fiches et des espèces déjà là.

Sources ouvertes, sans compte ni clé : iNaturalist (observations de niveau « recherche »), WoRMS (milieu de chaque espèce), OBIS (nombre d'espèces marines recensées). Seuls les coordonnées, des identifiants d'espèces et des noms scientifiques partent vers ces services ; l'agent utilisateur est générique et les requêtes partent une à la fois (`scripts/lot_outils.py`).

Il faut `python3` (bibliothèque standard seulement), et `node` seulement si la liste est un lot `.cjs`.

## Commandes, dans l'ordre

Le lot est déjà dans `data/catalog.json`. Le dossier de cache est hors du dépôt et se garde d'un lot à l'autre (les fiches d'espèces et les milieux WoRMS resservent).

```sh
CACHE=~/Documents/OceanBuddy-travail-en-cours/faune-cache/lots

# 1. Télécharger pour les fiches du catalogue qui n'ont pas encore de faune
python3 scripts/fetch-wildlife.py "$CACHE" --spots manquants:wildlife

# 2. Calculer à blanc et lire le résultat (rien n'est écrit dans le dépôt)
python3 scripts/build-wildlife.py "$CACHE" --only manquants:wildlife --out "$CACHE/faune-lot.json"

# 3. Fusionner dans le dépôt
python3 scripts/build-wildlife.py "$CACHE" --only manquants:wildlife --merge

# 4. Contrôler
node --test tests/wildlife-lot.test.js tests/wildlife-render.test.js tests/spot-data-model.test.js
```

À l'étape 2, chaque spot a sa ligne : espèces affichées, espèces observées, rayon, compte OBIS, espèces avec relevés par mois. Un spot où moins de trois espèces ont été observées n'a pas de fiche de faune (le bloc « Observé ici » reste caché et le repli « Pour identifier… » s'affiche) : il est nommé à part, et il reste donc dans `manquants:wildlife` aux lots suivants, ce qui est sans effet.

Après l'étape 3, `git status` ne doit montrer que `data/wildlife.json`, `assets/data/spot-wildlife.js` et `spot-data.js` (empreinte `?v=` de la vue). Lancer ensuite `python3 scripts/version-assets.py`, qui met à jour l'adresse de `spot-data.js` dans `index.html`. Si un générateur de fiches découpées existe dans le dépôt (`scripts/build-spot-shards.cjs`), le relancer après cette étape.

Autres façons de donner la liste (`--spots` et `--only`) : un fichier `.json`, un lot `data/new-spots-<édition>-<lot>.cjs`, `edition:catalogue-2026-12`, ou `id1,id2`.

Durée mesurée le 14 décembre 2026 : six minutes pour 36 spots dont les espèces étaient déjà en cache ; 43 minutes et 936 requêtes pour 151 spots nouveaux (une requête à la fois, avec les pauses demandées par les services).

## Ce que font les scripts

| Script | Rôle |
| --- | --- |
| `scripts/fetch-wildlife.py` | Remplit le cache lu par `build-wildlife.py` : `inat/sc_<id>.json` (relevé du spot), `inat/taxa_en.json` (fiches des espèces), `inat/worms.json` (milieux), `inat/hist.json` (observations par mois), `obis/<id>.json`. Rien de ce qui est en cache n'est redemandé. |
| `scripts/build-wildlife.py <cache> --only <liste> --merge` | Calcule les spots de la liste avec les fonctions du calcul complet et les ajoute à la fin de `data/wildlife.json`, puis régénère la vue et son empreinte. |
| `… --only <liste> --out <fichier>` | Calcul à part, sans toucher au dépôt. |
| `scripts/build-wildlife.py <cache>` (sans `--only`) | Reconstruit tout. **À ne lancer qu'avec un cache complet** : un spot absent du cache perd sa faune. Le cache d'octobre 2026 n'existe plus ; ce mode ne sert donc plus tel quel. |
| `scripts/compare-lot.py wildlife <fichier>` | Compare un calcul à part avec les fiches du dépôt : rayon, espèces communes, comptes, relevés par mois, OBIS, puis noms, statut et photo des espèces. |

Garde-fous de la fusion. Une fiche déjà présente est laissée telle quelle (`--replace` la recalcule, pour les seuls identifiants de la liste). Une espèce déjà décrite garde son nom, son statut et sa photo, même si le cache en propose d'autres. Avant l'écriture, chaque fiche et chaque espèce existante est comparée octet pour octet, l'ordre est contrôlé, et le début du fichier doit être repris tel quel ; au moindre écart rien n'est écrit. La fusion est refusée si un spot de la liste n'a pas de relevé dans le cache, si un spot en mer n'a pas de compte OBIS, ou si `data/wildlife.json` n'est plus dans la forme compacte écrite par le script.

Arrêt et reprise. Un service qui refuse encore après plusieurs attentes arrête le téléchargement avec le code 2 : relancer la même commande reprend où il en était.

## Réglages du téléchargement

Le script de téléchargement d'octobre 2026 n'avait pas été gardé. Ses réglages ont été retrouvés à partir des 722 fiches et des 2 700 espèces publiées, puis contrôlés (section suivante).

- **Groupes demandés à iNaturalist** : poissons osseux, requins et raies, cétacés, phoques, otaries, morses, siréniens, tortues marines, manchots, fous, alcidés, céphalopodes, nudibranches, bivalves, décapodes, cnidaires, échinodermes, éponges (`GROUPS` dans `fetch-wildlife.py`).
- **Rayon** : 12 km ; 30 km quand moins de 15 espèces ont été observées à 12 km. `n` est le nombre d'espèces observées dans ce rayon.
- **Liste affichée** : les 18 espèces les plus observées, après retrait des genres et du mauvais milieu (WoRMS : marin ou saumâtre pour un spot en mer, eau douce pour un lac ou une rivière ; une espèce inconnue de WoRMS est gardée).
- **Relevés par mois** : pour les trois premières espèces phares de la liste (cétacés, requins et raies, tortues marines, phoques, otaries, morses, siréniens, manchots) observées au moins 6 fois.
- **Noms** : nom français d'iNaturalist quand il existe (jamais de repli vers l'anglais), nom anglais, nom scientifique.
- **Statut UICN** : statut mondial seulement, gardé s'il vaut CR, EN, VU ou NT.
- **Photo de l'espèce** : la photo de sa fiche si elle est sous CC0, CC BY ou CC BY-SA ; sinon la première photo libre de sa galerie ; sinon la première photo libre de l'observation la mieux notée. Jamais de licence NC ou ND. Sans photo libre, l'espèce n'a pas de carte illustrée.
- **OBIS** : nombre d'espèces dans un carré de ±0,135° autour du spot (environ 30 km de côté), pour les spots en mer.

Le bloc « Observé ici » ne s'affiche que pour un spot en mer (`waterType: sea`). Les lacs et rivières ont quand même leur relevé dans le fichier, comme en octobre.

## Contrôle de l'outillage (14 décembre 2026)

iNaturalist change chaque jour : le contrôle ne peut pas être une égalité octet pour octet. Il a été fait en remontant à l'état du 5 octobre 2026 (`--avant 2026-10-05` : seules les observations créées avant cette date comptent), sur 36 fiches existantes de tous les continents, lacs et rivières compris, puis avec `compare-lot.py wildlife`.

| Mesure | Résultat |
| --- | --- |
| Fiches recalculées identiques à l'octet | 4 sur 36 |
| Rayon retrouvé (12 ou 30 km) | 32 sur 32 fiches ordinaires |
| Espèces affichées retrouvées | 516 sur 520 ; la liste entière pour 28 fiches, une espèce d'écart pour les 4 autres |
| Comptes d'observations | 448 identiques, 63 en hausse, 5 en baisse (identifications faites depuis) |
| Nombre d'espèces observées (`n`) | écart de −3 à +5 ; identique pour 14 fiches |
| Relevés par mois | 27 identiques sur 36 |
| Espèces communes (410) | nom scientifique et statut UICN 410 ; nom anglais 409 ; nom français 406 ; photo 360 |
| Compte OBIS | à 3 % près pour 17 fiches sur 26 ; les autres ont bougé dans les deux sens (jeux de données ajoutés ou retirés depuis) |

Les 50 photos différentes sont toutes des photos prises dans « l'observation la mieux notée », qui change avec les votes ; les photos de fiche et de galerie sont identiques. Sept d'entre elles sont la même image avec un crédit plus propre.

Quatre fiches sont à part, pour des raisons connues : `silfra` et `jellyfishlake` ont été reclassées en eau douce après octobre (leur liste publiée contient encore des espèces marines) ; `penon` et `budbud` font partie des spots français ajoutés le 29 octobre avec une variante du script qui n'a pas été gardée.

La fusion elle-même est contrôlée par `tests/wildlife-lot.test.js`, sur un dépôt temporaire : ajout à la fin, fiches et espèces existantes inchangées, refus d'un cache incomplet.

## Limites

- Une liste reflète ce que les gens photographient près du spot, pas ce qui y vit : la fiche le dit (« observées à moins de 12 km »).
- Les fiches déjà publiées ne sont pas rafraîchies par un lot. Les rafraîchir toutes demanderait de les retélécharger (`--spots` avec la liste voulue, puis `--merge --replace`) : à décider à part, car les comptes et quelques photos changeraient.
