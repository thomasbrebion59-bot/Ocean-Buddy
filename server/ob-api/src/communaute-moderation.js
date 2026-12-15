// Modération de l'étape 2 (TRIBU-CONTRAT.md § A.6, § B.10, § C.6) : la MÊME file que les retours (GET /moderation),
// les MÊMES routes (POST /moderation), réservées au fondateur (OWNER_SUB, vérifié par src/retours.js avant d'arriver ici).
// Branchée sur src/retours.js par index.js (outil « moderation ») : si la migration 0004 n'est pas appliquée, rien ne change.
//
// Une tribu est privée : le fondateur ne la lit pas. Seuls les textes d'une tribu SIGNALÉE entrent dans la file (nom, surnoms,
// objets), sans aucun identifiant de compte ni empreinte. Le fondateur voit la position exacte des pépites en attente
// (zones sensibles, lien avec le spot) : jamais dans une autre réponse.

import { MOTIFS_MODERATION, effacerPhotosR2, spotConnu } from "./retours.js";
import { tablesCommunaute, idRe, erreur } from "./communaute.js";
import { recalculerGardien } from "./pepites.js";
import { effacerTribu } from "./tribus.js";
import { nettoyerTexte } from "./notify.js";
import { fileApports, aModererApports, tablesApports, relectureDe, indexEtablissements, CONTROLES } from "./apports.js";
import { filtrerConseil } from "./retours-filtre.js";
import { filePropositions, aModererPropositions, deciderProposition, tablesPropositions, N_RE } from "./propositions.js";
import { filePersonnes, aModererPersonnes, deciderPersonne } from "./personnes.js";
import { fileQuiYVa, aModererQuiYVa, deciderQuiYVa } from "./qui-y-va.js";
import { tablesMotifs, exposePour, exposesSelect, exposesRestriction, exposesLevee, informerSignaleurs, lireFaits, exigerFaits } from "./motifs.js";

const Q_RE = idRe("q"), A_RE = idRe("a"), G_RE = idRe("g"), T_RE = idRe("t"), C_RE = idRe("c"), M_RE = idRe("m");
export const ACTIONS_COMMUNAUTE = ["publier_question", "refuser_question", "publier_reponse", "refuser_reponse", "valider_pepite", "refuser_pepite",
  "garder_discret", "lever_discret", "classer_local", "verifier", "retirer_verifie", "publier_apport", "refuser_apport", "droit_de_reponse"];
const ACTIONS_PARTAGEES = ["masquer", "retablir", "classer_signalements", "restreindre", "lever"];
// Contenu des gens (GENS-CONTRAT.md § 2.4) : personne privée, diffamation, autopromotion, hors du lieu, lieu fragile.
export const MOTIFS_COMMUNAUTE = [...MOTIFS_MODERATION, "zone_sensible", "local", "personne_privee", "diffamation", "autopromotion", "hors_lieu", "lieu_fragile"];
const QUI_REPONSE = ["etablissement", "personne"];
const PSEUDO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;

function typeDe(cible) {
  if (typeof cible !== "string") return null;
  if (Q_RE.test(cible)) return "question";
  if (A_RE.test(cible)) return "reponse";
  if (G_RE.test(cible)) return "pepite";
  if (T_RE.test(cible)) return "tribu";
  if (C_RE.test(cible)) return "apport";
  if (N_RE.test(cible)) return "proposition";
  return null;
}

/** Nombre d'éléments à modérer en plus des retours (0 sans la migration 0004). */
export async function aModererCommunaute(db) {
  if (!(await tablesCommunaute(db))) return 0;
  const r = await db.prepare(
    `SELECT (SELECT COUNT(*) FROM questions_spots WHERE etat = 'attente') + (SELECT COUNT(*) FROM reponses_questions WHERE etat = 'attente')
          + (SELECT COUNT(*) FROM pepites WHERE statut IN ('en_attente','discrete'))
          + (SELECT COUNT(*) FROM (SELECT DISTINCT cible_type, cible_id FROM alertes_locales WHERE ouvert = 1 AND cible_type = 'spot'))
          + (SELECT COUNT(*) FROM (SELECT DISTINCT cible_type, cible_id FROM signalements_contenus WHERE ouvert = 1 AND cible_type NOT IN ('personne','depart','demande'))) AS n`,
  ).first();
  return (r?.n ?? 0) + (await aModererApports(db)) + (await aModererPropositions(db)) + (await aModererPersonnes(db)) + (await aModererQuiYVa(db)) + (await aContester(db));
}

/** Listes ajoutées à GET /moderation. ctx : index des établissements (relecture « commerce »). */
export async function fileCommunaute(db, ctx) {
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
  const illegal = (await tablesMotifs(db)) ? "explication, bonne_foi_le" : "NULL AS explication, NULL AS bonne_foi_le";
  // Les signalements d'une personne (cible u_…) ont leur propre liste, par dossier : « personnes » (src/personnes.js).
  const { results: sig } = await db.prepare(`SELECT cible_type, cible_id, motif, precision, ${illegal}, avec_compte, cree_le FROM signalements_contenus WHERE ouvert = 1
    AND cible_type NOT IN ('personne','depart','demande') ORDER BY CASE motif WHEN 'illegal' THEN 0 ELSE 1 END, cree_le LIMIT 100`).all();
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
    apports: await fileApports(db, indexEtablissements(ctx)),
    // « Proposer un spot » : propositions en attente (jamais publiques ; sans identifiant de l'auteur).
    propositions: await filePropositions(db),
    reponses: reponses.map((x) => ({ id: x.id, question: x.question_id, questionTexte: x.q_texte, spot: x.spot_id, texte: x.texte, etat: x.etat, signale: x.signale, creeLe: x.cree_le })),
    pepites: pepites.map((x) => ({
      id: x.id, spot: x.spot_id, type: x.type, categorie: x.categorie, ambiance: x.ambiance, activite: x.activite, niveauMin: x.niveau_min, danger: x.danger,
      texte: x.texte, visibilite: x.visibilite, statut: x.statut, position: { lat: x.lat, lon: x.lon },
      zone: x.zone_lat === null ? null : { lat: x.zone_lat, lon: x.zone_lon, rayon: x.zone_rayon }, distanceKm: x.distance_km,
      photo: x.photo_id ? { url: `/api/v1/pepites/photo?id=${x.photo_id}` } : null, signale: x.signale, creeLe: x.cree_le,
    })),
    locaux: locaux.map((x) => ({ cibleType: x.cible_type, cible: x.cible_id, spot: x.cible_type === "spot" ? x.cible_id : x.pepite_spot, nombre: x.nombre, creeLe: x.cree_le })),
    // Personnes signalées (GENS-CONTRAT.md § 3.3), urgentes d'abord ; décisions contestées (§ 3.5), à réexaminer.
    personnes: await filePersonnes(db, ctx?.now?.()),
    // « Qui y va ? » (lot c) : demandes en relecture (message libre) et preuves sous scellé (§ 3.6), lues par le fondateur seul.
    quiYVa: await fileQuiYVa(db, ctx?.now?.() ?? Date.now()),
    contestations: await fileContestations(db),
    signalementsContenus: sig.map((s) => ({ cibleType: s.cible_type, cible: s.cible_id, motif: s.motif, precision: s.precision, avecCompte: s.avec_compte === 1, creeLe: s.cree_le,
      ...(s.motif === "illegal" ? { explication: s.explication, bonneFoi: !!s.bonne_foi_le } : {}),
      ...(s.cible_type === "tribu" ? { textes: tribus.get(s.cible_id) ?? null } : {}) })),
  };
}

/** Décisions contestées par la route (migration 0009) : la décision, son exposé et le texte de la personne ; jamais son compte. */
async function colContestation(db) {
  const t = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'decisions_motifs'").first();
  return /conteste_le/.test(t?.sql ?? "");
}
/**
 * Contestation à réexaminer : aucune décision n'a suivi sur la même cible (§ 3.5 : « la nouvelle décision écrit un nouvel
 * exposé »). Une personne : toute décision qui la vise ensuite ; un contenu : une décision sur ce même contenu. Lue par
 * l'index decisions_motifs_membre (user_id, cree_le).
 */
const SQL_A_CONTESTER = `d.conteste_le IS NOT NULL AND NOT EXISTS (SELECT 1 FROM decisions_motifs n WHERE n.user_id = d.user_id AND n.id <> d.id
  AND n.cree_le >= d.conteste_le AND n.cible_type = d.cible_type AND (d.cible_type = 'personne' OR n.cible_id IS d.cible_id))`;
async function aContester(db) {
  if (!(await colContestation(db))) return 0;
  return (await db.prepare(`SELECT COUNT(*) AS n FROM decisions_motifs d WHERE ${SQL_A_CONTESTER}`).first())?.n ?? 0;
}
/**
 * maintenir_decision {cible:"m_…", faits} (GENS-CONTRAT.md § 3.5) : le fondateur a réexaminé une décision contestée et la
 * garde telle quelle. Un exposé « décision maintenue » est écrit à la personne (même cible que la décision d'origine, donc la
 * contestation sort de la file, SQL_A_CONTESTER) ; les faits sont exigés : le recours promet une réponse qui explique le choix.
 * Rien d'autre ne change. Le journal ne garde que l'id de l'exposé contesté et son code, jamais un compte ni un texte.
 */
async function maintenirDecision(ctx, body, { json, HttpError, logEvent }) {
  const db = ctx.env.DB, now = ctx.now();
  if (typeof body.cible !== "string" || !M_RE.test(body.cible)) throw new HttpError(400, "champ_invalide");
  if (!(await colContestation(db))) throw new HttpError(404, "introuvable");
  const faits = lireFaits(body, nettoyerTexte, HttpError);
  const d = await db.prepare(`SELECT d.*, (${SQL_A_CONTESTER}) AS a_trancher FROM decisions_motifs d WHERE d.id = ?1`).bind(body.cible).first();
  if (!d) throw new HttpError(404, "introuvable");
  if (d.a_trancher !== 1) throw new HttpError(409, "statut_bloque"); // pas contestée, ou déjà tranchée
  if (!faits) throw new HttpError(400, "faits_requis");
  let regle;
  try { regle = JSON.parse(d.expose)?.regle?.code; } catch { regle = undefined; }
  await db.batch([
    exposePour(db, d.user_id, { type: d.cible_type, cibleId: d.cible_id, spot: d.spot_id, decision: "decision_maintenue", motif: d.motif,
      regle: typeof regle === "string" ? regle : undefined, origine: d.decision, faits, now }),
    db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'maintenir_decision', ?2, ?3)").bind(d.id, d.decision, now),
  ]);
  logEvent({ evt: "moderation", reason: "maintenir_decision" });
  return json(200, { ok: true });
}
async function fileContestations(db) {
  if (!(await colContestation(db))) return [];
  const { results } = await db.prepare(
    `SELECT id, cible_type, cible_id, spot_id, decision, motif, contestation, conteste_le, cree_le FROM decisions_motifs d WHERE ${SQL_A_CONTESTER} ORDER BY conteste_le LIMIT 50`,
  ).all();
  return results.map((x) => ({ decision: x.id, code: x.decision, cibleType: x.cible_type, cible: x.cible_id, spot: x.spot_id, motif: x.motif,
    texte: x.contestation, contesteLe: x.conteste_le, creeLe: x.cree_le }));
}

/**
 * Décision du fondateur sur un contenu de l'étape 2. Renvoie null si l'action ne le concerne pas (elle reste aux retours).
 * Outils : { json, HttpError, logEvent }.
 */
export async function deciderCommunaute(ctx, body, { json, HttpError, logEvent, bucket }) {
  // Contestation (§ 3.5) tranchée en gardant la décision : exposé « décision maintenue ».
  if (body.action === "maintenir_decision") return maintenirDecision(ctx, body, { json, HttpError, logEvent });
  // Sécurité de la personne : âge, mise en relation, signaleur abusif, bannissement (src/personnes.js).
  const pers = await deciderPersonne(ctx, body, { json, HttpError, logEvent, bucket });
  if (pers) return pers;
  // « Qui y va ? » : publier ou rejeter une demande en relecture, signaler aux autorités (src/qui-y-va.js).
  const qui = await deciderQuiYVa(ctx, body, { json, HttpError, logEvent });
  if (qui) return qui;
  // « Proposer un spot » : ses deux décisions et sa liste de motifs à elle (src/propositions.js).
  const prop = await deciderProposition(ctx, body, { json, HttpError, logEvent });
  if (prop) return prop;
  const { action, cible } = body;
  const type = typeDe(cible);
  const nouvelle = ACTIONS_COMMUNAUTE.includes(action);
  const surSpot = (action === "garder_discret" || action === "classer_local") && typeof cible === "string" && spotConnu(cible);
  if (!nouvelle && !(ACTIONS_PARTAGEES.includes(action) && type)) return null;
  const db = ctx.env.DB, now = ctx.now();
  if (!(await tablesCommunaute(db))) throw new HttpError(404, "introuvable");
  const motif = body.motif === undefined || body.motif === null ? null : body.motif;
  if (motif !== null && !MOTIFS_COMMUNAUTE.includes(motif)) throw new HttpError(400, "champ_invalide");
  const faits = lireFaits(body, nettoyerTexte, HttpError);
  const motifs = await tablesMotifs(db);
  const journal = (c, m = motif) => db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(c, action, m, now);
  const ok = () => json(200, { ok: true });
  // Exposé des motifs (DSA art. 17) et décision aux signaleurs (art. 16) : ajoutés au lot seulement avec la migration 0006.
  const avecMotifs = (f) => (motifs ? f() : []);
  // Faits obligatoires quand un exposé va être écrit sans motif précis (« autre », « illegal ») : motifs.js, exigerFaits.
  const faitsSi = (oui, m = motif) => { if (motifs && oui) exigerFaits({ motif: m, faits }, HttpError); };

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
    const secrets = "SELECT user_id, id AS cible_id, spot_id FROM pepites WHERE spot_id = ?1 AND type = 'secret' AND statut = 'publiee' AND visibilite <> 'moi'";
    const ouverte = await db.prepare("SELECT 1 AS x FROM alertes_locales WHERE cible_type = 'spot' AND cible_id = ?1 AND ouvert = 1 LIMIT 1").bind(cible).first();
    if (action === "garder_discret") faitsSi(true, motif ?? "local");
    if (action === "garder_discret") stmts.unshift(...avecMotifs(() => [exposesSelect(db, secrets, [cible], { type: "pepite", decision: "discret", motif: "local", regle: "local", faits, now })]));
    else if (ouverte) stmts.unshift(...avecMotifs(() => [exposesSelect(db, secrets, [cible], { type: "pepite", decision: "retablissement", now })]));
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
  const attendu = { publier_question: "question", refuser_question: "question", publier_reponse: "reponse", refuser_reponse: "reponse",
    publier_apport: "apport", refuser_apport: "apport", droit_de_reponse: "apport" }[action]
    ?? (["valider_pepite", "refuser_pepite", "garder_discret", "lever_discret", "classer_local"].includes(action) ? "pepite" : null);
  if (attendu && attendu !== type) throw new HttpError(400, "champ_invalide");

  // « Proposer un spot » : seulement restreindre (ou lever) l'auteur d'une proposition abusive. L'auteur est retrouvé ici,
  // jamais montré ; l'exposé des motifs est celui d'une restriction de compte (aucune nouvelle table).
  if (type === "proposition") {
    if (action !== "restreindre" && action !== "lever") throw new HttpError(400, "champ_invalide");
    if (!(await tablesPropositions(db))) throw new HttpError(404, "introuvable");
    const r = await db.prepare("SELECT user_id FROM propositions_spots WHERE id = ?1").bind(cible).first();
    if (!r) throw new HttpError(404, "introuvable");
    const stmts = [journal(cible)];
    let restriction = null;
    if (action === "restreindre") {
      stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(r.user_id, now));
      if (motifs) { restriction = await exposesRestriction(db, r.user_id, { motif: motif ?? "autre", faits, now }, HttpError); stmts.push(...restriction.stmts); }
    } else {
      stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(r.user_id));
      if (motifs) stmts.push(...(await exposesLevee(db, r.user_id, { faits, now })));
    }
    await db.batch(stmts);
    for (const spot of restriction?.spots ?? []) await recalculerGardien(db, spot, now);
    logEvent({ evt: "moderation", reason: `proposition_${action}` });
    return ok();
  }

  if (type === "question" || type === "reponse" || type === "apport") {
    // Un apport à une fiche suit le même parcours qu'une question (attente, visible, masqué, refusé) ; sa publication
    // inscrit en plus la date de vérification (« Vérifié le … »). Sans la migration 0007 : introuvable.
    if (type === "apport" && !(await tablesApports(db))) throw new HttpError(404, "introuvable");
    const table = { question: "questions_spots", reponse: "reponses_questions", apport: "apports_spots" }[type];
    const visible = type === "apport" ? "etat = 'visible', motif = NULL, verifie_le = ?2, maj_le = ?2" : "etat = 'visible', motif = NULL, maj_le = ?2";
    const r = await db.prepare(
      type === "reponse"
        ? "SELECT a.id, a.user_id, a.etat, a.motif, q.spot_id, a.cree_le FROM reponses_questions a JOIN questions_spots q ON q.id = a.question_id WHERE a.id = ?1"
        : type === "apport" ? "SELECT * FROM apports_spots WHERE id = ?1" : `SELECT id, user_id, etat, motif, spot_id, cree_le FROM ${table} WHERE id = ?1`,
    ).bind(cible).first();
    if (!r) throw new HttpError(404, "introuvable");
    // « retouche » : seulement pour refuser un contenu d'un lieu fragile (« Retire le détail qui situe le coin »).
    if (!(body.retouche === undefined || body.retouche === null)
      && (typeof body.retouche !== "boolean" || action !== "refuser_apport" || motif !== "lieu_fragile")) throw new HttpError(400, "champ_invalide");
    if (motif === "lieu_fragile" && action !== "refuser_apport") throw new HttpError(400, "champ_invalide");
    if (action === "droit_de_reponse") return droitDeReponse(ctx, r, body, { json, HttpError, journal });
    // La décision du fondateur clôt les signalements « discret » ouverts (lieux fragiles, GENS-CONTRAT.md § 2.4, point 9).
    const fermerDiscret = db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = 'apport' AND cible_id = ?1 AND motif = 'discret' AND ouvert = 1").bind(cible);
    // Masqué automatiquement (3 signalements) : mesure provisoire ; la décision de Thomas, elle, est définitive.
    const masqueAuto = r.etat === "masque" && r.motif === "signalements";
    const stmts = [journal(cible)];
    const fermerSig = db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = ?1 AND cible_id = ?2").bind(type, cible);
    const nSig = motifs ? (await db.prepare("SELECT COUNT(*) AS n FROM signalements_contenus WHERE cible_type = ?1 AND cible_id = ?2 AND ouvert = 1").bind(type, cible).first()).n : 0;
    const expose = (decision) => stmts.push(...avecMotifs(() => [exposePour(db, r.user_id, { type, cibleId: r.id, spot: r.spot_id, decision,
      motif: decision === "retablissement" ? null : motif ?? "autre", faits, dateContenu: r.cree_le, signalements: nSig || undefined, now,
      ...(body.retouche === true ? { retouche: true } : {}) })]));
    const signaleurs = (issue) => stmts.push(...avecMotifs(() => [informerSignaleurs(db, type, r.id, issue, motif, now)]));
    let restriction = null;
    switch (action) {
      case "publier_question": case "publier_reponse":
        stmts.push(db.prepare(`UPDATE ${table} SET ${visible} WHERE id = ?1`).bind(cible, now));
        if (r.etat === "masque") { expose("retablissement"); signaleurs("maintenu"); }
        break;
      case "publier_apport": {
        // Relecture renforcée ou « commerce » (§ 2.4, point 3) : les cases de contrôle sont exigées et gardées avec leur date.
        const cases = CONTROLES[relectureDe(r, indexEtablissements(ctx))];
        const controle = body.controle;
        if (cases.length && !(controle && typeof controle === "object" && !Array.isArray(controle) && cases.every((k) => controle[k] === true)))
          throw new HttpError(400, "controle_requis");
        stmts.push(cases.length
          ? db.prepare(`UPDATE ${table} SET ${visible}, controle = ?3, controle_le = ?2 WHERE id = ?1`).bind(cible, now, JSON.stringify(Object.fromEntries(cases.map((k) => [k, true]))))
          : db.prepare(`UPDATE ${table} SET ${visible} WHERE id = ?1`).bind(cible, now));
        stmts.push(fermerDiscret);
        if (r.etat === "masque") { expose("retablissement"); signaleurs("maintenu"); }
        // Repassé « discret » puis republié : ceux qui l'avaient signalé « discret » l'apprennent.
        else if (r.etat === "attente" && r.motif === "discret") stmts.push(...avecMotifs(() => [informerSignaleurs(db, "apport", r.id, "maintenu", "discret", now, { seulMotif: "discret" })]));
        break;
      }
      case "refuser_question": case "refuser_reponse": case "refuser_apport":
        faitsSi(r.etat !== "refuse");
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'refuse', motif = ?2, maj_le = ?3 WHERE id = ?1`).bind(cible, motif ?? "autre", now));
        if (type === "apport") stmts.push(fermerDiscret);
        // Lieu fragile : l'exposé dit que ce n'est pas une faute ; aucun compteur de l'auteur ni du signaleur ne bouge.
        if (r.etat !== "refuse") expose("refus");
        signaleurs("retire");
        break;
      case "masquer":
        // Un apport jamais mis en ligne (en attente, refusé) ne se « masque » pas : on le refuse (refuser_apport).
        if (type === "apport" && r.etat !== "visible" && r.etat !== "masque") throw new HttpError(409, "statut_bloque");
        // Déjà masqué par Thomas : pas de second exposé. Masqué automatiquement : l'exposé définitif remplace la mesure provisoire.
        faitsSi(r.etat !== "masque" || masqueAuto);
        stmts.push(db.prepare(`UPDATE ${table} SET etat = 'masque', motif = ?2, maj_le = ?3 WHERE id = ?1`).bind(cible, motif ?? "autre", now), fermerSig);
        if (r.etat !== "masque" || masqueAuto) expose("masquage");
        signaleurs("retire"); break;
      case "retablir":
        // Un apport ne revient en ligne par « rétablir » que s'il était masqué (donc déjà vérifié) ; le fondateur vient de le
        // relire, la date de vérification est renouvelée. En attente ou refusé : il faut le publier (publier_apport).
        if (type === "apport" && r.etat !== "masque") throw new HttpError(409, "statut_bloque");
        stmts.push(db.prepare(`UPDATE ${table} SET ${visible} WHERE id = ?1`).bind(cible, now), fermerSig);
        if (r.etat === "masque") expose("retablissement");
        signaleurs("maintenu"); break;
      case "classer_signalements":
        stmts.push(fermerSig);
        if (r.etat === "masque") {
          // « Laisser masqué » : les signaleurs l'apprennent ; masqué automatiquement : décision définitive à l'auteur.
          if (masqueAuto) {
            faitsSi(true);
            stmts.push(db.prepare(`UPDATE ${table} SET motif = ?2, maj_le = ?3 WHERE id = ?1`).bind(cible, motif ?? "autre", now));
            expose("masquage");
          }
          signaleurs("retire");
        } else signaleurs("maintenu");
        break;
      case "restreindre":
        stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(r.user_id, now));
        if (motifs) { restriction = await exposesRestriction(db, r.user_id, { motif: motif ?? "autre", faits, now }, HttpError); stmts.push(...restriction.stmts); }
        break;
      case "lever":
        stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(r.user_id));
        if (motifs) stmts.push(...(await exposesLevee(db, r.user_id, { faits, now })));
        break;
      default: throw new HttpError(400, "champ_invalide");
    }
    await db.batch(stmts);
    if (type === "apport" && r.spot_id) await recalculerGardien(db, r.spot_id, now);
    for (const spot of restriction?.spots ?? []) await recalculerGardien(db, spot, now);
    return ok();
  }

  if (type === "tribu") {
    // Une tribu masquée est effacée (membres, liens, contenu) ; chaque ancien membre lit ensuite, 30 jours durant,
    // « Cette tribu a été fermée par la modération. » (table tribu_fermetures : l'id seul, aucun texte gardé).
    if (!(await db.prepare("SELECT 1 AS x FROM tribus WHERE id = ?1").bind(cible).first())) throw new HttpError(404, "introuvable");
    if (action === "masquer") {
      faitsSi(true);
      await db.batch([
        // Exposé à chaque membre, et décision à ceux qui l'ont signalée, AVANT l'effacement (même lot).
        ...avecMotifs(() => [
          exposesSelect(db, "SELECT user_id, tribu_id AS cible_id, NULL AS spot_id FROM tribu_membres WHERE tribu_id = ?1", [cible],
            { type: "tribu", decision: "tribu_fermee", motif: motif ?? "autre", faits, now }),
          informerSignaleurs(db, "tribu", cible, "retire", motif, now),
        ]),
        db.prepare("INSERT INTO tribu_fermetures (tribu_id, user_id, le) SELECT tribu_id, user_id, ?2 FROM tribu_membres WHERE tribu_id = ?1 ON CONFLICT DO NOTHING").bind(cible, now),
        ...effacerTribu(db, cible),
        journal(cible),
      ]);
    }
    else if (action === "classer_signalements") {
      await db.batch([db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = 'tribu' AND cible_id = ?1").bind(cible), journal(cible),
        ...avecMotifs(() => [informerSignaleurs(db, "tribu", cible, "maintenu", motif, now)])]);
    }
    else throw new HttpError(400, "champ_invalide");
    logEvent({ evt: "moderation", reason: `tribu_${action}` });
    return ok();
  }

  // Pépites et secrets.
  const g = await db.prepare("SELECT id, user_id, spot_id, statut, motif, visibilite, cree_le FROM pepites WHERE id = ?1").bind(cible).first();
  if (!g) throw new HttpError(404, "introuvable");
  const masqueAuto = g.statut === "masquee" && g.motif === "signalements";
  const stmts = [journal(cible)];
  const nSig = motifs ? (await db.prepare("SELECT COUNT(*) AS n FROM signalements_contenus WHERE cible_type = 'pepite' AND cible_id = ?1 AND ouvert = 1").bind(cible).first()).n : 0;
  const expose = (decision, extra = {}) => stmts.push(...avecMotifs(() => [exposePour(db, g.user_id, { type: "pepite", cibleId: g.id, spot: g.spot_id, decision,
    motif: decision === "retablissement" ? null : motif ?? "autre", faits, dateContenu: g.cree_le, signalements: nSig || undefined, now, ...extra })]));
  const signaleurs = (issue) => stmts.push(...avecMotifs(() => [informerSignaleurs(db, "pepite", g.id, issue, motif, now)]));
  let restriction = null;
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
      faitsSi(g.statut !== "refusee");
      stmts.push(db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE pepite_id = ?1").bind(cible, now));
      stmts.push(db.prepare("UPDATE pepite_photos SET etat = 'refusee', motif = ?2, maj_le = ?3 WHERE pepite_id = ?1").bind(cible, motif ?? "autre", now));
      stmts.push(db.prepare("UPDATE pepites SET statut = 'refusee', motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now));
      stmts.push(db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE pepite_id = ?1 AND etat IN ('attente','acceptee')").bind(cible, now));
      stmts.push(fermerSig, fermerLocal);
      if (g.statut !== "refusee") expose("refus");
      signaleurs("retire");
      r2 = true;
      break;
    case "garder_discret":
      faitsSi(true, motif ?? "local");
      // Reste privée : « Moi seul », plus aucun partage ni accès ; l'auteur voit le motif « local ».
      stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', visibilite = 'moi', motif = 'local', maj_le = ?2 WHERE id = ?1").bind(cible, now));
      stmts.push(db.prepare("DELETE FROM pepite_tribus WHERE pepite_id = ?1").bind(cible));
      stmts.push(db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE pepite_id = ?1 AND etat IN ('attente','acceptee')").bind(cible, now));
      stmts.push(fermerLocal);
      expose("discret", { motif: motif ?? "local", regle: motif && motif !== "local" ? undefined : "local" });
      break;
    case "lever_discret": case "classer_local":
      stmts.push(fermerLocal);
      if (g.statut === "discrete") {
        stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now));
        expose("retablissement");
      }
      break;
    case "masquer":
      faitsSi(g.statut !== "masquee" || masqueAuto);
      stmts.push(db.prepare("UPDATE pepites SET statut = 'masquee', motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now), fermerSig);
      if (g.statut !== "masquee" || masqueAuto) expose("masquage");
      signaleurs("retire");
      break;
    case "retablir":
      if (!(await db.prepare("SELECT 1 AS x FROM pepite_photos WHERE pepite_id = ?1 AND etat = 'validee'").bind(cible).first())) throw new HttpError(409, "sans_photo");
      stmts.push(db.prepare("UPDATE pepites SET statut = 'publiee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now), fermerSig);
      if (g.statut === "masquee") expose("retablissement");
      signaleurs("maintenu");
      break;
    case "classer_signalements":
      stmts.push(fermerSig);
      if (g.statut === "masquee") {
        // « Laisser masquée » : les signaleurs l'apprennent ; masquée automatiquement : décision définitive à l'auteur.
        if (masqueAuto) {
          faitsSi(true);
          stmts.push(db.prepare("UPDATE pepites SET motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now));
          expose("masquage");
        }
        signaleurs("retire");
      } else signaleurs("maintenu");
      break;
    case "restreindre":
      stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(g.user_id, now));
      if (motifs) { restriction = await exposesRestriction(db, g.user_id, { motif: motif ?? "autre", faits, now }, HttpError); stmts.push(...restriction.stmts); }
      break;
    case "lever":
      stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(g.user_id));
      if (motifs) stmts.push(...(await exposesLevee(db, g.user_id, { faits, now })));
      break;
    default: throw new HttpError(400, "champ_invalide");
  }
  await db.batch(stmts);
  await recalculerGardien(db, g.spot_id, now);
  for (const spot of restriction?.spots ?? []) if (spot !== g.spot_id) await recalculerGardien(db, spot, now);
  if (r2) await effacerPhotosR2(ctx.env, ctx.now, logEvent);
  return ok();
}

/**
 * Droit de réponse (LCEN art. 6-IV ; GENS-CONTRAT.md § 2.4, point 4) : la personne nommée ou désignée a écrit à l'adresse de
 * contact ; le fondateur a vérifié qui écrit et publie la réponse sous le contenu. Une seule par contenu, remplaçable.
 * Rattaché à un établissement : la réponse de l'établissement porte son l_…, posé par le serveur depuis le contenu.
 */
async function droitDeReponse(ctx, r, body, { json, HttpError, journal }) {
  if (!QUI_REPONSE.includes(body.qui)) throw new HttpError(400, "champ_invalide");
  if (r.etat !== "visible") throw new HttpError(409, "statut_bloque");
  const f = filtrerConseil(body.texte, { min: 10, max: 500 });
  if (!f.ok || !f.texte) throw erreur(HttpError, 422, "texte_refuse", { raison: f.ok ? "longueur" : f.raison });
  const db = ctx.env.DB, now = ctx.now();
  const rc = { qui: body.qui, texte: f.texte, le: now, ...(body.qui === "etablissement" && r.etablissement_id ? { etablissement: r.etablissement_id } : {}) };
  await db.batch([
    db.prepare("UPDATE apports_spots SET reponse_concernee = ?2, maj_le = ?3 WHERE id = ?1").bind(r.id, JSON.stringify(rc), now),
    journal(r.id, body.qui),
  ]);
  return json(200, { ok: true });
}
