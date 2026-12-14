-- « Proposer un spot » (PROPOSITIONS-CONTRAT.md) : un membre signale un spot qui manque au catalogue ; l'équipe relit.
-- Une proposition n'est JAMAIS publique et n'entre JAMAIS seule dans le catalogue (data/catalog.json reste construit à la
-- main, sourcé) : une proposition retenue sert seulement à préparer une vraie fiche.
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte ;
-- position facultative, arrondie à 3 décimales (un secteur d'une centaine de mètres, jamais un point précis).
-- À appliquer APRÈS 0003 à 0007. Sans cette migration : le service reste fermé, le reste marche comme avant.
-- Pas de migration descendante : le retour arrière se fait par le CODE (l'ancien Worker marche avec ce schéma : la nouvelle
-- table est ignorée, le journal reconstruit garde ses colonnes). Relancée par erreur, elle échoue dès le premier
-- CREATE TABLE, sans rien changer.

CREATE TABLE propositions_spots (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'n_*'),    -- donné par l'app : un renvoi ne double pas
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  nom TEXT NOT NULL CHECK (length(nom) BETWEEN 2 AND 80),
  nom_norme TEXT NOT NULL CHECK (length(nom_norme) <= 200),                    -- doublon : même nom normalisé…
  pays TEXT NOT NULL CHECK (length(pays) BETWEEN 2 AND 60),
  pays_norme TEXT NOT NULL CHECK (length(pays_norme) <= 200),                  -- … et même pays, pour le même auteur
  lieu TEXT CHECK (lieu IS NULL OR length(lieu) BETWEEN 2 AND 80),             -- région ou ville, facultatif
  -- Position facultative, arrondie à 3 décimales (au millième de degré près) : jamais plus précise.
  lat REAL CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90 AND abs(lat * 1000 - round(lat * 1000)) < 0.000001)),
  lon REAL CHECK (lon IS NULL OR (lon BETWEEN -180 AND 180 AND abs(lon * 1000 - round(lon * 1000)) < 0.000001)),
  activites TEXT NOT NULL CHECK (json_valid(activites) AND json_array_length(activites) BETWEEN 1 AND 9),
  niveau TEXT CHECK (niveau IS NULL OR niveau IN ('debutant','intermediaire','expert')),
  origine TEXT NOT NULL CHECK (origine IN ('jy_etais','local','pro','lu')),     -- d'où la personne le sait
  description TEXT NOT NULL CHECK (length(description) BETWEEN 10 AND 500),
  etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','retenue','refusee','retiree')),
  motif TEXT CHECK (motif IS NULL OR motif IN ('deja_catalogue','imprecis','lieu_interdit','hors_sujet','autre','sans_reponse')),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  decide_le INTEGER,                                                          -- jour de la décision du fondateur (ou de la nuit)
  CHECK ((lat IS NULL) = (lon IS NULL)),
  -- Un refus dit toujours pourquoi ; une proposition retenue ou refusée porte la date de la décision.
  CHECK (etat <> 'refusee' OR motif IS NOT NULL),
  CHECK (etat NOT IN ('retenue','refusee') OR decide_le IS NOT NULL)
);
CREATE INDEX propositions_spots_auteur ON propositions_spots (user_id, cree_le DESC);
CREATE INDEX propositions_spots_file ON propositions_spots (etat, cree_le);

-- ---------- Journal de modération : reconstruit pour les deux nouvelles actions (jamais d'identifiant de compte) ----------
CREATE TABLE journal_moderation_v4 (
  id INTEGER PRIMARY KEY,
  cible TEXT,
  action TEXT NOT NULL CHECK (action IN ('publier_conseil','refuser_conseil','masquer','retablir','valider_photo','refuser_photo',
    'restreindre','lever','classer_signalements','fermer_spot','ouvrir_spot','auto_masque','auto_conseil_masque','delai',
    'publier_question','refuser_question','publier_reponse','refuser_reponse','valider_pepite','refuser_pepite',
    'garder_discret','lever_discret','classer_local','verifier','retirer_verifie','auto_discret',
    'publier_apport','refuser_apport','retenir_proposition','refuser_proposition')),
  motif TEXT,
  le INTEGER NOT NULL
);
INSERT INTO journal_moderation_v4 (id, cible, action, motif, le) SELECT id, cible, action, motif, le FROM journal_moderation;
DROP TABLE journal_moderation;
ALTER TABLE journal_moderation_v4 RENAME TO journal_moderation;
