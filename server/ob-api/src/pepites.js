// B. Pépites et spots secrets (TRIBU-CONTRAT.md § B). Fermé par défaut : PEPITES_OUVERTES = "1", RETOURS_OUVERTS = "1" et la
// liaison R2 RETOURS_PHOTOS (une pépite a toujours sa photo).
//
// Règles tenues ici :
//   - relecture humaine OBLIGATOIRE de chaque pépite et de chaque secret : jamais de publication automatique ;
//   - la position EXACTE n'est jamais dans une liste : seule GET /pepites/position la donne, à l'auteur, aux membres que
//     l'auteur a acceptés et aux membres des tribus choisies entrés avant le partage (secret seulement, jamais en « Moi
//     seul »), et au fondateur pendant la relecture. Tout autre cas : 404,
//     sans distinguer « n'existe pas » de « pas le droit » ;
//   - zone floue d'un secret calculée UNE fois à la création, de façon déterministe par LIEU (src/pepites-zone.js) :
//     relire ne change rien, il n'y a rien à moyenner, et redéposer le même lieu redonne le même cercle ; position jamais
//     modifiable (retirer puis redéposer) ;
//   - photo : type réel vérifié par les octets, TOUTES les métadonnées retirées (GPS compris) avant stockage ;
//   - « Je suis du coin » : un appui rend la pépite discrète et suspend les accès jusqu'à l'examen ;
//   - « Demander à l'auteur » : aucun texte libre ; pseudo + 3 retours publiés et non signalés + niveau compatible ;
//     l'auteur seul décide, à la main ; aucun déblocage automatique ;
//   - jamais dans le connecteur MCP, une notification, un classement, une recherche ni un export public.

import { spotConnu, PHOTO_MAX_OCTETS, effacerPhotosR2, lireOctetsBornes, cacherBloques } from "./retours.js";
import { filtrerConseil } from "./retours-filtre.js";
import { tablesGens, sqlMajeur, sqlMois } from "./age.js";
import { ACTIVITES, NIVEAUX } from "./retours-synthese.js";
import { nettoyerImage, TYPES_PHOTO } from "./retours-images.js";
import POSITIONS from "./spots-positions.js";
import { distanceM, distanceKmArrondie, zoneDuSecret } from "./pepites-zone.js";
import { tablesMotifs, exposePour, exposesSelect } from "./motifs.js";
import { tablesApports } from "./apports.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, idAleatoire, marques, idRe, MIN, HOUR, DAY, AGE_MIN, SPOT_RE, MOTIFS_CONTENU } from "./communaute.js";

/** Gardien : pseudo affiché seulement pour un majeur dont la mise en relation n'est pas suspendue (GENS-CONTRAT.md § 3.1). Sans
 *  la migration 0009 : règle d'avant. */
const majeurSql = async (db) => ((await tablesGens(db)) ? ` AND ${sqlMajeur(true)}` : "");

export const TEXTE_MAX = 90;
export const DISTANCE_MAX_M = 30_000;
export const CATEGORIES = ["manger", "se_changer", "coucher_soleil", "avec_enfants", "abri_vent", "reparer"];
export const AMBIANCES = ["sauvage", "calme", "vagues", "fonds", "famille"];
export const DANGERS = ["courant_fort", "baine", "rochers", "oursins", "meduses", "bateaux", "vent_rafaleux", "acces_difficile", "maree"];
export const VISIBILITES = ["moi", "tribu", "public"]; // du moins au plus visible
export const DEMANDE_MIN_RETOURS = 3;
export const GARDIEN_MIN = 5;
export const DELAI_ENVOI_MS = HOUR;
export const DELAI_RELECTURE_MS = 30 * DAY;
export const DELAI_DEMANDE_MS = 30 * DAY;
export const REFUS_DEMANDE_MS = 90 * DAY;
export const DEMANDE_RETOURS_AGE_MS = 7 * DAY; // un retour compte pour « Demander à l'auteur » 7 jours après sa publication
// Lecture par LISTE DE SPOTS (GET /pepites?spots=a,b,c, partie F) : jamais par carte ni par rectangle (règle 13).
export const SPOTS_MAX = 10;
export const PAR_SPOT_MAX = 10;
const G_RE = idRe("g"), P_RE = idRe("p"), D_RE = idRe("d"), T_RE = idRe("t");

const regionDe = (spot) => (Object.hasOwn(POSITIONS, spot) ? POSITIONS[spot][2] : null);
const rang = (v) => VISIBILITES.indexOf(v);

/** Ce que voit un lecteur (sub ou null) d'une pépite : la même règle partout (liste, photo, merci, signalement). */
export function filtreVisible(param) {
  return `g.statut = 'publiee' AND (g.visibilite = 'public'
    ${param ? `OR g.user_id = ${param} OR (g.visibilite = 'tribu' AND EXISTS (SELECT 1 FROM pepite_tribus pt JOIN tribu_membres tm ON tm.tribu_id = pt.tribu_id WHERE pt.pepite_id = g.id AND tm.user_id = ${param}))` : ""})
    AND NOT (g.type = 'secret' ${param ? `AND g.user_id <> ${param}` : ""} AND EXISTS (SELECT 1 FROM alertes_locales al WHERE al.cible_type = 'spot' AND al.cible_id = g.spot_id AND al.ouvert = 1))`;
}

/**
 * Gardien du spot (§ B.7) : le plus de « Merci » sur ses retours SIGNÉS, ses pépites SIGNÉES publiques et publiées, et ses
 * contenus des gens SIGNÉS et visibles du spot (GENS-CONTRAT.md § 2.1), à partir de 5.
 * À égalité, le titulaire garde le titre ; sinon le premier arrivé au total. Les contenus non signés ne comptent jamais.
 */
export async function recalculerGardien(db, spot, now) {
  const maj = await majeurSql(db);
  // Contenus des gens signés et visibles du spot (GENS-CONTRAT.md § 2.1) : seulement avec les migrations 0007 et 0009.
  const apports = (await tablesApports(db))
    ? `UNION ALL
       SELECT c.user_id, am.cree_le FROM apport_mercis am JOIN apports_spots c ON c.id = am.apport_id JOIN profils_publics p ON p.user_id = c.user_id
       WHERE c.spot_id = ?1 AND c.signe = 1 AND c.etat = 'visible' AND p.pseudo IS NOT NULL AND p.restreint_le IS NULL${maj}`
    : "";
  const { results } = await db.prepare(
    `WITH m AS (
       SELECT r.user_id AS u, mm.cree_le AS le FROM retour_mercis mm JOIN retours r ON r.id = mm.retour_id JOIN profils_publics p ON p.user_id = r.user_id
       WHERE r.spot_id = ?1 AND r.signe = 1 AND r.etat = 'visible' AND p.pseudo IS NOT NULL AND p.restreint_le IS NULL${maj}
       UNION ALL
       SELECT g.user_id, pm.cree_le FROM pepite_mercis pm JOIN pepites g ON g.id = pm.pepite_id JOIN profils_publics p ON p.user_id = g.user_id
       WHERE g.spot_id = ?1 AND g.signe = 1 AND g.statut = 'publiee' AND g.visibilite = 'public' AND p.pseudo IS NOT NULL AND p.restreint_le IS NULL${maj}
       ${apports}
     )
     SELECT u, COUNT(*) AS n, MAX(le) AS dernier FROM m GROUP BY u HAVING COUNT(*) >= ?2 ORDER BY n DESC, dernier ASC LIMIT 10`,
  ).bind(spot, GARDIEN_MIN).all();
  if (!results.length) {
    await db.prepare("DELETE FROM gardiens_spots WHERE spot_id = ?1").bind(spot).run();
    return null;
  }
  const actuel = await db.prepare("SELECT user_id FROM gardiens_spots WHERE spot_id = ?1").bind(spot).first();
  const tete = results[0].n;
  const garde = actuel && results.find((r) => r.u === actuel.user_id && r.n === tete);
  const g = garde ?? results[0];
  await db.prepare("INSERT INTO gardiens_spots (spot_id, user_id, mercis, maj_le) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(spot_id) DO UPDATE SET user_id = excluded.user_id, mercis = excluded.mercis, maj_le = excluded.maj_le")
    .bind(spot, g.u, g.n, now).run();
  return g;
}

/** Gardien affiché : { pseudo } ou null. Jamais le nombre de « Merci » (GENS-CONTRAT.md § 2.5) : il reste en base. */
export async function gardienDe(db, spot, cacher = null) {
  const g = await db.prepare(`SELECT g.user_id, p.pseudo FROM gardiens_spots g JOIN profils_publics p ON p.user_id = g.user_id WHERE g.spot_id = ?1 AND p.pseudo IS NOT NULL AND p.restreint_le IS NULL${await majeurSql(db)}`)
    .bind(spot).first();
  // Blocage réciproque (GENS-CONTRAT.md § 3.2) : le pseudo du Gardien n'est pas montré entre deux personnes qui se bloquent.
  if (!g || (cacher && (await cacher(g.user_id)))) return null;
  return { pseudo: g.pseudo };
}

/** Gardiens de plusieurs spots : { spot: { pseudo } }, seulement ceux qui ont un titre (jamais le nombre de « Merci »). */
export async function gardiensDe(db, spots, cacher = null) {
  if (!spots.length) return {};
  const { results } = await db.prepare(
    `SELECT g.spot_id, g.user_id, p.pseudo FROM gardiens_spots g JOIN profils_publics p ON p.user_id = g.user_id
     WHERE g.spot_id IN (${marques(spots.length)}) AND p.pseudo IS NOT NULL AND p.restreint_le IS NULL${await majeurSql(db)}`,
  ).bind(...spots).all();
  const out = {};
  for (const r of results) if (!cacher || !(await cacher(r.user_id))) out[r.spot_id] = { pseudo: r.pseudo };
  return out;
}

/**
 * « Merci » reçus sur ses pépites (pour GET /profil/moi, mercisRecus). Données privées du membre : signées ou non.
 * Pépites fermées (même interrupteur que les routes) ou migration absente : 0.
 */
export async function mercisPepitesRecus(db, env, sub) {
  if (!configCommunaute(env).pepites || !(await tablesCommunaute(db))) return 0;
  const r = await db.prepare("SELECT COUNT(*) AS n FROM pepite_mercis m JOIN pepites g ON g.id = m.pepite_id WHERE g.user_id = ?1").bind(sub).first();
  return r?.n ?? 0;
}

/** Validation pure du corps de POST /pepites. { ok: true, v } ou { ok: false, status, code }. */
export function validerPepite(body) {
  const ko = (code = "champ_invalide", status = 400) => ({ ok: false, status, code });
  if (!body || typeof body !== "object" || Array.isArray(body)) return ko();
  const { id, spot, type, categorie, ambiance, activite, niveauMin, danger, position, visibilite, tribus, signe, photo } = body;
  if (typeof id !== "string" || !G_RE.test(id) || typeof spot !== "string" || !SPOT_RE.test(spot)) return ko();
  if (type !== "pepite" && type !== "secret") return ko();
  if (type === "pepite") {
    if (!CATEGORIES.includes(categorie)) return ko();
    if (!absent(ambiance) || !absent(activite) || !absent(niveauMin) || !absent(danger)) return ko();
  } else {
    if (!absent(categorie) || !AMBIANCES.includes(ambiance) || !ACTIVITES.includes(activite) || !NIVEAUX.includes(niveauMin)) return ko();
    if (!absent(danger) && !DANGERS.includes(danger)) return ko();
  }
  if (!position || typeof position !== "object" || !Number.isFinite(position.lat) || !Number.isFinite(position.lon)) return ko();
  if (Math.abs(position.lat) > 90 || Math.abs(position.lon) > 180) return ko();
  if (!VISIBILITES.includes(visibilite)) return ko();
  const t = absent(tribus) ? [] : tribus;
  if (!Array.isArray(t) || t.length > 20 || new Set(t).size !== t.length || !t.every((x) => typeof x === "string" && T_RE.test(x))) return ko();
  if (visibilite === "tribu" && !t.length) return ko();
  if (visibilite === "moi" && t.length) return ko();
  if (!absent(signe) && typeof signe !== "boolean") return ko();
  if (!photo || typeof photo !== "object") return ko();
  if (!TYPES_PHOTO.includes(photo.type)) return ko("photo_type", 415);
  if (!Number.isInteger(photo.octets) || photo.octets < 1) return ko();
  if (photo.octets > PHOTO_MAX_OCTETS) return ko("photo_trop_lourde", 413);
  const r5 = (x) => Math.round(x * 1e5) / 1e5;
  return {
    ok: true,
    v: { id, spot, type, categorie: type === "pepite" ? categorie : null, ambiance: type === "secret" ? ambiance : null, activite: type === "secret" ? activite : null,
      niveauMin: type === "secret" ? niveauMin : null, danger: type === "secret" ? (danger ?? null) : null, lat: r5(position.lat), lon: r5(position.lon),
      visibilite, tribus: t, signe: signe === true, photo: { type: photo.type, octets: photo.octets } },
  };
}

export function routesPepites(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);
  const fermees = () => new HttpError(503, "pepites_fermees");
  const introuvable = () => new HttpError(404, "introuvable");
  async function ouvert(ctx) {
    const cfg = configCommunaute(ctx.env);
    if (!cfg.pepites) throw fermees();
    if (!(await tablesCommunaute(ctx.env.DB))) {
      logEvent({ evt: "pepites", reason: "migration_absente" });
      throw fermees();
    }
    return cfg;
  }
  async function tribusDuMembre(db, sub, ids) {
    if (!ids.length) return;
    const { n } = await db.prepare(`SELECT COUNT(*) AS n FROM tribu_membres WHERE user_id = ?1 AND tribu_id IN (${marques(ids.length, 2)})`).bind(sub, ...ids).first();
    if (n !== ids.length) throw new HttpError(400, "tribu_inconnue");
  }
  /** Une pépite visible par ce lecteur (null sinon). */
  async function visiblePour(db, id, sub) {
    return db.prepare(`SELECT g.* FROM pepites g WHERE g.id = ?1 AND ${filtreVisible(sub ? "?2" : null)}`).bind(...(sub ? [id, sub] : [id])).first();
  }
  /**
   * Accès d'un lecteur à un secret : auteur, tribu, accepte, demande ou aucun. « Moi seul » : l'auteur seul, quoi qu'il y ait
   * en base. « tribu » : membre d'une tribu choisie, ENTRÉ AVANT le partage (un nouveau venu n'a pas l'emplacement tant que
   * l'auteur ne le partage pas à nouveau). « accepte » : demande acceptée par l'auteur.
   */
  async function accesSecret(db, g, sub) {
    if (!sub) return "aucun";
    if (g.user_id === sub) return "auteur";
    if (g.visibilite === "moi") return "aucun";
    const tr = await db.prepare(
      "SELECT 1 AS x FROM pepite_tribus pt JOIN tribu_membres tm ON tm.tribu_id = pt.tribu_id WHERE pt.pepite_id = ?1 AND tm.user_id = ?2 AND tm.rejoint_le <= pt.cree_le LIMIT 1",
    ).bind(g.id, sub).first();
    if (tr) return "tribu";
    const d = await db.prepare("SELECT etat FROM secret_demandes WHERE pepite_id = ?1 AND user_id = ?2").bind(g.id, sub).first();
    if (d?.etat === "acceptee") return "accepte";
    if (d?.etat === "attente") return "demande";
    return "aucun";
  }
  /** Nombre de retours publiés (visibles) depuis 7 jours au moins et jamais signalés : condition pour demander un secret.
   *  Les 7 jours empêchent un compte neuf de remplir la condition en trois appels. */
  async function retoursPropres(db, sub, now) {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM retours r WHERE r.user_id = ?1 AND r.etat = 'visible' AND r.cree_le <= ?2 AND NOT EXISTS (SELECT 1 FROM retour_signalements s WHERE s.retour_id = r.id)")
      .bind(sub, now - DEMANDE_RETOURS_AGE_MS).first();
    return r?.n ?? 0;
  }
  const niveauTropBas = (niveauMembre, niveauSecret) => niveauSecret === "expert" && (niveauMembre ?? "debutant") === "debutant";
  /** Peut-on demander ce secret ? { peut, pourquoi }. */
  async function peutDemander(db, g, u, acces, lecteurProfil, nRetours, now) {
    if (!u) return { peut: false, pourquoi: "compte" };
    if (acces !== "aucun") return { peut: false, pourquoi: "deja" };
    if (!lecteurProfil?.pseudo) return { peut: false, pourquoi: "pseudo" };
    if (nRetours < DEMANDE_MIN_RETOURS) return { peut: false, pourquoi: "retours" };
    if (niveauTropBas(lecteurProfil.niveau, g.niveau_min)) return { peut: false, pourquoi: "niveau" };
    const d = await db.prepare("SELECT etat, decide_le FROM secret_demandes WHERE pepite_id = ?1 AND user_id = ?2").bind(g.id, u.sub).first();
    if (d?.etat === "refusee" && (d.decide_le ?? 0) > now - REFUS_DEMANDE_MS) return { peut: false, pourquoi: "refusee" };
    return { peut: true, pourquoi: null };
  }
  async function premierePhoto(db, ids) {
    if (!ids.length) return new Map();
    const { results } = await db.prepare(`SELECT id, pepite_id FROM pepite_photos WHERE etat = 'validee' AND pepite_id IN (${marques(ids.length)}) ORDER BY rang`).bind(...ids).all();
    const m = new Map();
    for (const p of results) if (!m.has(p.pepite_id)) m.set(p.pepite_id, { id: p.id, url: `/api/v1/pepites/photo?id=${p.id}` });
    return m;
  }

  // ---------- lecture ----------
  async function etat(ctx) {
    const cfg = configCommunaute(ctx.env);
    const ok = cfg.pepites && (await tablesCommunaute(ctx.env.DB));
    return json(200, { ouvert: ok, categories: CATEGORIES, ambiances: AMBIANCES, dangers: DANGERS, texteMax: TEXTE_MAX, photoMaxOctets: PHOTO_MAX_OCTETS, typesPhoto: TYPES_PHOTO,
      ageMin: AGE_MIN, demandeMinRetours: DEMANDE_MIN_RETOURS, gardienMin: GARDIEN_MIN }, { "cache-control": "public, max-age=60" });
  }

  /**
   * GET /pepites?spots=a,b,c (10 au plus) : les pépites PUBLIQUES de ces spots, pour l'accueil et la liste. Jamais de secret,
   * jamais de pépite « tribu » ni « moi », jamais de position ni de zone : catégorie, texte, photo validée, distanceKm, spot.
   * Un spot absent du catalogue ou fermé par la modération est simplement absent (aucune erreur).
   */
  async function lireSpots(ctx) {
    const brut = ctx.url.searchParams.get("spots") ?? "";
    const ids = [...new Set(brut.split(","))];
    if (!brut || ids.length > SPOTS_MAX || !ids.every((s) => SPOT_RE.test(s))) throw new HttpError(400, "champ_invalide");
    const cfg = configCommunaute(ctx.env);
    const vide = { spots: ids, ouvert: false, pepites: [], gardiens: {} };
    if (!cfg.pepites || !(await tablesCommunaute(ctx.env.DB))) return json(200, vide);
    await limit(ctx, "pepites-lire", ctx.ip, [[120, MIN]]);
    const cache = o.cacheLecture(ctx);
    const db = ctx.env.DB;
    const connus = ids.filter((s) => spotConnu(s));
    const fermes = connus.length
      ? new Set((await db.prepare(`SELECT spot_id FROM spots_sans_retours WHERE spot_id IN (${marques(connus.length)})`).bind(...connus).all()).results.map((r) => r.spot_id))
      : new Set();
    const lus = connus.filter((s) => !fermes.has(s));
    if (!lus.length) return json(200, { ...vide, ouvert: true }, { "cache-control": cache });
    const u = await o.lecteur(ctx);
    const sub = u?.sub ?? null;
    const n = lus.length, ps = `?${n + 1}`;
    const { results } = await db.prepare(
      `SELECT g.id, g.spot_id, g.user_id, g.categorie, g.texte, g.distance_km, g.signe, p.pseudo, p.verifie,
         (SELECT COUNT(*) FROM pepite_mercis m WHERE m.pepite_id = g.id) AS mercis
         ${sub ? `, EXISTS (SELECT 1 FROM pepite_mercis m WHERE m.pepite_id = g.id AND m.user_id = ${ps}) AS mon_merci` : ", 0 AS mon_merci"}
       FROM pepites g LEFT JOIN profils_publics p ON p.user_id = g.user_id
       WHERE g.spot_id IN (${marques(n)}) AND g.type = 'pepite' AND ${filtreVisible(null)}
       ORDER BY mercis DESC, ${sqlMois("g.cree_le")} DESC, g.id DESC LIMIT ${SPOTS_MAX * PAR_SPOT_MAX * 2}`,
    ).bind(...lus, ...(sub ? [sub] : [])).all();
    const masques = await o.masquesDe(ctx, u);
    const rows = await o.filtrerMasques(ctx, results, masques);
    const photos = await premierePhoto(db, rows.map((r) => r.id));
    const parSpot = new Map(), pepites = [];
    for (const r of rows) {
      const photo = photos.get(r.id);
      if (!photo) continue; // sans photo validée, rien n'est montré
      const k = parSpot.get(r.spot_id) ?? 0;
      if (k >= PAR_SPOT_MAX) continue;
      parSpot.set(r.spot_id, k + 1);
      const s = r.signe === 1 && !!r.pseudo;
      pepites.push({ id: r.id, spot: r.spot_id, categorie: r.categorie, texte: r.texte, distanceKm: r.distance_km, photo,
        auteur: { h: await o.empreinte(ctx, r.user_id, r.id, s), pseudo: s ? r.pseudo : null, verifie: s && r.verifie === 1 },
        mercis: r.mercis, monMerci: r.mon_merci === 1, mienne: !!sub && r.user_id === sub });
    }
    return json(200, { spots: ids, ouvert: true, pepites, gardiens: await gardiensDe(db, lus, cacherBloques(masques, (x) => o.hmac(ctx, `bloc|${x}`))) }, { "cache-control": cache });
  }

  async function lire(ctx) {
    if (ctx.url.searchParams.has("spots")) {
      if (ctx.url.searchParams.has("spot")) throw new HttpError(400, "champ_invalide");
      return lireSpots(ctx);
    }
    const spot = ctx.url.searchParams.get("spot") ?? "";
    if (!SPOT_RE.test(spot)) throw new HttpError(400, "champ_invalide");
    const cfg = configCommunaute(ctx.env);
    const vide = { spot, ouvert: false, pepites: [], secrets: [], gardien: null };
    if (!cfg.pepites || !(await tablesCommunaute(ctx.env.DB))) return json(200, vide);
    if (!spotConnu(spot)) throw new HttpError(404, "spot_inconnu");
    await limit(ctx, "pepites-lire", ctx.ip, [[120, MIN]]);
    const cache = o.cacheLecture(ctx);
    const db = ctx.env.DB, now = ctx.now();
    if (await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(spot).first())
      return json(200, { ...vide, ouvert: true, ferme: true }, { "cache-control": cache });
    const u = await o.lecteur(ctx);
    const sub = u?.sub ?? null;
    // G4 (GENS-CONTRAT.md) : à « Merci » égaux, rangées au mois de création puis par identifiant, jamais au jour (ici et
    // dans lireSpots) : le rang d'une pépite signée entre deux pépites dont on connaît le jour ne dit pas le sien.
    const { results } = await db.prepare(
      `SELECT g.id, g.user_id, g.type, g.categorie, g.ambiance, g.activite, g.niveau_min, g.danger, g.texte, g.distance_km, g.zone_lat, g.zone_lon, g.zone_rayon,
         g.visibilite, g.signe, p.pseudo, p.verifie,
         (SELECT COUNT(*) FROM pepite_mercis m WHERE m.pepite_id = g.id) AS mercis
         ${sub ? ", EXISTS (SELECT 1 FROM pepite_mercis m WHERE m.pepite_id = g.id AND m.user_id = ?2) AS mon_merci" : ", 0 AS mon_merci"}
       FROM pepites g LEFT JOIN profils_publics p ON p.user_id = g.user_id
       WHERE g.spot_id = ?1 AND ${filtreVisible(sub ? "?2" : null)} ORDER BY mercis DESC, ${sqlMois("g.cree_le")} DESC, g.id DESC LIMIT 100`,
    ).bind(...(sub ? [spot, sub] : [spot])).all();
    const masques = await o.masquesDe(ctx, u);
    const rows = await o.filtrerMasques(ctx, results, masques);
    const photos = await premierePhoto(db, rows.map((r) => r.id));
    let lp = null, nRetours = 0;
    if (u && rows.some((r) => r.type === "secret" && r.user_id !== sub)) {
      lp = await o.profil(ctx, sub);
      nRetours = await retoursPropres(db, sub, now);
    }
    const pepites = [], secrets = [];
    for (const r of rows) {
      const photo = photos.get(r.id);
      if (!photo) continue; // sans photo validée, rien n'est montré
      const s = r.signe === 1 && !!r.pseudo;
      const auteur = { h: await o.empreinte(ctx, r.user_id, r.id, s), pseudo: s ? r.pseudo : null, verifie: s && r.verifie === 1 };
      const mienne = !!sub && r.user_id === sub;
      if (r.type === "pepite") {
        pepites.push({ id: r.id, categorie: r.categorie, texte: r.texte, distanceKm: r.distance_km, photo, auteur, mercis: r.mercis, monMerci: r.mon_merci === 1,
          tribu: r.visibilite === "tribu" && !mienne, mienne });
      } else {
        const acces = await accesSecret(db, r, sub);
        const d = await peutDemander(db, { id: r.id, niveau_min: r.niveau_min }, u, acces, lp, nRetours, now);
        secrets.push({ id: r.id, ambiance: r.ambiance, activite: r.activite, niveauMin: r.niveau_min, danger: r.danger, texte: r.texte, region: regionDe(spot),
          zone: { lat: r.zone_lat, lon: r.zone_lon, rayon: r.zone_rayon }, photo, auteur, mercis: r.mercis, monMerci: r.mon_merci === 1,
          tribu: r.visibilite === "tribu" && !mienne, mienne, acces, peutDemander: d.peut, pourquoi: d.pourquoi });
      }
    }
    return json(200, { spot, ouvert: true, pepites, secrets, gardien: await gardienDe(db, spot, cacherBloques(masques, (x) => o.hmac(ctx, `bloc|${x}`))) }, { "cache-control": cache });
  }

  /**
   * Position exacte : l'auteur ; le fondateur PENDANT la relecture (en attente, discrète, signalée, alerte locale ouverte) ;
   * ou, pour un secret publié, pas en « Moi seul », sans alerte locale ouverte : membre accepté ou d'une tribu choisie.
   */
  async function position(ctx) {
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!G_RE.test(id)) throw introuvable();
    if (!(await tablesCommunaute(ctx.env.DB))) throw introuvable();
    const u = await o.lecteur(ctx);
    if (!u) throw introuvable();
    await limit(ctx, "pepites-position", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB;
    const g = await db.prepare("SELECT * FROM pepites WHERE id = ?1").bind(id).first();
    if (!g) throw introuvable();
    let ok = g.user_id === u.sub || (o.estFondateur(ctx, u) && (await enRelecture(db, g)));
    if (!ok && configCommunaute(ctx.env).pepites && g.type === "secret" && g.statut === "publiee" && g.visibilite !== "moi") {
      const alerte = await db.prepare("SELECT 1 AS x FROM alertes_locales WHERE cible_type = 'spot' AND cible_id = ?1 AND ouvert = 1 LIMIT 1").bind(g.spot_id).first();
      if (!alerte) ok = ["tribu", "accepte"].includes(await accesSecret(db, g, u.sub));
    }
    if (!ok) throw introuvable();
    return json(200, { id: g.id, lat: g.lat, lon: g.lon }, { "cache-control": "private, no-store" });
  }

  /** Une pépite est-elle dans la file du fondateur ? (en attente, discrète, signalée, ou alerte « Je suis du coin » ouverte) */
  async function enRelecture(db, g) {
    if (["en_attente", "discrete"].includes(g.statut)) return true;
    return !!(await db.prepare(
      `SELECT 1 AS x WHERE EXISTS (SELECT 1 FROM signalements_contenus WHERE cible_type = 'pepite' AND cible_id = ?1 AND ouvert = 1)
         OR EXISTS (SELECT 1 FROM alertes_locales WHERE ouvert = 1 AND ((cible_type = 'pepite' AND cible_id = ?1) OR (cible_type = 'spot' AND cible_id = ?2)))`,
    ).bind(g.id, g.spot_id).first());
  }

  // ---------- déposer ----------
  async function deposer(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 2048);
    const v0 = validerPepite(body);
    if (!v0.ok) {
      logEvent({ evt: "pepites", status: v0.status, reason: v0.code });
      throw new HttpError(v0.status, v0.code);
    }
    const v = v0.v;
    if (!spotConnu(v.spot) || !Object.hasOwn(POSITIONS, v.spot)) throw new HttpError(400, "spot_inconnu");
    const [slat, slon] = POSITIONS[v.spot];
    if (distanceM(v.lat, v.lon, slat, slon) > DISTANCE_MAX_M) throw new HttpError(400, "trop_loin");
    const f = filtrerConseil(body.texte, { max: TEXTE_MAX });
    if (!f.ok || !f.texte) {
      const raison = f.ok ? "longueur" : f.raison;
      logEvent({ evt: "pepites", status: 422, reason: `texte_${raison}` });
      throw erreur(HttpError, 422, "texte_refuse", { raison });
    }
    const { p } = await o.ecrivain(ctx, u);
    if (v.signe && !p.pseudo) throw new HttpError(400, "pseudo_requis");
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT user_id, statut, zone_lat, zone_lon, zone_rayon FROM pepites WHERE id = ?1").bind(v.id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "deja_publie");
      const ph = await db.prepare("SELECT id, cree_le FROM pepite_photos WHERE pepite_id = ?1 AND rang = 1").bind(v.id).first();
      return json(200, { id: v.id, statut: deja.statut, zone: deja.zone_lat === null ? null : { lat: deja.zone_lat, lon: deja.zone_lon, rayon: deja.zone_rayon },
        photo: ph ? { id: ph.id, envoi: `/api/v1/pepites/photo?id=${ph.id}`, expireLe: ph.cree_le + DELAI_ENVOI_MS } : null });
    }
    if (await db.prepare("SELECT 1 AS x FROM spots_sans_retours WHERE spot_id = ?1").bind(v.spot).first()) throw new HttpError(403, "spot_ferme");
    await tribusDuMembre(db, u.sub, v.tribus);
    if (await db.prepare("SELECT 1 AS x FROM pepites WHERE user_id = ?1 AND texte_norme = ?2 AND spot_id <> ?3 LIMIT 1").bind(u.sub, f.norme, v.spot).first()) {
      logEvent({ evt: "pepites", status: 422, reason: "texte_doublon" });
      throw erreur(HttpError, 422, "texte_refuse", { raison: "doublon" });
    }
    const c = await db.prepare(
      "SELECT SUM(CASE WHEN type = 'pepite' THEN 1 ELSE 0 END) AS pep, SUM(CASE WHEN type = 'secret' THEN 1 ELSE 0 END) AS sec, SUM(CASE WHEN statut = 'en_attente' THEN 1 ELSE 0 END) AS att FROM pepites WHERE user_id = ?1",
    ).bind(u.sub).first();
    if ((c?.att ?? 0) >= 10 || (v.type === "pepite" ? (c?.pep ?? 0) >= 100 : (c?.sec ?? 0) >= 20)) throw new HttpError(409, "pepites_max");
    const { n: file } = await db.prepare("SELECT COUNT(*) AS n FROM pepites WHERE statut = 'en_attente'").first();
    if (file >= cfg.pepitesFileMax) {
      logEvent({ evt: "pepites", status: 503, reason: "file_pleine" });
      throw new HttpError(503, "file_pleine");
    }
    await o.ecritures(ctx, u.sub);
    await limit(ctx, v.type === "pepite" ? "pepites-deposer" : "pepites-secret", u.sub, [[v.type === "pepite" ? 5 : 2, DAY]]);
    await limit(ctx, "pepites-photo", u.sub, [[10, HOUR], [20, DAY]]);
    if (!(await guardCall(ctx.env, `day:pepites:${jour(now)}`, "/budget", { limit: cfg.pepitesBudget })).ok) {
      logEvent({ evt: "pepites", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "pepites_pleines");
    }
    if (!(await guardCall(ctx.env, `day:pepites-photos:${jour(now)}`, "/budget", { limit: cfg.pepitesPhotosBudget })).ok) {
      logEvent({ evt: "pepites", status: 503, reason: "plafond_photos" });
      throw new HttpError(503, "photos_pleines");
    }
    const zone = v.type === "secret" ? await zoneDuSecret(ctx.cfg.hashKey, v.lat, v.lon) : null;
    const photoId = idAleatoire("p_");
    const stmts = [
      db.prepare(`INSERT INTO pepites (id, spot_id, user_id, type, categorie, ambiance, activite, niveau_min, danger, texte, texte_norme, lat, lon, distance_km,
          zone_lat, zone_lon, zone_rayon, visibilite, signe, statut, cree_le, maj_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, 'en_attente', ?20, ?20)`)
        .bind(v.id, v.spot, u.sub, v.type, v.categorie, v.ambiance, v.activite, v.niveauMin, v.danger, f.texte, f.norme.slice(0, 130), v.lat, v.lon,
          Math.min(30, distanceKmArrondie(v.lat, v.lon, slat, slon)), zone?.lat ?? null, zone?.lon ?? null, zone?.rayon ?? null, v.visibilite, v.signe ? 1 : 0, now),
      db.prepare("INSERT INTO pepite_photos (id, pepite_id, user_id, rang, type, cle_r2, etat, cree_le, maj_le) VALUES (?1, ?2, ?3, 1, ?4, ?5, 'envoi', ?6, ?6)")
        .bind(photoId, v.id, u.sub, v.photo.type, `pepites/${v.id}/${photoId}`, now),
      ...v.tribus.map((tr) => db.prepare("INSERT INTO pepite_tribus (pepite_id, tribu_id, cree_le) VALUES (?1, ?2, ?3)").bind(v.id, tr, now)),
    ];
    try {
      await db.batch(stmts);
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    logEvent({ evt: "pepites", status: 201, reason: v.type });
    return json(201, { id: v.id, statut: "en_attente", zone, photo: { id: photoId, envoi: `/api/v1/pepites/photo?id=${photoId}`, expireLe: now + DELAI_ENVOI_MS } });
  }

  async function photoEnvoi(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!P_RE.test(id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const ph = await db.prepare("SELECT * FROM pepite_photos WHERE id = ?1 AND user_id = ?2").bind(id, u.sub).first();
    if (!ph) throw introuvable();
    if (ph.etat !== "envoi" || ph.cree_le < now - DELAI_ENVOI_MS) throw new HttpError(409, "envoi_expire");
    const type = (ctx.request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== ph.type) throw new HttpError(415, "photo_type");
    if (Number(ctx.request.headers.get("content-length") ?? 0) > PHOTO_MAX_OCTETS) throw new HttpError(413, "photo_trop_lourde");
    await limit(ctx, "pepites-photo-envoi", u.sub, [[20, HOUR]]);
    const octets = await lireOctetsBornes(ctx.request, PHOTO_MAX_OCTETS); // corps par morceaux : coupé dès 2 Mio dépassés
    if (!octets) throw new HttpError(413, "photo_trop_lourde");
    if (!octets.length) throw new HttpError(400, "champ_invalide");
    const propre = nettoyerImage(octets, ph.type); // EXIF, GPS, XMP, commentaires, MPF, vidéo des Motion Photos : retirés
    if (!propre.ok) {
      logEvent({ evt: "pepites", status: 415, reason: `photo_${propre.raison}` });
      throw new HttpError(415, "photo_type");
    }
    try {
      await ctx.env.RETOURS_PHOTOS.put(ph.cle_r2, propre.octets, { httpMetadata: { contentType: ph.type } });
    } catch {
      throw new HttpError(503, "unavailable");
    }
    await db.prepare("UPDATE pepite_photos SET etat = 'attente', octets = ?2, maj_le = ?3 WHERE id = ?1").bind(id, propre.octets.length, now).run();
    return json(200, { photo: id, etat: "attente" });
  }

  async function photoLire(ctx) {
    const id = ctx.url.searchParams.get("id") ?? "";
    if (!P_RE.test(id)) throw new HttpError(400, "champ_invalide");
    if (!(await tablesCommunaute(ctx.env.DB))) throw introuvable();
    await limit(ctx, "pepites-photo-lire", ctx.ip, [[300, MIN]]);
    const db = ctx.env.DB;
    const ph = await db.prepare("SELECT p.id, p.cle_r2, p.type, p.etat, p.pepite_id, g.user_id, g.statut, g.visibilite, g.type AS genre FROM pepite_photos p JOIN pepites g ON g.id = p.pepite_id WHERE p.id = ?1").bind(id).first();
    if (!ph) throw introuvable();
    const u = await o.lecteur(ctx);
    let prive = true, ok = false;
    if (u && o.estFondateur(ctx, u) && ["attente", "validee"].includes(ph.etat)) ok = true;
    else if (ph.etat === "validee") {
      if (u && ph.user_id === u.sub && ph.statut !== "refusee") ok = true;
      else if (configCommunaute(ctx.env).pepites && (await visiblePour(db, ph.pepite_id, u?.sub ?? null))) {
        ok = true;
        // La photo d'un secret n'est jamais gardée par un cache partagé : « Je suis du coin » doit la couper aussitôt.
        prive = ph.visibilite !== "public" || ph.genre === "secret";
      }
    }
    if (!ok) throw introuvable();
    const obj = ctx.env.RETOURS_PHOTOS ? await ctx.env.RETOURS_PHOTOS.get(ph.cle_r2) : null;
    if (!obj) throw introuvable();
    return new Response(obj.body, {
      status: 200,
      headers: {
        "content-type": ph.type, "cache-control": prive ? "private, no-store" : "public, max-age=60", "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; frame-ancestors 'none'", "content-disposition": "inline",
        "cross-origin-resource-policy": prive ? "same-site" : "cross-origin",
      },
    });
  }

  // ---------- auteur ----------
  async function mienneOu404(ctx, id) {
    const u = await requireUser(ctx);
    const g = await ctx.env.DB.prepare("SELECT * FROM pepites WHERE id = ?1 AND user_id = ?2").bind(id, u.sub).first();
    if (!g) throw introuvable();
    return { u, g };
  }
  /** Plus visible (moi → tribu → public, ou une tribu de plus) : retour en relecture. Moins visible : immédiat. */
  async function visibilite(ctx) {
    await ouvert(ctx);
    const body = await o.lireCorps(ctx, 1024);
    if (typeof body.id !== "string" || !G_RE.test(body.id) || !VISIBILITES.includes(body.visibilite)) throw new HttpError(400, "champ_invalide");
    const tr = absent(body.tribus) ? [] : body.tribus;
    if (!Array.isArray(tr) || tr.length > 20 || new Set(tr).size !== tr.length || !tr.every((x) => typeof x === "string" && T_RE.test(x))) throw new HttpError(400, "champ_invalide");
    if ((body.visibilite === "tribu" && !tr.length) || (body.visibilite === "moi" && tr.length)) throw new HttpError(400, "champ_invalide");
    const { u, g } = await mienneOu404(ctx, body.id);
    await o.ecrivain(ctx, u);
    if (g.statut === "refusee" || g.statut === "masquee") throw new HttpError(409, "statut_bloque");
    const db = ctx.env.DB, now = ctx.now();
    await tribusDuMembre(db, u.sub, tr);
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "pepites-visibilite", u.sub, [[20, DAY]]);
    const { results: avant } = await db.prepare("SELECT tribu_id FROM pepite_tribus WHERE pepite_id = ?1").bind(g.id).all();
    const anciennes = new Set(avant.map((x) => x.tribu_id));
    const plus = rang(body.visibilite) > rang(g.visibilite) || tr.some((x) => !anciennes.has(x));
    const moins = rang(body.visibilite) < rang(g.visibilite);
    const statut = plus && g.statut === "publiee" ? "en_attente" : g.statut;
    await db.batch([
      // maj_le = entrée en relecture : la tâche de nuit compte les 30 jours à partir d'ici, jamais depuis la création.
      db.prepare("UPDATE pepites SET visibilite = ?2, statut = ?3, maj_le = ?4 WHERE id = ?1").bind(g.id, body.visibilite, statut, now),
      // Moins visible : les accès accordés et les demandes en cours sont retirés tout de suite (comme « garder discret »).
      ...(moins ? [db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE pepite_id = ?1 AND etat IN ('attente','acceptee')").bind(g.id, now)] : []),
      db.prepare("DELETE FROM pepite_tribus WHERE pepite_id = ?1").bind(g.id),
      ...tr.map((x) => db.prepare("INSERT INTO pepite_tribus (pepite_id, tribu_id, cree_le) VALUES (?1, ?2, ?3)").bind(g.id, x, now)),
    ]);
    if (g.visibilite === "public" || body.visibilite === "public") await recalculerGardien(db, g.spot_id, now);
    return json(200, { id: g.id, visibilite: body.visibilite, statut });
  }

  async function retirer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !G_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const { u, g } = await mienneOu404(ctx, body.id);
    await o.ecritures(ctx, u.sub);
    const db = ctx.env.DB, now = ctx.now();
    await db.batch(effacerPepite(db, g.id, now));
    await recalculerGardien(db, g.spot_id, now);
    await effacerPhotosR2(ctx.env, ctx.now, logEvent);
    return json(200, { ok: true });
  }

  async function miennes(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, pepites: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "pepites-miennes", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB;
    const { results } = await db.prepare(
      `SELECT g.*, (SELECT COUNT(*) FROM pepite_mercis m WHERE m.pepite_id = g.id) AS mercis,
         (SELECT COUNT(*) FROM secret_demandes d WHERE d.pepite_id = g.id AND d.etat = 'acceptee') AS n_acces,
         (SELECT COUNT(*) FROM secret_demandes d WHERE d.pepite_id = g.id AND d.etat = 'attente') AS n_dem
       FROM pepites g WHERE g.user_id = ?1 ORDER BY g.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    const ids = results.map((g) => g.id);
    const photos = ids.length ? (await db.prepare(`SELECT id, pepite_id, etat, motif FROM pepite_photos WHERE pepite_id IN (${marques(ids.length)}) ORDER BY rang`).bind(...ids).all()).results : [];
    const tribus = ids.length ? (await db.prepare(`SELECT pepite_id, tribu_id FROM pepite_tribus WHERE pepite_id IN (${marques(ids.length)})`).bind(...ids).all()).results : [];
    return json(200, {
      ouvert: configCommunaute(ctx.env).pepites,
      pepites: results.map((g) => {
        const ph = photos.find((x) => x.pepite_id === g.id);
        return {
          id: g.id, spot: g.spot_id, type: g.type, categorie: g.categorie, ambiance: g.ambiance, activite: g.activite, niveauMin: g.niveau_min, danger: g.danger,
          texte: g.texte, position: { lat: g.lat, lon: g.lon }, distanceKm: g.distance_km, region: regionDe(g.spot_id),
          zone: g.zone_lat === null ? null : { lat: g.zone_lat, lon: g.zone_lon, rayon: g.zone_rayon },
          visibilite: g.visibilite, tribus: tribus.filter((x) => x.pepite_id === g.id).map((x) => x.tribu_id), signe: g.signe === 1,
          statut: g.statut, motif: g.statut === "discrete" ? "local" : g.motif, photo: ph ? { id: ph.id, etat: ph.etat, motif: ph.motif } : null,
          acces: g.n_acces, demandes: g.n_dem, mercis: g.mercis, creeLe: g.cree_le,
        };
      }),
    }, { "cache-control": "private, no-store" });
  }

  // ---------- merci, signaler, « Je suis du coin » ----------
  async function merci(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.pepite !== "string" || !G_RE.test(body.pepite)) throw new HttpError(400, "champ_invalide");
    if (!absent(body.merci) && typeof body.merci !== "boolean") throw new HttpError(400, "champ_invalide");
    const oui = body.merci !== false;
    const db = ctx.env.DB, now = ctx.now();
    const g = await visiblePour(db, body.pepite, u.sub);
    if (!g) throw introuvable();
    if (g.user_id === u.sub) throw new HttpError(403, "propre_pepite");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "retours-merci", u.sub, [[100, DAY]]); // compteur commun avec les « Merci » des retours
    await t.ensureAccount(ctx, u.sub);
    if (oui) await db.prepare("INSERT INTO pepite_mercis (pepite_id, user_id, cree_le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(g.id, u.sub, now).run();
    else await db.prepare("DELETE FROM pepite_mercis WHERE pepite_id = ?1 AND user_id = ?2").bind(g.id, u.sub).run();
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM pepite_mercis WHERE pepite_id = ?1").bind(g.id).first();
    await recalculerGardien(db, g.spot_id, now);
    return json(200, { ok: true, merci: oui, mercis: n });
  }

  async function signaler(ctx) {
    await ouvert(ctx);
    const u = await t.optionalUser(ctx);
    const body = await o.lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    if (typeof body.pepite !== "string" || !G_RE.test(body.pepite) || !MOTIFS_CONTENU.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    const db = ctx.env.DB, now = ctx.now();
    const g = await visiblePour(db, body.pepite, u?.sub ?? null);
    if (!g) throw introuvable();
    if (u && g.user_id === u.sub) throw new HttpError(403, "propre_pepite");
    const { n, accuse } = await o.signalerContenu(ctx, { type: "pepite", id: g.id, u, motif: body.motif, precision, illegal });
    if (n >= 3 && g.statut === "publiee") {
      await db.batch([
        db.prepare("UPDATE pepites SET statut = 'masquee', motif = 'signalements', maj_le = ?2 WHERE id = ?1 AND statut = 'publiee'").bind(g.id, now),
        db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_masque', 'signalements', ?2)").bind(g.id, now),
        ...((await tablesMotifs(db))
          ? [exposePour(db, g.user_id, { type: "pepite", cibleId: g.id, spot: g.spot_id, decision: "mise_en_retrait", motif: "signalements", automatique: "decision", signalements: n, dateContenu: g.cree_le, now })]
          : []),
      ]);
      await recalculerGardien(db, g.spot_id, now);
      logEvent({ evt: "pepites", reason: "auto_masque" });
    }
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  /** « Je suis du coin : ce spot doit rester discret ». Un appui suffit : protéger le lieu passe avant tout. */
  async function local(ctx) {
    await ouvert(ctx);
    const { u } = await o.ecrivain(ctx);
    const body = await o.lireCorps(ctx, 256);
    const db = ctx.env.DB, now = ctx.now();
    let type, cible;
    if (typeof body.pepite === "string" && absent(body.spot)) {
      if (!G_RE.test(body.pepite)) throw new HttpError(400, "champ_invalide");
      const g = await visiblePour(db, body.pepite, u.sub);
      if (!g) throw introuvable();
      if (g.user_id === u.sub) throw new HttpError(403, "propre_pepite");
      type = "pepite"; cible = g.id;
    } else if (typeof body.spot === "string" && absent(body.pepite)) {
      if (!SPOT_RE.test(body.spot)) throw new HttpError(400, "champ_invalide");
      if (!spotConnu(body.spot)) throw new HttpError(400, "spot_inconnu");
      type = "spot"; cible = body.spot;
    } else throw new HttpError(400, "champ_invalide");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "pepites-local", u.sub, [[5, DAY]]);
    if (!(await guardCall(ctx.env, `day:locaux:${jour(now)}`, "/budget", { limit: configCommunaute(ctx.env).locauxBudget })).ok) {
      logEvent({ evt: "pepites", status: 503, reason: "plafond_locaux" });
      throw new HttpError(503, "pepites_pleines");
    }
    const stmts = [db.prepare("INSERT INTO alertes_locales (cible_type, cible_id, user_id, ouvert, cree_le) VALUES (?1, ?2, ?3, 1, ?4) ON CONFLICT(cible_type, cible_id, user_id) DO UPDATE SET ouvert = 1, cree_le = excluded.cree_le")
      .bind(type, cible, u.sub, now)];
    // Exposé des motifs (DSA art. 17) aux auteurs touchés par cette mise en retrait automatique, une seule fois par alerte.
    const motifs = await tablesMotifs(db);
    const auto = { type: "pepite", decision: "mise_en_retrait", motif: "local", regle: "local", automatique: "decision", now };
    if (type === "pepite") {
      const g = await db.prepare("SELECT id, user_id, spot_id, statut, cree_le FROM pepites WHERE id = ?1").bind(cible).first();
      if (motifs && g?.statut === "publiee") stmts.push(exposePour(db, g.user_id, { ...auto, cibleId: g.id, spot: g.spot_id, dateContenu: g.cree_le }));
      stmts.push(db.prepare("UPDATE pepites SET statut = 'discrete', maj_le = ?2 WHERE id = ?1 AND statut = 'publiee'").bind(cible, now));
      stmts.push(db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, 'auto_discret', 'local', ?2)").bind(cible, now));
    } else if (motifs && !(await db.prepare("SELECT 1 AS x FROM alertes_locales WHERE cible_type = 'spot' AND cible_id = ?1 AND ouvert = 1 LIMIT 1").bind(cible).first())) {
      // Première alerte ouverte sur ce spot : ses spots secrets partagés sont cachés aux autres jusqu'à l'examen.
      stmts.unshift(exposesSelect(db, "SELECT user_id, id AS cible_id, spot_id FROM pepites WHERE spot_id = ?1 AND type = 'secret' AND statut = 'publiee' AND visibilite <> 'moi'",
        [cible], auto));
    }
    await db.batch(stmts);
    logEvent({ evt: "pepites", status: 202, reason: `local_${type}` });
    return json(202, { ok: true });
  }

  // ---------- demander à l'auteur ----------
  async function demander(ctx) {
    const cfg = await ouvert(ctx);
    const { u, p } = await o.ecrivain(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.id !== "string" || !D_RE.test(body.id) || typeof body.secret !== "string" || !G_RE.test(body.secret)) throw new HttpError(400, "champ_invalide");
    if (!p.pseudo) throw new HttpError(403, "pseudo_requis");
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT user_id, etat FROM secret_demandes WHERE id = ?1").bind(body.id).first();
    if (deja) {
      if (deja.user_id !== u.sub) throw new HttpError(409, "demande_existe");
      return json(200, { id: body.id, etat: deja.etat });
    }
    const g = await visiblePour(db, body.secret, u.sub);
    if (!g || g.type !== "secret") throw introuvable();
    if (g.user_id === u.sub) throw new HttpError(400, "propre_secret");
    const acces = await accesSecret(db, g, u.sub);
    if (acces !== "aucun") throw new HttpError(409, "demande_existe");
    if ((await retoursPropres(db, u.sub, now)) < DEMANDE_MIN_RETOURS) throw new HttpError(403, "demande_retours");
    if (niveauTropBas(p.niveau, g.niveau_min)) throw new HttpError(403, "demande_niveau");
    const ancienne = await db.prepare("SELECT id, etat, decide_le FROM secret_demandes WHERE pepite_id = ?1 AND user_id = ?2").bind(g.id, u.sub).first();
    if (ancienne?.etat === "refusee" && (ancienne.decide_le ?? 0) > now - REFUS_DEMANDE_MS) throw new HttpError(409, "demande_refusee_recente");
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM secret_demandes WHERE user_id = ?1 AND etat = 'attente'").bind(u.sub).first();
    if (n >= 30) throw new HttpError(409, "demandes_max");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "pepites-demander", u.sub, [[5, DAY]]);
    if (!(await guardCall(ctx.env, `day:demandes:${jour(now)}`, "/budget", { limit: cfg.demandesBudget })).ok) throw new HttpError(503, "demandes_pleines");
    if (ancienne) await db.prepare("UPDATE secret_demandes SET id = ?2, etat = 'attente', cree_le = ?3, decide_le = NULL WHERE id = ?1").bind(ancienne.id, body.id, now).run();
    else await db.prepare("INSERT INTO secret_demandes (id, pepite_id, user_id, etat, cree_le) VALUES (?1, ?2, ?3, 'attente', ?4)").bind(body.id, g.id, u.sub, now).run();
    logEvent({ evt: "pepites", status: 201, reason: "demande" });
    return json(201, { id: body.id, etat: "attente" });
  }

  async function demandesLire(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, recues: [], envoyees: [] });
    const u = await requireUser(ctx);
    await limit(ctx, "pepites-demandes", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB;
    // L'auteur voit seulement : pseudo, niveau, nombre de retours publiés, mois d'inscription, badge vérifié. Jamais de texte.
    const { results: recues } = await db.prepare(
      `SELECT d.id, d.pepite_id, d.etat, d.cree_le, p.pseudo, p.niveau, p.verifie, p.cree_le AS membre_le,
         (SELECT COUNT(*) FROM retours r WHERE r.user_id = d.user_id AND r.etat = 'visible') AS n_retours
       FROM secret_demandes d JOIN pepites g ON g.id = d.pepite_id LEFT JOIN profils_publics p ON p.user_id = d.user_id
       WHERE g.user_id = ?1 AND d.etat IN ('attente','acceptee') ORDER BY d.cree_le DESC LIMIT 200`,
    ).bind(u.sub).all();
    const { results: envoyees } = await db.prepare("SELECT id, pepite_id, etat, cree_le FROM secret_demandes WHERE user_id = ?1 ORDER BY cree_le DESC LIMIT 200").bind(u.sub).all();
    return json(200, {
      ouvert: configCommunaute(ctx.env).pepites,
      recues: recues.map((d) => ({ id: d.id, secret: d.pepite_id, etat: d.etat,
        demandeur: { pseudo: d.pseudo, niveau: d.niveau, retours: d.n_retours, membreDepuis: d.membre_le ? jour(d.membre_le).slice(0, 7) : null, verifie: d.verifie === 1 },
        creeLe: jour(d.cree_le) })),
      envoyees: envoyees.map((d) => ({ id: d.id, secret: d.pepite_id, etat: d.etat, creeLe: jour(d.cree_le) })),
    }, { "cache-control": "private, no-store" });
  }

  /** L'auteur du secret SEUL décide : ni le fondateur, ni une tribu. */
  async function demandeDecider(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.demande !== "string" || !D_RE.test(body.demande) || typeof body.accepter !== "boolean") throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const d = await db.prepare("SELECT d.id, d.etat FROM secret_demandes d JOIN pepites g ON g.id = d.pepite_id WHERE d.id = ?1 AND g.user_id = ?2").bind(body.demande, u.sub).first();
    if (!d) throw introuvable();
    if (d.etat !== "attente") throw new HttpError(409, "deja_decidee");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "pepites-decider", u.sub, [[60, DAY]]);
    const e = body.accepter ? "acceptee" : "refusee";
    await db.prepare("UPDATE secret_demandes SET etat = ?2, decide_le = ?3 WHERE id = ?1 AND etat = 'attente'").bind(d.id, e, now).run();
    return json(200, { id: d.id, etat: e });
  }
  async function demandeRetirer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.demande !== "string" || !D_RE.test(body.demande)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const d = await db.prepare("SELECT id FROM secret_demandes WHERE id = ?1 AND user_id = ?2 AND etat IN ('attente','acceptee')").bind(body.demande, u.sub).first();
    if (!d) throw introuvable();
    await db.prepare("UPDATE secret_demandes SET etat = 'retiree', decide_le = ?2 WHERE id = ?1").bind(d.id, ctx.now()).run();
    return json(200, { ok: true });
  }
  /** L'auteur retire un accès tout de suite (pas de nouvelle demande avant 90 jours). */
  async function accesRetirer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.demande !== "string" || !D_RE.test(body.demande)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const d = await db.prepare("SELECT d.id FROM secret_demandes d JOIN pepites g ON g.id = d.pepite_id WHERE d.id = ?1 AND g.user_id = ?2 AND d.etat = 'acceptee'").bind(body.demande, u.sub).first();
    if (!d) throw introuvable();
    await db.prepare("UPDATE secret_demandes SET etat = 'refusee', decide_le = ?2 WHERE id = ?1").bind(d.id, ctx.now()).run();
    return json(200, { ok: true });
  }

  return {
    "GET /api/v1/pepites/etat": ["pepites_etat", etat, { csrf: false }],
    "GET /api/v1/pepites": ["pepites_lire", lire, { csrf: false }],
    "GET /api/v1/pepites/position": ["pepites_position", position, { csrf: false }],
    "POST /api/v1/pepites": ["pepites_deposer", deposer],
    "PUT /api/v1/pepites/photo": ["pepites_photo_envoi", photoEnvoi],
    "GET /api/v1/pepites/photo": ["pepites_photo", photoLire, { csrf: false }],
    "POST /api/v1/pepites/visibilite": ["pepites_visibilite", visibilite],
    "POST /api/v1/pepites/retirer": ["pepites_retirer", retirer],
    "GET /api/v1/pepites/miennes": ["pepites_miennes", miennes, { csrf: false }],
    "POST /api/v1/pepites/merci": ["pepites_merci", merci],
    "POST /api/v1/pepites/signaler": ["pepites_signaler", signaler],
    "POST /api/v1/pepites/local": ["pepites_local", local],
    "POST /api/v1/pepites/demandes": ["pepites_demander", demander],
    "GET /api/v1/pepites/demandes": ["pepites_demandes", demandesLire, { csrf: false }],
    "POST /api/v1/pepites/demandes/decider": ["pepites_decider", demandeDecider],
    "POST /api/v1/pepites/demandes/retirer": ["pepites_demande_retirer", demandeRetirer],
    "POST /api/v1/pepites/acces/retirer": ["pepites_acces_retirer", accesRetirer],
  };
}

/** Effacement complet d'une pépite : photo (objet R2 mis en file), accès, demandes, « Merci », partages, alertes, signalements. */
export function effacerPepite(db, id, now) {
  return [
    db.prepare("INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE pepite_id = ?1").bind(id, now),
    db.prepare("DELETE FROM pepite_photos WHERE pepite_id = ?1").bind(id),
    db.prepare("DELETE FROM pepite_mercis WHERE pepite_id = ?1").bind(id),
    db.prepare("DELETE FROM secret_demandes WHERE pepite_id = ?1").bind(id),
    db.prepare("DELETE FROM pepite_tribus WHERE pepite_id = ?1").bind(id),
    db.prepare("DELETE FROM alertes_locales WHERE cible_type = 'pepite' AND cible_id = ?1").bind(id),
    db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'pepite' AND cible_id = ?1").bind(id),
    db.prepare("DELETE FROM pepites WHERE id = ?1").bind(id),
  ];
}

/** Suppression du compte (TRIBU-CONTRAT.md § D, B). */
export function instructionsSuppressionPepites(db, sub, now) {
  const p = (sql) => db.prepare(sql).bind(sub);
  const miennes = "SELECT id FROM pepites WHERE user_id = ?1";
  return [
    db.prepare(`INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE user_id = ?1 OR pepite_id IN (${miennes})`).bind(sub, now),
    p(`DELETE FROM pepite_photos WHERE user_id = ?1 OR pepite_id IN (${miennes})`),
    p(`DELETE FROM pepite_mercis WHERE user_id = ?1 OR pepite_id IN (${miennes})`),
    p(`DELETE FROM secret_demandes WHERE user_id = ?1 OR pepite_id IN (${miennes})`),
    p(`DELETE FROM pepite_tribus WHERE pepite_id IN (${miennes})`),
    p(`DELETE FROM signalements_contenus WHERE cible_type = 'pepite' AND cible_id IN (${miennes})`),
    // « Je suis du coin » : les alertes OUVERTES de ce membre restent, sans auteur, jusqu'à l'examen (elles protègent un
    // lieu) ; les closes partent. Celles qui visent ses propres pépites partent avec elles.
    p(`DELETE FROM alertes_locales WHERE (user_id = ?1 AND ouvert = 0) OR (cible_type = 'pepite' AND cible_id IN (${miennes}))`),
    p("UPDATE alertes_locales SET user_id = NULL WHERE user_id = ?1"),
    p("DELETE FROM pepites WHERE user_id = ?1"),
    p("DELETE FROM gardiens_spots WHERE user_id = ?1"),
  ];
}

/** Tâche de nuit : relecture sans décision 30 jours après l'ENTRÉE en relecture (maj_le, posé au dépôt et à chaque passage
 *  « plus visible ») : refusée, « delai » ; places de photo inutilisées après 1 h (effacées avec leur pépite) ; demandes sans
 *  réponse après 30 jours (« expiree ») ; alertes sans auteur déjà examinées. */
export const PURGE_DEMANDES_MS = 30 * DAY; // demande expirée effacée 30 jours après son expiration
export function nuitPepites(db, now, motifs = false) {
  const orphelines = "SELECT pepite_id FROM pepite_photos WHERE etat = 'envoi' AND cree_le < ?1";
  const vieilles = "statut = 'en_attente' AND maj_le < ?1";
  return [
    // Exposé des motifs (DSA art. 17) des refus pour délai, AVANT le changement d'état (même lot).
    ...(motifs ? [exposesSelect(db, `SELECT user_id, id AS cible_id, spot_id FROM pepites WHERE ${vieilles}`, [now - DELAI_RELECTURE_MS],
      { type: "pepite", decision: "refus", motif: "delai", automatique: "decision", now })] : []),
    db.prepare(`INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT p.cle_r2, ?2 FROM pepite_photos p JOIN pepites g ON g.id = p.pepite_id WHERE g.statut = 'en_attente' AND g.maj_le < ?1`).bind(now - DELAI_RELECTURE_MS, now),
    db.prepare(`UPDATE pepite_photos SET etat = 'refusee', motif = 'delai', maj_le = ?2 WHERE pepite_id IN (SELECT id FROM pepites WHERE ${vieilles})`).bind(now - DELAI_RELECTURE_MS, now),
    db.prepare(`INSERT INTO journal_moderation (cible, action, motif, le) SELECT id, 'delai', 'delai', ?2 FROM pepites WHERE ${vieilles}`).bind(now - DELAI_RELECTURE_MS, now),
    db.prepare(`UPDATE pepites SET statut = 'refusee', motif = 'delai', maj_le = ?2 WHERE ${vieilles}`).bind(now - DELAI_RELECTURE_MS, now),
    db.prepare(`INSERT OR IGNORE INTO photos_a_effacer (cle_r2, cree_le) SELECT cle_r2, ?2 FROM pepite_photos WHERE pepite_id IN (${orphelines})`).bind(now - DELAI_ENVOI_MS, now),
    db.prepare(`DELETE FROM pepite_tribus WHERE pepite_id IN (${orphelines})`).bind(now - DELAI_ENVOI_MS),
    db.prepare(`DELETE FROM pepites WHERE id IN (${orphelines})`).bind(now - DELAI_ENVOI_MS), // la photo part avec (ON DELETE CASCADE)
    db.prepare("DELETE FROM pepite_photos WHERE etat = 'envoi' AND cree_le < ?1").bind(now - DELAI_ENVOI_MS),
    // Demandes expirées depuis plus de 30 jours effacées (privacy.html : « une demande expire après 30 jours »), AVANT
    // l'expiration du jour : une demande qui expire cette nuit garde ses 30 jours.
    db.prepare("DELETE FROM secret_demandes WHERE etat = 'expiree' AND decide_le < ?1").bind(now - PURGE_DEMANDES_MS),
    db.prepare("UPDATE secret_demandes SET etat = 'expiree', decide_le = ?2 WHERE etat = 'attente' AND cree_le < ?1").bind(now - DELAI_DEMANDE_MS, now),
    db.prepare("DELETE FROM alertes_locales WHERE user_id IS NULL AND ouvert = 0"),
  ];
}

/** Export : les pépites de l'AUTEUR (avec position et zone, sans les fichiers), ses demandes, ses alertes. */
export async function exportPepites(db, sub) {
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const { results: g } = await db.prepare("SELECT * FROM pepites WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: env } = await db.prepare("SELECT id, pepite_id, etat, cree_le FROM secret_demandes WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: rec } = await db.prepare("SELECT d.id, d.pepite_id, d.etat, d.cree_le FROM secret_demandes d JOIN pepites g ON g.id = d.pepite_id WHERE g.user_id = ?1 ORDER BY d.cree_le").bind(sub).all();
  const { results: al } = await db.prepare("SELECT cible_type, cible_id, ouvert, cree_le FROM alertes_locales WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: m } = await db.prepare("SELECT pepite_id, cree_le FROM pepite_mercis WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  return {
    pepites: g.map((x) => ({ id: x.id, spot: x.spot_id, type: x.type, categorie: x.categorie, ambiance: x.ambiance, activite: x.activite, niveauMin: x.niveau_min,
      danger: x.danger, texte: x.texte, position: { lat: x.lat, lon: x.lon }, distanceKm: x.distance_km,
      zone: x.zone_lat === null ? null : { lat: x.zone_lat, lon: x.zone_lon, rayon: x.zone_rayon }, visibilite: x.visibilite, signe: x.signe === 1,
      statut: x.statut, motif: x.motif, le: iso(x.cree_le) })),
    mercisPepites: m.map((x) => ({ pepite: x.pepite_id, le: iso(x.cree_le) })),
    demandesEnvoyees: env.map((x) => ({ id: x.id, secret: x.pepite_id, etat: x.etat, le: iso(x.cree_le) })),
    demandesRecues: rec.map((x) => ({ id: x.id, secret: x.pepite_id, etat: x.etat, le: iso(x.cree_le) })), // sans l'identité du demandeur
    alertesLocales: al.map((x) => ({ cible: x.cible_type, id: x.cible_id, ouverte: x.ouvert === 1, le: iso(x.cree_le) })),
  };
}
