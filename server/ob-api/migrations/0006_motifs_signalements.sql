-- Règlement européen sur les services numériques (DSA) : exposé des motifs de chaque décision de modération (art. 17),
-- accusé de réception et suivi des signalements faits avec un compte (art. 16), motif « contenu illégal ».
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte
-- (src/motifs.js, instructionsSuppressionMotifs) ; exposés et suivis effacés 12 mois après la décision (tâche de nuit).
-- À appliquer APRÈS 0003, 0004 et 0005. Sans cette migration : pas d'exposé stocké, motif « illegal » refusé (400), le reste marche.
-- Pas de migration descendante : le retour arrière se fait par le CODE (l'ancien Worker marche avec ce schéma : colonnes ajoutées
-- facultatives, nouvelles tables ignorées). Relancée par erreur, elle échoue dès le premier CREATE TABLE, sans rien changer.

-- ---------- Exposé des motifs : une ligne par décision et par personne concernée (l'auteur du contenu ou du compte) ----------
CREATE TABLE decisions_motifs (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'm_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,          -- la personne visée, seule à pouvoir le lire
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','conseil','photo','question','reponse','pepite','compte','gardien','tribu')),
  cible_id TEXT CHECK (cible_id IS NULL OR length(cible_id) BETWEEN 2 AND 80),   -- id du contenu, du spot (gardien) ou NULL (compte)
  spot_id TEXT CHECK (spot_id IS NULL OR length(spot_id) BETWEEN 2 AND 80),
  decision TEXT NOT NULL CHECK (decision IN ('refus','masquage','mise_en_retrait','discret','restriction','perte_gardien',
                                             'retablissement','levee_restriction','tribu_fermee')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  automatique TEXT NOT NULL CHECK (automatique IN ('aucune','detection','decision')),
  expose TEXT NOT NULL CHECK (json_valid(expose) AND length(expose) <= 6000),     -- les cinq éléments, textes en français + codes
  cree_le INTEGER NOT NULL,
  lu_le INTEGER
);
CREATE INDEX decisions_motifs_membre ON decisions_motifs (user_id, cree_le DESC);
CREATE INDEX decisions_motifs_date ON decisions_motifs (cree_le);

-- ---------- Suivi d'un signalement fait AVEC un compte : accusé de réception, puis décision ----------
CREATE TABLE signalements_suivi (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 's_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,          -- qui a signalé
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','question','reponse','pepite','tribu')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','illegal','autre')),
  recu_le INTEGER NOT NULL,
  decision TEXT CHECK (decision IS NULL OR decision IN ('retire','maintenu','contenu_retire')),
  expose TEXT CHECK (expose IS NULL OR (json_valid(expose) AND length(expose) <= 6000)),
  decide_le INTEGER,
  UNIQUE (user_id, cible_type, cible_id)
);
CREATE INDEX signalements_suivi_cible ON signalements_suivi (cible_type, cible_id, decision);
CREATE INDEX signalements_suivi_date ON signalements_suivi (decide_le, recu_le);

-- ---------- Motif « contenu illégal » : explication obligatoire et déclaration de bonne foi (reconstruction des deux tables) ----------
CREATE TABLE retour_signalements_v2 (
  retour_id TEXT NOT NULL REFERENCES retours(id) ON DELETE CASCADE,
  auteur TEXT NOT NULL CHECK (length(auteur) BETWEEN 1 AND 80),
  avec_compte INTEGER NOT NULL CHECK (avec_compte IN (0, 1)),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','illegal','autre')),
  precision TEXT CHECK (precision IS NULL OR length(precision) <= 300),
  explication TEXT CHECK (explication IS NULL OR length(explication) BETWEEN 10 AND 1000),  -- pourquoi c'est illégal
  bonne_foi_le INTEGER,                                                                        -- case de bonne foi cochée
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (retour_id, auteur),
  CHECK (motif <> 'illegal' OR (explication IS NOT NULL AND bonne_foi_le IS NOT NULL AND avec_compte = 1))
) WITHOUT ROWID;
INSERT INTO retour_signalements_v2 (retour_id, auteur, avec_compte, motif, precision, ouvert, cree_le)
  SELECT retour_id, auteur, avec_compte, motif, precision, ouvert, cree_le FROM retour_signalements;
DROP TABLE retour_signalements;
ALTER TABLE retour_signalements_v2 RENAME TO retour_signalements;
CREATE INDEX retour_signalements_auteur ON retour_signalements (auteur);
CREATE INDEX retour_signalements_ouverts ON retour_signalements (ouvert, cree_le);

CREATE TABLE signalements_contenus_v2 (
  cible_type TEXT NOT NULL CHECK (cible_type IN ('question','reponse','pepite','tribu')),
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
INSERT INTO signalements_contenus_v2 (cible_type, cible_id, auteur, avec_compte, motif, precision, ouvert, cree_le)
  SELECT cible_type, cible_id, auteur, avec_compte, motif, precision, ouvert, cree_le FROM signalements_contenus;
DROP TABLE signalements_contenus;
ALTER TABLE signalements_contenus_v2 RENAME TO signalements_contenus;
CREATE INDEX signalements_contenus_auteur ON signalements_contenus (auteur);
CREATE INDEX signalements_contenus_ouverts ON signalements_contenus (ouvert, cree_le);

-- ---------- Suppression d'identité abandonnée après 20 échecs : alerte envoyée UNE fois, la ligne reste ----------
-- Thomas supprime l'identité à la main chez Supabase, puis confirme sur la page de modération (la ligne part alors).
ALTER TABLE identity_deletions ADD COLUMN alerte_le INTEGER;
