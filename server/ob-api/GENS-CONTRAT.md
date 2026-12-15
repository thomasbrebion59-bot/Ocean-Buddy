# Le contenu des gens et la mise en relation : proposition de contrat (ob-api)

**PROPOSITION du 15 décembre 2026, révisée après deux critiques (sécurité des personnes et droit ; architecture). Rien
n'est écrit dans le code, rien n'est déployé, aucune migration n'est appliquée.**
Ce texte attend la lecture et les réponses de Thomas (§ 10) avant le premier lot. Les critiques que ce texte n'a pas
reprises sont listées, avec leur motif, au § 11.

Cap du fondateur (15 déc., `Ocean-Buddy-orga-docs/ecosysteme/VISION-ECOSYSTEME.md`, « Cap du 15 déc. ») : remettre
l'humain au centre. Partager bons plans, pièges et coutumes ; ajouter des spots ; un profil public avec des centres
d'intérêt ; « Qui y va ? » pour se rencontrer et partir ensemble ; demander à ceux qui y sont allés ; plus tard, noter les
commerces.

Ce contrat **prolonge** ceux qui existent, il n'ouvre pas de second circuit :
`RETOURS-CONTRAT.md` (comptes, profils, retours, blocages, modération), `TRIBU-CONTRAT.md` (règles communes de l'étape 2),
`APPORTS-CONTRAT.md` (apports aux fiches), `PROPOSITIONS-CONTRAT.md` (proposer un spot). Tout ce qui n'est pas redit ici
marche comme dans ces contrats : origine et CSRF, erreurs `{"error":"code"}`, limites par IP (Guard), journaux
`{evt, route, status, reason}` sans texte ni identifiant, empreintes HMAC, filtre des textes (`filtrerConseil`), file et
page de relecture du fondateur, exposés des motifs (DSA, art. 17), suivi des signalements (art. 16).

**Le partage entre les sessions.** Cette équipe tient le serveur et le modèle. L'autre session pose les entrées dans l'app
(fiche, page pays, Voyages, Poulpy) en appelant les routes ci-dessous, **sans stockage à elle** : tout ce qui vient des
gens passe par ces routes et vit dans la base D1 `ob-comptes`.

Toutes les routes sont sous `https://oceanbuddy.app/api/v1`. Contact public : `oceanbuddy.contact@gmail.com`.

**Préfixes d'identifiants** (donnés par l'app, puis `[a-z0-9]{16,32}`, un renvoi ne double pas) : `c_` contenu,
`v_` départ, `x_` demande de contact. `d_` reste aux demandes de secret des tribus (0004) et `g_` aux pépites (0004) :
aucun préfixe n'est partagé, donc une cible `{"demande":"x_…"}` n'est jamais ambiguë.

---

## 1. Principes et garde-fous (règles vérifiables)

Chaque garde-fou du cap devient une règle que l'on prouve en **exécutant** le Worker (banc `tests/ob-api-helpers.mjs` :
D1 simulée par `node:sqlite` avec les vraies migrations, clés étrangères actives, Guard réel).

| N° | Garde-fou | Règle vérifiable |
|---|---|---|
| G1 | Jamais de faux membres, faux avis ni faux chiffres | Le serveur ne crée **aucune** ligne de contenu, de profil, de départ ou de demande hors d'une route appelée par un compte. Base vide : toutes les lectures rendent des listes vides. Aucun compteur public de personnes : « Qui y va ? » rend au plus 20 cartes et `plus:true|false`, jamais un total. Les exemples n'existent que dans `tests/`. |
| G2 | 18 ans et plus pour toute mise en relation | Toute route de « Qui y va ? », des demandes de contact et du profil enrichi répond `403 age_18_requis` tant que le profil n'a pas `majeur_confirme_le`. Un profil qui a répondu « non », ou dont la mise en relation est suspendue, ne peut ni apparaître, ni demander, ni recevoir. Sans `majeur_confirme_le`, un contenu n'est jamais rendu signé (§ 3.1). |
| G3 | Un contact ne s'ouvre qu'avec l'accord des deux | Aucune réponse JSON ne contient le moyen de contact ni le pseudo de l'autre personne tant que les deux n'ont pas accepté (le destinataire voit le pseudo du demandeur, qui l'a choisi en envoyant). Aucune route ne transmet un texte libre d'un membre à un autre ; le message libre d'une demande est fermé au départ (§ 6.2). |
| G4 | Jamais de position exacte d'une personne ni de dates précises visibles par tous | Aucune réponse lue par un autre que l'intéressé ne contient une date au jour liée à un pseudo : format `AAAA-MM` seulement. Aucun champ `lat`/`lon` dans le profil, les départs et les demandes. Un départ vise un pays ou une zone, jamais un spot ni un point. Une carte de « Qui y va ? » ne montre ni pseudo, ni zone, ni quinzaine (§ 5.2). Le profil des autres ne contient aucune liste de spots. |
| G5 | Bloquer, signaler, conseils de rencontre | Après un blocage, les deux personnes ne se voient plus nulle part (§ 3.2). Toute personne, tout contenu, tout départ et toute demande se signale. Signaler ou bloquer met les preuves sous scellé (§ 3.6). `POST /contacts` et `POST /contacts/repondre` exigent la version des conseils de rencontre affichés (`400 conseils_requis`). |
| G6 | Contenus modérés (Apple 1.2, DSA) | Tout nouveau contenu naît `attente` et ne devient visible que par une décision du fondateur. Chaque refus, masquage ou restriction écrit un exposé des motifs. Chaque signalement avec compte reçoit un accusé et la décision. Contact publié dans l'app et sur le site. Recours par route (§ 3.5). |
| G7 | Mise en avant payante toujours signalée, sans effet sur une note | Aucun champ payant n'existe dans ce contrat. Le jour où les commerces arrivent (hors de ce contrat), une mise en avant porte l'étiquette « Mis en avant · payant » et un test prouve que la note et l'ordre des avis sont identiques avec ou sans elle. |
| G8 | Ouverture et mise en ligne sur accord écrit de Thomas | Chaque service a son interrupteur livré à `"0"` (§ 8). Un test lit `wrangler.toml` et échoue si l'un d'eux n'est pas `"0"`. Aucune migration n'est appliquée sans son accord écrit. |

Règles reprises telles quelles des contrats existants : jamais de `user_id`, d'e-mail ni d'IP dans une réponse ; textes
toujours affichés comme du texte ; pas de lien, d'e-mail, de téléphone, de « @quelqu'un » ni de coordonnées dans un texte
public ; aucune recherche publique par texte ou par pseudo ; « Merci » plutôt que « J'aime » ; aucune mention d'IA dans les
textes de l'app. **Hors du connecteur des agents (`src/mcp.js`)** : profils enrichis, départs et demandes, pour toujours ;
les nouveaux types de contenu, jusqu'à une décision de Thomas (un test cherche les noms des tables dans `src/mcp.js`).

---

## 2. Le contenu des gens : un seul modèle

### 2.1 Choix : on élargit la table des apports, sans la renommer

Aujourd'hui, quatre modèles proches vivent côte à côte : `apports_spots` (0007), `questions_spots` et
`reponses_questions` (0004), et les pépites publiques (`pepites`, type `pepite`, 0004). Ils ont la même vie (attente,
visible, masqué, refusé), le même filtre, les mêmes mercis, la même file. Aucun n'a d'écran dans l'app à part les apports
(`questions-model.js` et `pepites-model.js` ne sont pas chargés par `index.html`) et le Worker n'a jamais été déployé :
les tables 0004 sont vides partout.

**Proposition : une seule table, `apports_spots`, élargie à tous les types publics.** Elle garde son nom historique
(dans ce texte, « les apports ») : la migration 0009 la reconstruit **sur place**, comme 0006 et 0007 (table `_v2`, copie,
suppression, renommage). Ainsi l'ancien Worker la trouve encore (`tablesApports`, `src/apports.js`) et le retour arrière
par le code reste possible ; `src/motifs.js`, `src/communaute-moderation.js` et `src/communaute-compte.js` n'ont pas à
changer de nom de table. Les routes restent celles de `/apports`, élargies.

- **Réutilise** : `apports_spots`, `apport_mercis`, `signalements_contenus`, `signalements_suivi`, `decisions_motifs`,
  `journal_moderation`, la file `GET/POST /moderation`, `blocages`, le filtre, `exportCommunaute`,
  `instructionsSuppressionCommunaute`, `RECOURS_MOIS`, `src/notify.js`.
- **Gèle** (aucune route ouverte, aucun écran, tables vides gardées jusqu'à une migration de ménage acceptée par Thomas) :
  - `questions_spots`, `reponses_questions`, `reponse_mercis` : le code de `src/questions.js` (« seul répond qui y
    était », 20 réponses au plus, question close après 30 jours) passe dans `src/apports.js` au lot (d), puis les routes
    `/questions*` sont retirées ;
  - les **pépites publiques** (`pepites` type `pepite`, `/pepites*`, `PEPITES_OUVERTES` reste `"0"`) : le `bon_plan` les
    remplace. Une bonne table à Ericeira n'a donc qu'un seul chemin : `POST /apports {type:"bon_plan", sujet:"manger"}`.
    La photo d'un bon plan n'entre pas dans ce contrat (plus tard, par le circuit des photos des retours) ;
  - les **secrets de tribu** (`pepites` type `secret`, `secret_demandes`) ne sont pas publics : ils restent avec les
    tribus (`TRIBU-CONTRAT.md`) et ne sont pas touchés ici.
- **Gardien du spot** : au lot (a), `recalculerGardien` (`src/pepites.js`) compte aussi les « Merci » des apports **signés
  et visibles** du spot, en plus des retours. Les pépites n'en reçoivent plus (gelées).
- **La proposition de spot reste à part** (`propositions_spots`, 0008, `/propositions`) : elle n'est **jamais publique**
  et n'entre jamais seule dans le catalogue. La mêler aux contenus publics ferait courir le risque d'en publier une par
  erreur. Pour l'app, c'est un type de plus ; pour le serveur, une table à part.

### 2.2 Les types

| `type` | Rôle | Rattachement | `sujet` (liste fermée) | `origine` admise | Texte (caractères) |
|---|---|---|---|---|---|
| `info` | compléter ou corriger la fiche (existe) | spot seulement | `rubrique` + `nature` (existent) | `jy_etais`, `local`, `pro`, `lu` | 3 à 500 |
| `commentaire` | commentaire sur la fiche (existe) | spot seulement | — | facultative | 3 à 500 |
| `bon_plan` | bonne adresse, coin sympa, astuce | spot, pays ou zone | `manger`, `dormir`, `louer`, `ecole`, `transport`, `coin`, `autre` | `jy_etais`, `local`, `pro` | 10 à 500 |
| `piege` | ce qu'il faut éviter | spot, pays ou zone | `arnaque`, `securite`, `sante`, `transport`, `manger`, `dormir`, `louer`, `ecole`, `administratif`, `autre` | `jy_etais`, `local` | 10 à 500 |
| `coutume` | usages, politesse, à quoi s'attendre | pays ou zone | `politesse`, `tenue`, `religion`, `pourboire`, `langue`, `fete`, `autre` | `jy_etais`, `local`, `pro`, `lu` | 10 à 500 |
| `recit` | récit de voyage court | spot, pays ou zone | — | `jy_etais` | 50 à 1 000 |
| `question` | demander à ceux qui y sont allés | spot, pays ou zone | — | aucune | 10 à 200 |
| `reponse` | répondre à une question | celui de la question | — | `jy_etais`, `local`, `pro` | 3 à 500 |
| `proposition` | proposer un spot | (table `propositions_spots`) | — | voir `PROPOSITIONS-CONTRAT.md` | — |

Plafonds techniques : `filtrerConseil` refuse au-delà de 1 000 caractères (`src/retours-filtre.js`), d'où le récit à
1 000. `POST /apports` lit le corps jusqu'à **8 192 octets** (4 096 aujourd'hui) : 1 000 caractères thaïs pèsent environ
3 Ko en UTF-8, plus les autres champs.

Champs communs à tous les types :

| Champ | Valeurs |
|---|---|
| `id` | `c_` puis 16 à 32 caractères `[a-z0-9]`, donné par l'app. Même préfixe pour tous les types. |
| `spot` \| `pays` \| `zone` | **exactement un des trois.** `spot` : identifiant du catalogue. `pays` : code ISO 3166-1 alpha-2 en majuscules (`PT`). `zone` : identifiant de `data/culture-zones.json` (`pt-ericeira`). Liste fermée côté serveur. Inconnu : `400 lieu_inconnu`. |
| `langue` | langue d'origine du texte, **obligatoire** : code ISO 639-1 dans une liste fermée de 30 langues (`fr`, `en`, `es`, `pt`, `de`, `it`, `nl`, `ca`, `eu`, `id`, `th`, `ja`, …). L'app envoie la langue de l'interface, la personne peut la changer. Le texte n'est jamais traduit par le serveur. |
| `vecu` | mois où la personne l'a vécu, `AAAA-MM`, pas dans le futur, 36 mois au plus en arrière. **Obligatoire** pour `piege` et `recit`, facultatif pour `bon_plan`, absent sinon. Sert à juger la fraîcheur. |
| `vise` | `piege` et `bon_plan` seulement : `aucun` ou `commerce` (« Je parle d'un établissement précis »). Obligatoire pour ces deux types. |
| `question` | `reponse` seulement : `c_…` d'une question visible et non close. |
| `signe` | `true` = afficher le pseudo (il faut un pseudo). Éteint par défaut. Sans `majeur_confirme_le`, le serveur enregistre `false` et ne rend jamais le pseudo, quel que soit le choix (§ 3.1). |
| `texte` | voir le tableau. Filtre `filtrerConseil` réglé à la longueur du type. |

**Les lieux, une seule source** : le script `scripts/build-lieux.mjs` produit `src/lieux-index.js` (même principe que
`src/spots-retours.js`) à partir du catalogue et de `data/culture-zones.json`. Le catalogue range les pays par **nom
français** (118) ; le script porte une table nom → code ISO écrite à la main et **échoue** si un pays du catalogue n'a pas
de code ou si une zone vise un pays absent. `GET /apports/etat` rend cette table à l'app :
`lieux: { pays: [{ "iso": "PT", "nom": "Portugal" }, …], zones: [{ "id": "pt-ericeira", "pays": "PT" }, …] }`. La page
pays de l'app, indexée par le nom, passe par elle pour appeler `?pays=`.

Contrôles de forme (`400 champ_invalide`) : zéro ou plusieurs rattachements ; `info` ou `commentaire` hors d'un spot ;
`coutume` sur un spot ; `sujet` absent ou hors liste pour `bon_plan`, `piege`, `coutume` ; `origine` hors de la liste du
type ; `vise` absent pour `piege` ou `bon_plan` ; `question` absent ou présent à tort ; `vecu` mal formé ou absent quand il
est requis.

### 2.3 Les états

On garde les valeurs de la base (`apports_spots.etat`), avec leur nom dans l'app :

| Base | App | Sens |
|---|---|---|
| `attente` | « En relecture » | état de naissance de **tout** contenu, sans exception |
| `visible` | « Publié » | publié par le fondateur (`verifie_le` posé, contrainte de la base) |
| `refuse` | « Refusé » | refusé par le fondateur, motif et exposé pour l'auteur |
| `masque` | « Retiré par la modération » | retiré après publication (décision ou 3 signalements), exposé pour l'auteur |
| *(aucune ligne)* | « Retiré » par l'auteur | `POST /apports/retirer` **efface** la ligne pour de vrai, sauf si elle est sous scellé (§ 3.6) : elle disparaît alors de toutes les vues mais reste pour le fondateur jusqu'à la fin du scellé |

### 2.4 Relecture par type

1. **Tout est relu avant d'être visible**, comme les apports aujourd'hui. Aucun réglage ne publie sans relecture. Comme
   le fondateur lit chaque texte avant publication, il ne peut pas dire qu'il ignorait un contenu publié : en cas de
   doute sur un texte qui vise quelqu'un, **il refuse** (motif `diffamation` ou `personne_privee`).
2. **Relecture normale** : le fondateur lit, publie ou refuse. Motifs de refus existants, plus `personne_privee`,
   `diffamation`, `autopromotion`, `hors_lieu`.
3. **Relecture renforcée** pour tout `piege` qui remplit **une** de ces conditions : `vise = commerce` ; `sujet` parmi
   `manger`, `dormir`, `louer`, `ecole` ; étiquette `accusation` ou `nom_propre` posée par le filtre. (« Le loueur près du
   port » désigne un commerce même si l'auteur a coché « aucun ».) `POST /moderation {action:"publier_apport"}` exige alors
   `controle: {"vecu": true, "faits": true, "personne": true}` (sinon `400 controle_requis`) :
   - `vecu` : c'est une expérience personnelle, datée (`vecu`), pas une rumeur ;
   - `faits` : des faits (« on m'a facturé 40 € au lieu de 20 »), pas d'accusation pénale (« voleurs », « escrocs ») ;
   - `personne` : aucun nom ni description d'une personne privée (un employé, un moniteur, un voisin).
   Le contenu publié s'affiche avec « Expérience personnelle de l'auteur, vécue en novembre 2026 » et la ligne « Vous êtes
   concerné par ce texte ? Écrivez à oceanbuddy.contact@gmail.com ».
4. **Droit de réponse** (LCEN, art. 6-IV) : ouvert à **toute personne nommée ou désignée** dans un contenu publié
   (établissement ou personne), pas seulement aux commerces. Elle écrit à l'adresse de contact **dans les 3 mois** qui
   suivent la publication ; le fondateur vérifie qui écrit, puis publie la réponse sous le contenu **dans les 3 jours**
   qui suivent la réception : `POST /moderation {action:"droit_de_reponse", cible:"c_…", qui:"etablissement"|"personne",
   texte}` (10 à 500 caractères, filtrés). Elle s'affiche « Réponse de l'établissement » ou « Réponse de la personne
   concernée ». Une seule par contenu, que le fondateur peut remplacer. Pas de compte pour les commerces à ce stade.
   **Délais à confirmer par un juriste avant d'ouvrir les pièges** (§ 10). Un refus de publier la réponse écrit un exposé
   des motifs envoyé par e-mail.
5. **Jamais de nom de personne privée**, dans aucun type. Le filtre ne sait pas reconnaître un nom : il pose l'étiquette
   `nom_propre` (mot à majuscule hors début de phrase) pour aider la relecture, et le fondateur refuse avec le motif
   `personne_privee`. Les personnalités publiques et les établissements ne sont pas des personnes privées.
6. **Pas d'autopromotion.** Recommander son propre commerce, ou celui d'un proche, est refusé (`autopromotion`).
   L'origine `pro` veut dire « c'est mon métier », pas « c'est mon affaire ». Étiquette `pub` existante.
7. **Étiquettes d'aide** dans la file (aucune ne publie ni ne refuse seule) : `prudence` (existe), `pub` (existe),
   `nom_propre`, `accusation` (arnaqueur, voleur, escroc… en fr, en, es, pt), `commerce` (`vise = commerce`),
   `renforcee` (relecture renforcée), `langue_non_filtree` (langue hors fr, en, es, pt : la liste de mots refusés ne la
   couvre pas).
8. **Ordre de la file** : signalements urgents (§ 3.3), puis relecture renforcée et signalements ouverts, puis l'ordre
   d'arrivée ; comptes restreints en dernier (existe).

### 2.5 Affichage public

- Auteur : `{h, pseudo, verifie, origine}`. `pseudo` seulement si le contenu est signé **et** l'auteur a
  `majeur_confirme_le`, sinon `null` (calculé à la lecture : vaut aussi pour les contenus et retours déjà écrits). Le
  pseudo est un prénom ou un pseudonyme (règles de la communauté) : jamais de nom complet. Pas d'âge, pas de pays
  d'origine, pas de photo de profil à ce stade.
- Dates : `vecu` (`AAAA-MM`). `date` (écriture) et `verifieLe` (relecture) sont au **mois** quand le pseudo est rendu, au
  jour sinon.
- Langue : `langue` est toujours rendue. L'app affiche « Écrit en espagnol » quand elle diffère de la langue de
  l'interface. Pas de traduction automatique dans ce contrat.

### 2.6 Routes

Réutilise les routes de `APPORTS-CONTRAT.md` § 3, élargies. Nouvelles : `POST /apports/clore`, `GET /apports/question`,
`GET /apports/a-repondre` (lot d).

| Méthode et chemin | Qui | Rôle |
|---|---|---|
| `GET /apports/etat` | tous | réglages et listes fermées (types ouverts, sujets, origines par type, langues, `lieux`, limites, `ageMin`, `ageRelation`, `delaiTraitement`) |
| `GET /apports?spot=ID` \| `?pays=PT[&inclure=zones]` \| `?zone=Z` `&type=T&langue=L&apres=C&n=K` | tous | contenus visibles d'un lieu, le plus récemment vérifié d'abord |
| `POST /apports` | compte + profil | proposer (toujours `attente`) |
| `POST /apports/retirer` | auteur | effacer le sien |
| `POST /apports/clore {"id"}` | auteur d'une question | clore sa question (`{ok:true}` ; repris de `POST /questions/clore`) — lot d |
| `GET /apports/miens` | compte | mes contenus, leur état, le motif d'un refus, les nouvelles réponses à mes questions |
| `POST /apports/merci` | compte | « Merci » (ou le retirer) |
| `POST /apports/signaler` | tous (compte facultatif) | signaler un contenu |
| `GET /apports/question?id=c_…` | tous | une question et ses réponses visibles (lot d) |
| `GET /apports/a-repondre` | compte | questions auxquelles je peux répondre (lot d) |

**Lire** : `GET /apports?pays=PT&type=piege&inclure=zones`

```json
{
  "lieu": { "type": "pays", "id": "PT" },
  "spot": null,
  "ouvert": true,
  "total": { "piege": 2 },
  "apports": [
    {
      "id": "c_8f2c41d09a7b4e6f",
      "type": "piege", "sujet": "louer", "origine": "jy_etais", "vise": "commerce",
      "lieu": { "type": "zone", "id": "pt-ericeira" },
      "langue": "fr",
      "texte": "Le loueur de planches près du port m'a facturé deux jours au lieu d'un. Demandez un reçu.",
      "vecu": "2026-11",
      "auteur": { "h": "a1b2c3d4e5f6a7b8c9d0", "pseudo": "Lea_surf", "verifie": false, "origine": "jy_etais" },
      "date": "2026-12", "verifieLe": "2026-12",
      "reponseConcernee": null,
      "mercis": 3, "monMerci": false, "mien": false
    }
  ],
  "suite": null
}
```

- Sans `inclure=zones`, `?pays=PT` ne rend **que** les contenus rattachés au pays lui-même. `inclure=zones` (avec `pays=`
  seulement) ajoute ceux des zones de ce pays ; chaque élément porte son propre `lieu`. Jamais les contenus rattachés aux
  spots : la fiche les lit par `spot=`.
- `total` compte, par type, les contenus visibles de **tout ce que la requête couvre** (pays, plus ses zones si
  `inclure=zones`), sans le filtre `langue`. Il ne compte jamais des personnes.
- `reponseConcernee` : `null` ou `{ "qui": "etablissement"|"personne", "texte": "…", "le": "2026-12" }` (§ 2.4).
- `spot` reste présent (identifiant ou `null`) pour l'app actuelle (`contrib.js`).
- Erreurs : `400 champ_invalide`, `400 lieu_inconnu`, `404 spot_inconnu` (existe), `429 rate_limited`. Fermé :
  `200 {ouvert:false, apports:[]}`.

**Proposer** : `POST /apports`

```json
{ "id": "c_8f2c41d09a7b4e6f", "type": "piege", "zone": "pt-ericeira", "langue": "fr", "sujet": "louer",
  "origine": "jy_etais", "vise": "commerce", "vecu": "2026-11", "signe": true,
  "texte": "Le loueur de planches près du port m'a facturé deux jours au lieu d'un. Demandez un reçu." }
```

- `201 {"id":"c_…","etat":"attente","relecture":"renforcee"}` (`"normale"` sinon). Renvoi du même `id` : `200`, même forme.
- Erreurs existantes : `400 champ_invalide`, `400 pseudo_requis`, `401`, `403 profil_requis`, `403 regles_requises`,
  `403 compte_restreint`, `403 spot_ferme`, `409 deja_publie`, `409 deja_propose`, `409 apports_en_attente`,
  `413` (corps de plus de 8 192 octets), `422 texte_refuse` avec `raison`, `429 rate_limited`, `503 apports_pleins`,
  `503 file_pleine`, `503 apports_fermes`.
- Nouvelles : `400 lieu_inconnu` ; `403 type_ferme` (type pas encore ouvert, § 8) ; pour `reponse` : `404 introuvable`,
  `409 question_close`, `409 deja_repondu`, `409 reponses_completes`, `403 propre_question`, `403 pas_y_etre_alle` (§ 7).

**Les autres routes** gardent leurs réponses (`APPORTS-CONTRAT.md` § 3). `GET /apports/miens` ajoute à chaque élément
`lieu`, `langue`, `sujet`, `vise`, `vecu`, et pour une question `close` et `reponses: {visibles, nouvelles}`.
`POST /apports/signaler` garde ses motifs (`danger`, `faux`, `insulte`, `perso`, `pub`, `illegal`, `autre`) et son
masquage automatique à 3 comptes.

### 2.7 Limites

| Action | Limite |
|---|---|
| Proposer (tous types confondus, sauf `question` et `reponse`) | 5 par jour et par compte (existe) |
| Poser une question | 3 par jour et par compte (repris de `src/questions.js`) |
| Répondre | 2 par minute, 10 par jour et par compte (repris) |
| En attente | 10 au plus par compte (existe), 200 dans la file (`APPORTS_FILE_MAX`) |
| Service | `APPORTS_BUDGET_JOUR` (100) pour tous les types, `QUESTIONS_BUDGET_JOUR`, `REPONSES_BUDGET_JOUR` (existent) |
| Lire | 120 par minute et par IP (existe) |
| Merci | 100 par jour, compteur commun (existe) |

---

## 3. Sécurité de la personne

### 3.1 Âge

Deux seuils, une seule source : un module `src/age.js` exporte `AGE_CONTENUS = 15` et `AGE_RELATION = 18`. Il remplace les
deux `AGE_MIN` dupliqués (`src/retours.js`, `src/communaute.js`). L'app lit les seuils dans `GET /apports/etat` et
`GET /profil/moi` (`ageMin`, `ageRelation`) au lieu de les écrire en dur (`community-model.js`, `profil-model.js`).

| Âge déclaré | Publier un contenu | Signer (pseudo affiché) | Profil visible, profil enrichi, « Qui y va ? », demandes, tribus |
|---|---|---|---|
| moins de 15 ans | non (pas de profil, comme aujourd'hui) | non | non |
| 15 à 17 ans, ou pas encore répondu | oui, comme aujourd'hui | **non** (`signe` forcé à faux) | **non** |
| 18 ans et plus (`majeur_confirme_le`) | oui | oui | oui |

**La question, posée à tous au même moment.** « As-tu 18 ans ou plus ? Oui / Non », sans réponse cochée d'avance et sans
dire ce qu'elle débloque. Elle fait partie de l'acceptation des règles de la communauté : à la création du profil, et
pour **tous** les profils existants à la prochaine version des règles (`RETOURS_REGLES_VERSION` passe à `"2027-01"` au
lot a ; tant qu'elle n'est pas acceptée, les écritures répondent `403 regles_requises`, comme aujourd'hui). Elle n'est
donc jamais posée à l'entrée de « Qui y va ? ». Envoi : `PUT /profil/moi {"age18": true|false, "regles": "2027-01"}`.

**Ce que le serveur garde.** Seulement deux dates, jamais l'âge ni la date de naissance (migration 0009,
`profils_publics`) : `majeur_confirme_le` (« oui ») ou `mineur_declare_le` (« non »).

**Si la personne répond « non »** :
1. elle ne peut ni apparaître dans « Qui y va ? », ni envoyer, ni recevoir une demande, ni rejoindre une tribu
   (`403 age_18_requis`). Son profil n'est visible par personne d'autre (§ 4) et ses contenus ne sont plus rendus signés ;
2. ses départs sont effacés (sauf scellé) ; ses demandes en cours et ses contacts ouverts sont fermés tout de suite, retirés des deux
   vues et mis sous scellé (§ 3.6), pour que le fondateur relise les demandes des adultes qui l'ont contactée ;
3. la réponse est **verrouillée 12 mois** : un `age18:true` avant ce délai répond `409 age_verrouille`. Pour la lever
   plus tôt (erreur de saisie, anniversaire), elle écrit à l'adresse de contact ; le fondateur décide
   (`POST /moderation {action:"lever_age"}`), avec un exposé des motifs ;
4. elle garde tout le reste : lire, publier des contenus non signés si elle a 15 ans ou plus, son carnet privé.

**Signalement « semble mineur »** (motif `mineur`, § 3.3) : quand il déclenche la mesure automatique, la mise en relation
est **suspendue** et ses effets sont ceux d'un « non » (points 1 et 2 ci-dessus : contacts ouverts fermés et moyens
retirés des vues tout de suite, sous scellé), en attendant la décision du fondateur.

**Comment le fondateur tranche un doute sur l'âge** (règle écrite, publiée dans les règles de la communauté) : il se
fonde sur ce que la personne a écrit et montré dans l'app et sur les signalements ; **il ne demande jamais de pièce
d'identité ni de photo** ; **dans le doute, la mesure est maintenue** (la mise en relation reste fermée, le reste du compte
est intact) ; la décision écrit un exposé des motifs et la personne garde son recours (§ 3.5).

**Tribus.** Rejoindre une tribu fait entrer des inconnus dans un groupe : elles passent à 18 ans et plus
(`TRIBU-CONTRAT.md` § 0.3 à mettre à jour au lot a).

**Plus tard** : sur iPhone, l'outil de tranche d'âge d'Apple (« Declared Age Range ») pourrait remplacer la question.
À vérifier avant de s'y engager (disponibilité, pays, effet sur la classification d'âge) : hors de ce contrat.

### 3.2 Blocage réciproque

**Réutilise la table `blocages`.** La clé de masque d'un auteur signé est déjà `bloc|<sub>` (empreinte de 20 caractères
qui désigne une **personne**, `src/communaute.js`). Bloquer une personne, c'est écrire cette clé. On n'ajoute pas de table.

- **Nouveau sens** : toute clé `bloc|<sub>` dans `blocages` vaut blocage **réciproque**. La paire (A, B) est bloquée si A
  a la clé de B **ou** B a la clé de A. Une clé `bloc-anon|<sub>|<id>` (contenu non signé) reste un simple masque de ce
  contenu, sans effet sur la personne.
- **La requête** (une fois par requête connectée, pas par ligne) : calculer `moi = HMAC(HASH_KEY, "bloc|" + lecteur)` ;
  « ceux que je bloque » = `SELECT auteur_masque FROM blocages WHERE user_id = ?lecteur` (clé primaire) ; « ceux qui me
  bloquent » = `SELECT user_id FROM blocages WHERE auteur_masque = ?moi`, servi par l'index **`blocages_cle ON
  blocages(auteur_masque)` créé par 0009** (sans lui, D1 lirait toute la table à chaque lecture). Les deux listes
  filtrent ensuite les contenus, profils, cartes et demandes.
- **Nouvelles façons de bloquer** : `POST /blocages` accepte aussi `{"pseudo":"Lea_surf"}` (un profil que la personne
  voit, lot a), `{"carte":"k_…"}` (une carte de « Qui y va ? », lot c) et `{"demande":"x_…"}` (une demande reçue ou
  envoyée, lot c). Réponse inchangée (liste des clés). `413 trop_de_blocages` au-delà de 500 (existe).
- **Effets, partout, sans notification à la personne bloquée.** Elle peut le deviner (en comparant avec une vue sans
  compte, ou parce qu'une carte disparaît) : c'est accepté, on ne promet pas l'invisibilité du blocage.

| Où | Effet |
|---|---|
| Contenus | A ne voit plus les contenus signés de B (existe) ; B, connecté, ne voit plus ceux de A. Sans compte, les contenus publics restent lisibles : c'est voulu, ils sont publics. |
| Profil | `GET /profil?pseudo=` répond `404 profil_introuvable` entre eux, dans les deux sens (connectés). |
| « Qui y va ? » | Aucun des deux ne voit la carte de l'autre. |
| Demandes | Impossible entre eux : `404 introuvable`, la même réponse que pour une carte périmée. Les demandes en cours entre eux sont fermées et retirées des deux vues, puis mises sous scellé (§ 3.6). |
| Contacts ouverts | Fermés tout de suite ; les moyens de contact disparaissent des deux vues et passent sous scellé (§ 3.6). |
| Questions | B ne peut plus répondre aux questions de A : `404 introuvable`. |

- **Débloquer** : `POST /blocages {"auteur":<clé>, "masque":false}` (existe). Rien ne se rouvre seul : une demande fermée
  le reste.
- **Dans l'app, signaler passe avant bloquer** : le menu d'une personne propose d'abord « Signaler », puis « Bloquer » ;
  l'écran de blocage rappelle « Si quelque chose de grave s'est passé, signale-le d'abord : nous gardons les preuves ».
  Les deux gestes restent séparés, aucun n'entraîne l'autre.

### 3.3 Signaler une personne

**Réutilise** `signalements_contenus` et `signalements_suivi` (accusé, suivi, exposé), avec de nouvelles cibles posées
par la migration 0009 : `personne`, `depart`, `demande`. **La personne visée est enregistrée** : 0009 ajoute aux deux
tables la colonne `vise_user_id` (référence `accounts`, remplie pour ces trois cibles, `NULL` pour les contenus déjà
existants) et l'index `signalements_vise ON signalements_contenus(vise_user_id, cree_le)`.

Valeur de `cible_id` (contrainte existante : 18 à 34 caractères) :
- `personne` : `p_` + `HMAC(HASH_KEY, "personne|<sub>")` sur 20 caractères. Stable si la personne change de pseudo (le
  pseudo peut changer 5 fois par jour) : le compteur ne repart pas à zéro.
- `depart` : l'identifiant `v_…` du départ (le serveur le retrouve depuis la carte, § 5.2).
- `demande` : l'identifiant `x_…` de la demande.

`POST /personnes/signaler`
```json
{ "pseudo": "Lea_surf", "motif": "harcelement", "precision": "Messages insistants après un refus." }
```
ou `{"carte":"k_…", …}` (lot c) ou `{"demande":"x_…", …}` (lot c).

- Motifs : ceux des contenus (`insulte`, `perso`, `pub`, `illegal`, `autre`) et cinq nouveaux : `mineur` (semble avoir
  moins de 18 ans), `faux_profil`, `harcelement`, `arnaque` (argent, papiers), `rencontre` (comportement dangereux lors
  d'une rencontre). `illegal` suit `RETOURS-CONTRAT.md` § 12 (compte, explication, bonne foi).
- Réponse : `202 {"ok":true,"accuse":{"id":"s_…","recuLe":"2026-12-15"},"delaiTraitement":"48 h"}`.
- Signaler une personne, un départ ou une demande demande un compte (`401` sinon) : on ne signale que ce qu'on a vu
  connecté. Le signalement **fonctionne même après un blocage** : une demande fermée par blocage reste signalable par les
  deux personnes (elle est sous scellé, pas effacée).
- **Tout signalement met sous scellé** ce qui relie les deux personnes (§ 3.6).
- **Mesures automatiques** (toujours une suspension de la mise en relation, jamais une sanction du compte entier), posées
  seulement par un signaleur **« fiable »** : compte de 7 jours au moins, avec profil, sans restriction, et pas plus de 3
  signalements `mineur` ou `rencontre` jugés infondés par le passé.
  - un signalement `mineur` ou `rencontre` d'un signaleur fiable → `relation_suspendue_le` posé ;
  - 3 signaleurs fiables différents (comptés par `vise_user_id`), quel que soit le motif → même mesure.
  La personne visée reçoit un exposé des motifs « mesure automatique » ; le dossier passe en tête de file.
  Un signaleur qui n'est pas fiable est enregistré et lu de la même façon, sans mesure automatique.
- **Contre l'abus du motif `mineur`** : un signalement `mineur` par jour et par compte (`429 rate_limited` au-delà) ; un
  signalement jugé infondé est compté au signaleur ; à 3, ses signalements `mineur` et `rencontre` ne déclenchent plus
  de mesure automatique (exposé des motifs pour lui).
- **Urgences** : un signalement `mineur` ou `rencontre` envoie au fondateur une alerte par e-mail (`src/notify.js`, vers
  l'adresse de contact) qui ne contient **ni texte, ni pseudo, ni identifiant** : « Un signalement urgent attend dans la
  file ». Budget : 10 alertes par jour (`ALERTES_BUDGET_JOUR`). Objectif de décision : 24 h pour ces deux motifs (un
  objectif, pas une promesse affichée).
- **À l'écran**, à chaque signalement d'une personne et dans les conseils de rencontre : « En danger, appelle tout de
  suite le 112 (ou le numéro d'urgence du pays). Ocean Buddy n'est pas un service d'urgence. » et le délai de traitement
  habituel (`delaiTraitement`, réglage `DELAI_TRAITEMENT = "48 h"`).
- **Décisions du fondateur** : `suspendre_relation`, `retablir_relation`, `signaleur_abusif`, plus les actions existantes
  (`restreindre`, `lever`). Chacune écrit un exposé (`decisions_motifs`, cible `personne`).

### 3.4 Conseils de rencontre

Texte court, versionné (`CONSEILS_VERSION`, ex. `"2026-12"`), affiché **avant la première demande envoyée et avant la
première acceptation**, puis à chaque nouvelle version. Le serveur exige la version affichée dans le corps
(`"conseils":"2026-12"`, sinon `400 conseils_requis`). Texte proposé :

> **Avant de retrouver quelqu'un**
> - Premier rendez-vous de jour, dans un lieu public : la plage, un café, l'école de surf.
> - Dis à un proche où tu vas, avec qui, et quand tu rentres.
> - Garde ton transport et ton logement à toi. Ne donne pas ton adresse.
> - À l'eau, reste dans ton niveau, même si l'autre va plus loin.
> - Ne prête pas d'argent, n'envoie aucun papier d'identité.
> - Ce que tu donnes (ton Instagram, ton Telegram), l'autre peut le garder : ne le donne qu'à qui tu veux bien.
> - Un doute ? Pars, signale, puis bloque. En danger, appelle le 112 (ou le numéro d'urgence du pays).

### 3.5 Recours, export, suppression

- **Recours** : **ajoute** `POST /decisions/contester {"id":"m_…","texte"}` (10 à 1 000 caractères), une fois par
  décision, dans les 6 mois (`RECOURS_MOIS`, existe). La contestation entre dans la file du fondateur ; la nouvelle
  décision écrit un nouvel exposé. L'e-mail reste possible. (Une micro-entreprise est sans doute dispensée du système
  interne de réclamation du DSA, art. 19 et 20 ; une route coûte peu et rassure Apple et les membres.)
- **Export** (`GET /account/export`, réutilise `exportCommunaute`). Nouvelles clés, sans collision avec celles des
  pépites (`demandesEnvoyees`, `demandesRecues`) : `age` (« oui » ou « non » et sa date), `profilEnrichi` (avec la date
  de chaque consentement), `departs`, `contacts: {envoyes, recus, ouverts}`, `blocagesFaits`, `signalementsFaits`,
  `contestations`. Règles :
  - une demande **envoyée** est exportée avec l'état **tel que le demandeur le voit** (`relecture`, `envoyee`,
    `sans_suite`, `ouvert`, `ferme`, `rejetee`) : jamais `refusee` ;
  - un contact ouvert est exporté **sans le moyen de contact de l'autre** ;
  - l'export ne contient **jamais** les signalements ni les blocages qui visent la personne, ni l'identité de ceux qui
    les ont faits, ni les données sous scellé de l'autre personne.
- **Suppression** (`DELETE /account`, même lot, réutilise `instructionsSuppressionCommunaute`) : tout ce qui précède est
  effacé. Côté de l'autre personne : ses demandes avec la personne supprimée disparaissent, ses contacts ouverts avec elle
  passent à « fermé » et le moyen de contact de la personne supprimée disparaît. **Exception** : si la personne fait
  l'objet d'un signalement ouvert ou de données sous scellé, la suppression est **différée** (§ 3.6) : le compte est fermé
  tout de suite (plus de connexion, plus rien de visible, pseudo libéré), mais les lignes sous scellé et la ligne
  `accounts` qui les porte restent jusqu'à la fin du scellé. La réponse le dit : `{"ok":true,"differe":"2027-12"}` (mois de
  l'effacement complet).

### 3.6 Preuves sous scellé et autorités

Pour qu'une victime puisse être aidée après une rencontre qui tourne mal, **bloquer ou signaler n'efface aucune preuve**.

- **Ce qui passe sous scellé** : entre les deux personnes concernées, les demandes (`demandes_contact`), les deux moyens
  de contact (`contact_moyens`), les départs à l'origine de la demande, les pseudos à ce moment, et les signalements.
- **Quand** : à tout signalement d'une personne, d'un départ ou d'une demande ; à tout blocage entre deux personnes qui ont
  eu une demande ou un contact (sans demande ni contact entre elles, il n'y a rien à garder) ; à toute suspension `mineur`.
- **Combien de temps** : **12 mois** après le dernier signalement ou blocage (colonne `scelle_jusqu_au`, posée par 0011
  sur les trois tables). Ensuite, la tâche de nuit efface. Base légale : constatation, exercice ou défense de droits en
  justice (RGPD, art. 17-3-e), à mentionner dans la page de confidentialité.
- **Qui y accède** : **le fondateur seul**, depuis la file de modération ; jamais les deux personnes (les lignes
  disparaissent de leurs vues, de leurs exports et des tâches d'effacement ordinaires). Chaque consultation écrit une ligne
  `journal_moderation` (action `consulter_scelle`).
- **Signaler aux autorités (DSA, art. 18)** : si une information laisse soupçonner une infraction qui menace la vie ou la
  sécurité d'une personne, le fondateur prévient **sans délai** les autorités du pays concerné (en France : police ou
  gendarmerie, ou la plateforme PHAROS), et leur remet sur réquisition les données sous scellé. Action
  `POST /moderation {action:"signalement_autorites", cible}` : elle écrit seulement la date et le pays dans le journal
  (jamais de texte) et prolonge le scellé jusqu'à ce que le fondateur le lève. Cette procédure est écrite dans les règles
  de la communauté.

---

## 4. Profil public enrichi

**Réutilise** `profils_publics`, `PUT /profil/moi`, `GET /profil/moi` et `GET /profil?pseudo=`. Colonnes ajoutées par la
migration 0010 (`ALTER TABLE … ADD COLUMN`, pas de reconstruction).

### 4.1 Les champs

| Champ | Valeurs | Source |
|---|---|---|
| `pseudo` | existe (3 à 20 caractères, unique). **Obligatoire** pour « Qui y va ? » et les demandes. | existe |
| `activites` | existe (9 sports) | existe |
| `niveau` | existe (`debutant`, `intermediaire`, `expert`) | existe |
| `paysFaits` | 0 à 60 codes ISO alpha-2 de `lieux.pays`, déclarés par la personne (jamais tirés du GPS ni du passeport de l'appareil sans son geste). Le serveur garde la date d'ajout de chaque pays (colonne `pays_faits`, JSON `{"PT":1765843200000}`), jamais rendue aux autres. | **nouveau** |
| `interets` | 0 à 8 parmi une liste fermée : `photo`, `faune`, `rando`, `yoga`, `cuisine_locale`, `musique`, `fete`, `calme`, `famille`, `van`, `camping`, `voile`, `peche`, `ecologie`, `culture`, `langues` | **nouveau** |
| `langues` | 1 à 6 codes ISO 639-1 (même liste fermée que § 2.2) | **nouveau** |
| `departs` | ses départs de « Qui y va ? » (§ 5) | **nouveau** (table `departs`, lot c) |
| `retours`, `mercis`, `membreDepuis`, `fondateur`, `verifie`, `gardien` | existent (passeport) | existe |
| `spots` | existe, **retiré des réponses servies aux autres** : seulement dans `GET /profil/moi` | changé |

Pas de bio libre, pas de photo de profil, pas d'âge, pas de ville : chaque texte libre se modère, et une seule personne
modère. La liste d'intérêts s'agrandit sur demande.

### 4.2 Qui voit quoi

Chaque champ a **son** niveau de visibilité, choisi par la personne :

| Niveau | Qui voit |
|---|---|
| `tous` | tout le monde, même sans compte (le site, les moteurs de recherche) |
| `membres` | les comptes connectés, avec un profil, **18 ans et plus**, non suspendus, non bloqués |
| `contacts` | les personnes avec qui un contact est ouvert (§ 6, lot c ; avant le lot c, `contacts` vaut `personne`) |
| `personne` | personne (la personne elle-même dans `GET /profil/moi`) |

| Champ | Niveaux permis | Par défaut |
|---|---|---|
| `activites`, `niveau` | `tous`, `membres`, `personne` | `tous` pour les profils existants (ils ont été créés publics), `personne` pour les nouveaux |
| passeport (`retours`, `mercis`, `gardien`) | `tous`, `membres`, `personne` | même règle |
| `paysFaits`, `interets`, `langues` | `tous`, `membres`, `contacts`, `personne` | `personne` |
| `departs` | `contacts`, `personne` | `personne` (« Qui y va ? » les montre par le lieu, jamais par la personne : § 5) |

Règles :
- **Profil visible seulement à 18 ans et plus.** Sans `majeur_confirme_le`, `GET /profil?pseudo=` répond `404` à tout le
  monde, et ses contenus ne sont pas rendus signés (§ 2.5). (Aujourd'hui, le passeport est public dès 15 ans : changement
  à valider, § 10.)
- **Plus aucune liste de spots chez les autres.** `spots:[{id, n, dernier}]` révélait le spot habituel d'un local, donc
  près de chez lui (contraire à G4). Il n'est rendu que dans `GET /profil/moi`, avec `dernier` au mois.
- **Consentement champ par champ.** `PUT /profil/moi` n'accepte un niveau autre que `personne` que si le corps nomme ce
  champ dans `visibilite`. Aucune valeur « tout public » d'un coup (`400 champ_invalide` pour `"*"`). Le serveur garde la
  date de chaque consentement (`visibilite` JSON : `{"paysFaits":{"v":"membres","le":1765843200000}}`), rendue à l'export.
- Un champ caché est **absent** de la réponse (pas `null`).
- Profil restreint ou mise en relation suspendue : `404` pour les autres.

### 4.3 Routes et réponses

`PUT /profil/moi` (corps existant + nouveaux champs, tous facultatifs) :
```json
{ "age18": true, "paysFaits": ["PT", "MA"], "interets": ["photo", "rando"], "langues": ["fr", "en"],
  "visibilite": { "paysFaits": "membres", "interets": "membres", "langues": "membres" } }
```
→ `200` avec le profil privé complet (forme de `GET /profil/moi`). Erreurs : `400 champ_invalide`, `409 age_verrouille`,
`403 age_18_requis` (`paysFaits`, `interets`, `langues` ou une visibilité autre que `personne` sans `majeur_confirme_le`),
existantes sinon.

`GET /profil/moi` ajoute :
```json
{ "majeur": true, "ageMin": 15, "ageRelation": 18, "relationSuspendue": false,
  "profil": { "…": "…", "paysFaits": ["PT","MA"], "interets": ["photo"], "langues": ["fr","en"],
              "spots": [{ "id": "ericeira", "n": 2, "dernier": "2026-10" }],
              "visibilite": { "activites": "tous", "niveau": "tous", "passeport": "tous", "paysFaits": "membres",
                              "interets": "membres", "langues": "membres", "departs": "personne" } } }
```

`GET /profil?pseudo=Lea_surf` (membre connecté, 18 ans et plus) :
```json
{ "pseudo": "Lea_surf", "fondateur": false, "verifie": false, "gardien": [], "membreDepuis": "2026-11",
  "activites": ["surf"], "niveau": "intermediaire",
  "paysFaits": ["PT", "MA"], "interets": ["photo"], "langues": ["fr", "en"],
  "retours": 3, "mercis": 5,
  "vu": "membres" }
```
`vu` dit à quel niveau la réponse est servie (`tous`, `membres`, `contacts`). Cache public seulement pour `tous`.
Limites : 60 par minute et par IP (existe) ; en plus 200 par jour et par compte pour les lectures `membres`.

---

## 5. « Qui y va ? »

**Ajoute** la table `departs` (migration 0011). Aucune route n'existe aujourd'hui. Les `tribu_dispos` (dates exactes,
privées à une tribu) ne sont pas réutilisées : elles n'ont pas la même règle de visibilité.

### 5.1 Déclarer un départ

`POST /departs`
```json
{ "id": "v_4b1c9e0d2a7f6e58", "zone": "pt-ericeira", "mois": "2027-03", "quinzaine": 2,
  "activites": ["surf"], "envies": ["sessions", "conseils"], "visible": true }
```
- Lieu : **exactement un** de `pays` ou `zone` (§ 2.2). **Jamais un spot, jamais une position.**
- Période : `mois` (`AAAA-MM`, du mois courant à 18 mois plus tard), `quinzaine` facultative (`1` = du 1er au 15,
  `2` = du 16 à la fin). Jamais de jour. La zone et la quinzaine ne sont montrées à l'autre **qu'après le double accord**
  (§ 6.3) ; avant, la carte ne dit que le pays et le mois.
- `envies` : 1 à 3 parmi `sessions` (pratiquer ensemble), `decouverte` (visiter), `conseils` (se donner des tuyaux).
- `visible` : `true` seulement par un geste explicite (« Me montrer dans Qui y va ? »), `false` par défaut. Un départ
  invisible reste dans le carnet de la personne, mais ne permet pas de voir les autres (§ 5.2, réciprocité).
- Réponses : `201 {"id":"v_…","visible":true}` ; renvoi : `200`. Erreurs : `400 champ_invalide`, `400 lieu_inconnu`,
  `403 age_18_requis`, `403 pseudo_requis`, `403 relation_suspendue`, `409 departs_complets` (5 départs actifs au plus),
  `429 rate_limited`, `503 qui_y_va_ferme`, `503 departs_pleins`.
- Pas de texte libre : rien à relire.

Autres routes : `GET /departs/miens` → `{ouvert, departs:[{id, lieu, mois, quinzaine, activites, envies, visible}]}`
(5 au plus, 60 lectures par minute et par compte) ; `POST /departs/visible {"id","visible"}` → `{ok, visible}` ;
`POST /departs/retirer {"id"}` → `{ok}` (effacement réel, sauf départ sous scellé : il disparaît des vues).

### 5.2 Voir qui y va

`GET /qui-y-va?depart=v_…` (on regarde **depuis son propre départ visible**)

```json
{
  "ouvert": true,
  "lieu": { "type": "pays", "id": "PT" },
  "mois": "2027-03",
  "cartes": [
    {
      "carte": "k_Q2hhcmdlIHV0aWxlIGNoaWZmcsOpZSBwYXIgbGUgc2VydmV1cg",
      "pays": "PT",
      "mois": "2027-03",
      "activites": ["surf"], "niveau": "intermediaire", "envies": ["sessions"],
      "langues": ["fr", "en"], "interets": ["photo"],
      "dejaDemande": false
    }
  ],
  "plus": false
}
```

Qui voit quoi :
- **Réciprocité.** Il faut un départ **visible** dans le même pays (au pays ou à une zone de ce pays) dont le mois est à un
  mois près. Sinon `403 depart_requis`. Ainsi, pour voir qui va au Portugal en mars, on se montre soi-même : on ne regarde
  pas sans être vu.
- Sont listées seulement les personnes 18 ans et plus, avec pseudo, départ visible, non suspendues, non restreintes,
  non bloquées dans un sens ou dans l'autre (§ 3.2), avec moins de 10 demandes reçues en attente (§ 6.4).
- **La carte ne nomme personne.** Ni pseudo, ni alias, ni badge `fondateur`/`verifie` (ils réduisent trop le groupe), ni
  zone, ni quinzaine : seulement le pays, le mois, les sports, le niveau, les envies, et `langues` et `interets` si la
  personne les a mis au niveau `membres` ou `tous`. Jamais l'âge, le pays d'origine, les autres départs, ni rien qui date
  au jour. Ainsi quelqu'un qui connaît un pseudo par ses récits signés ne peut pas apprendre « où et quand » en lisant
  les cartes. Le pseudo, la zone et la quinzaine ne s'ouvrent qu'après le double accord (§ 6.3).
- **`carte`** est un jeton chiffré : `k_` + base64url(AES-GCM(clé dérivée de `HASH_KEY` par HKDF avec l'étiquette
  `"carte"`, nonce aléatoire de 12 octets, contenu `{depart, lecteur: HMAC du lecteur, jour}`)), 100 caractères au plus.
  Il diffère d'un lecteur à l'autre et d'une lecture à l'autre, et l'app ne peut rien en tirer. Le serveur le relit en
  **un seul** déchiffrement (pas de recalcul d'empreintes), vérifie que le lecteur est bien celui du jeton, et l'accepte
  le jour même et le lendemain ; sinon `404 introuvable`. Pas de secret nouveau.

Apparaître et disparaître :
- On apparaît quand on déclare un départ visible ; on disparaît en le rendant invisible, en le retirant, à la fin de la
  période (fin du mois ou de la quinzaine), en bloquant (pour la personne bloquée), sur suspension ou restriction, sur
  réponse « non » à l'âge, à la suppression du compte. Un départ est effacé 30 jours après la fin de sa période (sauf
  scellé, § 3.6).

Anti-aspiration :
- 20 cartes au plus, **ordre tiré au hasard** une fois par jour et par lecteur (même ordre pendant la journée), `plus:true`
  s'il y en a davantage : jamais de total, jamais de liste complète, pas de pagination.
- Aucune recherche par pseudo, par texte, par carte ou par date ; aucune route « tous les départs » ; aucun départ dans
  `GET /profil` (sauf au niveau `contacts`).
- Limites : 20 lectures par jour et par compte ; 3 départs créés par jour et 10 par mois ; 5 départs actifs ; 120 par
  minute et par IP ; `DEPARTS_BUDGET_JOUR` pour tout le service.
- **Nouveaux comptes** (contourner un blocage en recréant un compte) : le premier départ visible d'un compte est refusé
  (`429 rate_limited`) si 3 comptes ont déjà fait leur premier départ visible depuis la même IP dans les 30 jours
  (empreinte HMAC de l'IP, gardée 30 jours, comme le Guard). Les demandes exigent en plus un compte de 7 jours (§ 6.2).
- Base vide ou personne au même endroit : `cartes:[]`, `plus:false`. L'app dit « Personne pour l'instant. Tu seras
  visible pour les prochains », jamais un chiffre.

---

## 6. Demande de contact à double accord

**Ajoute** les tables `demandes_contact` et `contact_moyens` (migration 0011). Réutilise la file de modération, les
signalements, les exposés, les blocages et le scellé (§ 3.6).

### 6.1 Ce qui s'ouvre après l'accord : le choix

**Choix : l'échange d'un moyen de contact choisi par chacun, pas de fil de discussion dans l'app.**

Chacun choisit **un** moyen à montrer à l'autre : `instagram` ou `telegram` (nom d'utilisateur). Pas de numéro de
téléphone ni d'e-mail : on ne peut pas vérifier qu'ils appartiennent à la personne, et donner ceux d'un tiers
l'exposerait. Le moyen n'est montré qu'à l'autre personne, et seulement quand les deux ont accepté.

Pourquoi pas un fil limité dans l'app :
- **Apple 1.2** demande pour le contenu des utilisateurs un filtre, le signalement, le blocage et un contact publié. Un fil
  privé ajoute des messages privés à filtrer, à signaler et à garder, et rapproche Ocean Buddy d'une app de rencontre ou de
  « chat » entre inconnus, ce qui attire un examen plus sévère.
- **DSA** : un fil privé fait d'Ocean Buddy l'hébergeur de chaque message (notification et action, motivation de chaque
  décision, conservation pour la preuve). L'échange d'un moyen de contact laisse la conversation chez un service qui a ses
  propres outils de blocage et de signalement.
- **Coût pour un fondateur seul** : un fil, même limité, ne se relit pas message par message. Il faudrait le modérer après
  coup, sur signalement, avec des messages privés dans la base : plus de données sensibles, plus de risque en cas de fuite,
  plus d'heures.
- **Risque assumé** : la conversation sort de l'app, donc hors de notre blocage, et l'autre peut garder le moyen qu'on lui
  a montré. L'effacement au bout de 30 jours ne protège **que nos données** : il ne reprend pas ce que l'autre a déjà noté.
  On le compense par les conseils de rencontre (§ 3.4, qui le disent), le choix d'un moyen qui n'est pas un numéro, le
  signalement `rencontre` qui suspend tout de suite et garde les preuves (§ 3.6).

### 6.2 Envoyer une demande

On ne demande un contact **que depuis une carte de « Qui y va ? »** (§ 5.2). Pas depuis un profil, un contenu ou une
réponse à ce stade (§ 10).

`POST /contacts`
```json
{ "id": "x_2f7a9c1e4b6d8a03", "depart": "v_4b1c9e0d2a7f6e58", "carte": "k_Q2hhcmdlIHV0aWxlIGNoaWZmcsOpZSBwYXIgbGUgc2VydmV1cg",
  "phrase": "p_session", "moyen": { "type": "instagram", "valeur": "exemple.voyageur" }, "conseils": "2026-12" }
```
- `phrase` : obligatoire, liste fermée écrite par l'équipe et traduite par l'app dans la langue de **celui qui reçoit** :
  `p_session` (« Je serai aussi là-bas à cette période. Une session ensemble ? »), `p_decouverte` (« Ça te dit de découvrir
  le coin ensemble ? »), `p_conseils` (« Tu connais déjà le coin ? J'aimerais quelques conseils. »).
- `texte` (message libre) : **fermé au départ** (`CONTACTS_TEXTE_LIBRE = "0"`) : présent → `400 champ_invalide`. S'il
  est ouvert un jour (accord de Thomas) : 10 à 280 caractères, filtre `filtrerConseil` (pas de lien, d'e-mail, de
  téléphone, de « @quelqu'un », de coordonnées), et la demande attend la relecture du fondateur (`etat:"relecture"`)
  avant d'être montrée. Sans texte, elle part tout de suite (`etat:"envoyee"`).
- `moyen` : le moyen que la personne **montrera** si l'autre accepte. Formats contrôlés : `instagram`
  `^[a-z0-9._]{1,30}$`, `telegram` `^[A-Za-z0-9_]{5,32}$`. Il est retiré dès le refus, l'expiration ou la fermeture
  (sauf scellé).
- Réponses : `201 {"id":"x_…","etat":"envoyee","expireLe":"2026-12-29"}` ; renvoi : `200`. (`expireLe` est au jour : il
  n'est montré qu'au demandeur lui-même.)
- Erreurs : `400 champ_invalide`, `400 conseils_requis`, `403 age_18_requis`, `403 pseudo_requis`,
  `403 relation_suspendue`, `403 compte_trop_recent` (compte de moins de 7 jours), `404 introuvable` (carte périmée ou
  d'un autre lecteur, personne bloquée ou partie : même réponse), `409 deja_demande` (une demande vers cette personne en
  cours, ou close il y a moins de 180 jours), `409 demandes_en_attente` (10 envoyées en attente au plus),
  `429 rate_limited`, `503 contacts_fermes`, `503 contacts_pleins`.

### 6.3 Répondre, sans que le refus se voie

`GET /contacts` (60 lectures par minute et par compte ; au plus 10 reçues, 10 envoyées et 20 ouvertes, les plus
récentes, avec `plus` par liste)
```json
{
  "ouvert": true,
  "conseils": "2026-12",
  "recues": [
    { "id": "x_2f7a9c1e4b6d8a03",
      "de": { "pseudo": "Tom_ride", "activites": ["surf"], "niveau": "intermediaire", "langues": ["fr"] },
      "pays": "PT", "mois": "2027-03",
      "phrase": "p_session", "recueLe": "2026-12-15", "expireLe": "2026-12-29" }
  ],
  "envoyees": [
    { "id": "x_…", "vers": { "pays": "PT", "mois": "2027-03", "activites": ["surf"] }, "etat": "envoyee",
      "expireLe": "2026-12-29" }
  ],
  "ouverts": [
    { "id": "x_…", "avec": { "pseudo": "Lea_surf" }, "moyen": { "type": "instagram", "valeur": "exemple.voyageuse" },
      "lieu": { "type": "zone", "id": "pt-ericeira" }, "periode": { "mois": "2027-03", "quinzaine": 2 },
      "ouvertLe": "2026-12-16", "effaceLe": "2027-01-15" }
  ]
}
```
- `recues[].de` : le pseudo du demandeur (il l'a montré en envoyant), ses `activites` et `niveau` selon leur niveau de
  visibilité, et `langues` et `interets` **seulement** s'il les a mis au niveau `membres` ou `tous` : exactement ce que
  montrerait sa carte, plus son pseudo. Un champ caché est absent.
- `envoyees[].vers` ne nomme pas la personne : rien de plus que la carte.
- `ouverts[]` : le pseudo, le moyen, la zone et la quinzaine de l'autre s'ouvrent ici, des deux côtés. Les dates au jour
  ne sont lues que par les deux intéressés.

`POST /contacts/repondre`
- Accepter : `{"id","accepte":true,"moyen":{…},"conseils":"2026-12"}` → `{"ok":true,"etat":"ouvert"}`. Les deux voient
  alors le moyen de l'autre dans `ouverts`.
- Refuser : `{"id","accepte":false}` → `{"ok":true,"etat":"refusee"}`. **Refus silencieux** : celui qui a demandé voit
  `envoyee` jusqu'à `expireLe`, puis `sans_suite`, exactement comme une demande restée sans réponse (y compris dans son
  export). Rien ne distingue un refus d'un oubli.
- Erreurs : `404 introuvable`, `409 deja_repondu`, `400 conseils_requis`, `403 age_18_requis`.

`POST /contacts/fermer {"id"}` → `{"ok":true}` : ferme un contact ouvert pour les deux et retire les deux moyens.

`POST /contacts/signaler {"id","motif",…}` : comme § 3.3 (cible `demande`), aussi pour une demande fermée par blocage.

États d'une demande (base) : `relecture` → `envoyee` → `ouvert` | `refusee` | `expiree` ; `ferme` ; `rejetee` (texte
refusé par le fondateur, seulement si le texte libre est ouvert). Ce que voit le **demandeur** : `refusee` et `expiree`
deviennent `envoyee` puis `sans_suite` à `expireLe`. Ce que voit le **destinataire** : `refusee` ; il ne voit jamais une
demande en `relecture` ni `rejetee`.

### 6.4 Durées, limites, blocage

- Une demande expire **14 jours** après son envoi (ou à la fin du départ visé, si c'est avant).
- Un contact ouvert montre les moyens **30 jours**, puis les efface (tâche de nuit) ; on peut le fermer avant.
- Le moyen du demandeur est effacé dès le refus ou l'expiration ; celui des deux, à la fermeture ou au bout des 30 jours.
- Une demande close (sans moyen ni texte) est gardée **180 jours** pour la règle « une demande par paire », puis effacée.
- Tout ce qui est sous scellé (§ 3.6) échappe à ces effacements jusqu'à la fin du scellé.
- Limites : 3 demandes envoyées par jour, 10 par semaine ; 10 envoyées en attente ; une personne reçoit 10 demandes en
  attente au plus (au-delà, ses cartes ne sont plus montrées jusqu'à ce qu'elle réponde) ; une demande par paire et par
  180 jours ; `CONTACTS_BUDGET_JOUR` pour tout le service.
- Blocage : § 3.2 (tout se ferme et disparaît des vues, les preuves restent sous scellé, rien n'est notifié).
- Pas de notification poussée à ce stade (`TRIBU-CONTRAT.md` § 0.11) : l'app lit `GET /contacts` et affiche une pastille.

---

## 7. Questions et réponses à ceux qui y étaient

Sur le modèle commun : `type: "question"` et `type: "reponse"` dans les apports (§ 2). Le code de `src/questions.js` y
passe.

- **Poser** : compte + profil (15 ans et plus, comme les autres contenus). Rattachée à un spot, un pays ou une zone.
  Relue avant d'être visible. Close par l'auteur (`POST /apports/clore`) ou après 30 jours (repris).
- **Qui répond : seulement ceux qui y sont allés.** Deux preuves, une seule suffit :
  1. **un récit publié** : un retour visible (`retours`, 24 mois) sur ce spot, ou sur un spot de ce pays ou de cette zone,
     ou un `recit` visible au même lieu. La réponse porte le badge « Y est allé·e (récit publié) ». Seule preuve possible
     pour les 15 à 17 ans et quand le profil enrichi est fermé ;
  2. **une déclaration** (18 ans et plus, `PROFIL_ENRICHI_OUVERT = "1"`) : `origine` `jy_etais`, `local` ou `pro` dans la
     réponse **et** le pays dans ses `paysFaits`, **ajouté avant la création de la question** (date gardée par pays,
     § 4.1). Ajouter 60 pays d'un coup n'ouvre donc pas le droit de répondre aux questions déjà posées. Badge « Dit y être
     allé·e ».
  Sinon `403 pas_y_etre_alle`. L'origine `lu` n'est pas admise. L'auteur ne répond pas à sa propre question
  (`403 propre_question`). Une réponse par personne (`409 deja_repondu`), 20 au plus par question
  (`409 reponses_completes`). Chaque réponse est relue.
- **Lire** : `GET /apports?…&type=question` (questions du lieu, avec `reponses: n` et `close`) et
  `GET /apports/question?id=c_…` → `{question:{…comme § 2.6, close}, reponses:[{…comme § 2.6, preuve:"recit"|"declaration"}]}`.
- **Prévenir sans notification poussée** :
  - l'auteur voit `reponses: {visibles, nouvelles}` dans `GET /apports/miens` (pastille dans l'app) ;
  - ceux qui peuvent répondre voient `GET /apports/a-repondre` → `{questions:[…10 au plus]}` : questions visibles, non
    closes, sur les lieux où ils ont une preuve, sans réponse de leur part, sans personne bloquée. 30 lectures par jour.
- Les questions sont publiques et lisibles sans compte, comme aujourd'hui. Une réponse n'ouvre **jamais** un contact :
  pas de bouton « écrire à cette personne » (§ 10).
- Interrupteur : on réutilise le nom `QUESTIONS_OUVERTES` pour le nouveau modèle. `QUESTIONS_RELECTURE` disparaît : tout
  est relu.

---

## 8. Interrupteurs, migrations, accord de Thomas

### 8.1 Interrupteurs (`wrangler.toml`)

Seul `"1"` exactement ouvre. Toute autre valeur ferme : écritures `503 <service>_ferme(s)`, lectures `200` vides avec
`ouvert:false`, l'app n'affiche rien du service.

| Nom | Livré | Ouvre | Dépend de |
|---|---|---|---|
| `APPORTS_OUVERTS` | `"0"` (existe) | `info`, `commentaire` | `RETOURS_OUVERTS`, 0007 et 0009 |
| `GENS_CONTENUS_OUVERTS` | `"0"` (nouveau) | `bon_plan`, `piege`, `coutume`, `recit` | `APPORTS_OUVERTS`, `src/lieux-index.js` |
| `QUESTIONS_OUVERTES` | `"0"` (existe, nouveau sens) | `question`, `reponse` | `APPORTS_OUVERTS` ; la preuve par déclaration demande aussi `PROFIL_ENRICHI_OUVERT` (sinon seule la preuve par récit compte) |
| `PROFIL_ENRICHI_OUVERT` | `"0"` (nouveau) | champs du § 4, niveaux `membres` et `contacts` | `RETOURS_OUVERTS`, 0010 |
| `QUI_Y_VA_OUVERT` | `"0"` (nouveau) | départs et cartes (§ 5) | `PROFIL_ENRICHI_OUVERT`, 0011 |
| `CONTACTS_OUVERTS` | `"0"` (nouveau) | demandes de contact (§ 6) | `QUI_Y_VA_OUVERT` |
| `PEPITES_OUVERTES` | `"0"` (existe) | **reste fermé** : pépites gelées (§ 2.1) | — |

Réglages (pas des ouvertures) : `CONTACTS_TEXTE_LIBRE = "0"` (message libre des demandes fermé ; `"1"` l'ouvre, avec
relecture du fondateur obligatoire), `CONSEILS_VERSION = "2026-12"`, `DEPARTS_BUDGET_JOUR = "200"`,
`CONTACTS_BUDGET_JOUR = "50"`, `ALERTES_BUDGET_JOUR = "10"`, `DELAI_TRAITEMENT = "48 h"`,
`RETOURS_REGLES_VERSION = "2027-01"` (au lot a, pour poser la question d'âge à tous).

Observation : `AVIS_OUVERTS` vaut `"1"` dans `wrangler.toml` (seul interrupteur ouvert). Le Worker n'étant pas déployé,
cela n'ouvre rien aujourd'hui ; à remettre à `"0"` ou à confirmer avec Thomas avant tout déploiement.

### 8.2 Migrations à écrire

Toutes suivent la règle de la maison : pas de migration descendante, retour arrière par le code, échec dès la première
instruction si relancée. Chaque lot ne dépend que de ses migrations et de celles des lots précédents.

| Fichier | Lot | Contenu |
|---|---|---|
| `0009_gens_contrat.sql` | a | **`apports_spots` reconstruite sur place** (même nom) : `spot_id` devient facultatif, ajout de `pays`, `zone` (CHECK : exactement un des trois), `langue`, `sujet`, `vise`, `vecu`, `question_id` (FK vers `apports_spots`), `close_le`, `reponse_concernee` (JSON), `controle_le`, `scelle_jusqu_au`, types élargis avec leurs CHECK. **Ordre imposé** (les clés étrangères de 0007 effaceraient les mercis en cascade au `DROP`) : créer `apports_spots_v2` et `apport_mercis_v2` ; copier les apports, puis les mercis ; `DROP TABLE apport_mercis` (l'enfant) puis `DROP TABLE apports_spots` ; renommer les deux `_v2` ; recréer les index. Un test le prouve sur une base remplie. Reconstruction des listes fermées une seule fois pour les lots a à d : `signalements_contenus` et `signalements_suivi` (cibles `personne`, `depart`, `demande` ; motifs `mineur`, `faux_profil`, `harcelement`, `arnaque`, `rencontre` ; colonne `vise_user_id` ; index `signalements_vise`), `decisions_motifs` (cible `personne` ; décisions `suspension_relation`, `retablissement_relation`, `age_leve`, `demande_rejetee`, `signaleur_abusif` ; colonnes `conteste_le`, `contestation`), `journal_moderation` (actions `droit_de_reponse`, `suspendre_relation`, `retablir_relation`, `lever_age`, `publier_demande`, `rejeter_demande`, `auto_suspension`, `signaleur_abusif`, `consulter_scelle`, `signalement_autorites`). `profils_publics` : `ADD COLUMN majeur_confirme_le`, `mineur_declare_le`, `relation_suspendue_le`, `signalements_infondes`. `CREATE INDEX blocages_cle ON blocages(auteur_masque)`. |
| `0010_profil_enrichi.sql` | b | `profils_publics` : `ADD COLUMN pays_faits` (JSON code → date d'ajout), `interets`, `langues`, `visibilite` (JSON avec CHECK `json_valid` et longueur). |
| `0011_qui_y_va.sql` | c | `departs` (id `v_…`, user_id, pays \| zone, mois, quinzaine, activites, envies, visible, cree_le, maj_le, scelle_jusqu_au) ; `demandes_contact` (id `x_…` avec CHECK `GLOB 'x_*'`, de, vers, depart_id, depart_vise_id, phrase, texte, etat, cree_le, expire_le, ouvert_le, ferme_le, scelle_jusqu_au) ; `contact_moyens` (demande_id, user_id, type `instagram`\|`telegram`, valeur, efface_le, scelle_jusqu_au) ; `relation_ip` (empreinte d'IP, jour, pour la limite des nouveaux comptes, § 5.2). Toutes `ON DELETE CASCADE` depuis `accounts` : la suppression différée (§ 3.5) garde la ligne `accounts` tant qu'un scellé court. |
| aucune | d | tout est posé par 0009. |

Plus tard, après accord : une migration de ménage qui supprime `questions_spots`, `reponses_questions`, `reponse_mercis`
et, si Thomas le confirme, les pépites publiques.

### 8.3 Ce qui demande l'accord écrit de Thomas

Avant **chaque** geste, séparément : appliquer chacune des migrations 0009, 0010, 0011 ; passer à `"1"` chacun des
interrupteurs du § 8.1 et `CONTACTS_TEXTE_LIBRE` ; déployer le Worker ; changer le seuil d'âge du passeport public
(15 → 18), retirer les spots du profil public et mettre au mois les dates des contenus signés ; publier les règles de la
communauté (question d'âge, règle de doute, scellé, article 18), la page de confidentialité et l'étiquette Apple mises à
jour pour le profil enrichi, « Qui y va ? » et les demandes ; mettre une version de l'app avec ces écrans sur l'App Store ;
ouvrir quoi que ce soit au connecteur des agents. Et deux conditions de fond : une relecture quotidienne de la file, tenue
par Thomas ; l'avis d'un juriste sur les pièges et le droit de réponse avant d'ouvrir `GENS_CONTENUS_OUVERTS`.

---

## 9. Découpage en lots

Chaque lot se teste seul, avec ses interrupteurs fermés puis ouverts dans le banc d'essai, sur les seules migrations des
lots déjà faits. Les tests **exécutent** le Worker (`tests/ob-api-helpers.mjs`, `node:sqlite` avec les vraies
migrations) : pas de test qui lit seulement le code, sauf ceux qui vérifient `wrangler.toml` et `src/mcp.js`.

**Avant le lot (a), ménage proposé (accord de Thomas)** : retirer le code mort (`supabase/migrations/20260923_community.sql`,
`community-config.js`, `trip-sharing.js`), mettre à jour les contrats périmés (`RETOURS-CONTRAT.md` sur les questions,
`TRIBU-CONTRAT.md` sur Apple et l'âge).

### Lot (a) : contrat et sécurité — `tests/ob-api-gens.test.mjs`

Code : `src/age.js`, `src/lieux-index.js` (+ script), `src/apports.js` élargi (types, lieux, corps de 8 192 octets),
`src/retours.js` (blocage réciproque, signature réservée aux majeurs, dates au mois, spots retirés du profil public, âge),
`src/pepites.js` (`recalculerGardien` compte les apports), `src/motifs.js` (contestation), `POST /personnes/signaler`
(cible `personne` seulement), `POST /blocages {"pseudo"}`, alertes urgentes, migration 0009.
Tests :
1. La migration 0009 sur une base 0001 à 0008 remplie : apports, **mercis**, signalements et exposés conservés ; la table
   s'appelle toujours `apports_spots`.
2. Chaque type nouveau : `POST` → `201 attente` ; invisible en lecture ; visible après `publier_apport` ; `retirer` efface.
3. Rattachement : aucun ou deux → `400 champ_invalide` ; `pays:"XX"` → `400 lieu_inconnu` ; `info` sur un pays →
   `400` ; `coutume` sur un spot → `400` ; `?pays=` sans `inclure` ne rend pas les zones, avec `inclure=zones` les rend ;
   `total` suit ce que couvre la requête.
4. Langue : absente ou hors liste → `400` ; `langue:"th"` → étiquette `langue_non_filtree` ; un récit de 1 000 caractères
   thaïs passe, 1 001 → `400`.
5. Relecture renforcée : `vise:commerce`, `sujet:louer` avec `vise:aucun`, et un texte avec « escroc » → `renforcee` ;
   `publier_apport` sans `controle` → `400 controle_requis` ; `droit_de_reponse` (`qui` établissement ou personne) →
   `reponseConcernee` en lecture.
6. Fermé : `GENS_CONTENUS_OUVERTS = "0"` → `403 type_ferme` pour les nouveaux types, `info` marche encore.
7. G4 : sur toutes les réponses du lot lues par un autre que l'auteur, aucune clé `user_id`, `email`, `lat`, `lon`,
   aucune clé `spots` dans `GET /profil?pseudo=` ; toute date liée à un pseudo est `AAAA-MM` (retours signés, `date` et
   `verifieLe` des contenus signés).
8. Âge : un profil de 16 ans qui signe → contenu rendu avec `pseudo:null` ; `age18:false` → `majeur:false`, profil `404`
   pour les autres ; `age18:true` le lendemain → `409 age_verrouille` ; `lever_age` → exposé ; tribu →
   `403 age_18_requis` ; règles `2027-01` non acceptées → `403 regles_requises`.
9. Blocage réciproque : A bloque B → A ne voit plus les contenus signés de B, B connecté ne voit plus ceux de A ;
   `GET /profil` → `404` dans les deux sens ; débloquer rétablit ; un masque `bloc-anon` ne bloque pas la personne ;
   le plan de requête de « qui me bloque » utilise `blocages_cle`.
10. Signaler une personne : accusé ; `cible_id` stable après un changement de pseudo ; `mineur` d'un signaleur fiable →
    `relation_suspendue_le` et exposé « automatique » ; même motif depuis un compte de 2 jours → aucune mesure ;
    deuxième `mineur` du jour → `429` ; 3 signaleurs fiables → suspension ; sans compte → `401` ; `mineur` → alerte
    envoyée, sans texte ni pseudo.
11. `POST /decisions/contester` : une fois, dans les 6 mois, puis `409` ; entre dans la file.
12. Export et suppression : `age`, `profilEnrichi` (vide à ce lot), `signalementsFaits`, `contestations` présents ;
    jamais les signalements qui visent la personne ; suppression d'un compte signalé → `differe`, plus de connexion,
    signalement toujours lisible par le fondateur.
13. `wrangler.toml` : les interrupteurs du § 8.1 valent `"0"`, `CONTACTS_TEXTE_LIBRE` vaut `"0"` ; `src/mcp.js` ne nomme
    aucune table nouvelle.
14. G1 : base vide → toutes les lectures du lot rendent des listes vides.
15. Gardien : 5 « Merci » sur un apport signé visible comptent pour le Gardien du spot.

### Lot (b) : profil public enrichi — `tests/ob-api-profil-enrichi.test.mjs`

Code : `src/retours.js` (`profilEcrire`, `profilPublic`, `profilMoi`), migration 0010.
Tests :
1. Matrice de visibilité : chaque champ × chaque niveau × lecteur (sans compte, membre majeur, membre mineur, personne
   bloquée, soi-même) → champ présent ou absent. Le niveau `contacts` vaut `personne` à ce lot.
2. Valeurs par défaut : nouveau profil = tout à `personne` ; profil existant = `activites`, `niveau`, passeport à `tous`.
3. Consentement : `visibilite` sans nommer le champ, ou `"*"` → `400` ; la date de chaque consentement est exportée.
4. Mineur ou sans réponse d'âge : `GET /profil` → `404` pour tous ; `paysFaits` ou `membres` demandé →
   `403 age_18_requis`.
5. Listes fermées (`paysFaits`, `interets`, `langues`) : hors liste ou trop longues → `400` ; la date d'ajout de chaque
   pays est gardée et jamais rendue aux autres.
6. Limites : 200 lectures `membres` par jour ; `cache-control` public seulement au niveau `tous`.
7. Fermé : `PROFIL_ENRICHI_OUVERT = "0"` → les champs nouveaux sont refusés en écriture et absents en lecture.

### Lot (c) : « Qui y va ? » et demandes à double accord — `tests/ob-api-qui-y-va.test.mjs`

Code : `src/qui-y-va.js` (départs, cartes chiffrées, demandes, scellé), branché dans `src/communaute-moderation.js`,
`src/communaute-compte.js`, `src/motifs.js`, `src/index.js` ; `POST /personnes/signaler` et `POST /blocages` élargis aux
cibles `carte` et `demande` ; migration 0011 ; tâche de nuit (expirations, effacements, fin des scellés).
Tests (horloge simulée) :
1. Départ : spot ou position → `400` ; mois passé ou à plus de 18 mois → `400` ; 6ᵉ départ actif → `409`.
2. Réciprocité : sans départ visible dans le même pays à un mois près → `403 depart_requis` ; avec → cartes.
3. Une zone voit les départs « pays » de son pays et inversement ; un autre pays, jamais.
4. 25 personnes → 20 cartes et `plus:true` ; même ordre dans la journée ; autre ordre le lendemain ; jamais de total.
5. **Carte anonyme** : aucune clé `pseudo`, `zone`, `quinzaine`, `fondateur`, `verifie` ; deux lectures donnent deux
   jetons différents ; un jeton lu par un autre lecteur, ou après le lendemain → `404 introuvable`.
6. Mineur, suspendu, restreint, sans pseudo, départ invisible, bloqué dans un sens ou l'autre, 10 demandes reçues en
   attente : absent des cartes.
7. Demande : sans `conseils` → `400` ; avec `texte` → `400` (texte libre fermé) ; compte de 6 jours → `403` ;
   `moyen` de type `whatsapp` ou `email` → `400`.
8. **G3** : avant l'acceptation, aucune réponse au demandeur ne contient le pseudo, la zone, la quinzaine ni le moyen de
   l'autre, et aucune réponse au destinataire ne contient le moyen du demandeur ; après, chacun voit ceux de l'autre et
   seulement ceux-là. `recues[].de` respecte les niveaux de visibilité du demandeur.
9. **Refus silencieux** : après un refus, le demandeur lit `envoyee` jusqu'à `expireLe`, puis `sans_suite`, dans
   `GET /contacts` **et dans son export** ; même suite d'états pour une demande ignorée ; le moyen du demandeur est
   effacé dès le refus.
10. Expiration à 14 jours ; moyens effacés à 30 jours ; `fermer` efface les deux moyens ; demande close effacée à
    180 jours.
11. Limites : 4ᵉ demande du jour → `429` ; même paire dans les 180 jours → `409 deja_demande` ; 4ᵉ premier départ
    visible depuis la même IP en 30 jours → `429`.
12. **Scellé** : blocage pendant un contact ouvert → tout disparaît des deux vues et des exports, la personne bloquée lit
    `404`, le fondateur voit la demande et les deux moyens ; la demande reste signalable par les deux ; la tâche de nuit
    ne l'efface pas avant 12 mois ; `signalement_autorites` prolonge le scellé.
13. Suspension `mineur` : contacts ouverts fermés et moyens retirés tout de suite des vues ; demandes des adultes en tête
    de file.
14. Suppression d'un compte : l'autre voit le contact « fermé », sans le moyen ; avec un scellé en cours, suppression
    différée.
15. Export : `departs`, `contacts` présents, jamais `refusee` côté demandeur, jamais le moyen de l'autre.
16. `src/mcp.js` ne nomme ni `departs`, ni `demandes_contact`, ni `contact_moyens`.

### Lot (d) : questions et réponses — `tests/ob-api-gens-questions.test.mjs`

Code : `src/apports.js` (types `question` et `reponse`, `POST /apports/clore`, `GET /apports/question`,
`GET /apports/a-repondre`), retrait de `src/questions.js` et des routes `/questions*`.
Tests :
1. Question sur un spot, un pays, une zone : `attente`, puis visible ; `clore` par l'auteur → `close:true`.
2. Répondre avec un récit publié sur un spot du pays → badge `recit` ; avec `jy_etais` et le pays dans `paysFaits` ajouté
   avant la question → `declaration` ; pays ajouté après la question → `403 pas_y_etre_alle` ; profil enrichi fermé →
   seule la preuve par récit compte ; origine `lu` → `400`.
3. Propre question → `403` ; deuxième réponse → `409` ; 21ᵉ → `409` ; question close (30 jours ou par l'auteur) → `409`.
4. `GET /apports/miens` : `nouvelles` augmente à la publication d'une réponse, revient à 0 après lecture.
5. `GET /apports/a-repondre` : ne liste que les questions où la personne a une preuve, ni les siennes, ni celles d'une
   personne bloquée.
6. Les anciennes routes `/questions` répondent `404`.

---

## 10. Questions à Thomas

1. **Âge** : 15 ans pour publier un contenu (non signé avant 18 ans), 18 ans pour signer, le profil public, « Qui y
   va ? », les demandes et les tribus. D'accord, ou 18 ans partout ?
2. **Question d'âge posée à tous** avec la nouvelle version des règles (janvier 2027) : chaque membre devra la réaccepter
   une fois. D'accord ?
3. **Profil public** : visible seulement à 18 ans et plus, et sans la liste des spots (seulement le nombre de retours et
   de « Merci »). D'accord ?
4. **Dates** des contenus signés au mois au lieu du jour. D'accord ?
5. **Après l'accord** : échange d'un Instagram ou d'un Telegram seulement (ni téléphone, ni e-mail), plutôt qu'un fil
   dans l'app. D'accord ?
6. **Cartes anonymes** : « Qui y va ? » ne montre ni pseudo, ni zone, ni quinzaine avant le double accord. C'est moins
   « humain » au premier regard, mais c'est la seule façon d'empêcher qu'on suive quelqu'un. D'accord ?
7. **Réciprocité** : il faut se montrer dans « Qui y va ? » pour voir les autres. D'accord ?
8. **Messages libres des demandes** : fermés au départ (seulement les trois phrases toutes faites). Tu les ouvriras plus
   tard, avec ta relecture de chacun ?
9. **Preuves sous scellé 12 mois** après un signalement ou un blocage, lisibles par toi seul, et suppression différée
   d'un compte signalé. D'accord ? Tu acceptes de prévenir la police (ou PHAROS) en cas de danger pour une personne ?
10. **Alertes urgentes** par e-mail (signalements « mineur » et « rencontre »), avec un objectif de décision en 24 h.
    Tenable pour toi ?
11. **Demander un contact** seulement depuis « Qui y va ? » au début, pas depuis un profil ni une réponse. D'accord ?
12. **Répondre aux questions** : récit publié **ou** déclaration « j'y suis allé » avec le pays ajouté avant la question.
    Assez strict ?
13. **Pas de bio libre** pour l'instant, une liste fermée de centres d'intérêt. D'accord ?
14. **Zones** : celles de la culture (78 aujourd'hui). Faut-il des régions plus larges (Algarve, Bali) ?
15. **Pièges qui visent quelqu'un** : relecture renforcée, droit de réponse ouvert à toute personne visée. On fait
    relire les délais (3 mois, 3 jours) et la page par un juriste **avant** d'ouvrir les pièges ?
16. **Pépites publiques gelées**, remplacées par le `bon_plan` (sans photo pour l'instant). D'accord ?
17. **Ménage** : on retire l'ancien schéma Supabase, `community-config.js` et `trip-sharing.js` ?
18. **`AVIS_OUVERTS = "1"`** : on le remet à `"0"` jusqu'au déploiement ?

---

## 11. Remarques des critiques écartées

Toutes les autres remarques des deux critiques sont reprises dans le texte ci-dessus. Celles-ci ne le sont pas, ou
seulement en partie :

- **Alias propre à chaque lecteur sur la carte** (sécurité, 1) : remplacé par une carte sans aucun nom ; un alias n'apporte
  rien que le jeton `carte` ne fasse déjà, et c'est un identifiant de plus à tenir.
- **Scellé à chaque blocage, quel qu'il soit** (sécurité, 2) : seulement quand les deux personnes ont eu une demande ou un
  contact ; sinon il n'y a aucune preuve à garder, et garder 12 mois de données sans raison irait contre le RGPD.
- **Limite par appareil** (sécurité, 12) : écartée ; elle demanderait une empreinte de l'appareil, contraire à la
  confidentialité promise et aux règles d'Apple. On garde la limite par IP et le compte de 7 jours.
- **« Décision sous 24 h »** (sécurité, 6 et 7) : gardée comme objectif interne, pas comme promesse affichée ; un
  fondateur seul ne peut pas la garantir, l'app affiche le délai habituel réel (`DELAI_TRAITEMENT`).
- **Faire des pépites le `bon_plan` avec photo** (architecture, 1, seconde option) : écartée pour l'instant ; la photo
  passe par R2 et une relecture d'image, hors du périmètre ; on gèle les pépites (première option).
- **Créer dès 0009 les tables vides de 0011** (architecture, 4, seconde option) : écartée ; on déplace plutôt les tests au
  lot (c), pour que chaque migration n'apporte que ce que son lot utilise.
- **Relever le plafond de `filtrerConseil`** (architecture, 3, première option) : écartée ; on ramène le récit à 1 000
  caractères, ce qui garde un seul plafond pour tous les textes filtrés.
