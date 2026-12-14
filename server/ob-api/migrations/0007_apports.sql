-- Apports des membres aux fiches de spots (APPORTS-CONTRAT.md) : « Compléter ou corriger cette fiche » et commentaires.
-- Chaque apport est relu par le fondateur AVANT d'être visible ; il n'existe aucune publication automatique.
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte.
-- À appliquer APRÈS 0003, 0004, 0005 et 0006. Sans cette migration : le service reste fermé, le reste marche comme avant.
-- Pas de migration descendante : le retour arrière se fait par le CODE (l'ancien Worker marche avec ce schéma : les nouvelles
-- tables sont ignorées, et les quatre tables reconstruites gardent leurs colonnes). Relancée par erreur, elle échoue dès le
-- premier CREATE TABLE, sans rien changer.

-- ---------- Un apport : une information sur le spot (rubrique fermée), ou un commentaire ----------
CREATE TABLE apports_spots (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'c_*'),    -- donné par l'app : un renvoi ne double pas
  spot_id TEXT NOT NULL CHECK (length(spot_id) BETWEEN 2 AND 80),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('info','commentaire')),
  rubrique TEXT CHECK (rubrique IS NULL OR rubrique IN ('acces','parking','dangers','periode','materiel','sur_place','niveau','autre')),
  nature TEXT CHECK (nature IS NULL OR nature IN ('ajout','correction')),
  origine TEXT CHECK (origine IS NULL OR origine IN ('jy_etais','local','pro','lu')),   -- d'où la personne le sait
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 500),
  texte_norme TEXT NOT NULL CHECK (length(texte_norme) <= 200),                  -- même texte sur plusieurs spots = refus (doublon)
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  verifie_le INTEGER,                                                            -- jour où le fondateur l'a relu et publié
  -- Une information a toujours sa rubrique, sa nature et son origine ; un commentaire n'a ni rubrique ni nature.
  CHECK ((type = 'info' AND rubrique IS NOT NULL AND nature IS NOT NULL AND origine IS NOT NULL)
      OR (type = 'commentaire' AND rubrique IS NULL AND nature IS NULL)),
  -- Rien n'est visible sans relecture : un apport visible porte toujours sa date de vérification.
  CHECK (etat <> 'visible' OR verifie_le IS NOT NULL)
);
CREATE INDEX apports_spots_spot ON apports_spots (spot_id, etat, verifie_le DESC);
CREATE INDEX apports_spots_auteur ON apports_spots (user_id, cree_le DESC);
CREATE INDEX apports_spots_file ON apports_spots (etat, cree_le);

CREATE TABLE apport_mercis (
  apport_id TEXT NOT NULL REFERENCES apports_spots(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (apport_id, user_id)
) WITHOUT ROWID;
CREATE INDEX apport_mercis_membre ON apport_mercis (user_id);

-- ---------- Le type « apport » entre dans les signalements, les exposés des motifs et le suivi (reconstruction) ----------
CREATE TABLE signalements_contenus_v3 (
  cible_type TEXT NOT NULL CHECK (cible_type IN ('question','reponse','pepite','tribu','apport')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  auteur TEXT NOT NULL CHECK (length(auteur) BETWEEN 1 AND 80),
  avec_compte INTEGER NOT NULL CHECK (avec_compte IN (0, 1)),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','illegal','autre')),
  precision TEXT CHECK (precision IS NULL OR length(precision) <= 300),
  explication TEXT CHECK (explication IS NULL OR length(explication) BETWEEN 10 AND 1000),
  bonne_foi_le INTEGER,
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (cible_type, cible_id, auteur),
  CHECK (motif <> 'illegal' OR (explication IS NOT NULL AND bonne_foi_le IS NOT NULL AND avec_compte = 1))
) WITHOUT ROWID;
INSERT INTO signalements_contenus_v3 (cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, ouvert, cree_le)
  SELECT cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, ouvert, cree_le FROM signalements_contenus;
DROP TABLE signalements_contenus;
ALTER TABLE signalements_contenus_v3 RENAME TO signalements_contenus;
CREATE INDEX signalements_contenus_auteur ON signalements_contenus (auteur);
CREATE INDEX signalements_contenus_ouverts ON signalements_contenus (ouvert, cree_le);

CREATE TABLE decisions_motifs_v2 (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'm_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','conseil','photo','question','reponse','pepite','compte','gardien','tribu','apport')),
  cible_id TEXT CHECK (cible_id IS NULL OR length(cible_id) BETWEEN 2 AND 80),
  spot_id TEXT CHECK (spot_id IS NULL OR length(spot_id) BETWEEN 2 AND 80),
  decision TEXT NOT NULL CHECK (decision IN ('refus','masquage','mise_en_retrait','discret','restriction','perte_gardien',
                                             'retablissement','levee_restriction','tribu_fermee')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  automatique TEXT NOT NULL CHECK (automatique IN ('aucune','detection','decision')),
  expose TEXT NOT NULL CHECK (json_valid(expose) AND length(expose) <= 6000),
  cree_le INTEGER NOT NULL,
  lu_le INTEGER
);
INSERT INTO decisions_motifs_v2 (id, user_id, cible_type, cible_id, spot_id, decision, motif, automatique, expose, cree_le, lu_le)
  SELECT id, user_id, cible_type, cible_id, spot_id, decision, motif, automatique, expose, cree_le, lu_le FROM decisions_motifs;
DROP TABLE decisions_motifs;
ALTER TABLE decisions_motifs_v2 RENAME TO decisions_motifs;
CREATE INDEX decisions_motifs_membre ON decisions_motifs (user_id, cree_le DESC);
CREATE INDEX decisions_motifs_date ON decisions_motifs (cree_le);

CREATE TABLE signalements_suivi_v2 (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 's_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','question','reponse','pepite','tribu','apport')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','illegal','autre')),
  recu_le INTEGER NOT NULL,
  decision TEXT CHECK (decision IS NULL OR decision IN ('retire','maintenu','contenu_retire')),
  expose TEXT CHECK (expose IS NULL OR (json_valid(expose) AND length(expose) <= 6000)),
  decide_le INTEGER,
  UNIQUE (user_id, cible_type, cible_id)
);
INSERT INTO signalements_suivi_v2 (id, user_id, cible_type, cible_id, motif, recu_le, decision, expose, decide_le)
  SELECT id, user_id, cible_type, cible_id, motif, recu_le, decision, expose, decide_le FROM signalements_suivi;
DROP TABLE signalements_suivi;
ALTER TABLE signalements_suivi_v2 RENAME TO signalements_suivi;
CREATE INDEX signalements_suivi_cible ON signalements_suivi (cible_type, cible_id, decision);
CREATE INDEX signalements_suivi_date ON signalements_suivi (decide_le, recu_le);

-- ---------- Journal de modération : reconstruit pour les deux nouvelles actions (jamais d'identifiant de compte) ----------
CREATE TABLE journal_moderation_v3 (
  id INTEGER PRIMARY KEY,
  cible TEXT,
  action TEXT NOT NULL CHECK (action IN ('publier_conseil','refuser_conseil','masquer','retablir','valider_photo','refuser_photo',
    'restreindre','lever','classer_signalements','fermer_spot','ouvrir_spot','auto_masque','auto_conseil_masque','delai',
    'publier_question','refuser_question','publier_reponse','refuser_reponse','valider_pepite','refuser_pepite',
    'garder_discret','lever_discret','classer_local','verifier','retirer_verifie','auto_discret',
    'publier_apport','refuser_apport')),
  motif TEXT,
  le INTEGER NOT NULL
);
INSERT INTO journal_moderation_v3 (id, cible, action, motif, le) SELECT id, cible, action, motif, le FROM journal_moderation;
DROP TABLE journal_moderation;
ALTER TABLE journal_moderation_v3 RENAME TO journal_moderation;
