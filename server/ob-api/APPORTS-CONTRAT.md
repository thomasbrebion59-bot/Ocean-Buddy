# Apports aux fiches : contrat du serveur (ob-api)

Demande de Thomas du 14 décembre 2026 : « que les gens puissent ajouter dans l'application leurs propres contenus et mettre des commentaires, un peu comme sur Wikipédia, vérifié à chaque fois ».

Un **apport** est ce qu'un membre ajoute à la fiche d'un spot : une **information** (« Compléter ou corriger cette fiche ») ou un **commentaire**. Ce contrat prolonge `RETOURS-CONTRAT.md` et `TRIBU-CONTRAT.md` : tout ce qui n'est pas redit ici fonctionne comme pour les questions (origine et CSRF, forme des erreurs `{"error":"code"}`, limites par IP, journaux sans texte ni identifiant, empreintes, filtre des textes, file et page de relecture du fondateur, exposés des motifs).

Code : `src/apports.js`, branché dans `src/communaute-moderation.js`, `src/communaute-compte.js`, `src/motifs.js` et `src/index.js`. Base : `migrations/0007_apports.sql`. Tests : `tests/ob-api-apports.test.mjs`. Toutes les routes sont sous `https://oceanbuddy.app/api/v1`.

**État (14 déc. 2026) : écrit et testé, FERMÉ, rien n'est déployé, la migration 0007 n'est pas appliquée.**

## 0. Les règles

1. **Fermé par défaut.** `APPORTS_OUVERTS = "1"` exactement, avec `RETOURS_OUVERTS = "1"` et les migrations 0003 à 0007. Sinon : écritures `503 apports_fermes`, lecture `200` vide avec `ouvert:false`, et l'app n'affiche aucune partie du service.
2. **Relecture humaine obligatoire.** Tout apport naît `attente`. Il ne devient visible que par la décision du fondateur (`publier_apport`). **Aucun réglage ne publie sans relecture.** Un apport visible porte toujours sa date de vérification (contrainte de la base).
3. **La fiche officielle ne change jamais toute seule.** Un apport ne modifie ni le catalogue, ni la jauge, ni le verdict, ni le niveau du spot. Il s'affiche à part, signé d'un membre, avec « Vérifié le … ». Si une correction est juste, c'est l'équipe qui met le catalogue à jour.
4. **Qui écrit.** Un compte et un profil (règles acceptées, « J'ai 15 ans ou plus »), compte non restreint. Lire ne demande pas de compte. Le profil se crée par `PUT /profil/moi` (RETOURS-CONTRAT.md § 7), ouvert dès que les apports le sont (ils demandent `RETOURS_OUVERTS = "1"`) ; dans l'app : feuille « Ton profil public » de `contrib.js`.
5. **Aucun faux contenu.** Le serveur ne crée jamais d'apport. Les exemples n'existent que dans `tests/`. Sans apport : l'app montre l'invitation à contribuer, jamais « 0 ».
6. **Textes.** 3 à 500 caractères, toujours affichés comme du texte. Pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé : `422 texte_refuse` avec `raison` (`lien`, `email`, `telephone`, `pseudo`, `coordonnees`, `mot`, `longueur`, `format`, `doublon`).
7. **Vie privée.** Jamais de `user_id`, d'e-mail, d'IP ni d'heure exacte dans une réponse (seulement le jour). Auteur = empreinte ; pseudo seulement si l'apport est signé. Un apport non signé ne se relie ni au pseudo ni aux autres apports de la personne.
8. **Pas de messagerie.** Pas de réponse à un apport, pas de fil. « Merci » seulement, jamais « J'aime ».
9. **Aucune recherche publique.** Lecture spot par spot (`?spot=`). Ni liste globale, ni recherche par texte ou par pseudo.
10. **Hors du connecteur des agents** (`src/mcp.js` ne lit pas ces tables ; un test le vérifie).
11. **Aucune mention d'IA** dans les textes de l'app.

## 1. Réglages (`wrangler.toml`)

| Nom | Valeur livrée | Effet |
|---|---|---|
| `APPORTS_OUVERTS` | `"0"` | `"1"` exactement = ouvert (avec `RETOURS_OUVERTS = "1"`). |
| `APPORTS_BUDGET_JOUR` | `"100"` | Apports déposés par jour pour tout le service, puis `503 apports_pleins`. |
| `APPORTS_FILE_MAX` | `"200"` | Apports en attente de relecture au plus. Au-delà : `503 file_pleine`. |

## 2. Les champs

| Champ | Valeurs |
|---|---|
| `id` | donné par l'app : `c_` puis 16 à 32 caractères `[a-z0-9]`. Un renvoi du même `id` ne crée pas de doublon. |
| `spot` | identifiant du catalogue. |
| `type` | `info` ou `commentaire`. |
| `rubrique` (info) | `acces` (Accès), `parking` (Parking), `dangers` (Dangers), `periode` (Meilleure période), `materiel` (Matériel), `sur_place` (Sur place), `niveau` (Niveau), `autre` (Autre). |
| `nature` (info) | `ajout` ou `correction`. |
| `origine` | `jy_etais` (« J'y étais »), `local` (« Je suis du coin »), `pro` (« C'est mon métier »), `lu` (« Je l'ai lu »). Obligatoire pour une information, facultative pour un commentaire. |
| `texte` | 3 à 500 caractères. |
| `signe` | `true` = afficher le pseudo (il faut un pseudo). Éteint par défaut. |

Un commentaire n'a ni `rubrique` ni `nature` (`400 champ_invalide` sinon).

## 3. Les routes

| Méthode et chemin | Qui | Rôle |
|---|---|---|
| `GET /apports/etat` | tous | `{ouvert, relecture:true, ageMin, texteMax, types, rubriques, natures, origines, parJour, enAttenteMax}` |
| `GET /apports?spot=ID&type=T&apres=C&n=K` | tous | apports **visibles** du spot, le plus récemment vérifié d'abord |
| `POST /apports` | compte + profil | proposer un apport (toujours `attente`) |
| `POST /apports/retirer` | auteur | effacer son apport, pour de vrai |
| `GET /apports/miens` | compte | mes apports, leur état et le motif d'un refus |
| `POST /apports/merci` | compte | « Merci » (ou le retirer) |
| `POST /apports/signaler` | tous (compte facultatif) | signaler un apport |
| `POST /blocages {"apport":"c_…"}` | compte | « Masquer cet auteur » |

Côté app : ces chemins, et `/profil/moi` (GET, PUT) pour créer le profil, sont dans la liste fermée `ACCOUNT_PATH` de `mobile/client.js`.

### Lire : `GET /apports?spot=hossegor`

```json
{
  "spot": "hossegor",
  "ouvert": true,
  "total": { "info": 3, "commentaire": 5 },
  "apports": [
    {
      "id": "c_8f2c41d09a7b4e6f",
      "type": "info", "rubrique": "parking", "nature": "ajout", "origine": "jy_etais",
      "texte": "Le parking du nord est gratuit avant 9 h, payant ensuite.",
      "auteur": { "h": "a1b2c3d4e5f6a7b8c9d0", "pseudo": null, "verifie": false },
      "date": "2026-12", "verifieLe": "2026-12",
      "mercis": 2, "monMerci": false, "mien": false
    }
  ],
  "suite": null
}
```

- `type` (facultatif) filtre sur `info` ou `commentaire`. `n` : 1 à 20, 10 par défaut. `suite` : curseur de la page suivante.
- `verifieLe` : le mois où le fondateur a relu et publié l'apport. L'app l'affiche (« Vérifié en décembre 2026 »).
  **Dates au mois** dans la lecture publique, pour **tous** les apports, signés ou non (`GENS-CONTRAT.md`, G4) : un apport
  non signé daté au jour, rangé à côté d'un apport signé, situerait le jour de celui-ci. L'auteur lit toujours ses dates
  au jour dans `GET /apports/miens`.
- `total` : nombre d'apports visibles de chaque type sur ce spot (les apports d'un auteur que le lecteur a masqué y comptent encore : l'app n'affiche pas ce nombre comme un compteur exact).
- Spot fermé par la modération : `ouvert:true, ferme:true`, liste vide. Fermé : `ouvert:false`, liste vide.
- Erreurs : `400 champ_invalide`, `404 spot_inconnu`, `429 rate_limited`.

### Proposer : `POST /apports`

Réponses : `201 {"id","etat":"attente"}` ; renvoi du même `id` : `200`, même forme, avec l'état du moment.
- `400 champ_invalide`, `400 spot_inconnu`, `400 pseudo_requis`.
- `401` sans compte ; `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`, `403 spot_ferme`.
- `409 deja_publie` (l'`id` appartient à un autre compte), `409 deja_propose` (le même texte entier, déjà proposé par la personne sur ce spot), `409 apports_en_attente` (10 apports de la personne attendent déjà).
- `422 texte_refuse` avec `raison` (`doublon` = le même texte sur un autre spot).
- `429 rate_limited`, `503 apports_pleins`, `503 file_pleine`, `503 apports_fermes`.

### Les autres routes

- `POST /apports/retirer {"id"}` → `200 {"ok":true}` ; `404 introuvable` si ce n'est pas le sien. Marche même service fermé.
- `GET /apports/miens` → `{ouvert, apports:[{id, spot, type, rubrique, nature, origine, texte, signe, etat, motif, mercis, creeLe, verifieLe}]}`. `etat` : `attente`, `visible`, `masque`, `refuse`. L'auteur voit toujours pourquoi un apport est refusé ou masqué.
- `POST /apports/merci {"apport", "merci": true|false}` → `{ok, merci, mercis}` ; `403 propre_apport` ; `404 introuvable` (un apport qui n'est pas visible).
- `POST /apports/signaler {"apport", "motif", "precision"?}` → `202 {"ok":true, accuse?}`. Motifs : `danger`, `faux`, `insulte`, `perso`, `pub`, `illegal`, `autre`. Le motif `illegal` suit `RETOURS-CONTRAT.md` § 12 (compte, explication, bonne foi). **Masquage automatique** quand 3 comptes différents signalent le même apport ; un signalement sans compte ne masque jamais seul.

## 4. Limites

| Action | Limite |
|---|---|
| Proposer | 5 par jour et par compte ; 10 en attente au plus par compte ; 100 par jour pour tout le service ; 200 en attente au plus dans la file |
| Lire | 120 par minute et par IP |
| Merci | 100 par jour (compteur commun avec les retours) |
| Signaler | comme les retours |
| Mes apports | 60 par heure |

## 5. Relecture (le fondateur seul)

- `GET /moderation` reçoit en plus `apports:[{id, spot, type, rubrique, nature, origine, texte, etat, etiquettes, signale, restreint, creeLe}]` : les apports en attente, puis les apports visibles ou masqués qui ont un signalement ouvert ; ceux d'un compte restreint (`restreint:true`) passent en dernier. `etiquettes` aide la relecture (`prudence` : le texte minimise un danger ; `pub`).
- `POST /moderation` : `publier_apport` (pose la date de vérification), `refuser_apport`, et les actions communes sur une cible `c_…` : `masquer`, `retablir`, `classer_signalements`, `restreindre`, `lever`. Un refus ou un masquage sans motif précis demande les faits (`400 faits_requis`).
- **Un apport ne vient en ligne que par une relecture.** `masquer` ne vaut que pour un apport visible (ou déjà masqué) ; `retablir` ne vaut que pour un apport masqué, et renouvelle la date de vérification. Dans tous les autres cas : `409 statut_bloque`. Un apport en attente ou refusé ne devient visible que par `publier_apport`.
- Restreindre un compte rouvre la file : ses apports en attente ne comptent plus dans `APPORTS_FILE_MAX`.
- Chaque refus, masquage ou mise en retrait écrit un **exposé des motifs** pour l'auteur (`GET /decisions`, type `apport`), et ceux qui ont signalé avec un compte apprennent la décision (`GET /signalements`).
- Sans décision après **30 jours**, un apport est refusé (`delai`), avec son exposé.
- La page `GET /moderation/page` a une section « Apports aux fiches ».

## 6. Compte, export, durée

- `GET /account/export` : `communaute.apports = {apports, mercisDonnes}` (ou `null` sans la migration 0007).
- `DELETE /account` efface les apports de la personne, leurs « Merci » et les signalements qui les visaient, dans le même lot que le compte.
- Un apport visible reste en ligne tant que son auteur ou le fondateur ne le retire pas. Un apport refusé ou masqué est effacé 12 mois après sa dernière décision. Les signalements traités sont effacés 12 mois après leur dépôt, même si l'apport reste en ligne.

## 7. Côté app (lot 5, 14 déc. 2026)

- **Signaler un apport** (`contrib.js`, feuille « Pourquoi signales-tu cet ajout ? ») : motif « Contenu illégal » (`illegal`). Il demande une explication de 10 à 1 000 caractères (compteur, erreur sous le champ), la case « Je signale de bonne foi : ce que j’écris est exact et complet, à ma connaissance. » et un compte connecté (sinon : bouton « Connecter mon compte », envoi désactivé). Le corps envoyé est `{apport, motif:"illegal", explication, bonneFoi:true}`, sans `precision`. Les codes `compte_requis`, `explication_requise`, `explication_trop_longue` et `bonne_foi_requise` ont chacun un message. Test serveur : `tests/ob-api-apports.test.mjs` (« motif « illegal » sur un apport … »), sans changement du serveur.
- **« Merci » et « Masquer cet auteur » sans compte** : bouton « Connecter mon compte ». `403 compte_restreint` : le message renvoie vers « Mes décisions », avec un bouton pour l'ouvrir.
- **« Mes décisions »** et **« Mes signalements »** (`suivi-model.js`, `suivi.js`) : deux feuilles ouvertes depuis la section « Tes contributions » de « Parle-nous » (`community.js`). Une seule ligne « Tu n’es pas d’accord ? » en bas, qui écrit à `oceanbuddy.contact@gmail.com` (délai de 6 mois, droit de saisir le juge). Les décisions sont marquées lues à l'ouverture (`POST /decisions/lues`, par paquets de 50) ; la pastille compte les non lues (99 au plus). Les lignes ne s'affichent qu'avec un compte connecté, et seulement si les apports ou les propositions sont ouverts, ou si la personne a déjà contribué ou signalé depuis cet appareil. Le texte des exposés vient du serveur (en français).
- `ACCOUNT_PATH` (`mobile/client.js`) accepte aussi `/decisions`, `/decisions/lues` et `/signalements` (test : `tests/mobile.test.mjs`).

## 8. Avant d'ouvrir

Tout ce que demande `TRIBU-CONTRAT.md` pour la communauté, plus : la migration `0007_apports.sql`, les écrans « Mes décisions » et « Mes signalements » (écrits, § 7, à revoir sur iPhone), les règles de la communauté et la page de confidentialité mises à jour pour les apports, une relecture quotidienne par Thomas, et son accord écrit pour chaque geste.
