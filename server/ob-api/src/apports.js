// D. Apports des membres aux fiches de spots (APPORTS-CONTRAT.md) : « Compléter ou corriger cette fiche » et commentaires.
// Fermé par défaut : APPORTS_OUVERTS = "1" et RETOURS_OUVERTS = "1", migrations 0003 à 0007 appliquées.
//
// Règles tenues ici :
//   - un apport est attaché à UN spot du catalogue ; c'est une information dans une rubrique fermée (accès, parking, dangers,
//     meilleure période, matériel, sur place, niveau, autre), ajout ou correction, avec son origine (« J'y étais », « Je suis
//     du coin », « C'est mon métier », « Je l'ai lu »), ou bien un commentaire ; 3 à 500 caractères ;
//   - RELECTURE HUMAINE OBLIGATOIRE : tout apport naît « attente » et n'est visible qu'après la décision du fondateur
//     (publier_apport). Il n'existe AUCUN réglage qui publie sans relecture ; un apport visible porte sa date de vérification ;
//   - un apport ne change jamais la fiche du catalogue, la jauge, le verdict ni le niveau du spot : il s'affiche à part,
//     signé « membre », avec « Vérifié le … » ;
//   - pas de lien, d'e-mail, de téléphone, de « @quelqu'un », de coordonnées ni de mot refusé (filtre des conseils) ;
//   - pas de messagerie, pas de réponse à un apport ; « Merci » seulement ; masquage automatique à 3 comptes qui signalent ;
//   - lecture spot par spot seulement, jamais de liste globale ni de recherche ; jamais de user_id ni d'heure exacte ;
//   - hors du connecteur MCP (src/mcp.js ne lit pas ces tables : test tests/ob-api-apports.test.mjs).

import { spotConnu } from "./retours.js";
import { filtrerConseil, normaliser } from "./retours-filtre.js";
import { tablesMotifs, exposePour, exposesSelect } from "./motifs.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, entier, idRe, MIN, HOUR, DAY, AGE_MIN, SPOT_RE, MOTIFS_CONTENU } from "./communaute.js";

export const APPORT_MAX = 500;
export const TYPES_APPORT = ["info", "commentaire"];
export const RUBRIQUES = ["acces", "parking", "dangers", "periode", "materiel", "sur_place", "niveau", "autre"];
export const NATURES = ["ajout", "correction"];
export const ORIGINES = ["jy_etais", "local", "pro", "lu"];
export const APPORTS_PAR_JOUR = 5;
export const APPORTS_EN_ATTENTE_MAX = 10;
export const DELAI_RELECTURE_MS = 30 * DAY;
export const EFFACE_APRES_MS = 365 * DAY; // apports refusés ou masqués : gardés 12 mois (l'auteur lit le motif), puis effacés
const C_RE = idRe("c");
const MOTIFS = MOTIFS_CONTENU.filter((m) => m !== "local");

/** Les tables de la migration 0007 existent-elles (et donc 0003 à 0006) ? Sinon le service reste fermé. */
const vues = new WeakMap();
export async function tablesApports(db) {
  if (vues.get(db) === true) return true;
  try {
    if (!(await tablesCommunaute(db)) || !(await tablesMotifs(db))) return false;
    const r = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('apports_spots','apport_mercis')").first();
    // signalements_contenus reconstruite par 0007 (type « apport ») : sinon un signalement d'apport serait refusé par la base.
    const s = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'signalements_contenus'").first();
    const ok = r?.n === 2 && /'apport'/.test(s?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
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
    return !!(await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(spot).first());
  }

  // ---------- lecture ----------
  async function etat(ctx) {
    const cfg = configCommunaute(ctx.env);
    const ok = cfg.apports && (await tablesApports(ctx.env.DB));
    return json(200, { ouvert: ok, relecture: true, ageMin: AGE_MIN, texteMax: APPORT_MAX, types: TYPES_APPORT, rubriques: RUBRIQUES, natures: NATURES, origines: ORIGINES,
      parJour: APPORTS_PAR_JOUR, enAttenteMax: APPORTS_EN_ATTENTE_MAX }, { "cache-control": "public, max-age=60" });
  }

  async function lire(ctx) {
    const spot = ctx.url.searchParams.get("spot") ?? "";
    if (!SPOT_RE.test(spot)) throw new HttpError(400, "champ_invalide");
    const type = ctx.url.searchParams.get("type");
    if (type !== null && !TYPES_APPORT.includes(type)) throw new HttpError(400, "champ_invalide");
    const apres = ctx.url.searchParams.get("apres");
    if (apres && !C_RE.test(apres)) throw new HttpError(400, "champ_invalide");
    const n = entier(ctx.url.searchParams.get("n"), 10, 1, 20);
    const cfg = configCommunaute(ctx.env);
    const cache = o.cacheLecture(ctx);
    const vide = { spot, ouvert: false, total: { info: 0, commentaire: 0 }, apports: [], suite: null };
    if (!cfg.apports || !(await tablesApports(ctx.env.DB))) return json(200, vide);
    if (!spotConnu(spot)) throw new HttpError(404, "spot_inconnu");
    await limit(ctx, "apports-lire", ctx.ip, [[120, MIN]]);
    const db = ctx.env.DB;
    if (await spotFerme(db, spot)) return json(200, { ...vide, ouvert: true, ferme: true }, { "cache-control": cache });
    const args = [spot];
    let where = "c.spot_id = ?1 AND c.etat = 'visible'";
    if (type) {
      args.push(type);
      where += ` AND c.type = ?${args.length}`;
    }
    if (apres) {
      // Curseur = id du dernier apport lu ; il doit être un apport VISIBLE de CE spot, sinon il situerait un apport caché.
      args.push(apres);
      where += ` AND (c.verifie_le, c.id) < (SELECT verifie_le, id FROM apports_spots WHERE id = ?${args.length} AND spot_id = ?1 AND etat = 'visible')`;
    }
    args.push(n + 1);
    const u = await o.lecteur(ctx);
    const { results } = await db.prepare(
      `SELECT c.id, c.user_id, c.type, c.rubrique, c.nature, c.origine, c.texte, c.signe, c.cree_le, c.verifie_le, p.pseudo, p.verifie,
         (SELECT COUNT(*) FROM apport_mercis m WHERE m.apport_id = c.id) AS mercis
       FROM apports_spots c LEFT JOIN profils_publics p ON p.user_id = c.user_id
       WHERE ${where} ORDER BY c.verifie_le DESC, c.id DESC LIMIT ?${args.length}`,
    ).bind(...args).all();
    const page = results.slice(0, n);
    const suite = results.length > n ? page[page.length - 1].id : null;
    const visibles = await o.filtrerMasques(ctx, page, await o.masquesDe(ctx, u));
    let miens = new Set();
    if (u && visibles.length) {
      const { results: m } = await db.prepare("SELECT apport_id FROM apport_mercis WHERE user_id = ?1 AND apport_id IN (SELECT id FROM apports_spots WHERE spot_id = ?2 AND etat = 'visible')")
        .bind(u.sub, spot).all();
      miens = new Set(m.map((x) => x.apport_id));
    }
    const apports = [];
    for (const c of visibles) {
      const signe = c.signe === 1 && !!c.pseudo;
      apports.push({
        id: c.id, type: c.type, rubrique: c.rubrique, nature: c.nature, origine: c.origine, texte: c.texte,
        auteur: { h: await o.empreinte(ctx, c.user_id, c.id, signe), pseudo: signe ? c.pseudo : null, verifie: signe && c.verifie === 1 },
        date: jour(c.cree_le), verifieLe: jour(c.verifie_le), mercis: c.mercis, monMerci: miens.has(c.id), mien: !!u && c.user_id === u.sub,
      });
    }
    const { results: tot } = await db.prepare("SELECT type, COUNT(*) AS n FROM apports_spots WHERE spot_id = ?1 AND etat = 'visible' GROUP BY type").bind(spot).all();
    const total = { info: 0, commentaire: 0 };
    for (const x of tot) total[x.type] = x.n;
    return json(200, { spot, ouvert: true, total, apports, suite }, { "cache-control": cache });
  }

  // ---------- proposer ----------
  async function proposer(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 4096);
    const { id, spot, type, signe } = body;
    if (typeof id !== "string" || !C_RE.test(id) || typeof spot !== "string" || !SPOT_RE.test(spot) || !TYPES_APPORT.includes(type)) throw new HttpError(400, "champ_invalide");
    if (!absent(signe) && typeof signe !== "boolean") throw new HttpError(400, "champ_invalide");
    let rubrique = null, nature = null, origine = null;
    if (type === "info") {
      // Une information dit toujours où elle se range, si elle ajoute ou corrige, et d'où la personne le sait.
      if (!RUBRIQUES.includes(body.rubrique) || !NATURES.includes(body.nature) || !ORIGINES.includes(body.origine)) throw new HttpError(400, "champ_invalide");
      ({ rubrique, nature, origine } = body);
    } else {
      if (!absent(body.rubrique) || !absent(body.nature)) throw new HttpError(400, "champ_invalide");
      if (!absent(body.origine)) {
        if (!ORIGINES.includes(body.origine)) throw new HttpError(400, "champ_invalide");
        origine = body.origine;
      }
    }
    if (!spotConnu(spot)) throw new HttpError(400, "spot_inconnu");
    const f = filtrerConseil(body.texte, { max: APPORT_MAX });
    if (!f.ok || !f.texte) {
      const raison = f.ok ? "longueur" : f.raison;
      logEvent({ evt: "apports", status: 422, reason: `texte_${raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison });
    }
    const { p } = await o.ecrivain(ctx, u);
    if (signe === true && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    const db = ctx.env.DB, now = ctx.now();
    const norme = await cleDoublon(f.texte);
    const deja = await db.prepare("SELECT user_id, etat FROM apports_spots WHERE id = ?1").bind(id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      return json(200, { id, etat: deja.etat });
    }
    if (await spotFerme(db, spot)) throw new HttpError(403, "spot_ferme");
    const miens = await db.prepare(
      `SELECT SUM(CASE WHEN etat = 'attente' THEN 1 ELSE 0 END) AS attente,
              SUM(CASE WHEN spot_id = ?2 AND texte_norme = ?3 AND etat IN ('attente','visible') THEN 1 ELSE 0 END) AS ici,
              SUM(CASE WHEN spot_id <> ?2 AND texte_norme = ?3 THEN 1 ELSE 0 END) AS ailleurs
       FROM apports_spots WHERE user_id = ?1`,
    ).bind(u.sub, spot, norme).first();
    if ((miens?.ici ?? 0) > 0) throw new HttpError(409, "deja_propose");
    if ((miens?.ailleurs ?? 0) > 0) {
      logEvent({ evt: "apports", status: 422, reason: "texte_doublon" });
      throw erreur(HttpError, 422, "texte_refuse", { raison: "doublon" });
    }
    if ((miens?.attente ?? 0) >= APPORTS_EN_ATTENTE_MAX) throw new HttpError(409, "apports_en_attente");
    // La file ne déborde jamais du temps de relecture d'une seule personne.
    // Les apports d'un compte restreint ne comptent pas : restreindre un abuseur rouvre aussitôt la file aux autres.
    const file = await db.prepare(
      `SELECT COUNT(*) AS n FROM apports_spots a WHERE a.etat = 'attente'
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
    try {
      await db.prepare(
        `INSERT INTO apports_spots (id, spot_id, user_id, type, rubrique, nature, origine, texte, texte_norme, signe, etat, cree_le, maj_le)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'attente', ?11, ?11)`,
      ).bind(id, spot, u.sub, type, rubrique, nature, origine, f.texte, norme, signe === true ? 1 : 0, now).run();
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    logEvent({ evt: "apports", status: 201, reason: "attente" });
    return json(201, { id, etat: "attente" });
  }

  /** Retirer = effacer pour de vrai, avec ses « Merci » et ses signalements. Possible même service fermé. */
  async function retirer(ctx) {
    if (!(await tablesApports(ctx.env.DB))) throw fermes();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !C_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    if (!(await db.prepare("SELECT 1 AS x FROM apports_spots WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first())) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    await db.batch(effacerApport(db, body.id));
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
    const c = await db.prepare("SELECT user_id FROM apports_spots WHERE id = ?1 AND etat = 'visible'").bind(body.apport).first();
    if (!c) throw new HttpError(404, "introuvable");
    if (c.user_id === u.sub) throw new HttpError(403, "propre_apport");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "retours-merci", u.sub, [[100, DAY]]); // compteur commun avec les « Merci » des retours
    await t.ensureAccount(ctx, u.sub);
    if (oui) await db.prepare("INSERT INTO apport_mercis (apport_id, user_id, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(body.apport, u.sub, ctx.now()).run();
    else await db.prepare("DELETE FROM apport_mercis WHERE apport_id = ?1 AND user_id = ?2").bind(body.apport, u.sub).run();
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM apport_mercis WHERE apport_id = ?1").bind(body.apport).first();
    return json(200, { ok: true, merci: oui, mercis: n });
  }

  async function signaler(ctx) {
    await ouvert(ctx);
    const u = await t.optionalUser(ctx);
    const body = await o.lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    const cible = body.apport;
    if (typeof cible !== "string" || !C_RE.test(cible) || !MOTIFS.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    const db = ctx.env.DB, now = ctx.now();
    const c = await db.prepare("SELECT id, user_id, etat, spot_id, cree_le FROM apports_spots WHERE id = ?1").bind(cible).first();
    if (!c || (c.etat !== "visible" && c.etat !== "masque")) throw new HttpError(404, "introuvable");
    if (u && c.user_id === u.sub) throw new HttpError(403, "propre_apport");
    const { n, accuse } = await o.signalerContenu(ctx, { type: "apport", id: cible, u, motif: body.motif, precision, illegal });
    // Masquage automatique : 3 comptes différents. Un signalement sans compte ne masque jamais seul.
    if (n >= 3 && c.etat === "visible") {
      await db.batch([
        db.prepare("UPDATE apports_spots SET etat = 'masque', motif = 'signalements', maj_le = ?2 WHERE id = ?1").bind(cible, now),
        db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_masque', 'signalements', ?2)").bind(cible, now),
        exposePour(db, c.user_id, { type: "apport", cibleId: c.id, spot: c.spot_id, decision: "mise_en_retrait", motif: "signalements", automatique: "decision",
          signalements: n, dateContenu: c.cree_le, now }),
      ]);
      logEvent({ evt: "apports", reason: "auto_masque" });
    }
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  async function miens(ctx) {
    if (!(await tablesApports(ctx.env.DB))) return json(200, { ouvert: false, apports: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "apports-miens", u.sub, [[60, HOUR]]);
    const { results } = await ctx.env.DB.prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM apport_mercis m WHERE m.apport_id = c.id) AS mercis FROM apports_spots c WHERE c.user_id = ?1 ORDER BY c.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    return json(200, {
      ouvert: configCommunaute(ctx.env).apports,
      apports: results.map((c) => ({ id: c.id, spot: c.spot_id, type: c.type, rubrique: c.rubrique, nature: c.nature, origine: c.origine, texte: c.texte,
        signe: c.signe === 1, etat: c.etat, motif: c.motif, mercis: c.mercis, creeLe: c.cree_le, verifieLe: c.verifie_le === null ? null : jour(c.verifie_le) })),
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
 * pareil ne passent pas pour le même.
 */
export async function cleDoublon(texte) {
  const n = normaliser(texte);
  if (n.length <= 200) return n;
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(n)));
  return `${n.slice(0, 150)}#${[...d.subarray(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Suppression du compte : instructions du MÊME lot que l'effacement du compte. Vide sans la migration 0007. */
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
 * Tâche de nuit : apport sans décision après 30 jours refusé (« delai », avec son exposé des motifs) ; apports refusés ou
 * masqués effacés 12 mois après leur dernière décision ; signalements traités effacés après 12 mois. Un apport visible
 * reste, avec sa date de vérification.
 */
export async function nuitApports(db, now) {
  if (!(await tablesApports(db))) return [];
  const vieux = "SELECT id FROM apports_spots WHERE etat IN ('refuse','masque') AND maj_le < ?1";
  return [
    // Exposé des motifs (DSA art. 17) des refus pour délai, AVANT le changement d'état (même lot).
    exposesSelect(db, "SELECT user_id, id AS cible_id, spot_id FROM apports_spots WHERE etat = 'attente' AND cree_le < ?1", [now - DELAI_RELECTURE_MS],
      { type: "apport", decision: "refus", motif: "delai", automatique: "decision", now }),
    db.prepare(`DELETE FROM apport_mercis WHERE apport_id IN (${vieux})`).bind(now - EFFACE_APRES_MS),
    db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id IN (${vieux})`).bind(now - EFFACE_APRES_MS),
    db.prepare("DELETE FROM apports_spots WHERE etat IN ('refuse','masque') AND maj_le < ?1").bind(now - EFFACE_APRES_MS),
    // Un apport visible reste en ligne, mais pas les signalements déjà traités qui le visaient (identité du signaleur, précision).
    db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'apport' AND ouvert = 0 AND cree_le < ?1").bind(now - EFFACE_APRES_MS),
    db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM apports_spots WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
    db.prepare("UPDATE apports_spots SET etat = 'refuse', motif = 'delai', maj_le = ?2 WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_RELECTURE_MS, now),
  ];
}

/** Export : ce que la personne a écrit ou donné ici. null sans la migration 0007. */
export async function exportApports(db, sub) {
  if (!(await tablesApports(db))) return null;
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const { results: c } = await db.prepare("SELECT id, spot_id, type, rubrique, nature, origine, texte, signe, etat, motif, cree_le, verifie_le FROM apports_spots WHERE user_id = ?1 ORDER BY cree_le, id").bind(sub).all();
  const { results: m } = await db.prepare("SELECT apport_id, cree_le FROM apport_mercis WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    apports: c.map((x) => ({ id: x.id, spot: x.spot_id, type: x.type, rubrique: x.rubrique, nature: x.nature, origine: x.origine, texte: x.texte, signe: x.signe === 1,
      etat: x.etat, motif: x.motif, le: iso(x.cree_le), verifieLe: iso(x.verifie_le) })),
    mercisDonnes: m.map((x) => ({ apport: x.apport_id, le: iso(x.cree_le) })),
  };
}

// ---------- modération (le fondateur seul ; branchée par src/communaute-moderation.js) ----------
/** Apports à relire, ou signalés. Liste vide sans la migration 0007. */
export async function fileApports(db) {
  if (!(await tablesApports(db))) return [];
  const signale = "(SELECT COUNT(*) FROM signalements_contenus s WHERE s.cible_type = 'apport' AND s.cible_id = x.id AND s.ouvert = 1)";
  const { results } = await db.prepare(
    `SELECT x.id, x.spot_id, x.type, x.rubrique, x.nature, x.origine, x.texte, x.etat, x.cree_le, ${signale} AS signale,
            (SELECT p.restreint_le IS NOT NULL FROM profils_publics p WHERE p.user_id = x.user_id) AS restreint FROM apports_spots x
     WHERE x.etat = 'attente' OR (x.etat IN ('visible','masque') AND ${signale} > 0) ORDER BY restreint, x.cree_le LIMIT 50`,
  ).all();
  // « restreint » : l'auteur ne peut plus publier (ses apports en attente passent après ceux des autres). Jamais son identifiant.
  return results.map((x) => ({ id: x.id, spot: x.spot_id, type: x.type, rubrique: x.rubrique, nature: x.nature, origine: x.origine, texte: x.texte, etat: x.etat,
    etiquettes: filtrerConseil(x.texte, { max: APPORT_MAX }).etiquettes ?? [], signale: x.signale, restreint: x.restreint === 1, creeLe: x.cree_le }));
}
export async function aModererApports(db) {
  if (!(await tablesApports(db))) return 0;
  return (await db.prepare("SELECT COUNT(*) AS n FROM apports_spots WHERE etat = 'attente'").first())?.n ?? 0;
}
