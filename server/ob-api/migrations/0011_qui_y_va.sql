-- « Qui y va ? » et demandes de contact à double accord (GENS-CONTRAT.md § 5, § 6, § 3.6 ; lot c ; § 8.2).
-- Règles : jamais de spot, d'établissement, de position ni de jour dans un départ (un pays ou une zone, un mois, une
-- quinzaine facultative) ; aucun texte libre tant que CONTACTS_TEXTE_LIBRE n'est pas "1" ; un moyen de contact (Instagram ou
-- Telegram) n'est montré qu'à l'autre personne, après l'accord des deux ; preuves sous scellé 12 mois après un signalement ou
-- un blocage (scelle_jusqu_au), lues par le fondateur seul.
-- À appliquer APRÈS 0001 à 0010, et seulement sur l'accord écrit de Thomas. Sans cette migration : « Qui y va ? » et les
-- demandes restent fermés (503 qui_y_va_ferme, 503 contacts_fermes ; lectures vides avec ouvert:false).
-- Pas de migration descendante : le retour arrière se fait par le CODE (l'ancien Worker ignore ces tables). Relancée par
-- erreur, elle échoue dès le premier CREATE TABLE, sans rien changer.

-- Départs. `pays` est TOUJOURS rempli (celui de la zone quand le départ vise une zone) : la recherche des cartes du même pays
-- passe par l'index (pays, mois). `zone` est facultative. `retire_le` : départ retiré (ou effacé) mais gardé, invisible de
-- tous, parce qu'il est sous scellé ou qu'une demande en cours ou un contact ouvert pointe encore vers lui.
CREATE TABLE departs (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'v_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  pays TEXT NOT NULL CHECK (length(pays) = 2 AND pays GLOB '[A-Z][A-Z]'),
  zone TEXT CHECK (zone IS NULL OR length(zone) BETWEEN 2 AND 80),
  mois TEXT NOT NULL CHECK (mois GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  quinzaine INTEGER CHECK (quinzaine IS NULL OR quinzaine IN (1, 2)),
  activites TEXT NOT NULL CHECK (json_valid(activites) AND json_type(activites) = 'array' AND json_array_length(activites) BETWEEN 1 AND 9),
  envies TEXT NOT NULL CHECK (json_valid(envies) AND json_type(envies) = 'array' AND json_array_length(envies) BETWEEN 1 AND 3),
  visible INTEGER NOT NULL DEFAULT 0 CHECK (visible IN (0, 1)),
  cree_le INTEGER NOT NULL,
  maj_le INTEGER NOT NULL,
  retire_le INTEGER,
  scelle_jusqu_au INTEGER
);
CREATE INDEX departs_lieu ON departs (pays, mois, visible);
CREATE INDEX departs_membre ON departs (user_id, mois);

-- Demandes de contact. `de` et `vers` peuvent devenir NULL : à la suppression d'un compte, un contact ouvert passe à
-- « fermé » pour l'autre personne, sans rien garder de la personne partie (§ 3.5). `retiree_le` : retirée des deux vues
-- (blocage, réponse « non » à l'âge, suspension), gardée seulement pour le scellé et la règle « une demande par paire ».
-- `pseudos_scelles` : les deux pseudos au moment du scellé (§ 3.6), lus par le fondateur seul.
CREATE TABLE demandes_contact (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'x_*'),
  de TEXT REFERENCES accounts(user_id) ON DELETE CASCADE,
  vers TEXT REFERENCES accounts(user_id) ON DELETE CASCADE,
  depart_id TEXT REFERENCES departs(id) ON DELETE SET NULL,        -- départ du demandeur
  depart_vise_id TEXT REFERENCES departs(id) ON DELETE SET NULL,   -- départ de la carte
  phrase TEXT NOT NULL CHECK (phrase IN ('session','decouverte','conseils')),
  texte TEXT CHECK (texte IS NULL OR length(texte) <= 1200),       -- fermé tant que CONTACTS_TEXTE_LIBRE n'est pas "1"
  etat TEXT NOT NULL CHECK (etat IN ('relecture','envoyee','ouvert','refusee','expiree','ferme','rejetee')),
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL,
  ouvert_le INTEGER,
  ferme_le INTEGER,
  retiree_le INTEGER,
  pseudos_scelles TEXT CHECK (pseudos_scelles IS NULL OR (json_valid(pseudos_scelles) AND length(pseudos_scelles) <= 200)),
  scelle_jusqu_au INTEGER,
  CHECK (de IS NULL OR vers IS NULL OR de <> vers)
);
CREATE INDEX demandes_contact_de ON demandes_contact (de, etat, cree_le);
CREATE INDEX demandes_contact_vers ON demandes_contact (vers, etat, expire_le);
CREATE INDEX demandes_contact_depart ON demandes_contact (depart_id);
CREATE INDEX demandes_contact_depart_vise ON demandes_contact (depart_vise_id);

-- Moyen de contact montré à l'autre personne après l'accord des deux ; effacé au refus, à l'expiration, à la fermeture, au
-- blocage ou à `efface_le` (30 jours après la fin du plus tardif des deux voyages), sauf scellé.
CREATE TABLE contact_moyens (
  demande_id TEXT NOT NULL REFERENCES demandes_contact(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('instagram','telegram')),
  valeur TEXT NOT NULL CHECK (length(valeur) BETWEEN 1 AND 32),
  efface_le INTEGER,
  scelle_jusqu_au INTEGER,
  PRIMARY KEY (demande_id, user_id)
) WITHOUT ROWID;
CREATE INDEX contact_moyens_membre ON contact_moyens (user_id);

-- Premiers départs visibles par IP (§ 5.2, nouveaux comptes) : empreinte HMAC de l'IP et empreinte HMAC du compte (jamais
-- l'IP ni l'identifiant en clair), gardées 30 jours. Sans lien vers accounts : supprimer son compte ne remet pas le compteur
-- de l'IP à zéro (c'est le contournement que la règle vise).
CREATE TABLE relation_ip (
  ip TEXT NOT NULL CHECK (length(ip) = 20),
  compte TEXT NOT NULL CHECK (length(compte) = 20),
  jour TEXT NOT NULL CHECK (jour GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (ip, compte)
) WITHOUT ROWID;
CREATE INDEX relation_ip_compte ON relation_ip (compte);
CREATE INDEX relation_ip_date ON relation_ip (cree_le);
