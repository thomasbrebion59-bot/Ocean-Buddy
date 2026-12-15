// « Ils y étaient » : retours de terrain des membres sur les spots, photos, « Merci, ça m'a aidé », signalements,
// blocages, profil public (passeport) et modération pour une seule personne.
// Contrat suivi par l'app : server/ob-api/RETOURS-CONTRAT.md. Conception : CONCEPTION-AVIS-SPOTS.md § 3 à 6.
// Mise en service : docs/retours/MISE-EN-SERVICE.md.
//
// Règles tenues ici :
//   - FERMÉ par défaut : RETOURS_OUVERTS doit valoir "1" exactement. Fermé : écritures 503 retours_fermes, lecture vide
//     (200, ouvert:false), la modération du fondateur et le retrait de ses propres retours restent possibles ;
//   - un retour ajoute de la prudence, jamais n'en retire (src/retours-synthese.js) : ni niveau, ni jauge, ni verdict ;
//   - jamais de user_id, d'e-mail ni d'IP dans une réponse publique : l'auteur est une empreinte HMAC de 20 caractères,
//     stable pour un retour SIGNÉ (elle va avec le pseudo), propre à chaque retour NON signé (jamais reliable au pseudo
//     ni aux autres retours de la même personne) ;
//   - « Masquer cet auteur » : l'app envoie l'id du retour, le serveur retrouve l'auteur et filtre lui-même la lecture
//     (masque « signé » ou masque « anonyme » : un masque n'éclaire jamais l'autre visage de la personne) ;
//   - photos invisibles au public tant que le fondateur ne les a pas validées ; métadonnées retirées avant stockage ;
//   - publier = compte + profil public (règles acceptées, case « 15 ans et plus » cochée) ; lire = libre ;
//   - limites atomiques par compte et par IP (Durable Object Guard) et plafonds globaux par jour ;
//   - journaux {evt, route, status, reason} seulement : jamais de texte, de pseudo, d'identifiant ni d'IP.

import SPOTS from "./spots-retours.js";
import { nettoyerTexte, longueur } from "./notify.js";
import { filtrerConseil, verifierPseudo } from "./retours-filtre.js";
import { syntheseSpot, ACTIVITES, NIVEAUX, MOMENTS, RESSENTIS, CHOIX, POINTS, ALERTES, DUREE_PUBLIQUE_MS } from "./retours-synthese.js";
import { nettoyerImage, TYPES_PHOTO } from "./retours-images.js";
import { pageModeration } from "./retours-moderation-page.js";
import { AGE_CONTENUS, AGE_RELATION, REGLES_AGE, tablesGens, sqlMajeur, signeRendu, reponseAge, estMajeur } from "./age.js";
import { tablesProfil, profilEnrichiOuvert, lireEnrichi, lireVisibilite, visiblePour, carteVisibilite, champsNouveaux, LECTURES_MEMBRES_JOUR } from "./profil-enrichi.js";
import { tablesMotifs, lireIllegal, accuserReception, exposePour, exposesSelect, exposesRestriction, exposesLevee, informerSignaleurs, lireFaits, exigerFaits, SUR_CONFLIT_ILLEGAL } from "./motifs.js";

const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
export const RETOUR_MAX_OCTETS = 2048;
export const PHOTO_MAX_OCTETS = 2 * 1024 * 1024; // 2 Mo après compression dans l'app (1600 px de large suffisent)

/** Corps binaire lu par morceaux, coupé dès que `max` octets sont dépassés (un corps sans content-length n'est jamais lu
 *  en entier en mémoire). Renvoie les octets, ou null si c'est trop lourd. */
export async function lireOctetsBornes(request, max) {
  if (!request.body) return new Uint8Array(0);
  const lecteur = request.body.getReader();
  const morceaux = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      try { await lecteur.cancel(); } catch { /* déjà fermé */ }
      return null;
    }
    morceaux.push(value);
  }
  const out = new Uint8Array(total);
  let i = 0;
  for (const m of morceaux) { out.set(m, i); i += m.byteLength; }
  return out;
}
export const PHOTOS_PAR_RETOUR = 3;
export const AGE_MIN = AGE_CONTENUS; // seuil unique : src/age.js (GENS-CONTRAT.md § 3.1)
export const JOURS_PASSES_MAX = 30;
export const DELAI_CONSEIL_MS = 7 * DAY;
export const DELAI_PHOTO_MS = 30 * DAY;
export const DELAI_ENVOI_PHOTO_MS = HOUR;
export const FENETRE_PHOTOS_MS = 7 * DAY; // photos ajoutées dans les 7 jours qui suivent le retour
export const PAGE_DEFAUT = 10, PAGE_MAX = 20;
export const MOTIFS_SIGNALEMENT = ["danger", "faux", "insulte", "perso", "pub", "illegal", "autre"];
export const MOTIFS_MODERATION = ["danger", "faux", "insulte", "perso", "pub", "illegal", "hors_sujet", "photo_personne", "photo_qualite", "delai", "signalements", "autre"];
export const ACTIONS = ["publier_conseil", "refuser_conseil", "masquer", "retablir", "valider_photo", "refuser_photo", "restreindre", "lever",
  "classer_signalements", "fermer_spot", "ouvrir_spot", "identite_supprimee"];

const RETOUR_ID_RE = /^r_[a-z0-9]{16,32}$/;
const PHOTO_ID_RE = /^p_[a-z0-9]{16,32}$/;
const SPOT_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/;
const H_RE = /^[0-9a-f]{20}$/;
const VERSION_RE = /^[A-Za-z0-9._-]{1,20}$/;
const PSEUDO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;

function entier(raw, defaut, min, max) {
  const n = Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
}
/** Réglages (wrangler.toml et secrets). Tout est fermé sauf RETOURS_OUVERTS = "1" exactement. */
export function configRetours(env) {
  const ouverture = /^\d{4}-\d{2}-\d{2}$/.test(String(env.OUVERTURE_PUBLIQUE ?? "").trim()) ? Date.parse(`${String(env.OUVERTURE_PUBLIQUE).trim()}T00:00:00Z`) : null;
  const ouverts = String(env.RETOURS_OUVERTS ?? "").trim() === "1";
  const owner = String(env.OWNER_SUB ?? "").trim();
  return {
    ouverts,
    photos: ouverts && !!env.RETOURS_PHOTOS && typeof env.RETOURS_PHOTOS.put === "function",
    budgetJour: entier(env.RETOURS_BUDGET_JOUR, 300, 1, 5000),
    photosBudgetJour: entier(env.RETOURS_PHOTOS_BUDGET_JOUR, 100, 0, 2000),
    regles: VERSION_RE.test(String(env.RETOURS_REGLES_VERSION ?? "")) ? String(env.RETOURS_REGLES_VERSION) : "2026-12",
    owner: owner.length >= 8 ? owner : null,
    ouverture: Number.isFinite(ouverture) ? ouverture : null,
  };
}

export const spotConnu = (id) => typeof id === "string" && SPOT_RE.test(id) && Object.hasOwn(SPOTS, id);
export const dangerSpot = (id) => (Object.hasOwn(SPOTS, id) ? SPOTS[id] : 4);
const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
const absent = (v) => v === undefined || v === null;
function idAleatoire(prefixe) {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return prefixe + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function lireJson(t, defaut) {
  try { return JSON.parse(t); } catch { return defaut; }
}
const lireEtiquettes = (t) => { const e = lireJson(t, []); return Array.isArray(e) ? e : []; };

// ---------- blocage réciproque (GENS-CONTRAT.md § 3.2), partagé avec src/communaute.js ----------
/** « Qui me bloque » : lu par la clé, servi par l'index blocages_cle (migration 0009). ?1 = HMAC(« bloc|<lecteur> »). */
export const SQL_QUI_ME_BLOQUE = "SELECT user_id FROM blocages WHERE auteur_masque = ?1 LIMIT 500";
/**
 * Masques posés par la personne qui lit (Set de clés), avec en plus `bloqueurs` : les comptes qui l'ont bloquée. Toute clé
 * « bloc|<sub> » vaut blocage réciproque ; une clé « bloc-anon|… » reste un simple masque d'un contenu. Deux lectures par
 * requête connectée, jamais une par ligne. `moi` = HMAC(« bloc|<sub> »).
 */
export async function blocagesDe(db, sub, moi) {
  const { results } = await db.prepare("SELECT auteur_masque FROM blocages WHERE user_id = ?1 LIMIT 500").bind(sub).all();
  const masques = new Set(results.map((r) => r.auteur_masque));
  const { results: b } = await db.prepare(SQL_QUI_ME_BLOQUE).bind(moi).all();
  masques.bloqueurs = new Set(b.map((r) => r.user_id));
  return masques;
}
/**
 * « Cette personne et le lecteur se bloquent-ils ? » (dans un sens ou dans l'autre), à partir des masques de blocagesDe ;
 * cleBloc(sub) donne la clé « bloc|sub ». null sans lecteur. Sert au pseudo du Gardien du spot (pepites.js, gardienDe).
 */
export const cacherBloques = (masques, cleBloc) => (masques ? async (sub) => masques.bloqueurs.has(sub) || masques.has(await cleBloc(sub)) : null);
/**
 * Contenu traité comme signé (clé de masque « bloc|sub ») : exactement quand le pseudo est rendu (age.js, signeRendu). Les
 * pépites (gelées, GENS-CONTRAT.md § 2.1) ne lisent pas la colonne `majeur` : règle d'avant pour elles ; les questions gelées
 * la lisent (pseudo seulement à 18 ans confirmés).
 */
export const cleSigne = (r) => (r.majeur === undefined ? r.signe === 1 && !!r.pseudo : signeRendu(r));

/** Les tables de la migration 0003 existent-elles ? (Worker déployé avant la migration : on reste fermé proprement.) */
const tablesVues = new WeakMap();
export async function tablesPresentes(db) {
  if (tablesVues.get(db) === true) return true;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('retours','profils_publics','retour_photos')").first();
    const ok = r?.n === 3;
    if (ok) tablesVues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Validation pure d'un retour (corps de POST /api/v1/retours). { ok: true, retour } ou { ok: false, champ }.
 * Le conseil est filtré à part (filtrerConseil) : sa raison de refus est rendue à l'app.
 */
export function validerRetour(body, { now }) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, champ: "corps" };
  const { id, spot, date, moment, activite, niveau, choix, note, ressenti, points, alertes, signe } = body;
  if (typeof id !== "string" || !RETOUR_ID_RE.test(id)) return { ok: false, champ: "id" };
  if (typeof spot !== "string" || !SPOT_RE.test(spot)) return { ok: false, champ: "spot" };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || jour(Date.parse(`${date}T00:00:00Z`) || 0) !== date) return { ok: false, champ: "date" };
  if (date > jour(now + DAY) || date < jour(now - JOURS_PASSES_MAX * DAY)) return { ok: false, champ: "date" };
  if (!absent(moment) && !MOMENTS.includes(moment)) return { ok: false, champ: "moment" };
  if (!ACTIVITES.includes(activite)) return { ok: false, champ: "activite" };
  if (!NIVEAUX.includes(niveau)) return { ok: false, champ: "niveau" };
  if (!Number.isInteger(note) || note < 1 || note > 5) return { ok: false, champ: "note" };
  if (!RESSENTIS.includes(ressenti)) return { ok: false, champ: "ressenti" };
  const c = {};
  if (!absent(choix)) {
    if (typeof choix !== "object" || Array.isArray(choix)) return { ok: false, champ: "choix" };
    for (const [k, v] of Object.entries(choix)) {
      if (!Object.hasOwn(CHOIX, k)) return { ok: false, champ: "choix" };
      if (absent(v)) continue; // « Je ne sais pas »
      if (!CHOIX[k].includes(v)) return { ok: false, champ: "choix" };
      c[k] = v;
    }
  }
  const liste = (v, permis) => {
    if (absent(v)) return [];
    if (!Array.isArray(v) || v.length > 3 || new Set(v).size !== v.length || !v.every((x) => permis.includes(x))) return null;
    return v;
  };
  const p = liste(points, POINTS);
  if (!p) return { ok: false, champ: "points" };
  const a = liste(alertes, ALERTES);
  if (!a) return { ok: false, champ: "alertes" };
  if (!absent(signe) && typeof signe !== "boolean") return { ok: false, champ: "signe" };
  return {
    ok: true,
    retour: { id, spot, date, moment: absent(moment) ? null : moment, activite, niveau, choix: c, note, ressenti, points: p, alertes: a, signe: signe === true },
  };
}

/** Erreur avec champs en plus dans le corps (ex. { raison } pour conseil_refuse). */
function erreur(HttpError, status, code, extra) {
  const e = new HttpError(status, code);
  if (extra) e.extra = extra;
  return e;
}

/**
 * Routes des retours. Les outils viennent de index.js (pas d'import circulaire) :
 * { json, limit, guardCall, readBody, HttpError, logEvent, requireUser, optionalUser, ensureAccount, bucket }.
 */
export function routesRetours(t) {
  const { json, limit, guardCall, readBody, HttpError, logEvent, requireUser, optionalUser, ensureAccount, bucket } = t;
  // Étape 2 (src/communaute*.js, src/pepites.js, src/tribus.js), branchée par index.js : file de modération commune,
  // Gardien du spot, masques des questions et des pépites, profil ouvert aussi pour les tribus. Absente : rien ne change.
  const co = t.communaute ?? null;
  const surCommunaute = async (f, defaut) => {
    if (!co) return defaut;
    try { return await f(co); } catch (e) { if (e instanceof HttpError) throw e; return defaut; }
  };
  const fermes = () => new HttpError(503, "retours_fermes");

  async function ouvertOuErreur(ctx) {
    const cfg = configRetours(ctx.env);
    if (!cfg.ouverts) throw fermes();
    if (!(await tablesPresentes(ctx.env.DB))) {
      logEvent({ evt: "retours", reason: "migration_absente" });
      throw fermes();
    }
    return cfg;
  }
  /**
   * Empreintes HMAC (20 caractères hexadécimaux) : ne permettent pas de retrouver le compte.
   *   - publique d'un retour signé : « auteur|sub », la même sur tous ses retours signés (elle va déjà avec le pseudo) ;
   *   - publique d'un retour NON signé : « auteur|sub|id », propre à ce retour : rien ne le relie au pseudo ni aux autres ;
   *   - de masque (jamais servies) : « bloc|sub » masque les retours signés ; « bloc-anon|sub|id » masque CE retour non signé
   *     seulement (une clé commune à tous les retours anonymes d'une personne dirait, en masquant deux retours, s'ils sont
   *     du même auteur).
   */
  const memo = new Map();
  async function hmac(ctx, texte) {
    const k = `${ctx.cfg.hashKey}|${texte}`;
    if (!memo.has(k)) {
      if (memo.size > 4000) memo.clear();
      memo.set(k, await bucket(ctx.cfg, texte));
    }
    return memo.get(k);
  }
  const empreinte = (ctx, sub, retourId, signe) => hmac(ctx, signe ? `auteur|${sub}` : `auteur|${sub}|${retourId}`);
  const cleMasque = (ctx, sub, signe, id) => hmac(ctx, signe ? `bloc|${sub}` : `bloc-anon|${sub}|${id}`);
  /** La personne qui lit, ou null (sans compte, ou jeton périmé : lecture publique, sans filtre). */
  async function lecteurDe(ctx) {
    try { return await optionalUser(ctx); } catch { return null; }
  }
  /** Masques de la personne qui lit (vide sans compte) : un Set d'empreintes de masque. */
  async function masquesDe(ctx, u) {
    if (!u) return null;
    return blocagesDe(ctx.env.DB, u.sub, await hmac(ctx, `bloc|${u.sub}`));
  }
  /** Retire les auteurs masqués par la personne qui lit, et les retours signés de ceux qui l'ont bloquée. */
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
  /** A et B se bloquent-ils, dans un sens ou dans l'autre ? */
  async function entreBloques(ctx, a, b) {
    const [ka, kb] = [await hmac(ctx, `bloc|${a}`), await hmac(ctx, `bloc|${b}`)];
    return !!(await ctx.env.DB.prepare("SELECT 1 AS x FROM blocages WHERE (user_id = ?1 AND auteur_masque = ?2) OR (user_id = ?3 AND auteur_masque = ?4) LIMIT 1")
      .bind(a, kb, b, ka).first());
  }
  async function profil(ctx, sub) {
    return ctx.env.DB.prepare("SELECT * FROM profils_publics WHERE user_id = ?1").bind(sub).first();
  }
  async function invalider(db, spot) {
    await db.prepare("DELETE FROM syntheses_spots WHERE spot_id = ?1").bind(spot).run();
  }
  async function lireCorps(ctx, max) {
    try {
      return await readBody(ctx.request, max);
    } catch (e) {
      if (e instanceof HttpError && e.status === 413) throw e;
      throw new HttpError(400, "champ_invalide");
    }
  }
  const ecritures = (ctx, sub) => limit(ctx, "retours-ecrire", sub, [[20, MIN]]);

  // ---------- lecture publique ----------
  async function synthese(ctx, spot) {
    const db = ctx.env.DB, now = ctx.now();
    const s = await db.prepare("SELECT data, maj_le FROM syntheses_spots WHERE spot_id = ?1").bind(spot).first();
    if (s && s.maj_le > now - HOUR) return lireJson(s.data, null);
    // G4 (GENS-CONTRAT.md) : la synthèse ne date rien au jour (alertes au mois) et la carte des 24 h ne compte pas un retour
    // rendu signé, comme « recents24h » : elle dirait qu'il vient d'être écrit.
    const { results } = await db.prepare(
      `SELECT r.user_id, r.date_session, r.niveau, r.note, r.ressenti, r.choix, r.points, r.alertes, r.cree_le, r.signe, p.pseudo, ${sqlMajeur(await tablesGens(db))} AS majeur
       FROM retours r LEFT JOIN profils_publics p ON p.user_id = r.user_id WHERE r.spot_id = ?1 AND r.etat = 'visible' AND r.date_session >= ?2`,
    ).bind(spot, jour(now - DUREE_PUBLIQUE_MS)).all();
    const data = syntheseSpot(results.map((r) => ({ ...r, signeRendu: signeRendu(r) })), { now });
    await db.prepare("INSERT INTO syntheses_spots (spot_id, data, maj_le) VALUES (?1, ?2, ?3) ON CONFLICT(spot_id) DO UPDATE SET data = excluded.data, maj_le = excluded.maj_le")
      .bind(spot, JSON.stringify(data), now).run();
    return data;
  }
  async function publics(ctx, rows, lecteur) {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const marks = ids.map((_, i) => `?${i + 1}`).join(",");
    const { results: photos } = await ctx.env.DB.prepare(
      `SELECT id, retour_id, rang FROM retour_photos WHERE etat = 'validee' AND retour_id IN (${marks}) ORDER BY retour_id, rang`,
    ).bind(...ids).all();
    // « Merci » : jamais le nombre (GENS-CONTRAT.md § 2.5), seulement l'état du bouton de la personne qui lit.
    const mesMercis = new Set();
    if (lecteur) {
      const { results: m } = await ctx.env.DB.prepare(`SELECT retour_id FROM retour_mercis WHERE user_id = ?${ids.length + 1} AND retour_id IN (${marks})`)
        .bind(...ids, lecteur.sub).all();
      for (const x of m) mesMercis.add(x.retour_id);
    }
    const parRetour = new Map();
    for (const p of photos) {
      if (!parRetour.has(p.retour_id)) parRetour.set(p.retour_id, []);
      parRetour.get(p.retour_id).push({ id: p.id, url: `/api/v1/retours/photo?id=${p.id}` });
    }
    const out = [];
    for (const r of rows) {
      // Pseudo seulement si le retour est signé ET l'auteur a 18 ans et plus (calculé à la lecture : GENS-CONTRAT.md § 2.5).
      const signe = signeRendu(r);
      out.push({
        id: r.id,
        spot: r.spot_id,
        auteur: { h: await empreinte(ctx, r.user_id, r.id, signe), pseudo: signe ? r.pseudo : null, niveau: r.niveau, fondateur: signe && r.fondateur === 1 },
        // G4 : au mois pour TOUS les retours, signés ou non. Un retour non signé daté au jour, rangé à côté d'un retour
        // signé, situerait le jour de celui-ci.
        date: r.date_session.slice(0, 7),
        moment: r.moment,
        activite: r.activite,
        choix: lireJson(r.choix, {}),
        note: r.note,
        ressenti: r.ressenti,
        points: lireJson(r.points, []),
        alertes: lireJson(r.alertes, []),
        conseil: r.conseil_etat === "publie" ? r.conseil : null,
        photos: parRetour.get(r.id) ?? [],
        monMerci: mesMercis.has(r.id),
      });
    }
    return out;
  }
  const selectPublic = (gens) => `SELECT r.id, r.user_id, r.spot_id, r.date_session, r.moment, r.activite, r.niveau, r.choix, r.note, r.ressenti, r.points, r.alertes,
      r.signe, r.conseil, r.conseil_etat, r.cree_le, p.pseudo, p.fondateur, ${sqlMajeur(gens)} AS majeur
    FROM retours r LEFT JOIN profils_publics p ON p.user_id = r.user_id`;

  async function lire(ctx) {
    const spot = ctx.url.searchParams.get("spot") ?? "";
    if (!SPOT_RE.test(spot)) throw new HttpError(400, "champ_invalide");
    const niveau = ctx.url.searchParams.get("niveau");
    if (niveau !== null && niveau !== "" && niveau !== "tous" && !NIVEAUX.includes(niveau)) throw new HttpError(400, "champ_invalide");
    const apres = ctx.url.searchParams.get("apres");
    let curseur = null;
    if (apres) {
      // Curseur = id du dernier retour lu, seulement : l'ancienne forme « date.id » permettait, en balayant les jours, de
      // retrouver le jour d'un retour signé (G4). Elle est refusée.
      if (!RETOUR_ID_RE.test(apres)) throw new HttpError(400, "champ_invalide");
      curseur = { id: apres };
    }
    const n = entier(ctx.url.searchParams.get("n"), PAGE_DEFAUT, 1, PAGE_MAX);
    const cfg = configRetours(ctx.env);
    // Avec un compte, la réponse dépend de ses masques : jamais gardée dans un cache partagé.
    const avecCompte = /^Bearer /.test(ctx.request.headers.get("authorization") ?? "") || /(?:^|[;\s])(?:__Host-|__Secure-)?ob_(?:at|rt)=/.test(ctx.request.headers.get("cookie") ?? "");
    const cache = avecCompte ? "private, no-store" : "public, max-age=60";
    const vide = { spot, ouvert: false, synthese: null, recents24h: [], recents: [], suite: null, genere: ctx.now() };
    if (!cfg.ouverts || !(await tablesPresentes(ctx.env.DB))) return json(200, vide);
    if (!spotConnu(spot)) throw new HttpError(404, "spot_inconnu");
    await limit(ctx, "retours-lire", ctx.ip, [[120, MIN]]);
    const db = ctx.env.DB, now = ctx.now();
    if (await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(spot).first())
      return json(200, { ...vide, ouvert: true, ferme: true }, { "cache-control": cache });
    const args = [spot, jour(now - DUREE_PUBLIQUE_MS)];
    let where = "r.spot_id = ?1 AND r.etat = 'visible' AND r.date_session >= ?2";
    if (NIVEAUX.includes(niveau)) { args.push(niveau); where += ` AND r.niveau = ?${args.length}`; }
    // G4 : le mois de la séance d'abord, puis l'identifiant (tiré au hasard) : jamais le jour. Trié au jour, le rang d'un
    // retour signé entre deux retours dont on connaît le jour (les siens, par exemple) dirait le jour de sa séance.
    if (curseur) {
      // Le curseur doit être un retour VISIBLE de CE spot : sinon il situerait dans le temps un retour caché.
      args.push(curseur.id);
      where += ` AND (substr(r.date_session, 1, 7), r.id) < (SELECT substr(date_session, 1, 7), id FROM retours WHERE id = ?${args.length} AND spot_id = ?1 AND etat = 'visible')`;
    }
    args.push(n + 1);
    const gens = await tablesGens(db);
    const { results } = await db.prepare(`${selectPublic(gens)} WHERE ${where} ORDER BY substr(r.date_session, 1, 7) DESC, r.id DESC LIMIT ?${args.length}`).bind(...args).all();
    const page = results.slice(0, n);
    const suite = results.length > n ? page[page.length - 1].id : null;
    const lecteur = await lecteurDe(ctx);
    const masques = await masquesDe(ctx, lecteur);
    let recents24h = [];
    if (!curseur) {
      // G4 : « publié depuis moins de 24 h » daterait la séance au jour. Un retour rendu signé n'y figure donc jamais (même
      // sans pseudo, son id le relierait à « recents ») : il reste dans « recents », daté au mois.
      // Écartés dans la requête, avant la limite de 5 : sinon une liste plus courte trahirait des retours signés récents.
      const r24 = await db.prepare(`${selectPublic(gens)} WHERE r.spot_id = ?1 AND r.etat = 'visible' AND r.cree_le >= ?2
        AND NOT (r.signe = 1 AND p.pseudo IS NOT NULL AND ${sqlMajeur(gens)}) ORDER BY r.cree_le DESC LIMIT 5`).bind(spot, now - DAY).all();
      recents24h = await publics(ctx, await filtrerMasques(ctx, r24.results.filter((r) => !signeRendu(r)), masques), lecteur);
    }
    return json(200, {
      spot,
      ouvert: true,
      synthese: await avecGardien(db, spot, await synthese(ctx, spot), cacherBloques(masques, (x) => hmac(ctx, `bloc|${x}`))),
      recents24h,
      recents: await publics(ctx, await filtrerMasques(ctx, page, masques), lecteur),
      suite,
      genere: now,
    }, { "cache-control": cache });
  }

  /** « Gardien du spot » (ajout rétrocompatible) : seulement si l'étape 2 est en place. */
  async function avecGardien(db, spot, s, cacher = null) {
    if (!s || !co) return s;
    const g = await surCommunaute((c) => c.gardienDe(db, spot, cacher), undefined);
    return g === undefined ? s : { ...s, gardien: g };
  }

  async function etat(ctx) {
    const cfg = configRetours(ctx.env);
    const ok = cfg.ouverts && (await tablesPresentes(ctx.env.DB));
    return json(200, { ouvert: ok, photos: ok && cfg.photos, regles: cfg.regles, ageMin: AGE_MIN, ageRelation: AGE_RELATION, photosParRetour: PHOTOS_PAR_RETOUR, photoMaxOctets: PHOTO_MAX_OCTETS, typesPhoto: TYPES_PHOTO },
      { "cache-control": "public, max-age=60" });
  }

  // ---------- publier ----------
  async function publier(ctx) {
    const cfg = await ouvertOuErreur(ctx);
    const u = await requireUser(ctx);
    const body = await lireCorps(ctx, RETOUR_MAX_OCTETS);
    const now = ctx.now(), db = ctx.env.DB;
    const v = validerRetour(body, { now });
    if (!v.ok) {
      logEvent({ evt: "retours", status: 400, reason: `champ_${v.champ}` });
      throw new HttpError(400, "champ_invalide");
    }
    const r = v.retour;
    if (!spotConnu(r.spot)) throw new HttpError(400, "spot_inconnu");
    const f = filtrerConseil(body.conseil);
    if (!f.ok) {
      logEvent({ evt: "retours", status: 422, reason: `conseil_${f.raison}` });
      throw erreur(HttpError, 422, "conseil_refuse", { raison: f.raison });
    }
    await ensureAccount(ctx, u.sub);
    const p = await profil(ctx, u.sub);
    if (!p) throw new HttpError(403, "profil_requis");
    // Compte banni (GENS-CONTRAT.md § 3.7) : l'empreinte de son e-mail est écrite à cette écriture, avant tout refus (règles
    // à accepter comprises).
    if (p.banni_le && t.marquerBanni) await t.marquerBanni(ctx, u.sub);
    if (p.regles_version !== cfg.regles) throw new HttpError(403, "regles_requises");
    if (p.restreint_le) throw new HttpError(403, "compte_restreint");
    if (r.signe && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    // Signer est réservé aux 18 ans et plus (§ 3.1) : sans « oui » à la question d'âge, le retour est enregistré non signé.
    if (!p.majeur_confirme_le) r.signe = false;
    // Renvoi du même retour (réseau coupé, double appui) : même réponse, rien de neuf.
    const deja = await db.prepare("SELECT user_id, etat, conseil_etat FROM retours WHERE id = ?1").bind(r.id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id: r.id, etat: deja.etat, conseil: deja.conseil_etat });
    }
    if (await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(r.spot).first()) throw new HttpError(403, "spot_ferme");
    if (await db.prepare("SELECT 1 AS x FROM retours WHERE user_id = ?1 AND spot_id = ?2 AND date_session = ?3").bind(u.sub, r.spot, r.date).first())
      throw new HttpError(409, "deja_publie");
    if (f.texte) {
      const meme = await db.prepare("SELECT 1 AS x FROM retours WHERE user_id = ?1 AND conseil_norme = ?2 AND spot_id <> ?3 LIMIT 1").bind(u.sub, f.norme, r.spot).first();
      if (meme) {
        logEvent({ evt: "retours", status: 422, reason: "conseil_doublon" });
        throw erreur(HttpError, 422, "conseil_refuse", { raison: "doublon" });
      }
    }
    await ecritures(ctx, u.sub);
    await limit(ctx, "retours-publier", u.sub, [[3, MIN], [10, DAY]]);
    const b = await guardCall(ctx.env, `day:retours:${jour(now)}`, "/budget", { limit: cfg.budgetJour });
    if (!b.ok) {
      logEvent({ evt: "retours", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "retours_pleins");
    }
    const conseilEtat = f.texte ? "attente" : "aucun";
    try {
      await db.prepare(
        `INSERT INTO retours (id, user_id, spot_id, date_session, moment, activite, niveau, choix, note, ressenti, points, alertes, signe, conseil, conseil_norme, conseil_etat, etiquettes, cree_le)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)`,
      ).bind(r.id, u.sub, r.spot, r.date, r.moment, r.activite, r.niveau, JSON.stringify(r.choix), r.note, r.ressenti, JSON.stringify(r.points),
        JSON.stringify(r.alertes), r.signe ? 1 : 0, f.texte, f.texte ? f.norme : null, conseilEtat, JSON.stringify(f.etiquettes ?? []), now).run();
    } catch {
      throw new HttpError(409, "deja_publie"); // course entre deux envois : la contrainte UNIQUE a tranché
    }
    await invalider(db, r.spot);
    logEvent({ evt: "retours", status: 201, reason: "publie" });
    return json(201, { id: r.id, etat: "visible", conseil: conseilEtat });
  }

  async function retirer(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await lireCorps(ctx, 512);
    if (typeof body.id !== "string" || !RETOUR_ID_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    await ecritures(ctx, u.sub);
    const db = ctx.env.DB;
    const r = await db.prepare("SELECT spot_id FROM retours WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!r) throw new HttpError(404, "introuvable");
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE retour_id = ?1").bind(body.id, ctx.now()),
      db.prepare("DELETE FROM retour_photos WHERE retour_id = ?1").bind(body.id),
      db.prepare("DELETE FROM retour_mercis WHERE retour_id = ?1").bind(body.id),
      db.prepare("DELETE FROM retour_signalements WHERE retour_id = ?1").bind(body.id),
      db.prepare("DELETE FROM retours WHERE id = ?1").bind(body.id),
      db.prepare("DELETE FROM syntheses_spots WHERE spot_id = ?1").bind(r.spot_id),
    ]);
    await effacerPhotosR2(ctx.env, ctx.now, logEvent);
    return json(200, { ok: true });
  }

  async function miens(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    await limit(ctx, "retours-miens", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB;
    const { results } = await db.prepare(
      `SELECT r.*, (SELECT COUNT(*) FROM retour_mercis m WHERE m.retour_id = r.id) AS mercis FROM retours r WHERE r.user_id = ?1 ORDER BY r.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    const { results: photos } = await db.prepare("SELECT id, retour_id, rang, etat, motif FROM retour_photos WHERE user_id = ?1 AND etat <> 'envoi' ORDER BY retour_id, rang").bind(u.sub).all();
    return json(200, {
      ouvert: configRetours(ctx.env).ouverts,
      retours: results.map((r) => ({
        id: r.id, spot: r.spot_id, date: r.date_session, moment: r.moment, activite: r.activite, niveau: r.niveau,
        choix: lireJson(r.choix, {}), note: r.note, ressenti: r.ressenti, points: lireJson(r.points, []), alertes: lireJson(r.alertes, []),
        signe: r.signe === 1, conseil: r.conseil, conseilEtat: r.conseil_etat, etat: r.etat, motif: r.motif, mercis: r.mercis,
        photos: photos.filter((p) => p.retour_id === r.id).map((p) => ({ id: p.id, rang: p.rang, etat: p.etat, motif: p.motif })),
        creeLe: r.cree_le,
      })),
    });
  }

  // ---------- merci, signaler, masquer un auteur ----------
  async function merci(ctx) {
    await ouvertOuErreur(ctx);
    const u = await requireUser(ctx);
    const body = await lireCorps(ctx, 512);
    if (typeof body.retour !== "string" || !RETOUR_ID_RE.test(body.retour)) throw new HttpError(400, "champ_invalide");
    if (!absent(body.merci) && typeof body.merci !== "boolean") throw new HttpError(400, "champ_invalide");
    const oui = body.merci !== false;
    const db = ctx.env.DB;
    const r = await db.prepare("SELECT user_id, spot_id FROM retours WHERE id = ?1 AND etat = 'visible'").bind(body.retour).first();
    if (!r) throw new HttpError(404, "introuvable");
    if (r.user_id === u.sub) throw new HttpError(403, "propre_retour");
    await ecritures(ctx, u.sub);
    await limit(ctx, "retours-merci", u.sub, [[100, DAY]]);
    await ensureAccount(ctx, u.sub);
    if (oui) await db.prepare("INSERT INTO retour_mercis (retour_id, user_id, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(body.retour, u.sub, ctx.now()).run();
    else await db.prepare("DELETE FROM retour_mercis WHERE retour_id = ?1 AND user_id = ?2").bind(body.retour, u.sub).run();
    await surCommunaute((c) => c.recalculerGardien(db, r.spot_id, ctx.now()));
    // Jamais le nombre de « Merci » (GENS-CONTRAT.md § 2.5) : seulement l'état du bouton.
    return json(200, { ok: true, merci: oui });
  }

  async function signaler(ctx) {
    await ouvertOuErreur(ctx);
    const u = await optionalUser(ctx);
    const body = await lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    if (typeof body.retour !== "string" || !RETOUR_ID_RE.test(body.retour)) throw new HttpError(400, "champ_invalide");
    if (!MOTIFS_SIGNALEMENT.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    let precision = null;
    if (!absent(body.precision)) {
      if (typeof body.precision !== "string" || body.precision.length > 1200) throw new HttpError(400, "champ_invalide");
      precision = nettoyerTexte(body.precision).replace(/\s+/g, " ") || null;
      if (precision && longueur(precision) > 300) throw new HttpError(400, "champ_invalide");
    }
    const db = ctx.env.DB, now = ctx.now();
    const motifs = await tablesMotifs(db);
    const illegal = body.motif === "illegal" ? lireIllegal(body, u, { nettoyerTexte, HttpError, disponible: motifs }) : null;
    const r = await db.prepare("SELECT id, user_id, spot_id, etat, conseil_etat, cree_le FROM retours WHERE id = ?1").bind(body.retour).first();
    if (!r) throw new HttpError(404, "introuvable");
    if (u && r.user_id === u.sub) throw new HttpError(403, "propre_retour");
    let auteur;
    if (u) {
      // Un signalement connecté est une écriture : 403 compte_banni pour un e-mail banni (GENS-CONTRAT.md § 3.7), avant tout comptage.
      await ensureAccount(ctx, u.sub);
      await limit(ctx, "retours-signaler", u.sub, [[10, HOUR], [30, DAY]]);
      auteur = u.sub;
    } else {
      await limit(ctx, "retours-signaler-ip", ctx.ip, [[5, DAY]]);
      auteur = `ip:${await bucket(ctx.cfg, `signal|${ctx.ip}`)}`;
    }
    const ins = motifs
      ? await db.prepare(
        // Motif « illegal » après un premier signalement de la même personne : la ligne est mise à jour et rouverte (motifs.js).
        `INSERT INTO retour_signalements (retour_id, auteur, avec_compte, motif, precision, explication, bonne_foi_le, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(retour_id, auteur) ${illegal ? SUR_CONFLIT_ILLEGAL : "DO NOTHING"}`,
      ).bind(r.id, auteur, u ? 1 : 0, body.motif, precision, illegal?.explication ?? null, illegal ? now : null, now).run()
      : await db.prepare(
        "INSERT INTO retour_signalements (retour_id, auteur, avec_compte, motif, precision, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT DO NOTHING",
      ).bind(r.id, auteur, u ? 1 : 0, body.motif, precision, now).run();
    // Accusé de réception immédiat (DSA art. 16) : seulement avec un compte (sinon, aucun moyen de répondre).
    const accuse = await accuserReception(db, u, "retour", r.id, body.motif, now);
    if (ins?.meta?.changes && u) {
      // Masquage automatique : seuls les signalements faits avec un compte comptent (anti-abus).
      const { n } = await db.prepare("SELECT COUNT(*) AS n FROM retour_signalements WHERE retour_id = ?1 AND avec_compte = 1 AND ouvert = 1").bind(r.id).first();
      const base = { cibleId: r.id, spot: r.spot_id, automatique: "decision", dateContenu: r.cree_le, now };
      if (n >= 3 && r.etat === "visible") {
        await db.batch([
          db.prepare("UPDATE retours SET etat = 'masque', motif = 'signalements' WHERE id = ?1").bind(r.id),
          db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_masque', 'signalements', ?2)").bind(r.id, now),
          db.prepare("DELETE FROM syntheses_spots WHERE spot_id = ?1").bind(r.spot_id),
          ...(motifs ? [exposePour(db, r.user_id, { ...base, type: "retour", decision: "mise_en_retrait", motif: "signalements", signalements: n })] : []),
        ]);
        logEvent({ evt: "retours", reason: "auto_masque" });
      } else if (body.motif === "danger" && dangerSpot(r.spot_id) >= 3 && ["publie", "attente"].includes(r.conseil_etat)) {
        // Spot à 3 ou 4 sur 4 : un seul signalement « conseil dangereux » masque le conseil, les choix rapides restent.
        await db.batch([
          db.prepare("UPDATE retours SET conseil_etat = 'masque', motif = 'danger' WHERE id = ?1").bind(r.id),
          db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_conseil_masque', 'danger', ?2)").bind(r.id, now),
          ...(motifs ? [exposePour(db, r.user_id, { ...base, type: "conseil", decision: "mise_en_retrait", motif: "danger", regle: "danger_spot" })] : []),
        ]);
        logEvent({ evt: "retours", reason: "auto_conseil_masque" });
      }
    }
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  async function blocagesLire(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const { results } = await ctx.env.DB.prepare("SELECT auteur_masque FROM blocages WHERE user_id = ?1 ORDER BY cree_le LIMIT 500").bind(u.sub).all();
    // Des clés de masque opaques (jamais égales à une empreinte publique) : elles servent seulement à rétablir.
    return json(200, { auteurs: results.map((r) => r.auteur_masque) });
  }
  /**
   * POST /blocages : {retour, masque?} masque l'auteur de ce retour (le serveur le retrouve) ; {auteur:<clé de masque>,
   * masque:false} rétablit un masque ; {tous:true, masque:false} les rétablit tous.
   */
  async function blocagesEcrire(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await lireCorps(ctx, 512);
    if (!absent(body.masque) && typeof body.masque !== "boolean") throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    if (body.masque === false) {
      if (body.tous === true) {
        await limit(ctx, "retours-blocage", u.sub, [[30, DAY]]);
        await db.prepare("DELETE FROM blocages WHERE user_id = ?1").bind(u.sub).run();
        return blocagesLire(ctx);
      }
      if (typeof body.auteur !== "string" || !H_RE.test(body.auteur)) throw new HttpError(400, "champ_invalide");
      await limit(ctx, "retours-blocage", u.sub, [[30, DAY]]);
      await db.prepare("DELETE FROM blocages WHERE user_id = ?1 AND auteur_masque = ?2").bind(u.sub, body.auteur).run();
      return blocagesLire(ctx);
    }
    let r;
    if (typeof body.retour === "string" && RETOUR_ID_RE.test(body.retour)) {
      // Seulement un retour que la personne voit (visible) : sinon 404, comme s'il n'existait pas.
      r = await db.prepare(`SELECT r.id, r.user_id, r.signe, p.pseudo, ${sqlMajeur(await tablesGens(db))} AS majeur FROM retours r LEFT JOIN profils_publics p ON p.user_id = r.user_id WHERE r.id = ?1 AND r.etat = 'visible'`).bind(body.retour).first();
    } else if (typeof body.pseudo === "string") {
      // Bloquer une personne par le pseudo d'un profil qu'elle voit (GENS-CONTRAT.md § 3.2) : clé « bloc|<sub> », réciproque.
      if (!PSEUDO_RE.test(body.pseudo)) throw new HttpError(400, "champ_invalide");
      const gens = await tablesGens(db);
      const v = await db.prepare(`SELECT p.user_id, p.pseudo, ${sqlMajeur(gens)} AS majeur FROM profils_publics p WHERE p.pseudo_cle = ?1 AND p.restreint_le IS NULL`)
        .bind(body.pseudo.toLowerCase()).first();
      r = v && v.majeur === 1 ? { id: null, user_id: v.user_id, signe: 1, pseudo: v.pseudo, majeur: 1 } : null;
    } else if (co?.quiYVa && (typeof body.carte === "string" || typeof body.demande === "string")) {
      // Bloquer depuis une carte de « Qui y va ? » ou une demande reçue ou envoyée (lot c) : la personne n'est jamais nommée.
      // Même clé « bloc|<sub> » qu'un pseudo : blocage réciproque, demandes fermées et scellées (§ 3.2, § 3.6).
      const c = typeof body.carte === "string"
        ? await co.quiYVa.personneDeCarte(ctx, { hmac }, body.carte, u.sub)
        : await co.quiYVa.personneDeDemande(db, body.demande, u.sub);
      r = c ? { id: null, user_id: c.user_id, signe: 1, pseudo: "-", majeur: 1 } : null;
    } else if (co && ["question", "reponse", "pepite", "apport"].some((k) => typeof body[k] === "string")) {
      // Masquer l'auteur d'une question, d'une réponse ou d'une pépite : mêmes clés de masque que les retours, et seulement
      // un contenu que cette personne voit.
      r = await surCommunaute((c) => c.auteurContenu(db, body, u.sub), null);
      if (r === undefined) throw new HttpError(400, "champ_invalide");
    } else throw new HttpError(400, "champ_invalide");
    if (!r) throw new HttpError(404, "introuvable");
    if (r.user_id === u.sub) throw new HttpError(400, "champ_invalide");
    await limit(ctx, "retours-blocage", u.sub, [[30, DAY]]);
    await ensureAccount(ctx, u.sub);
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM blocages WHERE user_id = ?1").bind(u.sub).first();
    if (n >= 500) throw new HttpError(413, "trop_de_blocages");
    const cle = await cleMasque(ctx, r.user_id, cleSigne(r), r.id);
    // Bloquer une personne (clé « bloc|<sub> ») : ce qui la relie à « Qui y va ? » est fermé, retiré des vues et mis sous scellé.
    const relations = cle === (await hmac(ctx, `bloc|${r.user_id}`)) && co?.quiYVa ? await co.quiYVa.instructionsBlocage(db, u.sub, r.user_id, ctx.now()) : [];
    await db.batch([
      db.prepare("INSERT INTO blocages (user_id, auteur_masque, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(u.sub, cle, ctx.now()),
      ...relations,
    ]);
    return blocagesLire(ctx);
  }

  // ---------- photos ----------
  async function photoDemande(ctx) {
    const cfg = await ouvertOuErreur(ctx);
    if (!cfg.photos) throw new HttpError(503, "photos_fermees");
    const u = await requireUser(ctx);
    const body = await lireCorps(ctx, 512);
    if (typeof body.retour !== "string" || !RETOUR_ID_RE.test(body.retour)) throw new HttpError(400, "champ_invalide");
    if (!TYPES_PHOTO.includes(body.type)) throw new HttpError(415, "photo_type");
    if (!Number.isInteger(body.octets) || body.octets < 1) throw new HttpError(400, "champ_invalide");
    if (body.octets > PHOTO_MAX_OCTETS) throw new HttpError(413, "photo_trop_lourde");
    const db = ctx.env.DB, now = ctx.now();
    const r = await db.prepare("SELECT cree_le, etat FROM retours WHERE id = ?1 AND user_id = ?2").bind(body.retour, u.sub).first();
    if (!r) throw new HttpError(404, "introuvable");
    if (r.etat !== "visible" || r.cree_le < now - FENETRE_PHOTOS_MS) throw new HttpError(403, "photos_closes");
    const p = await profil(ctx, u.sub);
    if (!p || p.restreint_le) throw new HttpError(403, p ? "compte_restreint" : "profil_requis");
    const { results } = await db.prepare("SELECT id, rang, etat FROM retour_photos WHERE retour_id = ?1").bind(body.retour).all();
    const prises = new Set(results.filter((x) => x.etat !== "refusee").map((x) => x.rang));
    const rang = [1, 2, 3].find((k) => !prises.has(k));
    if (!rang) throw new HttpError(409, "photos_completes");
    await ecritures(ctx, u.sub);
    await limit(ctx, "retours-photo", u.sub, [[10, HOUR], [30, DAY]]);
    const b = await guardCall(ctx.env, `day:retours-photos:${jour(now)}`, "/budget", { limit: Math.max(1, cfg.photosBudgetJour) });
    if (!b.ok || cfg.photosBudgetJour === 0) throw new HttpError(503, "photos_pleines");
    const id = idAleatoire("p_");
    const stmts = [];
    const ancienne = results.find((x) => x.rang === rang);
    if (ancienne) {
      stmts.push(db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE id = ?1").bind(ancienne.id, now));
      stmts.push(db.prepare("DELETE FROM retour_photos WHERE id = ?1").bind(ancienne.id));
    }
    stmts.push(db.prepare("INSERT INTO retour_photos (id, retour_id, user_id, rang, type, cle_r2, etat, cree_le, maj_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'envoi', ?7, ?7)")
      .bind(id, body.retour, u.sub, rang, body.type, `retours/${body.retour}/${id}`, now));
    await db.batch(stmts);
    return json(201, { photo: id, rang, envoi: `/api/v1/retours/photos?id=${id}`, type: body.type, maxOctets: PHOTO_MAX_OCTETS, expireLe: now + DELAI_ENVOI_PHOTO_MS });
  }

  async function photoEnvoi(ctx) {
    const cfg = await ouvertOuErreur(ctx);
    if (!cfg.photos) throw new HttpError(503, "photos_fermees");
    const u = await requireUser(ctx);
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!PHOTO_ID_RE.test(id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const p = await db.prepare("SELECT * FROM retour_photos WHERE id = ?1 AND user_id = ?2").bind(id, u.sub).first();
    if (!p) throw new HttpError(404, "introuvable");
    if (p.etat !== "envoi" || p.cree_le < now - DELAI_ENVOI_PHOTO_MS) throw new HttpError(409, "envoi_expire");
    const type = (ctx.request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== p.type) throw new HttpError(415, "photo_type");
    const declared = Number(ctx.request.headers.get("content-length") ?? 0);
    if (declared > PHOTO_MAX_OCTETS) throw new HttpError(413, "photo_trop_lourde");
    await limit(ctx, "retours-photo-envoi", u.sub, [[20, HOUR]]);
    const octets = await lireOctetsBornes(ctx.request, PHOTO_MAX_OCTETS);
    if (!octets) throw new HttpError(413, "photo_trop_lourde");
    if (!octets.length) throw new HttpError(400, "champ_invalide");
    const propre = nettoyerImage(octets, p.type);
    if (!propre.ok) {
      logEvent({ evt: "retours", status: 415, reason: `photo_${propre.raison}` });
      throw new HttpError(415, "photo_type");
    }
    try {
      await ctx.env.RETOURS_PHOTOS.put(p.cle_r2, propre.octets, { httpMetadata: { contentType: p.type } });
    } catch {
      throw new HttpError(503, "unavailable");
    }
    await db.prepare("UPDATE retour_photos SET etat = 'attente', octets = ?2, maj_le = ?3 WHERE id = ?1").bind(id, propre.octets.length, now).run();
    logEvent({ evt: "retours", status: 200, reason: "photo_attente" });
    return json(200, { photo: id, etat: "attente" });
  }

  async function servirPhoto(ctx, p, prive) {
    const obj = ctx.env.RETOURS_PHOTOS ? await ctx.env.RETOURS_PHOTOS.get(p.cle_r2) : null;
    if (!obj) throw new HttpError(404, "introuvable");
    return new Response(obj.body, {
      status: 200,
      headers: {
        "content-type": p.type,
        // 5 minutes : une photo retirée, refusée ou effacée avec le compte ne traîne pas une journée dans un cache.
        "cache-control": prive ? "no-store" : "public, max-age=300",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
        "content-disposition": "inline",
        // Photo publique validée : lisible depuis l'app iPhone (capacitor://localhost, autre site). Modération : même site.
        "cross-origin-resource-policy": prive ? "same-site" : "cross-origin",
      },
    });
  }
  async function photoPublique(ctx) {
    const cfg = configRetours(ctx.env);
    if (!cfg.ouverts || !(await tablesPresentes(ctx.env.DB))) throw new HttpError(404, "introuvable");
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!PHOTO_ID_RE.test(id)) throw new HttpError(400, "champ_invalide");
    await limit(ctx, "retours-photo-lire", ctx.ip, [[300, MIN]]);
    const p = await ctx.env.DB.prepare(
      "SELECT p.cle_r2, p.type FROM retour_photos p JOIN retours r ON r.id = p.retour_id WHERE p.id = ?1 AND p.etat = 'validee' AND r.etat = 'visible'",
    ).bind(id).first();
    if (!p) throw new HttpError(404, "introuvable");
    return servirPhoto(ctx, p, false);
  }

  // ---------- profil public (passeport) et profil enrichi (GENS-CONTRAT.md § 4, src/profil-enrichi.js) ----------
  /** Migration 0010 présente ? Profil enrichi ouvert (interrupteur, retours, migrations 0009 et 0010) ? */
  async function enrichiDe(ctx) {
    const db = ctx.env.DB;
    const tables = await tablesProfil(db);
    return { tables, ouvert: tables && profilEnrichiOuvert(ctx.env) && (await tablesGens(db)) };
  }
  /** Profil vu par la personne elle-même : ses champs nouveaux (service ouvert) et le niveau choisi pour chaque champ. */
  function profilPrive(p, enr) {
    if (!p) return null;
    const out = {
      pseudo: p.pseudo, activites: lireJson(p.activites, []), niveau: p.niveau, fondateur: p.fondateur === 1,
      regles: p.regles_version, restreint: !!p.restreint_le, creeLe: p.cree_le,
    };
    if (enr?.tables) {
      if (enr.ouvert) Object.assign(out, champsNouveaux(p));
      out.visibilite = carteVisibilite(lireVisibilite(p.visibilite), enr.ouvert);
    }
    return out;
  }
  async function profilMoi(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const cfg = configRetours(ctx.env);
    const p = await profil(ctx, u.sub);
    const out = { ouvert: cfg.ouverts, profil: profilPrive(p, await enrichiDe(ctx)), regles: cfg.regles, aJour: !!p && p.regles_version === cfg.regles, ...(await ageDe(ctx, p)) };
    // Ses spots (retirés du profil public, GENS-CONTRAT.md § 4.2) : seulement pour la personne elle-même, `dernier` au mois.
    if (p && out.profil) {
      const { results } = await ctx.env.DB.prepare(
        "SELECT spot_id, COUNT(*) AS n, MAX(date_session) AS dernier FROM retours WHERE user_id = ?1 AND etat = 'visible' GROUP BY spot_id ORDER BY dernier DESC LIMIT 100",
      ).bind(u.sub).all();
      out.profil.spots = results.map((x) => ({ id: x.spot_id, n: x.n, dernier: x.dernier.slice(0, 7) }));
    }
    // « Merci » reçus (retours et pépites, signés ou non : c'est le membre qui lit) et spots dont il est Gardien. Fermé : absents.
    if (cfg.ouverts && p) {
      const db = ctx.env.DB;
      const r = await db.prepare("SELECT COUNT(*) AS n FROM retour_mercis m JOIN retours r ON r.id = m.retour_id WHERE r.user_id = ?1").bind(u.sub).first();
      out.mercisRecus = (r?.n ?? 0) + (await surCommunaute((c) => (c.mercisPepitesRecus ? c.mercisPepitesRecus(db, ctx.env, u.sub) : 0), 0));
      if (co) out.gardien = await surCommunaute((c) => c.gardienSpots(db, u.sub), []);
    }
    if (cfg.owner && u.sub === cfg.owner) out.moderation = { aModerer: (await aModerer(ctx.env.DB)) + (await surCommunaute((c) => c.aModerer(ctx.env.DB), 0)) };
    return json(200, out);
  }
  /** Seuils et réponse d'âge, pour GET et PUT /profil/moi (§ 3.1). Jamais l'âge. */
  async function ageDe(ctx, p) {
    const gens = await tablesGens(ctx.env.DB);
    return {
      ageMin: AGE_MIN, ageRelation: AGE_RELATION,
      majeur: gens && !!p?.majeur_confirme_le && !p.relation_suspendue_le && !p.banni_le,
      age18: gens && p ? (p.majeur_confirme_le ? true : p.mineur_declare_le ? false : null) : null,
      relationSuspendue: gens && !!p?.relation_suspendue_le,
    };
  }
  async function profilEcrire(ctx) {
    // Le profil (règles + 15 ans et plus) sert aussi aux tribus de voyage, qui peuvent s'ouvrir sans les retours.
    const cfg = configRetours(ctx.env);
    if (!cfg.ouverts && !(co && co.tribusOuvertes(ctx.env))) throw fermes();
    if (!(await tablesPresentes(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    // 2 Ko : de la marge pour les champs nouveaux (60 pays font environ 300 octets) et leurs niveaux de visibilité (§ 4.3).
    const body = await lireCorps(ctx, 2048);
    const db = ctx.env.DB, now = ctx.now();
    await ensureAccount(ctx, u.sub);
    const p = await profil(ctx, u.sub);
    // Création d'un profil par un e-mail banni (§ 3.7) : refusée, même si la ligne du compte existait déjà.
    if (!p && t.emailBanni && (await t.emailBanni(ctx, u.claims?.email))) throw new HttpError(403, "compte_banni");
    // Profil banni (§ 3.7) : PUT /profil/moi est aussi une écriture, l'empreinte de son e-mail y est écrite.
    if (p?.banni_le && t.marquerBanni) await t.marquerBanni(ctx, u.sub);
    // Règles et âge : obligatoires à la création, et à chaque nouvelle version des règles.
    if (!absent(body.regles) && body.regles !== cfg.regles) throw new HttpError(400, "regles_perimees");
    if (!absent(body.age15) && body.age15 !== true) throw new HttpError(403, "age_requis");
    if (!p && (body.regles !== cfg.regles)) throw new HttpError(403, "regles_requises");
    if (!p && body.age15 !== true) throw new HttpError(403, "age_requis");
    // « As-tu 18 ans ou plus ? » (§ 3.1) : fait partie de l'acceptation des règles à partir de la version 2027-01 ; un « non »
    // est verrouillé 12 mois (409 age_verrouille). Sans la migration 0009 : champ ignoré.
    const gens = await tablesGens(db);
    const age = gens ? reponseAge(p, body.age18, now, HttpError) : null;
    const accepte = body.regles === cfg.regles && (!p || p.regles_version !== cfg.regles);
    if (gens && accepte && cfg.regles >= REGLES_AGE && !age && !p?.majeur_confirme_le && !p?.mineur_declare_le) throw new HttpError(403, "age_requis");
    let pseudo = p?.pseudo ?? null, cle = p?.pseudo_cle ?? null;
    if (Object.hasOwn(body, "pseudo")) {
      if (body.pseudo === null || body.pseudo === "") {
        pseudo = null; cle = null;
      } else {
        const v = verifierPseudo(body.pseudo);
        if (!v.ok) throw erreur(HttpError, 400, "pseudo_refuse", { raison: v.raison });
        pseudo = v.pseudo; cle = v.cle;
      }
    }
    let activites = p ? lireJson(p.activites, []) : [];
    if (!absent(body.activites)) {
      if (!Array.isArray(body.activites) || body.activites.length > ACTIVITES.length || new Set(body.activites).size !== body.activites.length || !body.activites.every((a) => ACTIVITES.includes(a)))
        throw new HttpError(400, "champ_invalide");
      activites = body.activites;
    }
    let niveau = p?.niveau ?? null;
    if (Object.hasOwn(body, "niveau")) {
      if (body.niveau !== null && !NIVEAUX.includes(body.niveau)) throw new HttpError(400, "champ_invalide");
      niveau = body.niveau;
    }
    // Profil enrichi (§ 4, lot b) : pays faits, intérêts, langues, niveau de visibilité nommé champ par champ. Fermé (ou sans
    // la migration 0010) : les champs nouveaux et les niveaux « membres »/« contacts » répondent 503 profil_enrichi_ferme.
    // Un champ nouveau non vide, ou un niveau autre que « personne », demande 18 ans et plus confirmés (la réponse d'âge de
    // ce même corps comptée), sans mise en relation suspendue ni bannissement : 403 age_18_requis.
    const enrichi = lireEnrichi(body, p, now);
    if (enrichi?.champ) throw new HttpError(400, "champ_invalide");
    if (enrichi) {
      const enr = await enrichiDe(ctx);
      if (!enr.tables || (enrichi.nouveaux && !enr.ouvert)) throw new HttpError(503, "profil_enrichi_ferme");
      const apresAge = { ...(p ?? {}), ...(age ? { majeur_confirme_le: age.majeur, mineur_declare_le: age.mineur } : {}) };
      if (enrichi.majeurRequis && !estMajeur(apresAge)) throw new HttpError(403, "age_18_requis");
    }
    await ecritures(ctx, u.sub);
    await limit(ctx, "retours-profil", u.sub, [[30, DAY]]);
    if (cle !== (p?.pseudo_cle ?? null)) {
      await limit(ctx, "retours-pseudo", u.sub, [[5, DAY]]);
      const pris = cle && (await db.prepare("SELECT 1 AS x FROM profils_publics WHERE pseudo_cle = ?1 AND user_id <> ?2").bind(cle, u.sub).first());
      if (pris) throw new HttpError(409, "pseudo_pris");
    }
    // Pas de pseudo : plus aucun retour signé (le pseudo ne réapparaît pas tout seul plus tard).
    const stmts = [];
    if (!pseudo) stmts.push(db.prepare("UPDATE retours SET signe = 0 WHERE user_id = ?1").bind(u.sub));
    if (p) {
      stmts.push(db.prepare(
        "UPDATE profils_publics SET pseudo = ?2, pseudo_cle = ?3, activites = ?4, niveau = ?5, regles_version = ?6, age_confirme_le = ?7, maj_le = ?8 WHERE user_id = ?1",
      ).bind(u.sub, pseudo, cle, JSON.stringify(activites), niveau, body.regles === cfg.regles ? cfg.regles : p.regles_version, body.age15 === true ? now : p.age_confirme_le, now));
    } else {
      const a = await db.prepare("SELECT created_at FROM accounts WHERE user_id = ?1").bind(u.sub).first();
      // Membre fondateur : compte créé avant l'ouverture publique (OUVERTURE_PUBLIQUE vide = pas encore ouverte). Badge à vie.
      const fondateur = cfg.ouverture === null || (a && a.created_at < cfg.ouverture) ? 1 : 0;
      stmts.push(db.prepare(
        "INSERT INTO profils_publics (user_id, pseudo, pseudo_cle, activites, niveau, regles_version, age_confirme_le, fondateur, cree_le, maj_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?7)",
      ).bind(u.sub, pseudo, cle, JSON.stringify(activites), niveau, cfg.regles, now, fondateur));
    }
    if (age) stmts.push(db.prepare("UPDATE profils_publics SET majeur_confirme_le = ?2, mineur_declare_le = ?3 WHERE user_id = ?1").bind(u.sub, age.majeur, age.mineur));
    // Réponse « non » (§ 3.1, point 1) : départs effacés, demandes et contacts fermés, retirés des vues et scellés (lot c).
    if (age && !age.majeur && co?.quiYVa) stmts.push(...(await co.quiYVa.instructionsFermerRelations(db, u.sub, now)));
    // Noms de colonnes fixes (src/profil-enrichi.js, lireEnrichi), jamais tirés du corps.
    const cols = Object.entries(enrichi?.colonnes ?? {});
    if (cols.length) stmts.push(db.prepare(`UPDATE profils_publics SET ${cols.map(([c], i) => `${c} = ?${i + 2}`).join(", ")} WHERE user_id = ?1`).bind(u.sub, ...cols.map(([, v]) => v)));
    try {
      await db.batch(stmts);
    } catch {
      throw new HttpError(409, "pseudo_pris");
    }
    const apres = await profil(ctx, u.sub);
    return json(200, { ouvert: true, profil: profilPrive(apres, await enrichiDe(ctx)), regles: cfg.regles, aJour: apres.regles_version === cfg.regles, ...(await ageDe(ctx, apres)) });
  }
  /**
   * Profil vu par les autres (§ 4.2, § 4.3). Passeport : seulement ce qui vient des contenus SIGNÉS et visibles (un retour
   * non signé ne rejoint jamais le pseudo), et « A aidé des voyageurs » (aide) sans jamais le nombre de « Merci ». Chaque champ
   * suit le niveau choisi par la personne ; un champ caché est absent. `vu` dit le niveau servi : « membres » pour un membre
   * connecté de 18 ans et plus, non suspendu, non restreint (profil enrichi ouvert), sinon « tous ». Cache public seulement
   * sans compte, donc au niveau « tous ».
   */
  async function profilPublic(ctx) {
    const cfg = configRetours(ctx.env);
    if (!cfg.ouverts || !(await tablesPresentes(ctx.env.DB))) throw fermes();
    const brut = ctx.url.searchParams.get("pseudo") ?? "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/.test(brut)) throw new HttpError(400, "champ_invalide");
    await limit(ctx, "retours-profil-lire", ctx.ip, [[60, MIN]]);
    const db = ctx.env.DB, now = ctx.now();
    const gens = await tablesGens(db);
    const p = await db.prepare(`SELECT p.*, ${sqlMajeur(gens)} AS majeur FROM profils_publics p WHERE p.pseudo_cle = ?1 AND p.restreint_le IS NULL`).bind(brut.toLowerCase()).first();
    // Visible seulement à 18 ans et plus, mise en relation non suspendue (§ 4.2) ; 404 entre deux personnes qui se bloquent,
    // dans les deux sens (§ 3.2). Sans la migration 0009 : règle d'avant.
    if (!p || (gens && p.majeur !== 1)) throw new HttpError(404, "profil_introuvable");
    const lecteur = await lecteurDe(ctx);
    if (lecteur && lecteur.sub !== p.user_id && (await entreBloques(ctx, lecteur.sub, p.user_id))) throw new HttpError(404, "profil_introuvable");
    const enr = await enrichiDe(ctx);
    let vu = "tous";
    if (lecteur && enr.ouvert) {
      const moi = lecteur.sub === p.user_id ? p : await profil(ctx, lecteur.sub);
      if (moi && !moi.restreint_le && estMajeur(moi)) vu = "membres";
    }
    if (vu === "membres") await limit(ctx, "profil-membres", lecteur.sub, [[LECTURES_MEMBRES_JOUR, DAY]]);
    // Niveau « contacts » (§ 4.2, lot c) : un contact est ouvert entre eux (et les demandes de contact sont ouvertes).
    if (vu === "membres" && lecteur.sub !== p.user_id && co?.quiYVa && (await surCommunaute((c) => c.quiYVa.contactOuvert(ctx.env, db, lecteur.sub, p.user_id), false))) vu = "contacts";
    const voit = visiblePour(enr.tables ? lireVisibilite(p.visibilite) : null, vu, enr.ouvert);
    const out = { pseudo: p.pseudo, fondateur: p.fondateur === 1, ...(p.verifie === undefined ? {} : { verifie: p.verifie === 1 }) };
    // Gardien : vrai ou faux, jamais la liste de ses spots (G4, § 4.2 : elle révélerait le spot habituel d'un local). La
    // liste reste dans GET /profil/moi, lue par la personne seule.
    if (voit("passeport") && co) out.gardien = (await surCommunaute((c) => c.gardienSpots(db, p.user_id), [])).length > 0;
    out.membreDepuis = jour(p.cree_le).slice(0, 7);
    if (voit("activites")) out.activites = lireJson(p.activites, []);
    if (voit("niveau")) out.niveau = p.niveau;
    const nouveaux = enr.ouvert ? champsNouveaux(p) : {};
    for (const k of ["paysFaits", "interets", "langues"]) if (voit(k)) out[k] = nouveaux[k];
    // Départs (§ 4.1) : à ses contacts seulement, lieu large, mois et quinzaine ; jamais un jour.
    if (vu === "contacts" && voit("departs")) out.departs = await surCommunaute((c) => c.quiYVa.departsPourContact(db, p.user_id, now), []);
    if (voit("passeport")) {
      // Plus aucune liste de spots chez les autres (§ 4.2, G4) : elle révélait le spot habituel d'un local.
      const tot = await db.prepare(
        `SELECT COUNT(*) AS n, EXISTS (SELECT 1 FROM retour_mercis m JOIN retours r2 ON r2.id = m.retour_id
           WHERE r2.user_id = ?1 AND r2.signe = 1 AND r2.etat = 'visible') AS aide
         FROM retours WHERE user_id = ?1 AND signe = 1 AND etat = 'visible' AND date_session >= ?2`,
      ).bind(p.user_id, jour(now - DUREE_PUBLIQUE_MS)).first();
      out.retours = tot.n;
      // « A aidé des voyageurs » : au moins un « Merci » sur un retour ou un contenu SIGNÉ et visible ; jamais le nombre (§ 2.5).
      out.aide = tot.aide === 1 || (await aideApports(db, p.user_id));
    }
    out.vu = vu;
    return json(200, out, { "cache-control": lecteur ? "private, no-store" : "public, max-age=60" });
  }
  /** Un « Merci » sur un contenu des gens signé et visible (migrations 0007 et 0009) ; false sans ces tables. */
  async function aideApports(db, sub) {
    try {
      const r = await db.prepare("SELECT EXISTS (SELECT 1 FROM apport_mercis m JOIN apports_spots c ON c.id = m.apport_id WHERE c.user_id = ?1 AND c.signe = 1 AND c.etat = 'visible') AS x")
        .bind(sub).first();
      return r?.x === 1;
    } catch {
      return false;
    }
  }

  // ---------- modération (le fondateur seul : OWNER_SUB) ----------
  async function fondateur(ctx) {
    if (!(await tablesPresentes(ctx.env.DB))) throw new HttpError(404, "not_found");
    const u = await requireUser(ctx);
    const cfg = configRetours(ctx.env);
    if (!cfg.owner || u.sub !== cfg.owner) throw new HttpError(404, "not_found");
    return { u, cfg };
  }
  async function file(ctx) {
    await fondateur(ctx);
    const db = ctx.env.DB;
    const { results: conseils } = await db.prepare(
      "SELECT id, spot_id, niveau, activite, conseil, conseil_etat, etiquettes, cree_le FROM retours WHERE conseil_etat IN ('attente','masque') AND etat = 'visible' ORDER BY cree_le LIMIT 50",
    ).all();
    const { results: masques } = await db.prepare("SELECT id, spot_id, niveau, activite, conseil, motif, cree_le FROM retours r WHERE etat = 'masque' AND EXISTS (SELECT 1 FROM retour_signalements s WHERE s.retour_id = r.id AND s.ouvert = 1) ORDER BY cree_le LIMIT 50").all();
    const { results: photos } = await db.prepare(
      "SELECT p.id, p.retour_id, p.rang, r.spot_id, p.cree_le FROM retour_photos p JOIN retours r ON r.id = p.retour_id WHERE p.etat = 'attente' ORDER BY p.maj_le LIMIT 50",
    ).all();
    const motifs = await tablesMotifs(db);
    const illegal = motifs ? "s.explication, s.bonne_foi_le" : "NULL AS explication, NULL AS bonne_foi_le";
    // Identités à supprimer à la main chez Supabase (page du fondateur seulement ; jamais dans un e-mail ni une autre réponse).
    const { results: identites } = await db.prepare(
      `SELECT user_id, created_at, attempts, ${motifs ? "alerte_le" : "NULL AS alerte_le"} FROM identity_deletions ORDER BY created_at LIMIT 200`,
    ).all();
    const { results: sig } = await db.prepare(
      `SELECT s.retour_id, s.motif, s.precision, ${illegal}, s.avec_compte, s.cree_le, r.spot_id, r.etat, r.conseil FROM retour_signalements s JOIN retours r ON r.id = s.retour_id
       WHERE s.ouvert = 1 AND r.etat = 'visible' ORDER BY CASE s.motif WHEN 'illegal' THEN 0 ELSE 1 END, s.cree_le LIMIT 100`,
    ).all();
    return json(200, {
      ...(await surCommunaute((c) => c.file(db, ctx), {})),
      aModerer: (await aModerer(db)) + (await surCommunaute((c) => c.aModerer(db), 0)),
      conseils: conseils.map((r) => ({ retour: r.id, spot: r.spot_id, danger: dangerSpot(r.spot_id), niveau: r.niveau, activite: r.activite, texte: r.conseil, etat: r.conseil_etat, etiquettes: lireJson(r.etiquettes, []), creeLe: r.cree_le })),
      masques: masques.map((r) => ({ retour: r.id, spot: r.spot_id, niveau: r.niveau, activite: r.activite, conseil: r.conseil, motif: r.motif, creeLe: r.cree_le })),
      photos: photos.map((p) => ({ photo: p.id, retour: p.retour_id, rang: p.rang, spot: p.spot_id, url: `/api/v1/moderation/photo?id=${p.id}`, creeLe: p.cree_le })),
      signalements: sig.map((s) => ({ retour: s.retour_id, spot: s.spot_id, motif: s.motif, precision: s.precision, avecCompte: s.avec_compte === 1, etatRetour: s.etat, conseil: s.conseil, creeLe: s.cree_le,
        ...(s.motif === "illegal" ? { explication: s.explication, bonneFoi: !!s.bonne_foi_le } : {}) })),
      identites: identites.map((x) => ({ id: x.user_id, demandeLe: x.created_at, essais: x.attempts, abandonnee: x.attempts >= 20, alerteLe: x.alerte_le })),
    });
  }
  async function decider(ctx) {
    await fondateur(ctx);
    const body = await lireCorps(ctx, 4096); // « faits » écrits par Thomas : 500 caractères au plus (exposé des motifs)
    const ext = await surCommunaute((c) => c.decider(ctx, body), null);
    if (ext) return ext;
    const { action, cible } = body;
    const motif = absent(body.motif) ? null : body.motif;
    if (!ACTIONS.includes(action) || typeof cible !== "string") throw new HttpError(400, "champ_invalide");
    if (motif !== null && !MOTIFS_MODERATION.includes(motif)) throw new HttpError(400, "champ_invalide");
    const faits = lireFaits(body, nettoyerTexte, HttpError);
    const db = ctx.env.DB, now = ctx.now();
    const motifs = await tablesMotifs(db);
    const journal = (c) => db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(c, action, motif, now);
    if (action === "fermer_spot" || action === "ouvrir_spot") {
      if (!spotConnu(cible)) throw new HttpError(400, "spot_inconnu");
      await db.batch([
        action === "fermer_spot"
          ? db.prepare("INSERT INTO spots_sans_retours (spot_id, raison, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT(spot_id) DO NOTHING").bind(cible, motif, now)
          : db.prepare("DELETE FROM spots_sans_retours WHERE spot_id = ?1").bind(cible),
        db.prepare("DELETE FROM syntheses_spots WHERE spot_id = ?1").bind(cible),
        journal(cible),
      ]);
      return json(200, { ok: true });
    }
    if (action === "identite_supprimee") {
      // Thomas a supprimé CETTE identité à la main chez Supabase : la demande quitte la file (privacy.html, suppression du compte).
      if (cible.length < 1 || cible.length > 80) throw new HttpError(400, "champ_invalide");
      const d = await db.prepare("DELETE FROM identity_deletions WHERE user_id = ?1").bind(cible).run();
      if (!d?.meta?.changes) throw new HttpError(404, "introuvable");
      logEvent({ evt: "identity_delete_manual", reason: "ok" });
      return json(200, { ok: true });
    }
    if (action === "valider_photo" || action === "refuser_photo") {
      if (!PHOTO_ID_RE.test(cible)) throw new HttpError(400, "champ_invalide");
      const p = await db.prepare("SELECT p.id, p.etat, p.user_id, p.retour_id, p.cree_le, r.spot_id FROM retour_photos p JOIN retours r ON r.id = p.retour_id WHERE p.id = ?1 AND p.etat IN ('attente','validee','refusee')").bind(cible).first();
      if (!p) throw new HttpError(404, "introuvable");
      // Une photo refusée est déjà en file d'effacement dans R2 : la valider laisserait une vignette cassée.
      if (action === "valider_photo" && p.etat === "refusee") throw new HttpError(409, "photo_refusee");
      if (action === "valider_photo") await db.batch([db.prepare("UPDATE retour_photos SET etat = 'validee', motif = NULL, maj_le = ?2 WHERE id = ?1").bind(cible, now), journal(cible)]);
      else {
        if (motifs && p.etat !== "refusee") exigerFaits({ motif, faits }, HttpError);
        await db.batch([
          db.prepare("UPDATE retour_photos SET etat = 'refusee', motif = ?2, maj_le = ?3 WHERE id = ?1").bind(cible, motif ?? "autre", now),
          db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE id = ?1").bind(cible, now),
          journal(cible),
          ...(motifs && p.etat !== "refusee"
            ? [exposePour(db, p.user_id, { type: "photo", cibleId: p.id, spot: p.spot_id, decision: "refus", motif: motif ?? "autre", faits, dateContenu: p.cree_le, now })]
            : []),
        ]);
        await effacerPhotosR2(ctx.env, ctx.now, logEvent);
      }
      return json(200, { ok: true });
    }
    if (!RETOUR_ID_RE.test(cible)) throw new HttpError(400, "champ_invalide");
    const r = await db.prepare(
      "SELECT id, user_id, spot_id, conseil, conseil_etat, etat, motif, etiquettes, cree_le, (SELECT COUNT(*) FROM retour_signalements s WHERE s.retour_id = retours.id AND s.ouvert = 1) AS n_sig FROM retours WHERE id = ?1",
    ).bind(cible).first();
    if (!r) throw new HttpError(404, "introuvable");
    const stmts = [journal(cible), db.prepare("DELETE FROM syntheses_spots WHERE spot_id = ?1").bind(r.spot_id)];
    // Exposé des motifs (DSA art. 17) à l'auteur, et décision à ceux qui ont signalé avec un compte (art. 16).
    const expose = (type, decision, extra = {}) => {
      if (motifs) stmts.push(exposePour(db, r.user_id, { type, cibleId: r.id, spot: r.spot_id, decision, motif: decision === "retablissement" ? null : motif ?? "autre",
        faits, dateContenu: r.cree_le, signalements: r.n_sig || undefined, now, ...extra }));
    };
    const signaleurs = (issue) => { if (motifs) stmts.push(informerSignaleurs(db, "retour", r.id, issue, motif, now)); };
    // Faits obligatoires quand un exposé va être écrit sans motif précis (« autre », « illegal ») : motifs.js, exigerFaits.
    const faitsSi = (oui) => { if (motifs && oui) exigerFaits({ motif, faits }, HttpError); };
    // Masqué automatiquement (3 signalements) : mesure provisoire ; la décision de Thomas, elle, est définitive.
    const masqueAuto = r.etat === "masque" && r.motif === "signalements";
    // Conseil écrit : ceux qui l'ont signalé « danger » sont informés de la décision sur le conseil, et leurs signalements fermés.
    const signaleursDanger = (issue) => {
      stmts.push(db.prepare("UPDATE retour_signalements SET ouvert = 0 WHERE retour_id = ?1 AND motif = 'danger'").bind(cible));
      if (motifs) stmts.push(informerSignaleurs(db, "retour", r.id, issue, "danger", now, { seulMotif: "danger", partie: "conseil" }));
    };
    let restriction = null;
    switch (action) {
      case "publier_conseil":
        if (!r.conseil) throw new HttpError(409, "sans_conseil");
        stmts.push(db.prepare("UPDATE retours SET conseil_etat = 'publie', motif = NULL WHERE id = ?1").bind(cible));
        if (r.conseil_etat === "masque") expose("conseil", "retablissement");
        signaleursDanger("maintenu");
        break;
      case "refuser_conseil":
        if (!r.conseil) throw new HttpError(409, "sans_conseil");
        faitsSi(r.conseil_etat !== "refuse");
        stmts.push(db.prepare("UPDATE retours SET conseil_etat = 'refuse', motif = ?2 WHERE id = ?1").bind(cible, motif ?? "autre"));
        if (r.conseil_etat !== "refuse") expose("conseil", "refus", { automatique: lireEtiquettes(r.etiquettes).length ? "detection" : "aucune", signalements: undefined });
        signaleursDanger("retire");
        break;
      case "masquer":
        // Déjà masqué par Thomas : pas de second exposé. Masqué automatiquement : l'exposé définitif remplace la mesure provisoire.
        faitsSi(r.etat !== "masque" || masqueAuto);
        stmts.push(db.prepare("UPDATE retours SET etat = 'masque', motif = ?2 WHERE id = ?1").bind(cible, motif ?? "autre"));
        stmts.push(db.prepare("UPDATE retour_signalements SET ouvert = 0 WHERE retour_id = ?1").bind(cible));
        if (r.etat !== "masque" || masqueAuto) expose("retour", "masquage");
        signaleurs("retire");
        break;
      case "retablir":
        stmts.push(db.prepare("UPDATE retours SET etat = 'visible', motif = NULL WHERE id = ?1").bind(cible));
        stmts.push(db.prepare("UPDATE retour_signalements SET ouvert = 0 WHERE retour_id = ?1").bind(cible));
        if (r.etat === "masque") expose("retour", "retablissement");
        signaleurs("maintenu");
        break;
      case "classer_signalements":
        stmts.push(db.prepare("UPDATE retour_signalements SET ouvert = 0 WHERE retour_id = ?1").bind(cible));
        if (r.etat === "masque") {
          // « Laisser masqué » : le récit reste caché. Les signaleurs l'apprennent (« retire ») ; s'il l'avait été
          // automatiquement, l'auteur reçoit la décision définitive de Thomas (exposé « masquage », sans automatisation).
          if (masqueAuto) {
            faitsSi(true);
            stmts.push(db.prepare("UPDATE retours SET motif = ?2 WHERE id = ?1").bind(cible, motif ?? "autre"));
            expose("retour", "masquage");
          }
          signaleurs("retire");
        } else signaleurs("maintenu");
        break;
      case "restreindre":
        stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = ?2 WHERE user_id = ?1").bind(r.user_id, now));
        if (motifs) {
          restriction = await exposesRestriction(db, r.user_id, { motif: motif ?? "autre", faits, now }, HttpError);
          stmts.push(...restriction.stmts);
        }
        break;
      case "lever":
        stmts.push(db.prepare("UPDATE profils_publics SET restreint_le = NULL WHERE user_id = ?1").bind(r.user_id));
        if (motifs) stmts.push(...(await exposesLevee(db, r.user_id, { faits, now })));
        break;
    }
    await db.batch(stmts);
    for (const spot of restriction?.spots ?? []) await surCommunaute((c) => c.recalculerGardien(db, spot, now));
    return json(200, { ok: true });
  }
  async function page(ctx) {
    await fondateur(ctx);
    return pageModeration();
  }
  async function photoModeration(ctx) {
    await fondateur(ctx);
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!PHOTO_ID_RE.test(id)) throw new HttpError(400, "champ_invalide");
    const p = await ctx.env.DB.prepare("SELECT cle_r2, type FROM retour_photos WHERE id = ?1 AND etat IN ('attente','validee')").bind(id).first();
    if (!p) throw new HttpError(404, "introuvable");
    return servirPhoto(ctx, p, true);
  }

  return {
    "GET /api/v1/retours/etat": ["retours_etat", etat, { csrf: false }],
    "GET /api/v1/retours": ["retours_lire", lire, { csrf: false }],
    "POST /api/v1/retours": ["retours_publier", publier],
    "POST /api/v1/retours/retirer": ["retours_retirer", retirer],
    "GET /api/v1/retours/miens": ["retours_miens", miens, { csrf: false }],
    "POST /api/v1/retours/merci": ["retours_merci", merci],
    "POST /api/v1/retours/signaler": ["retours_signaler", signaler],
    "POST /api/v1/retours/photos/demande": ["retours_photo_demande", photoDemande],
    "PUT /api/v1/retours/photos": ["retours_photo_envoi", photoEnvoi],
    "GET /api/v1/retours/photo": ["retours_photo", photoPublique, { csrf: false }],
    "GET /api/v1/blocages": ["blocages", blocagesLire, { csrf: false }],
    "POST /api/v1/blocages": ["blocages_ecrire", blocagesEcrire],
    "GET /api/v1/profil": ["profil_public", profilPublic, { csrf: false }],
    "GET /api/v1/profil/moi": ["profil_moi", profilMoi, { csrf: false }],
    "PUT /api/v1/profil/moi": ["profil_ecrire", profilEcrire],
    "GET /api/v1/moderation": ["moderation", file, { csrf: false }],
    "POST /api/v1/moderation": ["moderation_decider", decider],
    "GET /api/v1/moderation/page": ["moderation_page", page, { csrf: false }],
    "GET /api/v1/moderation/photo": ["moderation_photo", photoModeration, { csrf: false }],
  };
}

async function aModerer(db) {
  const r = await db.prepare(
    `SELECT (SELECT COUNT(*) FROM retours WHERE conseil_etat IN ('attente','masque') AND etat = 'visible')
          + (SELECT COUNT(DISTINCT s.retour_id) FROM retour_signalements s JOIN retours r ON r.id = s.retour_id WHERE s.ouvert = 1)
          + (SELECT COUNT(*) FROM retour_photos WHERE etat = 'attente') AS n`,
  ).first();
  return r?.n ?? 0;
}

/** Efface dans R2 les objets en attente d'effacement (100 au plus). Ne lève jamais d'erreur. */
export async function effacerPhotosR2(env, now, logEvent) {
  try {
    const bucket = env.RETOURS_PHOTOS;
    if (!bucket || typeof bucket.delete !== "function") return;
    const { results } = await env.DB.prepare("SELECT cle_r2 FROM photos_a_effacer WHERE essais < 20 ORDER BY cree_le LIMIT 100").all();
    if (!results.length) return;
    const cles = results.map((r) => r.cle_r2);
    try {
      await bucket.delete(cles);
      const marks = cles.map((_, i) => `?${i + 1}`).join(",");
      await env.DB.prepare(`DELETE FROM photos_a_effacer WHERE cle_r2 IN (${marks})`).bind(...cles).run();
    } catch {
      const marks = cles.map((_, i) => `?${i + 1}`).join(",");
      await env.DB.prepare(`UPDATE photos_a_effacer SET essais = essais + 1 WHERE cle_r2 IN (${marks})`).bind(...cles).run();
      logEvent?.({ evt: "retours", reason: "r2_effacement_reporte" });
    }
  } catch {
    logEvent?.({ evt: "retours", reason: "r2_effacement_echec" });
  }
}

/**
 * Suppression du compte : instructions SQL à placer dans le MÊME lot que l'effacement du compte (index.js), avant
 * « DELETE FROM accounts ». Efface tout : retours, photos (objets R2 mis en file d'effacement), mercis donnés et reçus,
 * signalements faits et reçus, blocages, profil public, questions et réponses ; les synthèses des spots touchés sont
 * invalidées (recalculées à la prochaine lecture). Liste vide si la migration 0003 n'est pas appliquée.
 */
export async function instructionsSuppression(db, sub, now) {
  if (!(await tablesPresentes(db))) return [];
  const p = (sql) => db.prepare(sql).bind(sub);
  const miens = "SELECT id FROM retours WHERE user_id = ?1";
  return [
    p("DELETE FROM syntheses_spots WHERE spot_id IN (SELECT spot_id FROM retours WHERE user_id = ?1)"),
    db.prepare(`INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE user_id = ?1 OR retour_id IN (${miens})`).bind(sub, now),
    p(`DELETE FROM retour_photos WHERE user_id = ?1 OR retour_id IN (${miens})`),
    p(`DELETE FROM retour_mercis WHERE user_id = ?1 OR retour_id IN (${miens})`),
    p(`DELETE FROM retour_signalements WHERE auteur = ?1 OR retour_id IN (${miens})`),
    p("DELETE FROM reponses_questions WHERE user_id = ?1 OR question_id IN (SELECT id FROM questions_spots WHERE user_id = ?1)"),
    p("DELETE FROM questions_spots WHERE user_id = ?1"),
    p("DELETE FROM retours WHERE user_id = ?1"),
    p("DELETE FROM blocages WHERE user_id = ?1"),
    p("DELETE FROM profils_publics WHERE user_id = ?1"),
  ];
}

/** Export des données : tout ce que la personne a écrit ou décidé ici (null si la migration n'est pas appliquée). */
export async function exportRetours(db, sub) {
  if (!(await tablesPresentes(db))) return null;
  const iso = (t) => (t ? new Date(t).toISOString() : null);
  const p = await db.prepare("SELECT * FROM profils_publics WHERE user_id = ?1").bind(sub).first();
  const { results: retours } = await db.prepare("SELECT * FROM retours WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: photos } = await db.prepare("SELECT id, retour_id, rang, type, octets, etat, motif, cree_le FROM retour_photos WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: mercis } = await db.prepare("SELECT retour_id, cree_le FROM retour_mercis WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: sig } = await db.prepare(`SELECT retour_id, motif, precision, ${(await tablesMotifs(db)) ? "explication, bonne_foi_le" : "NULL AS explication, NULL AS bonne_foi_le"}, cree_le FROM retour_signalements WHERE auteur = ?1 ORDER BY cree_le`).bind(sub).all();
  const { results: bl } = await db.prepare("SELECT auteur_masque, cree_le FROM blocages WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: q } = await db.prepare("SELECT id, spot_id, texte, etat, cree_le FROM questions_spots WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: rq } = await db.prepare("SELECT id, question_id, texte, etat, cree_le FROM reponses_questions WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    profil: p ? { pseudo: p.pseudo, activites: lireJson(p.activites, []), niveau: p.niveau, fondateur: p.fondateur === 1, regles: p.regles_version,
      ageConfirmeLe: iso(p.age_confirme_le), restreintLe: iso(p.restreint_le), creeLe: iso(p.cree_le) } : null,
    retours: retours.map((r) => ({ id: r.id, spot: r.spot_id, date: r.date_session, moment: r.moment, activite: r.activite, niveau: r.niveau,
      choix: lireJson(r.choix, {}), note: r.note, ressenti: r.ressenti, points: lireJson(r.points, []), alertes: lireJson(r.alertes, []),
      signe: r.signe === 1, conseil: r.conseil, conseilEtat: r.conseil_etat, etat: r.etat, motif: r.motif, creeLe: iso(r.cree_le) })),
    photos: photos.map((x) => ({ id: x.id, retour: x.retour_id, rang: x.rang, type: x.type, octets: x.octets, etat: x.etat, motif: x.motif, creeLe: iso(x.cree_le) })),
    mercisDonnes: mercis.map((m) => ({ retour: m.retour_id, le: iso(m.cree_le) })),
    signalements: sig.map((s) => ({ retour: s.retour_id, motif: s.motif, precision: s.precision, ...(s.explication ? { explication: s.explication, bonneFoiLe: iso(s.bonne_foi_le) } : {}), le: iso(s.cree_le) })),
    auteursMasques: bl.map((b) => ({ auteur: b.auteur_masque, le: iso(b.cree_le) })),
    questions: q.map((x) => ({ id: x.id, spot: x.spot_id, texte: x.texte, etat: x.etat, le: iso(x.cree_le) })),
    reponses: rq.map((x) => ({ id: x.id, question: x.question_id, texte: x.texte, etat: x.etat, le: iso(x.cree_le) })),
  };
}

/**
 * Tâche de nuit (cron du Worker) : conseils sans décision après 7 jours retirés (motif « delai »), places de photo
 * non utilisées après 1 h effacées, photos sans décision après 30 jours refusées, retours de plus de 24 mois effacés
 * (photos comprises), objets R2 en attente effacés, vieilles synthèses jetées. Ne lève jamais d'erreur.
 */
export async function retoursNuit(env, deps, logEvent) {
  const db = env.DB, now = deps.now();
  if (!(await tablesPresentes(db))) return;
  try {
    const { n: delai } = await db.prepare("SELECT COUNT(*) AS n FROM retours WHERE conseil_etat = 'attente' AND cree_le < ?1").bind(now - DELAI_CONSEIL_MS).first();
    // Exposé des motifs (DSA art. 17) de chaque refus pour délai, AVANT le changement d'état (même lot).
    const motifs = await tablesMotifs(db);
    const auto = { decision: "refus", motif: "delai", automatique: "decision", now };
    await db.batch([
      ...(motifs ? [
        exposesSelect(db, "SELECT user_id, id AS cible_id, spot_id FROM retours WHERE conseil_etat = 'attente' AND cree_le < ?1", [now - DELAI_CONSEIL_MS], { ...auto, type: "conseil" }),
        exposesSelect(db, "SELECT p.user_id, p.id AS cible_id, r.spot_id FROM retour_photos p JOIN retours r ON r.id = p.retour_id WHERE p.etat = 'attente' AND p.maj_le < ?1", [now - DELAI_PHOTO_MS], { ...auto, type: "photo" }),
      ] : []),
      db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM retours WHERE conseil_etat = 'attente' AND cree_le < ?1").bind(now - DELAI_CONSEIL_MS, now),
      db.prepare("UPDATE retours SET conseil_etat = 'refuse', motif = 'delai' WHERE conseil_etat = 'attente' AND cree_le < ?1").bind(now - DELAI_CONSEIL_MS),
      db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE etat = 'envoi' AND cree_le < ?1").bind(now - DELAI_ENVOI_PHOTO_MS, now),
      db.prepare("DELETE FROM retour_photos WHERE etat = 'envoi' AND cree_le < ?1").bind(now - DELAI_ENVOI_PHOTO_MS),
      db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM retour_photos WHERE etat = 'attente' AND maj_le < ?1").bind(now - DELAI_PHOTO_MS, now),
      db.prepare("UPDATE retour_photos SET etat = 'refusee', motif = 'delai', maj_le = ?2 WHERE etat = 'attente' AND maj_le < ?1").bind(now - DELAI_PHOTO_MS, now),
      db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT p.cle_r2, ?2 FROM retour_photos p JOIN retours r ON r.id = p.retour_id WHERE r.date_session < ?1").bind(jour(now - DUREE_PUBLIQUE_MS), now),
      db.prepare("DELETE FROM retour_photos WHERE retour_id IN (SELECT id FROM retours WHERE date_session < ?1)").bind(jour(now - DUREE_PUBLIQUE_MS)),
      db.prepare("DELETE FROM retour_mercis WHERE retour_id IN (SELECT id FROM retours WHERE date_session < ?1)").bind(jour(now - DUREE_PUBLIQUE_MS)),
      db.prepare("DELETE FROM retour_signalements WHERE retour_id IN (SELECT id FROM retours WHERE date_session < ?1)").bind(jour(now - DUREE_PUBLIQUE_MS)),
      db.prepare("DELETE FROM retours WHERE date_session < ?1").bind(jour(now - DUREE_PUBLIQUE_MS)),
      db.prepare("DELETE FROM syntheses_spots WHERE maj_le < ?1").bind(now - DAY),
      db.prepare("DELETE FROM journal_moderation WHERE le < ?1").bind(now - DUREE_PUBLIQUE_MS),
    ]);
    logEvent({ evt: "retours_nuit", reason: "ok", pending: delai });
  } catch {
    logEvent({ evt: "retours_nuit", reason: "purge_echec" });
  }
  await effacerPhotosR2(env, deps.now, logEvent);
}
