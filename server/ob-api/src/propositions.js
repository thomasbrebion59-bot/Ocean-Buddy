// E. « Proposer un spot » (PROPOSITIONS-CONTRAT.md) : un membre signale un spot qui manque au catalogue ; l'équipe relit.
// Fermé par défaut : PROPOSITIONS_OUVERTES = "1" et RETOURS_OUVERTS = "1", migrations 0003 à 0008 appliquées.
//
// Règles tenues ici :
//   - une proposition n'est JAMAIS publique : aucune route de lecture publique, aucune liste, aucune recherche ; seul son
//     auteur la relit (« Mes propositions ») et le fondateur la juge ;
//   - elle n'entre JAMAIS seule dans le catalogue (data/catalog.json est construit à la main, sourcé) : une proposition
//     « retenue » sert seulement à préparer une vraie fiche (GET /propositions/retenues, fondateur seul, sans auteur) ;
//   - position facultative, arrondie à 3 décimales (un secteur, jamais un point précis) ; à moins de 3 km d'un spot du
//     catalogue, l'envoi n'est fait qu'après confirmation du membre (« Ce spot existe peut-être déjà ») ;
//   - textes filtrés comme les apports : pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé ;
//   - jamais de user_id, d'e-mail ni d'IP dans une réponse ; tout part avec le compte ;
//   - hors du connecteur MCP (src/mcp.js ne lit pas cette table : test tests/ob-api-propositions.test.mjs).

import POSITIONS from "./spots-positions.js";
import { distanceM } from "./pepites-zone.js";
import { filtrerConseil, normaliser } from "./retours-filtre.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, idRe, HOUR, DAY, AGE_MIN } from "./communaute.js";

export const NOM_MIN = 2, NOM_MAX = 80, PAYS_MIN = 2, PAYS_MAX = 60, LIEU_MIN = 2, LIEU_MAX = 80, DESCRIPTION_MIN = 10, DESCRIPTION_MAX = 500;
// Les activités du catalogue (scripts/build-ai-catalog.cjs, allowedSports), dans l'ordre du profil public.
export const ACTIVITES = ["surf", "bodyboard", "windsurf", "kitesurf", "plongee", "snorkeling", "baignade", "kayak", "paddle"];
export const NIVEAUX = ["debutant", "intermediaire", "expert"];
export const ORIGINES = ["jy_etais", "local", "pro", "lu"]; // la liste des apports
export const ETATS = ["attente", "retenue", "refusee", "retiree"];
export const MOTIFS_REFUS = ["deja_catalogue", "imprecis", "lieu_interdit", "hors_sujet", "autre"];
export const PROPOSITIONS_PAR_JOUR = 3;
export const PROPOSITIONS_EN_ATTENTE_MAX = 10;
export const RAYON_PROCHE_M = 3000;
export const DECIMALES = 3;
export const DELAI_RELECTURE_MS = 60 * DAY; // sans décision : refusée « sans_reponse »
export const EFFACE_APRES_MS = 365 * DAY;   // refusées et retirées : gardées 12 mois (l'auteur lit le motif), puis effacées
export const N_RE = idRe("n");
export const ACTIONS_PROPOSITIONS = ["retenir_proposition", "refuser_proposition"];

/** Les tables de la migration 0008 existent-elles (et donc 0003 à 0007) ? Sinon le service reste fermé. */
const vues = new WeakMap();
export async function tablesPropositions(db) {
  if (vues.get(db) === true) return true;
  try {
    if (!(await tablesCommunaute(db))) return false;
    const t = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'propositions_spots'").first();
    // journal_moderation reconstruit par 0008 : sinon une décision serait refusée par la base.
    const j = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'journal_moderation'").first();
    const ok = t?.n === 1 && /'retenir_proposition'/.test(j?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

/** Clé de doublon d'un nom ou d'un pays : forme normalisée (sans accents ni ponctuation), ou le texte en minuscules
 *  pour une écriture que la normalisation viderait (arabe, japonais…). */
function cle(texte) {
  const n = normaliser(texte);
  return (n || String(texte).toLowerCase().replace(/\s+/g, " ").trim()).slice(0, 200);
}
const arrondi = (x) => { const v = Math.round(x * 10 ** DECIMALES) / 10 ** DECIMALES; return Object.is(v, -0) ? 0 : v; };
const nomCatalogue = (id) => POSITIONS[id][2];

/**
 * Spot du catalogue le plus proche (moins de 3 km), ou du même nom : { id, nom } ou null.
 * Les positions et noms du catalogue sont publics (spots-positions.js est tiré de data/catalog.json).
 */
export function spotProche(nom, lat, lon) {
  if (lat !== null && lon !== null) {
    let best = null, d = Infinity;
    for (const id of Object.keys(POSITIONS)) {
      const [la, lo] = POSITIONS[id];
      const x = distanceM(lat, lon, la, lo);
      if (x < d) { d = x; best = id; }
    }
    if (best && d <= RAYON_PROCHE_M) return { id: best, nom: nomCatalogue(best) };
  }
  const n = normaliser(nom);
  if (n.length >= 4) for (const id of Object.keys(POSITIONS)) if (normaliser(nomCatalogue(id)) === n) return { id, nom: nomCatalogue(id) };
  return null;
}

/** Lecture et contrôle du corps de POST /propositions. Lève HttpError. */
function lireProposition(body, HttpError, logEvent) {
  const { id } = body;
  if (typeof id !== "string" || !N_RE.test(id)) throw new HttpError(400, "champ_invalide");
  if (!absent(body.confirme) && typeof body.confirme !== "boolean") throw new HttpError(400, "champ_invalide");
  // Activités : liste fermée, au moins une, sans doublon ; rangées dans l'ordre du contrat.
  const a = body.activites;
  if (!Array.isArray(a) || a.length < 1 || a.length > ACTIVITES.length || a.some((x) => !ACTIVITES.includes(x)) || new Set(a).size !== a.length) {
    throw new HttpError(400, "champ_invalide");
  }
  const activites = ACTIVITES.filter((x) => a.includes(x));
  if (!absent(body.niveau) && !NIVEAUX.includes(body.niveau)) throw new HttpError(400, "champ_invalide");
  if (!ORIGINES.includes(body.origine)) throw new HttpError(400, "champ_invalide");
  // Position : les deux nombres, ou rien ; arrondie AVANT tout usage (jamais gardée plus précise).
  let lat = null, lon = null;
  if (!absent(body.position)) {
    const p = body.position;
    if (typeof p !== "object" || Array.isArray(p) || typeof p.lat !== "number" || typeof p.lon !== "number" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)
      || p.lat < -90 || p.lat > 90 || p.lon < -180 || p.lon > 180) throw new HttpError(400, "champ_invalide");
    lat = arrondi(p.lat); lon = arrondi(p.lon);
  }
  // Textes : nom, pays, lieu (facultatif), description ; même filtre que les apports, champ par champ.
  const texte = (champ, min, max, facultatif = false) => {
    const brut = body[champ];
    if (facultatif && (absent(brut) || (typeof brut === "string" && !brut.trim()))) return null;
    const f = filtrerConseil(brut, { min, max });
    if (!f.ok || !f.texte) {
      const raison = f.ok ? "longueur" : f.raison;
      logEvent({ evt: "propositions", status: 422, reason: `${champ}_${raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison, champ });
    }
    return f.texte;
  };
  const nom = texte("nom", NOM_MIN, NOM_MAX);
  const pays = texte("pays", PAYS_MIN, PAYS_MAX);
  const lieu = texte("lieu", LIEU_MIN, LIEU_MAX, true);
  const description = texte("description", DESCRIPTION_MIN, DESCRIPTION_MAX);
  return { id, nom, pays, lieu, lat, lon, activites, niveau: absent(body.niveau) ? null : body.niveau, origine: body.origine, description, confirme: body.confirme === true };
}

export function routesPropositions(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);
  const fermes = () => new HttpError(503, "propositions_fermees");
  async function ouvert(ctx) {
    const cfg = configCommunaute(ctx.env);
    if (!cfg.propositions) throw fermes();
    if (!(await tablesPropositions(ctx.env.DB))) {
      logEvent({ evt: "propositions", reason: "migration_absente" });
      throw fermes();
    }
    return cfg;
  }

  async function etat(ctx) {
    const ok = configCommunaute(ctx.env).propositions && (await tablesPropositions(ctx.env.DB));
    return json(200, { ouvert: ok, relecture: true, publique: false, ageMin: AGE_MIN, nomMax: NOM_MAX, paysMax: PAYS_MAX, lieuMax: LIEU_MAX,
      descriptionMin: DESCRIPTION_MIN, descriptionMax: DESCRIPTION_MAX, activites: ACTIVITES, niveaux: NIVEAUX, origines: ORIGINES,
      decimales: DECIMALES, rayonProcheKm: RAYON_PROCHE_M / 1000, parJour: PROPOSITIONS_PAR_JOUR, enAttenteMax: PROPOSITIONS_EN_ATTENTE_MAX },
    { "cache-control": "public, max-age=60" });
  }

  async function proposer(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 4096);
    const v = lireProposition(body, HttpError, logEvent);
    await o.ecrivain(ctx, u);
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT user_id, etat FROM propositions_spots WHERE id = ?1").bind(v.id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id: v.id, etat: deja.etat });
    }
    const nomNorme = cle(v.nom), paysNorme = cle(v.pays);
    const miens = await db.prepare(
      `SELECT SUM(CASE WHEN etat = 'attente' THEN 1 ELSE 0 END) AS attente,
              SUM(CASE WHEN nom_norme = ?2 AND pays_norme = ?3 AND etat IN ('attente','retenue') THEN 1 ELSE 0 END) AS doublon
       FROM propositions_spots WHERE user_id = ?1`,
    ).bind(u.sub, nomNorme, paysNorme).first();
    if ((miens?.doublon ?? 0) > 0) throw new HttpError(409, "deja_propose");
    if ((miens?.attente ?? 0) >= PROPOSITIONS_EN_ATTENTE_MAX) throw new HttpError(409, "propositions_en_attente");
    // La file ne déborde jamais du temps de relecture d'une seule personne ; un compte restreint n'y compte pas.
    const file = await db.prepare(
      `SELECT COUNT(*) AS n FROM propositions_spots x WHERE x.etat = 'attente'
         AND NOT EXISTS (SELECT 1 FROM profils_publics p WHERE p.user_id = x.user_id AND p.restreint_le IS NOT NULL)`,
    ).first();
    if ((file?.n ?? 0) >= cfg.propositionsFileMax) {
      logEvent({ evt: "propositions", status: 503, reason: "file_pleine" });
      throw new HttpError(503, "file_pleine");
    }
    // Un spot du catalogue tout près, ou du même nom : rien n'est enregistré tant que le membre n'a pas confirmé.
    const proche = spotProche(v.nom, v.lat, v.lon);
    if (proche && !v.confirme) {
      await limit(ctx, "propositions-verifier", u.sub, [[30, HOUR]]);
      return json(200, { enregistre: false, proche });
    }
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "propositions-proposer", u.sub, [[PROPOSITIONS_PAR_JOUR, DAY]]);
    const b = await guardCall(ctx.env, `day:propositions:${jour(now)}`, "/budget", { limit: cfg.propositionsBudget });
    if (!b.ok) {
      logEvent({ evt: "propositions", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "propositions_pleines");
    }
    try {
      await db.prepare(
        `INSERT INTO propositions_spots (id, user_id, nom, nom_norme, pays, pays_norme, lieu, lat, lon, activites, niveau, origine, description, etat, cree_le, maj_le)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 'attente', ?14, ?14)`,
      ).bind(v.id, u.sub, v.nom, nomNorme, v.pays, paysNorme, v.lieu, v.lat, v.lon, JSON.stringify(v.activites), v.niveau, v.origine, v.description, now).run();
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    logEvent({ evt: "propositions", status: 201, reason: "attente" });
    return json(201, { id: v.id, etat: "attente", proche });
  }

  /** Retirer sa proposition (en relecture ou retenue) : elle n'est plus relue ni utilisée ; effacée 12 mois plus tard.
   *  Possible même service fermé. Une proposition refusée ne se retire pas (409 statut_bloque) : son effacement n'est pas repoussé. */
  async function retirer(ctx) {
    if (!(await tablesPropositions(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !N_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const p = await db.prepare("SELECT etat FROM propositions_spots WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!p) throw new HttpError(404, "introuvable");
    if (p.etat === "retiree") return json(200, { ok: true, etat: "retiree" });
    if (p.etat === "refusee") throw new HttpError(409, "statut_bloque");
    await o.ecritures(ctx, u.sub);
    const maj = await db.prepare("UPDATE propositions_spots SET etat = 'retiree', maj_le = ?3 WHERE id = ?1 AND user_id = ?2 AND etat IN ('attente','retenue')").bind(body.id, u.sub, ctx.now()).run();
    // Refusée entre-temps : même réponse que plus haut.
    if (!maj?.meta?.changes) throw new HttpError(409, "statut_bloque");
    return json(200, { ok: true, etat: "retiree" });
  }

  async function miennes(ctx) {
    if (!(await tablesPropositions(ctx.env.DB))) return json(200, { ouvert: false, propositions: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "propositions-miennes", u.sub, [[60, HOUR]]);
    const { results } = await ctx.env.DB.prepare("SELECT * FROM propositions_spots WHERE user_id = ?1 ORDER BY cree_le DESC, id LIMIT 200").bind(u.sub).all();
    return json(200, { ouvert: configCommunaute(ctx.env).propositions, propositions: results.map(vueAuteur) }, { "cache-control": "private, no-store" });
  }

  /** Pour l'équipe du catalogue : les propositions retenues, en JSON simple, SANS aucune donnée sur leur auteur. */
  async function retenues(ctx) {
    if (!(await tablesPropositions(ctx.env.DB))) throw new HttpError(404, "not_found");
    const u = await requireUser(ctx);
    if (!o.estFondateur(ctx, u)) throw new HttpError(404, "not_found");
    const { results } = await ctx.env.DB.prepare(
      "SELECT id, nom, pays, lieu, lat, lon, activites, niveau, origine, description, decide_le FROM propositions_spots WHERE etat = 'retenue' ORDER BY decide_le, id LIMIT 500",
    ).all();
    return json(200, {
      propositions: results.map((x) => ({ id: x.id, nom: x.nom, pays: x.pays, lieu: x.lieu, position: x.lat === null ? null : { lat: x.lat, lon: x.lon },
        activites: lireActivites(x.activites), niveau: x.niveau, origine: x.origine, description: x.description, retenueLe: jour(x.decide_le),
        proche: spotProche(x.nom, x.lat, x.lon) })),
    }, { "cache-control": "private, no-store" });
  }

  return {
    "GET /api/v1/propositions/etat": ["propositions_etat", etat, { csrf: false }],
    "POST /api/v1/propositions": ["propositions_proposer", proposer],
    "GET /api/v1/propositions/miennes": ["propositions_miennes", miennes, { csrf: false }],
    "POST /api/v1/propositions/retirer": ["propositions_retirer", retirer],
    "GET /api/v1/propositions/retenues": ["propositions_retenues", retenues, { csrf: false }],
  };
}

function lireActivites(s) {
  try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((x) => ACTIVITES.includes(x)) : []; } catch { return []; }
}
/** Ce que l'auteur relit de sa proposition (jamais son identifiant de compte). */
function vueAuteur(x) {
  return { id: x.id, nom: x.nom, pays: x.pays, lieu: x.lieu, position: x.lat === null ? null : { lat: x.lat, lon: x.lon }, activites: lireActivites(x.activites),
    niveau: x.niveau, origine: x.origine, description: x.description, etat: x.etat, motif: x.motif, creeLe: jour(x.cree_le),
    decideLe: x.decide_le === null ? null : jour(x.decide_le) };
}

/** Suppression du compte : instructions du MÊME lot que l'effacement du compte. Vide sans la migration 0008. */
export async function instructionsSuppressionPropositions(db, sub) {
  if (!(await tablesPropositions(db))) return [];
  return [db.prepare("DELETE FROM propositions_spots WHERE user_id = ?1").bind(sub)];
}

/** Tâche de nuit : sans décision après 60 jours, refusée « sans_reponse » ; refusées et retirées effacées après 12 mois. */
export async function nuitPropositions(db, now) {
  if (!(await tablesPropositions(db))) return [];
  return [
    db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'sans_reponse', ?2 FROM propositions_spots WHERE etat = 'attente' AND cree_le < ?1")
      .bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("UPDATE propositions_spots SET etat = 'refusee', motif = 'sans_reponse', decide_le = ?2, maj_le = ?2 WHERE etat = 'attente' AND cree_le < ?1")
      .bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("DELETE FROM propositions_spots WHERE etat IN ('refusee','retiree') AND maj_le < ?1").bind(now - EFFACE_APRES_MS),
  ];
}

/** Export : tout ce que la personne a proposé, avec la position arrondie gardée. null sans la migration 0008. */
export async function exportPropositions(db, sub) {
  if (!(await tablesPropositions(db))) return null;
  const { results } = await db.prepare("SELECT * FROM propositions_spots WHERE user_id = ?1 ORDER BY cree_le, id").bind(sub).all();
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  return results.map((x) => ({ ...vueAuteur(x), creeLe: iso(x.cree_le), decideLe: iso(x.decide_le) }));
}

// ---------- modération (le fondateur seul ; branchée par src/communaute-moderation.js) ----------
/** Propositions à relire. Liste vide sans la migration 0008. Jamais l'identifiant de l'auteur. */
export async function filePropositions(db) {
  if (!(await tablesPropositions(db))) return [];
  const { results } = await db.prepare(
    `SELECT x.id, x.nom, x.pays, x.lieu, x.lat, x.lon, x.activites, x.niveau, x.origine, x.description, x.cree_le,
            (SELECT p.restreint_le IS NOT NULL FROM profils_publics p WHERE p.user_id = x.user_id) AS restreint
     FROM propositions_spots x WHERE x.etat = 'attente' ORDER BY restreint, x.cree_le LIMIT 50`,
  ).all();
  return results.map((x) => ({ id: x.id, nom: x.nom, pays: x.pays, lieu: x.lieu, position: x.lat === null ? null : { lat: x.lat, lon: x.lon },
    activites: lireActivites(x.activites), niveau: x.niveau, origine: x.origine, description: x.description,
    etiquettes: filtrerConseil(x.description, { min: DESCRIPTION_MIN, max: DESCRIPTION_MAX }).etiquettes ?? [],
    proche: spotProche(x.nom, x.lat, x.lon), restreint: x.restreint === 1, creeLe: x.cree_le }));
}
export async function aModererPropositions(db) {
  if (!(await tablesPropositions(db))) return 0;
  return (await db.prepare("SELECT COUNT(*) AS n FROM propositions_spots WHERE etat = 'attente'").first())?.n ?? 0;
}
/**
 * retenir_proposition, refuser_proposition (motif obligatoire, liste courte). null si l'action ne la concerne pas.
 * Une proposition retirée par son auteur ne se juge plus (409 statut_bloque).
 */
export async function deciderProposition(ctx, body, { json, HttpError, logEvent }) {
  const { action, cible } = body;
  if (!ACTIONS_PROPOSITIONS.includes(action)) return null;
  const db = ctx.env.DB, now = ctx.now();
  if (!(await tablesPropositions(db))) throw new HttpError(404, "introuvable");
  if (typeof cible !== "string" || !N_RE.test(cible)) throw new HttpError(400, "champ_invalide");
  let motif = null;
  if (action === "refuser_proposition") {
    if (absent(body.motif)) throw new HttpError(400, "motif_requis");
    if (!MOTIFS_REFUS.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    motif = body.motif;
  } else if (!absent(body.motif)) throw new HttpError(400, "champ_invalide");
  const r = await db.prepare("SELECT etat FROM propositions_spots WHERE id = ?1").bind(cible).first();
  if (!r) throw new HttpError(404, "introuvable");
  if (r.etat === "retiree") throw new HttpError(409, "statut_bloque");
  // Condition d'état dans l'UPDATE lui-même : une proposition retirée entre la lecture et l'écriture reste retirée.
  const maj = await (action === "retenir_proposition"
    ? db.prepare("UPDATE propositions_spots SET etat = 'retenue', motif = NULL, decide_le = ?2, maj_le = ?2 WHERE id = ?1 AND etat <> 'retiree'").bind(cible, now)
    : db.prepare("UPDATE propositions_spots SET etat = 'refusee', motif = ?2, decide_le = ?3, maj_le = ?3 WHERE id = ?1 AND etat <> 'retiree'").bind(cible, motif, now)).run();
  if (!maj?.meta?.changes) throw new HttpError(409, "statut_bloque");
  await db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(cible, action, motif, now).run();
  logEvent({ evt: "moderation", reason: action });
  return json(200, { ok: true });
}
