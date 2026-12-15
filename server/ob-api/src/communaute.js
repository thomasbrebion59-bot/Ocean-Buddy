// Étape 2 de la communauté : ce qui est commun aux questions (src/questions.js), aux pépites et spots secrets
// (src/pepites.js) et aux tribus de voyage (src/tribus.js). Contrat : server/ob-api/TRIBU-CONTRAT.md § 0 et § 1.
//
// Règles tenues ici :
//   - FERMÉ par défaut : chaque service s'ouvre seulement si son interrupteur vaut "1" exactement, avec ses dépendances
//     (A et B : RETOURS_OUVERTS = "1" ; B : liaison R2 ; C : secret TRIBUS_LIEN_CLE). Sans la migration 0004 : fermé ;
//   - écrire = compte + profil public (règles à jour, case « 15 ans et plus » cochée), compte non restreint ;
//   - empreintes HMAC identiques à celles des retours (« auteur|sub » signé, « auteur|sub|id » non signé) ;
//   - jamais de user_id, d'e-mail ni d'IP dans une réponse ; journaux {evt, route, status, reason} seulement.

import { configRetours, tablesPresentes } from "./retours.js";
import { nettoyerTexte, longueur } from "./notify.js";
import { MOTIFS_SIGNALEMENT } from "./retours.js";
import { tablesMotifs, lireIllegal, accuserReception, SUR_CONFLIT_ILLEGAL, SUR_CONFLIT_DISCRET } from "./motifs.js";
import { AGE_CONTENUS } from "./age.js";
import { blocagesDe, cleSigne } from "./retours.js";

export const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
export const AGE_MIN = AGE_CONTENUS; // seuil unique : src/age.js
export const SPOT_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/;
export const MOTIFS_CONTENU = [...MOTIFS_SIGNALEMENT, "local"];
// Signaleur « fiable » (GENS-CONTRAT.md § 3.3) : compte de 7 jours au moins, avec profil, sans restriction, et moins de 3
// signalements « mineur » ou « rencontre » jugés infondés. Lui seul déclenche une mesure automatique (« discret », personnes).
export const FIABLE_APRES_MS = 7 * 86_400_000;
export const INFONDES_MAX = 3;
/** Condition SQL : `col` (user_id du signaleur) est fiable à l'instant `now` (paramètre SQL, ex. « ?2 »). Migration 0009. */
export const sqlFiable = (col, now) => `EXISTS (SELECT 1 FROM accounts fa JOIN profils_publics fp ON fp.user_id = fa.user_id
  WHERE fa.user_id = ${col} AND fa.created_at <= ${now} - ${FIABLE_APRES_MS} AND fp.restreint_le IS NULL AND fp.signalements_infondes < ${INFONDES_MAX})`;

export const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
export const absent = (v) => v === undefined || v === null;
export function entier(raw, defaut, min, max) {
  const n = Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
}
export function idAleatoire(prefixe) {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return prefixe + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export const idRe = (prefixe) => new RegExp(`^${prefixe}_[a-z0-9]{16,32}$`);
export const marques = (n, depart = 1) => Array.from({ length: n }, (_, i) => `?${i + depart}`).join(",");

/** Réglages des trois services. Seul "1" exactement ouvre ; toute autre valeur (ou l'absence) ferme. */
export function configCommunaute(env) {
  const r = configRetours(env);
  const un = (v) => String(v ?? "").trim() === "1";
  const r2 = !!env.RETOURS_PHOTOS && typeof env.RETOURS_PHOTOS.put === "function";
  const cleLien = String(env.TRIBUS_LIEN_CLE ?? "");
  return {
    retours: r,
    questions: r.ouverts && un(env.QUESTIONS_OUVERTES),
    // "0" exactement retire la relecture systématique ; toute autre valeur la garde.
    relecture: String(env.QUESTIONS_RELECTURE ?? "1").trim() !== "0",
    questionsBudget: entier(env.QUESTIONS_BUDGET_JOUR, 100, 1, 5000),
    reponsesBudget: entier(env.REPONSES_BUDGET_JOUR, 300, 1, 10000),
    pepites: r.ouverts && r2 && un(env.PEPITES_OUVERTES),
    pepitesBudget: entier(env.PEPITES_BUDGET_JOUR, 50, 1, 2000),
    pepitesPhotosBudget: entier(env.PEPITES_PHOTOS_BUDGET_JOUR, 50, 1, 2000),
    pepitesFileMax: entier(env.PEPITES_FILE_MAX, 200, 1, 5000),
    demandesBudget: entier(env.DEMANDES_BUDGET_JOUR, 100, 1, 5000),
    locauxBudget: entier(env.LOCAUX_BUDGET_JOUR, 100, 1, 5000),
    tribus: un(env.TRIBUS_OUVERTES) && cleLien.length >= 32,
    cleLien: cleLien.length >= 32 ? cleLien : null,
    tribusBudget: entier(env.TRIBUS_BUDGET_JOUR, 100, 1, 5000),
    tribusEcrituresBudget: entier(env.TRIBUS_ECRITURES_BUDGET_JOUR, 5000, 1, 100000),
    // Plafond par compte et par jour, toutes tribus confondues : un seul compte ne vide jamais le budget global.
    tribusEcrituresCompte: entier(env.TRIBUS_ECRITURES_COMPTE_JOUR, 500, 1, 5000),
    // D. Apports aux fiches (src/apports.js) : relecture humaine de chaque apport, sans réglage pour la retirer.
    apports: r.ouverts && un(env.APPORTS_OUVERTS),
    apportsBudget: entier(env.APPORTS_BUDGET_JOUR, 100, 1, 5000),
    apportsFileMax: entier(env.APPORTS_FILE_MAX, 200, 1, 5000),
    // Contenu des gens (GENS-CONTRAT.md § 8.1) : bons plans, pièges, coutumes, récits ; demande APPORTS_OUVERTS.
    // GENS-CONTRAT.md § 8.1 : seul "1" exactement ouvre (sans espace).
    gens: r.ouverts && un(env.APPORTS_OUVERTS) && env.GENS_CONTENUS_OUVERTS === "1",
    // Contenus rattachés à un établissement (§ 2.8) : fermé, toute cible « etablissement » répond 400 lieu_inconnu.
    etablissements: r.ouverts && un(env.APPORTS_OUVERTS) && env.ETABLISSEMENTS_OUVERTS === "1",
    // E. « Proposer un spot » (src/propositions.js) : relecture humaine de chaque proposition, jamais publique, jamais
    // ajoutée seule au catalogue. Même dépendance que les apports (RETOURS_OUVERTS = "1").
    propositions: r.ouverts && un(env.PROPOSITIONS_OUVERTES),
    propositionsBudget: entier(env.PROPOSITIONS_BUDGET_JOUR, 50, 1, 2000),
    propositionsFileMax: entier(env.PROPOSITIONS_FILE_MAX, 200, 1, 5000),
  };
}

/** Les tables des migrations 0003, 0004 ET 0005 existent-elles ? Sinon les trois services restent fermés. */
const vues = new WeakMap();
const TABLES_0004 = ["reponse_mercis", "pepites", "pepite_photos", "pepite_tribus", "pepite_mercis", "secret_demandes", "alertes_locales",
  "signalements_contenus", "gardiens_spots", "tribus", "tribu_membres", "tribu_invitations", "tribu_spots", "tribu_votes", "tribu_dispos", "tribu_sac",
  "tribu_exclus", "tribu_fermetures"]; // les deux dernières : migration 0005 (correctifs)
export async function tablesCommunaute(db) {
  if (vues.get(db) === true) return true;
  try {
    if (!(await tablesPresentes(db))) return false;
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN (${TABLES_0004.map((t) => `'${t}'`).join(",")})`).first();
    // questions_spots recréée par 0004 (colonne texte_norme) : sinon c'est encore la table vide de 0003.
    const q = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'questions_spots'").first();
    const ok = r?.n === TABLES_0004.length && /texte_norme/.test(q?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

export function erreur(HttpError, status, code, extra) {
  const e = new HttpError(status, code);
  if (extra) e.extra = extra;
  return e;
}

/**
 * Outils partagés, construits avec ceux de index.js :
 * { json, limit, guardCall, readBody, HttpError, logEvent, requireUser, optionalUser, ensureAccount, bucket }.
 */
export function outilsCommunaute(t) {
  const { limit, readBody, HttpError, requireUser, optionalUser, ensureAccount, bucket, marquerBanni } = t;
  const memo = new Map();
  async function hmac(ctx, texte) {
    const k = `${ctx.cfg.hashKey}|${texte}`;
    if (!memo.has(k)) {
      if (memo.size > 4000) memo.clear();
      memo.set(k, await bucket(ctx.cfg, texte));
    }
    return memo.get(k);
  }
  /** Empreinte publique : la même que sur les retours signés ; propre au contenu sinon. */
  const empreinte = (ctx, sub, id, signe) => hmac(ctx, signe ? `auteur|${sub}` : `auteur|${sub}|${id}`);
  /** Clé de masque (« Masquer cet auteur ») : celles des retours. Contenu signé : « bloc|sub », la même pour tous ses contenus
   *  signés. Contenu NON signé : « bloc-anon|sub|id », propre à ce contenu (sinon masquer deux contenus anonymes dirait
   *  s'ils viennent de la même personne). */
  const cleMasque = (ctx, sub, signe, id) => hmac(ctx, signe ? `bloc|${sub}` : `bloc-anon|${sub}|${id}`);
  /** Empreinte d'un membre DANS une tribu : n'a de sens que dans cette tribu. */
  const empreinteTribu = (ctx, tribu, sub) => hmac(ctx, `tribu|${tribu}|${sub}`);

  /** Lecteur connecté (ou null). Un jeton périmé vaut lecture publique. */
  async function lecteur(ctx) {
    try { return await optionalUser(ctx); } catch { return null; }
  }
  /** Masques de la personne qui lit, et comptes qui l'ont bloquée (blocage réciproque, GENS-CONTRAT.md § 3.2). */
  async function masquesDe(ctx, u) {
    if (!u) return null;
    return blocagesDe(ctx.env.DB, u.sub, await hmac(ctx, `bloc|${u.sub}`));
  }
  /** rows : { id, user_id, signe, pseudo, majeur? } ; retire les auteurs masqués par la personne qui lit, et les contenus
   *  signés de ceux qui l'ont bloquée. */
  async function filtrerMasques(ctx, rows, masques) {
    if (!masques || (!masques.size && !masques.bloqueurs.size)) return rows;
    const out = [];
    for (const r of rows) {
      const signe = cleSigne(r);
      if (signe && masques.bloqueurs.has(r.user_id)) continue;
      if (!masques.has(await cleMasque(ctx, r.user_id, signe, r.id))) out.push(r);
    }
    return out;
  }
  const avecCompte = (ctx) => /^Bearer /.test(ctx.request.headers.get("authorization") ?? "") || /(?:^|[;\s])(?:__Host-|__Secure-)?ob_(?:at|rt)=/.test(ctx.request.headers.get("cookie") ?? "");
  const cacheLecture = (ctx) => (avecCompte(ctx) ? "private, no-store" : "public, max-age=60");

  async function lireCorps(ctx, max) {
    try {
      return await readBody(ctx.request, max);
    } catch (e) {
      if (e instanceof HttpError && e.status === 413) throw e;
      throw new HttpError(400, "champ_invalide");
    }
  }
  async function profil(ctx, sub) {
    return ctx.env.DB.prepare("SELECT * FROM profils_publics WHERE user_id = ?1").bind(sub).first();
  }
  /** Écrire : compte + profil à jour (règles, 15 ans et plus), compte non restreint. Renvoie { u, p }. */
  async function ecrivain(ctx, u) {
    u ??= await requireUser(ctx);
    await ensureAccount(ctx, u.sub);
    const p = await profil(ctx, u.sub);
    if (!p) throw new HttpError(403, "profil_requis");
    // Compte banni (GENS-CONTRAT.md § 3.7) : l'empreinte de son e-mail est écrite à cette écriture, avant tout refus (règles
    // à accepter comprises).
    if (p.banni_le && marquerBanni) await marquerBanni(ctx, u.sub);
    if (p.regles_version !== configRetours(ctx.env).regles) throw new HttpError(403, "regles_requises");
    if (p.restreint_le) throw new HttpError(403, "compte_restreint");
    return { u, p };
  }
  const ecritures = (ctx, sub) => limit(ctx, "retours-ecrire", sub, [[20, MIN]]);
  const estFondateur = (ctx, u) => {
    const owner = configRetours(ctx.env).owner;
    return !!(owner && u && u.sub === owner);
  };

  /** Précision facultative d'un signalement (300 caractères au plus, texte nettoyé). */
  function precisionDe(body) {
    if (absent(body.precision)) return null;
    if (typeof body.precision !== "string" || body.precision.length > 1200) throw new HttpError(400, "champ_invalide");
    const p = nettoyerTexte(body.precision).replace(/\s+/g, " ") || null;
    if (p && longueur(p) > 300) throw new HttpError(400, "champ_invalide");
    return p;
  }
  /**
   * Motif « illegal » (DSA art. 16) : compte, explication de 10 à 1 000 caractères et case de bonne foi obligatoires.
   * null pour un autre motif. Sans la migration 0006 : 400 champ_invalide.
   */
  async function illegalDe(ctx, body, u) {
    if (body.motif !== "illegal") return null;
    return lireIllegal(body, u, { nettoyerTexte, HttpError, disponible: await tablesMotifs(ctx.env.DB) });
  }
  /**
   * Signalement d'un contenu (question, réponse, pépite, tribu). Limites des retours : avec compte 10 par heure et 30 par jour ;
   * sans compte 5 par jour et par IP. Renvoie { n, accuse } : n = nombre de signalements OUVERTS faits avec un compte sur
   * cette cible (0 si ce signalement existait déjà ou sans compte) ; accuse = accusé de réception (avec un compte, migration 0006).
   */
  async function signalerContenu(ctx, { type, id, u, motif, precision, illegal = null }) {
    let auteur;
    if (u) {
      // Un signalement connecté est une écriture : 403 compte_banni pour un e-mail banni (GENS-CONTRAT.md § 3.7), avant tout comptage.
      await ensureAccount(ctx, u.sub);
      await limit(ctx, "contenus-signaler", u.sub, [[10, HOUR], [30, DAY]]);
      auteur = u.sub;
    } else {
      await limit(ctx, "contenus-signaler-ip", ctx.ip, [[5, DAY]]);
      auteur = `ip:${await bucket(ctx.cfg, `signal|${ctx.ip}`)}`;
    }
    const db = ctx.env.DB, now = ctx.now();
    const ins = (await tablesMotifs(db))
      ? await db.prepare(
        // Motif « illegal » après un premier signalement de la même personne : la ligne est mise à jour et rouverte (motifs.js).
        `INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(cible_type, cible_id, auteur) ${illegal ? SUR_CONFLIT_ILLEGAL : motif === "discret" ? "DO NOTHING" : SUR_CONFLIT_DISCRET}`,
      ).bind(type, id, auteur, u ? 1 : 0, motif, precision, illegal?.explication ?? null, illegal ? now : null, now).run()
      : await db.prepare(
        "INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, precision, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT DO NOTHING",
      ).bind(type, id, auteur, u ? 1 : 0, motif, precision, now).run();
    const accuse = await accuserReception(db, u, type, id, motif, now);
    if (!ins?.meta?.changes || !u) return { n: 0, accuse };
    // « discret » n'est pas une faute : il n'entre jamais dans le compte des 3 signalements qui masquent.
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM signalements_contenus WHERE cible_type = ?1 AND cible_id = ?2 AND avec_compte = 1 AND ouvert = 1 AND motif <> 'discret'").bind(type, id).first();
    return { n, accuse };
  }

  return { hmac, empreinte, cleMasque, empreinteTribu, lecteur, masquesDe, filtrerMasques, avecCompte, cacheLecture, lireCorps, profil, ecrivain,
    ecritures, estFondateur, precisionDe, illegalDe, signalerContenu };
}
