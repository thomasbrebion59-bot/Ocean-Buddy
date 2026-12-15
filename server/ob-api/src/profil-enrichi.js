// Profil public enrichi (GENS-CONTRAT.md § 4, lot b) : pays faits, centres d'intérêt, langues parlées, et un niveau de
// visibilité choisi champ par champ (« tous », « membres », « contacts », « personne »), avec la date de chaque consentement.
// Les routes restent celles du profil (src/retours.js : PUT et GET /profil/moi, GET /profil) ; ce module ne porte que les
// listes fermées, la validation, la règle « qui voit quoi » et l'export. Il n'importe que des listes (pas de cycle).
//
// Règles tenues ici :
//   - FERMÉ par défaut : PROFIL_ENRICHI_OUVERT doit valoir "1" exactement (et RETOURS_OUVERTS, et la migration 0010).
//     Fermé : les champs nouveaux et les niveaux « membres » et « contacts » sont refusés en écriture (503
//     profil_enrichi_ferme) et absents des lectures ; « tous » et « personne » restent réglables pour les champs qui existaient ;
//   - un champ caché est ABSENT de la réponse (pas null) ; un champ jamais réglé vaut « personne » (nouveau profil privé) ;
//   - consentement champ par champ : un niveau ne se règle qu'en nommant le champ, jamais « * » ni « tout d'un coup » ;
//   - « contacts » : seulement les personnes avec qui un contact est ouvert (lot c, src/qui-y-va.js) ;
//   - jamais de date d'ajout d'un pays ni de date de consentement chez les autres : seulement dans l'export de la personne ;
//   - jamais d'âge, de genre, de photo, de ville, de distance ni de texte libre (G4, G9).
import LIEUX from "./lieux-index.js";
import { LANGUES } from "./langues.js";

export const INTERETS = ["photo", "faune", "rando", "yoga", "cuisine_locale", "musique", "fete", "calme", "famille", "van", "camping", "voile",
  "peche", "ecologie", "culture", "langues"];
export const PAYS_FAITS_MAX = 60, INTERETS_MAX = 8, LANGUES_MAX = 6;
export const LECTURES_MEMBRES_JOUR = 200;  // GET /profil servi au niveau « membres », par jour et par compte (§ 4.3)
export const NIVEAUX_VISIBILITE = ["tous", "membres", "contacts", "personne"];
const TROIS = ["tous", "membres", "personne"];
/** Niveaux permis par champ (§ 4.2). `passeport` = retours, aide, gardien. */
export const VISIBILITE_PERMISE = {
  activites: TROIS, niveau: TROIS, passeport: TROIS,
  paysFaits: NIVEAUX_VISIBILITE, interets: NIVEAUX_VISIBILITE, langues: NIVEAUX_VISIBILITE,
  departs: ["contacts", "personne"],
};
/** Champs nouveaux du lot (b) (et les départs du lot c) : ouverts seulement par PROFIL_ENRICHI_OUVERT. */
export const CHAMPS_NOUVEAUX = ["paysFaits", "interets", "langues", "departs"];
const CHAMPS_ANCIENS = ["activites", "niveau", "passeport"];
const NIVEAUX_OUVERTS = ["membres", "contacts"]; // ouverts par l'interrupteur
const PAYS = new Set(LIEUX.pays.map((p) => p.iso));

/** Seul "1" exactement ouvre ; le profil enrichi demande aussi les retours (§ 8.1). */
export const profilEnrichiOuvert = (env) => String(env?.PROFIL_ENRICHI_OUVERT ?? "").trim() === "1" && String(env?.RETOURS_OUVERTS ?? "").trim() === "1";

/** Les colonnes de la migration 0010 existent-elles ? Sinon : profil d'avant (passeport public), champs nouveaux refusés. */
const vues = new WeakMap();
export async function tablesProfil(db) {
  if (!db) return false;
  if (vues.get(db) === true) return true;
  try {
    const p = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'profils_publics'").first();
    const ok = /\bpays_faits\b/.test(p?.sql ?? "") && /\bvisibilite\b/.test(p?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

function lireJson(t, defaut) {
  try { return JSON.parse(t); } catch { return defaut; }
}
const objet = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** Visibilité enregistrée : { champ: { v, le } } (champ absent = « personne »). */
export function lireVisibilite(t) {
  const v = lireJson(t, {});
  return objet(v) ? v : {};
}
/** Niveau choisi d'un champ : un niveau non permis, ou « membres »/« contacts » quand le service est fermé, vaut « personne ». */
function niveauChoisi(vis, champ, ouvert) {
  const v = vis?.[champ]?.v;
  if (!VISIBILITE_PERMISE[champ]?.includes(v)) return "personne";
  if (!ouvert && NIVEAUX_OUVERTS.includes(v)) return "personne";
  return v;
}
/**
 * Niveau servi aux autres. « contacts » (lot c) : seulement les personnes avec qui un contact est ouvert (§ 6) ; c'est
 * l'appelant qui le sait (`vu`), jamais ce module.
 */
export function niveauDe(vis, champ, ouvert) {
  return niveauChoisi(vis, champ, ouvert);
}
/**
 * « Ce lecteur voit-il ce champ ? » pour GET /profil. `vu` : « tous » (sans compte, ou lecteur qui n'est pas un membre de
 * 18 ans et plus), « membres », ou « contacts » (un contact est ouvert entre eux : il voit aussi le niveau « membres »).
 * Sans la migration 0010 (`vis` null) : règle d'avant, passeport public, rien de nouveau.
 */
export function visiblePour(vis, vu, ouvert) {
  return (champ) => {
    if (!vis) return CHAMPS_ANCIENS.includes(champ);
    if (CHAMPS_NOUVEAUX.includes(champ) && !ouvert) return false;
    const n = niveauDe(vis, champ, ouvert);
    return n === "tous" || (n === "membres" && (vu === "membres" || vu === "contacts")) || (n === "contacts" && vu === "contacts");
  };
}
/** Carte des niveaux pour la personne elle-même (GET /profil/moi) : sans les champs nouveaux quand le service est fermé. */
export function carteVisibilite(vis, ouvert) {
  const out = {};
  for (const champ of Object.keys(VISIBILITE_PERMISE)) if (ouvert || CHAMPS_ANCIENS.includes(champ)) out[champ] = niveauChoisi(vis, champ, ouvert);
  return out;
}
/** Champs nouveaux tels que la personne les a déclarés (sans les dates). */
export function champsNouveaux(p) {
  const pays = lireJson(p?.pays_faits, {});
  return {
    paysFaits: objet(pays) ? Object.keys(pays) : [],
    interets: (() => { const x = lireJson(p?.interets, []); return Array.isArray(x) ? x : []; })(),
    langues: (() => { const x = lireJson(p?.langues, []); return Array.isArray(x) ? x : []; })(),
  };
}

const liste = (v, permis, min, max) => Array.isArray(v) && v.length >= min && v.length <= max && new Set(v).size === v.length
  && v.every((x) => typeof x === "string" && permis.has(x));
const INTERETS_SET = new Set(INTERETS), LANGUES_SET = new Set(LANGUES);

/**
 * Lecture des champs du lot (b) d'un corps de PUT /profil/moi (tous facultatifs). Renvoie null si le corps n'en contient aucun,
 * sinon { colonnes: {pays_faits?, interets?, langues?, visibilite?}, nouveaux, majeurRequis } :
 *   - nouveaux : un champ nouveau (ou sa visibilité), ou un niveau « membres »/« contacts » → demande l'interrupteur ouvert ;
 *   - majeurRequis : un champ nouveau non vide, ou un niveau autre que « personne » → demande 18 ans et plus (§ 4.3).
 * Forme invalide : `champ` (400 champ_invalide). `p` : profil actuel (dates d'ajout et de consentement gardées).
 */
export function lireEnrichi(body, p, now) {
  const has = (k) => Object.hasOwn(body, k) && body[k] !== undefined;
  if (!["paysFaits", "interets", "langues", "visibilite"].some(has)) return null;
  const colonnes = {};
  let nouveaux = false, majeurRequis = false;
  if (has("paysFaits")) {
    if (!liste(body.paysFaits, PAYS, 0, PAYS_FAITS_MAX)) return { champ: "paysFaits" };
    // Date d'ajout de chaque pays gardée : un pays déjà déclaré garde la sienne (§ 4.1, § 7 : preuve pour répondre).
    const avant = objet(lireJson(p?.pays_faits, {})) ? lireJson(p.pays_faits, {}) : {};
    const pays = {};
    for (const c of body.paysFaits) pays[c] = Number.isFinite(avant[c]) ? avant[c] : now;
    colonnes.pays_faits = JSON.stringify(pays);
    nouveaux = true; majeurRequis ||= body.paysFaits.length > 0;
  }
  if (has("interets")) {
    if (!liste(body.interets, INTERETS_SET, 0, INTERETS_MAX)) return { champ: "interets" };
    colonnes.interets = JSON.stringify(body.interets);
    nouveaux = true; majeurRequis ||= body.interets.length > 0;
  }
  if (has("langues")) {
    // 1 à 6 langues ; null les retire toutes.
    if (body.langues !== null && !liste(body.langues, LANGUES_SET, 1, LANGUES_MAX)) return { champ: "langues" };
    colonnes.langues = JSON.stringify(body.langues ?? []);
    nouveaux = true; majeurRequis ||= body.langues !== null;
  }
  if (has("visibilite")) {
    // Consentement champ par champ : un objet qui NOMME chaque champ ; jamais « * », jamais une valeur pour tout.
    const v = body.visibilite;
    if (!objet(v) || !Object.keys(v).length) return { champ: "visibilite" };
    const vis = lireVisibilite(p?.visibilite);
    for (const [champ, niveau] of Object.entries(v)) {
      if (!Object.hasOwn(VISIBILITE_PERMISE, champ) || !VISIBILITE_PERMISE[champ].includes(niveau)) return { champ: "visibilite" };
      if (CHAMPS_NOUVEAUX.includes(champ) || NIVEAUX_OUVERTS.includes(niveau)) nouveaux = true;
      if (niveau !== "personne") majeurRequis = true;
      if (vis[champ]?.v !== niveau) vis[champ] = { v: niveau, le: now };
    }
    colonnes.visibilite = JSON.stringify(vis);
  }
  return { colonnes, nouveaux, majeurRequis };
}

/** Export (GET /account/export, § 3.5) : ses champs, la date d'ajout de chaque pays et la date de chaque consentement. */
export function exportProfilEnrichi(p) {
  if (!p || p.pays_faits === undefined) return {};
  const iso = (t) => (Number.isFinite(t) ? new Date(t).toISOString() : null);
  const pays = objet(lireJson(p.pays_faits, {})) ? lireJson(p.pays_faits, {}) : {};
  const vis = lireVisibilite(p.visibilite);
  const { interets, langues } = champsNouveaux(p);
  return {
    paysFaits: Object.entries(pays).map(([code, le]) => ({ pays: code, ajouteLe: iso(le) })),
    interets, langues,
    visibilite: Object.fromEntries(Object.entries(vis).filter(([k]) => Object.hasOwn(VISIBILITE_PERMISE, k)).map(([k, x]) => [k, { niveau: x?.v ?? null, le: iso(x?.le) }])),
  };
}
