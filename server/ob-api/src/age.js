// Âge et sécurité de la personne (GENS-CONTRAT.md § 3.1, § 3.7) : une seule source pour les deux seuils, la réponse à
// « As-tu 18 ans ou plus ? », la signature réservée aux majeurs et l'empreinte de l'e-mail d'un compte banni.
// Le serveur ne garde JAMAIS l'âge ni la date de naissance : seulement deux dates (majeur_confirme_le, mineur_declare_le).
// Ce module n'importe aucun autre module du Worker (pas de cycle avec retours.js, communaute.js, index.js).

export const AGE_CONTENUS = 15; // publier un contenu (non signé)
export const AGE_RELATION = 18; // signer, profil visible, tribus, mise en relation
export const VERROU_AGE_MS = 365 * 86_400_000; // un « non » est verrouillé 12 mois (levée : lever_age, par le fondateur)
export const REGLES_AGE = "2027-01"; // à partir de cette version des règles, la question d'âge fait partie de l'acceptation
export const BANNI_DUREE_MS = 3 * 365 * 86_400_000; // empreinte d'un e-mail banni gardée 3 ans
// Preuves sous scellé (GENS-CONTRAT.md § 3.6) : 12 mois après le dernier signalement ou blocage. Partagé par src/personnes.js
// et src/qui-y-va.js (qui ne s'importent pas l'un l'autre dans ce sens).
export const SCELLE_MS = 365 * 86_400_000;
export const DELAI_TRAITEMENT = "48 h";
/** Délai de traitement annoncé (réglage DELAI_TRAITEMENT : « 48 h », « 3 jours »… ; illisible : 48 h). */
export function delaiTraitement(env) {
  const v = String(env?.DELAI_TRAITEMENT ?? "").trim();
  return /^[0-9]{1,3} (h|jours?)$/.test(v) ? v : DELAI_TRAITEMENT;
}

/** Les colonnes et tables de la migration 0009 (âge, bannis) existent-elles ? Sinon : personne n'est majeur. */
const vues = new WeakMap();
export async function tablesGens(db) {
  if (!db) return false;
  if (vues.get(db) === true) return true;
  try {
    const p = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'profils_publics'").first();
    const b = await db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'comptes_bannis'").first();
    const ok = /majeur_confirme_le/.test(p?.sql ?? "") && !!b;
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Expression SQL « majeur » d'un profil joint sous l'alias `p` : 18 ans et plus déclarés, mise en relation non suspendue.
 * Sans la migration 0009 : 0 (personne n'est rendu signé). Toujours sélectionnée sous le nom `majeur`.
 */
export const sqlMajeur = (gens, p = "p") => (gens ? `(${p}.majeur_confirme_le IS NOT NULL AND ${p}.relation_suspendue_le IS NULL)` : "0");

/**
 * Mois (« AAAA-MM », UTC) d'une date en millisecondes, en SQL. G4 : les listes publiques se rangent au mois puis par
 * identifiant, jamais au jour (le rang d'un contenu signé entre deux contenus datés au jour situerait son jour).
 */
export const sqlMois = (col) => `strftime('%Y-%m', ${col} / 1000, 'unixepoch')`;

/** Un contenu est rendu signé seulement s'il est signé, que l'auteur a un pseudo et qu'il est majeur (§ 2.5, G2). */
export const signeRendu = (r) => r.signe === 1 && !!r.pseudo && r.majeur === 1;

/** Le profil a-t-il répondu « oui » (et sa mise en relation n'est-elle pas suspendue) ? */
export const estMajeur = (p) => !!p && !!p.majeur_confirme_le && !p.relation_suspendue_le && !p.banni_le;

/** 18 ans et plus exigés (tribus, mise en relation) : 403 age_18_requis. */
export function exiger18(p, HttpError) {
  if (!estMajeur(p)) throw new HttpError(403, "age_18_requis");
}

/**
 * Réponse à « As-tu 18 ans ou plus ? » (PUT /profil/moi, champ age18). Renvoie les deux colonnes à écrire, ou null si le
 * champ est absent. Un « non » est verrouillé 12 mois : un « oui » avant ce délai répond 409 age_verrouille.
 */
export function reponseAge(p, age18, now, HttpError) {
  if (age18 === undefined || age18 === null) return null;
  if (typeof age18 !== "boolean") throw new HttpError(400, "champ_invalide");
  if (age18) {
    if (p?.mineur_declare_le && p.mineur_declare_le > now - VERROU_AGE_MS) throw new HttpError(409, "age_verrouille");
    return { majeur: p?.majeur_confirme_le ?? now, mineur: null };
  }
  return { majeur: null, mineur: p?.mineur_declare_le ?? now };
}

/** Rendu de la réponse d'âge pour l'export (§ 3.5) : « oui » ou « non » et sa date ; jamais l'âge. */
export function reponseAgeExport(p) {
  if (p?.majeur_confirme_le) return { reponse: "oui", le: new Date(p.majeur_confirme_le).toISOString() };
  if (p?.mineur_declare_le) return { reponse: "non", le: new Date(p.mineur_declare_le).toISOString() };
  return null;
}

/**
 * E-mail normalisé (§ 3.7) : minuscules, espaces retirés, partie « +… » retirée ; pour gmail.com et googlemail.com, points
 * retirés avant le @ et domaine ramené à gmail.com (c'est la même boîte). null si ce n'est pas un e-mail.
 */
export function normaliserEmail(email) {
  if (typeof email !== "string") return null;
  const e = email.toLowerCase().replace(/\s+/g, "");
  const at = e.lastIndexOf("@");
  if (at < 1 || at === e.length - 1 || e.length > 254) return null;
  let local = e.slice(0, at).split("+")[0];
  let domaine = e.slice(at + 1);
  if (domaine === "googlemail.com") domaine = "gmail.com";
  if (domaine === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domaine}` : null;
}

/** Empreinte « banni|<e-mail normalisé> » (20 caractères), avec la fonction HMAC du Worker (bucket). null sans e-mail. */
export async function empreinteBanni(bucket, cfg, email) {
  const n = normaliserEmail(email);
  return n ? bucket(cfg, `banni|${n}`) : null;
}
