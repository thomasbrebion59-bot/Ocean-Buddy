// D. Apports des membres (APPORTS-CONTRAT.md), élargis au contenu des gens (GENS-CONTRAT.md § 2) : informations et commentaires
// sur une fiche, bons plans, pièges, coutumes et récits, rattachés à un spot, un pays, une zone ou (plus tard) un établissement ;
// questions et réponses à ceux qui y étaient (§ 7, lot d : le code de src/questions.js passe ici, ses routes /questions* sont
// retirées et ses tables gelées).
// Fermé par défaut : APPORTS_OUVERTS = "1" et RETOURS_OUVERTS = "1" (info, commentaire), GENS_CONTENUS_OUVERTS = "1" en plus
// (bon_plan, piege, coutume, recit), QUESTIONS_OUVERTES = "1" en plus (question, reponse), ETABLISSEMENTS_OUVERTS = "1" en plus
// (cible « etablissement ») ; migrations 0003 à 0009.
//
// Règles tenues ici :
//   - RELECTURE HUMAINE OBLIGATOIRE : tout contenu naît « attente » et n'est visible qu'après la décision du fondateur
//     (publier_apport). Il n'existe AUCUN réglage qui publie sans relecture ; un contenu visible porte sa date de vérification.
//     Relecture renforcée (piège qui vise un commerce, sujet commercial, accusation, nom propre) ou « commerce » (bon plan qui
//     vise un commerce) : cases de contrôle exigées à la publication (src/communaute-moderation.js) ;
//   - un apport ne change jamais la fiche du catalogue, la jauge, le verdict ni le niveau du spot ;
//   - pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé (filtre des conseils) ;
//   - « Je n'ai aucun lien avec cet établissement » cochée avant de parler d'un commerce (lien:false), sinon refus ;
//   - jamais trié par « Merci » : le plus récemment publié d'abord ; aucune note, moyenne ni classement ;
//   - lecture lieu par lieu seulement, jamais de liste globale ni de recherche ; jamais de user_id ni d'heure exacte ;
//   - « Ce coin devrait rester discret » : 2 signaleurs fiables remettent un contenu en relecture, sans faute pour l'auteur ;
//   - seul répond qui y est allé : un récit publié (retour visible de 24 mois au plus publié AVANT la question, ou récit relu
//     au même lieu) ou, à 18 ans et plus avec le profil enrichi ouvert, le pays déclaré AVANT la question ; une réponse
//     signée ne s'appuie que sur des contenus signés ; une réponse n'ouvre jamais un contact ;
//   - hors du connecteur MCP (src/mcp.js ne lit pas ces tables : tests).

import LIEUX from "./lieux-index.js";
import { LANGUES } from "./langues.js";
import { spotConnu } from "./retours.js";
import { DUREE_PUBLIQUE_MS } from "./retours-synthese.js";
import { profilEnrichiOuvert, tablesProfil } from "./profil-enrichi.js";
import { filtrerConseil, normaliser, etiquettesGens } from "./retours-filtre.js";
import { tablesMotifs, exposePour, exposesSelect } from "./motifs.js";
import { AGE_RELATION, tablesGens, sqlMajeur, signeRendu, delaiTraitement, estMajeur } from "./age.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, entier, idRe, marques, MIN, HOUR, DAY, AGE_MIN, SPOT_RE,
  MOTIFS_CONTENU, sqlFiable } from "./communaute.js";

export const APPORT_MAX = 500;
export const TYPES_APPORT = ["info", "commentaire"];                   // APPORTS_OUVERTS
export const TYPES_GENS = ["bon_plan", "piege", "coutume", "recit"];   // GENS_CONTENUS_OUVERTS
export const TYPES_QUESTIONS = ["question", "reponse"];               // QUESTIONS_OUVERTES (nouveau sens, § 7)
export const TYPES = [...TYPES_APPORT, ...TYPES_GENS, ...TYPES_QUESTIONS];
export const RUBRIQUES = ["acces", "parking", "dangers", "periode", "materiel", "sur_place", "niveau", "autre"];
export const NATURES = ["ajout", "correction"];
export const ORIGINES = ["jy_etais", "local", "pro", "lu"];
export const SUJETS = {
  bon_plan: ["manger", "dormir", "louer", "ecole", "transport", "coin", "autre"],
  piege: ["arnaque", "securite", "sante", "transport", "manger", "dormir", "louer", "ecole", "administratif", "autre"],
  coutume: ["politesse", "tenue", "religion", "pourboire", "langue", "fete", "regles_eau", "autre"],
};
export const ORIGINES_PAR_TYPE = { info: ORIGINES, commentaire: ORIGINES, bon_plan: ["jy_etais", "local", "pro"], piege: ["jy_etais", "local"],
  coutume: ORIGINES, recit: ["jy_etais"], question: [], reponse: ["jy_etais", "local", "pro"] };
/** Longueur du texte par type, en caractères [min, max]. */
export const TEXTE = { info: [3, 500], commentaire: [3, 500], bon_plan: [10, 500], piege: [10, 500], coutume: [10, 500], recit: [50, 1000],
  question: [10, 200], reponse: [3, 500] };
/** Rattachements permis par type (une réponse suit sa question). */
export const RATTACHEMENTS = { info: ["spot"], commentaire: ["spot"], bon_plan: ["spot", "pays", "zone", "etablissement"],
  piege: ["spot", "pays", "zone", "etablissement"], coutume: ["pays", "zone"], recit: ["spot", "pays", "zone"],
  question: ["spot", "pays", "zone", "etablissement"], reponse: [] };
/** Langue d'origine du texte (ISO 639-1), liste fermée de 30 (src/langues.js, partagée avec le profil) ; jamais traduite. */
export { LANGUES };
export const LANGUES_FILTREES = ["fr", "en", "es", "pt"]; // la liste de mots refusés ne couvre que celles-ci
export const VISES = ["aucun", "commerce"];
export const SUJETS_RENFORCES = ["manger", "dormir", "louer", "ecole"];
export const CATEGORIES_ETABLISSEMENT = ["ecole", "loueur", "cafe", "hebergement", "point_eau", "douche"];
export const CATEGORIES_COMMERCE = ["ecole", "loueur", "cafe", "hebergement"];
export const CONTROLES = { renforcee: ["vecu", "faits", "personne", "promotion"], commerce: ["promotion"], normale: [] };
export const VECU_MOIS_MAX = 36;
export const CORPS_MAX = 8192;           // 1 000 caractères thaïs pèsent environ 3 Ko en UTF-8
export const TYPES_DISCRET = ["bon_plan", "recit", "reponse"];
export const DISCRET_PAR_JOUR = 3;
export const DISCRET_SEUIL = 2;          // signaleurs fiables différents
export const APPORTS_PAR_JOUR = 5;
export const APPORTS_EN_ATTENTE_MAX = 10;
export const DELAI_RELECTURE_MS = 30 * DAY;
export const EFFACE_APRES_MS = 365 * DAY; // contenus refusés ou masqués : gardés 12 mois (l'auteur lit le motif), puis effacés
// Questions et réponses (§ 7) : repris de src/questions.js, sauf l'ordre des réponses (jamais par « Merci »).
export const REPONSES_PAR_QUESTION = 20;
export const QUESTION_CLOSE_MS = 30 * DAY;     // close 30 jours après son envoi, ou plus tôt par son auteur
export const QUESTIONS_PAR_JOUR = 3;
export const REPONSES_PAR_MINUTE = 2, REPONSES_PAR_JOUR = 10;
export const A_REPONDRE_MAX = 10, A_REPONDRE_LECTURES_JOUR = 30;
export const PREUVES = ["recit", "declaration"]; // « Y est allé·e (récit publié) », « Dit y être allé·e »
const C_RE = idRe("c"), L_RE = idRe("l");
const PAYS_RE = /^[A-Z]{2}$/, ZONE_RE = /^[a-z]{2}-[a-z0-9-]{1,77}$/, VECU_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MOTIFS = [...MOTIFS_CONTENU.filter((m) => m !== "local"), "discret"];
const CLES_LIEU = ["spot", "pays", "zone", "etablissement"];
const COLONNE = { spot: "spot_id", pays: "pays", zone: "zone", etablissement: "etablissement_id" };
const PAYS = new Map(LIEUX.pays.map((p) => [p.iso, p.nom]));
const ZONES = new Map(LIEUX.zones.map((z) => [z.id, z.pays]));
const SPOTS_PAYS = LIEUX.spots ?? {};                                         // spot -> pays (ISO)
const SPOT_ZONES = new Map();                                                // spot -> zones
for (const [z, ss] of Object.entries(LIEUX.zonesSpots ?? {})) for (const s of ss) SPOT_ZONES.set(s, [...(SPOT_ZONES.get(s) ?? []), z]);
/** En attente : un contenu repassé « discret » compte depuis son retour en attente (maj_le), les autres depuis leur envoi. */
const arrivee = (x = "") => `(CASE WHEN ${x}motif = 'discret' THEN ${x}maj_le ELSE ${x}cree_le END)`;
/** Contenus qui comptent dans les plafonds : jamais ceux repassés en attente « discret » (l'auteur n'est pas pénalisé). */
const HORS_DISCRET = "(etat <> 'attente' OR motif IS NOT 'discret')";

/** Les tables des migrations 0007 et 0009 existent-elles (et donc 0003 à 0006) ? Sinon le service reste fermé. */
const vues = new WeakMap();
export async function tablesApports(db) {
  if (vues.get(db) === true) return true;
  try {
    if (!(await tablesCommunaute(db)) || !(await tablesMotifs(db))) return false;
    const r = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('apports_spots','apport_mercis')").first();
    // signalements_contenus reconstruite par 0007 (type « apport ») : sinon un signalement d'apport serait refusé par la base.
    const s = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'signalements_contenus'").first();
    // apports_spots reconstruite par 0009 (pays, zone, établissement, langue…).
    const a = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'apports_spots'").first();
    const ok = r?.n === 2 && /'apport'/.test(s?.sql ?? "") && /etablissement_id/.test(a?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

/** Index des établissements (§ 2.8) : { "l_…": { categorie, spot } }. Fourni par le futur contrat ; le banc d'essai le passe
 *  à createWorker({ etablissements }). Vide aujourd'hui : aucun établissement n'est connu. */
export const indexEtablissements = (ctx) => ctx?.deps?.etablissements ?? {};
function etablissementDe(index, id) {
  const e = Object.hasOwn(index, id) ? index[id] : null;
  return e && CATEGORIES_ETABLISSEMENT.includes(e.categorie) && spotConnu(e.spot) ? e : null;
}
const commercial = (index, id) => !!id && CATEGORIES_COMMERCE.includes(etablissementDe(index, id)?.categorie);

/**
 * Relecture d'un contenu (§ 2.4) : « renforcee » pour un piège qui vise un commerce, sur un sujet commercial, ou avec une
 * accusation ou un nom propre ; « commerce » pour un bon plan qui vise un commerce ; « normale » sinon.
 */
export function relectureDe(c, index = {}) {
  const commerce = c.vise === "commerce" || commercial(index, c.etablissement_id);
  if (c.type === "piege") return commerce || SUJETS_RENFORCES.includes(c.sujet) || etiquettesGens(c.texte).length ? "renforcee" : "normale";
  if (c.type === "bon_plan" && commerce) return "commerce";
  return "normale";
}

/** Types ouverts selon les interrupteurs (§ 8.1). */
function typeOuvert(cfg, type) {
  if (TYPES_APPORT.includes(type)) return cfg.apports;
  if (TYPES_GENS.includes(type)) return cfg.gens;
  if (TYPES_QUESTIONS.includes(type)) return cfg.apports && cfg.questions;
  return false;
}
export const typesOuverts = (cfg) => TYPES.filter((t) => typeOuvert(cfg, t));

/** Mois AAAA-MM du vécu : pas dans le futur, 36 mois au plus en arrière. */
function vecuValide(v, now) {
  const m = VECU_RE.exec(v ?? "");
  if (!m) return false;
  const d = new Date(now);
  const ecart = (d.getUTCFullYear() - Number(m[1])) * 12 + (d.getUTCMonth() + 1 - Number(m[2]));
  return ecart >= 0 && ecart <= VECU_MOIS_MAX;
}
const mois = (ms) => jour(ms).slice(0, 7);
function lireJson(t) {
  try { return t ? JSON.parse(t) : null; } catch { return null; }
}
/** Rattachement rendu : { type, id }. */
function lieuRendu(c) {
  for (const k of CLES_LIEU) if (c[COLONNE[k]]) return { type: k, id: c[COLONNE[k]] };
  return null;
}

// ---------- questions et réponses (§ 7) ----------
/** Question close : par son auteur (close_le), ou 30 jours après son envoi (repris de src/questions.js). */
export const estClose = (q, now) => (q.close_le !== null && q.close_le !== undefined) || q.cree_le < now - QUESTION_CLOSE_MS;
/**
 * État propre au lot d, gardé sans migration nouvelle dans la colonne `controle` (JSON) qu'une question ou une réponse n'utilise
 * jamais (relecture « normale », aucune case à cocher) : { preuve } pour une réponse, { lu } pour une question (dernière lecture
 * des réponses par son auteur, GET /apports/miens).
 */
const preuveDe = (c) => (c.type === "reponse" ? (PREUVES.includes(lireJson(c.controle)?.preuve) ? lireJson(c.controle).preuve : null) : null);
/** Lieu d'une question pour les preuves : un établissement se lit sur SON spot, et le pays de ce spot (§ 2.8, § 7). */
function lieuPreuve(q, index) {
  const spot = q.spot_id ?? (q.etablissement_id ? etablissementDe(index, q.etablissement_id)?.spot ?? null : null);
  const pays = q.pays ?? (spot ? SPOTS_PAYS[spot] ?? null : q.zone ? ZONES.get(q.zone) ?? null : null);
  return { spot, pays, zone: q.zone ?? null };
}
const cleLieu = (x) => (x.spot_id ? `spot:${x.spot_id}` : x.pays ? `pays:${x.pays}` : x.zone ? `zone:${x.zone}` : null);
/**
 * Ce qui prouve qu'une personne est allée quelque part (§ 7) : les spots de ses retours visibles de 24 mois au plus (et donc
 * leurs pays et leurs zones), chacun avec la date d'envoi de son PREMIER retour (un retour n'est pas relu et son auteur le
 * date : seul compte un retour envoyé avant la question) ; les lieux de ses récits publiés (relus) ; et — 18 ans et plus,
 * profil enrichi ouvert — ses pays déclarés avec leur date d'ajout. `signes` : la même chose avec ses seuls contenus signés,
 * pour une réponse signée (son badge ne doit jamais désigner un contenu publié sans pseudo). Rien de tout cela n'est rendu.
 */
async function preuvesDe(ctx, sub, p) {
  const db = ctx.env.DB, now = ctx.now();
  const { results: rs } = await db.prepare(
    `SELECT spot_id, MIN(cree_le) AS le, MIN(CASE WHEN signe = 1 THEN cree_le END) AS le_signe FROM retours
     WHERE user_id = ?1 AND etat = 'visible' AND date_session >= ?2 GROUP BY spot_id LIMIT 1000`,
  ).bind(sub, jour(now - DUREE_PUBLIQUE_MS)).all();
  const { results: rc } = await db.prepare("SELECT spot_id, pays, zone, signe FROM apports_spots WHERE user_id = ?1 AND type = 'recit' AND etat = 'visible' LIMIT 500").bind(sub).all();
  let declares = null;
  if (estMajeur(p) && profilEnrichiOuvert(ctx.env) && (await tablesProfil(db))) {
    const pf = lireJson(p.pays_faits);
    if (pf && typeof pf === "object" && !Array.isArray(pf)) declares = new Map(Object.entries(pf).filter(([k, v]) => PAYS.has(k) && Number.isFinite(v)));
  }
  /** Lieux prouvés par les retours (première date par spot, par pays, par zone) et par les récits. */
  const lieux = (col, recits) => {
    const spots = new Map(), pays = new Map(), zones = new Map();
    const garder = (m, k, le) => { if (k && !(m.get(k) <= le)) m.set(k, le); };
    for (const r of rs) {
      const le = r[col];
      if (le === null || le === undefined) continue;
      garder(spots, r.spot_id, le);
      garder(pays, SPOTS_PAYS[r.spot_id], le);
      for (const z of SPOT_ZONES.get(r.spot_id) ?? []) garder(zones, z, le);
    }
    return { spots, pays, zones, recits: new Set(recits.map(cleLieu).filter(Boolean)), declares };
  };
  return { ...lieux("le", rc), signes: lieux("le_signe", rc.filter((x) => x.signe === 1)) };
}
/**
 * "recit", "declaration" ou null pour cette question. Le récit publié passe d'abord (preuve la plus forte). Un retour, comme
 * une déclaration, doit être antérieur à la question (60 pays déclarés ou 60 retours envoyés d'un coup n'ouvrent rien aux
 * questions déjà posées) ; un récit relu compte quelle que soit sa date.
 */
function preuvePour(pr, q, index) {
  const l = lieuPreuve(q, index);
  const avant = (m, k) => m.get(k) < q.cree_le;
  if (q.pays) {
    if (avant(pr.pays, q.pays) || pr.recits.has(`pays:${q.pays}`)) return "recit";
  } else if (q.zone) {
    if (avant(pr.zones, q.zone) || pr.recits.has(`zone:${q.zone}`)) return "recit";
  } else if (l.spot && (avant(pr.spots, l.spot) || pr.recits.has(`spot:${l.spot}`))) return "recit";
  const le = l.pays && pr.declares ? pr.declares.get(l.pays) : undefined;
  return le !== undefined && le < q.cree_le ? "declaration" : null;
}
/** Nombre de réponses VISIBLES de chaque question (au plus 20 questions par appel). */
async function compterReponses(db, ids) {
  if (!ids.length) return new Map();
  const { results } = await db.prepare(
    `SELECT question_id, COUNT(*) AS n FROM apports_spots WHERE type = 'reponse' AND etat = 'visible' AND question_id IN (${marques(ids.length)}) GROUP BY question_id`,
  ).bind(...ids).all();
  return new Map(results.map((r) => [r.question_id, r.n]));
}

export function routesApports(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);
  const fermes = () => new HttpError(503, "apports_fermes");
  async function ouvert(ctx) {
    const cfg = configCommunaute(ctx.env);
    if (!cfg.apports) throw fermes();
    if (!(await tablesApports(ctx.env.DB))) {
      logEvent({ evt: "apports", reason: "migration_absente" });
      throw fermes();
    }
    return cfg;
  }
  async function spotFerme(db, spot) {
    return !!spot && !!(await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(spot).first());
  }
  const gardien = async (db, spot, now) => { if (spot && t.recalculerGardien) await t.recalculerGardien(db, spot, now); };

  /**
   * Rattachement d'un contenu ou d'une lecture : EXACTEMENT un des quatre champs. Renvoie { type, id, spot, cols }.
   * Forme invalide : 400 champ_invalide ; spot inconnu : spot_inconnu (statut donné) ; pays, zone ou établissement inconnus,
   * ou établissement tant que ETABLISSEMENTS_OUVERTS n'est pas "1" : 400 lieu_inconnu.
   */
  function rattachement(src, cfg, ctx, statutSpot) {
    const presents = CLES_LIEU.filter((k) => !absent(src[k]));
    if (presents.length !== 1) throw new HttpError(400, "champ_invalide");
    const type = presents[0], id = src[type];
    const forme = { spot: SPOT_RE, pays: PAYS_RE, zone: ZONE_RE, etablissement: L_RE }[type];
    if (typeof id !== "string" || !forme.test(id)) throw new HttpError(400, "champ_invalide");
    let spot = null;
    if (type === "spot") {
      if (!spotConnu(id)) throw new HttpError(statutSpot, "spot_inconnu");
      spot = id;
    } else if (type === "pays") {
      if (!PAYS.has(id)) throw new HttpError(400, "lieu_inconnu");
    } else if (type === "zone") {
      if (!ZONES.has(id)) throw new HttpError(400, "lieu_inconnu");
    } else {
      const e = cfg.etablissements ? etablissementDe(indexEtablissements(ctx), id) : null;
      if (!e) throw new HttpError(400, "lieu_inconnu");
      spot = e.spot;
    }
    const cols = { spot_id: null, pays: null, zone: null, etablissement_id: null };
    cols[COLONNE[type]] = id;
    return { type, id, spot, cols };
  }

  // ---------- lecture ----------
  async function etat(ctx) {
    const cfg = configCommunaute(ctx.env);
    const ok = cfg.apports && (await tablesApports(ctx.env.DB));
    const types = ok ? typesOuverts(cfg) : [];
    return json(200, {
      ouvert: ok, relecture: true, ageMin: AGE_MIN, ageRelation: AGE_RELATION, texteMax: APPORT_MAX, types, rubriques: RUBRIQUES, natures: NATURES, origines: ORIGINES,
      parJour: APPORTS_PAR_JOUR, enAttenteMax: APPORTS_EN_ATTENTE_MAX,
      // Contenu des gens (GENS-CONTRAT.md § 2.6) : listes fermées, langues, lieux et limites.
      sujets: SUJETS, originesParType: ORIGINES_PAR_TYPE, texte: TEXTE, rattachements: RATTACHEMENTS, langues: LANGUES, vises: VISES,
      vecuMoisMax: VECU_MOIS_MAX, discretParJour: DISCRET_PAR_JOUR, etablissements: ok && cfg.etablissements, delaiTraitement: delaiTraitement(ctx.env),
      lieux: { pays: LIEUX.pays, zones: LIEUX.zones },
      // Questions et réponses (§ 7) : limites et preuves admises.
      questionsParJour: QUESTIONS_PAR_JOUR, reponsesParQuestion: REPONSES_PAR_QUESTION, questionCloseJours: QUESTION_CLOSE_MS / DAY, preuves: PREUVES,
    }, { "cache-control": "public, max-age=60" });
  }

  async function lire(ctx) {
    const q = ctx.url.searchParams;
    const src = Object.fromEntries(CLES_LIEU.map((k) => [k, q.get(k)]));
    const presents = CLES_LIEU.filter((k) => src[k] !== null);
    if (presents.length !== 1) throw new HttpError(400, "champ_invalide"); // jamais de liste globale
    const sorte = presents[0], id = src[sorte];
    const type = q.get("type");
    if (type !== null && !TYPES.includes(type)) throw new HttpError(400, "champ_invalide");
    const langue = q.get("langue");
    if (langue !== null && !LANGUES.includes(langue)) throw new HttpError(400, "champ_invalide");
    const inclure = q.get("inclure");
    if (inclure !== null && !((inclure === "zones" && sorte === "pays") || (inclure === "etablissements" && sorte === "spot"))) throw new HttpError(400, "champ_invalide");
    const apres = q.get("apres");
    if (apres && !C_RE.test(apres)) throw new HttpError(400, "champ_invalide");
    const n = entier(q.get("n"), 10, 1, 20);
    const forme = { spot: SPOT_RE, pays: PAYS_RE, zone: ZONE_RE, etablissement: L_RE }[sorte];
    if (!forme.test(id)) throw new HttpError(400, "champ_invalide");
    const cfg = configCommunaute(ctx.env);
    const cache = o.cacheLecture(ctx);
    const ok = cfg.apports && (await tablesApports(ctx.env.DB));
    // Types lisibles à ce lieu, parmi ceux qui sont ouverts : un type fermé n'est jamais rendu.
    // Établissements fermés : rien à lire, aucun type rendu.
    const lus = (ok ? typesOuverts(cfg) : TYPES_APPORT).filter((x) => RATTACHEMENTS[x].includes(sorte) && (sorte !== "etablissement" || cfg.etablissements));
    const total0 = Object.fromEntries(lus.map((x) => [x, 0]));
    const vide = { lieu: { type: sorte, id }, spot: sorte === "spot" ? id : null, ouvert: false, total: total0, apports: [], suite: null };
    if (!ok || !lus.length) return json(200, vide);
    const lieu = rattachement(src, cfg, ctx, 404);
    await limit(ctx, "apports-lire", ctx.ip, [[120, MIN]]);
    const db = ctx.env.DB;
    if (await spotFerme(db, lieu.spot)) return json(200, { ...vide, ouvert: true, ferme: true }, { "cache-control": cache });
    // Ce que couvre la requête : le lieu, plus ses zones (pays) ou ses établissements (spot) sur demande. Jamais les spots d'un pays.
    const args = [];
    const p = (v) => `?${args.push(v)}`;
    const parts = [`c.${COLONNE[sorte]} = ${p(id)}`];
    if (inclure === "zones") {
      const zs = LIEUX.zones.filter((z) => z.pays === id).map((z) => z.id);
      if (zs.length) parts.push(`c.zone IN (${zs.map(p).join(",")})`);
    }
    if (inclure === "etablissements" && cfg.etablissements) {
      const es = Object.keys(indexEtablissements(ctx)).filter((k) => L_RE.test(k) && etablissementDe(indexEtablissements(ctx), k)?.spot === id).slice(0, 200);
      if (es.length) parts.push(`c.etablissement_id IN (${es.map(p).join(",")})`);
    }
    const couvre = `(${parts.join(" OR ")}) AND c.etat = 'visible' AND c.type IN (${lus.map(p).join(",")})`;
    const argsCouvre = args.length;
    let where = couvre;
    if (type) where += ` AND c.type = ${p(type)}`;
    if (langue) where += ` AND c.langue = ${p(langue)}`;
    if (apres) {
      // Curseur = id du dernier contenu lu ; il doit être un contenu VISIBLE de CE que couvre la requête, sinon il situerait un contenu caché.
      where += ` AND (c.verifie_le, c.id) < (SELECT c.verifie_le, c.id FROM apports_spots c WHERE c.id = ${p(apres)} AND ${couvre})`;
    }
    const u = await o.lecteur(ctx);
    // Le plus récemment publié d'abord : JAMAIS par « Merci » (G7) ; et aucun nombre de « Merci » rendu (§ 2.5).
    const { results } = await db.prepare(
      `SELECT c.*, p.pseudo, p.verifie, ${sqlMajeur(await tablesGens(db))} AS majeur
       FROM apports_spots c LEFT JOIN profils_publics p ON p.user_id = c.user_id
       WHERE ${where} ORDER BY c.verifie_le DESC, c.id DESC LIMIT ${p(n + 1)}`,
    ).bind(...args).all();
    const page = results.slice(0, n);
    const suite = results.length > n ? page[page.length - 1].id : null;
    const visibles = await o.filtrerMasques(ctx, page, await o.masquesDe(ctx, u));
    let miens = new Set();
    if (u && visibles.length) {
      const ids = visibles.map((x) => x.id);
      const { results: m } = await db.prepare(`SELECT apport_id FROM apport_mercis WHERE user_id = ?1 AND apport_id IN (${marques(ids.length, 2)})`).bind(u.sub, ...ids).all();
      miens = new Set(m.map((x) => x.apport_id));
    }
    const nRep = await compterReponses(db, visibles.filter((x) => x.type === "question").map((x) => x.id));
    const apports = [];
    for (const c of visibles) apports.push(await rendu(ctx, c, u, miens, nRep));
    // Total par type de tout ce que couvre la requête, sans le filtre de langue : jamais un compte de personnes, jamais une note.
    const { results: tot } = await db.prepare(`SELECT c.type, COUNT(*) AS n FROM apports_spots c WHERE ${couvre} GROUP BY c.type`).bind(...args.slice(0, argsCouvre)).all();
    const total = { ...total0 };
    for (const x of tot) total[x.type] = x.n;
    return json(200, { lieu: { type: sorte, id }, spot: vide.spot, ouvert: true, total, apports, suite }, { "cache-control": cache });
  }

  /**
   * Un contenu tel que le public le lit : pseudo seulement s'il est signé ; dates au mois pour TOUS les contenus (G4) : un
   * contenu non signé daté au jour, rangé à côté d'un contenu signé, situerait le jour de celui-ci. L'ordre (publication)
   * reste celui du § 2.5 : le moment de la publication se voit de toute façon en relisant la liste.
   */
  async function rendu(ctx, c, u, miens, nRep = new Map()) {
    // § 3.1 : pseudo seulement si l'auteur a répondu « 18 ans et plus » et que sa mise en relation n'est pas suspendue.
    const signe = signeRendu(c);
    const date = mois;
    const rc = lireJson(c.reponse_concernee);
    // Une question : close ou non, et le nombre de ses réponses publiées. Une réponse : sa question et sa preuve (§ 7).
    const q = c.type === "question" ? { close: estClose(c, ctx.now()), reponses: nRep.get(c.id) ?? 0 }
      : c.type === "reponse" ? { question: c.question_id, preuve: preuveDe(c) } : {};
    return {
      id: c.id, type: c.type, rubrique: c.rubrique, nature: c.nature, sujet: c.sujet, origine: c.origine, vise: c.vise,
      lieu: lieuRendu(c), langue: c.langue, texte: c.texte, vecu: c.vecu,
      auteur: { h: await o.empreinte(ctx, c.user_id, c.id, signe), pseudo: signe ? c.pseudo : null, verifie: signe && c.verifie === 1, origine: c.origine },
      date: date(c.cree_le), verifieLe: date(c.verifie_le),
      reponseConcernee: rc ? { qui: rc.qui, texte: rc.texte, le: mois(rc.le), ...(rc.etablissement ? { etablissement: rc.etablissement } : {}) } : null,
      monMerci: miens.has(c.id), mien: !!u && c.user_id === u.sub,
      ...q,
    };
  }

  // ---------- proposer ----------
  async function proposer(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, CORPS_MAX);
    const { id, type, signe } = body;
    if (typeof id !== "string" || !C_RE.test(id) || !TYPES.includes(type)) throw new HttpError(400, "champ_invalide");
    if (!typeOuvert(cfg, type)) throw new HttpError(403, "type_ferme");
    if (!absent(signe) && typeof signe !== "boolean") throw new HttpError(400, "champ_invalide");
    const reponse = type === "reponse";
    // Une réponse suit sa question (§ 7) : aucun lieu dans le corps, l'id c_… de la question à la place ; son lieu est celui de
    // la question, lu plus bas. Tout autre type : un lieu, jamais de question.
    let lieu = null;
    if (reponse) {
      if (CLES_LIEU.some((k) => !absent(body[k])) || typeof body.question !== "string" || !C_RE.test(body.question)) throw new HttpError(400, "champ_invalide");
    } else {
      if (!absent(body.question)) throw new HttpError(400, "champ_invalide");
      lieu = rattachement(body, cfg, ctx, 400);
      if (!RATTACHEMENTS[type].includes(lieu.type)) throw new HttpError(400, "champ_invalide");
    }
    if (!LANGUES.includes(body.langue)) throw new HttpError(400, "champ_invalide");
    const now = ctx.now();
    const index = indexEtablissements(ctx);
    let rubrique = null, nature = null, origine = null, sujet = null, vise = null, vecu = null;
    if (type === "info") {
      // Une information dit toujours où elle se range, si elle ajoute ou corrige, et d'où la personne le sait.
      if (!RUBRIQUES.includes(body.rubrique) || !NATURES.includes(body.nature) || !ORIGINES.includes(body.origine)) throw new HttpError(400, "champ_invalide");
      ({ rubrique, nature, origine } = body);
    } else {
      if (!absent(body.rubrique) || !absent(body.nature)) throw new HttpError(400, "champ_invalide");
      if (type === "commentaire") {
        if (!absent(body.origine) && !ORIGINES.includes(body.origine)) throw new HttpError(400, "champ_invalide");
        origine = body.origine ?? null;
      } else if (type === "question") {
        if (!absent(body.origine)) throw new HttpError(400, "champ_invalide"); // une question ne dit pas d'où l'on sait
      } else {
        // Réponse : jy_etais, local ou pro ; « lu » refusée (on répond parce qu'on y est allé).
        if (!ORIGINES_PAR_TYPE[type].includes(body.origine)) throw new HttpError(400, "champ_invalide");
        origine = body.origine;
      }
    }
    if (SUJETS[type]) {
      if (!SUJETS[type].includes(body.sujet)) throw new HttpError(400, "champ_invalide");
      sujet = body.sujet;
    } else if (!absent(body.sujet)) throw new HttpError(400, "champ_invalide");
    if (type === "piege" || type === "bon_plan") {
      if (!VISES.includes(body.vise)) throw new HttpError(400, "champ_invalide");
      // Un piège sur un établissement commercial vise un commerce, quoi que l'auteur ait choisi (relecture renforcée).
      vise = type === "piege" && commercial(index, lieu.cols.etablissement_id) ? "commerce" : body.vise;
    } else if (!absent(body.vise)) throw new HttpError(400, "champ_invalide");
    if (type === "piege" || type === "recit" || (type === "bon_plan" && !absent(body.vecu))) {
      if (typeof body.vecu !== "string" || !vecuValide(body.vecu, now)) throw new HttpError(400, "champ_invalide");
      vecu = body.vecu;
    } else if (!absent(body.vecu)) throw new HttpError(400, "champ_invalide");
    // « Je n'ai aucun lien avec cet établissement » : exigée pour un commerce visé ou un établissement ; true = autopromotion.
    // Une réponse suit sa question : la case est exigée quand la question vise un établissement (contrôlé plus bas).
    if (!absent(body.lien) && typeof body.lien !== "boolean") throw new HttpError(400, "champ_invalide");
    if (body.lien === true) throw new HttpError(403, "autopromotion");
    const lienCase = (requis) => {
      if (requis && body.lien !== false) throw new HttpError(400, "lien_requis");
      if (!requis && !absent(body.lien)) throw new HttpError(400, "champ_invalide");
    };
    let lienRequis = false;
    if (!reponse) lienCase(lienRequis = vise === "commerce" || lieu.type === "etablissement");
    const [min, max] = TEXTE[type];
    const f = filtrerConseil(body.texte, { max, min });
    if (!f.ok || !f.texte) {
      const raison = f.ok ? "longueur" : f.raison;
      logEvent({ evt: "apports", status: 422, reason: `texte_${raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison });
    }
    const { p } = await o.ecrivain(ctx, u);
    if (signe === true && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    const db = ctx.env.DB;
    const norme = await cleDoublon(f.texte);
    const deja = await db.prepare("SELECT * FROM apports_spots WHERE id = ?1").bind(id).first();
    if (deja) {
      if (deja.user_id !== u.sub || deja.type !== type) throw new HttpError(409, "deja_publie");
      return json(200, { id, etat: deja.etat, relecture: relectureDe(deja, index), ...(reponse ? { preuve: preuveDe(deja) } : {}) });
    }
    let preuve = null, questionId = null;
    // Limites par compte (§ 2.7) : poser une question 3 par jour ; répondre 2 par minute et 10 par jour ; le reste 5 par jour.
    // Une réponse les compte AVANT de lire sa question : aucun code d'erreur ne se sonde sans limite.
    const compter = async () => {
      await o.ecritures(ctx, u.sub);
      if (type === "question") await limit(ctx, "apports-questions", u.sub, [[QUESTIONS_PAR_JOUR, DAY]]);
      else if (reponse) await limit(ctx, "apports-reponses", u.sub, [[REPONSES_PAR_MINUTE, MIN], [REPONSES_PAR_JOUR, DAY]]);
      else await limit(ctx, "apports-proposer", u.sub, [[APPORTS_PAR_JOUR, DAY]]);
    };
    // Signer est réservé aux 18 ans et plus (§ 3.1) : sans « oui » à la question d'âge, enregistré non signé.
    const signeEnregistre = signe === true && !!p.majeur_confirme_le;
    if (reponse) {
      await compter();
      const q = await questionOuverte(ctx, cfg, u, p, body.question, index, signeEnregistre);
      lienCase(lienRequis = !!q.etablissement_id);
      ({ preuve } = q);
      questionId = q.id;
      lieu = { type: lieuRendu(q).type, spot: q.spot, cols: { spot_id: q.spot_id, pays: q.pays, zone: q.zone, etablissement_id: q.etablissement_id } };
    }
    if (await spotFerme(db, lieu.spot)) throw new HttpError(403, "spot_ferme");
    const ici = "spot_id IS ?2 AND pays IS ?3 AND zone IS ?4 AND etablissement_id IS ?5";
    // Doublons : une réponse n'est comparée qu'à rien d'autre (« Oui, gratuit avant 9 h » peut répondre à deux questions) ; une
    // seule réponse par personne et par question (409 deja_repondu, plus haut).
    const miens = await db.prepare(
      `SELECT SUM(CASE WHEN etat = 'attente' AND ${HORS_DISCRET} THEN 1 ELSE 0 END) AS attente,
              SUM(CASE WHEN ?7 = 0 AND type <> 'reponse' AND ${ici} AND texte_norme = ?6 AND etat IN ('attente','visible') THEN 1 ELSE 0 END) AS ici,
              SUM(CASE WHEN ?7 = 0 AND type <> 'reponse' AND NOT (${ici}) AND texte_norme = ?6 THEN 1 ELSE 0 END) AS ailleurs
       FROM apports_spots WHERE user_id = ?1`,
    ).bind(u.sub, lieu.cols.spot_id, lieu.cols.pays, lieu.cols.zone, lieu.cols.etablissement_id, norme, reponse ? 1 : 0).first();
    if ((miens?.ici ?? 0) > 0) throw new HttpError(409, "deja_propose");
    if ((miens?.ailleurs ?? 0) > 0) {
      logEvent({ evt: "apports", status: 422, reason: "texte_doublon" });
      throw erreur(HttpError, 422, "texte_refuse", { raison: "doublon" });
    }
    if ((miens?.attente ?? 0) >= APPORTS_EN_ATTENTE_MAX) throw new HttpError(409, "apports_en_attente");
    // La file ne déborde jamais du temps de relecture d'une seule personne. Ne comptent pas : les contenus d'un compte
    // restreint (restreindre un abuseur rouvre aussitôt la file aux autres), ni ceux repassés en attente « discret ».
    const file = await db.prepare(
      `SELECT COUNT(*) AS n FROM apports_spots a WHERE a.etat = 'attente' AND a.motif IS NOT 'discret'
         AND NOT EXISTS (SELECT 1 FROM profils_publics p WHERE p.user_id = a.user_id AND p.restreint_le IS NOT NULL)`,
    ).first();
    if ((file?.n ?? 0) >= cfg.apportsFileMax) {
      logEvent({ evt: "apports", status: 503, reason: "file_pleine" });
      throw new HttpError(503, "file_pleine");
    }
    if (!reponse) await compter();
    // Budgets du service : QUESTIONS_BUDGET_JOUR, REPONSES_BUDGET_JOUR (existent), APPORTS_BUDGET_JOUR pour le reste.
    const [cleBudget, budget] = type === "question" ? ["questions", cfg.questionsBudget] : reponse ? ["reponses", cfg.reponsesBudget] : ["apports", cfg.apportsBudget];
    const b = await guardCall(ctx.env, `day:${cleBudget}:${jour(now)}`, "/budget", { limit: budget });
    if (!b.ok) {
      logEvent({ evt: "apports", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "apports_pleins");
    }
    const ligne = { type, vise, sujet, texte: f.texte, etablissement_id: lieu.cols.etablissement_id };
    const valeurs = "?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, 'attente', ?21, ?21";
    // Une réponse : « une par personne » et « 20 au plus » vérifiés DANS l'insertion (une seule instruction, atomique) ; deux
    // envois simultanés ne passent donc jamais tous les deux (la table n'a pas de contrainte unique (question, personne)).
    const sql = `INSERT INTO apports_spots (id, spot_id, pays, zone, etablissement_id, user_id, type, rubrique, nature, origine, sujet, vise, vecu, langue,
        sans_lien_le, question_id, controle, texte, texte_norme, signe, etat, cree_le, maj_le) ${reponse
      ? `SELECT ${valeurs} WHERE NOT EXISTS (SELECT 1 FROM apports_spots WHERE question_id = ?16 AND user_id = ?6)
           AND (SELECT COUNT(*) FROM apports_spots WHERE question_id = ?16 AND etat IN ('attente','visible')) < ${REPONSES_PAR_QUESTION}`
      : `VALUES (${valeurs})`}`;
    let ins;
    try {
      ins = await db.prepare(sql).bind(id, lieu.cols.spot_id, lieu.cols.pays, lieu.cols.zone, lieu.cols.etablissement_id, u.sub, type, rubrique, nature,
        origine, sujet, vise, vecu, body.langue, lienRequis ? now : null, questionId, preuve ? JSON.stringify({ preuve }) : null,
        f.texte, norme, signeEnregistre ? 1 : 0, now).run();
    } catch {
      throw new HttpError(409, reponse ? "deja_repondu" : "deja_publie");
    }
    if (reponse && !ins?.meta?.changes) {
      const r = await db.prepare("SELECT EXISTS (SELECT 1 FROM apports_spots WHERE question_id = ?1 AND user_id = ?2) AS deja").bind(questionId, u.sub).first();
      throw new HttpError(409, r?.deja === 1 ? "deja_repondu" : "reponses_completes");
    }
    const relecture = relectureDe(ligne, index);
    logEvent({ evt: "apports", status: 201, reason: `attente_${relecture}` });
    return json(201, { id, etat: "attente", relecture, ...(reponse ? { preuve } : {}) });
  }

  /**
   * La question à laquelle on répond (§ 7), avec la preuve de la personne. Dans l'ordre : question visible POUR CETTE PERSONNE
   * (sinon 404, comme un établissement fermé ; même règle que la lecture : une question signée d'une personne bloquée dans un
   * sens ou dans l'autre, ou un contenu masqué ; jamais un autre code qui dirait qu'elle existe), pas la sienne (403), pas
   * close (409), spot ouvert (403), une seule réponse par personne (409), 20 au plus (409), la preuve (403 pas_y_etre_alle),
   * puis, pour une réponse signée, une preuve tirée de contenus signés (409 signer_impossible).
   */
  async function questionOuverte(ctx, cfg, u, p, qid, index, signee) {
    const db = ctx.env.DB, now = ctx.now();
    const q = await db.prepare(
      `SELECT c.*, pp.pseudo, ${sqlMajeur(await tablesGens(db), "pp")} AS majeur FROM apports_spots c LEFT JOIN profils_publics pp ON pp.user_id = c.user_id
       WHERE c.id = ?1 AND c.type = 'question' AND c.etat = 'visible'`,
    ).bind(qid).first();
    if (!q || (q.etablissement_id && !cfg.etablissements)) throw new HttpError(404, "introuvable");
    // Question NON signée : seul « Masquer ce mot » la cache (§ 3.2) ; le blocage d'une personne ne la touche pas, sinon la
    // différence entre « je la lis » et « 404 quand je réponds » dirait qui l'a écrite.
    if (!(await o.filtrerMasques(ctx, [q], await o.masquesDe(ctx, u))).length) throw new HttpError(404, "introuvable");
    q.spot = lieuPreuve(q, index).spot;
    if (q.user_id === u.sub) throw new HttpError(403, "propre_question");
    if (estClose(q, now)) throw new HttpError(409, "question_close");
    if (await spotFerme(db, q.spot)) throw new HttpError(403, "spot_ferme");
    const r = await db.prepare(
      `SELECT EXISTS (SELECT 1 FROM apports_spots WHERE question_id = ?1 AND user_id = ?2) AS deja,
              (SELECT COUNT(*) FROM apports_spots WHERE question_id = ?1 AND etat IN ('attente','visible')) AS n`,
    ).bind(q.id, u.sub).first();
    if (r.deja === 1) throw new HttpError(409, "deja_repondu");
    if (r.n >= REPONSES_PAR_QUESTION) throw new HttpError(409, "reponses_completes");
    const pr = await preuvesDe(ctx, u.sub, p);
    q.preuve = preuvePour(pr, q, index);
    if (!q.preuve) throw new HttpError(403, "pas_y_etre_alle");
    // Réponse signée : son badge, lu à côté du pseudo, ne doit jamais désigner un retour ou un récit publié sans pseudo (sur un
    // spot où il n'y a qu'un retour anonyme, il dirait qu'il est le sien). Preuve tirée des seuls contenus signés, ou de la
    // déclaration ; sinon 409 signer_impossible : l'app propose de répondre sans signer.
    if (signee) {
      q.preuve = preuvePour(pr.signes, q, index);
      if (!q.preuve) throw new HttpError(409, "signer_impossible");
    }
    return q;
  }

  /**
   * Retirer = effacer pour de vrai, avec ses « Merci » et ses signalements ; une question part avec ses réponses (comme dans
   * src/questions.js). Possible même service fermé.
   */
  async function retirer(ctx) {
    if (!(await tablesApports(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !C_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const c = await db.prepare("SELECT spot_id, etat, signe, type FROM apports_spots WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!c) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    await db.batch(effacerApport(db, body.id));
    if ((c.etat === "visible" && c.signe === 1) || c.type === "question") await gardien(db, c.spot_id, ctx.now());
    return json(200, { ok: true });
  }

  /** Clore sa question (§ 7, repris de POST /questions/clore) : plus de réponse, lecture toujours possible. Même service fermé. */
  async function clore(ctx) {
    if (!(await tablesApports(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !C_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const q = await db.prepare("SELECT close_le FROM apports_spots WHERE id = ?1 AND user_id = ?2 AND type = 'question'").bind(body.id, u.sub).first();
    if (!q) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    if (q.close_le === null) await db.prepare("UPDATE apports_spots SET close_le = ?2, maj_le = ?2 WHERE id = ?1").bind(body.id, now).run();
    return json(200, { ok: true });
  }

  /** Une question publiée et ses réponses publiées (§ 7) : la plus récemment publiée d'abord, JAMAIS par « Merci ». */
  async function uneQuestion(ctx) {
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!C_RE.test(id)) throw new HttpError(400, "champ_invalide");
    const cfg = configCommunaute(ctx.env);
    const db = ctx.env.DB;
    if (!(cfg.apports && cfg.questions && (await tablesApports(db)))) return json(200, { ouvert: false, question: null, reponses: [] });
    await limit(ctx, "apports-lire", ctx.ip, [[120, MIN]]);
    const sel = `SELECT c.*, p.pseudo, p.verifie, ${sqlMajeur(await tablesGens(db))} AS majeur FROM apports_spots c LEFT JOIN profils_publics p ON p.user_id = c.user_id`;
    const q = await db.prepare(`${sel} WHERE c.id = ?1 AND c.type = 'question' AND c.etat = 'visible'`).bind(id).first();
    if (!q || (q.etablissement_id && !cfg.etablissements)) throw new HttpError(404, "introuvable");
    if (await spotFerme(db, lieuPreuve(q, indexEtablissements(ctx)).spot)) throw new HttpError(404, "introuvable");
    const u = await o.lecteur(ctx);
    const masques = await o.masquesDe(ctx, u);
    if (!(await o.filtrerMasques(ctx, [q], masques)).length) throw new HttpError(404, "introuvable");
    const { results } = await db.prepare(
      `${sel} WHERE c.question_id = ?1 AND c.type = 'reponse' AND c.etat = 'visible' ORDER BY c.verifie_le DESC, c.id DESC LIMIT ?2`,
    ).bind(id, REPONSES_PAR_QUESTION).all();
    const reps = await o.filtrerMasques(ctx, results, masques);
    let miens = new Set();
    if (u) {
      const ids = [q.id, ...reps.map((x) => x.id)];
      const { results: m } = await db.prepare(`SELECT apport_id FROM apport_mercis WHERE user_id = ?1 AND apport_id IN (${marques(ids.length, 2)})`).bind(u.sub, ...ids).all();
      miens = new Set(m.map((x) => x.apport_id));
    }
    const reponses = [];
    for (const r of reps) reponses.push(await rendu(ctx, r, u, miens));
    return json(200, { ouvert: true, question: await rendu(ctx, q, u, miens, new Map([[q.id, results.length]])), reponses },
      { "cache-control": o.cacheLecture(ctx) });
  }

  /**
   * Questions auxquelles je peux répondre (§ 7) : publiées, non closes, sur les lieux où j'ai une preuve, ni les miennes, ni
   * celles où j'ai déjà répondu, ni celles que la lecture me cache (question signée d'une personne bloquée dans un sens ou
   * dans l'autre, contenu masqué) ; 10 au plus, 30 lectures par jour. Pas de notification poussée : l'app lit cette liste.
   */
  async function aRepondre(ctx) {
    const u = await requireUser(ctx);
    const cfg = configCommunaute(ctx.env);
    const db = ctx.env.DB, now = ctx.now();
    const prive = { "cache-control": "private, no-store" };
    if (!(cfg.apports && cfg.questions && (await tablesApports(db)))) return json(200, { ouvert: false, questions: [] }, prive);
    await limit(ctx, "apports-a-repondre", u.sub, [[A_REPONDRE_LECTURES_JOUR, DAY]]);
    const index = cfg.etablissements ? indexEtablissements(ctx) : {};
    const pr = await preuvesDe(ctx, u.sub, await o.profil(ctx, u.sub));
    // Lieux candidats (la date d'une déclaration se vérifie ensuite, question par question).
    const deRecit = (k) => [...pr.recits].filter((x) => x.startsWith(`${k}:`)).map((x) => x.slice(k.length + 1));
    const declares = pr.declares ?? new Map();
    const spots = new Set([...pr.spots.keys(), ...deRecit("spot"), ...Object.keys(SPOTS_PAYS).filter((s) => declares.has(SPOTS_PAYS[s]))]);
    const pays = new Set([...pr.pays.keys(), ...deRecit("pays"), ...declares.keys()]);
    const zones = new Set([...pr.zones.keys(), ...deRecit("zone"), ...LIEUX.zones.filter((z) => declares.has(z.pays)).map((z) => z.id)]);
    const etabs = Object.keys(index).filter((k) => L_RE.test(k) && spots.has(etablissementDe(index, k)?.spot));
    if (!spots.size && !pays.size && !zones.size) return json(200, { ouvert: true, questions: [] }, prive);
    // Listes passées en JSON (json_each) : jamais plus de 100 paramètres liés (limite de D1).
    const { results } = await db.prepare(
      `SELECT c.*, p.pseudo, p.verifie, ${sqlMajeur(await tablesGens(db))} AS majeur FROM apports_spots c LEFT JOIN profils_publics p ON p.user_id = c.user_id
       WHERE c.type = 'question' AND c.etat = 'visible' AND c.user_id <> ?1 AND c.close_le IS NULL AND c.cree_le >= ?2
         AND (c.spot_id IN (SELECT value FROM json_each(?3)) OR c.pays IN (SELECT value FROM json_each(?4))
           OR c.zone IN (SELECT value FROM json_each(?5)) OR c.etablissement_id IN (SELECT value FROM json_each(?6)))
         AND NOT EXISTS (SELECT 1 FROM apports_spots r WHERE r.question_id = c.id AND r.user_id = ?1)
         AND (SELECT COUNT(*) FROM apports_spots r WHERE r.question_id = c.id AND r.etat IN ('attente','visible')) < ?7
       ORDER BY c.verifie_le DESC, c.id DESC LIMIT 100`,
    ).bind(u.sub, now - QUESTION_CLOSE_MS, JSON.stringify([...spots]), JSON.stringify([...pays]), JSON.stringify([...zones]), JSON.stringify(etabs),
      REPONSES_PAR_QUESTION).all();
    const masques = await o.masquesDe(ctx, u);
    const spotsFermes = new Set((await db.prepare("SELECT spot_id FROM spots_sans_retours LIMIT 2000").all()).results.map((x) => x.spot_id));
    const retenues = [];
    for (const q of results) {
      if (retenues.length >= A_REPONDRE_MAX) break;
      const preuve = preuvePour(pr, q, index);
      // Même règle que la lecture : une question non signée n'est cachée que par « Masquer ce mot » (§ 3.2).
      if (!preuve || spotsFermes.has(lieuPreuve(q, index).spot) || !(await o.filtrerMasques(ctx, [q], masques)).length) continue;
      retenues.push({ q, preuve });
    }
    const nRep = await compterReponses(db, retenues.map((x) => x.q.id));
    const questions = [];
    for (const { q, preuve } of retenues) questions.push({ ...(await rendu(ctx, q, u, new Set(), nRep)), preuve });
    return json(200, { ouvert: true, questions }, prive);
  }

  // ---------- merci, signaler ----------
  async function merci(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.apport !== "string" || !C_RE.test(body.apport)) throw new HttpError(400, "champ_invalide");
    if (!absent(body.merci) && typeof body.merci !== "boolean") throw new HttpError(400, "champ_invalide");
    const oui = body.merci !== false;
    const db = ctx.env.DB;
    // Une réponse se remercie tant que sa question est publiée.
    const c = await db.prepare(
      `SELECT c.user_id, c.spot_id, c.type, q.etat AS q_etat FROM apports_spots c LEFT JOIN apports_spots q ON q.id = c.question_id
       WHERE c.id = ?1 AND c.etat = 'visible'`,
    ).bind(body.apport).first();
    if (!c || (c.type === "reponse" && c.q_etat !== "visible")) throw new HttpError(404, "introuvable");
    if (c.user_id === u.sub) throw new HttpError(403, "propre_apport");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "retours-merci", u.sub, [[100, DAY]]); // compteur commun avec les « Merci » des retours
    await t.ensureAccount(ctx, u.sub);
    if (oui) await db.prepare("INSERT INTO apport_mercis (apport_id, user_id, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(body.apport, u.sub, ctx.now()).run();
    else await db.prepare("DELETE FROM apport_mercis WHERE apport_id = ?1 AND user_id = ?2").bind(body.apport, u.sub).run();
    // Gardien du spot : les « Merci » des contenus signés et visibles d'un spot comptent comme ceux des retours (le nombre
    // reste en base, jamais rendu : § 2.5).
    await gardien(db, c.spot_id, ctx.now());
    return json(200, { ok: true, merci: oui });
  }

  async function signaler(ctx) {
    await ouvert(ctx);
    const u = await t.optionalUser(ctx);
    const body = await o.lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    const cible = body.apport;
    if (typeof cible !== "string" || !C_RE.test(cible) || !MOTIFS.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    const discret = body.motif === "discret";
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    const db = ctx.env.DB, now = ctx.now();
    const c = await db.prepare("SELECT id, user_id, type, etat, spot_id, cree_le FROM apports_spots WHERE id = ?1").bind(cible).first();
    if (!c || (c.etat !== "visible" && c.etat !== "masque")) throw new HttpError(404, "introuvable");
    // « Ce coin devrait rester discret » : bon plan, récit ou réponse publiés seulement.
    if (discret && !TYPES_DISCRET.includes(c.type)) throw new HttpError(400, "champ_invalide");
    if (u && c.user_id === u.sub) throw new HttpError(403, "propre_apport");
    if (discret && u) await limit(ctx, "apports-discret", u.sub, [[DISCRET_PAR_JOUR, DAY]]);
    const { n, accuse } = await o.signalerContenu(ctx, { type: "apport", id: cible, u, motif: body.motif, precision, illegal });
    // Masquage automatique : 3 comptes différents. Un signalement sans compte, ou « discret », ne masque jamais.
    if (n >= 3 && c.etat === "visible") {
      await db.batch([
        db.prepare("UPDATE apports_spots SET etat = 'masque', motif = 'signalements', maj_le = ?2 WHERE id = ?1").bind(cible, now),
        db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_masque', 'signalements', ?2)").bind(cible, now),
        exposePour(db, c.user_id, { type: "apport", cibleId: c.id, spot: c.spot_id, decision: "mise_en_retrait", motif: "signalements", automatique: "decision",
          signalements: n, dateContenu: c.cree_le, now }),
      ]);
      logEvent({ evt: "apports", reason: "auto_masque" });
      await gardien(db, c.spot_id, now);
    }
    // Lieu fragile : à 2 signaleurs FIABLES différents, retour en relecture (« En relecture » pour l'auteur, aucune faute, aucun
    // exposé). Un signaleur qui n'est pas fiable est enregistré et lu par le fondateur, sans effet automatique.
    if (discret && u && c.etat === "visible") {
      const { k } = await db.prepare(
        `SELECT COUNT(DISTINCT s.auteur) AS k FROM signalements_contenus s WHERE s.cible_type = 'apport' AND s.cible_id = ?1 AND s.motif = 'discret'
           AND s.ouvert = 1 AND s.avec_compte = 1 AND ${sqlFiable("s.auteur", "?2")}`,
      ).bind(cible, now).first();
      if (k >= DISCRET_SEUIL) {
        await db.batch([
          db.prepare("UPDATE apports_spots SET etat = 'attente', motif = 'discret', maj_le = ?2 WHERE id = ?1 AND etat = 'visible'").bind(cible, now),
          db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_discret', 'discret', ?2)").bind(cible, now),
        ]);
        logEvent({ evt: "apports", reason: "auto_discret" });
        await gardien(db, c.spot_id, now);
      }
    }
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  async function miens(ctx) {
    if (!(await tablesApports(ctx.env.DB))) return json(200, { ouvert: false, apports: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "apports-miens", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB, now = ctx.now();
    // Mes questions : réponses publiées, et celles publiées depuis ma dernière lecture (« nouvelles », pastille de l'app).
    const lu = "COALESCE(json_extract(c.controle, '$.lu'), 0)";
    const { results } = await db.prepare(
      `SELECT c.*, EXISTS (SELECT 1 FROM apport_mercis m WHERE m.apport_id = c.id) AS aide,
              CASE WHEN c.type = 'question' THEN (SELECT COUNT(*) FROM apports_spots r WHERE r.question_id = c.id AND r.etat = 'visible') END AS rep_visibles,
              CASE WHEN c.type = 'question' THEN (SELECT COUNT(*) FROM apports_spots r WHERE r.question_id = c.id AND r.etat = 'visible'
                AND r.verifie_le > ${lu} AND r.verifie_le <= ?2) END AS rep_nouvelles
       FROM apports_spots c WHERE c.user_id = ?1 ORDER BY c.cree_le DESC LIMIT 200`,
    ).bind(u.sub, now).all();
    // Lues : « nouvelles » revient à 0 à la prochaine lecture.
    const lues = results.filter((c) => c.rep_nouvelles > 0).map((c) => c.id);
    if (lues.length) {
      await db.prepare(`UPDATE apports_spots SET controle = json_set(COALESCE(controle, '{}'), '$.lu', ?2)
        WHERE user_id = ?1 AND type = 'question' AND id IN (SELECT value FROM json_each(?3))`).bind(u.sub, now, JSON.stringify(lues)).run();
    }
    return json(200, {
      ouvert: configCommunaute(ctx.env).apports,
      // « attente » avec le motif « discret » : l'app affiche « En relecture », jamais « Retiré ».
      apports: results.map((c) => ({ id: c.id, spot: c.spot_id, lieu: lieuRendu(c), type: c.type, rubrique: c.rubrique, nature: c.nature, origine: c.origine,
        sujet: c.sujet, vise: c.vise, vecu: c.vecu, langue: c.langue, texte: c.texte, signe: c.signe === 1, etat: c.etat, motif: c.motif, aide: c.aide === 1,
        creeLe: c.cree_le, verifieLe: c.verifie_le === null ? null : jour(c.verifie_le),
        ...(c.type === "question" ? { close: estClose(c, now), reponses: { visibles: c.rep_visibles, nouvelles: c.rep_nouvelles } } : {}),
        ...(c.type === "reponse" ? { question: c.question_id, preuve: preuveDe(c) } : {}) })),
    }, { "cache-control": "private, no-store" });
  }

  return {
    "GET /api/v1/apports/etat": ["apports_etat", etat, { csrf: false }],
    "GET /api/v1/apports": ["apports_lire", lire, { csrf: false }],
    "POST /api/v1/apports": ["apports_proposer", proposer],
    "POST /api/v1/apports/retirer": ["apports_retirer", retirer],
    "POST /api/v1/apports/merci": ["apports_merci", merci],
    "POST /api/v1/apports/signaler": ["apports_signaler", signaler],
    "GET /api/v1/apports/miens": ["apports_miens", miens, { csrf: false }],
    // Questions et réponses à ceux qui y étaient (§ 7, lot d).
    "POST /api/v1/apports/clore": ["apports_clore", clore],
    "GET /api/v1/apports/question": ["apports_question", uneQuestion, { csrf: false }],
    "GET /api/v1/apports/a-repondre": ["apports_a_repondre", aRepondre, { csrf: false }],
  };
}

/** Effacement complet d'un apport (« Merci », signalements) ; une question part avec ses réponses, leurs « Merci » et signalements. */
export function effacerApport(db, id) {
  const reponses = "SELECT id FROM apports_spots WHERE question_id = ?1";
  return [
    db.prepare(`DELETE FROM apport_mercis WHERE apport_id IN (${reponses})`).bind(id),
    db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id IN (${reponses})`).bind(id),
    db.prepare("DELETE FROM apports_spots WHERE question_id = ?1").bind(id),
    db.prepare("DELETE FROM apport_mercis WHERE apport_id = ?1").bind(id),
    db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id = ?1").bind(id),
    db.prepare("DELETE FROM apports_spots WHERE id = ?1").bind(id),
  ];
}

/**
 * Clé de comparaison d'un texte (colonne texte_norme, 200 caractères au plus) : sa forme normalisée entière si elle est
 * courte ; sinon son début suivi d'une empreinte de TOUTE la forme normalisée, pour que deux longs textes qui commencent
 * pareil ne passent pas pour le même. Un texte que la normalisation vide presque (thaï, japonais…) est comparé par
 * l'empreinte de sa forme en minuscules : sinon tous ces textes passeraient pour le même.
 */
export async function cleDoublon(texte) {
  let n = normaliser(texte);
  const empreinte = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).subarray(0, 16)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  if (n.length * 2 < String(texte).replace(/\s+/g, "").length) n = `${n.slice(0, 100)}#${await empreinte(String(texte).toLowerCase().replace(/\s+/g, " ").trim())}`;
  if (n.length <= 200) return n;
  return `${n.slice(0, 150)}#${await empreinte(n)}`;
}

/** Suppression du compte : instructions du MÊME lot que l'effacement du compte. Vide sans les migrations 0007 et 0009. */
export async function instructionsSuppressionApports(db, sub) {
  if (!(await tablesApports(db))) return [];
  const p = (sql) => db.prepare(sql).bind(sub);
  // Ses contenus, et les réponses des autres à ses questions (elles partent avec la question, comme dans src/questions.js).
  const siens = "SELECT id FROM apports_spots WHERE user_id = ?1 OR question_id IN (SELECT id FROM apports_spots WHERE user_id = ?1)";
  return [
    p(`DELETE FROM apport_mercis WHERE user_id = ?1 OR apport_id IN (${siens})`),
    p(`DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id IN (${siens})`),
    p("DELETE FROM apports_spots WHERE question_id IN (SELECT id FROM apports_spots WHERE user_id = ?1)"),
    p("DELETE FROM apports_spots WHERE user_id = ?1"),
  ];
}

/**
 * Tâche de nuit : contenu sans décision après 30 jours refusé (« delai », avec son exposé des motifs ; un contenu repassé
 * « discret » compte depuis son retour en attente) ; contenus refusés ou masqués effacés 12 mois après leur dernière
 * décision ; signalements traités effacés après 12 mois. Un contenu visible reste, avec sa date de vérification.
 */
export async function nuitApports(db, now) {
  if (!(await tablesApports(db))) return [];
  const vieux = "SELECT id FROM apports_spots WHERE etat IN ('refuse','masque') AND maj_le < ?1";
  const enRetard = `etat = 'attente' AND ${arrivee()} < ?1`;
  return [
    // Exposé des motifs (DSA art. 17) des refus pour délai, AVANT le changement d'état (même lot).
    exposesSelect(db, `SELECT user_id, id AS cible_id, spot_id FROM apports_spots WHERE ${enRetard}`, [now - DELAI_RELECTURE_MS],
      { type: "apport", decision: "refus", motif: "delai", automatique: "decision", now }),
    // Une question effacée emporte ses réponses (et leurs « Merci » et signalements).
    db.prepare(`DELETE FROM apport_mercis WHERE apport_id IN (${vieux}) OR apport_id IN (SELECT id FROM apports_spots WHERE question_id IN (${vieux}))`).bind(now - EFFACE_APRES_MS),
    db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND (cible_id IN (${vieux})
      OR cible_id IN (SELECT id FROM apports_spots WHERE question_id IN (${vieux})))`).bind(now - EFFACE_APRES_MS),
    db.prepare(`DELETE FROM apports_spots WHERE question_id IN (${vieux})`).bind(now - EFFACE_APRES_MS),
    db.prepare("DELETE FROM apports_spots WHERE etat IN ('refuse','masque') AND maj_le < ?1").bind(now - EFFACE_APRES_MS),
    // Un contenu visible reste en ligne, mais pas les signalements déjà traités qui le visaient (identité du signaleur, précision).
    db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND ouvert = 0 AND cree_le < ?1").bind(now - EFFACE_APRES_MS),
    db.prepare(`INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM apports_spots WHERE ${enRetard}`).bind(now - DELAI_RELECTURE_MS, now),
    db.prepare(`UPDATE apports_spots SET etat = 'refuse', motif = 'delai', maj_le = ?2 WHERE ${enRetard}`).bind(now - DELAI_RELECTURE_MS, now),
  ];
}

/** Export : ce que la personne a écrit ou donné ici (seulement les l_… des établissements, aucune donnée d'OpenStreetMap). */
export async function exportApports(db, sub) {
  if (!(await tablesApports(db))) return null;
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const { results: c } = await db.prepare("SELECT * FROM apports_spots WHERE user_id = ?1 ORDER BY cree_le, id").bind(sub).all();
  const { results: m } = await db.prepare("SELECT apport_id, cree_le FROM apport_mercis WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    apports: c.map((x) => ({ id: x.id, spot: x.spot_id, lieu: lieuRendu(x), type: x.type, rubrique: x.rubrique, nature: x.nature, origine: x.origine,
      sujet: x.sujet, vise: x.vise, vecu: x.vecu, langue: x.langue, sansLienLe: iso(x.sans_lien_le), texte: x.texte, signe: x.signe === 1,
      etat: x.etat, motif: x.motif, le: iso(x.cree_le), verifieLe: iso(x.verifie_le),
      ...(x.type === "question" ? { closeLe: iso(x.close_le) } : {}),
      ...(x.type === "reponse" ? { question: x.question_id, preuve: preuveDe(x) } : {}) })),
    mercisDonnes: m.map((x) => ({ apport: x.apport_id, le: iso(x.cree_le) })),
  };
}

// ---------- modération (le fondateur seul ; branchée par src/communaute-moderation.js) ----------
/**
 * Contenus à relire, ou signalés, dans l'ordre du § 2.4 (point 8) : relecture renforcée, relecture « commerce » et
 * signalements ouverts d'abord, puis l'ordre d'arrivée (un contenu repassé « discret » à la date de son retour en attente) ;
 * comptes restreints en dernier. Liste vide sans les migrations 0007 et 0009.
 */
export async function fileApports(db, index = {}) {
  if (!(await tablesApports(db))) return [];
  const signale = "(SELECT COUNT(*) FROM signalements_contenus s WHERE s.cible_type = 'apport' AND s.cible_id = x.id AND s.ouvert = 1)";
  const { results } = await db.prepare(
    `SELECT x.*, ${signale} AS signale, ${arrivee("x.")} AS arrivee, (SELECT q.texte FROM apports_spots q WHERE q.id = x.question_id) AS q_texte,
            (SELECT p.restreint_le IS NOT NULL FROM profils_publics p WHERE p.user_id = x.user_id) AS restreint FROM apports_spots x
     WHERE x.etat = 'attente' OR (x.etat IN ('visible','masque') AND ${signale} > 0) ORDER BY restreint, arrivee LIMIT 200`,
  ).all();
  const lignes = results.map((x) => {
    const relecture = x.etat === "attente" ? relectureDe(x, index) : "normale";
    const f = filtrerConseil(x.texte, { max: 1000 });
    const etiquettes = [...(f.etiquettes ?? []), ...etiquettesGens(x.texte)];
    if (x.vise === "commerce" || commercial(index, x.etablissement_id)) etiquettes.push("commerce");
    if (relecture === "renforcee") etiquettes.push("renforcee");
    if (x.etat === "attente" && x.motif === "discret") etiquettes.push("discret");
    if (x.langue && !LANGUES_FILTREES.includes(x.langue)) etiquettes.push("langue_non_filtree");
    const rang = x.restreint === 1 ? 2 : relecture !== "normale" || x.signale > 0 ? 0 : 1;
    // « restreint » : l'auteur ne peut plus publier. Jamais son identifiant.
    return { rang, item: { id: x.id, spot: x.spot_id, lieu: lieuRendu(x), type: x.type, rubrique: x.rubrique, nature: x.nature, sujet: x.sujet, origine: x.origine,
      vise: x.vise, vecu: x.vecu, langue: x.langue, texte: x.texte, etat: x.etat, motif: x.motif, relecture, controles: CONTROLES[relecture],
      etiquettes, signale: x.signale, restreint: x.restreint === 1, creeLe: x.cree_le,
      // Une réponse : la question à laquelle elle répond, et sa preuve (« récit publié » ou « dit y être allé·e »).
      ...(x.type === "reponse" ? { question: x.question_id, questionTexte: x.q_texte, preuve: preuveDe(x) } : {}) } };
  });
  return lignes.sort((a, b) => a.rang - b.rang).slice(0, 50).map((l) => l.item);
}
export async function aModererApports(db) {
  if (!(await tablesApports(db))) return 0;
  return (await db.prepare("SELECT COUNT(*) AS n FROM apports_spots WHERE etat = 'attente'").first())?.n ?? 0;
}
