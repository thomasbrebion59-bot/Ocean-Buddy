-- Avis sur l'app (formulaire « Donne ton avis » et question rapide). Migration ADDITIVE : rien ne change pour les comptes.
-- Jamais d'adresse IP ni d'identifiant de compte : l'avis n'est rattaché à personne.
-- E-mail facultatif, seulement pour répondre : effacé à l'état « repondu » ou « spam », et au plus tard après 90 jours.
-- Avis effacés après 12 mois (tâche de nuit du Worker, src/avis.js). Plan : Ocean-Buddy-orga-docs/prochaine-version/AVIS-ET-COMMUNAUTE.md § 5.

CREATE TABLE avis (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 18 AND 34 AND id GLOB 'a_*'),
  cree_le INTEGER NOT NULL,
  note INTEGER CHECK (note IS NULL OR note BETWEEN 1 AND 5),
  genre TEXT CHECK (genre IS NULL OR genre IN ('idee','bug','coeur','spot_manquant','spot_souci','autre')),
  texte TEXT CHECK (texte IS NULL OR length(texte) BETWEEN 3 AND 1000),
  choix TEXT CHECK (choix IS NULL OR choix IN ('spots','previsions','pratique','voyages','autre')),
  email TEXT CHECK (email IS NULL OR length(email) BETWEEN 6 AND 254),
  contexte TEXT NOT NULL CHECK (json_valid(contexte) AND length(contexte) <= 300),
  etat TEXT NOT NULL DEFAULT 'nouveau' CHECK (etat IN ('nouveau','lu','repondu','fait','spam')),
  mail_envoye INTEGER NOT NULL DEFAULT 0 CHECK (mail_envoye IN (0, 1)),
  CHECK (texte IS NOT NULL OR choix IS NOT NULL)
);
CREATE INDEX avis_etat ON avis (etat, cree_le);
CREATE INDEX avis_date ON avis (cree_le);
