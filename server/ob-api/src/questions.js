// A. Questions à ceux qui y étaient (TRIBU-CONTRAT.md § A). Fermé par défaut : QUESTIONS_OUVERTES = "1" et RETOURS_OUVERTS = "1".
//
// Règles tenues ici :
//   - une question (3 à 140 caractères) par spot du catalogue ; ne répond que celui qui a un retour VISIBLE sur ce spot dans
//     les 24 mois (403 pas_de_retour) ; la réponse porte seulement « Y était », sans date ni lien vers le retour ;
//   - relecture : QUESTIONS_RELECTURE = "1" (livré) = rien de visible avant le fondateur ; "0" = les 3 premiers textes
//     approuvés d'un compte passent quand même par lui ;
//   - pas de messagerie, pas de réponse à une réponse ; « Merci » seulement ; masquage auto à 3 comptes qui signalent ;
//   - lecture spot par spot seulement, jamais de liste globale ; jamais de user_id, de date exacte ni de liste de « Merci ».
//   - hors du connecteur MCP (src/mcp.js ne lit pas ces tables : test tests/ob-api-questions.test.mjs).

import { spotConnu } from "./retours.js";
import { filtrerConseil } from "./retours-filtre.js";
import { DUREE_PUBLIQUE_MS } from "./retours-synthese.js";
import { tablesMotifs, exposePour, exposesSelect } from "./motifs.js";
import { tablesGens, sqlMajeur, signeRendu, sqlMois } from "./age.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, entier, marques, idRe, MIN, HOUR, DAY, AGE_MIN, SPOT_RE, MOTIFS_CONTENU } from "./communaute.js";

export const QUESTION_MAX = 140;
export const REPONSE_MAX = 280;
export const REPONSES_PAR_QUESTION = 20;
export const QUESTIONS_OUVERTES_MAX = 20;
export const PREMIERS_RELUS = 3;
export const CLOSE_APRES_MS = 30 * DAY;
export const EFFACEE_APRES_MS = 365 * DAY;
export const DELAI_RELECTURE_MS = 7 * DAY;
const Q_RE = idRe("q"), A_RE = idRe("a");
const MOTIFS = MOTIFS_CONTENU.filter((m) => m !== "local");

export function routesQuestions(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);
  const fermees = () => new HttpError(503, "questions_fermees");
  async function ouvert(ctx) {
    const cfg = configCommunaute(ctx.env);
    if (!cfg.questions) throw fermees();
    if (!(await tablesCommunaute(ctx.env.DB))) {
      logEvent({ evt: "questions", reason: "migration_absente" });
      throw fermees();
    }
    return cfg;
  }
  const close = (q, now) => q.close === 1 || q.cree_le < now - CLOSE_APRES_MS;
  /** État de départ d'un texte : relu si la relecture est générale, ou tant que le compte n'a pas 3 textes approuvés. */
  async function etatInitial(ctx, cfg, sub) {
    if (cfg.relecture) return "attente";
    const r = await ctx.env.DB.prepare(
      "SELECT (SELECT COUNT(*) FROM questions_spots WHERE user_id = ?1 AND etat = 'visible') + (SELECT COUNT(*) FROM reponses_questions WHERE user_id = ?1 AND etat = 'visible') AS n",
    ).bind(sub).first();
    return (r?.n ?? 0) >= PREMIERS_RELUS ? "visible" : "attente";
  }
  function texteDe(brut, max) {
    const f = filtrerConseil(brut, { max });
    if (f.ok && !f.texte) return { ok: false, raison: "longueur" };
    return f;
  }
  async function spotFerme(db, spot) {
    return !!(await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(spot).first());
  }

  // ---------- lecture ----------
  async function etat(ctx) {
    const cfg = configCommunaute(ctx.env);
    const ok = cfg.questions && (await tablesCommunaute(ctx.env.DB));
    return json(200, { ouvert: ok, relecture: cfg.relecture, ageMin: AGE_MIN, questionMax: QUESTION_MAX, reponseMax: REPONSE_MAX, reponsesParQuestion: REPONSES_PAR_QUESTION },
      { "cache-control": "public, max-age=60" });
  }

  async function lire(ctx) {
    const spot = ctx.url.searchParams.get("spot") ?? "";
    if (!SPOT_RE.test(spot)) throw new HttpError(400, "champ_invalide");
    const apres = ctx.url.searchParams.get("apres");
    if (apres && !Q_RE.test(apres)) throw new HttpError(400, "champ_invalide");
    const n = entier(ctx.url.searchParams.get("n"), 10, 1, 20);
    const cfg = configCommunaute(ctx.env);
    const cache = o.cacheLecture(ctx);
    if (!cfg.questions || !(await tablesCommunaute(ctx.env.DB))) return json(200, { spot, ouvert: false, questions: [], suite: null });
    if (!spotConnu(spot)) throw new HttpError(404, "spot_inconnu");
    await limit(ctx, "questions-lire", ctx.ip, [[120, MIN]]);
    const db = ctx.env.DB, now = ctx.now();
    if (await spotFerme(db, spot)) return json(200, { spot, ouvert: true, ferme: true, questions: [], suite: null }, { "cache-control": cache });
    const args = [spot];
    let where = "q.spot_id = ?1 AND q.etat = 'visible'";
    if (apres) {
      // Curseur = id de la dernière question lue (jamais d'heure exacte dans la réponse).
      args.push(apres);
      // Le curseur doit être une question VISIBLE de CE spot : sinon il situerait dans le temps une question cachée.
      where += ` AND (${sqlMois("q.cree_le")}, q.id) < (SELECT ${sqlMois("x.cree_le")}, x.id FROM questions_spots x WHERE x.id = ?2 AND x.spot_id = ?1 AND x.etat = 'visible')`;
    }
    args.push(n + 1);
    // Service gelé (GENS-CONTRAT.md § 2.1), mais les règles de tous valent ici aussi : pseudo seulement si l'auteur a confirmé
    // ses 18 ans (§ 3.1, calculé à la lecture), et dates au mois pour tous, rangées au mois puis par identifiant (G4) : ni une
    // date au jour, ni un rang au jour ne situent une question signée entre deux autres.
    const majeur = sqlMajeur(await tablesGens(db));
    const { results } = await db.prepare(
      `SELECT q.id, q.user_id, q.texte, q.signe, q.close, q.cree_le, p.pseudo, ${majeur} AS majeur FROM questions_spots q LEFT JOIN profils_publics p ON p.user_id = q.user_id
       WHERE ${where} ORDER BY ${sqlMois("q.cree_le")} DESC, q.id DESC LIMIT ?${args.length}`,
    ).bind(...args).all();
    const page = results.slice(0, n);
    const suite = results.length > n ? page[page.length - 1].id : null;
    const u = await o.lecteur(ctx);
    const masques = await o.masquesDe(ctx, u);
    const visibles = await o.filtrerMasques(ctx, page, masques);
    let reps = [];
    if (visibles.length) {
      const ids = visibles.map((q) => q.id);
      const r = await db.prepare(
        `SELECT a.id, a.question_id, a.user_id, a.texte, a.signe, a.cree_le, p.pseudo, p.verifie, ${majeur} AS majeur,
           (SELECT COUNT(*) FROM reponse_mercis m WHERE m.reponse_id = a.id) AS mercis
           ${u ? `, EXISTS (SELECT 1 FROM reponse_mercis m WHERE m.reponse_id = a.id AND m.user_id = ?${ids.length + 1}) AS mon_merci` : ", 0 AS mon_merci"}
         FROM reponses_questions a LEFT JOIN profils_publics p ON p.user_id = a.user_id
         WHERE a.etat = 'visible' AND a.question_id IN (${marques(ids.length)}) ORDER BY mercis DESC, ${sqlMois("a.cree_le")} DESC, a.id DESC`,
      ).bind(...ids, ...(u ? [u.sub] : [])).all();
      reps = await o.filtrerMasques(ctx, r.results, masques);
    }
    const questions = [];
    for (const q of visibles) {
      const signe = signeRendu(q);
      const reponses = [];
      for (const a of reps.filter((x) => x.question_id === q.id)) {
        const s = signeRendu(a);
        reponses.push({
          id: a.id, texte: a.texte,
          auteur: { h: await o.empreinte(ctx, a.user_id, a.id, s), pseudo: s ? a.pseudo : null, yEtait: true, verifie: s && a.verifie === 1 },
          date: jour(a.cree_le).slice(0, 7), mercis: a.mercis, monMerci: !!u && a.mon_merci === 1, mienne: !!u && a.user_id === u.sub,
        });
      }
      questions.push({
        id: q.id, texte: q.texte, auteur: { h: await o.empreinte(ctx, q.user_id, q.id, signe), pseudo: signe ? q.pseudo : null },
        date: jour(q.cree_le).slice(0, 7), close: close(q, now), mienne: !!u && q.user_id === u.sub, reponses,
      });
    }
    return json(200, { spot, ouvert: true, questions, suite }, { "cache-control": cache });
  }

  // ---------- poser ----------
  async function poser(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 1024);
    const { id, spot, signe } = body;
    if (typeof id !== "string" || !Q_RE.test(id) || typeof spot !== "string" || !SPOT_RE.test(spot)) throw new HttpError(400, "champ_invalide");
    if (!absent(signe) && typeof signe !== "boolean") throw new HttpError(400, "champ_invalide");
    if (!spotConnu(spot)) throw new HttpError(400, "spot_inconnu");
    const f = texteDe(body.texte, QUESTION_MAX);
    if (!f.ok) {
      logEvent({ evt: "questions", status: 422, reason: `texte_${f.raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison: f.raison });
    }
    const { p } = await o.ecrivain(ctx, u);
    if (signe === true && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT user_id, etat FROM questions_spots WHERE id = ?1").bind(id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id, etat: deja.etat });
    }
    if (await spotFerme(db, spot)) throw new HttpError(403, "spot_ferme");
    const ouvertes = await db.prepare(
      "SELECT COUNT(*) AS n, SUM(CASE WHEN spot_id = ?2 THEN 1 ELSE 0 END) AS ici FROM questions_spots WHERE user_id = ?1 AND close = 0 AND etat IN ('attente','visible') AND cree_le >= ?3",
    ).bind(u.sub, spot, now - CLOSE_APRES_MS).first();
    if ((ouvertes?.ici ?? 0) > 0) throw new HttpError(409, "question_ouverte");
    if ((ouvertes?.n ?? 0) >= QUESTIONS_OUVERTES_MAX) throw new HttpError(409, "questions_max");
    if (await db.prepare("SELECT 1 AS x FROM questions_spots WHERE user_id = ?1 AND texte_norme = ?2 AND spot_id <> ?3 LIMIT 1").bind(u.sub, f.norme, spot).first()) {
      logEvent({ evt: "questions", status: 422, reason: "texte_doublon" });
      throw erreur(HttpError, 422, "texte_refuse", { raison: "doublon" });
    }
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "questions-poser", u.sub, [[3, DAY]]);
    const b = await guardCall(ctx.env, `day:questions:${jour(now)}`, "/budget", { limit: cfg.questionsBudget });
    if (!b.ok) {
      logEvent({ evt: "questions", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "questions_pleines");
    }
    const e = await etatInitial(ctx, cfg, u.sub);
    try {
      await db.prepare("INSERT INTO questions_spots (id, spot_id, user_id, texte, texte_norme, signe, etat, cree_le, maj_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)")
        .bind(id, spot, u.sub, f.texte, f.norme.slice(0, 200), signe === true ? 1 : 0, e, now).run();
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    logEvent({ evt: "questions", status: 201, reason: e });
    return json(201, { id, etat: e });
  }

  async function mienneOu404(ctx, id) {
    const u = await requireUser(ctx);
    const q = await ctx.env.DB.prepare("SELECT id, spot_id FROM questions_spots WHERE id = ?1 AND user_id = ?2").bind(id, u.sub).first();
    if (!q) throw new HttpError(404, "introuvable");
    return { u, q };
  }
  async function clore(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !Q_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const { u } = await mienneOu404(ctx, body.id);
    await o.ecritures(ctx, u.sub);
    await ctx.env.DB.prepare("UPDATE questions_spots SET close = 1, maj_le = ?2 WHERE id = ?1").bind(body.id, ctx.now()).run();
    return json(200, { ok: true });
  }
  /** Retirer = effacer pour de vrai, avec les réponses, leurs « Merci » et les signalements. Possible même service fermé. */
  async function retirer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !Q_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const { u } = await mienneOu404(ctx, body.id);
    await o.ecritures(ctx, u.sub);
    const db = ctx.env.DB;
    await db.batch(effacerQuestion(db, body.id));
    return json(200, { ok: true });
  }

  // ---------- répondre ----------
  async function repondre(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 1536);
    const { id, question, signe } = body;
    if (typeof id !== "string" || !A_RE.test(id) || typeof question !== "string" || !Q_RE.test(question)) throw new HttpError(400, "champ_invalide");
    if (!absent(signe) && typeof signe !== "boolean") throw new HttpError(400, "champ_invalide");
    const f = texteDe(body.texte, REPONSE_MAX);
    if (!f.ok) {
      logEvent({ evt: "questions", status: 422, reason: `texte_${f.raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison: f.raison });
    }
    const { p } = await o.ecrivain(ctx, u);
    if (signe === true && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT user_id, etat FROM reponses_questions WHERE id = ?1").bind(id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id, etat: deja.etat });
    }
    const q = await db.prepare("SELECT id, spot_id, user_id, close, cree_le FROM questions_spots WHERE id = ?1 AND etat = 'visible'").bind(question).first();
    if (!q) throw new HttpError(404, "introuvable");
    if (q.user_id === u.sub) throw new HttpError(403, "propre_question");
    if (close(q, now)) throw new HttpError(409, "question_close");
    if (await spotFerme(db, q.spot_id)) throw new HttpError(403, "spot_ferme");
    if (await db.prepare("SELECT 1 AS x FROM reponses_questions WHERE question_id = ?1 AND user_id = ?2").bind(question, u.sub).first()) throw new HttpError(409, "deja_repondu");
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM reponses_questions WHERE question_id = ?1 AND etat IN ('attente','visible')").bind(question).first();
    if (n >= REPONSES_PAR_QUESTION) throw new HttpError(409, "reponses_completes");
    // « Ne répond que celui qui y était » : un retour VISIBLE sur ce spot dans les 24 mois. Jamais renvoyé.
    const y = await db.prepare("SELECT 1 AS x FROM retours WHERE user_id = ?1 AND spot_id = ?2 AND etat = 'visible' AND date_session >= ?3 LIMIT 1")
      .bind(u.sub, q.spot_id, jour(now - DUREE_PUBLIQUE_MS)).first();
    if (!y) throw new HttpError(403, "pas_de_retour");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "questions-repondre", u.sub, [[2, MIN], [10, DAY]]);
    const b = await guardCall(ctx.env, `day:reponses:${jour(now)}`, "/budget", { limit: cfg.reponsesBudget });
    if (!b.ok) {
      logEvent({ evt: "questions", status: 503, reason: "plafond_jour_reponses" });
      throw new HttpError(503, "reponses_pleines");
    }
    const e = await etatInitial(ctx, cfg, u.sub);
    try {
      await db.prepare("INSERT INTO reponses_questions (id, question_id, user_id, texte, signe, etat, cree_le, maj_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)")
        .bind(id, question, u.sub, f.texte, signe === true ? 1 : 0, e, now).run();
    } catch {
      throw new HttpError(409, "deja_repondu");
    }
    logEvent({ evt: "questions", status: 201, reason: `reponse_${e}` });
    return json(201, { id, etat: e });
  }

  async function reponseRetirer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !A_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const a = await db.prepare("SELECT id FROM reponses_questions WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!a) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    await db.batch([
      db.prepare("DELETE FROM reponse_mercis WHERE reponse_id = ?1").bind(body.id),
      db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'reponse' AND cible_id = ?1").bind(body.id),
      db.prepare("DELETE FROM reponses_questions WHERE id = ?1").bind(body.id),
    ]);
    return json(200, { ok: true });
  }

  // ---------- merci, signaler ----------
  async function merci(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.reponse !== "string" || !A_RE.test(body.reponse)) throw new HttpError(400, "champ_invalide");
    if (!absent(body.merci) && typeof body.merci !== "boolean") throw new HttpError(400, "champ_invalide");
    const oui = body.merci !== false;
    const db = ctx.env.DB;
    const a = await db.prepare("SELECT a.user_id FROM reponses_questions a JOIN questions_spots q ON q.id = a.question_id WHERE a.id = ?1 AND a.etat = 'visible' AND q.etat = 'visible'")
      .bind(body.reponse).first();
    if (!a) throw new HttpError(404, "introuvable");
    if (a.user_id === u.sub) throw new HttpError(403, "propre_reponse");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "retours-merci", u.sub, [[100, DAY]]); // compteur commun avec les « Merci » des retours
    await t.ensureAccount(ctx, u.sub);
    if (oui) await db.prepare("INSERT INTO reponse_mercis (reponse_id, user_id, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(body.reponse, u.sub, ctx.now()).run();
    else await db.prepare("DELETE FROM reponse_mercis WHERE reponse_id = ?1 AND user_id = ?2").bind(body.reponse, u.sub).run();
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM reponse_mercis WHERE reponse_id = ?1").bind(body.reponse).first();
    return json(200, { ok: true, merci: oui, mercis: n });
  }

  async function signaler(ctx) {
    await ouvert(ctx);
    const u = await t.optionalUser(ctx);
    const body = await o.lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    const cible = body.cible;
    const type = typeof cible === "string" && Q_RE.test(cible) ? "question" : typeof cible === "string" && A_RE.test(cible) ? "reponse" : null;
    if (!type || !MOTIFS.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    const db = ctx.env.DB, now = ctx.now();
    const table = type === "question" ? "questions_spots" : "reponses_questions";
    const c = await db.prepare(
      type === "question"
        ? "SELECT id, user_id, etat, spot_id, cree_le FROM questions_spots WHERE id = ?1"
        : "SELECT a.id, a.user_id, a.etat, q.spot_id, a.cree_le FROM reponses_questions a JOIN questions_spots q ON q.id = a.question_id WHERE a.id = ?1",
    ).bind(cible).first();
    if (!c || (c.etat !== "visible" && c.etat !== "masque")) throw new HttpError(404, "introuvable");
    if (u && c.user_id === u.sub) throw new HttpError(403, type === "question" ? "propre_question" : "propre_reponse");
    const { n, accuse } = await o.signalerContenu(ctx, { type, id: cible, u, motif: body.motif, precision, illegal });
    // Masquage automatique : 3 comptes différents. Un signalement sans compte ne masque jamais seul.
    if (n >= 3 && c.etat === "visible") {
      await db.batch([
        db.prepare(`UPDATE ${table} SET etat = 'masque', motif = 'signalements', maj_le = ?2 WHERE id = ?1`).bind(cible, now),
        db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_masque', 'signalements', ?2)").bind(cible, now),
        ...((await tablesMotifs(db))
          ? [exposePour(db, c.user_id, { type, cibleId: c.id, spot: c.spot_id, decision: "mise_en_retrait", motif: "signalements", automatique: "decision", signalements: n, dateContenu: c.cree_le, now })]
          : []),
      ]);
      logEvent({ evt: "questions", reason: "auto_masque" });
    }
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  async function miennes(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, questions: [], reponses: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "questions-miennes", u.sub, [[60, HOUR]]);
    const depuis = entier(ctx.url.searchParams.get("depuis"), 0, 0, Number.MAX_SAFE_INTEGER);
    const db = ctx.env.DB, now = ctx.now();
    const { results: qs } = await db.prepare(
      `SELECT q.*, (SELECT COUNT(*) FROM reponses_questions a WHERE a.question_id = q.id AND a.etat = 'visible') AS n_rep,
         (SELECT COUNT(*) FROM reponses_questions a WHERE a.question_id = q.id AND a.etat = 'visible' AND a.cree_le > ?2) AS n_nouv
       FROM questions_spots q WHERE q.user_id = ?1 ORDER BY q.cree_le DESC LIMIT 200`,
    ).bind(u.sub, depuis).all();
    const { results: rs } = await db.prepare(
      `SELECT a.*, q.spot_id, (SELECT COUNT(*) FROM reponse_mercis m WHERE m.reponse_id = a.id) AS mercis
       FROM reponses_questions a JOIN questions_spots q ON q.id = a.question_id WHERE a.user_id = ?1 ORDER BY a.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    return json(200, {
      ouvert: configCommunaute(ctx.env).questions,
      questions: qs.map((q) => ({ id: q.id, spot: q.spot_id, texte: q.texte, signe: q.signe === 1, etat: q.etat, motif: q.motif, close: close(q, now),
        nReponses: q.n_rep, nouvelles: q.n_nouv, creeLe: q.cree_le })),
      reponses: rs.map((a) => ({ id: a.id, question: a.question_id, spot: a.spot_id, texte: a.texte, signe: a.signe === 1, etat: a.etat, motif: a.motif,
        mercis: a.mercis, creeLe: a.cree_le })),
    });
  }

  return {
    "GET /api/v1/questions/etat": ["questions_etat", etat, { csrf: false }],
    "GET /api/v1/questions": ["questions_lire", lire, { csrf: false }],
    "POST /api/v1/questions": ["questions_poser", poser],
    "POST /api/v1/questions/clore": ["questions_clore", clore],
    "POST /api/v1/questions/retirer": ["questions_retirer", retirer],
    "POST /api/v1/questions/repondre": ["questions_repondre", repondre],
    "POST /api/v1/questions/reponses/retirer": ["questions_reponse_retirer", reponseRetirer],
    "POST /api/v1/questions/merci": ["questions_merci", merci],
    "POST /api/v1/questions/signaler": ["questions_signaler", signaler],
    "GET /api/v1/questions/miennes": ["questions_miennes", miennes, { csrf: false }],
  };
}

/** Effacement complet d'une question (réponses, « Merci », signalements). */
export function effacerQuestion(db, id) {
  return [
    db.prepare("DELETE FROM reponse_mercis WHERE reponse_id IN (SELECT id FROM reponses_questions WHERE question_id = ?1)").bind(id),
    db.prepare("DELETE FROM signalements_contenus WHERE (cible_type = 'question' AND cible_id = ?1) OR (cible_type = 'reponse' AND cible_id IN (SELECT id FROM reponses_questions WHERE question_id = ?1))").bind(id),
    db.prepare("DELETE FROM reponses_questions WHERE question_id = ?1").bind(id),
    db.prepare("DELETE FROM questions_spots WHERE id = ?1").bind(id),
  ];
}

/** Suppression du compte : instructions du MÊME lot que l'effacement du compte (TRIBU-CONTRAT.md § D, A). */
export function instructionsSuppressionQuestions(db, sub) {
  const p = (sql) => db.prepare(sql).bind(sub);
  return [
    p(`DELETE FROM reponse_mercis WHERE user_id = ?1
         OR reponse_id IN (SELECT id FROM reponses_questions WHERE user_id = ?1 OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1))`),
    p(`DELETE FROM signalements_contenus WHERE auteur = ?1
         OR (cible_type = 'question' AND cible_id IN (SELECT id FROM questions_spots WHERE user_id = ?1))
         OR (cible_type = 'reponse' AND cible_id IN (SELECT id FROM reponses_questions WHERE user_id = ?1 OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1)))`),
    p("DELETE FROM reponses_questions WHERE user_id = ?1 OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1)"),
    p("DELETE FROM questions_spots WHERE user_id = ?1"),
  ];
}

/** Tâche de nuit : fermées à 30 jours, effacées à 12 mois, textes sans décision après 7 jours refusés (« delai »). */
export function nuitQuestions(db, now, motifs = false) {
  const vieilles = "SELECT id FROM questions_spots WHERE cree_le < ?1";
  const auto = { decision: "refus", motif: "delai", automatique: "decision", now };
  return [
    // Exposé des motifs (DSA art. 17) des refus pour délai, AVANT le changement d'état (même lot).
    ...(motifs ? [
      exposesSelect(db, "SELECT user_id, id AS cible_id, spot_id FROM questions_spots WHERE etat = 'attente' AND cree_le < ?1", [now - DELAI_RELECTURE_MS], { ...auto, type: "question" }),
      exposesSelect(db, "SELECT a.user_id, a.id AS cible_id, q.spot_id FROM reponses_questions a JOIN questions_spots q ON q.id = a.question_id WHERE a.etat = 'attente' AND a.cree_le < ?1",
        [now - DELAI_RELECTURE_MS], { ...auto, type: "reponse" }),
    ] : []),
    db.prepare("UPDATE questions_spots SET close = 1 WHERE close = 0 AND cree_le < ?1").bind(now - CLOSE_APRES_MS),
    db.prepare(`DELETE FROM reponse_mercis WHERE reponse_id IN (SELECT id FROM reponses_questions WHERE question_id IN (${vieilles}))`).bind(now - EFFACEE_APRES_MS),
    db.prepare(`DELETE FROM signalements_contenus WHERE (cible_type = 'question' AND cible_id IN (${vieilles}))
      OR (cible_type = 'reponse' AND cible_id IN (SELECT id FROM reponses_questions WHERE question_id IN (${vieilles})))`).bind(now - EFFACEE_APRES_MS),
    db.prepare(`DELETE FROM reponses_questions WHERE question_id IN (${vieilles})`).bind(now - EFFACEE_APRES_MS),
    db.prepare("DELETE FROM questions_spots WHERE cree_le < ?1").bind(now - EFFACEE_APRES_MS),
    db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM questions_spots WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("UPDATE questions_spots SET etat = 'refuse', motif = 'delai', maj_le = ?2 WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM reponses_questions WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("UPDATE reponses_questions SET etat = 'refuse', motif = 'delai', maj_le = ?2 WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
  ];
}

/** Export : ce que la personne a écrit ou donné ici. */
export async function exportQuestions(db, sub) {
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const { results: q } = await db.prepare("SELECT id, spot_id, texte, signe, etat, motif, close, cree_le FROM questions_spots WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: a } = await db.prepare("SELECT id, question_id, texte, signe, etat, motif, cree_le FROM reponses_questions WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: m } = await db.prepare("SELECT reponse_id, cree_le FROM reponse_mercis WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    questions: q.map((x) => ({ id: x.id, spot: x.spot_id, texte: x.texte, signe: x.signe === 1, etat: x.etat, motif: x.motif, close: x.close === 1, le: iso(x.cree_le) })),
    reponses: a.map((x) => ({ id: x.id, question: x.question_id, texte: x.texte, signe: x.signe === 1, etat: x.etat, motif: x.motif, le: iso(x.cree_le) })),
    mercisReponses: m.map((x) => ({ reponse: x.reponse_id, le: iso(x.cree_le) })),
  };
}
