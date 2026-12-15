-- Le contenu des gens et la sécurité de la personne (GENS-CONTRAT.md, lot a ; listes fermées posées une fois pour les lots a à d
-- et pour les établissements à venir, § 8.2).
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; comptes_bannis ne garde qu'une empreinte HMAC,
-- sans user_id ; tout le reste est effacé avec le compte (sauf scellé, lot c).
-- À appliquer APRÈS 0001 à 0008, et seulement sur l'accord écrit de Thomas. Sans cette migration : les apports restent fermés
-- (src/apports.js, tablesApports), le reste marche comme avant.
-- Pas de migration descendante : le retour arrière se fait par le CODE (l'ancien Worker trouve encore apports_spots et
-- apport_mercis sous leur nom, avec leurs colonnes ; les colonnes ajoutées sont facultatives). Relancée par erreur, elle
-- échoue dès le premier CREATE TABLE, sans rien changer.
--
-- ORDRE IMPOSÉ (§ 8.2) : les clés étrangères de 0007 (apport_mercis -> apports_spots, ON DELETE CASCADE) effaceraient les
-- « Merci » au DROP de la table mère. On crée donc les deux tables _v2, on copie les apports puis les mercis, on supprime
-- l'ENFANT (apport_mercis) puis la mère, et on renomme les deux _v2 (le renommage met à jour la clé étrangère des mercis).

-- ---------- Le contenu des gens : apports_spots reconstruite sur place (même nom) ----------
CREATE TABLE apports_spots_v2 (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'c_*'),    -- donné par l'app : un renvoi ne double pas
  -- Rattachement : EXACTEMENT un des quatre (CHECK plus bas). L'établissement n'a pas encore de table : pas de clé étrangère.
  spot_id TEXT CHECK (spot_id IS NULL OR length(spot_id) BETWEEN 2 AND 80),
  pays TEXT CHECK (pays IS NULL OR (length(pays) = 2 AND pays GLOB '[A-Z][A-Z]')),             -- ISO 3166-1 alpha-2
  zone TEXT CHECK (zone IS NULL OR (length(zone) BETWEEN 4 AND 80 AND zone GLOB '[a-z][a-z]-*')), -- data/culture-zones.json
  etablissement_id TEXT CHECK (etablissement_id IS NULL OR (length(etablissement_id) BETWEEN 18 AND 34 AND etablissement_id GLOB 'l_*')),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('info','commentaire','bon_plan','piege','coutume','recit','question','reponse')),
  rubrique TEXT CHECK (rubrique IS NULL OR rubrique IN ('acces','parking','dangers','periode','materiel','sur_place','niveau','autre')),
  nature TEXT CHECK (nature IS NULL OR nature IN ('ajout','correction')),
  origine TEXT CHECK (origine IS NULL OR origine IN ('jy_etais','local','pro','lu')),   -- d'où la personne le sait
  sujet TEXT CHECK (sujet IS NULL OR sujet IN ('manger','dormir','louer','ecole','transport','coin','arnaque','securite','sante',
                                               'administratif','politesse','tenue','religion','pourboire','langue','fete','regles_eau','autre')),
  vise TEXT CHECK (vise IS NULL OR vise IN ('aucun','commerce')),                -- « Je parle d'un établissement précis »
  vecu TEXT CHECK (vecu IS NULL OR (length(vecu) = 7 AND vecu GLOB '[0-9][0-9][0-9][0-9]-[01][0-9]')),  -- mois vécu, AAAA-MM
  -- Langue d'origine du texte (ISO 639-1) ; NULL pour les apports écrits avant 0009 (langue inconnue, jamais devinée).
  langue TEXT CHECK (langue IS NULL OR (length(langue) = 2 AND langue GLOB '[a-z][a-z]')),
  sans_lien_le INTEGER,                                                          -- case « Je n'ai aucun lien avec cet établissement »
  question_id TEXT REFERENCES apports_spots_v2(id) ON DELETE CASCADE,            -- une réponse vise sa question (lot d)
  close_le INTEGER,                                                              -- question close (lot d)
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 3 AND 1000),                  -- récit : 1 000 au plus (plafond du filtre)
  texte_norme TEXT NOT NULL CHECK (length(texte_norme) <= 200),                  -- même texte sur plusieurs lieux = refus (doublon)
  signe INTEGER NOT NULL DEFAULT 0 CHECK (signe IN (0, 1)),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','visible','masque','refuse')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),                       -- « discret » en attente : lieu fragile (§ 2.4)
  -- Droit de réponse (LCEN art. 6-IV), publié par le fondateur : {qui, texte, le, etablissement?}.
  reponse_concernee TEXT CHECK (reponse_concernee IS NULL OR (json_valid(reponse_concernee) AND length(reponse_concernee) <= 4000)),
  controle TEXT CHECK (controle IS NULL OR (json_valid(controle) AND length(controle) <= 200)),  -- cases cochées à la publication
  controle_le INTEGER,
  scelle_jusqu_au INTEGER,                                                       -- preuves sous scellé (lot c)
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  verifie_le INTEGER,                                                            -- jour où le fondateur l'a relu et publié
  CHECK ((spot_id IS NOT NULL) + (pays IS NOT NULL) + (zone IS NOT NULL) + (etablissement_id IS NOT NULL) = 1),
  -- Une information a toujours sa rubrique, sa nature et son origine ; aucun autre type n'a ni rubrique ni nature.
  CHECK ((type = 'info' AND rubrique IS NOT NULL AND nature IS NOT NULL AND origine IS NOT NULL)
      OR (type <> 'info' AND rubrique IS NULL AND nature IS NULL)),
  CHECK (type NOT IN ('info','commentaire') OR spot_id IS NOT NULL),
  CHECK (type <> 'coutume' OR pays IS NOT NULL OR zone IS NOT NULL),
  CHECK (type NOT IN ('info','commentaire','coutume','recit') OR etablissement_id IS NULL),
  CHECK ((type IN ('bon_plan','piege','coutume')) = (sujet IS NOT NULL)),
  CHECK ((type IN ('bon_plan','piege')) = (vise IS NOT NULL)),
  CHECK (type NOT IN ('piege','recit') OR vecu IS NOT NULL),
  CHECK ((type = 'reponse') = (question_id IS NOT NULL)),
  -- Un commerce visé, ou un établissement, demande toujours la case « aucun lien » cochée.
  CHECK ((vise IS NOT 'commerce' AND etablissement_id IS NULL) OR sans_lien_le IS NOT NULL),
  -- Rien n'est visible sans relecture : un contenu visible porte toujours sa date de vérification.
  CHECK (etat <> 'visible' OR verifie_le IS NOT NULL)
);
CREATE TABLE apport_mercis_v2 (
  apport_id TEXT NOT NULL REFERENCES apports_spots_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (apport_id, user_id)
) WITHOUT ROWID;
INSERT INTO apports_spots_v2 (id, spot_id, user_id, type, rubrique, nature, origine, texte, texte_norme, signe, etat, motif, cree_le, maj_le, verifie_le)
  SELECT id, spot_id, user_id, type, rubrique, nature, origine, texte, texte_norme, signe, etat, motif, cree_le, maj_le, verifie_le FROM apports_spots;
INSERT INTO apport_mercis_v2 (apport_id, user_id, cree_le) SELECT apport_id, user_id, cree_le FROM apport_mercis;
DROP TABLE apport_mercis;
DROP TABLE apports_spots;
ALTER TABLE apports_spots_v2 RENAME TO apports_spots;
ALTER TABLE apport_mercis_v2 RENAME TO apport_mercis;
CREATE INDEX apports_spots_spot ON apports_spots (spot_id, etat, verifie_le DESC);
CREATE INDEX apports_spots_pays ON apports_spots (pays, etat, verifie_le DESC);
CREATE INDEX apports_spots_zone ON apports_spots (zone, etat, verifie_le DESC);
CREATE INDEX apports_spots_etablissement ON apports_spots (etablissement_id, etat, verifie_le DESC);
CREATE INDEX apports_spots_question ON apports_spots (question_id, etat, verifie_le DESC);
CREATE INDEX apports_spots_auteur ON apports_spots (user_id, cree_le DESC);
CREATE INDEX apports_spots_file ON apports_spots (etat, cree_le);
CREATE INDEX apport_mercis_membre ON apport_mercis (user_id);

-- ---------- Signalements : nouvelles cibles et nouveaux motifs, personne visée, pseudo vu (§ 3.3, § 2.4 point 9, § 2.8) ----------
CREATE TABLE signalements_contenus_v4 (
  cible_type TEXT NOT NULL CHECK (cible_type IN ('question','reponse','pepite','tribu','apport','personne','depart','demande','etablissement')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  auteur TEXT NOT NULL CHECK (length(auteur) BETWEEN 1 AND 80),
  avec_compte INTEGER NOT NULL CHECK (avec_compte IN (0, 1)),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','illegal','autre',
                                       'mineur','faux_profil','harcelement','arnaque','rencontre','discret','ferme_ou_faux')),
  precision TEXT CHECK (precision IS NULL OR length(precision) <= 300),
  explication TEXT CHECK (explication IS NULL OR length(explication) BETWEEN 10 AND 1000),
  bonne_foi_le INTEGER,
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  vise_user_id TEXT REFERENCES accounts(user_id) ON DELETE CASCADE,             -- personne visée (personne, départ, demande)
  pseudo_vu TEXT CHECK (pseudo_vu IS NULL OR length(pseudo_vu) <= 20),           -- lu par le fondateur seul, jamais rendu
  PRIMARY KEY (cible_type, cible_id, auteur),
  CHECK (motif <> 'illegal' OR (explication IS NOT NULL AND bonne_foi_le IS NOT NULL AND avec_compte = 1)),
  CHECK (cible_type NOT IN ('personne','depart','demande') OR vise_user_id IS NOT NULL),
  CHECK (motif NOT IN ('mineur','faux_profil','harcelement','arnaque','rencontre') OR cible_type IN ('personne','depart','demande')),
  CHECK (motif <> 'discret' OR cible_type = 'apport'),
  CHECK (motif <> 'ferme_ou_faux' OR cible_type = 'etablissement')
) WITHOUT ROWID;
INSERT INTO signalements_contenus_v4 (cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, ouvert, cree_le)
  SELECT cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, ouvert, cree_le FROM signalements_contenus;
DROP TABLE signalements_contenus;
ALTER TABLE signalements_contenus_v4 RENAME TO signalements_contenus;
CREATE INDEX signalements_contenus_auteur ON signalements_contenus (auteur);
CREATE INDEX signalements_contenus_ouverts ON signalements_contenus (ouvert, cree_le);
CREATE INDEX signalements_vise ON signalements_contenus (vise_user_id, cree_le);

CREATE TABLE signalements_suivi_v3 (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 's_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','question','reponse','pepite','tribu','apport','personne','depart','demande','etablissement')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 18 AND 34),
  motif TEXT NOT NULL CHECK (motif IN ('danger','faux','insulte','perso','pub','local','illegal','autre',
                                       'mineur','faux_profil','harcelement','arnaque','rencontre','discret','ferme_ou_faux')),
  recu_le INTEGER NOT NULL,
  decision TEXT CHECK (decision IS NULL OR decision IN ('retire','maintenu','contenu_retire')),
  expose TEXT CHECK (expose IS NULL OR (json_valid(expose) AND length(expose) <= 6000)),
  decide_le INTEGER,
  vise_user_id TEXT REFERENCES accounts(user_id) ON DELETE CASCADE,
  UNIQUE (user_id, cible_type, cible_id)
);
INSERT INTO signalements_suivi_v3 (id, user_id, cible_type, cible_id, motif, recu_le, decision, expose, decide_le)
  SELECT id, user_id, cible_type, cible_id, motif, recu_le, decision, expose, decide_le FROM signalements_suivi;
DROP TABLE signalements_suivi;
ALTER TABLE signalements_suivi_v3 RENAME TO signalements_suivi;
CREATE INDEX signalements_suivi_cible ON signalements_suivi (cible_type, cible_id, decision);
CREATE INDEX signalements_suivi_date ON signalements_suivi (decide_le, recu_le);
CREATE INDEX signalements_suivi_vise ON signalements_suivi (vise_user_id);

-- ---------- Exposés des motifs : cible « personne », nouvelles décisions, contestation par route (§ 3.5) ----------
CREATE TABLE decisions_motifs_v3 (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'm_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  cible_type TEXT NOT NULL CHECK (cible_type IN ('retour','conseil','photo','question','reponse','pepite','compte','gardien','tribu','apport','personne')),
  cible_id TEXT CHECK (cible_id IS NULL OR length(cible_id) BETWEEN 2 AND 80),
  spot_id TEXT CHECK (spot_id IS NULL OR length(spot_id) BETWEEN 2 AND 80),
  decision TEXT NOT NULL CHECK (decision IN ('refus','masquage','mise_en_retrait','discret','restriction','perte_gardien',
                                             'retablissement','levee_restriction','tribu_fermee',
                                             'suspension_relation','retablissement_relation','age_leve','demande_rejetee',
                                             'signaleur_abusif','bannissement','levee_bannissement','decision_maintenue')),
  motif TEXT CHECK (motif IS NULL OR length(motif) <= 40),
  automatique TEXT NOT NULL CHECK (automatique IN ('aucune','detection','decision')),
  expose TEXT NOT NULL CHECK (json_valid(expose) AND length(expose) <= 6000),
  cree_le INTEGER NOT NULL,
  lu_le INTEGER,
  conteste_le INTEGER,                                                           -- une contestation par décision (6 mois)
  contestation TEXT CHECK (contestation IS NULL OR length(contestation) BETWEEN 10 AND 1000),
  CHECK ((conteste_le IS NULL) = (contestation IS NULL))
);
INSERT INTO decisions_motifs_v3 (id, user_id, cible_type, cible_id, spot_id, decision, motif, automatique, expose, cree_le, lu_le)
  SELECT id, user_id, cible_type, cible_id, spot_id, decision, motif, automatique, expose, cree_le, lu_le FROM decisions_motifs;
DROP TABLE decisions_motifs;
ALTER TABLE decisions_motifs_v3 RENAME TO decisions_motifs;
CREATE INDEX decisions_motifs_membre ON decisions_motifs (user_id, cree_le DESC);
CREATE INDEX decisions_motifs_date ON decisions_motifs (cree_le);
CREATE INDEX decisions_motifs_contestees ON decisions_motifs (conteste_le);

-- ---------- Journal de modération : nouvelles actions des lots a à d (jamais d'identifiant de compte) ----------
CREATE TABLE journal_moderation_v5 (
  id INTEGER PRIMARY KEY,
  cible TEXT,
  action TEXT NOT NULL CHECK (action IN ('publier_conseil','refuser_conseil','masquer','retablir','valider_photo','refuser_photo',
    'restreindre','lever','classer_signalements','fermer_spot','ouvrir_spot','auto_masque','auto_conseil_masque','delai',
    'publier_question','refuser_question','publier_reponse','refuser_reponse','valider_pepite','refuser_pepite',
    'garder_discret','lever_discret','classer_local','verifier','retirer_verifie','auto_discret',
    'publier_apport','refuser_apport','retenir_proposition','refuser_proposition',
    'droit_de_reponse','suspendre_relation','retablir_relation','lever_age','publier_demande','rejeter_demande','auto_suspension',
    'signaleur_abusif','consulter_scelle','signalement_autorites','lever_scelle','bannir','lever_bannissement','maintenir_decision')),
  motif TEXT,
  le INTEGER NOT NULL
);
INSERT INTO journal_moderation_v5 (id, cible, action, motif, le) SELECT id, cible, action, motif, le FROM journal_moderation;
DROP TABLE journal_moderation;
ALTER TABLE journal_moderation_v5 RENAME TO journal_moderation;

-- ---------- Comptes bannis : empreinte de l'e-mail normalisé, SANS user_id ni e-mail en clair, gardée 3 ans (§ 3.7) ----------
CREATE TABLE comptes_bannis (
  empreinte TEXT PRIMARY KEY CHECK (length(empreinte) = 20),                     -- HMAC(HASH_KEY, "banni|" + e-mail normalisé)
  decision_id TEXT CHECK (decision_id IS NULL OR (length(decision_id) BETWEEN 18 AND 34 AND decision_id GLOB 'm_*')),
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX comptes_bannis_expire ON comptes_bannis (expire_le);

-- ---------- Profil : réponse d'âge (deux dates, jamais l'âge), suspension de la mise en relation, bannissement (§ 3.1, § 3.3) ----------
ALTER TABLE profils_publics ADD COLUMN majeur_confirme_le INTEGER;               -- « As-tu 18 ans ou plus ? » : oui
ALTER TABLE profils_publics ADD COLUMN mineur_declare_le INTEGER;                -- … : non (verrouillé 12 mois)
ALTER TABLE profils_publics ADD COLUMN relation_suspendue_le INTEGER;
ALTER TABLE profils_publics ADD COLUMN signalements_infondes INTEGER NOT NULL DEFAULT 0 CHECK (signalements_infondes >= 0);
ALTER TABLE profils_publics ADD COLUMN banni_le INTEGER;

-- ---------- Compte fermé, suppression différée (§ 3.5) : la personne visée par un signalement ouvert ou sous scellé supprime son
-- compte ; tout est effacé et la connexion est refusée, mais la ligne accounts qui porte les signalements reste jusqu'à la fin du
-- scellé (12 mois après le dernier signalement), puis la tâche de nuit l'efface. ----------
ALTER TABLE accounts ADD COLUMN ferme_le INTEGER;

-- ---------- Blocage réciproque : « qui me bloque » lu par la clé (§ 3.2) ----------
CREATE INDEX blocages_cle ON blocages (auteur_masque);
