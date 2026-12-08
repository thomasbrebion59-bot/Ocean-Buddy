// Modération de l'étape 2 (TRIBU-CONTRAT.md § A.6, § B.10, § C.6) : la MÊME file que les retours (GET /moderation),
// les MÊMES routes (POST /moderation), réservées au fondateur (OWNER_SUB, vérifié par src/retours.js avant d'arriver ici).
// Branchée sur src/retours.js par index.js (outil « moderation ») : si la migration 0004 n'est pas appliquée, rien ne change.
//
// Une tribu est privée : le fondateur ne la lit pas. Seuls les textes d'une tribu SIGNALÉE entrent dans la file (nom, surnoms,
// objets), sans aucun identifiant de compte ni empreinte. Le fondateur voit la position exacte des pépites en attente
// (zones sensibles, lien avec le spot) : jamais dans une autre réponse.

import { MOTIFS_MODERATION, effacerPhotosR2, spotConnu } from "./retours.js";
import { tablesCommunaute, idRe } from "./communaute.js";
import { recalculerGardien } from "./pepites.js";
import { effacerTribu } from "./tribus.js";

const Q_RE = idRe("q"), A_RE = idRe("a"), G_RE = idRe("g"), T_RE = idRe("t");
export const ACTIONS_COMMUNAUTE = ["publier_question", "refuser_question", "publier_reponse", "refuser_reponse", "valider_pepite", "refuser_pepite",
  "garder_discret", "lever_discret", "classer_local", "verifier", "retirer_verifie"];
const ACTIONS_PARTAGEES = ["masquer", "retablir", "classer_signalements", "restreindre", "lever"];
export const MOTIFS_COMMUNAUTE = [...MOTIFS_MODERATION, "zone_sensible", "local"];
const PSEUDO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;

function typeDe(cible) {
  if (typeof cible !== "string") return null;
  if (Q_RE.test(cible)) return "question";
  if (A_RE.test(cible)) return "reponse";
  if (G_RE.test(cible)) return "pepite";
  if (T_RE.test(cible)) return "tribu";
  return null;
}

/** Nombre d'éléments à modérer en plus des retours (0 sans la migration 0004). */
export async function aModererCommunaute(db) {
  if (!(await tablesCommunaute(db))) return 0;
  const r = await db.prepare(
    `SELECT (SELECT COUNT(*) FROM questions_spots WHERE etat = 'attente') + (SELECT COUNT(*) FROM reponses_questions WHERE etat = 'attente')
          + (SELECT COUNT(*) FROM pepites WHERE statut IN ('en_attente','discrete'))
          + (SELECT COUNT(*) FROM (SELECT DISTINCT cible_type, cible_id FROM alertes_locales WHERE ouvert = 1 AND cible_type = 'spot'))
          + (SELECT COUNT(*) FROM (SELECT DISTINCT cible_type, cible_id FROM signalements_contenus WHERE ouvert = 1)) AS n`,
  ).first();
  return r?.n ?? 0;
}

/** Listes ajoutées à GET /moderation. */
export async function fileCommunaute(db) {
  if (!(await tablesCommunaute(db))) return {};
  const signale = (type) => `(SELECT COUNT(*) FROM signalements_contenus s WHERE s.cible_type = '${type}' AND s.cible_id = x.id AND s.ouvert = 1)`;
  const { results: questions } = await db.prepare(
    `SELECT x.id, x.spot_id, x.texte, x.etat, x.cree_le, ${signale("question")} AS signale FROM questions_spots x
     WHERE x.etat = 'attente' OR (x.etat IN ('visible','masque') AND ${signale("question")} > 0) ORDER BY x.cree_le LIMIT 50`,
  ).all();
  const { results: reponses } = await db.prepare(
    `SELECT x.id, x.question_id, q.texte AS q_texte, q.spot_id, x.texte, x.etat, x.cree_le, ${signale("reponse")} AS signale
     FROM reponses_questions x JOIN questions_spots q ON q.id = x.question_id
     WHERE x.etat = 'attente' OR (x.etat IN ('visible','masque') AND ${signale("reponse")} > 0) ORDER BY x.cree_le LIMIT 50`,
  ).all();
  const { results: pepites } = await db.prepare(
    `SELECT x.*, ${signale("pepite")} AS signale, (SELECT id FROM pepite_photos p WHERE p.pepite_id = x.id AND p.etat IN ('attente','validee') ORDER BY rang LIMIT 1) AS photo_id
     FROM pepites x WHERE x.statut IN ('en_attente','discrete') OR (x.statut IN ('publiee','masquee') AND ${signale("pepite")} > 0)
     ORDER BY CASE x.statut WHEN 'discrete' THEN 0 ELSE 1 END, x.cree_le LIMIT 50`,
  ).all();
  const { results: locaux } = await db.prepare(
    `SELECT a.cible_type, a.cible_id, COUNT(*) AS nombre, MIN(a.cree_le) AS cree_le, g.spot_id AS pepite_spot
     FROM alertes_locales a LEFT JOIN pepites g ON a.cible_type = 'pepite' AND g.id = a.cible_id
     WHERE a.ouvert = 1 GROUP BY a.cible_type, a.cible_id ORDER BY MIN(a.cree_le) LIMIT 100`,
  ).all();
  const { results: sig } = await db.prepare("SELECT cible_type, cible_id, motif, precision, avec_compte, cree_le FROM signalements_contenus WHERE ouvert = 1 ORDER BY cree_le LIMIT 100").all();
  // Textes d'une tribu signalée : nom, surnoms et objets écrits à la main, sans identifiant ni empreinte.
  const tribus = new Map();
  for (const id of new Set(sig.filter((s) => s.cible_type === "tribu").map((s) => s.cible_id))) {
    const tr = await db.prepare("SELECT nom FROM tribus WHERE id = ?1").bind(id).first();
    if (!tr) continue;
    const { results: s } = await db.prepare("SELECT surnom FROM tribu_membres WHERE tribu_id = ?1 ORDER BY rejoint_le").bind(id).all();
    const { results: o } = await db.prepare("SELECT libelle FROM tribu_sac WHERE tribu_id = ?1 AND libelle IS NOT NULL ORDER BY cree_le").bind(id).all();
    tribus.set(id, { nom: tr.nom, surnoms: s.map((x) => x.surnom), objets: o.map((x) => x.libelle) });
  }
  return {
    questions: questions.map((x) => ({ id: x.id, spot: x.spot_id, texte: x.texte, etat: x.etat, signale: x.signale, creeLe: x.cree_le })),
    reponses: reponses.map((x) => ({ id: x.id, question: x.question_id, questionTexte: x.q_texte, spot: x.spot_id, texte: x.texte, etat: x.etat, signale: x.signale, creeLe: x.cree_le })),
    pepites: pepites.map((x) => ({
      id: x.id, spot: x.spot_id, type: x.type, categorie: x.categorie, ambiance: x.ambiance, activite: x.activite, niveauMin: x.niveau_min, danger: x.danger,
      texte: x.texte, visibilite: x.visibilite, statut: x.statut, position: { lat: x.lat, lon: x.lon },
      zone: x.zone_lat === null ? null : { lat: x.zone_lat, lon: x.zone_lon, rayon: x.zone_rayon }, distanceKm: x.distance_km,
      photo: x.photo_id ? { url: `/api/v1/pepites/photo?id=${x.photo_id}` } : null, signale: x.signale, creeLe: x.cree_le,
    })),
    locaux: locaux.map((x) => ({ cibleType: x.cible_type, cible: x.cible_id, spot: x.cible_type === "spot" ? x.cible_id : x.pepite_spot, nombre: x.nombre, creeLe: x.cree_le })),
    signalementsContenus: sig.map((s) => ({ cibleType: s.cible_type, cible: s.cible_id, motif: s.motif, precision: s.precision, avecCompte: s.avec_compte === 1, creeLe: s.cree_le,
      ...(s.cible_type === "tribu" ? { textes: tribus.get(s.cible_id) ?? null } : {}) })),
  };
}

/**
 * Décision du fondateur sur un contenu de l'étape 2. Renvoie null si l'action ne le concerne pas (elle reste aux retours).
 * Outils : { json, HttpError, logEvent }.
 */
export async function deciderCommunaute(ctx, body, { json, HttpError, logEvent }) {
  const { action, cible } = body;
  const type = typeDe(cible);
  const nouvelle = ACTIONS_COMMUNAUTE.includes(action);
  const surSpot = (action === "garder_discret" || action === "classer_local") && typeof cible === "string" && spotConnu(cible);
  if (!nouvelle && !(ACTIONS_PARTAGEES.includes(action) && type)) return null;
  const db = ctx.env.DB, now = ctx.now();
  if (!(await tablesCommunaute(db))) throw new HttpError(404, "introuvable");
  const motif = body.motif === undefined || body.motif === null ? null : body.motif;
  if (motif !== null && !MOTIFS_COMMUNAUTE.includes(motif)) throw new HttpError(400, "champ_invalide");
  const journal = (c, m = motif) => db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(c, action, m, now);
  const ok = () => json(200, { ok: true });

  // Badge « vérifié » (écoles, clubs, shapers), posé à la main : la cible est le pseudo, jamais un identifiant de compte.
  if (action === "verifier" || action === "retirer_verifie") {
    if (typeof cible !== "string" || !PSEUDO_RE.test(cible)) throw new HttpError(400, "champ_invalide");
    const p = await db.prepare("SELECT user_id FROM profils_publics WHERE pseudo_cle = ?1").bind(cible.toLowerCase()).first();
    if (!p) throw new HttpError(404, "introuvable");
    await db.batch([db.prepare("UPDATE profils_publics SET verifie = ?2 WHERE user_id = ?1").bind(p.user_id, action === "verifier" ? 1 : 0), journal(cible.toLowerCase())]);
    return ok();
  }
  // « Je suis du coin » sur la fiche d'un spot : rien ne change dans le catalogue.
  if (surSpot) {
    const stmts = [db.prepare("UPDATE alertes_locales SET ouvert = 0 WHERE cible_type = 'spot' AND cible_id = ?1").bind(cible), journal(cible)];
    if (action === "garder_discret") {
      // Les secrets de ce spot redeviennent privés (« Moi seul ») ; les accès accordés sont retirés.
      stmts.push(db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE etat IN ('attente','acceptee') AND pepite_id IN (SELECT id FROM pepites WHERE spot_id = ?1 AND type = 'secret')").bind(cible, now));
      stmts.push(db.prepare("DELETE FROM pepite_tribus WHERE pepite_id IN (SELECT id FROM pepites WHERE spot_id = ?1 AND type = 'secret')").bind(cible));
      stmts.push(db.prepare("UPDATE pepites SET visibilite = 'moi', motif = 'local', maj_le = ?2 WHERE spot_id = ?1 AND type = 'secret'").bind(cible, now));
    }
    await db.batch(stmts);
    await recalculerGardien(db, cible, now);
    return ok();
  }
  if (!type) throw new HttpError(400, "champ_invalide");
  const attendu = { publier_question: "question", refuser_question: "question", publier_reponse: "reponse", refuser_reponse: "reponse" }[action]
    ?? (["valider_pepite", "refuser_pepite", "garder_discret", "lever_discret", "classer_local"].includes(action) ? "pepite" : null);
  if (attendu && attendu !== type) throw new HttpError(400, "champ_invalide");

  if (type === "question" || type === "reponse") {
    const table = type === "question" ? "questions_spots" : "reponses_questions";
    const r = await db.prepare(`SELECT id, user_id FROM ${table} WHERE id = ?1`).bind(cible).first();
    if (!r) throw new HttpError(404, "introuvable");
    const stmts = [journal(cible)];
    const fermerSig = db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = ?1 AND cible_id = ?2").bind(type, cible);
    switch (action) {
      case "publier_question": case "publier_reponse":
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'visible', motif = NULL, maj_le = ?2 WHERE id = ?1`).bind(cible, now)); break;
      case "refuser_question": case "refuser_reponse":
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'refuse', motif = ?2, maj_le = ?3 WHERE id = ?1`).bind(cible, motif ?? "autre", now)); break;
      case "masquer":
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'masque', motif = ?2, maj_le = ?3 WHERE id = ?1`).bind(cible, motif ?? "autre", now), fermerSig); break;
      case "retablir":
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'visible', motif = NULL, maj_le = ?2 WHERE id = ?1`).bind(cible, now), fermerSig); break;
      case "classer_signalements": stmts.push(fermerSig); break;
      case "restreindre": stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(r.user_id, now)); break;
      case "lever": stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(r.user_id)); break;
      default: throw new HttpError(400, "champ_invalide");
    }
    await db.batch(stmts);
    return ok();
  }

  if (type === "tribu") {
    // Une tribu masquée est effacée (membres, liens, contenu) ; chaque ancien membre lit ensuite, 30 jours durant,
    // « Cette tribu a été fermée par la modération. » (table tribu_fermetures : l'id seul, aucun texte gardé).
    if (!(await db.prepare("SELECT 1 AS x FROM tribus WHERE id = ?1").bind(cible).first())) throw new HttpError(404, "introuvable");
    if (action === "masquer") {
      await db.batch([
        db.prepare("INSERT INTO tribu_fermetures (tribu_id, user_id, le) SELECT tribu_id, user_id, ?2 FROM tribu_membres WHERE tribu_id = ?1 ON CONFLICT DO NOTHING").bind(cible, now),
        ...effacerTribu(db, cible),
        journal(cible),
      ]);
    }
    else if (action === "classer_signalements") await db.batch([db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = 'tribu' AND cible_id = ?1").bind(cible), journal(cible)]);
    else throw new HttpError(400, "champ_invalide");
    logEvent({ evt: "moderation", reason: `tribu_${action}` });
    return ok();
  }

  // Pépites et secrets.
  const g = await db.prepare("SELECT id, user_id, spot_id, statut FROM pepites WHERE id = ?1").bind(cible).first();
  if (!g) throw new HttpError(404, "introuvable");
  const stmts = [journal(cible)];
  const fermerSig = db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = 'pepite' AND cible_id = ?1").bind(cible);
  const fermerLocal = db.prepare("UPDATE alertes_locales SET ouvert = 0 WHERE cible_type = 'pepite' AND cible_id = ?1").bind(cible);
  let r2 = false;
  switch (action) {
    case "valider_pepite": {
      const ph = await db.prepare("SELECT id FROM pepite_photos WHERE pepite_id = ?1 AND etat IN ('attente','validee') ORDER BY rang LIMIT 1").bind(cible).first();
      if (!ph) throw new HttpError(409, "sans_photo");
      if (!["en_attente", "publiee"].includes(g.statut)) throw new HttpError(409, "statut_bloque");
      stmts.push(db.prepare("UPDATE pepite_photos SET etat = 'validee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(ph.id, now));
      stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now));
      break;
    }
    case "refuser_pepite":
      stmts.push(db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE pepite_id = ?1").bind(cible, now));
      stmts.push(db.prepare("UPDATE pepite_photos SET etat = 'refusee', motif = ?2, maj_le = ?3 WHERE pepite_id = ?1").bind(cible, motif ?? "autre", now));
      stmts.push(db.prepare("UPDATE pepites SET statut = 'refusee', motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now));
      stmts.push(db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE pepite_id = ?1 AND etat IN ('attente','acceptee')").bind(cible, now));
      stmts.push(fermerSig, fermerLocal);
      r2 = true;
      break;
    case "garder_discret":
      // Reste privée : « Moi seul », plus aucun partage ni accès ; l'auteur voit le motif « local ».
      stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', visibilite = 'moi', motif = 'local', maj_le = ?2 WHERE id = ?1").bind(cible, now));
      stmts.push(db.prepare("DELETE FROM pepite_tribus WHERE pepite_id = ?1").bind(cible));
      stmts.push(db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE pepite_id = ?1 AND etat IN ('attente','acceptee')").bind(cible, now));
      stmts.push(fermerLocal);
      break;
    case "lever_discret": case "classer_local":
      stmts.push(fermerLocal);
      if (g.statut === "discrete") stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now));
      break;
    case "masquer":
      stmts.push(db.prepare("UPDATE pepites SET statut = 'masquee', motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now), fermerSig);
      break;
    case "retablir":
      if (!(await db.prepare("SELECT 1 AS x FROM pepite_photos WHERE pepite_id = ?1 AND etat = 'validee'").bind(cible).first())) throw new HttpError(409, "sans_photo");
      stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now), fermerSig);
      break;
    case "classer_signalements": stmts.push(fermerSig); break;
    case "restreindre": stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(g.user_id, now)); break;
    case "lever": stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(g.user_id)); break;
    default: throw new HttpError(400, "champ_invalide");
  }
  await db.batch(stmts);
  await recalculerGardien(db, g.spot_id, now);
  if (r2) await effacerPhotosR2(ctx.env, ctx.now, logEvent);
  return ok();
}
