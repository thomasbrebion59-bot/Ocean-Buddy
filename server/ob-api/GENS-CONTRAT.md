# Le contenu des gens et la mise en relation : proposition de contrat (ob-api)

**PROPOSITION du 15 décembre 2026, révision 2 (même jour). Rien n'est écrit dans le code, rien n'est déployé, aucune
migration n'est appliquée.**
Révision 1 : après deux critiques (sécurité des personnes et droit ; architecture). Révision 2 : après l'étude de
l'existant du 15 décembre (`OceanBuddy-travail-en-cours/etude-plateforme-humaine-15-dec/SYNTHESE.md`, détail dans A.md à
F.md : C = sécurité des rencontres, D = droit des avis et des commerces, E = Apple) et les remarques de la session données
(brancher plus tard les **établissements** issus d'OpenStreetMap sans tout reconstruire).
Ce texte attend la lecture et les réponses de Thomas (§ 10) avant le premier lot. Les remarques que ce texte n'a pas
reprises, ou seulement en partie, sont listées avec leur motif au § 11. Ce qui viendra plus tard, avec son propre contrat,
est au § 12.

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

**Préfixes d'identifiants.** Un identifiant donné par l'app est son préfixe puis `[a-z0-9]{16,32}` ; un renvoi ne double
pas. Tous les préfixes, existants et nouveaux :

| Préfixe | Ce qu'il désigne | Où |
|---|---|---|
| `a_` | avis (0002) ; réponse **gelée** (`reponses_questions`, 0004) | existe : deux tables distinctes qu'aucune route de ce contrat ne vise ensemble |
| `c_` | contenu des gens (`apports_spots`) | existe (0007), tous les types |
| `d_` | demande de secret de tribu | existe (0004) |
| `g_` | pépite | existe (0004), gelée |
| `i_`, `o_`, `t_` | invitation, sac, tribu | existe (0004, 0005) |
| `m_` | exposé des motifs | existe (0006) |
| `n_` | proposition de spot | existe (0008) |
| `p_` | **photo** d'un retour ou d'une pépite | existe (0003, 0004, `idAleatoire("p_")` dans `src/retours.js` et `src/pepites.js`) |
| `q_` | question **gelée** | existe (0004) |
| `r_` | retour | existe (0003) |
| `s_` | suivi d'un signalement (accusé) | existe (0006) |
| `u_` | personne visée par un signalement : empreinte, jamais le compte (§ 3.3) | **nouveau** (0009) |
| `v_` | départ de « Qui y va ? » | **nouveau** (0011) |
| `x_` | demande de contact | **nouveau** (0011) |
| `k_` | carte de « Qui y va ? » : jeton chiffré, jamais stocké, 100 caractères au plus (§ 5.2) | **nouveau** |
| `l_` | établissement (école, loueur, café, hébergement, point d'eau, douche), puis 16 à 32 `[a-z0-9]` | **réservé** (0009, § 2.8) |

Le préfixe `p_` servait trois fois dans la révision 1 (photos dans le code, cible `personne`, phrase `p_session`). Les
photos existent dans la base : elles le gardent. La cible `personne` passe à `u_` et les phrases des demandes deviennent
des codes sans préfixe (`session`, `decouverte`, `conseils`, § 6.2), puisque rien de cela n'est écrit. Plus aucun préfixe
nouveau n'est partagé : une cible `{"demande":"x_…"}` ou `{"etablissement":"l_…"}` n'est jamais ambiguë.

**Les mots.** Dans ce texte, « lieu » veut dire un spot, un pays ou une zone. Un **établissement** est un objet à part
(une adresse précise, tirée plus tard d'OpenStreetMap), rattaché à un spot : `{"type":"etablissement","id":"l_…"}`. Le
champ JSON `lieu` d'un contenu dit son rattachement : un lieu, ou un établissement (§ 2.8).

---

## 1. Principes et garde-fous (règles vérifiables)

Chaque garde-fou du cap devient une règle que l'on prouve en **exécutant** le Worker (banc `tests/ob-api-helpers.mjs` :
D1 simulée par `node:sqlite` avec les vraies migrations, clés étrangères actives, Guard réel).

| N° | Garde-fou | Règle vérifiable |
|---|---|---|
| G1 | Jamais de faux membres, faux avis ni faux chiffres | Le serveur ne crée **aucune** ligne de contenu, de profil, de départ ou de demande hors d'une route appelée par un compte. Base vide : toutes les lectures rendent des listes vides. Aucun compteur public de personnes : « Qui y va ? » rend au plus 20 cartes et `plus:true|false`, jamais un total. Les exemples n'existent que dans `tests/`. |
| G2 | 18 ans et plus pour toute mise en relation | Toute route de « Qui y va ? », des demandes de contact et du profil enrichi répond `403 age_18_requis` tant que le profil n'a pas `majeur_confirme_le` (lectures comprises : `GET /contacts` et `GET /departs/miens`, sans profil aussi ; service fermé, elles rendent `200` vide comme pour tous). Un profil qui a répondu « non », ou dont la mise en relation est suspendue, ne peut ni apparaître, ni demander, ni recevoir. Sans `majeur_confirme_le`, un contenu n'est jamais rendu signé (§ 3.1). |
| G3 | Un contact ne s'ouvre qu'avec l'accord des deux | Aucune réponse JSON ne contient le moyen de contact ni le pseudo de l'autre personne tant que les deux n'ont pas accepté (le destinataire voit le pseudo du demandeur, qui l'a choisi en envoyant). Aucune route ne transmet un texte libre d'un membre à un autre ; le message libre d'une demande est fermé au départ (§ 6.2). |
| G4 | Jamais de position exacte d'une personne ni de dates précises visibles par tous | Aucune réponse lue par un autre que l'intéressé ne contient une date au jour liée à un pseudo : format `AAAA-MM` seulement. **Seule exception** : dans `GET /contacts`, les dates au jour d'une demande (`recueLe`, `expireLe`, `ouvertLe`, `effaceLe`) sont lues par les deux personnes de cette demande et par personne d'autre ; elles datent la demande, jamais un voyage ni une position. **Pas de jour par le rang** : dans toutes les listes publiques (retours, contenus, questions gelées), les dates rendues sont au mois pour **tous** les éléments, signés ou non (un voisin daté au jour situerait le jour d'un élément signé) ; une liste rangée par une date que l'auteur ne rend pas publique en la publiant (jour de séance d'un retour, jour d'écriture d'une question ou d'une pépite) l'est par son **mois**, puis par l'identifiant (tiré au hasard par l'app), jamais par le jour ; un agrégat ne date rien au jour (`alertes[].dernier` de la synthèse des retours, au mois) et la carte des 24 h ne compte pas un retour rendu signé. Les contenus restent rangés par publication (§ 2.5, G7) : le moment où un contenu apparaît se voit de toute façon en relisant la liste, ce n'est ni un voyage ni une position. Test : le jour d'un retour signé ne change aucune réponse lue par un autre (§ 9, test 27). Aucun champ `lat`/`lon` dans le profil, les départs et les demandes. Un départ vise un pays ou une zone, jamais un spot, un établissement ni un point. Une carte de « Qui y va ? » ne montre ni pseudo, ni zone, ni quinzaine (§ 5.2). Le profil des autres ne contient aucune liste de spots. **Aucune distance entre deux personnes dans aucune réponse** (aucune clé `distance`, aucun « à 3 km »). **Toute photo**, aujourd'hui ou plus tard, passe par le nettoyage côté serveur qui existe (`nettoyerImage`, `src/retours-images.js` : EXIF, GPS, XMP retirés) **avant** d'être stockée ; un floutage ne se fait jamais seulement à l'écran. Test : une photo envoyée avec des coordonnées GPS est relue sans elles (existe pour les retours, repris pour toute nouvelle route de photo). |
| G5 | Bloquer, signaler, conseils de rencontre | Après un blocage, les deux personnes ne se voient plus nulle part (§ 3.2). Toute personne, tout contenu, tout départ et toute demande se signale. Signaler ou bloquer met les preuves sous scellé (§ 3.6). `POST /contacts` et `POST /contacts/repondre` exigent la version des conseils de rencontre affichés (`400 conseils_requis`). |
| G6 | Contenus modérés (Apple 1.2, DSA) | Tout nouveau contenu naît `attente` et ne devient visible que par une décision du fondateur. Chaque refus, masquage ou restriction écrit un exposé des motifs. Chaque signalement avec compte reçoit un accusé et la décision. Contact publié dans l'app et sur le site. Recours par route (§ 3.5). |
| G7 | Mise en avant payante toujours signalée ; aucune note, aucun classement | Aucun champ payant n'existe dans ce contrat. **Un établissement n'a ni note, ni moyenne, ni score** : aucune réponse des routes `/apports` n'en contient (aucune clé `note`, `moyenne`, `score`, `rang`, `etoiles`). (La note de 1 à 5 d'un retour, qui existe, juge une séance sur un spot, pas un établissement : elle n'est pas touchée ici.) **Les contenus ne sont jamais triés par « Merci »** : le plus récemment publié d'abord (§ 2.5), partout. Un total (`total`, `mercis`) ne s'affiche jamais comme une qualité (« le mieux noté », « top », étoiles). Le jour où les commerces arrivent (hors de ce contrat, § 12), une mise en avant porte l'étiquette « Mis en avant · payant » et un test prouve que l'ordre des contenus est identique avec ou sans elle ; jamais de classement payant. Une note demanderait un contrat à part. Test : 5 « Merci » sur le contenu le plus ancien ne changent pas l'ordre. |
| G8 | Ouverture et mise en ligne sur accord écrit de Thomas | Chaque service a son interrupteur livré à `"0"` (§ 8), `ETABLISSEMENTS_OUVERTS` compris. Un test lit `wrangler.toml` et échoue si l'un d'eux n'est pas `"0"`. Aucune migration n'est appliquée sans son accord écrit. |
| G9 | Un motif d'activité, jamais de code de rencontre amoureuse | Un départ exige au moins une activité et 1 à 3 envies (`sessions`, `decouverte`, `conseils`), sinon `400 champ_invalide`. Aucune réponse des routes des lots (b) et (c) (`PUT` et `GET /profil/moi`, `GET /profil`, `/departs*`, `GET /qui-y-va`, `/contacts*`, et dans `GET /account/export` les clés que ce contrat y ajoute, § 3.5 ; le reste de l'export copie les données de la personne elle-même, photos de ses retours comprises) ne contient une clé `genre`, `sexe`, `age`, `photo`, `avatar`, `distance`, `disponible`, `dispo`, `maintenant` ou `enLigne` (comparaison exacte du nom de clé, sans tenir compte des majuscules, à toute profondeur). Pas de balayage de profils : aucune route ne rend une liste de profils ou de personnes (`GET /profils` → `404`) ; les cartes viennent seulement d'un départ (§ 5.2). Pas de salon par ville, pas de « disponible maintenant ». C'est la preuve, par le produit, qu'Ocean Buddy n'est pas une app de rencontre (questionnaire d'âge d'Apple, § 8.3). Test : la liste de clés interdites cherchée dans toutes les réponses des lots (b) et (c). |

Règles reprises telles quelles des contrats existants : jamais de `user_id`, d'e-mail ni d'IP dans une réponse ; textes
toujours affichés comme du texte ; pas de lien, d'e-mail, de téléphone, de « @quelqu'un » ni de coordonnées dans un texte
public ; aucune recherche publique par texte ou par pseudo ; « Merci » plutôt que « J'aime » ; aucune mention d'IA dans les
textes de l'app. **Hors du connecteur des agents (`src/mcp.js`)** : profils enrichis, départs et demandes, pour toujours ;
les nouveaux types de contenu et tout contenu rattaché à un établissement, jusqu'à une décision de Thomas (un test cherche
dans `src/mcp.js` les noms des tables, `etablissement` et `l_`).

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
| `bon_plan` | bonne adresse, coin sympa, astuce | spot, pays, zone ou établissement | `manger`, `dormir`, `louer`, `ecole`, `transport`, `coin`, `autre` | `jy_etais`, `local`, `pro` | 10 à 500 |
| `piege` | ce qu'il faut éviter | spot, pays, zone ou établissement | `arnaque`, `securite`, `sante`, `transport`, `manger`, `dormir`, `louer`, `ecole`, `administratif`, `autre` | `jy_etais`, `local` | 10 à 500 |
| `coutume` | usages, politesse, à quoi s'attendre | pays ou zone | `politesse`, `tenue`, `religion`, `pourboire`, `langue`, `fete`, `regles_eau`, `autre` | `jy_etais`, `local`, `pro`, `lu` | 10 à 500 |
| `recit` | récit de voyage court | spot, pays ou zone | — | `jy_etais` | 50 à 1 000 |
| `question` | demander à ceux qui y sont allés | spot, pays, zone ou établissement | — | aucune | 10 à 200 |
| `reponse` | répondre à une question | celui de la question | — | `jy_etais`, `local`, `pro` | 3 à 500 |
| `proposition` | proposer un spot | (table `propositions_spots`) | — | voir `PROPOSITIONS-CONTRAT.md` | — |

**Règles à l'eau** (`coutume`, sujet `regles_eau`, demandé par le jury des maquettes) : le savoir-vivre n° 1 d'un spot
de surf : priorité au pic, ne pas prendre une vague déjà prise, attendre son tour, laisser la place aux locaux et aux
écoles. Libellé dans l'app : « Règles à l'eau » (en : « Rules in the water », es : « Normas en el agua »). Comme toute
coutume, elle vise un pays ou une zone ; elle décrit l'usage, jamais une personne (§ 2.4, point 5).

Plafonds techniques : `filtrerConseil` refuse au-delà de 1 000 caractères (`src/retours-filtre.js`), d'où le récit à
1 000. `POST /apports` lit le corps jusqu'à **8 192 octets** (4 096 aujourd'hui) : 1 000 caractères thaïs pèsent environ
3 Ko en UTF-8, plus les autres champs.

Champs communs à tous les types :

| Champ | Valeurs |
|---|---|
| `id` | `c_` puis 16 à 32 caractères `[a-z0-9]`, donné par l'app. Même préfixe pour tous les types. |
| `spot` \| `pays` \| `zone` \| `etablissement` | **exactement un des quatre.** `spot` : identifiant du catalogue. `pays` : code ISO 3166-1 alpha-2 en majuscules (`PT`). `zone` : identifiant de `data/culture-zones.json` (`pt-ericeira`). `etablissement` : `l_…` (§ 2.8) ; tant que `ETABLISSEMENTS_OUVERTS` n'est pas `"1"`, toujours `400 lieu_inconnu`. Liste fermée côté serveur. Inconnu : `400 lieu_inconnu`. |
| `langue` | langue d'origine du texte, **obligatoire** : code ISO 639-1 dans une liste fermée de 30 langues (`fr`, `en`, `es`, `pt`, `de`, `it`, `nl`, `ca`, `eu`, `id`, `th`, `ja`, …). L'app envoie la langue de l'interface, la personne peut la changer. Le texte n'est jamais traduit par le serveur. |
| `vecu` | mois où la personne l'a vécu, `AAAA-MM`, pas dans le futur, 36 mois au plus en arrière. **Obligatoire** pour `piege` et `recit`, facultatif pour `bon_plan`, absent sinon. Sert à juger la fraîcheur. |
| `vise` | `piege` et `bon_plan` seulement : `aucun` ou `commerce` (« Je parle d'un établissement précis »). Obligatoire pour ces deux types. Un `piege` rattaché à un établissement commercial est enregistré `commerce`, quoi que l'auteur ait choisi (§ 2.8). |
| `lien` | **obligatoire** pour un `bon_plan` ou un `piege` avec `vise = commerce`, et pour tout contenu rattaché à un établissement (une `reponse` suit sa question) ; absent sinon. Seule valeur admise : `false`, la case « Je n'ai aucun lien avec cet établissement : je n'y travaille pas, il n'est ni à moi ni à un proche, on ne me paie pas ». Absent → `400 lien_requis` ; `true` → `403 autopromotion` (l'app explique pourquoi : on ne recommande ni ne critique un établissement auquel on est lié). Le serveur garde la date de la déclaration (`sans_lien_le`). |
| `question` | `reponse` seulement : `c_…` d'une question visible et non close. |
| `signe` | `true` = afficher le pseudo (il faut un pseudo). Éteint par défaut. Sans `majeur_confirme_le`, le serveur enregistre `false` et ne rend jamais le pseudo, quel que soit le choix (§ 3.1). |
| `texte` | voir le tableau. Filtre `filtrerConseil` réglé à la longueur du type. |

**Les lieux, une seule source** : le script `scripts/build-lieux.mjs` produit `src/lieux-index.js` (même principe que
`src/spots-retours.js`) à partir du catalogue et de `data/culture-zones.json`. Le catalogue range les pays par **nom
français** (118) ; le script porte une table nom → code ISO écrite à la main et **échoue** si un pays du catalogue n'a pas
de code ou si une zone vise un pays absent. **Outre-mer** : le catalogue range La Réunion, la Guadeloupe, la Martinique,
la Polynésie française, la Nouvelle-Calédonie et Mayotte comme des pays à part (et aussi Saint-Martin, Saint-Barthélemy,
Wallis-et-Futuna), et `data/culture-zones.json` les code déjà ainsi (`re-ermitage` → `RE`, `gp-…` → `GP`, `mq-…` → `MQ`,
`pf-…` → `PF`, `yt-…` → `YT`). Règle : chaque territoire prend **son propre code ISO 3166-1** (`RE`, `GP`, `MQ`, `PF`,
`NC`, `YT`, `GF` pour la Guyane, absente du catalogue aujourd'hui, `MF`, `BL`, `WF`) ; `FR` ne désigne que la France
métropolitaine et la Corse. La table du script les porte tous, et le script **échoue** si un spot rangé « France » a des
coordonnées hors de la métropole et de la Corse (aujourd'hui, aucun). `GET /apports/etat` rend cette table à l'app :
`lieux: { pays: [{ "iso": "PT", "nom": "Portugal" }, …], zones: [{ "id": "pt-ericeira", "pays": "PT" }, …] }`. La page
pays de l'app, indexée par le nom, passe par elle pour appeler `?pays=`.

Contrôles de forme (`400 champ_invalide`) : zéro ou plusieurs rattachements ; `info` ou `commentaire` hors d'un spot ;
`coutume` sur un spot ; `coutume`, `recit`, `info` ou `commentaire` sur un établissement (interrupteur ouvert ; fermé,
c'est `400 lieu_inconnu` d'abord) ; `lien` présent à tort ou autre qu'un booléen (`true` donne `403 autopromotion`) ;
`sujet` absent ou hors liste pour `bon_plan`, `piege`, `coutume` ; `origine` hors de la liste du type ; `vise` absent
pour `piege` ou `bon_plan` ; `question` absent ou présent à tort ; `vecu` mal formé ou absent quand il est requis.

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
   `diffamation`, `autopromotion`, `hors_lieu`, `lieu_fragile` (point 9).
3. **Relecture renforcée** pour tout `piege` qui remplit **une** de ces conditions : `vise = commerce` (forcé sur un
   établissement commercial, § 2.8) ; `sujet` parmi `manger`, `dormir`, `louer`, `ecole` ; étiquette `accusation` ou
   `nom_propre` posée par le filtre. (« Le loueur près du port » désigne un commerce même si l'auteur a coché « aucun ».)
   `POST /moderation {action:"publier_apport"}` exige alors
   `controle: {"vecu": true, "faits": true, "personne": true, "promotion": true}` (sinon `400 controle_requis`) :
   - `vecu` : c'est une expérience personnelle, datée (`vecu`), pas une rumeur ;
   - `faits` : des faits (« on m'a facturé 40 € au lieu de 20 »), pas d'accusation pénale (« voleurs », « escrocs ») ;
   - `personne` : aucun nom ni description d'une personne privée (un employé, un moniteur, un voisin) ;
   - `promotion` : pas d'autopromotion (ni un concurrent qui dénigre, ni l'auteur lié à l'établissement, point 6).
   Le contenu publié s'affiche avec « Expérience personnelle de l'auteur, vécue en novembre 2026 » et la ligne « Vous êtes
   concerné par ce texte ? Écrivez à oceanbuddy.contact@gmail.com ».
   **Relecture « commerce »** pour tout `bon_plan` avec `vise = commerce` ou rattaché à un établissement commercial :
   `publier_apport` exige `controle: {"promotion": true}` (sinon `400 controle_requis`). `POST /apports` répond alors
   `"relecture":"commerce"`. Les cases cochées et leur date sont gardées (`controle`, `controle_le`).
4. **Droit de réponse** (LCEN, art. 6-IV) : ouvert à **toute personne nommée ou désignée** dans un contenu publié
   (établissement ou personne), pas seulement aux commerces. Elle écrit à l'adresse de contact **dans les 3 mois** qui
   suivent la publication ; le fondateur vérifie qui écrit, puis publie la réponse sous le contenu **dans les 3 jours**
   qui suivent la réception : `POST /moderation {action:"droit_de_reponse", cible:"c_…", qui:"etablissement"|"personne",
   texte}` (10 à 500 caractères, filtrés). Elle s'affiche « Réponse de l'établissement » ou « Réponse de la personne
   concernée ». Une seule par contenu, que le fondateur peut remplacer. Pas de compte pour les commerces à ce stade.
   Quand le contenu est rattaché à un établissement, la réponse `qui:"etablissement"` porte aussi
   `etablissement:"l_…"`, posé par le serveur depuis le contenu (pas saisi) : une fiche réclamée plus tard s'y reliera
   sans changer la forme de `reponseConcernee`.
   **Délais à confirmer par un juriste avant d'ouvrir les pièges** (§ 10). Un refus de publier la réponse écrit un exposé
   des motifs envoyé par e-mail.
5. **Jamais de nom de personne privée**, dans aucun type. Le filtre ne sait pas reconnaître un nom : il pose l'étiquette
   `nom_propre` (mot à majuscule hors début de phrase) pour aider la relecture, et le fondateur refuse avec le motif
   `personne_privee`. Les personnalités publiques et les établissements ne sont pas des personnes privées.
6. **Pas d'autopromotion, pas d'auto-avis.** Recommander son propre commerce, ou celui d'un proche, ou critiquer un
   concurrent, est refusé (`autopromotion`). L'origine `pro` veut dire « c'est mon métier », pas « c'est mon affaire ».
   Étiquette `pub` existante. La case `lien` (§ 2.2) le fait déclarer avant l'envoi ; une **fausse déclaration**
   découverte plus tard (signalement, aveu, autre contenu) donne un refus ou un retrait avec le motif `autopromotion` et,
   selon la gravité, une restriction du compte (`restreindre`, existe), chacun avec son exposé des motifs.
   **Note pour le juriste et pour le futur contrat des commerces** : l'article D111-17 du Code de la consommation demande
   d'afficher la date de publication d'un avis et la date de l'expérience, la façon dont les avis sont contrôlés et les
   motifs de refus, et de permettre au professionnel de signaler un avis. Ici, les dates sont au mois (G4) : le juriste
   dira si c'est suffisant. Jamais de classement payant (G7).
7. **Étiquettes d'aide** dans la file (aucune ne publie ni ne refuse seule) : `prudence` (existe), `pub` (existe),
   `nom_propre`, `accusation` (arnaqueur, voleur, escroc… en fr, en, es, pt), `commerce` (`vise = commerce` ou
   établissement commercial), `renforcee` (relecture renforcée), `discret` (point 9), `langue_non_filtree` (langue hors
   fr, en, es, pt : la liste de mots refusés ne la couvre pas).
8. **Ordre de la file** : signalements urgents (§ 3.3), puis relecture renforcée, relecture « commerce » et signalements
   ouverts, puis l'ordre d'arrivée (les contenus repassés en attente `discret` y entrent à la date de leur retour en
   attente) ; comptes restreints en dernier (existe).
9. **Lieux fragiles.** Un `bon_plan`, un `recit` ou une `reponse` publié se signale avec le motif `discret` (« Ce coin
   devrait rester discret ») : un récif fragile, un coin que les gens du lieu protègent. Ce n'est **pas une faute** :
   un signalement `discret` n'entre jamais dans le compte des 3 signalements qui masquent, ne compte jamais comme abus
   pour l'auteur, ni comme signalement infondé pour le signaleur. À **2 signaleurs fiables différents** (`discret`,
   avec compte, « fiable » au sens du § 3.3 : sans cela, deux comptes neufs retireraient n'importe quel bon plan), le
   contenu repasse `attente` avec `motif = 'discret'` et l'étiquette `discret` : l'auteur le voit « En relecture »,
   pas « Retiré », sans exposé de faute. Un signalement `discret` d'un signaleur qui n'est pas fiable est enregistré et
   lu par le fondateur, sans effet automatique. Journal : `auto_discret` (existe, 0004). Garde-fous contre l'abus :
   - 3 signalements `discret` par jour et par compte (`429 rate_limited` au-delà) ;
   - un contenu en attente `discret` ne compte **ni** dans les 10 contenus en attente de l'auteur
     (`409 apports_en_attente`), **ni** dans `APPORTS_FILE_MAX` : l'auteur n'est pas pénalisé ;
   - **un seul signalement par compte et par contenu** (clé de `signalements_contenus`, 0007) : un motif réel (`danger`,
     `illegal`…) **remplace** un `discret` du même compte (mise à jour de la ligne, comme `illegal` aujourd'hui,
     `src/communaute.js`) ; un `discret` ne remplace **jamais** un autre motif (la ligne reste telle quelle) ;
   - la décision du fondateur (republier ou refuser) **clôt** les signalements `discret` ouverts du contenu (`ouvert = 0`) :
     après une republication, il faut 2 nouveaux signaleurs fiables, et ceux qui ont déjà signalé ne peuvent pas le
     refaire (même clé).
   Le fondateur, ensuite :
   - le republie (`publier_apport`) ;
   - ou demande à l'auteur de retirer le détail qui situe le coin : `refuser_apport` avec `motif:"lieu_fragile"` et
     `retouche:true` ; l'exposé dit « Retire le détail qui situe le coin et propose-le de nouveau » ;
   - ou le refuse : `refuser_apport` avec `motif:"lieu_fragile"` (sans `retouche`).
   Dans les deux cas de refus, l'exposé dit que ce n'est pas une faute et que le compte ne change pas (même texte que la
   décision `discret` des pépites, `src/motifs.js`). Le motif `local` (« Je suis du coin ») reste réservé aux pépites
   gelées. `discret` sur un autre type → `400 champ_invalide`.

### 2.5 Affichage public

- Auteur : `{h, pseudo, verifie, origine}`. `pseudo` seulement si le contenu est signé **et** l'auteur a
  `majeur_confirme_le`, sinon `null` (calculé à la lecture : vaut aussi pour les contenus et retours déjà écrits). Le
  pseudo est un prénom ou un pseudonyme (règles de la communauté) : jamais de nom complet. Pas d'âge, pas de pays
  d'origine, pas de photo de profil à ce stade.
- Dates : `vecu` (`AAAA-MM`). `date` (écriture) et `verifieLe` (relecture) sont au **mois** pour **tous** les contenus,
  signés ou non (G4 : un contenu non signé daté au jour, rangé à côté d'un contenu signé, situerait le jour de celui-ci).
  L'auteur lit les siennes au jour dans `GET /apports/miens`.
- Langue : `langue` est toujours rendue. L'app affiche « Écrit en espagnol » quand elle diffère de la langue de
  l'interface. Pas de traduction automatique dans ce contrat.
- **Ordre** : dans toutes les lectures publiques, le plus récemment publié d'abord (`verifie_le` décroissant, puis
  `id`), comme `GET /apports` aujourd'hui (`src/apports.js`). **Jamais par « Merci »**, ni pour les contenus, ni pour
  les réponses à une question (`src/questions.js` les trie aujourd'hui par « Merci » : cet ordre n'est pas repris au
  lot d), ni pour les établissements (G7).
- **Aucun compteur de « Merci »** (remarque du jury des maquettes) : le bouton dit « Merci, ça m'a aidé », sans chiffre,
  pour ne pas pousser à plaire. Les lectures publiques ne rendent **pas** le nombre (`monMerci` seulement, pour l'état du
  bouton). L'auteur lit dans `GET /apports/miens` `aide: true|false` (au moins un « Merci »), jamais un nombre. Le nombre
  reste en base pour le Gardien du spot (§ 2.1), sans être rendu. Le passeport du profil suit la même règle au lot (b) :
  `mercis` (nombre) y devient `aide: true|false` (« A aidé des voyageurs »), jamais un nombre (§ 4.1).

### 2.6 Routes

Réutilise les routes de `APPORTS-CONTRAT.md` § 3, élargies. Nouvelles : `POST /apports/clore`, `GET /apports/question`,
`GET /apports/a-repondre` (lot d).

| Méthode et chemin | Qui | Rôle |
|---|---|---|
| `GET /apports/etat` | tous | réglages et listes fermées (types ouverts, sujets, origines par type, langues, `lieux`, limites, `ageMin`, `ageRelation`, `delaiTraitement`, `etablissements: true\|false`) |
| `GET /apports?spot=ID[&inclure=etablissements]` \| `?pays=PT[&inclure=zones]` \| `?zone=Z` \| `?etablissement=l_…` `&type=T&langue=L&apres=C&n=K` | tous | contenus visibles d'un lieu ou d'un établissement, le plus récemment publié d'abord (§ 2.5) |
| `POST /apports` | compte + profil | proposer (toujours `attente`) |
| `POST /apports/retirer` | auteur | effacer le sien |
| `POST /apports/clore {"id"}` | auteur d'une question | clore sa question (`{ok:true}` ; repris de `POST /questions/clore`) — lot d |
| `GET /apports/miens` | compte | mes contenus, leur état, le motif d'un refus, les nouvelles réponses à mes questions |
| `POST /apports/merci` | compte | « Merci » (ou le retirer) |
| `POST /apports/signaler` | tous (compte facultatif) | signaler un contenu |
| `GET /apports/question?id=c_…` | tous | une question et ses réponses visibles (lot d) |
| `GET /apports/a-repondre` | compte | questions auxquelles je peux répondre (lot d) |

Écart du lot (d), avec sa raison : `GET /apports/etat` rend aussi `questionsParJour` (3), `reponsesParQuestion` (20),
`questionCloseJours` (30) et `preuves` (`["recit","declaration"]`), pour que l'app affiche les limites sans les recopier.
Une réponse se propose par `POST /apports` avec `type:"reponse"`, `question:"c_…"`, `origine` (`jy_etais`, `local`, `pro`)
et **sans lieu** (elle prend celui de sa question) ; le `201` rend aussi `preuve`. Une question refuse `origine`.
`GET /apports/question` service fermé → `{ouvert:false, question:null, reponses:[]}` ; question cachée, d'un
établissement fermé, d'un spot fermé ou d'une personne bloquée → `404`. Les réponses n'apparaissent jamais dans
`GET /apports?…` (seulement sous leur question).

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
      "monMerci": false, "mien": false
    }
  ],
  "suite": null
}
```

- Sans `inclure=zones`, `?pays=PT` ne rend **que** les contenus rattachés au pays lui-même. `inclure=zones` (avec `pays=`
  seulement) ajoute ceux des zones de ce pays ; chaque élément porte son propre `lieu`. Jamais les contenus rattachés aux
  spots : la fiche les lit par `spot=`.
- `inclure=etablissements` (avec `spot=` seulement) ajoute les contenus des établissements rattachés à ce spot, chacun
  avec son `lieu` (`{"type":"etablissement","id":"l_…"}`, rien d'autre : aucun champ d'OpenStreetMap, § 2.8). Tant que
  `ETABLISSEMENTS_OUVERTS` n'est pas `"1"` : `?etablissement=` répond `200 {ouvert:false, apports:[]}` et
  `inclure=etablissements` n'ajoute rien.
- `total` compte, par type, les contenus visibles de **tout ce que la requête couvre** (pays, plus ses zones si
  `inclure=zones` ; spot, plus ses établissements si `inclure=etablissements`), sans le filtre `langue`. Il ne compte
  jamais des personnes et ne s'affiche jamais comme une qualité (G7).
- `reponseConcernee` : `null` ou `{ "qui": "etablissement"|"personne", "texte": "…", "le": "2026-12" }`, plus
  `"etablissement": "l_…"` quand le contenu est rattaché à un établissement (§ 2.4).
- `spot` reste présent (identifiant ou `null`) pour l'app actuelle (`contrib.js`).
- Erreurs : `400 champ_invalide`, `400 lieu_inconnu`, `404 spot_inconnu` (existe), `429 rate_limited`. Fermé :
  `200 {ouvert:false, apports:[]}`.

**Proposer** : `POST /apports`

```json
{ "id": "c_8f2c41d09a7b4e6f", "type": "piege", "zone": "pt-ericeira", "langue": "fr", "sujet": "louer",
  "origine": "jy_etais", "vise": "commerce", "lien": false, "vecu": "2026-11", "signe": true,
  "texte": "Le loueur de planches près du port m'a facturé deux jours au lieu d'un. Demandez un reçu." }
```

- `201 {"id":"c_…","etat":"attente","relecture":"renforcee"}` (`"commerce"` pour un bon plan qui vise un commerce,
  `"normale"` sinon, § 2.4). Renvoi du même `id` : `200`, même forme.
- Erreurs existantes : `400 champ_invalide`, `400 pseudo_requis`, `401`, `403 profil_requis`, `403 regles_requises`,
  `403 compte_restreint`, `403 spot_ferme`, `409 deja_publie`, `409 deja_propose`, `409 apports_en_attente`,
  `413` (corps de plus de 8 192 octets), `422 texte_refuse` avec `raison`, `429 rate_limited`, `503 apports_pleins`,
  `503 file_pleine`, `503 apports_fermes`.
- Nouvelles : `400 lieu_inconnu` (y compris tout `etablissement` tant que l'interrupteur est fermé) ;
  `400 lien_requis`, `403 autopromotion` (§ 2.2) ; `403 type_ferme` (type pas encore ouvert, § 8) ; pour `reponse` :
  `404 introuvable`, `409 question_close`, `409 deja_repondu`, `409 reponses_completes`, `403 propre_question`,
  `403 pas_y_etre_alle` (§ 7) ; `403 compte_banni` (§ 3.7).

**Les autres routes** gardent leurs réponses (`APPORTS-CONTRAT.md` § 3). `GET /apports/miens` ajoute à chaque élément
`lieu`, `langue`, `sujet`, `vise`, `vecu`, et pour une question `close` et `reponses: {visibles, nouvelles}`.
`POST /apports/signaler` garde ses motifs (`danger`, `faux`, `insulte`, `perso`, `pub`, `illegal`, `autre`), son
formulaire de l'article 16 pour `illegal` (compte, explication, bonne foi) et son masquage automatique à 3 comptes, et
ajoute le motif `discret` (§ 2.4, point 9 : `bon_plan`, `recit`, `reponse` seulement, jamais compté pour le masquage :
le compte des 3 ajoute `motif <> 'discret'`).

### 2.7 Limites

| Action | Limite |
|---|---|
| Proposer (tous types confondus, sauf `question` et `reponse`) | 5 par jour et par compte (existe) |
| Poser une question | 3 par jour et par compte (repris de `src/questions.js`) |
| Répondre | 2 par minute, 10 par jour et par compte (repris) |
| En attente | 10 au plus par compte (existe), 200 dans la file (`APPORTS_FILE_MAX`) ; un contenu repassé en attente `discret` ne compte dans aucune des deux (§ 2.4, point 9) |
| Signaler `discret` | 3 par jour et par compte |
| Service | `APPORTS_BUDGET_JOUR` (100) pour tous les types, `QUESTIONS_BUDGET_JOUR`, `REPONSES_BUDGET_JOUR` (existent) |
| Lire | 120 par minute et par IP (existe) |
| Merci | 100 par jour, compteur commun (existe) |

### 2.8 Établissements : la place est prête, la porte est fermée

Plus tard, des établissements tirés d'OpenStreetMap (école, loueur, café ou restaurant, hébergement, point d'eau,
douche) se brancheront sur ce modèle **sans reconstruire `apports_spots` une seconde fois**. Ce contrat ne crée ni la
table des établissements, ni leur import, ni leur fiche : il réserve leur place et la ferme.

- **Cible** : `{"type":"etablissement","id":"l_…"}`, préfixe `l_` puis 16 à 32 `[a-z0-9]`. La migration 0009 crée la
  colonne facultative `apports_spots.etablissement_id` (`CHECK (length(etablissement_id) BETWEEN 18 AND 34 AND etablissement_id GLOB 'l_*')`, sans clé étrangère : la
  table n'existe pas encore). Le CHECK du rattachement devient « exactement un des quatre » (`spot_id`, `pays`, `zone`,
  `etablissement_id`).
- **Interrupteur** : `ETABLISSEMENTS_OUVERTS = "0"` (§ 8.1). Fermé, `POST /apports` refuse tout `etablissement` :
  `400 lieu_inconnu` ; les lectures n'en rendent rien (§ 2.6). Ouvert, le serveur lit un index des établissements (même
  principe que `src/lieux-index.js`, fourni par le futur contrat) qui donne pour chaque `l_…` sa **catégorie** (`ecole`,
  `loueur`, `cafe`, `hebergement`, `point_eau`, `douche`) et son **spot** ; inconnu → `400 lieu_inconnu`. Le banc d'essai
  fournit un petit index de test.
- **Types admis** : `bon_plan`, `piege`, `question`, `reponse` (par sa question). Pas `coutume`, `recit`, `info`,
  `commentaire` (`400 champ_invalide`).
- **Établissement commercial** = `ecole`, `loueur`, `cafe`, `hebergement`. Un `piege` sur l'un d'eux est enregistré
  `vise = commerce`, quoi que l'auteur ait choisi (donc relecture renforcée, § 2.4) ; un `bon_plan` sur l'un d'eux passe
  en relecture « commerce ». Tout contenu rattaché à un établissement exige `lien:false` (§ 2.2).
- **Spot fermé** : un établissement dont le spot est fermé (`fermer_spot`) refuse les contenus comme son spot
  (`403 spot_ferme`).
- **Pays** : le pays d'un établissement vient **de son spot**, par la table nom → code ISO du script (§ 2.2, règle de
  l'outre-mer comprise), **jamais** du champ `addr:country` d'OpenStreetMap. Il sert aux preuves pour répondre (§ 7).
- **Aucune note** : un établissement n'a ni note, ni moyenne, ni score (G7). Ses contenus suivent l'ordre du § 2.5.
- **Connecteur des agents** : rien de ce qui est rattaché à un établissement n'y entre (§ 1).

**OpenStreetMap (licence ODbL).**
- Un contenu ne recopie **jamais** un champ d'OpenStreetMap (nom, position, horaires, téléphone) : il ne porte que l'id
  `l_…`. La réponse de `GET /apports` n'en contient aucun.
- Les faits d'un établissement (nom, catégorie, position) passeront par une **route à part**, dans le futur contrat, qui
  rend toujours la source, la licence et l'attribution : « © les contributeurs d'OpenStreetMap », avec le lien
  `https://www.openstreetmap.org/copyright`.
- L'export d'un compte (`GET /account/export`) ne contient aucune donnée d'OpenStreetMap : seulement les `l_…` de ses
  contenus.
- **Rien n'est importé d'OpenStreetMap tant que Thomas n'a pas décidé** (§ 10). L'ODbL impose l'attribution, et le
  partage sous la même licence de toute base dérivée qu'on publierait.
- Plus tard, un signalement `ferme_ou_faux` (« fermé ou n'existe pas », cible `etablissement`, posé dès 0009) fera passer
  l'établissement à « à vérifier », sans toucher aux données d'OpenStreetMap.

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

**La question, posée à tous au même moment.** Une seule question à trois réponses (jury des maquettes v7) : « Quel âge
as-tu ? Moins de 15 ans / 15 à 17 ans / 18 ans ou plus », sans réponse cochée d'avance et sans dire ce que chaque
réponse débloque. L'app traduit : « moins de 15 ans » → rien n'est envoyé (pas de profil ; « Les ajouts sont ouverts à
partir de 15 ans. Tu peux tout lire. ») ; « 15 à 17 ans » → confirmation des 15 ans et `age18:false` ; « 18 ans ou
plus » → confirmation des 15 ans et `age18:true`. Sous la question, pour ceux qui ont répondu « 15 à 17 ans »
seulement : « Tu as eu 18 ans depuis ? Écris-nous. » (point 3 plus bas). Elle fait partie de l'acceptation des règles de la communauté : à la création du profil, et
pour **tous** les profils existants à la prochaine version des règles (`RETOURS_REGLES_VERSION` passe à `"2027-01"` au
lot a ; tant qu'elle n'est pas acceptée, les écritures répondent `403 regles_requises`, comme aujourd'hui). Elle n'est
donc jamais posée à l'entrée de « Qui y va ? ». Envoi : `PUT /profil/moi {"age18": true|false, "regles": "2027-01"}` (le serveur ne connaît que `age18` : la troisième
réponse reste dans l'app).

**Ce que l'app dit.** L'âge est **confirmé** par la personne, jamais garanti par Ocean Buddy (aucune pièce d'identité,
§ 3.1 plus bas). Partout où une fonction est réservée, le libellé est : « Réservé aux membres qui ont confirmé avoir
18 ans ou plus », jamais « réservé aux majeurs » ni « membres vérifiés ».

**Ce que le serveur garde.** Seulement deux dates, jamais l'âge ni la date de naissance (migration 0009,
`profils_publics`) : `majeur_confirme_le` (« oui ») ou `mineur_declare_le` (« non »).

**Si la personne répond « 15 à 17 ans »** (`age18:false`) :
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
  contenu, sans effet sur la personne. Dans l'app, sur un contenu non signé, le geste s'appelle « Masquer ce mot »,
  jamais « Bloquer ce membre » (on ne sait pas qui l'a écrit).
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
- **La limite, honnêtement (relecture du lot c)** : bloquer par une carte écrit la même clé `bloc|<sub>` que bloquer par
  le pseudo, et bloquer un pseudo retire sa carte. En bloquant une carte puis un pseudo soupçonné (même clé, liste
  inchangée), ou en bloquant un pseudo puis en relisant les cartes, on apprend que la carte est cette personne, donc son
  pays et son mois. Les limites (30 blocages par jour, 20 lectures de cartes par jour) freinent sans empêcher. C'est un
  choix de Thomas (§ 10, question 35) ; d'ici là, le code suit ce paragraphe.

| Où | Effet |
|---|---|
| Contenus | A ne voit plus les contenus signés de B (existe) ; B, connecté, ne voit plus ceux de A. Sans compte, les contenus publics restent lisibles : c'est voulu, ils sont publics. |
| Profil | `GET /profil?pseudo=` répond `404 profil_introuvable` entre eux, dans les deux sens (connectés). |
| « Qui y va ? » | Aucun des deux ne voit la carte de l'autre. |
| Demandes | Impossible entre eux : `404 introuvable`, la même réponse que pour une carte périmée. Les demandes en cours entre eux sont fermées et retirées des deux vues, puis mises sous scellé (§ 3.6). |
| Contacts ouverts | Fermés tout de suite ; les moyens de contact disparaissent des deux vues et passent sous scellé (§ 3.6). |
| Questions | B ne peut plus répondre aux questions **signées** de A : `404 introuvable`, avant tout autre code (close, spot fermé). Une question non signée n'est cachée que par « Masquer ce mot », comme à la lecture : sinon « je la lis » et « 404 quand je réponds » diraient qui l'a écrite. |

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
- `personne` : `u_` + `HMAC(HASH_KEY, "personne|<sub>")` sur 20 caractères (`p_` reste aux photos, voir les
  préfixes). Stable si la personne change de pseudo (le pseudo peut changer 5 fois par jour) : le compteur ne repart
  pas à zéro.
- `depart` : l'identifiant `v_…` du départ (le serveur le retrouve depuis la carte, § 5.2).
- `demande` : l'identifiant `x_…` de la demande.

`POST /personnes/signaler`
```json
{ "pseudo": "Lea_surf", "motif": "harcelement", "precision": "Messages insistants après un refus." }
```
ou `{"carte":"k_…", …}` (lot c) ou `{"demande":"x_…", …}` (lot c).

- Motifs : ceux des contenus (`insulte`, `perso`, `pub`, `illegal`, `autre`) et cinq nouveaux : `mineur` (semble avoir
  moins de 18 ans), `faux_profil`, `harcelement`, `arnaque` (argent, papiers), `rencontre` (comportement dangereux lors
  d'une rencontre). `illegal` suit `RETOURS-CONTRAT.md` § 12.
- **Formulaire de l'article 16 du DSA** (motif `illegal`), le même que pour les contenus (`lireIllegal`,
  `src/motifs.js`, appelé par `src/communaute.js`) : compte (`401` sinon), `explication` de 10 à 1 000 caractères
  (`400 explication_requise`, `400 explication_trop_longue`), `bonneFoi: true` (`400 bonne_foi_requise`). Corps lu
  jusqu'à 6 144 octets, comme `POST /apports/signaler`. **Ce qui est visé est désigné précisément** : un profil par son
  `pseudo` (enregistré en `u_…`, stable), un départ par sa `carte`, une demande par son `x_…`. Comme le pseudo peut
  changer 5 fois par jour, le serveur garde aussi **le pseudo vu** au moment du signalement (colonne `pseudo_vu` de
  `signalements_contenus`, ajoutée par 0009, 20 caractères au plus ; lue par le fondateur seul, jamais rendue à
  personne d'autre ni exportée, effacée avec le signalement). Si l'information illégale
  est dans un **contenu** de la personne, l'app propose « Signaler ce contenu » sur le contenu lui-même
  (`POST /apports/signaler {"apport":"c_…"}`), qui le désigne par son identifiant : on ne signale pas une personne pour
  un texte précis.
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
  suite les secours du pays (numéros dans l'app, bouton Urgence). Ocean Buddy n'est pas un service d'urgence. », et le délai de traitement
  habituel (`delaiTraitement`, réglage `DELAI_TRAITEMENT = "48 h"`). Jamais « le 112 » seul : ce n'est pas
  le numéro officiel partout (au Maroc, par exemple).
- **Décisions du fondateur** : `suspendre_relation`, `retablir_relation`, `signaleur_abusif`, `bannir` et
  `lever_bannissement` (§ 3.7), plus les actions existantes (`restreindre`, `lever`). Chacune écrit un exposé
  (`decisions_motifs`, cible `personne`).
- **Privé et suivi d'effets** (existe) : un signalement n'est jamais public ; celui qui signale avec un compte reçoit un
  accusé, puis la décision ; la personne visée reçoit un exposé des motifs quand une mesure la touche.

### 3.4 Conseils de rencontre

Texte court, versionné (`CONSEILS_VERSION`, `"2027-01"` ; la version `"2026-12"` disait « le 112 », faux au Maroc),
affiché **avant la première demande envoyée et avant la
première acceptation**, puis à chaque nouvelle version. Le serveur exige la version affichée dans le corps
(`"conseils":"2027-01"`, sinon `400 conseils_requis`). Texte proposé :

> **Avant de retrouver quelqu'un**
> - Premier rendez-vous de jour, dans un lieu public : la plage, un café, l'école de surf.
> - Dis à un proche où tu vas, avec qui, et quand tu rentres.
> - Garde ton transport et ton logement à toi. Ne donne pas ton adresse.
> - À l'eau, reste dans ton niveau, même si l'autre va plus loin.
> - Ne prête pas d'argent, n'envoie aucun papier d'identité.
> - Ce que tu donnes (ton Instagram, ton Telegram), l'autre peut le garder : ne le donne qu'à qui tu veux bien.
> - Un doute ? Pars, signale, puis bloque. En danger : appelle les secours du pays (numéros dans l'app, bouton Urgence).

### 3.5 Recours, export, suppression

- **Recours** : **ajoute** `POST /decisions/contester {"id":"m_…","texte"}` (10 à 1 000 caractères), une fois par
  décision, dans les 6 mois (`RECOURS_MOIS`, existe). La contestation entre dans la file du fondateur ; la nouvelle
  décision écrit un nouvel exposé. L'e-mail reste possible. (Une micro-entreprise est sans doute dispensée du système
  interne de réclamation du DSA, art. 19 et 20 ; une route coûte peu et rassure Apple et les membres.)
  Deux issues, chacune avec son exposé, et chacune sort la contestation de la file (une décision écrite ensuite sur la
  même cible) :
  - **changer** la décision : une action existante sur la même cible (`retablir`, `retablir_relation`, `lever`,
    `lever_bannissement`, `publier_apport`…) ;
  - **la maintenir** : `POST /moderation {action:"maintenir_decision", cible:"m_…", faits}` (la décision contestée).
    `faits` est **obligatoire** (`400 faits_requis`) : le recours promet une réponse qui explique le choix. Rien d'autre ne
    change. Le serveur écrit à la personne un exposé `decision_maintenue`, envoyé comme les autres exposés
    (`GET /decisions`, export) : même cible que la décision d'origine, `decision.origine` (son code), la règle de la
    décision d'origine, les faits ; son recours dit que la contestation est close et que restent un fait nouveau par
    e-mail et le juge (`delaiMois: null`). Journal : `maintenir_decision`, avec l'id de l'exposé contesté et son code, jamais
    un compte. Erreurs : `400 champ_invalide` (cible qui n'est pas un `m_…`), `404 introuvable`, `409 statut_bloque`
    (décision non contestée, ou déjà tranchée), `400 faits_requis`. Un exposé `decision_maintenue` ne se conteste pas par
    la route (`409 recours_clos`).
- **Export** (`GET /account/export`, réutilise `exportCommunaute`). Nouvelles clés, sans collision avec celles des
  pépites (`demandesEnvoyees`, `demandesRecues`) : `reponseAge` (« oui » ou « non » et sa date ; pas `age`, clé
  interdite par G9), `profilEnrichi` (avec la date de chaque consentement), `departs`, `contacts: {envoyes, recus, ouverts}`, `blocagesFaits`, `signalementsFaits`,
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
  `journal_moderation` (action `consulter_scelle`). La file montre les demandes scellées et aussi les **départs scellés**
  (`quiYVa.departs` : `dossier` `v_…`, le même que dans la file des personnes, pseudo actuel, pays, zone, mois, quinzaine) :
  un signalement par carte est ainsi lisible. À la fin du scellé, les pseudos du moment sont effacés avec lui.
- **Signaler aux autorités (DSA, art. 18)** : si une information laisse soupçonner une infraction qui menace la vie ou la
  sécurité d'une personne, le fondateur prévient **sans délai** les autorités du pays concerné (en France : police ou
  gendarmerie, ou la plateforme PHAROS), et leur remet sur réquisition les données sous scellé. Action
  `POST /moderation {action:"signalement_autorites", cible, pays}` : elle écrit seulement la date et le pays dans le journal
  (jamais de texte) et prolonge le scellé jusqu'à ce que le fondateur le lève. Cette procédure est écrite dans les règles
  de la communauté. `cible` : une demande `x_…` (elle, ses moyens, ses départs), ou un dossier de la file des personnes,
  `u_…` ou `v_…` (personne retrouvée par `vise_user_id`) : alors le départ signalé, ses départs déjà scellés, ses demandes
  avec ceux qui l'ont signalée **dans ce dossier** ou déjà sous scellé, leurs moyens et leurs départs ; **jamais** la
  demande d'un tiers sans rapport (elle retiendrait sa suppression de compte sans raison).
- **Lever** : `POST /moderation {action:"lever_scelle", cible}` (mêmes cibles) ramène ce que les autorités ont prolongé à
  12 mois à compter du jour, puis la tâche de nuit efface ; rien à lever → `409 statut_bloque` ; journal `lever_scelle`,
  sans identifiant ni texte.

### 3.7 Bannir un compte

Restreindre (existe) ne suffit pas quand une personne met les autres en danger : elle supprimerait son compte et en
ouvrirait un autre avec le même e-mail.

- **Décision** : `POST /moderation {action:"bannir", cible:"u_…"}` (la personne d'un dossier de signalement, retrouvée
  par `vise_user_id`, § 3.3), avec un motif. Effets : `profils_publics.banni_le` posé, le compte restreint et sa mise en
  relation suspendue (comme `restreindre` et `suspendre_relation` ensemble) ; un exposé des motifs (décision
  `bannissement`) est écrit, lisible dans l'app, contestable (§ 3.5). La personne peut encore se connecter pour lire
  l'exposé, contester, exporter et supprimer son compte.
- **Empreinte de l'e-mail** : table `comptes_bannis` (migration 0009) : `empreinte` = `HMAC(HASH_KEY, "banni|" +
  e-mail normalisé)` sur 20 caractères, comme les autres empreintes (`bucket`, `src/index.js`). Le préfixe `banni|`
  tient lieu d'étiquette, comme `bloc|`, `personne|` ou `signal|` : une empreinte faite pour un usage ne coïncide jamais
  avec celle d'un autre usage. (La clé dérivée par HKDF ne sert qu'au chiffrement de la carte, § 5.2.) `decision_id` (`m_…`,
  sans clé étrangère), `cree_le`, `expire_le`. **Aucun `user_id`, aucun e-mail en clair** : la ligne survit à la
  suppression du compte. Gardée **3 ans**, puis effacée par la tâche de nuit. Base légale : intérêt légitime (protéger
  les membres du retour d'une personne bannie), à écrire dans la page de confidentialité.
- **Quand l'empreinte est écrite** : le serveur ne garde aucun e-mail ; il ne le voit que dans le jeton de la personne
  elle-même. L'empreinte est donc écrite à la **prochaine écriture** du compte banni (dans le contrôle de restriction
  qui existe, `ecrivain`, `src/communaute.js`, et son pendant de `src/retours.js` : quand `banni_le` est posé,
  `INSERT … ON CONFLICT DO NOTHING` avant `403 compte_restreint`) et, au plus tard, à la **suppression** de son compte
  (`DELETE /account` exige la connexion). Tant que le compte existe, le même e-mail retombe sur ce compte restreint ; il
  ne peut en ouvrir un neuf qu'après l'avoir supprimé.
- **E-mail normalisé** : l'e-mail du jeton de connexion (`claims.email`), en minuscules, espaces retirés ; la partie
  « +… » avant le `@` retirée ; pour `gmail.com` et `googlemail.com`, les points avant le `@` retirés aussi et le domaine
  ramené à `gmail.com` (c'est la même boîte).
- **Effet** : la création d'un profil (`PUT /profil/moi` sans profil) et la **première écriture** d'un compte (création
  de la ligne `accounts`) dont l'e-mail normalisé a une empreinte dans `comptes_bannis` répondent `403 compte_banni`.
  **Où** : dans `ensureAccount` (`src/index.js`), appelé par toutes les écritures, signalements compris ; il reçoit
  désormais le jeton vérifié (`claims.email`) et, **quand la ligne `accounts` n'existe pas encore**, cherche
  l'empreinte **avant** l'`INSERT` (une lecture par clé primaire ; un compte qui existe n'est jamais bloqué par cette
  règle, mais par `banni_le`). `403 compte_banni` est donc une
  **erreur commune** à toutes les écritures connectées, comme `401` (§§ 2.6, 4.3, 5.1, 6.2).
  Les limites par IP qui existent (connexion, premiers départs, § 5.2) restent.
- **Levée** : `POST /moderation {action:"lever_bannissement"}` avec `decision:"m_…"` (après une contestation fondée par
  la route, § 3.5) ou `email:"…"` (la personne a écrit à l'adresse de contact après avoir supprimé son compte : le
  serveur normalise et calcule l'empreinte, sans jamais garder ni journaliser l'e-mail). Elle efface l'empreinte, lève
  `banni_le` si le compte existe et écrit un exposé (décision `levee_bannissement`) quand il y a encore un compte pour
  le lire.
- **La limite, honnêtement** : un autre e-mail contourne cette règle. C'est le niveau habituel sans pièce d'identité ; on
  n'en demande pas (§ 3.1). Les autres freins restent : compte de 7 jours pour demander un contact, limite par IP des
  premiers départs, signalements.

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
| `retours`, `aide`, `membreDepuis`, `fondateur`, `verifie`, `gardien` | existent (passeport) ; `aide` (vrai ou faux, « A aidé des voyageurs ») remplace au lot (b) le nombre `mercis`, qui n'est plus rendu (§ 2.5) ; `gardien` vaut `true\|false` chez les autres, jamais la liste de ses spots (G4) | existe |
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
| passeport (`retours`, `aide`, `gardien`) | `tous`, `membres`, `personne` | même règle |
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
`403 compte_banni` (création d'un profil, § 3.7), existantes sinon.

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
{ "pseudo": "Lea_surf", "fondateur": false, "verifie": false, "gardien": false, "membreDepuis": "2026-11",
  "activites": ["surf"], "niveau": "intermediaire",
  "paysFaits": ["PT", "MA"], "interets": ["photo"], "langues": ["fr", "en"],
  "retours": 3, "aide": true,
  "vu": "membres" }
```
`vu` dit à quel niveau la réponse est servie (`tous`, `membres`, `contacts`). Cache public seulement pour `tous`.
Limites : 60 par minute et par IP (existe) ; en plus 200 par jour et par compte pour les lectures `membres`.

**Précisions du lot (b), telles qu'écrites dans le code** (`src/retours.js`, `src/profil-enrichi.js`, migration 0010) :
- Fermé (`PROFIL_ENRICHI_OUVERT` autre que `"1"`, `RETOURS_OUVERTS` fermé ou migration 0010 absente) : `paysFaits`,
  `interets`, `langues`, leur visibilité, celle des départs et les niveaux `membres` et `contacts` répondent
  `503 profil_enrichi_ferme` en écriture ; ils sont absents de `GET /profil` et de `GET /profil/moi`, et un niveau
  `membres` déjà choisi vaut `personne`. Les niveaux `tous` et `personne` de `activites`, `niveau` et du passeport restent
  réglables (ils ne montrent rien de nouveau). Rien n'est effacé : rouvert, tout revient.
- `PUT /profil/moi` lit le corps jusqu'à **2 Ko** (1 Ko avant ; 60 pays font environ 300 octets : c'est de la marge). `visibilite` est un objet qui
  nomme chaque champ (`activites`, `niveau`, `passeport`, `paysFaits`, `interets`, `langues`, `departs`) ; une chaîne, un
  objet vide, `"*"` ou un niveau non permis → `400 champ_invalide`. Renvoyer le même niveau garde la date du consentement.
  `langues: null` retire toutes les langues (une liste vide est refusée : 1 à 6). `403 age_18_requis` vise un champ nouveau
  **non vide** ou un niveau autre que `personne` ; la réponse `age18` du même corps compte.
- `GET /profil/moi` rend `visibilite` avec le niveau **choisi** (`contacts` compris) ; `GET /profil` sert `contacts` comme
  `personne` à ce lot. La personne qui lit son propre profil par `GET /profil` le voit comme un membre (`vu:"membres"`).
- `aide` vaut `true` dès qu'un « Merci » touche un de ses retours **ou** un de ses contenus des gens, signés et visibles ;
  jamais un nombre. Aucune lecture publique ne rend plus de nombre de « Merci » : retours (`monMerci` seulement, comme les
  apports), réponses aux questions gelées (`GET /questions` : `monMerci` seulement, rangées au mois puis par identifiant,
  car `QUESTIONS_OUVERTES` resservira au lot d), réponse de `POST /retours/merci` et de `POST /questions/merci`
  (`{ok, merci}`) et Gardien du spot (`{pseudo}`, dans `GET /retours` et `GET /pepites`) ; le nombre reste en base.
  `GET /profil/moi` garde `mercisRecus`, lu par la personne seule. **Seule exception** : les pépites publiques gelées
  (`/pepites*`, § 2.1) gardent leur compteur et leur ordre ; `PEPITES_OUVERTES` reste `"0"` et n'est jamais réutilisé.
- `gardien` vaut `true|false` dans `GET /profil?pseudo=` (G4 : la liste de ses spots révélerait son spot habituel) ; la
  liste (50 au plus) n'est rendue que dans `GET /profil/moi`.
- Export : `profilEnrichi = {paysFaits:[{pays, ajouteLe}], interets, langues, visibilite:{champ:{niveau, le}}}`.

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
- Lieu : **exactement un** de `pays` ou `zone` (§ 2.2). **Jamais un spot, un établissement ni une position.**
- Période : `mois` (`AAAA-MM`, du mois courant à 18 mois plus tard), `quinzaine` facultative (`1` = du 1er au 15,
  `2` = du 16 à la fin). Jamais de jour. La zone et la quinzaine ne sont montrées à l'autre **qu'après le double accord**
  (§ 6.3) ; avant, la carte ne dit que le pays et le mois.
- `activites` : 1 à 9 parmi les 9 sports du profil, **au moins une** (G9).
- `envies` : 1 à 3 parmi `sessions` (pratiquer ensemble), `decouverte` (visiter), `conseils` (se donner des tuyaux).
  Aucune autre envie n'existe : le motif d'une rencontre est toujours une activité (G9).
- **Fenêtre** : on déclare un départ jusqu'à 18 mois à l'avance ; il reste dans son carnet, mais il n'apparaît chez les
  autres, et ne permet de voir les autres, qu'à partir de `QUI_Y_VA_FENETRE_JOURS` (30) jours avant le **1er jour de son
  mois**, jusqu'au **dernier jour de son mois**. Les deux bornes viennent toujours du mois, jamais de la quinzaine, pour
  ne pas la trahir : une carte qui apparaîtrait le 16 ou disparaîtrait le 16 dirait la quinzaine. La quinzaine ne sert
  qu'au carnet de la personne et, après le double accord, à l'autre (§ 6.3). Jours comptés en UTC.
  `QUI_Y_VA_FENETRE_JOURS` est borné : une valeur illisible ou hors de 7 à 60 vaut 30.
- `visible` : `true` seulement par un geste explicite (« Me montrer dans Qui y va ? »), `false` par défaut. Un départ
  invisible reste dans le carnet de la personne, mais ne permet pas de voir les autres (§ 5.2, réciprocité).
- Réponses : `201 {"id":"v_…","visible":true}` ; renvoi : `200`. Erreurs : `400 champ_invalide`, `400 lieu_inconnu`,
  `403 age_18_requis`, `403 pseudo_requis`, `403 relation_suspendue`, `409 departs_complets` (5 départs actifs au plus),
  `429 rate_limited`, `503 qui_y_va_ferme`, `503 departs_pleins`.
- Pas de texte libre : rien à relire.

Autres routes : `GET /departs/miens` → `{ouvert, departs:[{id, lieu, mois, quinzaine, activites, envies, visible,
visibleDes}]}` (5 au plus, 60 lectures par minute et par compte ; `visibleDes` : premier jour de la fenêtre,
`AAAA-MM-JJ`, lu par la personne seule, pour que l'app dise « Tu seras visible à partir du … ») ;
`POST /departs/visible {"id","visible"}` → `{ok, visible}` ; `POST /departs/retirer {"id"}` → `{ok}` (effacement réel,
sauf départ sous scellé : il disparaît des vues).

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
      "dejaDemande": false, "redemandeLe": null
    }
  ],
  "assez": true,
  "plus": false
}
```

Qui voit quoi :
- **Réciprocité.** Il faut un départ **visible** dans le même pays (au pays ou à une zone de ce pays) dont le mois est à un
  mois près. Sinon `403 depart_requis`. Ainsi, pour voir qui va au Portugal en mars, on se montre soi-même : on ne regarde
  pas sans être vu. Ce départ doit aussi être **dans sa fenêtre** (§ 5.1) : sinon `403 hors_fenetre`, et l'app dit
  « Tu seras visible à partir du … » (date de `visibleDes`).
- Sont listées seulement les personnes 18 ans et plus, avec pseudo, départ visible **et dans sa fenêtre**, non
  suspendues, non restreintes, non bloquées dans un sens ou dans l'autre (§ 3.2), avec moins de 10 demandes reçues en
  attente (§ 6.4). Ce sont les **cartes éligibles** pour ce lecteur.
- **Ensemble rendu** : les cartes éligibles du même pays que le départ du lecteur (au pays ou à une de ses zones), dont
  le mois est à un mois près du sien, comme pour la réciprocité.
- **Seuil.** Le seuil compte **exactement cet ensemble**, avant la coupe à 20 cartes. S'il a moins de
  `QUI_Y_VA_SEUIL` (3) cartes, la réponse est `cartes:[]`, `assez:false`, `plus:false`, sans aucun chiffre. À partir de
  3 : les cartes et `assez:true`. L'app ne montre jamais « 0 » ni un écran vide : elle montre du contenu utile du pays
  (récits, coutumes, questions) et « Tu seras visible pour les prochains ». **La limite, honnêtement** : deux faux
  comptes suffisent à atteindre le seuil. Il évite un écran presque vide et une carte seule trop facile à reconnaître ;
  ce n'est pas une protection contre un curieux décidé. Celle-ci vient d'ailleurs : carte anonyme, réciprocité, compte
  de 7 jours pour demander, limite par IP des premiers départs.
- **La carte ne nomme personne.** Ni pseudo, ni alias, ni badge `fondateur`/`verifie` (ils réduisent trop le groupe), ni
  zone, ni quinzaine : seulement le pays, le mois, les sports, le niveau, les envies, et `langues` et `interets` si la
  personne les a mis au niveau `membres` ou `tous`. Jamais l'âge, le pays d'origine, les autres départs, ni rien qui date
  au jour. Ainsi quelqu'un qui connaît un pseudo par ses récits signés ne peut pas apprendre « où et quand » en lisant
  les cartes (en les lisant seulement : bloquer ce pseudo le peut, § 3.2, « La limite, honnêtement »). Le pseudo, la zone et la quinzaine ne s'ouvrent qu'après le double accord (§ 6.3).
- **`carte`** est un jeton chiffré : `k_` + base64url(AES-GCM(clé dérivée de `HASH_KEY` par HKDF avec l'étiquette
  `"carte"`, nonce aléatoire de 12 octets, contenu `{depart, lecteur: HMAC du lecteur, jour}`)), 100 caractères au plus.
  Il diffère d'un lecteur à l'autre et d'une lecture à l'autre, et l'app ne peut rien en tirer. Le serveur le relit en
  **un seul** déchiffrement (pas de recalcul d'empreintes), vérifie que le lecteur est bien celui du jeton, et l'accepte
  le jour même et le lendemain ; sinon `404 introuvable`. Pas de secret nouveau.

Apparaître et disparaître :
- On apparaît quand un départ visible entre dans sa fenêtre (§ 5.1) ; on disparaît en le rendant invisible, en le
  retirant, à la fin de son mois (jamais à la fin de la quinzaine, § 5.1), en bloquant (pour la personne bloquée), sur
  suspension ou restriction, sur réponse « non » à l'âge, à la suppression du compte. Un départ est effacé 30 jours après
  la fin de son mois, ou plus tard, à l'effacement des moyens du dernier contact ouvert qui le vise ou qui en part
  (`effaceLe`, § 6.4) : un contact ne pointe jamais vers un départ effacé (sauf scellé, § 3.6).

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
- Base vide, personne au même endroit, ou moins de 3 cartes éligibles : `cartes:[]`, `assez:false`, `plus:false`
  (seuil ci-dessus). L'app montre le contenu utile du pays et « Tu seras visible pour les prochains », jamais un
  chiffre.
- Pas de balayage de profils, pas de salon par ville, pas de « disponible maintenant » (G9) : on ne voit des cartes que
  depuis son propre départ, au mois, et rien ne se fait d'un geste en série sur des personnes.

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
  a montré. L'effacement des moyens (§ 6.4) ne protège **que nos données** : il ne reprend pas ce que l'autre a déjà noté.
  On le compense par les conseils de rencontre (§ 3.4, qui le disent), le choix d'un moyen qui n'est pas un numéro, le
  signalement `rencontre` qui suspend tout de suite et garde les preuves (§ 3.6).

### 6.2 Envoyer une demande

On ne demande un contact **que depuis une carte de « Qui y va ? »** (§ 5.2). Pas depuis un profil, un contenu ou une
réponse à ce stade (§ 10).

`POST /contacts`
```json
{ "id": "x_2f7a9c1e4b6d8a03", "depart": "v_4b1c9e0d2a7f6e58", "carte": "k_Q2hhcmdlIHV0aWxlIGNoaWZmcsOpZSBwYXIgbGUgc2VydmV1cg",
  "phrase": "session", "moyen": { "type": "instagram", "valeur": "exemple.voyageur" }, "conseils": "2027-01" }
```
- `phrase` : obligatoire, liste fermée écrite par l'équipe et traduite par l'app dans la langue de **celui qui reçoit** :
  `session` (« Je serai aussi là-bas à cette période. Une session ensemble ? »), `decouverte` (« Ça te dit de découvrir
  le coin ensemble ? »), `conseils` (« Tu connais déjà le coin ? J'aimerais quelques conseils. »).
- `texte` (message libre) : **fermé au départ** (`CONTACTS_TEXTE_LIBRE = "0"`) : présent → `400 champ_invalide`. S'il
  est ouvert un jour (accord de Thomas) : 10 à 280 caractères, filtre `filtrerConseil` (pas de lien, d'e-mail, de
  téléphone, de « @quelqu'un », de coordonnées), et la demande attend la relecture du fondateur (`etat:"relecture"`)
  avant d'être montrée. Sans texte, elle part tout de suite (`etat:"envoyee"`).
- `moyen` : le moyen que la personne **montrera** si l'autre accepte. Formats contrôlés : `instagram`
  `^[a-z0-9._]{1,30}$`, `telegram` `^[A-Za-z0-9_]{5,32}$`. Il est retiré dès le refus, l'expiration ou la fermeture
  (sauf scellé).
- Réponses : `201 {"id":"x_…","etat":"envoyee","expireLe":"2027-02-22"}` ; renvoi : `200`. (`expireLe` est au jour : il
  n'est montré qu'au demandeur lui-même.)
- Erreurs : `400 champ_invalide`, `400 conseils_requis`, `403 age_18_requis`, `403 pseudo_requis`,
  `403 relation_suspendue`, `403 compte_trop_recent` avec `possibleLe` (`AAAA-MM-JJ`, le jour où le compte aura 7 jours),
  `404 introuvable` (carte périmée ou d'un autre lecteur, personne bloquée ou partie : même réponse),
  `409 deja_demande` avec `redemandeLe`, `409 demandes_en_attente` (10 envoyées en attente au plus ; l'app dit « Tu as
  déjà 10 demandes en attente. Attends des réponses avant d'en envoyer d'autres. »), `429 limite_demandes` avec
  `limite: "jour"|"semaine"` et `possibleLe` (3 par jour : le jour où la plus ancienne des 3 sort des 24 dernières heures ;
  10 par semaine : le jour où la plus ancienne des 10 sort des 7 derniers jours ; les deux atteintes : la plus tardive
  des deux dates, avec sa limite), `429 rate_limited` (limite générale du Guard, sans date), `503 contacts_fermes`,
  `503 contacts_pleins`.
- **Dates rendues au demandeur** (jury des maquettes v7 : une date est plus claire qu'un refus). Elles ne parlent que de
  ses propres gestes et ne trahissent rien de l'autre :
  - `redemandeLe` (sur la carte quand `dejaDemande` est vrai, et dans `409 deja_demande`) : pour une demande **qui n'a
    pas été acceptée** (refusée, ignorée ou expirée, sans distinction), **180 jours après son expiration** (`expireLe`,
    fixée à l'envoi), jamais calculé depuis la date d'un refus, d'un blocage ou d'un rejet ; pour un contact qui a été
    **ouvert**, `null`, ouvert ou fermé : sa date de fin trahirait le jour où l'autre l'a fermé ou bloqué (relecture
    indépendante du 15 déc.). La règle « une demande par paire » suit ces dates (`FIN_PAIRE` dans `src/qui-y-va.js` :
    l'expiration pour une demande jamais ouverte, la fermeture pour un contact ouvert), et la carte applique le même
    filtre que l'envoi : une demande close depuis plus de 180 jours ne compte plus. Écart assumé : quand c'est **l'autre** qui avait écrit (demande
    reçue), `redemandeLe` vaut `null`, car sa date trahirait le jour où l'autre a envoyé sa demande (G4) ; l'app dit
    alors seulement « Vous êtes déjà en lien, ou cette personne t'a déjà écrit ». `possibleLe` et `redemandeLe` sont au
    jour (UTC), jamais à l'heure.
  - « Terminée sans accord le … » se lit dans `expireLe` (même date pour un refus et pour une demande ignorée, § 6.3).
- **Modifier un départ** : aucune route en v1. La feuille de demande montre la zone et la quinzaine de son propre départ
  en lecture seule ; pour changer, on retire le départ et on en déclare un autre (limites du § 5.1).

### 6.3 Répondre, sans que le refus se voie

`GET /contacts` (60 lectures par minute et par compte ; au plus 10 reçues, 10 envoyées et 20 ouvertes, les plus
récentes, avec `plus` par liste)
```json
{
  "ouvert": true,
  "conseils": "2027-01",
  "recues": [
    { "id": "x_2f7a9c1e4b6d8a03",
      "de": { "pseudo": "Tom_ride", "activites": ["surf"], "niveau": "intermediaire", "langues": ["fr"] },
      "pays": "PT", "mois": "2027-03",
      "phrase": "session", "recueLe": "2027-02-08", "expireLe": "2027-02-22" }
  ],
  "envoyees": [
    { "id": "x_…", "vers": { "pays": "PT", "mois": "2027-03", "activites": ["surf"] }, "etat": "envoyee",
      "expireLe": "2027-02-22" }
  ],
  "ouverts": [
    { "id": "x_…", "avec": { "pseudo": "Lea_surf" }, "moyen": { "type": "instagram", "valeur": "exemple.voyageuse" },
      "lieu": { "type": "zone", "id": "pt-ericeira", "nom": "Région de Lisbonne" }, "periode": { "mois": "2027-03", "quinzaine": 2 },
      "ouvertLe": "2027-02-10", "effaceLe": "2027-04-30" }
  ]
}
```
- `recues[].de` : le pseudo du demandeur (il l'a montré en envoyant), ses `activites` et `niveau` selon leur niveau de
  visibilité, et `langues` et `interets` **seulement** s'il les a mis au niveau `membres` ou `tous` : exactement ce que
  montrerait sa carte, plus son pseudo. Un champ caché est absent.
- `envoyees[].vers` ne nomme pas la personne : rien de plus que la carte.
- `ouverts[]` : le pseudo, le moyen, la zone et la quinzaine de l'autre s'ouvrent ici, des deux côtés. Les dates au jour
  ne sont lues que par les deux intéressés. Un contact **fermé** est rendu `{id, etat:"ferme", avec:{pseudo:null}}` : ni
  moyen, ni lieu, ni pseudo (il suivrait sinon les changements de pseudo de l'autre pendant 180 jours).
- `recues[]` ne montre que les demandes d'un demandeur encore en état d'être mis en relation (pseudo, « oui » à l'âge, ni
  suspendu, ni restreint, ni banni, compte ouvert), comme les cartes.
- **Nom de la zone** (remarque du jury des maquettes) : certaines zones de la culture portent des noms de spots
  (« Hossegor, Seignosse et Capbreton ») ; avec la quinzaine, ce serait trop précis pour une personne. `lieu` porte donc
  `nom`, un **libellé large** sans nom de spot (« Sud des Landes », « Région d'Agadir »), écrit à la main dans
  `scripts/build-lieux.mjs` (table `ZONES_LARGES`) et rendu par `src/lieux-index.js`. Une zone sans libellé large est
  montrée comme son pays seul : `{"type":"pays","id":"FR"}`. Le script échoue si un libellé contient le nom d'un spot
  du catalogue. Le libellé large sert partout où une zone est liée à une personne (« Qui y va ? », contacts) ; les
  contenus gardent le nom de la zone de la culture.

`POST /contacts/repondre`
- Accepter : `{"id","accepte":true,"moyen":{…},"conseils":"2027-01"}` → `{"ok":true,"etat":"ouvert"}`. Les deux voient
  alors le moyen de l'autre dans `ouverts`.
- Refuser : `{"id","accepte":false}` → `{"ok":true,"etat":"refusee"}`. **Refus silencieux** : celui qui a demandé voit
  `envoyee` jusqu'à `expireLe`, puis `sans_suite`, exactement comme une demande restée sans réponse (y compris dans son
  export). Rien ne distingue un refus d'un oubli.
- Le demandeur est relu à la réponse : s'il ne peut plus être mis en relation depuis l'envoi (voir `recues[]`), même
  `404 introuvable` qu'une demande inconnue.
- Erreurs : `404 introuvable`, `409 deja_repondu`, `400 conseils_requis`, `403 age_18_requis`.

`POST /contacts/fermer {"id"}` → `{"ok":true}` : ferme un contact ouvert pour les deux et retire les deux moyens.

`POST /contacts/signaler {"id","motif",…}` : comme § 3.3 (cible `demande`), aussi pour une demande fermée par blocage.

États d'une demande (base) : `relecture` → `envoyee` → `ouvert` | `refusee` | `expiree` ; `ferme` ; `rejetee` (texte
refusé par le fondateur, seulement si le texte libre est ouvert). Ce que voit le **demandeur** : `refusee` et `expiree`
deviennent `envoyee` puis `sans_suite` à `expireLe`. Ce que voit le **destinataire** : `refusee` ; il ne voit jamais une
demande en `relecture` ni `rejetee`.

### 6.4 Durées, limites, blocage

- Une demande expire au plus tôt de deux dates : **14 jours** après son envoi, ou le dernier jour du **mois** du départ
  visé (jamais la fin de sa quinzaine : `expireLe`, lu par le demandeur, ne doit pas la trahir, § 5.1).
- Un contact ouvert montre les moyens jusqu'à `effaceLe`, puis les efface (tâche de nuit) ; on peut le fermer avant.
  `effaceLe` = **30 jours après la fin du plus tardif des deux voyages** (la fin d'un voyage est le dernier jour du mois
  de son départ), ou 30 jours après l'ouverture si le contact s'ouvre après la fin des deux voyages. L'app peut donc
  afficher « jusqu'au 30 avril (30 jours après la fin de vos voyages) ».
  Ainsi un contact accepté le 10 février pour un voyage en mars
  reste ouvert jusqu'au 30 avril, et ne s'efface jamais avant le voyage (remarque du jury des maquettes : avec « 30 jours
  après l'ouverture », un départ de fin janvier accepté mi-décembre s'effaçait avant de partir). Toujours la fin du
  **mois**, jamais celle de la quinzaine (même règle que § 5.1). Bornes : la fenêtre de 30 jours (§ 5.2) et l'expiration
  des demandes à la fin du mois visé (ci-dessus) limitent un contact à environ 3 mois.
- Le moyen du demandeur est effacé dès le refus ou l'expiration ; celui des deux, à la fermeture, au blocage par l'un des
  deux, ou à `effaceLe`.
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

- **Poser** : compte + profil (15 ans et plus, comme les autres contenus). Rattachée à un spot, un pays, une zone ou,
  quand `ETABLISSEMENTS_OUVERTS = "1"`, un établissement (alors avec `lien:false`, § 2.8 ; les preuves ci-dessous se
  lisent sur **son spot** et le pays de ce spot). Relue avant d'être visible. Close par l'auteur (`POST /apports/clore`)
  ou après 30 jours (repris).
- **Qui répond : seulement ceux qui y sont allés.** Deux preuves, une seule suffit :
  1. **un récit publié** : un retour visible (`retours`, 24 mois) sur ce spot, ou sur un spot de ce pays ou de cette zone,
     **envoyé avant la création de la question** (un retour n'est pas relu et son auteur le date : sinon un retour par
     pays ouvrirait les questions déjà posées), ou un `recit` visible (relu) au même lieu. La réponse porte le badge
     « Y est allé·e (récit publié) ». Seule preuve possible pour les 15 à 17 ans et quand le profil enrichi est fermé ;
  2. **une déclaration** (18 ans et plus, `PROFIL_ENRICHI_OUVERT = "1"`) : `origine` `jy_etais`, `local` ou `pro` dans la
     réponse **et** le pays dans ses `paysFaits`, **ajouté avant la création de la question** (date gardée par pays,
     § 4.1). Ajouter 60 pays d'un coup n'ouvre donc pas le droit de répondre aux questions déjà posées. Badge « Dit y être
     allé·e ».
  Sinon `403 pas_y_etre_alle`. **Réponse signée** : sa preuve « récit » ne vient que de retours et de récits **signés**
  (le badge, lu à côté du pseudo, désignerait sinon un retour publié sans pseudo) ; sinon la déclaration ; sinon
  `409 signer_impossible`, et l'app propose de répondre sans signer (choix produit, voir § 10). L'origine `lu` n'est pas admise. L'auteur ne répond pas à sa propre question
  (`403 propre_question`). Une réponse par personne (`409 deja_repondu`), 20 au plus par question
  (`409 reponses_completes`). Chaque réponse est relue.
- **Lire** : `GET /apports?…&type=question` (questions du lieu, avec `reponses: n` et `close`) et
  `GET /apports/question?id=c_…` → `{question:{…comme § 2.6, close}, reponses:[{…comme § 2.6, preuve:"recit"|"declaration"}]}`.
  Les réponses viennent dans l'ordre du § 2.5 (la plus récemment publiée d'abord), **jamais par « Merci »**, à la
  différence de `src/questions.js` aujourd'hui.
- **Prévenir sans notification poussée** :
  - l'auteur voit `reponses: {visibles, nouvelles}` dans `GET /apports/miens` (pastille dans l'app) ;
  - ceux qui peuvent répondre voient `GET /apports/a-repondre` → `{questions:[…10 au plus]}` : questions visibles, non
    closes, sur les lieux où ils ont une preuve, sans réponse de leur part, sans personne bloquée. 30 lectures par jour.
- Les questions sont publiques et lisibles sans compte, comme aujourd'hui. Une réponse n'ouvre **jamais** un contact :
  pas de bouton « écrire à cette personne » (§ 10).
- Interrupteur : on réutilise le nom `QUESTIONS_OUVERTES` pour le nouveau modèle. `QUESTIONS_RELECTURE` disparaît : tout
  est relu.

**Écarts du lot (d), avec leur raison** (code du 15 déc. 2026, rien de déployé) :
- **Aucune migration nouvelle.** La preuve d'une réponse (`{"preuve":"recit"|"declaration"}`) et la dernière lecture de
  ses réponses par l'auteur d'une question (`{"lu":ms}`) sont gardées dans la colonne JSON `controle` de 0009, qu'une
  question ou une réponse n'utilise jamais (relecture « normale », aucune case). Raison : pas de migration à appliquer
  pour ce lot ; une colonne dédiée pourra venir avec le ménage des tables gelées.
- **Zone → spots** : la preuve « un spot de cette zone » demande la liste des spots de chaque zone ; `scripts/build-lieux.mjs`
  ajoute `zonesSpots` à `src/lieux-index.js` (régénéré, non rendu par `GET /apports/etat`).
- **`src/questions.js` gardé, non branché** (aucune suppression de fichier sans l'accord de Thomas) : ses routes
  `/questions*` répondent `404` ; ses tables (`questions_spots`, `reponses_questions`, `reponse_mercis`) sont gelées mais
  toujours couvertes par la modération, la tâche de nuit, l'export et la suppression du compte (fonctions de
  `src/questions.js` appelées par `src/communaute-compte.js`). `QUESTIONS_RELECTURE` reste dans `wrangler.toml`, lu par
  personne : il partira avec ce fichier.
- **Blocage** : répondre à la question **signée** d'une personne bloquée (dans un sens ou dans l'autre) → `404 introuvable`,
  comme une question invisible (un `403` ou un `409` dirait qu'elle existe), contrôlé juste après la lecture de la question,
  avec la règle de la lecture (`filtrerMasques`). Une question non signée n'est cachée que par « Masquer ce mot » (§ 3.2).
  `GET /apports/a-repondre` suit la même règle.
- **Limites avant la question** : une réponse compte ses limites (`retours-ecrire`, 2 par minute, 10 par jour) AVANT de
  lire sa question : aucun code d'erreur (`404`, `403`, `409`) ne se sonde sans limite.
- **Une réponse par personne, 20 au plus, même en simultané** : vérifiés DANS l'instruction d'insertion
  (`INSERT … SELECT … WHERE NOT EXISTS … AND (SELECT COUNT(*) …) < 20`), sans migration nouvelle ; 0 ligne insérée →
  `409 deja_repondu` ou `409 reponses_completes`.
- **Doublons** : une réponse n'est pas comparée aux autres textes de son auteur (« gratuit avant 9 h » peut répondre à
  deux questions) ; la règle « une réponse par personne et par question » suffit.
- **Limites reprises de `src/questions.js`** : 3 questions par jour, 2 réponses par minute et 10 par jour par compte ;
  budgets `QUESTIONS_BUDGET_JOUR` et `REPONSES_BUDGET_JOUR` (existants). Close 30 jours après l'envoi (`cree_le`).
- **`nouvelles`** (dans `GET /apports/miens`) : réponses publiées depuis la dernière lecture de `GET /apports/miens` ;
  toute lecture la remet à 0. Une réponse y porte `question` et `preuve` ; une question `close` et
  `reponses:{visibles,nouvelles}`. L'export ajoute `closeLe` (question), `question` et `preuve` (réponse).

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
| `ETABLISSEMENTS_OUVERTS` | `"0"` (nouveau) | contenus rattachés à un établissement (§ 2.8), en écriture et en lecture | `GENS_CONTENUS_OUVERTS` ou `QUESTIONS_OUVERTES` selon le type, 0009, l'index des établissements et le futur contrat des établissements |
| `PEPITES_OUVERTES` | `"0"` (existe) | **reste fermé** : pépites gelées (§ 2.1) | — |

`ETABLISSEMENTS_OUVERTS` fermé ne répond pas `503` : une écriture qui vise un établissement répond `400 lieu_inconnu`
(§ 2.8), comme une cible qui n'existe pas.

Réglages (pas des ouvertures) : `CONTACTS_TEXTE_LIBRE = "0"` (message libre des demandes fermé ; `"1"` l'ouvre, avec
relecture du fondateur obligatoire), `CONSEILS_VERSION = "2027-01"`, `DEPARTS_BUDGET_JOUR = "200"`,
`CONTACTS_BUDGET_JOUR = "50"`, `ALERTES_BUDGET_JOUR = "10"`, `DELAI_TRAITEMENT = "48 h"`,
`RETOURS_REGLES_VERSION = "2027-01"` (au lot a, pour poser la question d'âge à tous), `QUI_Y_VA_SEUIL = "3"` (§ 5.2 ;
une valeur illisible ou inférieure à 3 vaut 3, pour ne jamais montrer une ou deux personnes seules),
`QUI_Y_VA_FENETRE_JOURS = "30"` (§ 5.1 ; une valeur illisible ou hors de 7 à 60 vaut 30).

Observation : `AVIS_OUVERTS` vaut `"1"` dans `wrangler.toml` (seul interrupteur ouvert). Le Worker n'étant pas déployé,
cela n'ouvre rien aujourd'hui ; à remettre à `"0"` ou à confirmer avec Thomas avant tout déploiement.

### 8.2 Migrations à écrire

Toutes suivent la règle de la maison : pas de migration descendante, retour arrière par le code, échec dès la première
instruction si relancée. Chaque lot ne dépend que de ses migrations et de celles des lots précédents.

| Fichier | Lot | Contenu |
|---|---|---|
| `0009_gens_contrat.sql` | a | **`apports_spots` reconstruite sur place** (même nom) : `spot_id` devient facultatif, ajout de `pays`, `zone`, `etablissement_id` (facultatif, `CHECK (length(etablissement_id) BETWEEN 18 AND 34 AND etablissement_id GLOB 'l_*')`, sans clé étrangère, § 2.8) avec le CHECK « exactement un des quatre » (`spot_id`, `pays`, `zone`, `etablissement_id`), `langue`, `sujet`, `vise`, `vecu`, `sans_lien_le` (date de la case « aucun lien », § 2.2), `question_id` (FK vers `apports_spots`), `close_le`, `reponse_concernee` (JSON, avec `etablissement` le cas échéant), `controle` (JSON des cases cochées : `vecu`, `faits`, `personne`, `promotion`) et `controle_le`, `scelle_jusqu_au`, types élargis avec leurs CHECK ; l'état `attente` avec `motif = 'discret'` sert aux lieux fragiles (§ 2.4, point 9), sans nouvelle valeur d'état. **Ordre imposé** (les clés étrangères de 0007 effaceraient les mercis en cascade au `DROP`) : créer `apports_spots_v2` et `apport_mercis_v2` ; copier les apports, puis les mercis ; `DROP TABLE apport_mercis` (l'enfant) puis `DROP TABLE apports_spots` ; renommer les deux `_v2` ; recréer les index. Un test le prouve sur une base remplie. Reconstruction des listes fermées **une seule fois** pour les lots a à d **et pour les établissements à venir** : `signalements_contenus` et `signalements_suivi` (cibles `personne`, `depart`, `demande`, `etablissement` ; motifs `mineur`, `faux_profil`, `harcelement`, `arnaque`, `rencontre`, `discret`, `ferme_ou_faux` ; colonne `vise_user_id` ; colonne `pseudo_vu` dans `signalements_contenus`, § 3.3 ; index `signalements_vise`), `decisions_motifs` (cible `personne` ; décisions `suspension_relation`, `retablissement_relation`, `age_leve`, `demande_rejetee`, `signaleur_abusif`, `bannissement`, `levee_bannissement`, `decision_maintenue` (§ 3.5) ; `discret` existe déjà ; colonnes `conteste_le`, `contestation`), `journal_moderation` (actions `droit_de_reponse`, `suspendre_relation`, `retablir_relation`, `lever_age`, `publier_demande`, `rejeter_demande`, `auto_suspension`, `signaleur_abusif`, `consulter_scelle`, `signalement_autorites`, `lever_scelle` (§ 3.6, ajoutée après la relecture du lot c), `bannir`, `lever_bannissement`, `maintenir_decision` ; `auto_discret` existe déjà, 0004). Les motifs de refus (`lieu_fragile`, `autopromotion`…) vont dans la colonne libre `motif` (40 caractères), sans CHECK à changer. Nouvelle table `comptes_bannis` (`empreinte` clé primaire de 20 caractères, `decision_id`, `cree_le`, `expire_le` ; **sans `user_id`**, § 3.7). `profils_publics` : `ADD COLUMN majeur_confirme_le`, `mineur_declare_le`, `relation_suspendue_le`, `signalements_infondes`, `banni_le`. `CREATE INDEX blocages_cle ON blocages(auteur_masque)`. |
| `0010_profil_enrichi.sql` | b | `profils_publics` : `ADD COLUMN pays_faits` (JSON code → date d'ajout), `interets`, `langues`, `visibilite` (JSON avec CHECK `json_valid` et longueur). |
| `0011_qui_y_va.sql` | c | `departs` (id `v_…`, user_id, pays \| zone, mois, quinzaine, activites, envies, visible, cree_le, maj_le, scelle_jusqu_au) ; `demandes_contact` (id `x_…` avec CHECK `GLOB 'x_*'`, de, vers, depart_id, depart_vise_id, phrase, texte, etat, cree_le, expire_le, ouvert_le, ferme_le, scelle_jusqu_au) ; `contact_moyens` (demande_id, user_id, type `instagram`\|`telegram`, valeur, efface_le, scelle_jusqu_au) ; `relation_ip` (empreinte d'IP, jour, pour la limite des nouveaux comptes, § 5.2). Toutes `ON DELETE CASCADE` depuis `accounts` : la suppression différée (§ 3.5) garde la ligne `accounts` tant qu'un scellé court. |
| aucune | d | tout est posé par 0009. |

Plus tard, après accord : une migration de ménage qui supprime `questions_spots`, `reponses_questions`, `reponse_mercis`
et, si Thomas le confirme, les pépites publiques.

### 8.3 Ce qui demande l'accord écrit de Thomas

Avant **chaque** geste, séparément : appliquer chacune des migrations 0009, 0010, 0011 ; passer à `"1"` chacun des
interrupteurs du § 8.1 et `CONTACTS_TEXTE_LIBRE` ; déployer le Worker ; changer le seuil d'âge du passeport public
(15 → 18), retirer les spots du profil public et mettre au mois les dates publiques des contenus et des retours (G4) ; publier les règles de la
communauté (question d'âge, règle de doute, scellé, article 18), la page de confidentialité et l'étiquette Apple mises à
jour pour le profil enrichi, « Qui y va ? » et les demandes ; mettre une version de l'app avec ces écrans sur l'App Store ;
ouvrir quoi que ce soit au connecteur des agents ; importer quoi que ce soit d'OpenStreetMap (§ 2.8). Et deux conditions
de fond : une relecture quotidienne de la file, tenue par Thomas ; l'avis d'un juriste sur les pièges et le droit de
réponse avant d'ouvrir `GENS_CONTENUS_OUVERTS`.

**Une action que seul Thomas peut faire, avant le 12 janvier 2027** : remplir le nouveau questionnaire d'âge d'Apple
dans App Store Connect (rubriques « Shared Location » et « Dating and Relationships »). Elle vaut pour **toutes** les
apps et donc aussi pour la prochaine soumission d'Ocean Buddy, même sans communauté. Recommandation : **ne pas cocher**
« Dating and Relationships » (la cocher passe toute l'app en 18+), et le prouver par le produit (G9) ; pour « Shared
Location », répondre selon ce que l'app fait réellement (la position de la personne reste sur l'appareil, rien ne la
partage avec d'autres, G4), après avoir relu le libellé exact d'Apple. En cas de doute, demander à Apple avant de
soumettre.

---

## 9. Découpage en lots

Chaque lot se teste seul, avec ses interrupteurs fermés puis ouverts dans le banc d'essai, sur les seules migrations des
lots déjà faits. Les tests **exécutent** le Worker (`tests/ob-api-helpers.mjs`, `node:sqlite` avec les vraies
migrations) : pas de test qui lit seulement le code, sauf ceux qui vérifient `wrangler.toml` et `src/mcp.js`.

**Avant le lot (a), ménage proposé (accord de Thomas)** : retirer le code mort (`supabase/migrations/20260923_community.sql`,
`community-config.js`, `trip-sharing.js`), mettre à jour les contrats périmés (`RETOURS-CONTRAT.md` sur les questions,
`TRIBU-CONTRAT.md` sur Apple et l'âge).

### Lot (a) : contrat et sécurité — `tests/ob-api-gens.test.mjs`

Code : `src/age.js`, `src/lieux-index.js` (+ script, outre-mer compris), `src/apports.js` élargi (types, lieux,
établissement refusé tant que l'interrupteur est fermé, `lien`, motif `discret`, ordre, corps de 8 192 octets),
`src/retours.js` (blocage réciproque, signature réservée aux majeurs, dates au mois, spots retirés du profil public, âge),
`src/pepites.js` (`recalculerGardien` compte les apports), `src/motifs.js` (contestation, exposés `bannissement` et
`lieu_fragile`), `src/communaute-moderation.js` (contrôle `promotion`, `bannir`, `lever_bannissement`, `refuser_apport`
avec `retouche`), comptes bannis (contrôle à la création du compte et du profil ; empreinte écrite à la prochaine
écriture du compte banni et à sa suppression ; effacement à 3 ans par la tâche de nuit),
`POST /personnes/signaler` (cible `personne` seulement, formulaire de l'article 16), `POST /blocages {"pseudo"}`,
alertes urgentes, migration 0009.
Tests :
1. La migration 0009 sur une base 0001 à 0008 remplie : apports, **mercis**, signalements et exposés conservés ; la table
   s'appelle toujours `apports_spots`. Après 0009, la base accepte (insertion SQL directe) un signalement de cible
   `etablissement` avec le motif `ferme_ou_faux`, un signalement de motif `discret`, un exposé de décision
   `bannissement`, et refuse un `etablissement_id` sans le préfixe `l_` ou de 17 caractères.
2. Chaque type nouveau : `POST` → `201 attente` ; invisible en lecture ; visible après `publier_apport` ; `retirer` efface.
3. Rattachement : aucun ou deux → `400 champ_invalide` ; `pays:"XX"` → `400 lieu_inconnu` ; `info` sur un pays →
   `400` ; `coutume` sur un spot → `400` ; `?pays=` sans `inclure` ne rend pas les zones, avec `inclure=zones` les rend ;
   `total` suit ce que couvre la requête.
4. Langue : absente ou hors liste → `400` ; `langue:"th"` → étiquette `langue_non_filtree` ; un récit de 1 000 caractères
   thaïs passe, 1 001 → `422 texte_refuse` (§ 2.6, comme `APPORTS-CONTRAT.md`).
5. Relecture renforcée : `vise:commerce`, `sujet:louer` avec `vise:aucun`, et un texte avec « escroc » → `renforcee` ;
   `publier_apport` sans `controle` → `400 controle_requis` ; `droit_de_reponse` (`qui` établissement ou personne) →
   `reponseConcernee` en lecture.
6. Fermé : `GENS_CONTENUS_OUVERTS = "0"` → `403 type_ferme` pour les nouveaux types, `info` marche encore.
7. G4 : sur toutes les réponses du lot lues par un autre que l'auteur, aucune clé `user_id`, `email`, `lat`, `lon`,
   `distance`, aucune clé `spots` dans `GET /profil?pseudo=` ; toute date liée à un pseudo est `AAAA-MM` (retours signés, `date` et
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
12. Export et suppression : `reponseAge`, `profilEnrichi` (vide à ce lot), `signalementsFaits`, `contestations` présents ;
    jamais les signalements qui visent la personne ; suppression d'un compte signalé → `differe`, plus de connexion,
    signalement toujours lisible par le fondateur.
13. `wrangler.toml` : les interrupteurs du § 8.1 valent `"0"`, `ETABLISSEMENTS_OUVERTS` compris, `CONTACTS_TEXTE_LIBRE`
    vaut `"0"` ; `src/mcp.js` ne nomme aucune table nouvelle, ni `etablissement`, ni `l_`.
14. G1 : base vide → toutes les lectures du lot rendent des listes vides.
15. Gardien : 5 « Merci » sur un apport signé visible comptent pour le Gardien du spot.
16. **Bannis** : `bannir` un compte connecté avec une adresse Gmail de test → exposé `bannissement`, écritures
    `403 compte_restreint` ; sa suppression écrit l'empreinte ; un nouveau compte avec la même boîte écrite autrement
    (majuscules, points ajoutés, partie « +voyage », domaine `googlemail.com`) → `403 compte_banni` à la première
    écriture (y compris un signalement connecté : le contrôle vit dans `ensureAccount`) et à la création du profil, et
    aucune ligne `accounts` n'est créée ; un autre e-mail passe ; `comptes_bannis` ne contient ni `user_id` ni e-mail
    en clair ; la tâche de nuit l'efface après 3 ans (horloge simulée), pas avant ; `lever_bannissement` par `email` l'efface et le journal ne
    contient pas l'e-mail.
17. **Discret** : sur un `bon_plan` visible, un signalement `discret` ne change rien ; au 2ᵉ signaleur fiable différent →
    `attente`, `motif = 'discret'`, étiquette `discret` dans la file, l'auteur lit « En relecture » sans exposé de
    faute ; deux comptes de 2 jours → aucun effet ; 3 signalements `discret` ne masquent pas ; 4ᵉ `discret` du jour d'un
    même compte → `429` ; un auteur avec 9 contenus en attente et un bon plan en attente `discret` peut encore en
    proposer un, et la file à `APPORTS_FILE_MAX` ne compte pas ce bon plan ; après `publier_apport`, les
    `discret` ouverts sont clos et un 3ᵉ signaleur seul ne le fait pas retomber ; `discret` sur une `coutume` → `400` ;
    `refuser_apport` motif `lieu_fragile` → exposé « pas une faute », aucun compteur de l'auteur ni du signaleur ne bouge.
    **Un signalement par compte** : `discret` puis `danger` du même compte → la ligne porte `danger` et compte pour le
    masquage ; `danger` puis `discret` → la ligne garde `danger`.
18. **Lien** : `bon_plan` `vise:commerce` sans `lien` → `400 lien_requis` ; `lien:true` → `403 autopromotion` ;
    `lien:false` → `201`, `sans_lien_le` posé ; `lien` sur un contenu qui n'en demande pas → `400 champ_invalide`.
19. **Établissement** : interrupteur fermé, `POST` avec `etablissement:"l_…"` → `400 lieu_inconnu`, `?etablissement=` →
    `ouvert:false` ; ouvert dans le banc avec l'index de test : `201`, et le CHECK « exactement un des quatre » refuse
    en SQL une ligne avec `spot_id` et `etablissement_id` ensemble, ou sans aucun des quatre ; `coutume` sur un
    établissement → `400` ; `?spot=…&inclure=etablissements` rend ses contenus, chacun avec son `lieu` et aucun champ
    d'OpenStreetMap ; `droit_de_reponse` sur un tel contenu → `reponseConcernee.etablissement`.
20. **Commerce** : `piege` `vise:aucun` sur un établissement `loueur` → enregistré `vise:commerce`, `relecture:renforcee` ;
    `publier_apport` sans `promotion` → `400 controle_requis` ; `bon_plan` `vise:commerce` → `relecture:commerce`,
    publication sans `controle: {"promotion": true}` → `400 controle_requis`, avec → visible.
21. **Ordre** : trois contenus publiés à des jours différents, 5 « Merci » sur le plus ancien → l'ordre reste le plus
    récemment publié d'abord ; aucune clé `note`, `moyenne`, `score`, `rang`, `etoiles` dans les réponses des routes
    `/apports`.
22. **Article 16 sur `POST /personnes/signaler`** : motif `illegal` sans compte → `401` ; sans `explication` →
    `400 explication_requise` ; 1 001 caractères → `400 explication_trop_longue` ; sans `bonneFoi` →
    `400 bonne_foi_requise` ; complet → accusé, `cible_id` en `u_…`, explication et `pseudo_vu` lisibles par le
    fondateur seul ; après un changement de pseudo de la personne visée, le fondateur lit toujours l'ancien pseudo vu ;
    ni l'export du signaleur ni celui de la personne visée ne contiennent `pseudo_vu`.
23. **Lieux** : le script, exécuté sur un petit catalogue de test, échoue si un pays n'a pas de code, et si un spot
    « France » est hors de la métropole et de la Corse ; sur le vrai catalogue, `lieux.pays` contient `RE`, `GP`, `MQ`, `PF`, `NC`, `YT` et `FR` séparément.
24. **Pas de compteur de « Merci »** : 5 « Merci » sur un contenu → aucune clé `mercis` (ni aucun nombre de « Merci »)
    dans `GET /apports` ni dans les autres lectures publiques ; `monMerci` suit le bouton ; `GET /apports/miens` rend
    `aide:true` à l'auteur, jamais un nombre ; le Gardien compte toujours ces « Merci » (test 15).
25. **Libellé large des zones** : le script échoue si un libellé de `ZONES_LARGES` contient le nom d'un spot du
    catalogue ; `GET /apports/etat` rend `nomLarge` pour les zones qui en ont un.
26. **Maintenir une décision contestée** (§ 3.5) : sur une décision non contestée → `409 statut_bloque` ; cible mal
    formée → `400`, inconnue → `404`, sans `faits` → `400 faits_requis` ; sinon la contestation sort de la file et du
    compte « à modérer », la personne lit un exposé `decision_maintenue` (décision d'origine, faits, règle d'origine,
    sans `user_id` ni e-mail) et la mesure ne change pas ; une seconde fois → `409` ; contester l'exposé
    `decision_maintenue` → `409 recours_clos` ; même chose pour une décision sur un contenu (même cible) ; le journal
    porte l'id de l'exposé contesté, jamais un compte.
27. **G4 par le rang** : deux bases identiques sauf le jour du retour signé d'une personne (placé entre des retours
    anonymes et ceux d'un autre membre, qui connaît le jour des siens), avec une alerte qu'elle seule cite, et une
    question gelée et un contenu signés écrits ce même jour : toutes les réponses lues par un visiteur et par cet autre
    membre (`GET /retours` entier et page par page, `GET /questions`, `GET /apports`, `GET /profil`) sont identiques ;
    toutes les dates rendues sont `AAAA-MM` ; `recents` est rangé au mois puis par identifiant ; le retour signé
    n'entre ni dans `recents24h` ni dans `synthese.jour`.

### Lot (b) : profil public enrichi — `tests/ob-api-profil-enrichi.test.mjs`

Code : `src/retours.js` (`profilEcrire`, `profilPublic`, `profilMoi`), migration 0010.
Tests :
1. Matrice de visibilité : chaque champ × chaque niveau × lecteur (sans compte, membre majeur, membre mineur, membre
   suspendu, restreint ou banni, personne bloquée, soi-même) → champ présent ou absent. Le niveau `contacts` vaut `personne` à ce lot.
2. Valeurs par défaut : nouveau profil = tout à `personne` ; profil existant = `activites`, `niveau`, passeport à `tous`.
3. Consentement : `visibilite` sans nommer le champ, ou `"*"` → `400` ; la date de chaque consentement est exportée.
4. Mineur ou sans réponse d'âge : `GET /profil` → `404` pour tous ; `paysFaits` ou `membres` demandé →
   `403 age_18_requis`.
5. Listes fermées (`paysFaits`, `interets`, `langues`) : hors liste ou trop longues → `400` ; la date d'ajout de chaque
   pays est gardée et jamais rendue aux autres.
6. Limites : 200 lectures `membres` par jour ; le même compte, lu au niveau `tous`, n'est pas compté ; `cache-control`
   public seulement au niveau `tous`.
7. Fermé : `PROFIL_ENRICHI_OUVERT = "0"` → les champs nouveaux sont refusés en écriture et absents en lecture.
8. **G9** : la liste de clés interdites (`genre`, `sexe`, `age`, `photo`, `avatar`, `distance`, `disponible`, `dispo`,
   `maintenant`, `enLigne`) est cherchée, à toute profondeur, dans toutes les réponses des routes du lot (`PUT` et
   `GET /profil/moi`, `GET /profil`) et dans les clés `reponseAge` et `profilEnrichi` de l'export ; aucune trouvée.
   `GET /profils` → `404`. G4 : chez les autres, `gardien` est un booléen, jamais une liste de spots.
9. **Passeport sans chiffre** : 5 « Merci » reçus → `GET /profil?pseudo=` rend `aide:true`, `gardien:true` et aucune clé
   `mercis` ; aucun « Merci » → `aide:false`, `gardien:false`.

### Lot (c) : « Qui y va ? » et demandes à double accord — `tests/ob-api-qui-y-va.test.mjs`

Code : `src/qui-y-va.js` (départs, cartes chiffrées, demandes, scellé), branché dans `src/communaute-moderation.js`,
`src/communaute-compte.js`, `src/motifs.js`, `src/index.js` ; `POST /personnes/signaler` et `POST /blocages` élargis aux
cibles `carte` et `demande` ; migration 0011 ; tâche de nuit (expirations, effacements, fin des scellés).
Tests (horloge simulée) :
1. Départ : spot, établissement ou position → `400` ; mois passé ou à plus de 18 mois → `400` ; 6ᵉ départ actif →
   `409` ; sans activité, sans envie, 4 envies ou une envie hors liste → `400 champ_invalide` (G9).
2. Réciprocité : sans départ visible dans le même pays à un mois près → `403 depart_requis` ; avec un départ visible
   mais hors de sa fenêtre → `403 hors_fenetre` ; avec un départ dans sa fenêtre et au moins 3 cartes éligibles → cartes.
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
10. Expiration à 14 jours ; moyens effacés à `effaceLe` : départ visé en mars et ouverture le 10 février → 30 avril ;
    départ du demandeur en avril → 30 mai ; ouverture après la fin des deux mois → ouverture + 30 jours ; quinzaine 1
    → toujours depuis la fin du mois ; `fermer` et le blocage effacent les deux moyens ; demande close effacée à
    180 jours.
11. Limites : 4ᵉ demande du jour → `429 limite_demandes`, `limite:"jour"`, `possibleLe` = le lendemain ; 11ᵉ de la
    semaine → `limite:"semaine"`, `possibleLe` = le jour où la plus ancienne sort des 7 jours ; même paire dans les
    180 jours → `409 deja_demande` ; 4ᵉ premier départ visible depuis la même IP en 30 jours → `429`.
    **Dates du demandeur** : compte de 5 jours → `403 compte_trop_recent` avec `possibleLe` à 7 jours ; une demande
    refusée le 2ᵉ jour et une demande ignorée, envoyées le même jour, donnent le **même** `redemandeLe` (expiration +
    180 jours) sur la carte et dans `409 deja_demande` ; celui qui a reçu la demande lit `redemandeLe: null` ; un
    contact ouvert puis fermé → `null` ; jour et semaine atteints ensemble → la plus tardive ; une demande close depuis
    plus de 180 jours ne compte plus, ni sur la carte, ni à l'envoi. (Tests 7, 11 et « § 6.2 : redemandeLe » de
    `tests/ob-api-qui-y-va.test.mjs`.)
12. **Scellé** : blocage pendant un contact ouvert → tout disparaît des deux vues et des exports, la personne bloquée lit
    `404`, le fondateur voit la demande et les deux moyens ; la demande reste signalable par les deux ; la tâche de nuit
    ne l'efface pas avant 12 mois, l'efface après ; `signalement_autorites` prolonge le scellé ; sur un dossier `u_`, il
    ne scelle pas la demande d'un tiers sans rapport (dont la suppression de compte n'est pas différée par lui) ;
    `lever_scelle` ramène à 12 mois, puis la nuit efface ; un dossier `v_` (carte) se lit dans la file (départ, pseudo
    actuel) et vaut pour les deux actions.
13. Suspension `mineur` : contacts ouverts fermés et moyens retirés tout de suite des vues ; demandes des adultes en tête
    de file.
14. Suppression d'un compte : l'autre voit le contact « fermé », sans le moyen ; avec un scellé en cours, suppression
    différée.
15. Export : `departs`, `contacts` présents, jamais `refusee` côté demandeur, jamais le moyen de l'autre.
16. `src/mcp.js` ne nomme ni `departs`, ni `demandes_contact`, ni `contact_moyens`.
17. **Seuil** : 2 cartes éligibles → `cartes:[]`, `assez:false`, `plus:false`, et aucun nombre dans la réponse ; 3 →
    3 cartes et `assez:true` ; une personne bloquée ne compte pas dans le seuil ; 2 cartes au mois du lecteur et une
    à deux mois d'écart → `assez:false` (le seuil compte exactement l'ensemble rendu) ; 2 au mois du lecteur et une au
    mois suivant → 3 cartes ; `QUI_Y_VA_SEUIL = "1"` dans le banc → traité comme 3.
18. **Fenêtre** (horloge simulée) : un départ dont le mois commence dans 60 jours est absent des cartes des autres et
    ne permet pas de voir (`403 hors_fenetre`) ; à 25 jours, présent ; un départ en 2ᵉ quinzaine dont le mois commence
    dans 25 jours (quinzaine dans 40 jours) est présent : la fenêtre part du 1er du mois ; un départ en 1ʳᵉ quinzaine est
    encore présent le 16 et jusqu'au dernier jour du mois, absent le lendemain ; une demande vers un départ en
    1ʳᵉ quinzaine envoyée le 5 de ce mois a `expireLe` le 19 (14 jours), pas le 15 ; envoyée le 25, `expireLe` est le
    dernier jour du mois ; `QUI_Y_VA_FENETRE_JOURS = "90"`
    dans le banc → traité comme 30 ; `GET /departs/miens` rend `visibleDes`.
19. **G9** : la liste de clés interdites du lot (b) est cherchée, à toute profondeur, dans toutes les réponses des
    routes du lot (`/departs*`, `GET /qui-y-va`, `/contacts*`) et dans les clés `departs` et `contacts` de l'export ;
    aucune trouvée.
20. **Zone d'un contact** : après l'accord, `ouverts[].lieu` d'une zone qui a un libellé large porte ce `nom` ; une
    zone sans libellé large est rendue comme son pays seul ; aucun nom de spot dans `lieu`.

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
7. Ordre : trois réponses publiées à des jours différents, 5 « Merci » sur la plus ancienne → `GET /apports/question`
   les rend la plus récemment publiée d'abord.
8. Établissement (interrupteur ouvert dans le banc) : question sur un `l_…` sans `lien` → `400 lien_requis` ; la preuve
   par récit se lit sur le spot de l'établissement.

Écart : `src/questions.js` n'est **pas** retiré (aucune suppression de fichier sans l'accord de Thomas) ; il reste, non
branché, et `tests/ob-api-questions.test.mjs` prouve désormais le test 6 (anciennes routes `404`, tables gelées encore
couvertes par la modération, la nuit, l'export et la suppression). Détail des écarts au § 7.

---

## 10. Questions à Thomas

Une seule liste : les questions de la révision 1, les dix décisions de l'étude du 15 décembre (`SYNTHESE.md` § 4) et les
points nouveaux, sans doublon. Pour chacune, ma recommandation en une phrase.

### Ce qui ne peut venir que de toi

1. **Questionnaire d'âge d'Apple** : avant le 12 janvier 2027, il faut remplir dans App Store Connect le nouveau
   questionnaire d'âge, même pour la prochaine version sans communauté. Tu t'en occupes ?
   Recommandation : ne pas cocher « Dating and Relationships » (rencontres amoureuses : toute l'app passerait en 18 ans
   et plus), répondre à « Shared Location » (position partagée) selon ce que fait vraiment l'app (ta position reste sur
   ton téléphone), après avoir relu le texte exact d'Apple, en anglais dans App Store Connect, et leur écrire avant
   d'envoyer en cas de doute.
2. **Police et PHAROS** : si un signalement laisse craindre un danger pour quelqu'un, tu acceptes de prévenir toi-même
   la police, la gendarmerie ou PHAROS, et de leur remettre les preuves gardées si elles les demandent ?
   Recommandation : oui, c'est la loi et la procédure est écrite d'avance dans les règles.
3. **Ton temps** : tu reçois un e-mail pour chaque signalement urgent (personne qui semble mineure, rencontre qui a mal
   tourné), tu vises une décision en 24 heures, et tu relis la file d'attente chaque jour. Tenable ?
   Recommandation : oui, sinon on n'ouvre pas les rencontres ; si le volume monte, filtre automatique puis aide payée.
4. **Juriste (dépense)** : tu acceptes de payer un juriste avant d'ouvrir les pièges, l'option pour les femmes et la
   vérification par selfie ?
   Recommandation : oui, une seule consultation qui couvre les pièges et le droit de réponse (délais de 3 mois et
   3 jours), les dates au mois pour les avis sur les commerces, l'option pour les femmes et le selfie.
5. **Prestataire de selfie (dépense, plus tard)** : pour la recherche d'un binôme, on paiera un service qui vérifie un
   selfie. D'accord sur le principe ?
   Recommandation : oui, seulement pour débloquer la rencontre, avec un prestataire qui ne nous laisse ni pièce d'identité
   ni empreinte du visage.
6. **OpenStreetMap** : plus tard, on veut tirer les écoles, loueurs, cafés, hébergements, points d'eau et douches de
   cette carte libre. Tu décides si on le fait ?
   Recommandation : oui, plus tard, en affichant « © les contributeurs d'OpenStreetMap », en sachant que toute base
   tirée d'elle et publiée devra être partagée sous la même licence.
7. **Ménage** : on supprime le vieux code de l'ancienne communauté (l'ancien schéma Supabase et deux fichiers jamais
   chargés), puis plus tard les tables vides des anciennes questions et des pépites ?
   Recommandation : oui, après ton accord écrit pour chaque suppression.
8. **Les avis** : leur réglage est sur « ouvert » dans le serveur alors que rien n'est en ligne. On le remet sur
   « fermé » jusqu'à la mise en ligne ?
   Recommandation : oui.
9. **Spots pilotes** : quels 2 ou 3 spots pour ouvrir « Qui y va ? » en premier ?
   Recommandation : ceux où viennent le plus de voyageurs seuls et où on a des écoles partenaires ; toi seul connais
   l'usage de l'app pour choisir.
10. **Ton accord, geste par geste** : chaque changement de la base, chaque ouverture d'un service et chaque mise en ligne
    attend ton accord écrit, un par un (liste au § 8.3). D'accord sur ce rythme ?
    Recommandation : oui.

### Choix produit : j'applique ma recommandation sauf si tu dis non

11. **Âge** : 15 ans pour publier sans son pseudo, 18 ans pour tout ce qui est signé ou met en relation (profil visible,
    « Qui y va ? », demandes, tribus) ?
    Recommandation : oui ; lire reste libre pour tous.
12. **Question d'âge reposée à tous** : chaque membre répond une fois « As-tu 18 ans ou plus ? » avec les nouvelles
    règles de janvier 2027 ?
    Recommandation : oui.
13. **Profil** : privé par défaut, visible seulement à 18 ans et plus, et sans la liste des spots fréquentés ?
    Recommandation : oui, chacun choisit ce qu'il montre.
14. **Dates** : tout ce que lit le public (récits, contenus, questions) est daté au mois, pas au jour, et rangé sans
    tenir compte du jour ?
    Recommandation : oui, pour qu'on ne puisse pas suivre quelqu'un.
15. **Après le double accord** : chacun montre seulement son Instagram ou son Telegram, pas de messagerie dans l'app ?
    Recommandation : oui ; pas de téléphone ni d'e-mail, pas de groupes en dehors des tribus.
16. **Cartes anonymes** : « Qui y va ? » ne montre ni le pseudo, ni l'endroit précis, ni la quinzaine avant le double
    accord ?
    Recommandation : oui, c'est la seule façon d'empêcher qu'on suive quelqu'un.
17. **Réciprocité** : il faut se montrer soi-même pour voir qui part au même endroit ?
    Recommandation : oui.
18. **Seuil et délai** : « Qui y va ? » reste caché tant que moins de 3 personnes partent dans le même pays à un mois
    près, et chacun n'y apparaît que 30 jours avant le début de son mois, jusqu'à la fin de ce mois ?
    Recommandation : 3 personnes et 30 jours (l'étude proposait 14 jours ; 30 laisse le temps de s'organiser pour
    voyager ensemble, et la carte reste anonyme et au mois).
19. **Motif d'activité** : on ne se rencontre que pour une activité (session, découverte, conseils), sans profils à
    faire défiler, sans salon par ville, sans « disponible maintenant » ?
    Recommandation : oui, c'est aussi la preuve pour Apple qu'Ocean Buddy n'est pas une app de rencontre.
20. **Messages libres** : les demandes de contact n'ont que trois phrases toutes faites au début ?
    Recommandation : oui ; tu pourras ouvrir un message libre plus tard, en relisant chacun.
21. **Preuves gardées** : après un signalement ou un blocage, les échanges entre les deux personnes sont gardés 12 mois,
    lisibles par toi seul, et la suppression d'un compte signalé attend la fin de ce délai ?
    Recommandation : oui.
22. **Où demander un contact** : seulement depuis « Qui y va ? » au début, pas depuis un profil ni une réponse ?
    Recommandation : oui.
23. **Qui répond aux questions** : seulement ceux qui ont publié un récit du lieu, ou qui ont dit y être allés avant que
    la question soit posée ?
    Recommandation : oui.
24. **Pas de présentation libre** dans le profil, seulement une liste de centres d'intérêt ?
    Recommandation : oui, tout texte libre doit être relu et tu es seul à relire.
25. **Zones** : on garde les 78 zones de la page culture, ou on ajoute des régions plus larges (Algarve, Bali) ?
    Recommandation : garder les 78 zones et ajouter une région large seulement quand des membres la demandent.
26. **Pépites** : on les met de côté et le « bon plan » les remplace, sans photo pour l'instant ?
    Recommandation : oui.
27. **Pièges** : un piège qui vise un commerce ou une personne est relu de plus près, signé et décrit par des faits, et
    toute personne visée peut répondre ?
    Recommandation : oui, une fois les délais relus par le juriste (question 4).
28. **Lieux fragiles** : un bouton « Ce coin devrait rester discret » ; à 2 membres de confiance (comptes d'au moins
    7 jours, sans abus), le contenu revient en relecture, sans que ce soit une faute pour l'auteur ?
    Recommandation : oui.
29. **Pas d'auto-avis** : avant de parler d'un commerce, on coche « Je n'ai aucun lien avec cet établissement », et une
    fausse déclaration fait retirer le contenu ?
    Recommandation : oui.
30. **Aucune note** : pas d'étoiles ni de moyenne pour les lieux et les commerces, et les contenus s'affichent du plus
    récent au plus ancien, jamais par nombre de « Merci » ?
    Recommandation : oui ; une note demanderait son propre contrat.
31. **Bannir** : pour une personne dangereuse, on garde 3 ans une trace chiffrée de son e-mail pour l'empêcher de revenir
    avec la même adresse ?
    Recommandation : oui, en sachant qu'une autre adresse permet de revenir (c'est la limite habituelle sans pièce
    d'identité).
32. **Délai affiché** : l'app annonce « traité sous 48 heures » et rappelle d'appeler les secours du pays (bouton Urgence) en cas de danger ?
    Recommandation : oui.
33. **Option pour les femmes (plus tard)** : un réglage personnel « visible seulement des femmes », plutôt qu'un espace
    réservé où il faudrait contrôler le genre ?
    Recommandation : réglage personnel, après avis du juriste (question 4).
34. **Commerces (plus tard)** : une fiche enrichie payante toujours marquée « payant » et un label à critères, mais jamais
    une meilleure place contre de l'argent ?
    Recommandation : oui, avec son propre contrat.
35. **Bloquer depuis une carte** (§ 3.2, « La limite, honnêtement ») : bloquer un pseudo retire sa carte de « Qui y va ? »,
    et bloquer une carte donne la même clé que bloquer le pseudo ; un curieux peut donc vérifier qu'une carte est une
    personne qu'il connaît. On garde ce comportement ?
    Recommandation : oui pour l'instant (se protéger passe avant, la carte ne dit que le pays et le mois), en le disant dans
    les règles ; si tu veux fermer cette porte, il faut une poignée à part par geste de blocage et une autre règle pour les
    cartes, avec un nouveau contrat.
36. **Réponse signée dont la seule preuve est un retour publié sans pseudo** (§ 7) : le serveur refuse
    (`409 signer_impossible`) plutôt que de rattacher ce retour anonyme au pseudo, ou d'enregistrer sans prévenir la réponse
    non signée ?
    Recommandation : oui (codé ainsi) ; l'app propose alors « Répondre sans signer ».

---

## 11. Remarques écartées ou reprises en partie

Toutes les autres remarques des deux critiques, de l'étude du 15 décembre et de la session données sont reprises dans le
texte ci-dessus. Celles-ci ne le sont pas, ou seulement en partie.

**Critiques de la révision 1 :**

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

**Étude du 15 décembre et session données (révision 2) :**

- **Fenêtre de 14 jours** (étude, lot 2, sur le modèle de Hostelworld, qui montre les autres 7 jours avant) : reprise
  avec **30 jours** (`QUI_Y_VA_FENETRE_JOURS`). « Voyager ensemble » demande du temps pour s'organiser (billets, logement,
  école), et la carte est anonyme et au mois : 30 jours d'avance n'apprennent ni qui, ni où précisément, ni quand au
  jour. Question 18 du § 10.
- **Retrait de l'EXIF et flou côté serveur** (étude, lot 0) : repris comme règle (G4) ; aucune nouvelle route de photo
  n'entre dans ce contrat (le bon plan reste sans photo, § 2.1), donc rien de neuf à flouter aujourd'hui.
- **Carnet du spot comme preuve de passage** (étude, lot 1) : repris en partie ; la preuve reste un récit publié ou une
  déclaration faite avant la question (§ 7). Un carnet privé n'est pas une preuve qu'un autre peut vérifier.
- **« Demander à l'auteur » d'une pépite, avec double accord** (étude, lot 2) : écarté pour l'instant ; les pépites sont
  gelées et une demande de contact ne part que de « Qui y va ? » (question 22 du § 10).
- **Messages fermés automatiquement après la session** (étude, décision 10) : repris par l'effacement des moyens de
  contact 30 jours après la fin du voyage (§ 6.4) ; il n'y a pas de messagerie à fermer.
- **Binôme, selfie vérifié, option pour les femmes, plan de sortie, commerces** (étude, lots 3 et 4) : renvoyés au § 12,
  chacun avec son propre contrat ; seules leurs bases sont posées ici (âge, motif d'activité, case « aucun lien »,
  établissements fermés).
- **« Discret » à 2 comptes différents** (décision A5) : repris avec **2 signaleurs fiables** (§ 3.3), 3 par jour et par
  compte, et la republication qui clôt les signalements ouverts. Sans cela, deux comptes neufs retireraient n'importe
  quel bon plan, autant de fois qu'ils le voudraient (critique de la révision 2).
- **Fin de la fenêtre à la fin de la quinzaine** (décision A3, « jusqu'à la fin de sa période ») : reprise avec la fin
  du **mois**, pour les cartes comme pour `expireLe` ; une carte qui disparaît le 16 trahirait la quinzaine.
- **Signaler un établissement « fermé ou n'existe pas »** (session données) : repris en partie ; la cible et le motif
  entrent dès 0009 dans les listes fermées, mais la route et le passage « à vérifier » viendront avec le contrat des
  établissements.

---

## 12. Plus tard (hors de ce contrat)

Chacun de ces sujets demandera son propre contrat, ses tests et l'accord écrit de Thomas. Rien n'est préparé ici
au-delà de ce que disent les sections précédentes.

- **« Cherche un binôme »** (18 ans et plus) : une sortie à deux autour d'une activité, avec double accord.
- **Selfie vérifié par un prestataire**, seulement pour débloquer la rencontre ; aucune pièce d'identité ni empreinte
  du visage stockée chez Ocean Buddy (question 5 du § 10).
- **Option « visible seulement des femmes »**, en réglage personnel plutôt qu'un espace fermé avec contrôle du genre
  (précédent australien Tickle c. Giggle, 2024) ; à faire valider par un juriste (question 33 du § 10).
- **Plan de sortie partagé** avec un proche, **session confirmée à deux**, et une question privée « Tout s'est bien
  passé ? » après la rencontre.
- **Commerces** (lot 4 de l'étude) : fiches recommandées par ceux qui y sont allés, conformes à l'article D111-17,
  label à critères, puis fiche enrichie payante étiquetée, jamais de classement payant (G7, question 34 du § 10).
- **Établissements** : la table, l'import d'OpenStreetMap, la route des faits avec l'attribution, le passage « à
  vérifier » (§ 2.8).
