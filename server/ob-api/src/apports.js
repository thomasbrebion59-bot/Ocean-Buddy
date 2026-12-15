// D. Apports des membres (APPORTS-CONTRAT.md), élargis au contenu des gens (GENS-CONTRAT.md § 2) : informations et commentaires
// sur une fiche, bons plans, pièges, coutumes et récits, rattachés à un spot, un pays, une zone ou (plus tard) un établissement.
// Fermé par défaut : APPORTS_OUVERTS = "1" et RETOURS_OUVERTS = "1" (info, commentaire), GENS_CONTENUS_OUVERTS = "1" en plus
// (bon_plan, piege, coutume, recit), ETABLISSEMENTS_OUVERTS = "1" en plus (cible « etablissement ») ; migrations 0003 à 0009.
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
//   - hors du connecteur MCP (src/mcp.js ne lit pas ces tables : tests).

import LIEUX from "./lieux-index.js";
import { spotConnu } from "./retours.js";
import { filtrerConseil, normaliser, etiquettesGens } from "./retours-filtre.js";
import { tablesMotifs, exposePour, exposesSelect } from "./motifs.js";
import { AGE_RELATION, tablesGens, sqlMajeur, signeRendu, delaiTraitement } from "./age.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, entier, idRe, marques, MIN, HOUR, DAY, AGE_MIN, SPOT_RE,
  MOTIFS_CONTENU, sqlFiable } from "./communaute.js";

export const APPORT_MAX = 500;
export const TYPES_APPORT = ["info", "commentaire"];                   // APPORTS_OUVERTS
export const TYPES_GENS = ["bon_plan", "piege", "coutume", "recit"];   // GENS_CONTENUS_OUVERTS
export const TYPES_QUESTIONS = ["question", "reponse"];               // lot d (QUESTIONS_OUVERTES, nouveau sens) : fermés ici
export const TYPES = [...TYPES_APPORT, ...TYPES_GENS, ...TYPES_QUESTIONS];
export const RUBRIQUES = ["acces", "parking", "dangers", "periode", "materiel", "sur_place", "niveau", "autre"];
export const NATURES = ["ajout", "correction"];
export const ORIGINES = ["jy_etais", "local", "pro", "lu"];
export const SUJETS = {
  bon_plan: ["manger", "dormir", "louer", "ecole", "transport", "coin", "autre"],
  piege: ["arnaque", "securite", "sante", "transport", "manger", "dormir", "louer", "ecole", "administratif", "autre"],
  coutume: ["politesse", "tenue", "religion", "pourboire", "langue", "fete", "autre"],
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
/** Langue d'origine du texte (ISO 639-1), liste fermée de 30 ; jamais traduite par le serveur. */
export const LANGUES = ["fr", "en", "es", "pt", "de", "it", "nl", "ca", "eu", "id", "th", "ja", "ko", "zh", "ar", "he", "tr", "el", "pl", "sv",
  "da", "no", "fi", "ru", "cs", "hu", "ro", "hr", "vi", "tl"];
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
const C_RE = idRe("c"), L_RE = idRe("l");
const PAYS_RE = /^[A-Z]{2}$/, ZONE_RE = /^[a-z]{2}-[a-z0-9-]{1,77}$/, VECU_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MOTIFS = [...MOTIFS_CONTENU.filter((m) => m !== "local"), "discret"];
const CLES_LIEU = ["spot", "pays", "zone", "etablissement"];
const COLONNE = { spot: "spot_id", pays: "pays", zone: "zone", etablissement: "etablissement_id" };
const PAYS = new Map(LIEUX.pays.map((p) => [p.iso, p.nom]));
const ZONES = new Map(LIEUX.zones.map((z) => [z.id, z.pays]));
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

/** Types ouverts selon les interrupteurs (question et réponse viennent au lot d). */
function typeOuvert(cfg, type) {
  if (TYPES_APPORT.includes(type)) return cfg.apports;
  if (TYPES_GENS.includes(type)) return cfg.gens;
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
    const apports = [];
    for (const c of visibles) apports.push(await rendu(ctx, c, u, miens));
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
  async function rendu(ctx, c, u, miens) {
    // § 3.1 : pseudo seulement si l'auteur a répondu « 18 ans et plus » et que sa mise en relation n'est pas suspendue.
    const signe = signeRendu(c);
    const date = mois;
    const rc = lireJson(c.reponse_concernee);
    return {
      id: c.id, type: c.type, rubrique: c.rubrique, nature: c.nature, sujet: c.sujet, origine: c.origine, vise: c.vise,
      lieu: lieuRendu(c), langue: c.langue, texte: c.texte, vecu: c.vecu,
      auteur: { h: await o.empreinte(ctx, c.user_id, c.id, signe), pseudo: signe ? c.pseudo : null, verifie: signe && c.verifie === 1, origine: c.origine },
      date: date(c.cree_le), verifieLe: date(c.verifie_le),
      reponseConcernee: rc ? { qui: rc.qui, texte: rc.texte, le: mois(rc.le), ...(rc.etablissement ? { etablissement: rc.etablissement } : {}) } : null,
      monMerci: miens.has(c.id), mien: !!u && c.user_id === u.sub,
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
    const lieu = rattachement(body, cfg, ctx, 400);
    if (!RATTACHEMENTS[type].includes(lieu.type)) throw new HttpError(400, "champ_invalide");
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
      } else {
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
    if (!absent(body.question)) throw new HttpError(400, "champ_invalide"); // réponses : lot d
    // « Je n'ai aucun lien avec cet établissement » : exigée pour un commerce visé ou un établissement ; true = autopromotion.
    const lienRequis = vise === "commerce" || lieu.type === "etablissement";
    if (!absent(body.lien) && typeof body.lien !== "boolean") throw new HttpError(400, "champ_invalide");
    if (body.lien === true) throw new HttpError(403, "autopromotion");
    if (lienRequis && body.lien !== false) throw new HttpError(400, "lien_requis");
    if (!lienRequis && !absent(body.lien)) throw new HttpError(400, "champ_invalide");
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
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id, etat: deja.etat, relecture: relectureDe(deja, index) });
    }
    if (await spotFerme(db, lieu.spot)) throw new HttpError(403, "spot_ferme");
    const ici = "spot_id IS ?2 AND pays IS ?3 AND zone IS ?4 AND etablissement_id IS ?5";
    const miens = await db.prepare(
      `SELECT SUM(CASE WHEN etat = 'attente' AND ${HORS_DISCRET} THEN 1 ELSE 0 END) AS attente,
              SUM(CASE WHEN ${ici} AND texte_norme = ?6 AND etat IN ('attente','visible') THEN 1 ELSE 0 END) AS ici,
              SUM(CASE WHEN NOT (${ici}) AND texte_norme = ?6 THEN 1 ELSE 0 END) AS ailleurs
       FROM apports_spots WHERE user_id = ?1`,
    ).bind(u.sub, lieu.cols.spot_id, lieu.cols.pays, lieu.cols.zone, lieu.cols.etablissement_id, norme).first();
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
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "apports-proposer", u.sub, [[APPORTS_PAR_JOUR, DAY]]);
    const b = await guardCall(ctx.env, `day:apports:${jour(now)}`, "/budget", { limit: cfg.apportsBudget });
    if (!b.ok) {
      logEvent({ evt: "apports", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "apports_pleins");
    }
    const ligne = { type, vise, sujet, texte: f.texte, etablissement_id: lieu.cols.etablissement_id };
    try {
      await db.prepare(
        `INSERT INTO apports_spots (id, spot_id, pays, zone, etablissement_id, user_id, type, rubrique, nature, origine, sujet, vise, vecu, langue,
           sans_lien_le, texte, texte_norme, signe, etat, cree_le, maj_le)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, 'attente', ?19, ?19)`,
      ).bind(id, lieu.cols.spot_id, lieu.cols.pays, lieu.cols.zone, lieu.cols.etablissement_id, u.sub, type, rubrique, nature, origine, sujet, vise, vecu,
        // Signer est réservé aux 18 ans et plus (§ 3.1) : sans « oui » à la question d'âge, enregistré non signé.
        body.langue, lienRequis ? now : null, f.texte, norme, signe === true && p.majeur_confirme_le ? 1 : 0, now).run();
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    const relecture = relectureDe(ligne, index);
    logEvent({ evt: "apports", status: 201, reason: `attente_${relecture}` });
    return json(201, { id, etat: "attente", relecture });
  }

  /** Retirer = effacer pour de vrai, avec ses « Merci » et ses signalements. Possible même service fermé. */
  async function retirer(ctx) {
    if (!(await tablesApports(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !C_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const c = await db.prepare("SELECT spot_id, etat, signe FROM apports_spots WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!c) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    await db.batch(effacerApport(db, body.id));
    if (c.etat === "visible" && c.signe === 1) await gardien(db, c.spot_id, ctx.now());
    return json(200, { ok: true });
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
    const c = await db.prepare("SELECT user_id, spot_id FROM apports_spots WHERE id = ?1 AND etat = 'visible'").bind(body.apport).first();
    if (!c) throw new HttpError(404, "introuvable");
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
    const { results } = await ctx.env.DB.prepare(
      `SELECT c.*, EXISTS (SELECT 1 FROM apport_mercis m WHERE m.apport_id = c.id) AS aide FROM apports_spots c WHERE c.user_id = ?1 ORDER BY c.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    return json(200, {
      ouvert: configCommunaute(ctx.env).apports,
      // « attente » avec le motif « discret » : l'app affiche « En relecture », jamais « Retiré ».
      apports: results.map((c) => ({ id: c.id, spot: c.spot_id, lieu: lieuRendu(c), type: c.type, rubrique: c.rubrique, nature: c.nature, origine: c.origine,
        sujet: c.sujet, vise: c.vise, vecu: c.vecu, langue: c.langue, texte: c.texte, signe: c.signe === 1, etat: c.etat, motif: c.motif, aide: c.aide === 1,
        creeLe: c.cree_le, verifieLe: c.verifie_le === null ? null : jour(c.verifie_le) })),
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
  };
}

/** Effacement complet d'un apport (« Merci », signalements). */
export function effacerApport(db, id) {
  return [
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
  return [
    p("DELETE FROM apport_mercis WHERE user_id = ?1 OR apport_id IN (SELECT id FROM apports_spots WHERE user_id = ?1)"),
    p("DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id IN (SELECT id FROM apports_spots WHERE user_id = ?1)"),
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
    db.prepare(`DELETE FROM apport_mercis WHERE apport_id IN (${vieux})`).bind(now - EFFACE_APRES_MS),
    db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id IN (${vieux})`).bind(now - EFFACE_APRES_MS),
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
      etat: x.etat, motif: x.motif, le: iso(x.cree_le), verifieLe: iso(x.verifie_le) })),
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
    `SELECT x.*, ${signale} AS signale, ${arrivee("x.")} AS arrivee,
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
      etiquettes, signale: x.signale, restreint: x.restreint === 1, creeLe: x.cree_le } };
  });
  return lignes.sort((a, b) => a.rang - b.rang).slice(0, 50).map((l) => l.item);
}
export async function aModererApports(db) {
  if (!(await tablesApports(db))) return 0;
  return (await db.prepare("SELECT COUNT(*) AS n FROM apports_spots WHERE etat = 'attente'").first())?.n ?? 0;
}
