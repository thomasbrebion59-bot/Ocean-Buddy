// Verdicts de tous les spots (contrat VERDICTS-CONTRAT.md, partie M4 de docs/interface/CONTRAT-MOTEUR.md).
// - GET /api/v1/verdicts[?ids=a,b,c][&sport=surf][&niveau=debutant] : verdicts déjà calculés, lus dans KV, sans compte.
// - Tâche planifiée horaire (wrangler.toml, CRON_VERDICTS) : rafraîchit les spots les plus anciens par lots auprès
//   d'Open-Meteo, avec LES MÊMES DEMANDES et LE MÊME CALCUL que l'appareil (OceanVerdict.urls et OceanVerdict.compute,
//   spot-verdict.js, qui s'appuie sur SpotWeatherModel.bestSlot et SpotFitModel.slotSummary). Aucune règle nouvelle.
// FERMÉ PAR DÉFAUT : seul VERDICTS_OUVERTS = "1" exactement ouvre la route ET la tâche. Sinon : 503 verdicts_fermes,
// et la tâche horaire ne fait rien (aucun appel à Open-Meteo, aucune écriture). Sans la liaison KV VERDICTS_KV : 503
// verdicts_indisponibles et tâche sans effet. Aucune donnée personnelle : la route ne lit ni compte ni cookie.
import OceanVerdict from "../../../spot-verdict.js";
import SPOTS from "./verdicts-spots.js";

export const CLE_KV = "verdicts:v1";
export const CRON_VERDICTS = "7 * * * *";
export const AGE_MAX = 3 * 3_600_000; // un spot (ou une réponse) de plus de 3 h est absent
export const VALIDITE = 3_600_000; // recalcul chaque heure
export const IDS_MAX = 200;
export const PAR_HEURE_DEFAUT = 100;
export const NIVEAUX = ["debutant", "intermediaire", "expert"];
export const SOURCE = "Open-Meteo";
const LOT = OceanVerdict.LOT || 10;
const ID_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/;
const SPORTS = new Set(Object.values(SPOTS).flatMap((s) => s[3]));

// Ce que spot-verdict.js lit dans l'app, remplacé une fois pour toutes ici : la fiche du spot vient de verdicts-spots.js,
// la langue est le français (créneau « 10 h à 13 h », comme le contrat), aucun dictionnaire, aucun stockage.
OceanVerdict.setup({
  sports: (s) => (s && Array.isArray(s.sports) ? s.sports : []),
  inland: (s) => !!(s && s.inland),
  gauge: (s) => (s && Number.isFinite(s.gauge) ? s.gauge : null),
  lang: () => "fr",
  locale: () => "fr-FR",
  t: (x) => x,
});

/** Fiche d'un spot telle que spot-verdict.js l'attend (null si le spot n'est pas au catalogue). */
export function ficheSpot(id) {
  const r = typeof id === "string" && Object.prototype.hasOwnProperty.call(SPOTS, id) ? SPOTS[id] : null;
  if (!r) return null;
  return { id, coords: { lat: r[0], lon: r[1] }, inland: r[2] === 1, sports: r[3], wind: r[4], gauge: r[5], waterType: r[2] === 1 ? "inland" : "sea" };
}

export function configVerdicts(env = {}) {
  const n = Number.parseInt(env.VERDICTS_SPOTS_PAR_HEURE ?? "", 10);
  return {
    ouvert: env.VERDICTS_OUVERTS === "1",
    kv: env.VERDICTS_KV && typeof env.VERDICTS_KV.get === "function" ? env.VERDICTS_KV : null,
    parHeure: Number.isFinite(n) && n > 0 ? Math.min(n, Object.keys(SPOTS).length) : PAR_HEURE_DEFAUT,
    cle: typeof env.OPEN_METEO_CLE === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(env.OPEN_METEO_CLE) ? env.OPEN_METEO_CLE : "",
  };
}

/** Adresses Open-Meteo d'un lot : celles de l'appareil (OceanVerdict.urls) ; avec une clé payante, les serveurs « customer ». */
export function adresses(points, inland, cle = "") {
  const u = OceanVerdict.urls(points, inland);
  if (!cle) return u;
  const k = (x) => (x ? `${x.replace("https://api.open-meteo.com/", "https://customer-api.open-meteo.com/").replace("https://marine-api.open-meteo.com/", "https://customer-marine-api.open-meteo.com/")}&apikey=${encodeURIComponent(cle)}` : null);
  return { weather: k(u.weather), marine: k(u.marine) };
}

/** Les n spots à rafraîchir : d'abord ceux qui n'ont rien, puis les plus anciens ; à égalité, l'ordre des ids. */
export function choisirSpots(etat, n) {
  const spots = (etat && typeof etat === "object" && etat.spots && typeof etat.spots === "object") ? etat.spots : {};
  const age = (id) => { const r = spots[id]; return r && Number.isFinite(r.at) ? r.at : -1; };
  return Object.keys(SPOTS).sort((a, b) => age(a) - age(b) || (a < b ? -1 : a > b ? 1 : 0)).slice(0, Math.max(0, n | 0));
}

const rond = (v, d) => (v == null || !Number.isFinite(+v) ? null : Math.round(+v * 10 ** d) / 10 ** d);

/** Calcul d'un spot à partir des réponses Open-Meteo (pur). Rend l'enregistrement gardé dans KV, ou null.
 *  v : "<sport>|<niveau>" -> [verdict, créneau, jour, fin du créneau (ms) ou 0, verdict de demain, créneau de demain].
 *  Seules les combinaisons avec un verdict sont gardées : une clé absente veut dire v = null. */
export function calculerSpot(id, weather, marine, at, now = at) {
  const s = ficheSpot(id);
  if (!s || !weather || typeof weather !== "object" || weather.error) return null;
  const rec = { weather, marine: s.inland || !marine || marine.error ? null : marine, at };
  let base;
  try { base = OceanVerdict.compute(s, rec, { sport: s.sports[0], level: null }, now); } catch { return null; }
  const out = { at, d: s.gauge, h: null, w: null, e: null, v: {} };
  if (base && base.now) { out.h = rond(base.now.swellM, 1); out.w = rond(base.now.windKmh, 0); out.e = rond(base.now.waterC, 0); }
  for (const sport of s.sports) {
    for (const niveau of [null, ...NIVEAUX]) {
      let e;
      try { e = OceanVerdict.compute(s, rec, { sport, level: niveau }, now); } catch { e = null; }
      if (!e || !["bon", "possible", "non"].includes(e.verdict)) continue;
      const nx = e.next && ["bon", "possible"].includes(e.next.verdict) ? e.next : null;
      out.v[`${sport}|${niveau ?? ""}`] = [e.verdict, e.slot ?? null, e.day === "tomorrow" ? "tomorrow" : "today", Number.isFinite(e.until) ? e.until : 0, nx ? nx.verdict : null, nx ? nx.slot : null];
    }
  }
  return out;
}

/** « 10 h à 13 h » -> [10, 13] ; « 10 h » -> [10, 10] ; sinon null (pour que l'interface écrive l'heure dans sa langue). */
export function heuresDe(creneau) {
  const m = /^(\d{1,2}) h(?: à (\d{1,2}) h)?$/.exec(String(creneau ?? ""));
  return m ? [+m[1], m[2] != null ? +m[2] : +m[1]] : null;
}

/** Entrée du contrat pour un spot, ou null (spot inconnu, sans relevé, relevé de plus de 3 h, créneau déjà terminé). */
export function entreeContrat(id, rec, { sport = null, niveau = null } = {}, now = Date.now()) {
  const s = ficheSpot(id);
  if (!s || !rec || typeof rec !== "object" || !Number.isFinite(rec.at) || now - rec.at > AGE_MAX || rec.at > now + 60_000) return null;
  const act = sport && s.sports.includes(sport) ? sport : s.sports[0];
  const lv = NIVEAUX.includes(niveau) ? niveau : null;
  const x = rec.v && typeof rec.v === "object" ? rec.v[`${act}|${lv ?? ""}`] : null;
  const ok = Array.isArray(x) && ["bon", "possible", "non"].includes(x[0]);
  if (ok && x[3] > 0 && now > x[3]) return null; // le créneau annoncé est passé : rien plutôt qu'un vieux « Bon »
  const e = {
    v: ok ? x[0] : null,
    sport: act,
    niveau: lv,
    houleM: Number.isFinite(rec.h) ? rec.h : null,
    ventKmh: Number.isFinite(rec.w) ? rec.w : null,
    creneau: ok && typeof x[1] === "string" ? x[1] : null,
    danger: Number.isInteger(rec.d) ? rec.d : null,
    source: SOURCE,
    at: rec.at,
  };
  // Ajouts au contrat (facultatifs) : jour du créneau, heures en chiffres, eau, repère de demain.
  e.jour = ok ? x[2] : null;
  e.heures = heuresDe(e.creneau);
  e.eauC = s.inland ? null : Number.isFinite(rec.e) ? rec.e : null;
  if (ok && x[0] === "non" && x[2] === "today" && (x[4] === "bon" || x[4] === "possible") && typeof x[5] === "string") e.demain = { v: x[4], creneau: x[5], heures: heuresDe(x[5]) };
  return e;
}

/** Réponse complète (pure) : null si l'état est absent ou trop vieux (la route répond alors 503 verdicts_indisponibles). */
export function reponseVerdicts(etat, { ids = null, sport = null, niveau = null } = {}, now = Date.now()) {
  if (!etat || typeof etat !== "object" || !Number.isFinite(etat.genere) || !etat.spots || typeof etat.spots !== "object") return null;
  if (now - etat.genere > AGE_MAX || etat.genere > now + 60_000) return null;
  const sp = SPORTS.has(sport) ? sport : null, lv = NIVEAUX.includes(niveau) ? niveau : null;
  const liste = Array.isArray(ids) ? ids : Object.keys(etat.spots);
  const verdicts = {};
  for (const id of liste) {
    if (!Object.prototype.hasOwnProperty.call(etat.spots, id)) continue;
    const e = entreeContrat(id, etat.spots[id], { sport: sp, niveau: lv }, now);
    if (e) verdicts[id] = e;
  }
  return { ouvert: true, genere: etat.genere, valideJusqua: etat.genere + VALIDITE, verdicts };
}

/** ?ids=a,b,c -> liste (sans doublon, ids mal formés ignorés) ; absent -> null (tous). Trop d'ids : erreur. */
export function lireIds(brut) {
  if (brut == null) return { ids: null };
  const ids = [...new Set(String(brut).split(",").map((x) => x.trim()).filter((x) => ID_RE.test(x)))];
  if (ids.length > IDS_MAX) return { erreur: "trop_de_spots" };
  return { ids };
}

async function lireJson(fetcher, url) {
  let r;
  try {
    const init = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(15_000) } : {};
    r = await fetcher(url, init);
  } catch {
    return { d: null, occupe: false };
  }
  if (r.status === 429 || r.status === 503) return { d: null, occupe: true };
  if (!r.ok) return { d: null, occupe: false };
  try { return { d: await r.json(), occupe: false }; } catch { return { d: null, occupe: false }; }
}
const enListe = (d) => (d && typeof d === "object" && !d.error ? (Array.isArray(d) ? d : [d]) : []);

/** Tâche planifiée horaire. Ne fait RIEN tant que VERDICTS_OUVERTS n'est pas "1" exactement ou sans liaison KV.
 *  Jamais bloquante : toute erreur est journalisée (sans adresse ni clé) et la tâche s'arrête. */
export async function rafraichirVerdicts(env, deps, logEvent = () => {}) {
  const cfg = configVerdicts(env);
  if (!cfg.ouvert) return { fait: false, raison: "ferme" };
  if (!cfg.kv) { logEvent({ evt: "verdicts", status: "sans_kv" }); return { fait: false, raison: "sans_kv" }; }
  const now = () => deps.now();
  try {
    let etat = null;
    try { etat = await cfg.kv.get(CLE_KV, { type: "json" }); } catch { etat = null; }
    if (!etat || typeof etat !== "object" || !etat.spots || typeof etat.spots !== "object") etat = { genere: 0, spots: {} };
    for (const id of Object.keys(etat.spots)) if (!ficheSpot(id)) delete etat.spots[id]; // spot retiré du catalogue
    const choisis = choisirSpots(etat, cfg.parHeure).map(ficheSpot);
    let appels = 0, faits = 0, occupe = false;
    for (const inland of [false, true]) {
      const groupe = choisis.filter((s) => s.inland === inland);
      for (let i = 0; i < groupe.length && !occupe; i += LOT) {
        const lot = groupe.slice(i, i + LOT);
        const u = adresses(lot.map((s) => s.coords), inland, cfg.cle);
        const w = await lireJson(deps.fetcher, u.weather);
        appels += lot.length;
        if (w.occupe) { occupe = true; break; }
        let m = { d: null, occupe: false };
        if (u.marine && w.d) { m = await lireJson(deps.fetcher, u.marine); appels += lot.length; }
        if (m.occupe) { occupe = true; break; }
        const wa = enListe(w.d), ma = enListe(m.d), t = now();
        lot.forEach((s, k) => {
          const rec = calculerSpot(s.id, wa[k] || null, ma[k] || null, t, t);
          // En mer, sans la marine, le relevé serait partiel (vent sans houle) : on garde l'ancien plutôt qu'un demi-relevé.
          if (rec && (inland || ma[k])) { etat.spots[s.id] = rec; faits++; }
        });
      }
    }
    if (faits > 0) {
      etat.genere = now();
      await cfg.kv.put(CLE_KV, JSON.stringify(etat));
    }
    logEvent({ evt: "verdicts", status: occupe ? "pause" : "ok", spots: faits, appels });
    return { fait: faits > 0, spots: faits, appels, pause: occupe };
  } catch (e) {
    logEvent({ evt: "verdicts", status: "erreur", kind: e?.name ?? "Error" });
    return { fait: false, raison: "erreur" };
  }
}

/** Route GET /api/v1/verdicts : sans compte, sans cookie, en cache public. */
export function routesVerdicts({ json, HttpError }) {
  async function lire(ctx) {
    const cfg = configVerdicts(ctx.env);
    if (!cfg.ouvert) throw new HttpError(503, "verdicts_fermes");
    if (!cfg.kv) throw new HttpError(503, "verdicts_indisponibles");
    const q = ctx.url.searchParams;
    const { ids, erreur } = lireIds(q.has("ids") ? q.get("ids") : null);
    if (erreur) throw new HttpError(400, erreur);
    let etat = null;
    try { etat = await cfg.kv.get(CLE_KV, { type: "json", cacheTtl: 300 }); } catch { etat = null; }
    const now = ctx.now();
    const body = reponseVerdicts(etat, { ids, sport: q.get("sport"), niveau: q.get("niveau") }, now);
    if (!body) throw new HttpError(503, "verdicts_indisponibles");
    const reste = Math.max(60, Math.min(3600, Math.floor((body.valideJusqua - now) / 1000)));
    return json(200, body, { "cache-control": `public, max-age=${reste}` });
  }
  return { "GET /api/v1/verdicts": ["verdicts", lire, { csrf: false }] };
}
