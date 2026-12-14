-- « Ils y étaient » : retours de terrain des membres sur les spots (étape 1 de la plateforme du voyage nautique).
-- Migration ADDITIVE : rien ne change pour les comptes ni pour les avis.
-- Conception : Ocean-Buddy-orga-docs/prochaine-version/CONCEPTION-AVIS-SPOTS.md § 6.1 ; contrat : server/ob-api/RETOURS-CONTRAT.md.
-- Règles :
--   - jamais d'e-mail ni d'IP ; user_id = « sub » du compte, JAMAIS renvoyé au public (le public voit une empreinte HMAC) ;
--   - un retour ajoute de la prudence, jamais n'en retire : aucune colonne ici ne touche au niveau, à la jauge de danger
--     ni au verdict du spot (ces valeurs vivent dans le catalogue de l'app, en lecture seule) ;
--   - photos : invisibles au public tant que le fondateur ne les a pas validées (etat = 'validee') ;
--   - suppression du compte : tout ce qui suit est effacé explicitement (src/retours.js, instructionsSuppression).

-- Profil public = passeport. Le pseudo est facultatif tant que la personne ne signe aucun retour.
CREATE TABLE profils_publics (
  user_id TEXT PRIMARY KEY REFERENCES accounts(user_id) ON DELETE CASCADE,
  pseudo TEXT CHECK (pseudo IS NULL OR length(pseudo) BETWEEN 3 AND 20),
  pseudo_cle TEXT UNIQUE CHECK (pseudo_cle IS NULL OR length(pseudo_cle) BETWEEN 3 AND 20),   -- pseudo en minuscules (unicité)
  activites TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(activites) AND json_array_length(activites) <= 9),
  niveau TEXT CHECK (niveau IS NULL OR niveau IN ('debutant','intermediaire','expert')),
  regles_version TEXT NOT NULL CHECK (length(regles_version) BETWEEN 1 AND 20),
  age_confirme_le INTEGER NOT NULL,                     -- case « J'ai 15 ans ou plus » cochée (publier = 15 ans et plus)
  fondateur INTEGER NOT NULL DEFAULT 0 CHECK (fondateur IN (0, 1)),  -- compte créé avant l'ouverture publique : badge à vie
  restreint_le INTEGER,                                 -- posé par le fondateur : ne peut plus publier
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL
);

CREATE TABLE retours (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'r_*'),  -- donné par le client : un renvoi ne crée pas de doublon
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),
  date_session TEXT NOT NULL CHECK (date_session GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  moment TEXT CHECK (moment IS NULL OR moment IN ('matin','midi','soir')),
  activite TEXT NOT NULL CHECK (activite IN ('surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle')),
  niveau TEXT NOT NULL CHECK (niveau IN ('debutant','intermediaire','expert')),
  choix TEXT NOT NULL CHECK (json_valid(choix) AND length(choix) <= 600),
  note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
  ressenti TEXT NOT NULL CHECK (ressenti IN ('cordes','limite','trop')),
  points TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(points) AND json_array_length(points) <= 3),
  alertes TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(alertes) AND json_array_length(alertes) <= 3),
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  conseil TEXT CHECK (conseil IS NULL OR length(conseil) <= 140),
  conseil_norme TEXT CHECK (conseil_norme IS NULL OR length(conseil_norme) <= 200),  -- forme normalisée : même texte sur plusieurs spots = refus
  conseil_etat TEXT NOT NULL DEFAULT 'aucun' CHECK (conseil_etat IN ('aucun','attente','publie','refuse','masque')),
  etiquettes TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(etiquettes)),
  etat TEXT NOT NULL DEFAULT 'visible' CHECK (etat IN ('visible','masque')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),   -- motif d'un masquage ou d'un refus, visible par l'auteur seul
  cree_le INTEGER NOT NULL,
  UNIQUE (user_id, spot_id, date_session)
);
CREATE INDEX retours_spot ON retours (spot_id, etat, date_session DESC, id DESC);
CREATE INDEX retours_auteur ON retours (user_id, cree_le DESC);
CREATE INDEX retours_file ON retours (conseil_etat, cree_le);
CREATE INDEX retours_date ON retours (cree_le);

-- Photos (1 à 3 par retour), rangées dans R2 (liaison RETOURS_PHOTOS). Cycle : envoi (place réservée) → attente → validee | refusee.
CREATE TABLE retour_photos (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'p_*'),
  retour_id TEXT NOT NULL REFERENCES retours(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  rang INTEGER NOT NULL CHECK (rang BETWEEN 1 AND 3),
  type TEXT NOT NULL CHECK (type IN ('image/jpeg','image/png','image/webp')),
  octets INTEGER CHECK (octets IS NULL OR octets BETWEEN 1 AND 3145728),
  cle_r2 TEXT NOT NULL UNIQUE,
  etat TEXT NOT NULL DEFAULT 'envoi' CHECK (etat IN ('envoi','attente','validee','refusee')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  UNIQUE (retour_id, rang)
);
CREATE INDEX retour_photos_etat ON retour_photos (etat, maj_le);
CREATE INDEX retour_photos_auteur ON retour_photos (user_id);

-- Objets R2 à effacer (suppression du compte, retrait, refus) : repris par la tâche de nuit si R2 n'a pas répondu.
CREATE TABLE photos_a_effacer (
  cle_r2 TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  essais INTEGER NOT NULL DEFAULT 0
);

-- « Merci, ça m'a aidé » (pas de « j'aime ») : un par compte et par retour.
CREATE TABLE retour_mercis (
  retour_id TEXT NOT NULL REFERENCES retours(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (retour_id, user_id)
) WITHOUT ROWID;
CREATE INDEX retour_mercis_auteur ON retour_mercis (user_id);

CREATE TABLE retour_signalements (
  retour_id TEXT NOT NULL REFERENCES retours(id) ON DELETE CASCADE,
  auteur TEXT NOT NULL CHECK (length(auteur) BETWEEN 1 AND 80),  -- user_id, ou « ip: » suivi d'une empreinte HMAC sans compte
  avec_compte INTEGER NOT NULL CHECK (avec_compte IN (0, 1)),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','autre')),
  precision TEXT CHECK (precision IS NULL OR length(precision) <= 300),
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (retour_id, auteur)
) WITHOUT ROWID;
CREATE INDEX retour_signalements_auteur ON retour_signalements (auteur);
CREATE INDEX retour_signalements_ouverts ON retour_signalements (ouvert, cree_le);

-- « Masquer cet auteur » : on garde l'empreinte publique, jamais le user_id de l'auteur masqué.
CREATE TABLE blocages (
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  auteur_masque TEXT NOT NULL CHECK (length(auteur_masque) = 20),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (user_id, auteur_masque)
) WITHOUT ROWID;

-- Synthèse par spot, recalculée à chaque écriture sur ce spot et la nuit (fenêtre glissante de 12 mois).
CREATE TABLE syntheses_spots (
  spot_id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK (json_valid(data) AND length(data) <= 8192),
  maj_le INTEGER NOT NULL
);

-- Spots fermés aux retours (école, club, réserve qui le demande).
CREATE TABLE spots_sans_retours (
  spot_id TEXT PRIMARY KEY,
  raison TEXT CHECK (raison IS NULL OR length(raison) <= 120),
  cree_le INTEGER NOT NULL
);

CREATE TABLE journal_moderation (
  id INTEGER PRIMARY KEY,
  cible TEXT,                         -- id d'un retour ou d'une photo, ou spot ; jamais un user_id
  action TEXT NOT NULL CHECK (action IN ('publier_conseil','refuser_conseil','masquer','retablir','valider_photo','refuser_photo',
                                         'restreindre','lever','classer_signalements','fermer_spot','ouvrir_spot','auto_masque','auto_conseil_masque','delai')),
  motif TEXT,
  le INTEGER NOT NULL
);

-- Étape 2 (prévu, NON exposé par le Worker) : « Demander à ceux qui y étaient », questions et réponses par spot.
CREATE TABLE questions_spots (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'q_*'),
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  retour_id TEXT REFERENCES retours(id) ON DELETE SET NULL,
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 280),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  cree_le INTEGER NOT NULL
);
CREATE INDEX questions_spots_spot ON questions_spots (spot_id, etat, cree_le DESC);
CREATE INDEX questions_spots_auteur ON questions_spots (user_id);

CREATE TABLE reponses_questions (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'q_*'),
  question_id TEXT NOT NULL REFERENCES questions_spots(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 500),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  cree_le INTEGER NOT NULL
);
CREATE INDEX reponses_questions_question ON reponses_questions (question_id, etat, cree_le);
CREATE INDEX reponses_questions_auteur ON reponses_questions (user_id);
