# Proposer un spot : contrat du serveur (ob-api)

Demande de Thomas du 14 décembre 2026 : des membres se plaignent qu'il manque des spots (au Maroc par exemple) ; ils doivent pouvoir contribuer « un peu comme sur Wikipédia, vérifié à chaque fois ».

Une **proposition** est un spot qu'un membre signale parce qu'il manque au catalogue. L'équipe la relit. Une proposition **retenue** sert à préparer, à la main, une vraie fiche du catalogue. Ce contrat prolonge `APPORTS-CONTRAT.md`, `RETOURS-CONTRAT.md` et `TRIBU-CONTRAT.md` : ce qui n'est pas redit ici fonctionne comme pour les apports (origine et CSRF, forme des erreurs `{"error":"code"}`, journaux sans texte ni identifiant, filtre des textes, profil public, page de relecture du fondateur).

Code : `src/propositions.js`, branché dans `src/communaute-moderation.js`, `src/communaute-compte.js`, `src/index.js` et la page `src/retours-moderation-page.js`. Base : `migrations/0008_propositions_spots.sql`. Tests : `tests/ob-api-propositions.test.mjs`. Toutes les routes sont sous `https://oceanbuddy.app/api/v1`.

**État (14 déc. 2026) : écrit et testé, FERMÉ, rien n'est déployé, la migration 0008 n'est pas appliquée.**

## 0. Les règles

1. **Fermé par défaut.** `PROPOSITIONS_OUVERTES = "1"` exactement, avec `RETOURS_OUVERTS = "1"` et les migrations 0003 à 0008. Sinon : écritures `503 propositions_fermees`, `GET /propositions/etat` dit `ouvert:false`, et l'app ne montre rien.
2. **Jamais publique.** Aucune route de lecture publique, aucune liste, aucune recherche. Seul l'auteur relit ses propositions ; le fondateur les juge.
3. **Jamais ajoutée seule au catalogue.** `data/catalog.json` reste statique, sourcé, construit à la main. Le serveur n'y écrit jamais. Une proposition retenue est une piste de travail pour l'équipe, rien de plus.
4. **Qui propose.** Un compte et un profil public à jour (règles acceptées, « J'ai 15 ans ou plus »), compte non restreint.
5. **Position facultative et floue.** Arrondie à 3 décimales (un secteur d'une centaine de mètres), jamais gardée plus précise (contrainte de la base). Dans l'app, elle n'est demandée qu'au toucher de « Utiliser ma position ».
6. **Textes.** Même filtre que les apports : pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé (`422 texte_refuse` avec `raison` et `champ`).
7. **Vie privée.** Jamais de `user_id`, d'e-mail ni d'IP dans une réponse ; `GET /propositions/retenues` ne dit rien de l'auteur (ni pseudo, ni empreinte). Tout part avec le compte.
8. **Hors du connecteur des agents** (`src/mcp.js` ne lit pas cette table ; un test le vérifie). **Aucune mention d'IA.**

## 1. Réglages (`wrangler.toml`)

| Nom | Valeur livrée | Effet |
|---|---|---|
| `PROPOSITIONS_OUVERTES` | `"0"` | `"1"` exactement = ouvert (avec `RETOURS_OUVERTS = "1"`). |
| `PROPOSITIONS_BUDGET_JOUR` | `"50"` | Propositions par jour pour tout le service, puis `503 propositions_pleines`. |
| `PROPOSITIONS_FILE_MAX` | `"200"` | Propositions en attente au plus (les comptes restreints n'y comptent pas). Au-delà : `503 file_pleine`. |

## 2. Les champs (`POST /propositions`)

| Champ | Valeurs |
|---|---|
| `id` | donné par l'app : `n_` puis 16 à 32 caractères `[a-z0-9]`. Un renvoi du même `id` ne crée pas de doublon. |
| `nom` | 2 à 80 caractères. |
| `pays` | 2 à 60 caractères (texte libre). |
| `lieu` | facultatif : région ou ville, 2 à 80 caractères. |
| `position` | facultative : `{lat, lon}` (nombres, −90 à 90, −180 à 180), arrondie à 3 décimales par le serveur. |
| `activites` | 1 à 9 parmi `surf`, `bodyboard`, `windsurf`, `kitesurf`, `plongee`, `snorkeling`, `baignade`, `kayak`, `paddle` (celles du catalogue). |
| `niveau` | facultatif : `debutant`, `intermediaire`, `expert`. |
| `origine` | `jy_etais`, `local`, `pro`, `lu` (la liste des apports). |
| `description` | 10 à 500 caractères. |
| `confirme` | `true` pour envoyer malgré un spot du catalogue proche (voir plus bas). |

## 3. Les routes

| Méthode et chemin | Qui | Rôle |
|---|---|---|
| `GET /propositions/etat` | tous | `{ouvert, relecture:true, publique:false, ageMin, nomMax, paysMax, lieuMax, descriptionMin, descriptionMax, activites, niveaux, origines, decimales, rayonProcheKm, parJour, enAttenteMax}` |
| `POST /propositions` | compte + profil | proposer (toujours `attente`) |
| `GET /propositions/miennes` | compte (sans profil exigé, même service fermé) | mes propositions : `{ouvert, propositions:[{id, nom, pays, lieu, position, activites, niveau, origine, description, etat, motif, creeLe, decideLe}]}` |
| `POST /propositions/retirer {"id"}` | auteur | une proposition en relecture ou retenue : `200 {"ok":true,"etat":"retiree"}` (déjà retirée : même réponse, rien ne change) ; refusée : `409 statut_bloque` (son effacement n'est pas repoussé) ; `404 introuvable` si ce n'est pas la sienne. Marche même service fermé. |
| `GET /propositions/retenues` | fondateur | `{propositions:[{id, nom, pays, lieu, position, activites, niveau, origine, description, retenueLe, proche}]}`, sans aucune donnée sur l'auteur ; `404` pour tout autre compte. |

**Spot proche.** Si la position tombe à moins de 3 km d'un spot du catalogue (ou si le nom est celui d'un spot du catalogue), et sans `confirme:true` : `200 {"enregistre":false,"proche":{"id","nom"}}`, **rien n'est enregistré**. L'app dit « Ce spot existe peut-être déjà : … », avec un lien vers la fiche ; le membre peut renvoyer avec `confirme:true`.

Réponses de `POST /propositions` : `201 {"id","etat":"attente","proche"}` (`proche` : `null` ou le spot confirmé par le membre) ; renvoi du même `id` : `200 {"id","etat"}`.
- `400 champ_invalide` ; `401` sans compte ; `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`.
- `409 deja_publie` (l'`id` est à un autre compte), `409 deja_propose` (même nom et même pays, normalisés, déjà proposés par la personne, en attente ou retenus), `409 propositions_en_attente` (10 en attente).
- `422 texte_refuse` avec `raison` et `champ` (`nom`, `pays`, `lieu`, `description`).
- `429 rate_limited`, `503 propositions_pleines`, `503 file_pleine`, `503 propositions_fermees`.

`etat` : `attente`, `retenue`, `refusee`, `retiree`. `motif` d'un refus : `deja_catalogue` (déjà au catalogue), `imprecis` (pas assez précis), `lieu_interdit` (lieu privé ou interdit), `hors_sujet`, `autre`, et `sans_reponse` (posé par la nuit).

## 4. Limites

| Action | Limite |
|---|---|
| Proposer | 3 par jour et par compte ; 10 en attente au plus par compte ; 50 par jour pour tout le service ; 200 en attente au plus dans la file |
| Vérifier un spot proche (envoi non confirmé) | 30 par heure et par compte |
| Mes propositions | 60 par heure |

## 5. Relecture (le fondateur seul)

- `GET /moderation` reçoit en plus `propositions:[{id, nom, pays, lieu, position, activites, niveau, origine, description, etiquettes, proche, restreint, creeLe}]` : les propositions en attente, celles d'un compte restreint en dernier. Jamais d'identifiant de l'auteur.
- `POST /moderation` : `retenir_proposition` ; `refuser_proposition` avec `motif` obligatoire (`400 motif_requis`), pris dans `deja_catalogue`, `imprecis`, `lieu_interdit`, `hors_sujet`, `autre`. Une proposition retirée par son auteur ne se juge plus (`409 statut_bloque`), même retirée entre la lecture et l'écriture : la condition d'état est dans la mise à jour elle-même. Chaque décision entre au journal de modération.
- `POST /moderation` : `restreindre` (motif de modération et faits, comme pour les autres contenus) et `lever` avec pour `cible` l'identifiant d'une proposition : le serveur retrouve l'auteur, sans jamais le montrer ; l'exposé est celui d'une restriction de compte (`GET /decisions`). Toute autre action partagée sur une proposition : `400 champ_invalide`.
- L'auteur voit l'état et le motif dans « Mes propositions ». Il n'y a pas d'exposé des motifs DSA (`GET /decisions`) : une proposition n'est jamais un contenu publié ; le motif lisible dans « Mes propositions » en tient lieu.
- La page `GET /moderation/page` a une section « Spots proposés » (Retenir, Refuser et son motif, lien vers le secteur sur la carte, rappel d'un spot proche) et un lien vers les spots retenus.

## 6. Compte, export, durée

- `GET /account/export` : `communaute.propositions` (ou `null` sans la migration 0008), position comprise.
- `DELETE /account` efface les propositions de la personne dans le même lot que le compte.
- Sans décision après **60 jours**, une proposition est refusée (`sans_reponse`). Refusées et retirées sont effacées **12 mois** après leur dernier changement. Une proposition retenue reste tant que son auteur ne retire pas son compte.

## 7. Avant d'ouvrir

La migration `0008_propositions_spots.sql`, la page de confidentialité et les règles de la communauté mises à jour pour les propositions (position arrondie, durée de garde), une relecture régulière par Thomas, et son accord écrit.
