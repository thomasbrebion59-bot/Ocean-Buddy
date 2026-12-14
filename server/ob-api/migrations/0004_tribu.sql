-- Étape 2 : questions, pépites et spots secrets, tribus de voyage. Contrat : server/ob-api/TRIBU-CONTRAT.md.
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte
-- (src/questions.js, src/pepites.js, src/tribus.js : instructionsSuppression).
-- AVANT D'APPLIQUER EN PRODUCTION : « SELECT COUNT(*) FROM questions_spots » et « SELECT COUNT(*) FROM reponses_questions »
-- doivent valoir 0 (ces deux tables de 0003 sont recréées ; aucune route ne les a jamais remplies).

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
