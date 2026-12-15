-- Profil public enrichi (GENS-CONTRAT.md § 4, lot b ; § 8.2) : pays faits, centres d'intérêt, langues parlées et un niveau de
-- visibilité choisi champ par champ, avec la date de chaque consentement.
-- Règles : jamais l'âge, la ville, une photo ni un texte libre ; les dates d'ajout des pays et des consentements ne sont rendues
-- qu'à la personne elle-même (export) ; tout est effacé avec le profil (profils_publics, ON DELETE CASCADE depuis accounts).
-- À appliquer APRÈS 0001 à 0009, et seulement sur l'accord écrit de Thomas. Sans cette migration : le profil marche comme
-- avant (passeport public), les champs nouveaux sont refusés (503 profil_enrichi_ferme) et absents des lectures.
-- Pas de migration descendante : le retour arrière se fait par le CODE (les colonnes ajoutées ont une valeur par défaut que
-- l'ancien Worker ignore). Relancée par erreur, elle échoue dès le premier ALTER TABLE (colonne déjà là), sans rien changer.

-- Pays faits, déclarés par la personne : objet JSON code ISO 3166-1 → date d'ajout en millisecondes ({"PT":1765843200000}).
-- 60 pays au plus (contrôlé par le Worker) : 60 × 20 caractères tiennent sous 1 500.
ALTER TABLE profils_publics ADD COLUMN pays_faits TEXT NOT NULL DEFAULT '{}'
  CHECK (json_valid(pays_faits) AND json_type(pays_faits) = 'object' AND length(pays_faits) <= 1500);
-- Centres d'intérêt (liste fermée, 8 au plus) et langues parlées (ISO 639-1, 6 au plus).
ALTER TABLE profils_publics ADD COLUMN interets TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(interets) AND json_type(interets) = 'array' AND json_array_length(interets) <= 8);
ALTER TABLE profils_publics ADD COLUMN langues TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(langues) AND json_type(langues) = 'array' AND json_array_length(langues) <= 6);
-- Visibilité champ par champ et date de chaque consentement : {"paysFaits":{"v":"membres","le":1765843200000}, …}.
-- Un champ absent vaut « personne » : tout NOUVEAU profil est privé par défaut (§ 4.2).
ALTER TABLE profils_publics ADD COLUMN visibilite TEXT NOT NULL DEFAULT '{}'
  CHECK (json_valid(visibilite) AND json_type(visibilite) = 'object' AND length(visibilite) <= 1000);

-- Profils EXISTANTS : ils ont été créés publics (passeport servi à tous). Activités, niveau et passeport restent « tous », avec
-- pour date de consentement la création du profil ; tout le reste (pays faits, intérêts, langues, départs) part de « personne ».
UPDATE profils_publics SET visibilite = json_object(
  'activites', json_object('v', 'tous', 'le', cree_le),
  'niveau', json_object('v', 'tous', 'le', cree_le),
  'passeport', json_object('v', 'tous', 'le', cree_le));
