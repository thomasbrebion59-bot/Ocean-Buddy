-- Étape 2, correctifs après les relectures adverses du 8 déc. 2026. Contrat : server/ob-api/TRIBU-CONTRAT.md (§ B.9, § C.4, § C.6).
-- Règles : jamais d'e-mail ni d'IP ; user_id = « sub » du compte, jamais renvoyé ; tout est effacé avec le compte,
-- sauf une alerte « Je suis du coin » encore ouverte, gardée SANS auteur jusqu'à l'examen (elle protège un lieu).

-- ---------- C. Exclus d'une tribu : un lien encore valable ne les fait pas revenir ----------
CREATE TABLE tribu_exclus (
  tribu_id TEXT NOT NULL REFERENCES tribus(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  le INTEGER NOT NULL,
  PRIMARY KEY (tribu_id, user_id)
) WITHOUT ROWID;
CREATE INDEX tribu_exclus_membre ON tribu_exclus (user_id);

-- ---------- C. Tribu fermée par la modération : chaque ancien membre le lit pendant 30 jours ----------
-- Aucune donnée de la tribu n'est gardée (ni nom, ni surnom) : seulement son id, pour dire « fermée par la modération ».
CREATE TABLE tribu_fermetures (
  tribu_id TEXT NOT NULL CHECK (length(tribu_id) BETWEEN 18 AND 34 AND tribu_id GLOB 't_*'),
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  le INTEGER NOT NULL,
  PRIMARY KEY (tribu_id, user_id)
) WITHOUT ROWID;
CREATE INDEX tribu_fermetures_membre ON tribu_fermetures (user_id);

-- ---------- B. « Je suis du coin » : l'alerte ouverte survit à l'effacement du compte de celui qui l'a posée ----------
-- user_id devient facultatif (NULL = auteur effacé). Une alerte sans auteur reste ouverte jusqu'à l'examen du fondateur.
CREATE TABLE alertes_locales_v2 (
  id INTEGER PRIMARY KEY,
  cible_type TEXT NOT NULL CHECK (cible_type IN ('pepite','spot')),
  cible_id TEXT NOT NULL CHECK (length(cible_id) BETWEEN 2 AND 80),
  user_id TEXT REFERENCES accounts(user_id) ON DELETE SET NULL,
  ouvert INTEGER NOT NULL DEFAULT 1 CHECK (ouvert IN (0, 1)),
  cree_le INTEGER NOT NULL,
  UNIQUE (cible_type, cible_id, user_id)
);
INSERT INTO alertes_locales_v2 (cible_type, cible_id, user_id, ouvert, cree_le) SELECT cible_type, cible_id, user_id, ouvert, cree_le FROM alertes_locales;
DROP TABLE alertes_locales;
ALTER TABLE alertes_locales_v2 RENAME TO alertes_locales;
CREATE INDEX alertes_locales_ouvertes ON alertes_locales (ouvert, cree_le);
CREATE INDEX alertes_locales_cible ON alertes_locales (cible_type, cible_id, ouvert);
CREATE INDEX alertes_locales_auteur ON alertes_locales (user_id);
