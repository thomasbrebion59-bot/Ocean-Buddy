# Étape 2 de la communauté : contrat du serveur (ob-api)

Trois services, tous **FERMÉS par défaut** :

- **A. Questions à ceux qui y étaient** (`QUESTIONS_OUVERTES`) ;
- **B. Pépites et spots secrets** (`PEPITES_OUVERTES`) ;
- **C. Tribu de voyage partagée** (`TRIBUS_OUVERTES`).

Ce contrat prolonge `RETOURS-CONTRAT.md`. Tout ce qui n'est pas redit ici fonctionne comme pour les retours : origine et CSRF, forme des erreurs `{"error":"code"}`, limites par IP, journaux sans texte ni identifiant, Guard, empreintes HMAC, filtre des textes (`src/retours-filtre.js`), nettoyage des photos (`src/retours-images.js`), file et page de modération du fondateur.

Conception : `Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md`, sections 5, 6, 7 et 13. Code prévu : `src/questions.js`, `src/pepites.js` (et `src/pepites-zone.js`, fonctions pures), `src/tribus.js` (et `src/tribus-lien.js`, fonctions pures), `migrations/0004_tribu.sql` et `migrations/0005_tribu_correctifs.sql`. Tests : `tests/ob-api-questions.test.mjs`, `tests/ob-api-pepites.test.mjs`, `tests/ob-api-tribus.test.mjs`, `tests/pepites-zone.test.mjs`, `tests/tribus-lien.test.mjs`. Toutes les routes sont sous `https://oceanbuddy.app/api/v1`.

**État (8 déc. 2026) : écrit et testé, FERMÉ, rien n'est déployé.** Les routes existent dans le Worker, derrière leurs interrupteurs à `"0"`. Les migrations 0004 et 0005 sont écrites mais pas appliquées en production. Les relectures adverses du 8 déc. ont été corrigées (partie F, `tests/ob-api-tribu-correctifs.test.mjs`).

---

## 0. Les règles communes aux trois services

1. **Fermé par défaut.** Chaque service a son interrupteur dans `wrangler.toml`, livré à `"0"`. Seul `"1"` exactement ouvre le service. Fermé : écritures `503 <service>_fermes`, lectures `200` vides avec `ouvert:false`, l'app n'affiche **aucune** partie du service. Si la migration 0004 ou la migration 0005 n'est pas appliquée, tout se comporte comme fermé, et la suppression du compte marche toujours.
2. **Dépendances.** A et B ne s'ouvrent que si `RETOURS_OUVERTS = "1"` (ils s'appuient sur les profils, les retours et la file de modération). C peut s'ouvrir seul. Pour B, la liaison R2 `RETOURS_PHOTOS` doit exister ; sinon les pépites restent fermées, car une pépite a toujours sa photo. Pour C, le secret `TRIBUS_LIEN_CLE` doit exister ; sinon les tribus restent fermées.
3. **Qui peut écrire.** Il faut un **compte** (Se connecter avec Apple dans l'app iPhone, ou le lien magique sur le site : le même compte que pour les retours) **et un profil** (`PUT /profil/moi` : règles de la communauté acceptées, case « J'ai 15 ans ou plus » cochée). Sans profil : `403 profil_requis`. Règles périmées : `403 regles_requises`. Compte restreint par le fondateur : `403 compte_restreint`. Les tribus demandent aussi le profil, car rejoindre un groupe d'inconnus par un lien suppose d'avoir 15 ans ou plus. **Depuis le lot (a) de `GENS-CONTRAT.md` (§ 3.1)** : créer ou rejoindre une tribu demande **18 ans et plus** (réponse « Oui » à « As-tu 18 ans ou plus ? », mise en relation non suspendue), sinon `403 age_18_requis`. **Lire** les questions et les pépites publiques ne demande pas de compte.
4. **Aucun faux contenu.** Le serveur ne crée jamais de membre, de question, de réponse, de pépite ni de tribu. Les exemples n'existent que dans `tests/`. Un service ouvert sans contenu renvoie des listes vides. L'app montre alors l'invitation à contribuer, jamais « 0 ».
5. **Données en UE.** Tout est dans D1 `ob-comptes` (juridiction UE), avec les photos dans le même R2 que les retours. Aucun service tiers.
6. **Aucun secret dans le code.** Clé des empreintes : `HASH_KEY` (déjà en place). Clé des liens de tribu : `TRIBUS_LIEN_CLE` (nouveau secret, voir § C.3). Le modérateur : `OWNER_SUB` (déjà en place).
7. **Les textes des membres** s'affichent toujours comme du texte, jamais comme du HTML. Ils passent par le filtre des conseils (`filtrerConseil`, réglé à la longueur du champ) : pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé. Refus : `422 texte_refuse` avec `raison` (`lien`, `email`, `telephone`, `pseudo`, `coordonnees`, `mot`, `longueur`, `format`, `doublon`).
8. **Jamais de `user_id`, d'e-mail ni d'IP dans une réponse.** L'auteur est une empreinte HMAC de 20 caractères (§ 0.9). Les journaux ne contiennent que `{evt, route, status, reason}`.
9. **Empreintes.**
   - Contenu **signé** (pseudo affiché) : `auteur|<sub>`, la même que sur les retours signés.
   - Contenu **non signé** : `auteur|<sub>|<id du contenu>`. Elle est propre à ce contenu : rien ne le relie au pseudo ni aux autres contenus de la personne.
   - Membre d'une tribu : `tribu|<id de la tribu>|<sub>`. Elle n'a de sens que dans cette tribu et ne recoupe aucune empreinte publique.
   - « Masquer cet auteur » (`POST /blocages`) accepte aussi `{"question":"q_…"}`, `{"reponse":"a_…"}` et `{"pepite":"g_…"}`, seulement pour un contenu que la personne **voit** (sinon `404`, comme s'il n'existait pas). Les clés de masque sont celles des retours : `bloc|sub` pour un contenu **signé** (cache tous ses contenus signés : retours, questions, réponses, pépites) ; `bloc-anon|sub|<id>` pour un contenu **non signé** (cache **ce contenu seulement**). Une clé commune à tous les contenus anonymes d'une personne dirait, en masquant deux contenus, s'ils sont du même auteur (relecture du 8 déc.). Jamais le visage signé et le visage anonyme ensemble.
10. **Pas de messagerie privée.** Aucune route n'envoie un message d'un membre à un autre. La « demande à l'auteur » (B) n'a **aucun texte libre**. La tribu (C) n'a pas de fil de discussion. Ses seuls textes sont le nom de la tribu, les surnoms et les objets du sac.
11. **Pas de notification poussée** pour ces services à cette étape. L'app découvre les nouveautés en lisant (`GET /questions/miennes`, `GET /pepites/demandes`, `GET /tribus`). Un spot secret n'apparaît **jamais** dans une notification, même plus tard.
12. **Hors du connecteur MCP, pour toujours** : pépites, spots secrets, demandes et tribus. `src/mcp.js` ne lit aucune de ces tables, et un test le vérifie en cherchant leurs noms dans le fichier. Les questions et les réponses restent aussi hors du MCP à cette étape.
13. **Aucune recherche publique.** Les pépites et les questions ne se lisent que **spot par spot** (`?spot=`). Il n'existe ni liste globale, ni recherche par texte ou par pseudo, ni route par carte ou par rectangle, ni plan du site, ni export public. Les tribus n'ont aucun annuaire.

---

## 1. Interrupteurs et réglages (wrangler.toml)

| Nom | Valeur livrée | Effet |
|---|---|---|
| `QUESTIONS_OUVERTES` | `"0"` | `"1"` = A ouvert (et `RETOURS_OUVERTS = "1"`). Sinon `503 questions_fermees`, lecture vide. |
| `QUESTIONS_RELECTURE` | `"1"` | `"1"` : chaque question et chaque réponse attend le fondateur avant d'être visible. `"0"` : visibles après le filtre, sauf les 3 premiers textes de chaque compte, qui sont toujours relus. Toute autre valeur vaut `"1"`. |
| `QUESTIONS_BUDGET_JOUR` | `"100"` | Questions créées par jour pour tout le service, puis `503 questions_pleines`. |
| `REPONSES_BUDGET_JOUR` | `"300"` | Réponses par jour pour tout le service, puis `503 reponses_pleines`. |
| `PEPITES_OUVERTES` | `"0"` | `"1"` = B ouvert (et `RETOURS_OUVERTS = "1"`, R2 présent). Sinon `503 pepites_fermees`, lecture vide. |
| `PEPITES_BUDGET_JOUR` | `"50"` | Pépites et secrets déposés par jour pour tout le service (chacun est relu à la main), puis `503 pepites_pleines`. |
| `PEPITES_FILE_MAX` | `"200"` | Nombre maximal de pépites en attente de relecture. Au-delà : `503 file_pleine` (la file ne déborde jamais du temps de relecture). |
| `PEPITES_PHOTOS_BUDGET_JOUR` | `"50"` | Photos de pépites par jour, puis `503 photos_pleines`. |
| `DEMANDES_BUDGET_JOUR` | `"100"` | Demandes à l'auteur par jour pour tout le service, puis `503 demandes_pleines`. |
| `TRIBUS_OUVERTES` | `"0"` | `"1"` = C ouvert (et secret `TRIBUS_LIEN_CLE` présent). Sinon `503 tribus_fermees`, lecture vide. |
| `TRIBUS_BUDGET_JOUR` | `"100"` | Tribus créées par jour pour tout le service, puis `503 tribus_pleines`. |
| `TRIBUS_ECRITURES_BUDGET_JOUR` | `"5000"` | Écritures dans les tribus par jour pour tout le service (votes, sac, dates…), puis `503 tribus_pleines`. |
| `TRIBUS_LIEN_CLE` (secret) | absent | Clé HMAC des liens d'invitation (32 octets aléatoires ou plus, `openssl rand -hex 32`). La changer invalide tous les liens en cours. Absente : tribus fermées. |

À ajouter dans `wrangler.toml` (et `wrangler.essai.toml`), avec un commentaire comme pour `RETOURS_OUVERTS` : « Fermé tant que Thomas n'a pas donné son accord écrit. » Les lots 4 et 6 du concept ne s'ouvrent pas sans personne pour la relecture quotidienne (risque 4).

---

## 2. Migration `0004_tribu.sql`

La migration est **additive** pour les comptes, les avis et les retours. Elle fait trois choses.

1. Elle **recrée** `questions_spots` et `reponses_questions` (créées vides par 0003, jamais exposées) aux nouvelles longueurs : 140 caractères pour une question, 280 pour une réponse, identifiants `q_` et `a_`. **Avant d'appliquer** : `SELECT COUNT(*) FROM questions_spots` et `SELECT COUNT(*) FROM reponses_questions` doivent valoir 0. C'est le cas, puisqu'aucune route ne les remplit.
2. Elle **reconstruit** `journal_moderation` (copie, puis renommage) pour que son `CHECK` accepte les nouvelles actions.
3. Elle **ajoute** les tables de A, B et C, ainsi que la colonne `verifie` de `profils_publics`.

```sql
-- Étape 2 : questions, pépites et spots secrets, tribus de voyage. Contrat : server/ob-api/TRIBU-CONTRAT.md.
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte
-- (src/questions.js, src/pepites.js, src/tribus.js : instructionsSuppression).

-- ---------- 0. Profil : badge « vérifié » (école, club, shaper), posé à la main par le fondateur ----------
ALTER TABLE profils_publics ADD COLUMN verifie INTEGER NOT NULL DEFAULT 0 CHECK (verifie IN (0, 1));

-- ---------- A. Questions à ceux qui y étaient ----------
DROP TABLE IF EXISTS reponses_questions;
DROP TABLE IF EXISTS questions_spots;

CREATE TABLE questions_spots (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'q_*'),   -- donné par l'app : un renvoi ne double pas
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 140),
  texte_norme TEXT NOT NULL CHECK (length(texte_norme) <= 200),                 -- même texte sur plusieurs spots = refus (doublon)
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  close INTEGER NOT NULL DEFAULT 0 CHECK (close IN (0, 1)),                    -- close par l'auteur, ou après 30 jours
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL
);
CREATE INDEX questions_spots_spot ON questions_spots (spot_id, etat, cree_le DESC);
CREATE INDEX questions_spots_auteur ON questions_spots (user_id, cree_le DESC);
CREATE INDEX questions_spots_file ON questions_spots (etat, cree_le);

CREATE TABLE reponses_questions (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'a_*'),
  question_id TEXT NOT NULL REFERENCES questions_spots(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 280),
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  UNIQUE (question_id, user_id)                                                 -- une réponse par membre et par question
);
CREATE INDEX reponses_questions_question ON reponses_questions (question_id, etat, cree_le);
CREATE INDEX reponses_questions_auteur ON reponses_questions (user_id, cree_le DESC);
CREATE INDEX reponses_questions_file ON reponses_questions (etat, cree_le);

CREATE TABLE reponse_mercis (
  reponse_id TEXT NOT NULL REFERENCES reponses_questions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (reponse_id, user_id)
) WITHOUT ROWID;
CREATE INDEX reponse_mercis_auteur ON reponse_mercis (user_id);

-- ---------- B. Pépites et spots secrets ----------
CREATE TABLE pepites (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'g_*'),
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('pepite','secret')),
  categorie TEXT CHECK (categorie IS NULL OR categorie IN ('manger','se_changer','coucher_soleil','avec_enfants','abri_vent','reparer')),
  ambiance TEXT CHECK (ambiance IS NULL OR ambiance IN ('sauvage','calme','vagues','fonds','famille')),
  activite TEXT CHECK (activite IS NULL OR activite IN ('surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle')),
  niveau_min TEXT CHECK (niveau_min IS NULL OR niveau_min IN ('debutant','intermediaire','expert')),
  danger TEXT CHECK (danger IS NULL OR danger IN ('courant_fort','baine','rochers','oursins','meduses','bateaux','vent_rafaleux','acces_difficile','maree')),
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 90),
  texte_norme TEXT NOT NULL CHECK (length(texte_norme) <= 130),
  -- Position EXACTE : jamais renvoyée sauf à l'auteur, aux membres acceptés et aux tribus choisies (secret), et au fondateur.
  lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon REAL NOT NULL CHECK (lon BETWEEN -180 AND 180),
  distance_km INTEGER NOT NULL CHECK (distance_km BETWEEN 1 AND 30),   -- distance au spot, arrondie (seule donnée de lieu d'une pépite)
  -- Zone floue d'un secret : calculée UNE fois par le serveur à la création (src/pepites-zone.js), jamais recalculée.
  zone_lat REAL, zone_lon REAL,
  zone_rayon INTEGER CHECK (zone_rayon IS NULL OR zone_rayon BETWEEN 3000 AND 5000),
  visibilite TEXT NOT NULL CHECK (visibilite IN ('public','tribu','moi')),
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','publiee','discrete','refusee','masquee')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  CHECK ((type = 'pepite' AND categorie IS NOT NULL AND zone_lat IS NULL)
      OR (type = 'secret' AND ambiance IS NOT NULL AND activite IS NOT NULL AND niveau_min IS NOT NULL
          AND zone_lat IS NOT NULL AND zone_lon IS NOT NULL AND zone_rayon IS NOT NULL))
);
CREATE INDEX pepites_spot ON pepites (spot_id, statut, visibilite, cree_le DESC);
CREATE INDEX pepites_auteur ON pepites (user_id, cree_le DESC);
CREATE INDEX pepites_file ON pepites (statut, cree_le);

-- 1 photo par pépite (rang gardé pour 1 à 3 photos d'un secret plus tard). Même cycle que les photos de retours.
CREATE TABLE pepite_photos (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'p_*'),
  pepite_id TEXT NOT NULL REFERENCES pepites(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  rang INTEGER NOT NULL CHECK (rang BETWEEN 1 AND 3),
  type TEXT NOT NULL CHECK (type IN ('image/jpeg','image/png','image/webp')),
  octets INTEGER CHECK (octets IS NULL OR octets BETWEEN 1 AND 3145728),
  cle_r2 TEXT NOT NULL UNIQUE,                                         -- préfixe « pepites/ » dans le R2 des retours
  etat TEXT NOT NULL DEFAULT 'envoi' CHECK (etat IN ('envoi','attente','validee','refusee')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  UNIQUE (pepite_id, rang)
);
CREATE INDEX pepite_photos_auteur ON pepite_photos (user_id);

-- Tribus avec lesquelles l'auteur partage une pépite ou un secret (seulement des tribus dont il est membre).
CREATE TABLE pepite_tribus (
  pepite_id TEXT NOT NULL REFERENCES pepites(id) ON DELETE CASCADE,
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (pepite_id, tribu_id)
) WITHOUT ROWID;
CREATE INDEX pepite_tribus_tribu ON pepite_tribus (tribu_id);

CREATE TABLE pepite_mercis (
  pepite_id TEXT NOT NULL REFERENCES pepites(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (pepite_id, user_id)
) WITHOUT ROWID;
CREATE INDEX pepite_mercis_auteur ON pepite_mercis (user_id);

-- « Demander à l'auteur » : AUCUN texte libre. L'auteur seul accepte ou refuse.
CREATE TABLE secret_demandes (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'd_*'),
  pepite_id TEXT NOT NULL REFERENCES pepites(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,    -- qui demande
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','acceptee','refusee','retiree','expiree')),
  cree_le INTEGER NOT NULL,
  decide_le INTEGER,
  UNIQUE (pepite_id, user_id)                                              -- une demande par secret et par membre (réutilisée)
);
CREATE INDEX secret_demandes_demandeur ON secret_demandes (user_id, etat);
CREATE INDEX secret_demandes_secret ON secret_demandes (pepite_id, etat);

-- « Je suis du coin : ce spot doit rester discret » (sur une pépite ou sur la fiche d'un spot du catalogue).
CREATE TABLE alertes_locales (
  cible_type TEXT NOT NULL CHECK (cible_type IN ('pepite','spot')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 2 AND 80),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (cible_type, cible_id, user_id)
) WITHOUT ROWID;
CREATE INDEX alertes_locales_ouvertes ON alertes_locales (ouvert, cree_le);
CREATE INDEX alertes_locales_auteur ON alertes_locales (user_id);

-- Signalements des questions, réponses, pépites et tribus (les retours gardent retour_signalements).
CREATE TABLE signalements_contenus (
  cible_type TEXT NOT NULL CHECK (cible_type IN ('question','reponse','pepite','tribu')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  auteur TEXT NOT NULL CHECK (length(auteur) BETWEEN 1 AND 80),          -- user_id, ou « ip: » + empreinte HMAC sans compte
  avec_compte INTEGER NOT NULL CHECK (avec_compte IN (0, 1)),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','autre')),
  precision TEXT CHECK (precision IS NULL OR length(precision) <= 300),
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (cible_type, cible_id, auteur)
) WITHOUT ROWID;
CREATE INDEX signalements_contenus_auteur ON signalements_contenus (auteur);
CREATE INDEX signalements_contenus_ouverts ON signalements_contenus (ouvert, cree_le);

-- Gardien du spot : cache recalculé à chaque « Merci » sur ce spot et la nuit. Contenus SIGNÉS seulement.
CREATE TABLE gardiens_spots (
  spot_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  mercis INTEGER NOT NULL CHECK (mercis >= 5),
  maj_le INTEGER NOT NULL
);
CREATE INDEX gardiens_spots_membre ON gardiens_spots (user_id);

-- ---------- C. Tribus de voyage ----------
CREATE TABLE tribus (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 't_*'),
  nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 40),
  debut TEXT CHECK (debut IS NULL OR debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),   -- dates arrêtées (J-x commun)
  fin TEXT CHECK (fin IS NULL OR fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  rev INTEGER NOT NULL DEFAULT 0,                                       -- monte à chaque écriture : l'app relit si elle change
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL
);

CREATE TABLE tribu_membres (
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('createur','membre')),
  surnom TEXT NOT NULL CHECK (length(surnom) BETWEEN 1 AND 20),        -- nom choisi pour CETTE tribu (pas le pseudo public)
  rejoint_le INTEGER NOT NULL,
  PRIMARY KEY (tribu_id, user_id)
) WITHOUT ROWID;
CREATE INDEX tribu_membres_membre ON tribu_membres (user_id);

CREATE TABLE tribu_invitations (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'i_*'),
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  cree_par TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  expire_le INTEGER NOT NULL,
  places INTEGER NOT NULL CHECK (places BETWEEN 1 AND 7),
  utilisees INTEGER NOT NULL DEFAULT 0 CHECK (utilisees >= 0),
  revoque_le INTEGER,
  cree_le INTEGER NOT NULL
);
CREATE INDEX tribu_invitations_tribu ON tribu_invitations (tribu_id);

CREATE TABLE tribu_spots (
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),       -- spot du catalogue seulement
  ajoute_par TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (tribu_id, spot_id)
) WITHOUT ROWID;

CREATE TABLE tribu_votes (
  tribu_id TEXT NOT NULL,
  spot_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  pouce INTEGER NOT NULL CHECK (pouce IN (1, -1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (tribu_id, spot_id, user_id),
  FOREIGN KEY (tribu_id, spot_id) REFERENCES tribu_spots(tribu_id, spot_id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX tribu_votes_membre ON tribu_votes (user_id);

CREATE TABLE tribu_dispos (
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  rang INTEGER NOT NULL CHECK (rang BETWEEN 1 AND 3),
  debut TEXT NOT NULL CHECK (debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  fin TEXT NOT NULL CHECK (fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND fin >= debut),
  PRIMARY KEY (tribu_id, user_id, rang)
) WITHOUT ROWID;
CREATE INDEX tribu_dispos_membre ON tribu_dispos (user_id);

CREATE TABLE tribu_sac (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'o_*'),
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  cle TEXT CHECK (cle IS NULL OR length(cle) <= 40),                    -- objet de « Dans ton sac » (field-guide), ou null
  libelle TEXT CHECK (libelle IS NULL OR length(libelle) BETWEEN 1 AND 40),   -- objet écrit à la main
  quantite INTEGER NOT NULL DEFAULT 1 CHECK (quantite BETWEEN 1 AND 20),
  ajoute_par TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  pris_par TEXT REFERENCES accounts(user_id) ON DELETE SET NULL,        -- « Je l'apporte »
  coche INTEGER NOT NULL DEFAULT 0 CHECK (coche IN (0, 1)),
  cree_le INTEGER NOT NULL,
  CHECK (cle IS NOT NULL OR libelle IS NOT NULL)
);
CREATE INDEX tribu_sac_tribu ON tribu_sac (tribu_id);
CREATE INDEX tribu_sac_membre ON tribu_sac (ajoute_par);

-- ---------- Journal de modération : reconstruit pour les nouvelles actions (jamais d'identifiant de compte) ----------
CREATE TABLE journal_moderation_v2 (
  id INTEGER PRIMARY KEY,
  cible TEXT,
  action TEXT NOT NULL CHECK (action IN ('publier_conseil','refuser_conseil','masquer','retablir','valider_photo','refuser_photo',
    'restreindre','lever','classer_signalements','fermer_spot','ouvrir_spot','auto_masque','auto_conseil_masque','delai',
    'publier_question','refuser_question','publier_reponse','refuser_reponse','valider_pepite','refuser_pepite',
    'garder_discret','lever_discret','classer_local','verifier','retirer_verifie','auto_discret')),
  motif TEXT,
  le INTEGER NOT NULL
);
INSERT INTO journal_moderation_v2 (id, cible, action, motif, le) SELECT id, cible, action, motif, le FROM journal_moderation;
DROP TABLE journal_moderation;
ALTER TABLE journal_moderation_v2 RENAME TO journal_moderation;
```

À livrer avec la migration : `src/spots-positions.js`, produit depuis `data/catalog.json` comme `src/spots-retours.js`. Il donne, pour chaque spot, `[lat, lon, nom affiché]`. Il sert à contrôler qu'une pépite est à 30 km au plus de son spot, à calculer `distance_km`, et à écrire « dans la région de Hossegor ».

---

## A. Questions à ceux qui y étaient

### A.1 Le principe

- Une question est attachée à **un spot du catalogue**. Elle fait de 3 à 140 caractères. Exemple : « Le parking est-il payant en juillet ? »
- **Ne répond que celui qui y était** : un membre qui a au moins un retour **visible** sur ce spot dans les 24 mois. Une réponse fait de 3 à 280 caractères.
- On remercie une réponse avec « Merci », jamais avec « J'aime ». Les réponses sont rangées au mois, de la plus récente à la plus ancienne, puis par identifiant ; jamais par « Merci », et le nombre n'est pas rendu (`GENS-CONTRAT.md` G7 et § 4.3, lot b).
- Une réponse porte seulement la marque « Y était ». Il n'y a **aucune date** ni aucun lien vers le retour : la date d'un retour non signé, sur un spot peu fréquenté, suffirait à le relier au pseudo.
- Pas de messagerie privée, pas de réponse à une réponse, pas de fil. L'auteur ne peut pas être contacté.

### A.2 Règles anti-harcèlement

1. Le filtre refuse les liens, e-mails, téléphones, « @quelqu'un », coordonnées et mots refusés. Il refuse aussi le même texte publié sur plusieurs spots (`raison: doublon`).
2. **Relecture.** Avec `QUESTIONS_RELECTURE = "1"` (réglage livré), rien n'est visible avant le fondateur. Avec `"0"`, les 3 premiers textes de chaque compte sont quand même relus.
3. Une seule réponse par membre et par question. On ne peut pas répondre à sa propre question (`403 propre_question`). Une question reçoit au plus 20 réponses.
4. Une seule question ouverte par membre et par spot. Au plus 20 questions ouvertes en tout par membre.
5. Une question se ferme d'elle-même après 30 jours : plus de réponses, lecture toujours possible. Elle est effacée après 12 mois, avec ses réponses. Son auteur peut la fermer ou la retirer à tout moment.
6. **Masquage automatique** quand 3 comptes différents signalent le même texte. Un signalement sans compte ne masque jamais seul.
7. « Masquer cet auteur » (§ 0.9) cache aussi ses questions et ses réponses, pour la personne qui l'a masqué.
8. Interdit, et refusé à la relecture : désigner, moquer ou nommer un local, raconter une embrouille, demander un spot secret. Motifs de signalement : `danger`, `faux`, `insulte`, `perso`, `pub`, `autre`.
9. Un compte restreint par le fondateur ne peut plus rien publier, ni retour, ni question, ni réponse, ni pépite.

### A.3 Les routes

| Méthode et chemin | Qui | Corps ou paramètres | Réponse |
|---|---|---|---|
| `GET /questions/etat` | tous | | `{ouvert, relecture, ageMin:15, questionMax:140, reponseMax:280, reponsesParQuestion:20}` |
| `GET /questions?spot=ID&apres=C&n=K` | tous | `n` de 1 à 20 (10 par défaut) | voir ci-dessous |
| `POST /questions` | compte et profil | `{id:"q_…", spot, texte, signe}` | `201 {id, etat:"attente"\|"visible"}` ; renvoi du même `id` : `200`, même corps |
| `POST /questions/clore` | auteur | `{id}` | `200 {ok:true}` |
| `POST /questions/retirer` | auteur | `{id}` | `200 {ok:true}` : effacée pour de vrai, réponses et « Merci » compris |
| `POST /questions/repondre` | compte, profil et un retour visible sur le spot | `{id:"a_…", question:"q_…", texte, signe}` | `201 {id, etat}` |
| `POST /questions/reponses/retirer` | auteur de la réponse | `{id}` | `200 {ok:true}` |
| `POST /questions/merci` | compte | `{reponse:"a_…", merci:true\|false}` | `{ok, merci}` (jamais le nombre, `GENS-CONTRAT.md` § 4.3) |
| `POST /questions/signaler` | tous (compte facultatif) | `{cible:"q_…"\|"a_…", motif, precision?}` | `202 {ok:true}` |
| `GET /questions/miennes` | compte | | `{ouvert, questions:[{id, spot, texte, signe, etat, motif, close, nReponses, nouvelles, creeLe}], reponses:[{id, question, spot, texte, signe, etat, motif, mercis, creeLe}]}` |

Lecture `GET /questions?spot=hossegor` (`cache-control: public, max-age=60` sans compte ; `private, no-store` avec un compte, car la réponse retire les auteurs masqués) :

```json
{
  "spot": "hossegor",
  "ouvert": true,
  "questions": [
    {
      "id": "q_3c9e0a7d1f2b4c58",
      "texte": "Le parking est-il payant en juillet ?",
      "auteur": { "h": "0f1e2d3c4b5a69788796", "pseudo": null },
      "date": "2026-11-28",
      "close": false,
      "mienne": false,
      "reponses": [
        { "id": "a_7a1b2c3d4e5f6071", "texte": "Oui, de 9 h à 19 h. Le parking du bout est gratuit.",
          "auteur": { "h": "a1b2c3d4e5f6a7b8c9d0", "pseudo": "Lea_surf", "yEtait": true, "verifie": false },
          "date": "2026-11-29", "mercis": 3, "monMerci": false, "mienne": false }
      ]
    }
  ],
  "suite": null
}
```

- Seuls les textes `visible` sont rendus. Une question sans réponse visible est rendue avec `reponses: []`.
- `mienne` et `monMerci` ne valent `true` que pour la personne connectée qui lit. Ils ne disent rien des autres.
- Fermé : `{spot, ouvert:false, questions:[], suite:null}`. Spot fermé aux retours (`spots_sans_retours`) : `{ouvert:true, ferme:true, questions:[]}`.

Erreurs :

- `400 champ_invalide`, `400 spot_inconnu`, `400 pseudo_requis` (signé sans pseudo) ;
- `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`, `403 spot_ferme` ;
- `403 pas_de_retour` : aucun retour visible sur ce spot dans les 24 mois. Texte conseillé : « Seuls ceux qui y sont allés peuvent répondre. Raconte ta session d'abord. » ;
- `403 propre_question`, `403 propre_reponse` (« Merci » à soi-même) ;
- `404 introuvable` : n'existe pas, n'est pas visible, ou n'est pas à soi ;
- `409 question_ouverte` (déjà une question ouverte sur ce spot), `409 question_close`, `409 deja_repondu`, `409 reponses_completes` ;
- `422 texte_refuse` avec `raison` ;
- `429 rate_limited` (en-tête `retry-after`), `503 questions_pleines`, `503 reponses_pleines`, `503 questions_fermees`.

### A.4 Budgets par jour (tout le service)

100 questions (`QUESTIONS_BUDGET_JOUR`) et 300 réponses (`REPONSES_BUDGET_JOUR`), comptées par Guard (`day:questions:<jour>`, `day:reponses:<jour>`).

### A.5 Limites par membre (Guard)

| Action | Limite |
|---|---|
| Poser une question | 3 par jour ; 1 ouverte par spot ; 20 ouvertes en tout |
| Répondre | 2 par minute, 10 par jour ; 1 par question |
| Merci | 100 par jour (compteur commun avec les « Merci » des retours) |
| Signaler | comme les retours : avec compte, 10 par heure et 30 par jour ; sans compte, 5 par jour et par IP |
| Lire | 120 par minute et par IP |

### A.6 Modération

Même file que les retours (`GET /moderation`), avec deux listes de plus :

- `questions:[{id, spot, texte, etat, signale, creeLe}]` ;
- `reponses:[{id, question, questionTexte, spot, texte, etat, signale, creeLe}]`.

Actions (`POST /moderation`) : `publier_question`, `refuser_question`, `publier_reponse`, `refuser_reponse`, ainsi que `masquer`, `retablir` et `classer_signalements` avec une cible `q_…` ou `a_…`. Sans décision après 7 jours, un texte en attente est refusé avec le motif `delai`. L'auteur voit toujours le motif dans `GET /questions/miennes` (DSA, article 17).

### A.7 Vie privée

- Auteur : empreinte (§ 0.9), et pseudo seulement si le texte est signé. « Y était » ne donne ni la date ni le retour.
- Jamais renvoyés : `user_id`, le retour qui ouvre le droit de répondre, les dates exactes (seulement le jour), la liste de qui a dit « Merci ».

---

## B. Pépites et spots secrets

### B.1 Le principe

- **Pépite** (`type: "pepite"`) : un lieu autour d'un spot, dans une **catégorie fermée** :

  | `categorie` | Libellé |
  |---|---|
  | `manger` | Manger |
  | `se_changer` | Se changer |
  | `coucher_soleil` | Coucher de soleil |
  | `avec_enfants` | Avec enfants |
  | `abri_vent` | Abri si ça souffle |
  | `reparer` | Réparer son matériel |

- **Spot secret** (`type: "secret"`) : un coin de session. Champs fermés :
  - `ambiance` : `sauvage`, `calme`, `vagues`, `fonds`, `famille` ;
  - `activite` : comme les retours ;
  - `niveau_min` : `debutant`, `intermediaire`, `expert` ;
  - `danger` : `courant_fort`, `baine`, `rochers`, `oursins`, `meduses`, `bateaux`, `vent_rafaleux`, `acces_difficile`, `maree`, ou `null`.
- **1 photo** obligatoire et **90 caractères** au plus, pour les deux types. Sans photo validée, rien n'est publié.
- La position est donnée par l'app à la création. Elle doit être à **30 km au plus** du spot (`400 trop_loin`). Elle **ne se modifie jamais** : pour corriger, on retire puis on redépose. Sinon, des déplacements successifs permettraient de recouper les zones floues.
- **Visibilité** : `public`, `tribu` (seulement les tribus choisies, dont l'auteur est membre) ou `moi`. Elle est rappelée sur l'écran final avant chaque publication.
- **Position d'un secret.** La position exacte n'est **jamais** publique : la visibilité `public` ne concerne que la vignette floue. L'emplacement exact n'est montré qu'à l'auteur, aux membres que l'auteur a acceptés, aux membres des tribus choisies **entrés dans la tribu avant le partage**, et au fondateur pendant la relecture (en attente, discrète, signalée, ou alerte « Je suis du coin » ouverte). En « Moi seul », à l'auteur seul, quoi qu'il y ait en base. Rendre un secret moins visible retire tout de suite les accès accordés et les demandes en cours (`retiree`).
- **Relecture humaine OBLIGATOIRE** avant toute publication, pépite comme secret. Il n'y a jamais de publication automatique, quel que soit le réglage.

### B.2 La zone floue (`src/pepites-zone.js`, fonction pure testée)

Calculée par le serveur **une seule fois**, à la création d'un secret. Elle est rangée dans `zone_lat`, `zone_lon` et `zone_rayon`, et n'est jamais recalculée.

1. Trois nombres `u1`, `u2` et `u3` (entre 0 et 1) sont tirés de `HMAC(HASH_KEY, "zone|<case>")`, où `<case>` est la case de 0,002° (environ 220 m) qui contient le vrai point. Ils dépendent du **lieu**, ni de l'heure ni de l'id : deux lectures donnent la même zone, et redéposer le même lieu (corriger un dépôt, ou un autre membre qui publie le même coin) redonne le **même** cercle. On ne peut donc pas recouper plusieurs cercles.
2. Le rayon vaut `r = 3000 + round(u1 × 2000)` mètres, donc entre 3 et 5 km.
3. Le serveur déplace le vrai point d'une distance `d = (r − 800) × √u2` mètres, dans la direction `θ = u3 × 360°`. La racine rend le déplacement uniforme **en surface** : le vrai point n'est pas plus probable près du centre.
4. Le centre ainsi obtenu est **arrondi à une grille de 0,01°** (environ 1,1 km). L'arrondi déplace le centre de 785 m au plus, et `d ≤ r − 800`. Le vrai point reste donc toujours **dans** le cercle, mais jamais au centre.
5. Les tests vérifient, sur 10 000 points tirés (y compris près des pôles et de l'antiméridien), que le vrai point est dans le cercle, que le centre est sur la grille, que `3000 ≤ r ≤ 5000`, que deux lieux distincts n'ont pas le même décalage, et que le vrai point n'est pas concentré près du centre.

Une pépite publique n'a pas de zone. Elle n'expose que `distanceKm`, la distance au spot arrondie au kilomètre (au moins 1). Elle n'apparaît comme point sur aucune carte.

### B.3 Qui voit quoi

| Donnée | Public | Membre accepté ou tribu choisie | Auteur | Fondateur (file) |
|---|---|---|---|---|
| Pépite publiée `public` : catégorie, texte, photo, `distanceKm`, auteur | oui | oui | oui | oui |
| Pépite `tribu` ou `moi` | non | tribu choisie seulement | oui | oui |
| Secret publié `public` : vignette (photo, ambiance, activité, niveau min, danger, « dans la région de … », zone floue, cadenas) | oui | oui | oui | oui |
| Secret `tribu` ou `moi` : vignette | non | tribu choisie seulement | oui | oui |
| **Position exacte** d'une pépite ou d'un secret | **jamais** | secret seulement | oui | oui |
| Liste de qui a accès | jamais | jamais | oui | non |
| Contenu `en_attente`, `discrete`, `refusee` ou `masquee` | non | non | oui, avec le motif | oui |

### B.4 Les routes

| Méthode et chemin | Qui | Corps ou paramètres | Réponse |
|---|---|---|---|
| `GET /pepites/etat` | tous | | `{ouvert, categories, ambiances, dangers, texteMax:90, photoMaxOctets, typesPhoto, ageMin:15, demandeMinRetours:3, gardienMin:5}` |
| `GET /pepites?spot=ID` | tous | | voir ci-dessous |
| `GET /pepites/position?id=g_…` | auteur ; membre accepté ou d'une tribu choisie (entré avant le partage), jamais en « Moi seul » ; fondateur pendant la relecture | | `{id, lat, lon}` (`cache-control: private, no-store`) ; tout autre cas : `404 introuvable` (jamais `403`, pour ne rien confirmer) |
| `POST /pepites` | compte et profil | voir ci-dessous | `201 {id, statut:"en_attente", zone, photo:{envoi, expireLe}}` |
| `PUT /pepites/photo?id=p_…` | auteur | corps binaire, même `content-type` que déclaré, dans l'heure | `200 {photo, etat:"attente"}` |
| `GET /pepites/photo?id=p_…` | selon la visibilité | | photo **validée** seulement ; `public, max-age=60` pour une pépite publique ; `private, no-store` pour un secret (même public) et pour tout le reste |
| `POST /pepites/visibilite` | auteur | `{id, visibilite, tribus?}` | `200 {id, visibilite, statut}` |
| `POST /pepites/retirer` | auteur | `{id}` | `200 {ok:true}` : effacée pour de vrai, avec sa photo, ses accès, ses demandes et ses « Merci » |
| `GET /pepites/miennes` | compte | | `{ouvert, pepites:[{…tout, position, zone, statut, motif, photo:{id, etat, motif}, acces:n, demandes:n}]}` |
| `POST /pepites/merci` | compte | `{pepite, merci:true\|false}` | `{ok, merci, mercis}` |
| `POST /pepites/signaler` | tous (compte facultatif) | `{pepite, motif, precision?}` | `202 {ok:true}` |
| `POST /pepites/local` | compte et profil | `{pepite:"g_…"}` ou `{spot:"ID"}` | `202 {ok:true}` |
| `POST /pepites/demandes` | compte, profil et pseudo | `{id:"d_…", secret:"g_…"}` | `201 {id, etat:"attente"}` |
| `GET /pepites/demandes` | compte | | `{recues:[{id, secret, demandeur:{pseudo, niveau, retours, membreDepuis, verifie}, creeLe}], envoyees:[{id, secret, etat, creeLe}]}` |
| `POST /pepites/demandes/decider` | **auteur du secret seul** | `{demande:"d_…", accepter:true\|false}` | `200 {id, etat}` |
| `POST /pepites/demandes/retirer` | demandeur | `{demande}` | `200 {ok:true}` |
| `POST /pepites/acces/retirer` | auteur du secret | `{demande}` | `200 {ok:true}` : l'accès est retiré tout de suite |

Corps de `POST /pepites` (2 Ko au plus) :

```json
{
  "id": "g_5d2e8f0a1b3c4d6e",
  "spot": "hossegor",
  "type": "secret",
  "categorie": null,
  "ambiance": "sauvage",
  "activite": "surf",
  "niveauMin": "intermediaire",
  "danger": "courant_fort",
  "texte": "Pic de sable derrière la dune, meilleur à marée montante.",
  "position": { "lat": 43.6721, "lon": -1.4432 },
  "visibilite": "public",
  "tribus": [],
  "signe": true,
  "photo": { "type": "image/jpeg", "octets": 812345 }
}
```

- `position` est arrondie à 5 décimales (environ 1 m). L'app la prend sur la carte, jamais dans l'EXIF de la photo.
- La photo est réservée dans le même appel. On l'envoie ensuite avec `PUT /pepites/photo`. Le serveur vérifie le type réel par les octets et **retire toutes les métadonnées** (EXIF, **position GPS**, XMP, commentaires, images MPF et vidéo des Motion Photos) avant de stocker, avec la même fonction que les photos de retours. Une place non utilisée après 1 heure est effacée, et la pépite avec elle.
- Un renvoi du même `id` ne crée pas de doublon (`200`, même corps).
- `zone` (secret seulement) : `{lat, lon, rayon}`, déjà floue, rendue à l'auteur pour qu'il voie ce que verra le public.

Lecture `GET /pepites?spot=hossegor` (`public, max-age=60` sans compte ; `private, no-store` avec un compte) :

```json
{
  "spot": "hossegor",
  "ouvert": true,
  "pepites": [
    { "id": "g_…", "categorie": "manger", "texte": "Crêpes au comptoir, ouvert tôt.", "distanceKm": 2,
      "photo": { "id": "p_…", "url": "/api/v1/pepites/photo?id=p_…" },
      "auteur": { "h": "…", "pseudo": "Lea_surf", "verifie": false }, "mercis": 4, "monMerci": false, "tribu": false, "mienne": false }
  ],
  "secrets": [
    { "id": "g_…", "ambiance": "sauvage", "activite": "surf", "niveauMin": "intermediaire", "danger": "courant_fort",
      "texte": "Pic de sable derrière la dune, meilleur à marée montante.",
      "region": "Hossegor", "zone": { "lat": 43.68, "lon": -1.45, "rayon": 4120 },
      "photo": { "id": "p_…", "url": "/api/v1/pepites/photo?id=p_…" },
      "auteur": { "h": "…", "pseudo": "Lea_surf", "verifie": false }, "mercis": 1,
      "acces": "aucun", "peutDemander": false, "pourquoi": "retours" }
  ],
  "gardien": { "pseudo": "Lea_surf" }
}
```

- `acces` vaut `aucun`, `demande`, `accepte`, `tribu` ou `auteur`. Avec `accepte`, `tribu` ou `auteur`, l'app appelle `GET /pepites/position` à la demande, quand on touche « Voir l'emplacement ». La position n'est jamais dans cette liste.
- `peutDemander` est `false` sans compte. `pourquoi` donne la raison : `compte`, `pseudo`, `retours` (moins de 3 retours publiés depuis au moins 7 jours et non signalés), `niveau` (un débutant ne peut pas demander un secret de niveau `expert`), `refusee` (refus de moins de 90 jours) ou `deja`.
- Mentions fixes que l'app affiche sur tout secret (textes ajoutés à `locales/` avec le rendu) : « Pas de surveillance connue. Jamais seul. » Le bandeau `prudence()`, non fermable, s'affiche si le niveau minimum dépasse celui du membre.
- `gardien` vaut `null` si personne n'a 5 « Merci » sur ce spot (§ B.7). Jamais le nombre de « Merci » (`GENS-CONTRAT.md` § 2.5, lot b) : il reste en base (`gardiens_spots.mercis`).
- Fermé : `{spot, ouvert:false, pepites:[], secrets:[], gardien:null}`.

Erreurs :

- `400 champ_invalide`, `400 spot_inconnu`, `400 trop_loin`, `400 pseudo_requis`, `400 tribu_inconnue` (tribu dont l'auteur n'est pas membre), `400 propre_secret` ;
- `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`, `403 spot_ferme` ;
- `403 demande_retours`, `403 demande_niveau`, `403 pseudo_requis` (demander demande un pseudo) ;
- `404 introuvable` ;
- `409 demande_existe`, `409 demande_refusee_recente` (90 jours), `409 envoi_expire`, `409 deja_decidee` ;
- `413 photo_trop_lourde`, `415 photo_type`, `422 texte_refuse` avec `raison` ;
- `429 rate_limited`, `503 pepites_pleines`, `503 file_pleine`, `503 photos_pleines`, `503 demandes_pleines`, `503 pepites_fermees`.

### B.5 Cycle de vie (`statut`)

```
en_attente ──(fondateur : valider_pepite)──▶ publiee
     │                                        │  ▲
     │                     « Je suis du coin »│  │ lever_discret
     │                                        ▼  │
     │                                     discrete ──(garder_discret)──▶ reste privée (visibilité « moi »), motif « local »
     └──(refuser_pepite, ou 30 jours sans décision : « delai »)──▶ refusee (photo effacée de R2)
publiee ──(3 signalements de comptes différents, ou fondateur)──▶ masquee
```

- **« Je suis du coin : ce spot doit rester discret »**, sur une pépite : la pépite passe **aussitôt** à `discrete`. Elle sort de toutes les listes, sauf celle de l'auteur, qui voit le motif « Un local a demandé la discrétion. Examen en cours. ». Les accès déjà accordés sont **suspendus** : `GET /pepites/position` répond `404` jusqu'à l'examen. Un seul appui suffit, car protéger le lieu passe avant tout. Abus : 5 par jour et par compte, et le fondateur peut classer (`classer_local`). Un compte qui abuse peut être restreint.
- Le même bouton sur la **fiche d'un spot du catalogue** (`{spot}`) n'a pas d'effet automatique sur le catalogue. Il entre dans la file du fondateur (`locaux`) et masque aussitôt les secrets de ce spot jusqu'à l'examen.
- Rendre une pépite **plus** visible (`moi` → `tribu` → `public`) la repasse en `en_attente`. La rendre **moins** visible est immédiat.
- Zones sensibles (réserves, marae, sites de nidification) : la relecture refuse la position exacte (motif `zone_sensible`). Plus tard, une couche OSM des aires protégées fera ce contrôle à l'envoi.

### B.6 Demander à l'auteur

- Le bouton n'est proposé qu'aux membres qui ont un **pseudo** et **au moins 3 retours publiés depuis au moins 7 jours et non signalés** (les 7 jours empêchent un compte neuf de remplir la condition en trois appels). Le demandeur doit aussi avoir un niveau compatible : un débutant ne demande pas un secret `expert`. Il n'y a **aucun déblocage automatique** : ni par points, ni par argent, ni par nombre de retours.
- La demande ne porte **aucun texte**. L'auteur voit seulement le pseudo, le niveau, le nombre de retours publiés, le mois d'inscription et le badge vérifié du demandeur. Il **accepte ou refuse à la main**. Personne d'autre ne peut décider : ni le fondateur, ni une tribu.
- Sans réponse après 30 jours, la demande expire (`expiree`). Après un refus, pas de nouvelle demande avant 90 jours. Le demandeur ne voit que `refusee`, sans motif.
- L'auteur peut retirer un accès à tout moment (`POST /pepites/acces/retirer`).
- Un secret ne se vend pas, ne s'échange pas contre des points, n'entre dans aucun classement, aucune carte de chaleur, aucun accueil d'un autre pays, aucune vidéo de communication, aucune notification et aucun MCP.

### B.7 Gardien du spot

- Le titre va au membre qui a reçu **le plus de « Merci »** sur un spot, en comptant ses retours **signés** et ses pépites **signées** publiées, **à partir de 5 « Merci »**. À égalité, le premier arrivé au total garde le titre.
- Les contenus non signés ne comptent jamais : sinon, le titre, affiché avec un pseudo, trahirait l'auteur d'un retour anonyme. Les réponses aux questions ne comptent pas non plus.
- Le titre est recalculé dans `gardiens_spots` à chaque « Merci » donné ou retiré sur ce spot, et chaque nuit. Il est rendu dans `GET /pepites?spot=` (`gardien`), dans `GET /retours?spot=` (`synthese.gardien`, ajout rétrocompatible) et dans `GET /profil?pseudo=` (`gardien: true|false` depuis le lot b de `GENS-CONTRAT.md` : jamais la liste de ses spots, G4 ; la liste reste dans `GET /profil/moi`). Sous 5 « Merci », personne n'a le titre.

### B.8 Budgets par jour (tout le service)

50 dépôts (`PEPITES_BUDGET_JOUR`), 50 photos (`PEPITES_PHOTOS_BUDGET_JOUR`), 100 demandes (`DEMANDES_BUDGET_JOUR`), 100 alertes « Je suis du coin » (`LOCAUX_BUDGET_JOUR`, au-delà `503 pepites_pleines`). La file d'attente est plafonnée à 200 pépites (`PEPITES_FILE_MAX`).

### B.9 Limites par membre (Guard)

| Action | Limite |
|---|---|
| Déposer une pépite | 5 par jour ; 10 en attente au plus ; 100 en tout |
| Déposer un secret | 2 par jour ; 20 en tout |
| Photo | 10 envois par heure, 20 par jour |
| Demander à l'auteur | 5 par jour ; 30 en attente au plus ; 1 par secret |
| Décider d'une demande | 60 par jour |
| « Je suis du coin » | 5 par jour (compte et profil obligatoires) |
| Changer la visibilité | 20 par jour |
| Merci | 100 par jour (compteur commun) |
| Signaler | comme les retours |
| `GET /pepites/position` | 60 par heure et par compte |

### B.10 Modération

La file `GET /moderation` reçoit en plus :

- `pepites:[{id, spot, type, categorie|ambiance, activite, niveauMin, danger, texte, visibilite, position, zone, distanceKm, photo:{url}, signale, creeLe}]`. Le fondateur voit la position exacte pour contrôler les zones sensibles et le lien avec le spot.
- `locaux:[{cibleType, cible, spot, nombre, creeLe}]`.
- `signalementsContenus:[{cibleType, cible, motif, precision, avecCompte, creeLe}]`.

Actions : `valider_pepite` (valide aussi la photo), `refuser_pepite` (avec `motif` : `zone_sensible`, `local`, `photo_personne`, `photo_qualite`, `perso`, `insulte`, `pub`, `hors_sujet`, `autre`), `garder_discret`, `lever_discret`, `classer_local`, `masquer`, `retablir`, `classer_signalements` (cible `g_…`). Pour le badge « vérifié » des écoles, clubs et shapers, vérifiés à la main : `verifier` et `retirer_verifie` (cible = pseudo). La page `GET /moderation/page` montre une carte par pépite, avec la photo, la zone, et un lien de carte vers la position exacte, servi seulement au fondateur.

### B.11 Vie privée

- **Jamais renvoyés au public** : `lat` et `lon`, la liste des accès et des demandes, `user_id`, les métadonnées des photos, l'heure de dépôt (seulement le jour).
- La position exacte n'est **jamais** dans `GET /pepites`, dans `GET /profil`, dans le MCP, dans un export public, dans un journal ni dans un message d'erreur. Elle n'est que dans `GET /pepites/position` (personnes autorisées), dans `GET /pepites/miennes` (auteur), dans la file du fondateur et dans `GET /account/export` de l'**auteur**.
- Le `404` de `GET /pepites/position` ne distingue pas « n'existe pas » de « pas le droit ».

---

## C. Tribu de voyage partagée

### C.1 Le principe

- Un voyage partagé à **2 à 8 membres**, créateur compris. Pas d'annuaire, pas de recherche, pas de tribu publique : on n'entre que par un **lien signé**.
- Chaque membre choisit un **surnom** pour cette tribu (1 à 20 caractères, filtré). Le pseudo public n'est jamais montré aux autres membres. Entre membres, on se reconnaît par l'empreinte `m` (`tribu|<id>|<sub>`) et le surnom.
- Contenu : spots envisagés (catalogue seulement, 20 au plus) avec **vote par pouce** (haut ou bas) ; **disponibilités** de chacun (3 plages au plus) et **dates communes** calculées par le serveur ; dates arrêtées par le créateur (J-x commun) ; **sac commun** (60 objets au plus, « Je l'apporte », coché) ; pépites et secrets partagés avec la tribu (§ B).
- Pas de fil de discussion, pas de photo, pas de message.
- **Quitter** : tout membre. Si le créateur part, le rôle passe au plus ancien membre. Si le dernier membre part, la tribu est effacée.
- **Exclure** : le créateur seul. L'exclu perd l'accès tout de suite, et un lien encore valable ne le fait pas revenir (`410 lien_revoque` à l'aperçu et pour rejoindre ; table `tribu_exclus`). Ses votes, ses disponibilités et les objets qu'il a ajoutés sont effacés, et les accès aux secrets qu'il tenait de la tribu disparaissent avec.
- **Supprimer** : le créateur seul. Tout est effacé : membres, invitations, spots, votes, disponibilités, sac, partages de pépites.
- Remplace `trip-sharing.js` (code mort aujourd'hui) au lot 5. Le voyage local (`trips.js`) reste propre à chacun. La tribu ne le copie qu'à la demande (« Mettre dans mon voyage »), du côté de l'app.

### C.2 Les routes

| Méthode et chemin | Qui | Corps ou paramètres | Réponse |
|---|---|---|---|
| `GET /tribus/etat` | tous | | `{ouvert, membresMax:8, spotsMax:20, sacMax:60, invitationJoursMax:7}` |
| `GET /tribus` | compte | | `{ouvert, tribus:[{id, nom, membres, role, debut, fin, rev}]}` |
| `POST /tribus` | compte et profil | `{id:"t_…", nom, surnom}` | `201 {tribu}` (même forme que ci-dessous) |
| `GET /tribus/une?id=t_…` | membre | | `{tribu}` ci-dessous (`private, no-store`) |
| `PUT /tribus/une?id=t_…` | membre (nom), créateur (dates) | `{nom?, debut?, fin?}` | `200 {tribu}` |
| `DELETE /tribus/une?id=t_…` | créateur | | `200 {ok:true}` |
| `POST /tribus/invitations` | créateur | `{tribu, jours:1..7, places:1..7}` | `201 {id:"i_…", lien, expireLe, places}` |
| `GET /tribus/invitations?tribu=t_…` | créateur | | `{invitations:[{id, expireLe, places, utilisees, revoquee}]}` |
| `POST /tribus/invitations/revoquer` | créateur | `{invitation}` | `200 {ok:true}` |
| `POST /tribus/apercu` | compte | `{jeton}` | `{nom, membres, places}` : rien d'autre avant d'entrer |
| `POST /tribus/rejoindre` | compte et profil | `{jeton, surnom}` | `200 {tribu}` |
| `POST /tribus/spots` | membre | `{tribu, spot, retirer?:true}` | `200 {tribu}` (retirer : l'auteur de l'ajout ou le créateur) |
| `POST /tribus/votes` | membre | `{tribu, spot, pouce: 1\|-1\|0}` (`0` = retirer son vote) | `200 {spot, pour, contre, monVote}` |
| `POST /tribus/dispos` | membre | `{tribu, dispos:[{debut, fin}]}` (0 à 3, remplace les siennes) | `200 {datesCommunes}` |
| `POST /tribus/sac` | membre | `{tribu, action, id?, cle?, libelle?, quantite?}` | `200 {sac}` |
| `POST /tribus/quitter` | membre | `{tribu}` | `200 {ok:true}` |
| `POST /tribus/exclure` | créateur | `{tribu, membre:"<m>"}` | `200 {tribu}` |
| `POST /tribus/signaler` | membre | `{tribu, motif, precision?}` | `202 {ok:true}` |

Actions du sac : `ajouter` (`cle` d'un objet de « Dans ton sac », ou `libelle` filtré, et `quantite`), `prendre` (« Je l'apporte »), `lacher`, `cocher`, `decocher`, `retirer` (l'auteur de l'ajout, ou le créateur).

Forme d'une tribu :

```json
{
  "id": "t_9a8b7c6d5e4f3a2b",
  "nom": "Portugal entre potes",
  "debut": "2027-04-10", "fin": "2027-04-17",
  "role": "membre",
  "membres": [
    { "m": "4c5d6e7f8091a2b3c4d5", "surnom": "Léa", "role": "createur", "moi": false },
    { "m": "9f8e7d6c5b4a39281706", "surnom": "Tom", "role": "membre", "moi": true }
  ],
  "spots": [{ "spot": "ericeira-ribeira-dilhas", "pour": 2, "contre": 0, "monVote": 1, "ajoutePar": "4c5d6e7f8091a2b3c4d5" }],
  "dispos": [{ "m": "4c5d6e7f8091a2b3c4d5", "debut": "2027-04-08", "fin": "2027-04-20" }],
  "datesCommunes": [{ "debut": "2027-04-10", "fin": "2027-04-17", "membres": 2 }],
  "sac": [{ "id": "o_…", "cle": "wax", "libelle": null, "quantite": 1, "prisPar": "9f8e7d6c5b4a39281706", "coche": false }],
  "pepites": ["g_…"],
  "rev": 14
}
```

- `datesCommunes` : les plages où le plus de membres sont libres en même temps (3 au plus, d'au moins 2 jours), calculées par une fonction pure testée. Sans disponibilité : `[]`.
- `pepites` : les pépites et secrets **publiés** que leurs auteurs ont partagés avec cette tribu. Leur contenu se lit avec `GET /pepites?spot=` (marqués `tribu:true`), et la position d'un secret avec `GET /pepites/position`.
- `rev` monte à chaque écriture. L'app relit quand `GET /tribus` montre un autre `rev`.

Erreurs :

- `400 champ_invalide`, `400 spot_inconnu`, `400 surnom_refuse` (avec `raison`) ;
- `400 lien_invalide` (signature fausse ou jeton mal formé), `410 lien_expire`, `410 lien_revoque` (révoqué, ou places épuisées) ;
- `403 profil_requis`, `403 regles_requises`, `403 compte_restreint`, `403 role_requis` (action réservée au créateur) ;
- `404 introuvable` : pas membre, ou la tribu n'existe pas. Jamais `403` : on ne confirme pas l'existence d'une tribu ;
- `409 tribu_complete` (8 membres), `409 deja_membre`, `409 spots_complets`, `409 sac_complet`, `409 tribus_max` (20 tribus par membre) ;
- `422 texte_refuse` (nom, surnom ou objet) ;
- `429 rate_limited`, `503 tribus_pleines`, `503 tribus_fermees`.

### C.3 Le lien d'invitation signé (`src/tribus-lien.js`, fonctions pures testées)

- Forme : `https://oceanbuddy.app/tribu/#i=<jeton>`, avec `jeton = v1.<id de l'invitation>.<expiration en secondes>.<signature>`.
- Signature : `HMAC-SHA256(TRIBUS_LIEN_CLE, "tribu-invite|v1|<id invitation>|<id tribu>|<expiration>")`, encodée en base64url (43 caractères).
- Le jeton est dans le **fragment** (`#`) : il ne part jamais dans les journaux du serveur, ni dans un en-tête `Referer`. L'app ou le site le lit puis l'envoie dans le corps de `POST /tribus/apercu` et de `POST /tribus/rejoindre`.
- Vérifications, dans cet ordre, toutes en temps constant pour la signature :
  1. forme du jeton ;
  2. signature recalculée avec l'id de la tribu lu dans `tribu_invitations` ;
  3. `expire_le > maintenant` ;
  4. `revoque_le IS NULL` ;
  5. `utilisees < places` ;
  6. la tribu compte moins de 8 membres.
- **Expiration** : de 1 à 7 jours (3 par défaut). **Places** : de 1 à 7, sans dépasser 8 membres. **Révocation** : le créateur révoque un lien à tout moment, et supprimer la tribu révoque tous ses liens. Changer `TRIBUS_LIEN_CLE` invalide tous les liens en cours.
- Le lien ne contient ni nom, ni pseudo, ni identifiant de compte. `POST /tribus/apercu` ne montre que le nom de la tribu et le nombre de membres.

### C.4 Budgets par jour (tout le service)

100 tribus créées (`TRIBUS_BUDGET_JOUR`) et 5 000 écritures (`TRIBUS_ECRITURES_BUDGET_JOUR`). Un même compte : 500 écritures par jour au plus, toutes tribus confondues (`TRIBUS_ECRITURES_COMPTE_JOUR`), pour qu'un seul compte ne vide pas le budget de toutes les tribus.

### C.5 Limites par membre (Guard)

| Action | Limite |
|---|---|
| Créer une tribu | 3 par jour ; 20 tribus au plus par membre (créées ou rejointes) |
| Créer un lien | 10 par jour et par tribu ; 5 liens actifs par tribu |
| Aperçu et rejoindre | 10 par heure et par compte ; 20 par heure et par IP (essais de liens) |
| Écritures dans une tribu | 20 par minute et 500 par jour et par compte, 300 par jour et par tribu ; compte restreint ou règles périmées : `403` (quitter et exclure restent possibles) |
| Spots | 20 par tribu |
| Sac | 60 objets par tribu |
| Disponibilités | 3 plages par membre |
| Signaler une tribu | 5 par jour |

### C.6 Modération

Une tribu est privée : le fondateur ne la lit pas. Tous ses textes (nom, surnoms, objets) passent par le filtre (§ 0.7). `POST /tribus/signaler` met dans la file (`signalementsContenus`, `cibleType: "tribu"`) les seuls textes de la tribu, sans aucun identifiant de compte ni empreinte. Le fondateur peut alors `masquer` la tribu : elle est effacée, et chaque ancien membre voit « Cette tribu a été fermée par la modération. » pendant 30 jours : `GET /tribus/une?id=` répond `410 tribu_fermee` (aux anciens membres seulement ; les autres : `404`), et `GET /tribus` ajoute `fermees:["t_…"]` (l'id seul ; table `tribu_fermetures`, aucun texte de la tribu gardé). Les moyens de se protéger restent : quitter, et l'exclusion par le créateur.

### C.7 Vie privée

- Un membre ne voit des autres que le surnom, le rôle et l'empreinte `m`, propre à la tribu. Il ne voit jamais le pseudo public, le `user_id`, le profil, les retours ni les autres tribus d'un membre.
- Hors de la tribu, **rien** n'est visible : pas de route publique, pas de compteur, pas de lien entre tribus.
- Les tribus ne sont jamais dans le MCP, une notification, un export public ni une recherche.

---

## D. Suppression du compte et export (les trois services)

**`DELETE /account`** : tout est effacé dans **le même lot** que les retours (`instructionsSuppression` de chaque module, placées avant `DELETE FROM accounts`).

```sql
-- A. Questions
DELETE FROM reponse_mercis WHERE user_id = ?1
  OR reponse_id IN (SELECT id FROM reponses_questions WHERE user_id = ?1
                    OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1));
DELETE FROM signalements_contenus WHERE auteur = ?1
  OR (cible_type = 'question' AND cible_id IN (SELECT id FROM questions_spots WHERE user_id = ?1))
  OR (cible_type = 'reponse' AND cible_id IN (SELECT id FROM reponses_questions WHERE user_id = ?1));
DELETE FROM reponses_questions WHERE user_id = ?1 OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1);
DELETE FROM questions_spots WHERE user_id = ?1;
-- B. Pépites (objets R2 mis en file d'effacement d'abord, comme les photos de retours)
INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE user_id = ?1
  OR pepite_id IN (SELECT id FROM pepites WHERE user_id = ?1);
DELETE FROM pepite_photos WHERE user_id = ?1 OR pepite_id IN (SELECT id FROM pepites WHERE user_id = ?1);
DELETE FROM pepite_mercis WHERE user_id = ?1 OR pepite_id IN (SELECT id FROM pepites WHERE user_id = ?1);
DELETE FROM secret_demandes WHERE user_id = ?1 OR pepite_id IN (SELECT id FROM pepites WHERE user_id = ?1);
DELETE FROM pepite_tribus WHERE pepite_id IN (SELECT id FROM pepites WHERE user_id = ?1);
DELETE FROM signalements_contenus WHERE cible_type = 'pepite' AND cible_id IN (SELECT id FROM pepites WHERE user_id = ?1);
-- « Je suis du coin » : une alerte OUVERTE reste, SANS auteur, jusqu'à l'examen (elle protège un lieu) ; les closes partent.
DELETE FROM alertes_locales WHERE (user_id = ?1 AND ouvert = 0) OR (cible_type = 'pepite' AND cible_id IN (SELECT id FROM pepites WHERE user_id = ?1));
UPDATE alertes_locales SET user_id = NULL WHERE user_id = ?1;
DELETE FROM pepites WHERE user_id = ?1;
DELETE FROM gardiens_spots WHERE user_id = ?1;           -- recalculé la nuit pour les spots touchés
-- C. Tribus : le rôle de créateur passe au plus ancien membre ; une tribu qui n'a plus que lui est effacée
UPDATE tribu_membres SET role = 'createur' WHERE role = 'membre' AND (tribu_id, user_id) IN (
  SELECT m.tribu_id, (SELECT user_id FROM tribu_membres x WHERE x.tribu_id = m.tribu_id AND x.user_id <> ?1 ORDER BY rejoint_le LIMIT 1)
  FROM tribu_membres m WHERE m.user_id = ?1 AND m.role = 'createur');
DELETE FROM tribus WHERE id IN (SELECT tribu_id FROM tribu_membres WHERE user_id = ?1)
  AND (SELECT COUNT(*) FROM tribu_membres x WHERE x.tribu_id = tribus.id) = 1;   -- ON DELETE CASCADE vide tout le reste
DELETE FROM tribu_votes WHERE user_id = ?1;
DELETE FROM tribu_dispos WHERE user_id = ?1;
DELETE FROM tribu_sac WHERE ajoute_par = ?1;
UPDATE tribu_sac SET pris_par = NULL WHERE pris_par = ?1;
DELETE FROM tribu_spots WHERE ajoute_par = ?1;
DELETE FROM tribu_invitations WHERE cree_par = ?1;
DELETE FROM tribu_exclus WHERE user_id = ?1;
DELETE FROM tribu_fermetures WHERE user_id = ?1;
DELETE FROM tribu_membres WHERE user_id = ?1;
-- Commun
DELETE FROM signalements_contenus WHERE auteur = ?1;
-- Badge « vérifié » : le journal garde le pseudo (jamais l'identifiant) ; il part avec le compte (avant le profil).
DELETE FROM journal_moderation WHERE action IN ('verifier','retirer_verifie') AND cible = (SELECT pseudo_cle FROM profils_publics WHERE user_id = ?1);
```

Les clés étrangères (`ON DELETE CASCADE` sur `accounts`) sont un filet de sécurité. L'effacement reste **explicite**, comme pour les retours, et un test vérifie qu'après `DELETE /account` aucune ligne de ces tables ne contient le `user_id`.

**`GET /account/export`** ajoute `communaute: {questions, reponses, mercisDonnes, pepites (avec position et zone, sans les fichiers), demandesEnvoyees, demandesRecues (sans identité du demandeur, seulement l'état), alertesLocales, tribus:[{nom, role, surnom, debut, fin, mesVotes, mesDispos, mesObjets}]}`, ou `null` si la migration 0004 n'est pas appliquée. L'export ne contient jamais les données des **autres** membres d'une tribu.

**Tâche de nuit** (même cron que `retoursNuit`) :

- questions fermées à 30 jours, effacées à 12 mois ;
- textes en attente depuis 7 jours : `delai` ;
- pépites en attente depuis 30 jours, comptés depuis l'**entrée en relecture** (`maj_le` : dépôt, ou passage « plus visible ») : `refusee` (`delai`), photo effacée ;
- alertes « Je suis du coin » sans auteur déjà examinées : effacées ;
- avis « fermée par la modération » de plus de 30 jours : effacés ;
- places de photo inutilisées depuis 1 heure : effacées, avec leur pépite ;
- demandes en attente depuis 30 jours : `expiree` ;
- invitations expirées depuis 7 jours : effacées ;
- tribus sans écriture depuis 18 mois et dont la date de fin est passée : effacées ;
- `gardiens_spots` recalculé.

---

## E. Ce que l'app doit tenir (session interface)

1. Appeler `…/etat` de chaque service. Tant que `ouvert` vaut `false`, aucune partie publique du service ne s'affiche. L'onglet Tribu montre alors seulement le passeport, la tribu de voyage **locale** et l'invitation à raconter (concept § 7). Jamais de faux fil.
2. Ajouter les nouveaux chemins à la liste fermée `ACCOUNT_PATH` de `mobile/client.js`, et permettre `PUT` et `DELETE` pour `/tribus/une`.
3. Ne jamais lire la position d'une photo. Ne jamais placer une pépite publique comme un point sur une carte. Pour un secret, dessiner le **cercle** reçu (`zone`), jamais un point.
4. Rappeler la visibilité (Public / Ma tribu / Moi seul) sur l'écran final, avant chaque dépôt.
5. Les chaînes visibles (libellés des catégories, mentions de sécurité, textes d'erreur conseillés dans ce contrat) sont dans `locales/source/fr.json`, `locales/translations/en.json` et `es.json` (avant le bloc Poulpy). Sur consigne de l'orchestrateur, elles y ont été ajoutées avec les modèles purs, avant le code d'affichage.

---

## F. Correctifs du 8 déc. 2026 (relectures adverses de l'étape 2)

Migration **`0005_tribu_correctifs.sql`** (à appliquer après 0004 ; sans elle, les trois services restent fermés) :

- `tribu_exclus (tribu_id, user_id, le)` : un exclu ne revient pas par un lien encore valable ;
- `tribu_fermetures (tribu_id, user_id, le)` : « Cette tribu a été fermée par la modération. », 30 jours, l'id seul ;
- `alertes_locales` reconstruite avec `user_id` facultatif (`ON DELETE SET NULL`) : une alerte ouverte survit à l'effacement du compte de celui qui l'a posée.

| Défaut relevé | Correction |
|---|---|
| Secret passé en « Moi seul » : la position restait servie aux membres acceptés | `position` exige `visibilite <> 'moi'` hors auteur ; rendre moins visible retire les accès et les demandes (`retiree`) |
| Exclu revenu par le même lien | `tribu_exclus`, vérifiée à l'aperçu et pour rejoindre (`410 lien_revoque`) |
| Masquer deux contenus anonymes révélait le même auteur ; masquer un contenu invisible répondait 200 | clé `bloc-anon|sub|<id>` par contenu ; contenu invisible : `404` |
| Pépite rendue plus visible après 30 jours : refusée la nuit suivante, photo effacée | délai compté depuis `maj_le` (entrée en relecture) |
| Zone floue recalculée à chaque redépôt du même lieu (recoupement) | tirages liés à la case de 0,002° du lieu, plus à l'id |
| Vrai point concentré près du centre | `d = (r − 800) × √u2` |
| Effacer son compte levait son « Je suis du coin » avant l'examen | alerte gardée sans auteur |
| Un compte pouvait vider le budget de toutes les tribus | 500 écritures par jour et par compte |
| « Je suis du coin » sans plafond global | `LOCAUX_BUDGET_JOUR` (100) |
| Curseur `apres` des questions : n'importe quelle question | question visible du même spot seulement |
| Conditions de « Demander à l'auteur » remplies en 3 appels | retours de 7 jours et plus |
| Compte restreint qui écrivait encore dans ses tribus | `403 compte_restreint` (nom, sac, spots, votes, dates, liens) |
| Tribu masquée sans message aux membres | `410 tribu_fermee`, `fermees` dans `GET /tribus` |
| Nouveau membre d'une tribu : position des secrets partagés avant lui | seulement les membres entrés avant le partage ; l'auteur partage à nouveau (`POST /pepites/visibilite`, même tribu, sans relecture) |
| Fondateur : position exacte de toute pépite, à vie | seulement pendant la relecture |
| Pseudo gardé au journal après l'effacement du compte | ligne `verifier` / `retirer_verifie` effacée avec le compte |
| Photo d'un secret gardée 5 min par les caches | `private, no-store` |
| Photo envoyée sans `content-length` lue en entier | lecture par morceaux, coupée à 2 Mio (retours et pépites) |

Codes des lectures : `GET /questions` et `GET /pepites` d'un spot absent du catalogue répondent **`404 spot_inconnu`** (comme `GET /retours`) ; `400 spot_inconnu` reste celui des écritures.


### F.1 Contrat moteur M5 (8 déc. 2026) : lecture par liste de spots, « Merci » reçus, Gardien dans le profil

Demandes de la session interface (`docs/interface/CONTRAT-MOTEUR.md`, M5). La lecture « du voisinage » par position (`GET /pepites/pres?lat=&lon=&rayon=`) est **refusée** : elle contredirait la règle 13. Seule la lecture par **liste de spots** est ajoutée. Mêmes interrupteurs que la partie B (`PEPITES_OUVERTES`, `RETOURS_OUVERTS`, liaison R2, migrations 0004 et 0005). Tests : `tests/contrat-m5.test.mjs`.

| Méthode et chemin | Qui | Paramètres | Réponse |
|---|---|---|---|
| `GET /pepites?spots=a,b,c` | tous | 1 à 10 identifiants de spots, séparés par des virgules (doublons retirés) ; jamais avec `?spot=` | `{spots, ouvert, pepites:[{id, spot, categorie, texte, distanceKm, photo, auteur, mercis, monMerci, mienne}], gardiens:{spot:{pseudo}}}` |
| `GET /profil/moi` (ajout rétrocompatible) | compte | | en plus : `mercisRecus` (entier) et `gardien:["hossegor", …]` |

`GET /pepites?spots=` :

- **Pépites publiques seulement** : `type = 'pepite'`, `visibilite = 'public'`, `statut = 'publiee'`, photo validée. Jamais de secret, jamais de pépite « Ma tribu » ni « Moi seul », même pour un lecteur connecté qui y a droit (elles restent sur la fiche du spot, `?spot=`). Jamais de position, de zone ni de `user_id`.
- 10 pépites au plus par spot, triées par « Merci » puis par date. Les auteurs masqués par le lecteur sont retirés.
- Un spot absent du catalogue ou fermé par la modération (`spots_sans_retours`) est simplement absent, sans erreur.
- `gardiens` ne contient que les spots qui ont un Gardien (§ B.7).
- Cache : `public, max-age=60` sans compte ; `private, no-store` avec un compte. Limite : le compteur `pepites-lire` (120 par minute et par IP), commun avec `?spot=`.
- Fermé : `200 {spots, ouvert:false, pepites:[], gardiens:{}}`. Erreur : `400 champ_invalide` (liste vide, plus de 10 spots, identifiant mal formé, ou `spot` et `spots` ensemble).
- Ce n'est ni une liste globale, ni une recherche, ni une lecture par carte : la règle 13 tient (au plus 10 spots nommés par l'app).

`GET /profil/moi` :

- `mercisRecus` : tous les « Merci » reçus sur ses retours et sur ses pépites, signés ou non (c'est le membre qui lit ses propres données). Les « Merci » des pépites ne comptent que si les pépites sont ouvertes.
- `gardien` : les spots dont le membre est Gardien (50 au plus), lus par lui seul (`GET /profil?pseudo=` rend seulement `true|false`).
- Retours fermés, migration absente ou pas de profil : les deux champs sont absents. Le badge « Membre fondateur » reste `profil.fondateur`.
