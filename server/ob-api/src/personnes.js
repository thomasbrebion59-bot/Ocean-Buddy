// Sécurité de la personne (GENS-CONTRAT.md § 3.3, § 3.5 à § 3.7) : signaler une personne, mesures automatiques (suspension
// de la mise en relation, jamais une sanction du compte entier), alerte urgente au fondateur, décisions du fondateur sur une
// personne (âge, mise en relation, signaleur abusif, bannissement), suppression différée d'un compte signalé, export.
//
// Règles tenues ici :
//   - signaler une personne demande un compte ; un signalement n'est jamais public ; la personne visée est enregistrée
//     (vise_user_id) et désignée par « u_ » + HMAC(« personne|sub »), stable quand le pseudo change ;
//   - le pseudo vu (pseudo_vu) n'est lu que par le fondateur : jamais rendu à personne d'autre, jamais exporté ;
//   - mesure automatique seulement par un signaleur « fiable » (communaute.js, sqlFiable) ;
//   - l'alerte e-mail ne contient ni texte, ni pseudo, ni identifiant ;
//   - jamais de user_id, d'e-mail ni d'IP dans une réponse ; journaux {evt, route, status, reason} seulement.

import { configRetours } from "./retours.js";
import { recalculerGardien } from "./pepites.js";
import { tablesCommunaute, outilsCommunaute, absent, jour, entier, idRe, HOUR, DAY, sqlFiable } from "./communaute.js";
import { tablesMotifs, accuserReception, exposePour, informerSignaleurs, lireFaits, exigerFaits } from "./motifs.js";
import { tablesGens, empreinteBanni, reponseAgeExport, delaiTraitement, SCELLE_MS } from "./age.js";
import { envoyerMail, mailSignalementUrgent, nettoyerTexte } from "./notify.js";
import { tablesProfil, exportProfilEnrichi } from "./profil-enrichi.js";
import { personneDeCarte, personneDeDemande, instructionsScelle, instructionsFermerRelations, finScelles, sqlComptesScelles, exportQuiYVa, tablesQuiYVa } from "./qui-y-va.js";

export const MOTIFS_PERSONNE = ["insulte", "perso", "pub", "illegal", "autre", "mineur", "faux_profil", "harcelement", "arnaque", "rencontre"];
export const MOTIFS_URGENTS = ["mineur", "rencontre"];
export const CIBLES_PERSONNE = ["personne", "depart", "demande"];
export const SIGNALEURS_SUSPENSION = 3;   // signaleurs fiables différents, quel que soit le motif
export { SCELLE_MS };                      // preuves gardées 12 mois après le dernier signalement (§ 3.6) : src/age.js
export const ACTIONS_PERSONNES = ["lever_age", "suspendre_relation", "retablir_relation", "signaleur_abusif", "bannir", "lever_bannissement"];
const PSEUDO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;
const U_RE = /^u_[0-9a-f]{20}$/, S_RE = idRe("s"), M_RE = idRe("m"), V_RE = idRe("v"), X_RE = idRe("x");
/** Dossier désigné par la file : « u_… » (personne), « v_… » (carte, donc départ) ou « x_… » (demande), lot c. */
const typeDossier = (c) => (typeof c !== "string" ? null : U_RE.test(c) ? "personne" : V_RE.test(c) ? "depart" : X_RE.test(c) ? "demande" : null);
const mois = (ms) => jour(ms).slice(0, 7);

/** Liste SQL des cibles « personne » (pour IN (…)). */
const IN_PERSONNE = CIBLES_PERSONNE.map((c) => `'${c}'`).join(",");

/**
 * Tout ce que ce module lit existe-t-il ? Migration 0009 (âge, bannis), signalements avec la personne visée et le pseudo vu,
 * exposés des motifs (0006). Sinon : rien à signaler, rien à différer, rien à exporter (le reste du Worker marche).
 */
const vues = new WeakMap();
export async function tablesPersonnes(db) {
  if (!db) return false;
  if (vues.get(db) === true) return true;
  try {
    if (!(await tablesGens(db)) || !(await tablesMotifs(db))) return false;
    const s = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'signalements_contenus'").first();
    const ok = /pseudo_vu/.test(s?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

export function routesPersonnes(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);

  /**
   * POST /personnes/signaler {pseudo | carte | demande, motif, precision?, explication?, bonneFoi?} → 202 accusé. Une carte
   * (« k_… », cible « depart ») ou une demande (« x_… », cible « demande ») désigne la personne sans la nommer (lot c) ; le
   * signalement marche aussi après un blocage, et met sous scellé ce qui relie les deux personnes (§ 3.6).
   */
  async function signaler(ctx, depuisContact = false) {
    const db = ctx.env.DB;
    if (!configRetours(ctx.env).ouverts || !(await tablesCommunaute(db)) || !(await tablesPersonnes(db)))
      throw new HttpError(503, "retours_fermes");
    const u = await requireUser(ctx); // on ne signale une personne que connecté : 401 sinon
    const body = await o.lireCorps(ctx, 6144); // explication d'une information illégale : 1 000 caractères au plus
    // POST /contacts/signaler {id, motif, …} (§ 6.3) : la même chose que {demande:"x_…"}, aussi après un blocage.
    if (depuisContact) {
      if (!absent(body.pseudo) || !absent(body.carte) || !absent(body.demande) || typeof body.id !== "string") throw new HttpError(400, "champ_invalide");
      body.demande = body.id;
      delete body.id;
    }
    const parPseudo = !absent(body.pseudo), parCarte = !absent(body.carte), parDemande = !absent(body.demande);
    if ([parPseudo, parCarte, parDemande].filter(Boolean).length !== 1 || !MOTIFS_PERSONNE.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    if (parPseudo && (typeof body.pseudo !== "string" || !PSEUDO_RE.test(body.pseudo))) throw new HttpError(400, "champ_invalide");
    if ((parCarte && typeof body.carte !== "string") || (parDemande && typeof body.demande !== "string")) throw new HttpError(400, "champ_invalide");
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    await t.ensureAccount(ctx, u.sub); // 403 compte_banni pour un e-mail banni
    // Personne visée : par son pseudo, par la carte vue (départ) ou par la demande reçue ou envoyée. Jamais nommée en retour.
    let vise = null, type = "personne", depart = null, pseudoVu = null;
    if (parPseudo) {
      vise = await db.prepare("SELECT user_id, pseudo, relation_suspendue_le FROM profils_publics WHERE pseudo_cle = ?1").bind(body.pseudo.toLowerCase()).first();
      pseudoVu = vise?.pseudo ?? null;
    } else if (!(await tablesQuiYVa(db))) throw new HttpError(404, "introuvable");
    else {
      const c = parCarte ? await personneDeCarte(ctx, o, body.carte, u.sub) : await personneDeDemande(db, body.demande, u.sub);
      if (c) {
        vise = await db.prepare("SELECT user_id, pseudo, relation_suspendue_le FROM profils_publics WHERE user_id = ?1").bind(c.user_id).first() ?? { user_id: c.user_id };
        type = parCarte ? "depart" : "demande";
        depart = c.depart ?? null;
        // Pseudo vu : seulement celui que la personne a pu lire (le demandeur, pour le destinataire ; l'autre, après l'accord).
        if (!parCarte) {
          const x = await db.prepare("SELECT vers, ouvert_le FROM demandes_contact WHERE id = ?1").bind(c.demande).first();
          pseudoVu = x && (x.vers === u.sub || x.ouvert_le) ? vise.pseudo ?? null : null;
        }
      }
    }
    if (!vise) throw new HttpError(404, "introuvable");
    if (vise.user_id === u.sub) throw new HttpError(400, "champ_invalide");
    await limit(ctx, "contenus-signaler", u.sub, [[10, HOUR], [30, DAY]]);
    // Contre l'abus du motif « mineur » : un par jour et par compte.
    if (body.motif === "mineur") await limit(ctx, "personnes-mineur", u.sub, [[1, DAY]]);
    const now = ctx.now();
    // Dossier : « u_ » + HMAC pour une personne ; l'identifiant du départ ou de la demande sinon (jamais rendu, motifs.js).
    const cible = type === "personne" ? `u_${await o.hmac(ctx, `personne|${vise.user_id}`)}` : type === "depart" ? depart : body.demande;
    // Un signalement par compte et par cible : un nouveau signalement le remplace et le rouvre (pseudo vu compris).
    await db.batch([
      db.prepare(
        `INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, cree_le, vise_user_id, pseudo_vu)
         VALUES (?10, ?1, ?2, 1, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(cible_type, cible_id, auteur) DO UPDATE SET motif = excluded.motif, precision = excluded.precision, explication = excluded.explication,
           bonne_foi_le = excluded.bonne_foi_le, pseudo_vu = excluded.pseudo_vu, ouvert = 1, cree_le = excluded.cree_le`,
      ).bind(cible, u.sub, body.motif, precision, illegal?.explication ?? null, illegal ? now : null, now, vise.user_id, pseudoVu, type),
      // Scellé (§ 3.6) : les demandes entre eux, les moyens, les départs en cause (et le départ signalé), 12 mois.
      ...((await tablesQuiYVa(db)) ? instructionsScelle(db, u.sub, vise.user_id, now, { departs: depart ? [depart] : [] }) : []),
    ]);
    const accuse = await accuserReception(db, u, type, cible, body.motif, now);
    await db.prepare("UPDATE signalements_suivi SET vise_user_id = ?3 WHERE user_id = ?1 AND cible_type = ?4 AND cible_id = ?2").bind(u.sub, cible, vise.user_id, type).run();
    // Mesures automatiques (toujours une suspension de la mise en relation, jamais une sanction du compte entier).
    if (!vise.relation_suspendue_le) {
      const fiable = (await db.prepare(`SELECT ${sqlFiable("?1", "?2")} AS ok`).bind(u.sub, now).first())?.ok === 1;
      let regle = null;
      if (fiable && MOTIFS_URGENTS.includes(body.motif)) regle = body.motif;
      else {
        const { k } = await db.prepare(
          `SELECT COUNT(DISTINCT s.auteur) AS k FROM signalements_contenus s WHERE s.vise_user_id = ?1 AND s.cible_type IN (${IN_PERSONNE})
             AND s.ouvert = 1 AND s.avec_compte = 1 AND ${sqlFiable("s.auteur", "?2")}`,
        ).bind(vise.user_id, now).first();
        if (k >= SIGNALEURS_SUSPENSION) regle = "signalements";
      }
      if (regle) {
        await db.batch([
          db.prepare("UPDATE profils_publics SET relation_suspendue_le = ?2 WHERE user_id = ?1 AND relation_suspendue_le IS NULL").bind(vise.user_id, now),
          db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_suspension', ?2, ?3)").bind(type === "personne" ? cible : null, regle, now),
          exposePour(db, vise.user_id, { type: "personne", cibleId: type === "personne" ? cible : null, decision: "suspension_relation", motif: regle === "signalements" ? null : regle,
            automatique: "decision", regle: "relation", now }),
          // Ses demandes et contacts sont fermés, retirés des vues et scellés ; ses départs effacés (§ 3.3).
          ...(await instructionsFermerRelations(db, vise.user_id, now)),
        ]);
        logEvent({ evt: "personnes", reason: "auto_suspension" });
      }
    }
    if (MOTIFS_URGENTS.includes(body.motif)) await alerter(ctx);
    return json(202, { ok: true, ...(accuse ? { accuse } : {}), delaiTraitement: delaiTraitement(ctx.env) });
  }

  /** Alerte e-mail sans texte, sans pseudo, sans identifiant ; 10 par jour au plus (ALERTES_BUDGET_JOUR). Ne lève jamais. */
  async function alerter(ctx) {
    try {
      const max = entier(ctx.env.ALERTES_BUDGET_JOUR, 10, 0, 100);
      const b = max > 0 ? await guardCall(ctx.env, `day:alertes:${jour(ctx.now())}`, "/budget", { limit: max }) : { ok: false };
      if (!b.ok) return logEvent({ evt: "personnes", reason: "alerte_budget" });
      const r = await envoyerMail(ctx.env, ctx.deps, { ...mailSignalementUrgent(), cle: `urgent-${jour(ctx.now())}-${ctx.now()}` });
      logEvent({ evt: "personnes", status: r.status, reason: r.ok ? "alerte_envoyee" : r.reason });
    } catch {
      logEvent({ evt: "personnes", reason: "alerte_echec" });
    }
  }

  return {
    "POST /api/v1/personnes/signaler": ["personnes_signaler", (ctx) => signaler(ctx)],
    "POST /api/v1/contacts/signaler": ["contacts_signaler", (ctx) => signaler(ctx, true)],
  };
}


// ---------- décisions du fondateur ----------
const MOTIFS_DECISION = [...MOTIFS_PERSONNE, "danger", "faux"];

/** Personne visée par une décision : « u_… » (dossier de signalement, retrouvée par vise_user_id) ou un pseudo. */
async function personneDe(db, cible) {
  if (typeof cible !== "string") return null;
  if (typeDossier(cible)) {
    const s = await db.prepare("SELECT vise_user_id AS user_id FROM signalements_contenus WHERE cible_id = ?1 AND cible_type = ?2 AND vise_user_id IS NOT NULL LIMIT 1")
      .bind(cible, typeDossier(cible)).first();
    if (!s) return null;
    return (await db.prepare("SELECT * FROM profils_publics WHERE user_id = ?1").bind(s.user_id).first()) ?? { user_id: s.user_id };
  }
  if (PSEUDO_RE.test(cible)) return db.prepare("SELECT * FROM profils_publics WHERE pseudo_cle = ?1").bind(cible.toLowerCase()).first();
  return null;
}

/**
 * Décisions sur une personne (§ 3.1, § 3.3, § 3.7). null si l'action ne la concerne pas. Chacune écrit un exposé
 * (cible « personne »). Outils : { json, HttpError, logEvent, bucket }.
 */
export async function deciderPersonne(ctx, body, { json, HttpError, logEvent, bucket }) {
  const { action, cible } = body;
  if (!ACTIONS_PERSONNES.includes(action)) return null;
  const db = ctx.env.DB, now = ctx.now();
  if (!(await tablesPersonnes(db))) throw new HttpError(404, "introuvable");
  const motif = absent(body.motif) ? null : body.motif;
  if (motif !== null && !MOTIFS_DECISION.includes(motif)) throw new HttpError(400, "champ_invalide");
  const faits = lireFaits(body, nettoyerTexte, HttpError);
  const journal = (c, m = motif) => db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(c, action, m, now);
  const dossier = typeDossier(cible);
  const expose = (userId, decision, extra = {}) => exposePour(db, userId, { type: "personne", cibleId: dossier === "personne" ? cible : null, decision,
    motif, faits, now, ...extra });
  const ok = () => json(200, { ok: true });
  const faitsSi = (oui) => { if (oui) exigerFaits({ motif, faits }, HttpError); };

  if (action === "lever_bannissement") {
    // Par la décision contestée (m_…) ou par l'e-mail de la personne (normalisé, empreinte calculée ; jamais gardé ni journalisé).
    let empreinte = null, decision = null;
    if (typeof body.decision === "string" && M_RE.test(body.decision)) decision = body.decision;
    else if (typeof body.email === "string" && body.email.length <= 254) empreinte = await empreinteBanni(bucket, ctx.cfg, body.email);
    if (!decision && !empreinte) throw new HttpError(400, "champ_invalide");
    const b = empreinte ? await db.prepare("SELECT empreinte, decision_id FROM comptes_bannis WHERE empreinte = ?1").bind(empreinte).first() : null;
    decision ??= b?.decision_id ?? null;
    const d = decision ? await db.prepare("SELECT user_id FROM decisions_motifs WHERE id = ?1 AND decision = 'bannissement'").bind(decision).first() : null;
    if (!b && !d) throw new HttpError(404, "introuvable");
    const p = d ? await db.prepare("SELECT banni_le FROM profils_publics WHERE user_id = ?1").bind(d.user_id).first() : null;
    await db.batch([
      ...(b ? [db.prepare("DELETE FROM comptes_bannis WHERE empreinte = ?1").bind(b.empreinte)] : []),
      ...(decision ? [db.prepare("DELETE FROM comptes_bannis WHERE decision_id = ?1").bind(decision)] : []),
      ...(p?.banni_le ? [
        // Lève seulement ce que le bannissement a posé (même date) : une restriction ou une suspension antérieure (« mineur »)
        // reste, jusqu'à sa propre décision.
        db.prepare(`UPDATE profils_publics SET restreint_le = CASE WHEN restreint_le = banni_le THEN NULL ELSE restreint_le END,
          relation_suspendue_le = CASE WHEN relation_suspendue_le = banni_le THEN NULL ELSE relation_suspendue_le END, banni_le = NULL WHERE user_id = ?1`).bind(d.user_id),
        exposePour(db, d.user_id, { type: "personne", decision: "levee_bannissement", faits, now }),
      ] : []),
      journal(decision, null),
    ]);
    logEvent({ evt: "moderation", reason: "lever_bannissement" });
    return ok();
  }

  if (action === "signaleur_abusif") {
    // Un signalement jugé infondé (désigné par son accusé s_…) est classé ; s'il est « mineur » ou « rencontre », il est
    // compté à son auteur : à 3, plus de mesure automatique (§ 3.3). Les autres motifs sont classés sans compter.
    if (typeof cible !== "string" || !S_RE.test(cible)) throw new HttpError(400, "champ_invalide");
    const s = await db.prepare(`SELECT user_id, cible_type, cible_id, motif FROM signalements_suivi WHERE id = ?1 AND cible_type IN (${IN_PERSONNE})`).bind(cible).first();
    if (!s) throw new HttpError(404, "introuvable");
    const compte = MOTIFS_URGENTS.includes(s.motif);
    const p = await db.prepare("SELECT signalements_infondes FROM profils_publics WHERE user_id = ?1").bind(s.user_id).first();
    const n = (p?.signalements_infondes ?? 0) + 1;
    await db.batch([
      ...(compte ? [db.prepare("UPDATE profils_publics SET signalements_infondes = signalements_infondes + 1 WHERE user_id = ?1").bind(s.user_id)] : []),
      db.prepare("UPDATE signalements_contenus SET ouvert = 0 WHERE cible_type = ?1 AND cible_id = ?2 AND auteur = ?3").bind(s.cible_type, s.cible_id, s.user_id),
      db.prepare("UPDATE signalements_suivi SET decision = 'maintenu', decide_le = ?2 WHERE id = ?1 AND decision IS NULL").bind(cible, now),
      ...(compte && p && n === 3 ? [exposePour(db, s.user_id, { type: "personne", decision: "signaleur_abusif", motif: s.motif, regle: "signaleur_abusif", faits, now })] : []),
      journal(null, s.motif),
    ]);
    return ok();
  }

  const p = await personneDe(db, cible);
  if (!p) throw new HttpError(404, "introuvable");
  // Dossier d'une personne : ses signalements ouverts (personne, départ, demande).
  const ouverts = `SELECT 1 FROM signalements_contenus WHERE vise_user_id = ?1 AND cible_type IN (${IN_PERSONNE}) AND ouvert = 1`;
  const fermer = (issue) => {
    const st = [];
    if (dossier) st.push(informerSignaleurs(db, dossier, cible, issue, motif, now));
    st.push(db.prepare(`UPDATE signalements_contenus SET ouvert = 0 WHERE vise_user_id = ?1 AND cible_type IN (${IN_PERSONNE})`).bind(p.user_id));
    return st;
  };
  // Journal : jamais l'identifiant d'un départ ou d'une demande (il relierait la décision à une carte).
  const stmts = [journal(dossier === "personne" ? cible : dossier ? null : cible.toLowerCase())];
  let spots = [];
  switch (action) {
    case "lever_age":
      // La personne a écrit à l'adresse de contact (erreur de saisie, anniversaire) : le verrou du « non » est levé, elle répond de nouveau.
      if (!p.mineur_declare_le) throw new HttpError(409, "statut_bloque");
      stmts.push(db.prepare("UPDATE profils_publics SET mineur_declare_le = NULL WHERE user_id = ?1").bind(p.user_id), expose(p.user_id, "age_leve", { regle: "age" }));
      break;
    case "suspendre_relation":
      faitsSi(true);
      stmts.push(db.prepare("UPDATE profils_publics SET relation_suspendue_le = COALESCE(relation_suspendue_le, ?2) WHERE user_id = ?1").bind(p.user_id, now),
        ...(await instructionsFermerRelations(db, p.user_id, now)));
      if (!p.relation_suspendue_le) stmts.push(expose(p.user_id, "suspension_relation", { regle: "relation" }));
      break;
    case "retablir_relation":
      if (!p.relation_suspendue_le) throw new HttpError(409, "statut_bloque");
      stmts.push(db.prepare("UPDATE profils_publics SET relation_suspendue_le = NULL WHERE user_id = ?1").bind(p.user_id),
        expose(p.user_id, "retablissement_relation", { motif: null }), ...fermer("maintenu"));
      break;
    case "bannir": {
      if (p.banni_le) throw new HttpError(409, "statut_bloque");
      exigerFaits({ motif, faits, restriction: true }, HttpError);
      // Restreint et mise en relation suspendue, comme restreindre et suspendre_relation ensemble ; titres de gardien perdus.
      const { results } = await db.prepare("SELECT spot_id FROM gardiens_spots WHERE user_id = ?1").bind(p.user_id).all();
      spots = results.map((r) => r.spot_id);
      stmts.push(
        db.prepare("UPDATE profils_publics SET banni_le = ?2, restreint_le = COALESCE(restreint_le, ?2), relation_suspendue_le = COALESCE(relation_suspendue_le, ?2) WHERE user_id = ?1")
          .bind(p.user_id, now),
        db.prepare("DELETE FROM gardiens_spots WHERE user_id = ?1").bind(p.user_id),
        expose(p.user_id, "bannissement", { regle: "bannissement" }),
        ...(await instructionsFermerRelations(db, p.user_id, now)),
        ...(await db.prepare(ouverts).bind(p.user_id).first() ? fermer("retire") : []),
      );
      break;
    }
  }
  await db.batch(stmts);
  for (const spot of spots) await recalculerGardien(db, spot, now);
  logEvent({ evt: "moderation", reason: action });
  return ok();
}

// ---------- file du fondateur ----------
/**
 * Personnes signalées (dossiers ouverts), urgentes ou déjà suspendues d'abord, puis les plus anciennes. Le fondateur
 * seul lit l'explication, la précision et le pseudo vu ; chaque signalement porte son accusé (s_…) pour « signaleur_abusif ».
 * Jamais d'identifiant de compte.
 */
export async function filePersonnes(db, now) {
  if (!(await tablesPersonnes(db))) return [];
  const { results } = await db.prepare(
    `SELECT s.cible_type, s.cible_id, s.motif, s.precision, s.explication, s.bonne_foi_le, s.pseudo_vu, s.cree_le, f.id AS suivi,
            p.relation_suspendue_le, p.banni_le, a.ferme_le
     FROM signalements_contenus s LEFT JOIN signalements_suivi f ON f.user_id = s.auteur AND f.cible_type = s.cible_type AND f.cible_id = s.cible_id
     LEFT JOIN profils_publics p ON p.user_id = s.vise_user_id LEFT JOIN accounts a ON a.user_id = s.vise_user_id
     WHERE s.cible_type IN (${IN_PERSONNE}) AND s.ouvert = 1 ORDER BY s.cree_le LIMIT 300`,
  ).all();
  const dossiers = new Map();
  for (const s of results) {
    const k = `${s.cible_type}|${s.cible_id}`;
    if (!dossiers.has(k)) dossiers.set(k, { cibleType: s.cible_type, cible: s.cible_id, urgent: false, relationSuspendue: !!s.relation_suspendue_le,
      banni: !!s.banni_le, compteFerme: !!s.ferme_le, creeLe: s.cree_le, signalements: [] });
    const d = dossiers.get(k);
    if (MOTIFS_URGENTS.includes(s.motif)) d.urgent = true;
    d.signalements.push({ signalement: s.suivi, motif: s.motif, precision: s.precision, pseudoVu: s.pseudo_vu, creeLe: s.cree_le,
      ...(s.motif === "illegal" ? { explication: s.explication, bonneFoi: !!s.bonne_foi_le } : {}) });
  }
  // En tête : les urgents (« mineur », « rencontre ») et les dossiers où une mesure (automatique ou non) suspend déjà la mise en relation.
  const tete = (d) => d.urgent || d.relationSuspendue;
  const liste = [...dossiers.values()].sort((a, b) => (tete(a) === tete(b) ? a.creeLe - b.creeLe : tete(a) ? -1 : 1)).slice(0, 50);
  // Données sous scellé (compte fermé, suppression différée) lues par le fondateur : chaque consultation est journalisée (§ 3.6).
  const scelles = liste.filter((d) => d.compteFerme).length;
  if (scelles && now) await db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (NULL, 'consulter_scelle', ?1, ?2)").bind(String(scelles), now).run();
  return liste;
}
export async function aModererPersonnes(db) {
  if (!(await tablesPersonnes(db))) return 0;
  const r = await db.prepare(`SELECT COUNT(*) AS n FROM (SELECT DISTINCT cible_type, cible_id FROM signalements_contenus WHERE cible_type IN (${IN_PERSONNE}) AND ouvert = 1)`).first();
  return r?.n ?? 0;
}

// ---------- compte : suppression différée, export, nuit ----------
/**
 * Suppression d'un compte : différée si la personne est visée par un signalement ouvert, ou sous scellé (12 mois après le
 * dernier signalement qui la vise). Renvoie le mois de l'effacement complet (« 2027-12 ») ou null.
 */
export async function suppressionDifferee(db, sub, now) {
  if (!(await tablesPersonnes(db))) return null;
  const r = await db.prepare("SELECT MAX(cree_le) AS dernier, SUM(ouvert) AS ouverts FROM signalements_contenus WHERE vise_user_id = ?1").bind(sub).first();
  // Scellé de « Qui y va ? » (blocage ou signalement d'une carte, d'une demande, d'un contact : § 3.6), lot c.
  const scelle = await finScelles(db, sub, now);
  const fin = Math.max(r?.dernier ? r.dernier + SCELLE_MS : 0, scelle ?? 0);
  if (fin <= now && !r?.ouverts) return null;
  return mois(Math.max(fin, now));
}

/** Clés de l'export ajoutées par ce contrat (§ 3.5) : jamais les signalements qui visent la personne, jamais pseudo_vu. */
export async function exportPersonnes(db, sub, now = Date.now()) {
  if (!(await tablesPersonnes(db))) return {};
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const enrichi = await tablesProfil(db);
  const p = await db.prepare(`SELECT majeur_confirme_le, mineur_declare_le${enrichi ? ", pays_faits, interets, langues, visibilite" : ""} FROM profils_publics WHERE user_id = ?1`).bind(sub).first();
  const { results: s } = await db.prepare(
    `SELECT cible_type, motif, precision, explication, bonne_foi_le, ouvert, cree_le FROM signalements_contenus WHERE auteur = ?1 AND cible_type IN (${IN_PERSONNE}) ORDER BY cree_le`,
  ).bind(sub).all();
  const { results: c } = await db.prepare("SELECT id, decision, contestation, conteste_le FROM decisions_motifs WHERE user_id = ?1 AND conteste_le IS NOT NULL ORDER BY conteste_le").bind(sub).all();
  // Blocages faits par la personne (clés de masque, jamais l'identifiant de l'autre) ; jamais ceux qui la visent.
  const { results: b } = await db.prepare("SELECT auteur_masque, cree_le FROM blocages WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    reponseAge: reponseAgeExport(p),
    // Lot (b) : pays faits (avec leur date d'ajout), intérêts, langues et la date de chaque consentement ; {} sans la migration 0010.
    profilEnrichi: enrichi ? exportProfilEnrichi(p) : {},
    blocagesFaits: b.map((x) => ({ cle: x.auteur_masque, le: iso(x.cree_le) })),
    signalementsFaits: s.map((x) => ({ cible: { type: x.cible_type }, motif: x.motif, precision: x.precision, ...(x.explication ? { explication: x.explication, bonneFoiLe: iso(x.bonne_foi_le) } : {}),
      ouvert: x.ouvert === 1, le: iso(x.cree_le) })),
    contestations: c.map((x) => ({ decision: x.id, code: x.decision, texte: x.contestation, le: iso(x.conteste_le) })),
    // Lot (c) : ses départs et ses demandes de contact (état vu par le demandeur, jamais le moyen de l'autre) ; absent sans 0011.
    ...(await exportQuiYVa(db, sub, now)),
  };
}

/**
 * Suppression du compte de quelqu'un qui a signalé une personne : ses signalements de personnes sont sous scellé (§ 3.6),
 * gardés pour le fondateur sans son identifiant (auteur remplacé par une valeur au hasard). À placer AVANT l'effacement
 * des signalements qu'il a faits (même lot).
 */
export async function instructionsSuppressionPersonnes(db, sub) {
  if (!(await tablesPersonnes(db))) return [];
  return [db.prepare(`UPDATE signalements_contenus SET auteur = 'efface:' || lower(hex(randomblob(10))) WHERE auteur = ?1 AND cible_type IN (${IN_PERSONNE})`).bind(sub)];
}

/**
 * Tâche de nuit : empreintes de bannissement de plus de 3 ans ; dossiers de personnes clos dont le scellé est fini (12 mois
 * après le dernier signalement qui vise la personne) ; comptes fermés que plus aucun scellé ne retient. Ne lève jamais.
 */
export async function personnesNuit(env, deps, logEvent) {
  const db = env.DB, now = deps.now();
  if (!(await tablesPersonnes(db))) return;
  const seuil = now - SCELLE_MS;
  const scelle = `SELECT s2.vise_user_id FROM signalements_contenus s2 WHERE s2.cible_type IN (${IN_PERSONNE}) AND s2.vise_user_id IS NOT NULL
    AND (s2.ouvert = 1 OR s2.cree_le > ?1)`;
  // Comptes fermés retenus aussi par un scellé de « Qui y va ? » (lot c, migration 0011).
  const qui = await tablesQuiYVa(db);
  try {
    await db.batch([
      db.prepare("DELETE FROM comptes_bannis WHERE expire_le <= ?1").bind(now),
      db.prepare(`DELETE FROM signalements_contenus WHERE cible_type IN (${IN_PERSONNE}) AND ouvert = 0 AND cree_le <= ?1 AND vise_user_id NOT IN (${scelle})`).bind(seuil),
      db.prepare(`DELETE FROM accounts WHERE ferme_le IS NOT NULL AND user_id NOT IN (${scelle})${qui ? ` AND user_id NOT IN (${sqlComptesScelles(2)})` : ""}`).bind(seuil, ...(qui ? [now] : [])),
    ]);
    logEvent({ evt: "personnes_nuit", reason: "ok" });
  } catch {
    logEvent({ evt: "personnes_nuit", reason: "purge_echec" });
  }
}
