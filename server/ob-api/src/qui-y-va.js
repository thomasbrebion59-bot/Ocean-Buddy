// « Qui y va ? » et demandes de contact à double accord (GENS-CONTRAT.md § 5, § 6 ; scellé : § 3.6 ; lot c, migration 0011).
// Branché par index.js (routes, tâche de nuit), src/retours.js (blocage par carte ou demande, réponse « non » à l'âge, niveau
// « contacts » du profil), src/personnes.js (signaler une carte ou une demande, suspension), src/communaute-moderation.js
// (file du fondateur, décisions) et src/communaute-compte.js (suppression du compte, export).
//
// Règles tenues ici :
//   - FERMÉ par défaut : QUI_Y_VA_OUVERT (et PROFIL_ENRICHI_OUVERT, RETOURS_OUVERTS, migrations 0009 à 0011), puis
//     CONTACTS_OUVERTS pour les demandes ; seul "1" exactement ouvre. Fermé : écritures 503, lectures vides (ouvert:false) ;
//   - un départ vise un pays ou une zone, un mois et une quinzaine facultative : jamais un spot, un établissement, une position
//     ni un jour. Il n'apparaît (et ne permet de voir) que de QUI_Y_VA_FENETRE_JOURS avant le 1er de son mois jusqu'au dernier
//     jour de son mois : jamais une borne tirée de la quinzaine (§ 5.1) ;
//   - réciprocité : on ne voit des cartes que depuis son propre départ visible et dans sa fenêtre ; seuil sans chiffre ;
//   - une carte ne nomme personne : ni pseudo, ni zone, ni quinzaine, ni badge ; son jeton « k_… » est chiffré (AES-GCM, clé
//     dérivée de HASH_KEY par HKDF « carte »), propre au lecteur et au jour, relu en un seul déchiffrement ;
//   - G3 : rien de l'autre avant l'accord des deux, sauf le pseudo et la phrase du demandeur pour le destinataire ;
//   - refus silencieux : le demandeur lit « envoyee » jusqu'à expireLe puis « sans_suite », partout, export compris ;
//   - aucune date ne trahit la quinzaine (cartes, expireLe, effaceLe) ;
//   - scellé (§ 3.6) : au blocage, au signalement et à la suspension, les preuves restent 12 mois, lues par le fondateur seul ;
//   - jamais de user_id, d'e-mail, d'IP, de distance ni de position dans une réponse ; journaux {evt, route, status, reason}.
// Ce module n'importe ni src/personnes.js ni src/index.js (pas de cycle).

import LIEUX from "./lieux-index.js";
import { configRetours } from "./retours.js";
import { ACTIVITES } from "./retours-synthese.js";
import { filtrerConseil } from "./retours-filtre.js";
import { nettoyerTexte } from "./notify.js";
import { outilsCommunaute, tablesCommunaute, absent, jour, entier, idRe, marques, erreur, MIN, DAY } from "./communaute.js";
import { tablesGens, SCELLE_MS } from "./age.js";
import { tablesProfil, profilEnrichiOuvert, lireVisibilite, niveauDe, champsNouveaux } from "./profil-enrichi.js";
import { tablesMotifs, exposePour, lireFaits, exigerFaits } from "./motifs.js";

export const ENVIES = ["sessions", "decouverte", "conseils"];
export const PHRASES = ["session", "decouverte", "conseils"];
export const MOYENS = { instagram: /^[a-z0-9._]{1,30}$/, telegram: /^[A-Za-z0-9_]{5,32}$/ };
export const CONSEILS_VERSION = "2027-01";
export const DEPARTS_ACTIFS_MAX = 5;
export const MOIS_AVANCE_MAX = 18;
export const CARTES_MAX = 20;
export const LECTURES_JOUR = 20;
export const DEMANDE_JOURS = 14;
export const RECUES_EN_ATTENTE_MAX = 10;
export const ENVOYEES_EN_ATTENTE_MAX = 10;
export const PAIRE_MS = 180 * DAY;            // une demande par paire et par 180 jours ; demande close effacée ensuite
export const EFFACE_APRES_JOURS = 30;         // moyens effacés 30 jours après la fin du plus tardif des deux voyages
export const COMPTE_MIN_MS = 7 * DAY;         // demander un contact : compte de 7 jours au moins
export const IP_COMPTES_MAX = 3;              // premiers départs visibles depuis une même IP, en 30 jours
export const IP_FENETRE_MS = 30 * DAY;
// signalement_autorites : le scellé court jusqu'à ce que le fondateur le lève (31 décembre 9999 ; lever_scelle).
export const SCELLE_AUTORITES = Date.UTC(9999, 11, 31);
const ACTIFS = "('relecture','envoyee','ouvert')";
const V_RE = idRe("v"), X_RE = idRe("x"), U_RE = /^u_[0-9a-f]{20}$/;
const CARTE_RE = /^k_[A-Za-z0-9_-]{20,98}$/;
const MOIS_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const PAYS = new Set(LIEUX.pays.map((p) => p.iso));
const ZONES = new Map(LIEUX.zones.map((z) => [z.id, z]));
const CHAMPS_DEPART = new Set(["id", "pays", "zone", "mois", "quinzaine", "activites", "envies", "visible"]);
const CHAMPS_DEMANDE = new Set(["id", "depart", "carte", "phrase", "texte", "moyen", "conseils"]);
const MOTIFS_REJET = ["insulte", "perso", "pub", "illegal", "autre", "harcelement", "arnaque", "faux_profil"];

/** Réglages (§ 8.1). Seul "1" exactement ouvre ; le seuil vaut 3 au moins, la fenêtre 7 à 60 jours (sinon 30). */
export function configQuiYVa(env) {
  const un = (v) => v === "1";
  const quiYVa = configRetours(env).ouverts && profilEnrichiOuvert(env) && un(env.QUI_Y_VA_OUVERT);
  const nombre = (v) => (/^\d{1,4}$/.test(String(v ?? "").trim()) ? Number(String(v).trim()) : NaN);
  const s = nombre(env.QUI_Y_VA_SEUIL), f = nombre(env.QUI_Y_VA_FENETRE_JOURS);
  const cv = String(env.CONSEILS_VERSION ?? "").trim();
  return {
    quiYVa,
    contacts: quiYVa && un(env.CONTACTS_OUVERTS),
    texteLibre: un(env.CONTACTS_TEXTE_LIBRE),
    conseils: /^[A-Za-z0-9._-]{1,20}$/.test(cv) ? cv : CONSEILS_VERSION,
    seuil: s >= 3 ? s : 3,
    fenetreJours: f >= 7 && f <= 60 ? f : 30,
    departsBudget: entier(env.DEPARTS_BUDGET_JOUR, 200, 1, 10000),
    contactsBudget: entier(env.CONTACTS_BUDGET_JOUR, 50, 1, 5000),
  };
}

/** Les tables de 0011 (et ce dont elles dépendent : 0004, 0006, 0009, 0010) existent-elles ? Sinon tout reste fermé. */
const vues = new WeakMap();
export async function tablesQuiYVa(db) {
  if (!db) return false;
  if (vues.get(db) === true) return true;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('departs','demandes_contact','contact_moyens','relation_ip')").first();
    const ok = r?.n === 4 && (await tablesGens(db)) && (await tablesProfil(db)) && (await tablesCommunaute(db)) && (await tablesMotifs(db));
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

// ---------- mois, fenêtre, dates (UTC) ----------
const moisDe = (ms) => jour(ms).slice(0, 7);
const debutMois = (m) => Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1);
/** Borne EXCLUSIVE : le 1er du mois suivant à 0 h (le dernier jour du mois est compris). */
const finMois = (m) => Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1);
const decaler = (m, k) => moisDe(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + k, 1));
const debutJour = (ms) => Date.UTC(new Date(ms).getUTCFullYear(), new Date(ms).getUTCMonth(), new Date(ms).getUTCDate());
/** Dernier jour compris d'une borne exclusive, « AAAA-MM-JJ ». */
const dernierJour = (ms) => jour(ms - 1);
/**
 * Jour où l'on pourra redemander à cette personne (jury des maquettes v7, § 6.2), au jour près.
 * Ne parle que des demandes ENVOYÉES par le lecteur et jamais ouvertes : la date d'une demande reçue trahirait le jour
 * où l'autre l'a envoyée, celle d'un contact ouvert le jour où il l'a fermé ou bloqué (G4). Pour une demande jamais
 * ouverte, la date part de son expiration (FIN_PAIRE) : un refus donne la même date qu'une demande ignorée.
 */
function redemandeLe(rows, moi, now) {
  // Un contact qui a été ouvert : sa date de fin trahirait le jour où l'autre l'a fermé ou bloqué → null.
  if (!rows.length || rows.some((r) => r.ouvert_le != null || r.etat === "ouvert" || r.de !== moi)) return null;
  const t = Math.max(...rows.map((r) => r.expire_le)) + PAIRE_MS;
  return t > now ? jour(t) : null;
}
/** Fenêtre d'un départ (§ 5.1) : de F jours avant le 1er de son mois au dernier jour de son mois ; jamais la quinzaine. */
export const fenetre = (m, jours) => ({ des: debutMois(m) - jours * DAY, jusqua: finMois(m) });
const dansFenetre = (m, jours, now) => { const f = fenetre(m, jours); return now >= f.des && now < f.jusqua; };
/** Expiration d'une demande : 14 jours après l'envoi, ou le dernier jour du mois du départ visé, au plus tôt (§ 6.4). */
export const expirationDemande = (now, moisVise) => Math.min(debutJour(now) + (DEMANDE_JOURS + 1) * DAY, finMois(moisVise));
/** Effacement des moyens : 30 jours après la fin du plus tardif des deux voyages, ou après l'ouverture si elle vient après (§ 6.4). */
export function effacementMoyens(now, ...mois) {
  const fins = mois.filter(Boolean).map(finMois);
  const base = fins.length ? Math.max(...fins) : 0;
  return Math.max(base + EFFACE_APRES_JOURS * DAY, debutJour(now) + (EFFACE_APRES_JOURS + 1) * DAY);
}

// ---------- lieux ----------
/** Lieu d'un départ lu par la personne elle-même : sa zone ou son pays. */
const lieuPropre = (d) => (d.zone ? { type: "zone", id: d.zone } : { type: "pays", id: d.pays });
/**
 * Lieu d'un départ lu par une autre personne, après l'accord (§ 6.3) : le libellé LARGE de la zone (ZONES_LARGES, sans nom de
 * spot), ou le pays seul. Jamais l'identifiant de la zone (écart assumé à l'exemple du § 6.3) : certains portent un nom de
 * spot (« fr-landes-hossegor »), ce que le libellé large est fait pour éviter.
 */
export function lieuLarge(d) {
  const z = d.zone ? ZONES.get(d.zone) : null;
  return z?.nomLarge ? { type: "zone", nom: z.nomLarge } : { type: "pays", id: d.pays };
}
const lireJson = (t, d) => { try { return JSON.parse(t); } catch { return d; } };

// ---------- jeton de carte (§ 5.2) ----------
const cles = new Map();
function cleCarte(hashKey) {
  let k = cles.get(hashKey);
  if (!k) {
    const enc = new TextEncoder();
    k = crypto.subtle.importKey("raw", enc.encode(hashKey), "HKDF", false, ["deriveKey"])
      .then((base) => crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: enc.encode("carte") }, base,
        { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]));
    cles.set(hashKey, k);
  }
  return k;
}
const AAD = new TextEncoder().encode("k1");
const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function deb64u(s) {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b + "=".repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0));
}
const hexOctets = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
/**
 * « k_ » + base64url(nonce de 12 octets ‖ AES-GCM(jour sur 2 octets ‖ empreinte du lecteur sur 10 octets ‖ départ sans « v_ »)).
 * 98 caractères au plus. Le contenu change à chaque lecture (nonce) et d'un lecteur à l'autre.
 */
async function chiffrerCarte(ctx, lecteurHex, departId, now) {
  const j = Math.floor(now / DAY);
  const id = new TextEncoder().encode(departId.slice(2));
  const clair = new Uint8Array(12 + id.length);
  clair[0] = (j >> 8) & 0xff; clair[1] = j & 0xff;
  clair.set(hexOctets(lecteurHex), 2);
  clair.set(id, 12);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, await cleCarte(ctx.cfg.hashKey), clair));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return `k_${b64u(out)}`;
}
/** Un seul déchiffrement ; le lecteur doit être celui du jeton, lu le jour même ou le lendemain. Sinon null (→ 404). */
async function dechiffrerCarte(ctx, lecteurHex, jeton, now) {
  if (typeof jeton !== "string" || !CARTE_RE.test(jeton)) return null;
  try {
    const o = deb64u(jeton.slice(2));
    if (o.length < 12 + 16 + 12 + 16) return null;
    const clair = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: o.subarray(0, 12), additionalData: AAD }, await cleCarte(ctx.cfg.hashKey), o.subarray(12)));
    const j = (clair[0] << 8) | clair[1], aujourdhui = Math.floor(now / DAY) & 0xffff;
    if (j !== aujourdhui && j !== ((aujourdhui - 1) & 0xffff)) return null;
    const lecteur = [...clair.subarray(2, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (lecteur !== lecteurHex) return null;
    const id = `v_${new TextDecoder().decode(clair.subarray(12))}`;
    return V_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

// ---------- scellé (§ 3.6) ----------
const PAIRE = "((de = ?1 AND vers = ?2) OR (de = ?2 AND vers = ?1))";
/**
 * Fin d'une demande pour la règle « une par paire et par 180 jours ». Jamais ouverte : son expiration, fixée à l'envoi
 * (un refus, un blocage ou un rejet ne la déplacent pas, sinon leur jour se lirait dans la date rendue). Ouverte : sa
 * fermeture, et cette date-là n'est jamais rendue (redemandeLe vaut null).
 */
const FIN_PAIRE = "(CASE WHEN ouvert_le IS NULL THEN expire_le ELSE MAX(COALESCE(ferme_le, 0), expire_le) END)";
/**
 * Personne qui peut être mise en relation (G2, § 5.2) : pseudo, 18 ans et plus, ni suspendue, ni restreinte, ni bannie, compte
 * ouvert. `p` : alias de profils_publics, `a` : alias de accounts. Sert aux cartes, aux demandes reçues et à l'acceptation.
 */
const active = (p, a) => `${p}.pseudo IS NOT NULL AND ${p}.majeur_confirme_le IS NOT NULL AND ${p}.relation_suspendue_le IS NULL
  AND ${p}.restreint_le IS NULL AND ${p}.banni_le IS NULL AND ${a}.ferme_le IS NULL`;
const PSEUDOS = `COALESCE(pseudos_scelles, json_object('de', (SELECT pseudo FROM profils_publics WHERE user_id = demandes_contact.de),
  'vers', (SELECT pseudo FROM profils_publics WHERE user_id = demandes_contact.vers)))`;
const prolonger = (n) => `scelle_jusqu_au = MAX(COALESCE(scelle_jusqu_au, 0), ?${n})`;
/** Condition SQL « pas sous scellé » (le paramètre est l'instant présent). */
const libre = (n, t = "") => `(${t}scelle_jusqu_au IS NULL OR ${t}scelle_jusqu_au <= ?${n})`;
/**
 * Met sous scellé ce qui relie a et b : leurs demandes (pseudos du moment compris), les deux moyens, les départs à l'origine
 * des demandes, et `departs` en plus (un départ signalé par sa carte). Jusqu'à `jusqua` (12 mois par défaut).
 */
export function instructionsScelle(db, a, b, now, { departs = [], jusqua = now + SCELLE_MS } = {}) {
  const sel = `SELECT depart_id FROM demandes_contact WHERE ${PAIRE} AND depart_id IS NOT NULL UNION SELECT depart_vise_id FROM demandes_contact WHERE ${PAIRE} AND depart_vise_id IS NOT NULL`;
  return [
    db.prepare(`UPDATE departs SET ${prolonger(3)} WHERE id IN (${sel})${departs.length ? ` OR id IN (${marques(departs.length, 4)})` : ""}`).bind(a, b, jusqua, ...departs),
    db.prepare(`UPDATE contact_moyens SET ${prolonger(3)} WHERE demande_id IN (SELECT id FROM demandes_contact WHERE ${PAIRE})`).bind(a, b, jusqua),
    db.prepare(`UPDATE demandes_contact SET ${prolonger(3)}, pseudos_scelles = ${PSEUDOS} WHERE ${PAIRE}`).bind(a, b, jusqua),
  ];
}
/**
 * Blocage entre a et b (§ 3.2) : s'ils ont eu une demande ou un contact, tout passe sous scellé ; les demandes en cours et les
 * contacts ouverts sont fermés et TOUTES leurs demandes disparaissent des deux vues (et des exports). Sinon : rien à garder.
 */
export async function instructionsBlocage(db, a, b, now) {
  if (!(await tablesQuiYVa(db))) return [];
  return [
    ...instructionsScelle(db, a, b, now),
    db.prepare(`UPDATE demandes_contact SET etat = CASE WHEN etat IN ${ACTIFS} THEN 'ferme' ELSE etat END,
      ferme_le = CASE WHEN etat IN ${ACTIFS} THEN ?3 ELSE ferme_le END, retiree_le = COALESCE(retiree_le, ?3) WHERE ${PAIRE}`).bind(a, b, now),
  ];
}
/**
 * Réponse « non » à l'âge, ou mise en relation suspendue (§ 3.1, points 1 et 2 ; § 3.3) : ses demandes en cours et ses contacts
 * ouverts sont fermés, retirés des deux vues et mis sous scellé (le fondateur relit les demandes des adultes) ; ses départs
 * sont effacés, sauf ceux sous scellé (alors retirés de toutes les vues).
 */
export async function instructionsFermerRelations(db, sub, now) {
  if (!(await tablesQuiYVa(db))) return [];
  const miennes = `(de = ?1 OR vers = ?1) AND etat IN ${ACTIFS} AND retiree_le IS NULL`;
  return [
    db.prepare(`UPDATE departs SET ${prolonger(2)} WHERE id IN (SELECT depart_id FROM demandes_contact WHERE ${miennes} AND depart_id IS NOT NULL
      UNION SELECT depart_vise_id FROM demandes_contact WHERE ${miennes} AND depart_vise_id IS NOT NULL)`).bind(sub, now + SCELLE_MS),
    db.prepare(`UPDATE contact_moyens SET ${prolonger(2)} WHERE demande_id IN (SELECT id FROM demandes_contact WHERE ${miennes})`).bind(sub, now + SCELLE_MS),
    db.prepare(`UPDATE demandes_contact SET ${prolonger(2)}, pseudos_scelles = ${PSEUDOS}, etat = 'ferme', ferme_le = ?3, retiree_le = ?3 WHERE ${miennes}`)
      .bind(sub, now + SCELLE_MS, now),
    db.prepare(`DELETE FROM departs WHERE user_id = ?1 AND ${libre(2)}`).bind(sub, now),
    db.prepare("UPDATE departs SET visible = 0, retire_le = COALESCE(retire_le, ?2), maj_le = ?2 WHERE user_id = ?1").bind(sub, now),
  ];
}

/** Comptes qui portent un scellé en cours (?N = maintenant) : leur suppression est différée, leurs signalements gardés. */
export const sqlComptesScelles = (n) => `SELECT user_id FROM departs WHERE scelle_jusqu_au > ?${n}
  UNION SELECT de FROM demandes_contact WHERE scelle_jusqu_au > ?${n} AND de IS NOT NULL
  UNION SELECT vers FROM demandes_contact WHERE scelle_jusqu_au > ?${n} AND vers IS NOT NULL
  UNION SELECT user_id FROM contact_moyens WHERE scelle_jusqu_au > ?${n}`;
/** Fin du dernier scellé en cours qui touche ce compte (ou null). */
export async function finScelles(db, sub, now) {
  if (!(await tablesQuiYVa(db))) return null;
  const r = await db.prepare(`SELECT MAX(f) AS fin FROM (SELECT scelle_jusqu_au AS f FROM departs WHERE user_id = ?1
    UNION ALL SELECT scelle_jusqu_au FROM demandes_contact WHERE de = ?1 OR vers = ?1
    UNION ALL SELECT scelle_jusqu_au FROM contact_moyens WHERE user_id = ?1)`).bind(sub).first();
  return r?.fin && r.fin > now ? r.fin : null;
}

// ---------- ce que les autres modules lisent ----------
/** Personne d'une carte (POST /blocages, POST /personnes/signaler) : { user_id, depart } ou null. */
export async function personneDeCarte(ctx, o, jeton, sub) {
  const db = ctx.env.DB;
  if (!(await tablesQuiYVa(db))) return null;
  const id = await dechiffrerCarte(ctx, await o.hmac(ctx, `carte|${sub}`), jeton, ctx.now());
  if (!id) return null;
  const d = await db.prepare("SELECT id, user_id FROM departs WHERE id = ?1 AND retire_le IS NULL").bind(id).first();
  return d && d.user_id !== sub ? { user_id: d.user_id, depart: d.id } : null;
}
/** L'autre personne d'une demande reçue ou envoyée (même fermée par un blocage, § 3.3) : { user_id, demande } ou null. */
export async function personneDeDemande(db, id, sub) {
  if (typeof id !== "string" || !X_RE.test(id) || !(await tablesQuiYVa(db))) return null;
  const x = await db.prepare("SELECT id, de, vers FROM demandes_contact WHERE id = ?1 AND (de = ?2 OR vers = ?2)").bind(id, sub).first();
  const autre = x ? (x.de === sub ? x.vers : x.de) : null;
  return autre ? { user_id: autre, demande: x.id } : null;
}
/** Un contact est-il ouvert entre a et b (niveau « contacts » du profil, § 4.2) ? Faux si les demandes sont fermées. */
export async function contactOuvert(env, db, a, b) {
  if (!configQuiYVa(env).contacts || !(await tablesQuiYVa(db))) return false;
  return !!(await db.prepare(`SELECT 1 AS x FROM demandes_contact WHERE ${PAIRE} AND etat = 'ouvert' AND retiree_le IS NULL LIMIT 1`).bind(a, b).first());
}
/** Ses départs, pour un contact (§ 4.1, niveau « contacts ») : lieu large, mois, quinzaine ; jamais un jour. */
export async function departsPourContact(db, sub, now) {
  if (!(await tablesQuiYVa(db))) return [];
  const { results } = await db.prepare("SELECT * FROM departs WHERE user_id = ?1 AND visible = 1 AND retire_le IS NULL AND mois >= ?2 ORDER BY mois, id LIMIT 5")
    .bind(sub, moisDe(now)).all();
  return results.map((d) => ({ lieu: lieuLarge(d), mois: d.mois, ...(d.quinzaine ? { quinzaine: d.quinzaine } : {}),
    activites: lireJson(d.activites, []), envies: lireJson(d.envies, []) }));
}

// ---------- routes ----------
export function routesQuiYVa(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);

  async function etat(ctx) {
    const cfg = configQuiYVa(ctx.env);
    const tables = await tablesQuiYVa(ctx.env.DB);
    return { ...cfg, quiYVa: cfg.quiYVa && tables, contacts: cfg.contacts && tables };
  }
  async function ouvertOuErreur(ctx, contacts = false) {
    const cfg = await etat(ctx);
    if (!cfg.quiYVa) throw new HttpError(503, "qui_y_va_ferme");
    if (contacts && !cfg.contacts) throw new HttpError(503, "contacts_fermes");
    return cfg;
  }
  /** Mettre en relation : compte, profil à jour et non restreint (ecrivain), 18 ans et plus, non suspendu, avec un pseudo. */
  async function relation(ctx, u) {
    const { p } = await o.ecrivain(ctx, u);
    if (!p.majeur_confirme_le) throw new HttpError(403, "age_18_requis");
    if (p.relation_suspendue_le || p.banni_le) throw new HttpError(403, "relation_suspendue");
    if (!p.pseudo) throw new HttpError(403, "pseudo_requis");
    return p;
  }
  /** G2 sur les lectures (service ouvert) : 403 age_18_requis tant que le profil n'a pas majeur_confirme_le (sans profil compris). */
  async function majeur(ctx, sub) {
    const p = await o.profil(ctx, sub);
    if (!p?.majeur_confirme_le) throw new HttpError(403, "age_18_requis");
  }
  /** Son propre départ, visible et dans sa fenêtre (réciprocité, § 5.2) : 403 depart_requis ou 403 hors_fenetre. */
  async function monDepart(ctx, sub, id, cfg) {
    const d = typeof id === "string" && V_RE.test(id)
      ? await ctx.env.DB.prepare("SELECT * FROM departs WHERE id = ?1 AND user_id = ?2 AND visible = 1 AND retire_le IS NULL").bind(id, sub).first() : null;
    if (!d) throw new HttpError(403, "depart_requis");
    const f = fenetre(d.mois, cfg.fenetreJours);
    if (!(ctx.now() >= f.des && ctx.now() < f.jusqua)) throw erreur(HttpError, 403, "hors_fenetre", { visibleDes: jour(f.des) });
    return d;
  }
  /**
   * Cartes éligibles pour ce lecteur, depuis son départ (§ 5.2) : même pays (pays ou zone), mois à un mois près, départ visible
   * et dans sa fenêtre, personne de 18 ans et plus avec pseudo, non suspendue, non restreinte, non bannie, compte ouvert, non
   * bloquée dans un sens ou dans l'autre, moins de 10 demandes reçues en attente. Une carte par personne (le départ le plus
   * proche du mois du lecteur) : le seuil compte des personnes.
   */
  async function eligibles(ctx, sub, d, cfg) {
    const db = ctx.env.DB, now = ctx.now();
    const mois = [decaler(d.mois, -1), d.mois, decaler(d.mois, 1)].filter((m) => dansFenetre(m, cfg.fenetreJours, now));
    if (!mois.length) return [];
    const { results } = await db.prepare(
      `SELECT d.id, d.user_id, d.pays, d.mois, d.activites, d.envies, p.niveau, p.visibilite, p.interets, p.langues
       FROM departs d JOIN profils_publics p ON p.user_id = d.user_id JOIN accounts a ON a.user_id = d.user_id
       WHERE d.pays = ?1 AND d.mois IN (${marques(mois.length, 4)}) AND d.visible = 1 AND d.retire_le IS NULL AND d.user_id <> ?2
         AND ${active("p", "a")}
         AND (SELECT COUNT(*) FROM demandes_contact x JOIN profils_publics q ON q.user_id = x.de JOIN accounts b ON b.user_id = x.de
              WHERE x.vers = d.user_id AND x.etat = 'envoyee' AND x.expire_le > ?3 AND x.retiree_le IS NULL AND ${active("q", "b")}) < ${RECUES_EN_ATTENTE_MAX}
       ORDER BY d.id LIMIT 3000`,
    ).bind(d.pays, sub, now, ...mois).all();
    const masques = await o.masquesDe(ctx, { sub });
    const ecart = (m) => Math.abs(debutMois(m) - debutMois(d.mois));
    const parPersonne = new Map();
    for (const r of results) {
      const avant = parPersonne.get(r.user_id);
      if (!avant || ecart(r.mois) < ecart(avant.mois) || (ecart(r.mois) === ecart(avant.mois) && r.mois < avant.mois)) parPersonne.set(r.user_id, r);
    }
    const out = [];
    for (const r of parPersonne.values()) {
      if (masques.bloqueurs.has(r.user_id) || masques.has(await o.hmac(ctx, `bloc|${r.user_id}`))) continue;
      out.push(r);
    }
    return out;
  }
  /** Champs montrés d'un profil : `langues` et `interets` au niveau « membres » ou « tous » seulement (§ 5.2, § 6.3). */
  const montre = (vis, champ) => ["tous", "membres"].includes(niveauDe(vis, champ, true));
  function enrichi(row) {
    const vis = lireVisibilite(row.visibilite), n = champsNouveaux(row);
    return { ...(montre(vis, "langues") && n.langues.length ? { langues: n.langues } : {}), ...(montre(vis, "interets") && n.interets.length ? { interets: n.interets } : {}) };
  }

  // ----- départs -----
  function lireDepart(body, now) {
    if (Object.keys(body).some((k) => !CHAMPS_DEPART.has(k))) throw new HttpError(400, "champ_invalide"); // spot, établissement, position…
    const { id, pays, zone, mois, quinzaine, activites, envies, visible } = body;
    if (typeof id !== "string" || !V_RE.test(id)) throw new HttpError(400, "champ_invalide");
    if (absent(pays) === absent(zone)) throw new HttpError(400, "champ_invalide");
    if (!absent(pays) && typeof pays !== "string") throw new HttpError(400, "champ_invalide");
    if (!absent(zone) && typeof zone !== "string") throw new HttpError(400, "champ_invalide");
    if (typeof mois !== "string" || !MOIS_RE.test(mois) || mois < moisDe(now) || mois > decaler(moisDe(now), MOIS_AVANCE_MAX)) throw new HttpError(400, "champ_invalide");
    if (!absent(quinzaine) && quinzaine !== 1 && quinzaine !== 2) throw new HttpError(400, "champ_invalide");
    const liste = (v, permis, max) => Array.isArray(v) && v.length >= 1 && v.length <= max && new Set(v).size === v.length && v.every((x) => permis.includes(x));
    // G9 : au moins une activité et 1 à 3 envies, toujours une activité comme motif.
    if (!liste(activites, ACTIVITES, ACTIVITES.length) || !liste(envies, ENVIES, 3)) throw new HttpError(400, "champ_invalide");
    if (!absent(visible) && typeof visible !== "boolean") throw new HttpError(400, "champ_invalide");
    let p = pays ?? null;
    if (zone !== undefined && zone !== null) {
      const z = ZONES.get(zone);
      if (!z) throw new HttpError(400, "lieu_inconnu");
      p = z.pays;
    } else if (!PAYS.has(pays)) throw new HttpError(400, "lieu_inconnu");
    return { id, pays: p, zone: zone ?? null, mois, quinzaine: quinzaine ?? null, activites, envies, visible: visible === true };
  }
  /**
   * Premier départ visible d'un compte (§ 5.2, nouveaux comptes) : refusé si 3 comptes ont déjà fait le leur depuis la même IP
   * dans les 30 jours. Renvoie l'instruction qui l'inscrit, ou null si ce n'est pas son premier.
   */
  async function premierVisible(ctx, sub) {
    const db = ctx.env.DB, now = ctx.now();
    const compte = await o.hmac(ctx, `relation-compte|${sub}`);
    const deja = await db.prepare(`SELECT 1 AS x FROM relation_ip WHERE compte = ?1 AND cree_le > ?2
      UNION ALL SELECT 1 FROM departs WHERE user_id = ?3 AND visible = 1 AND retire_le IS NULL LIMIT 1`).bind(compte, now - IP_FENETRE_MS, sub).first();
    if (deja) return null;
    const ip = await o.hmac(ctx, `relation-ip|${ctx.ip}`);
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM relation_ip WHERE ip = ?1 AND cree_le > ?2").bind(ip, now - IP_FENETRE_MS).first();
    if (n >= IP_COMPTES_MAX) throw new HttpError(429, "rate_limited", { "retry-after": "86400" });
    return db.prepare("INSERT INTO relation_ip (ip, compte, jour, cree_le) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(ip, compte) DO UPDATE SET jour = excluded.jour, cree_le = excluded.cree_le")
      .bind(ip, compte, jour(now), now);
  }
  async function departCreer(ctx) {
    const cfg = await ouvertOuErreur(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 1024);
    const now = ctx.now(), db = ctx.env.DB;
    const d = lireDepart(body, now);
    await relation(ctx, u);
    const ancien = await db.prepare("SELECT user_id, visible FROM departs WHERE id = ?1").bind(d.id).first();
    if (ancien) {
      if (ancien.user_id !== u.sub) throw new HttpError(400, "champ_invalide");
      return json(200, { id: d.id, visible: ancien.visible === 1 });
    }
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM departs WHERE user_id = ?1 AND retire_le IS NULL AND mois >= ?2").bind(u.sub, moisDe(now)).first();
    if (n >= DEPARTS_ACTIFS_MAX) throw new HttpError(409, "departs_complets");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "departs-creer", u.sub, [[3, DAY], [10, 30 * DAY]]);
    const ip = d.visible ? await premierVisible(ctx, u.sub) : null;
    const b = await guardCall(ctx.env, `day:departs:${jour(now)}`, "/budget", { limit: cfg.departsBudget });
    if (!b.ok) throw new HttpError(503, "departs_pleins");
    await db.batch([
      db.prepare(`INSERT INTO departs (id, user_id, pays, zone, mois, quinzaine, activites, envies, visible, cree_le, maj_le)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)`).bind(d.id, u.sub, d.pays, d.zone, d.mois, d.quinzaine, JSON.stringify(d.activites), JSON.stringify(d.envies),
        d.visible ? 1 : 0, now),
      ...(ip ? [ip] : []),
    ]);
    logEvent({ evt: "qui_y_va", reason: "depart" });
    return json(201, { id: d.id, visible: d.visible });
  }
  async function departsMiens(ctx) {
    const u = await requireUser(ctx);
    const cfg = await etat(ctx);
    if (!cfg.quiYVa) return json(200, { ouvert: false, departs: [] }, { "cache-control": "private, no-store" });
    await majeur(ctx, u.sub);
    await limit(ctx, "departs-lire", u.sub, [[60, MIN]]);
    const now = ctx.now();
    const { results } = await ctx.env.DB.prepare("SELECT * FROM departs WHERE user_id = ?1 AND retire_le IS NULL AND mois >= ?2 ORDER BY mois, id LIMIT ?3")
      .bind(u.sub, moisDe(now), DEPARTS_ACTIFS_MAX).all();
    return json(200, {
      ouvert: true,
      departs: results.map((d) => ({ id: d.id, lieu: lieuPropre(d), mois: d.mois, quinzaine: d.quinzaine, activites: lireJson(d.activites, []), envies: lireJson(d.envies, []),
        visible: d.visible === 1, visibleDes: jour(fenetre(d.mois, cfg.fenetreJours).des) })),
    }, { "cache-control": "private, no-store" });
  }
  async function departVisible(ctx) {
    await ouvertOuErreur(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 512);
    if (typeof body.id !== "string" || !V_RE.test(body.id) || typeof body.visible !== "boolean") throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const d = await db.prepare("SELECT id, visible FROM departs WHERE id = ?1 AND user_id = ?2 AND retire_le IS NULL").bind(body.id, u.sub).first();
    if (!d) throw new HttpError(404, "introuvable");
    // Se rendre invisible est toujours possible ; se montrer demande les mêmes conditions que déclarer un départ visible.
    if (body.visible) await relation(ctx, u);
    await o.ecritures(ctx, u.sub);
    const ip = body.visible && d.visible !== 1 ? await premierVisible(ctx, u.sub) : null;
    await db.batch([db.prepare("UPDATE departs SET visible = ?2, maj_le = ?3 WHERE id = ?1").bind(body.id, body.visible ? 1 : 0, now), ...(ip ? [ip] : [])]);
    return json(200, { ok: true, visible: body.visible });
  }
  async function departRetirer(ctx) {
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 512);
    if (typeof body.id !== "string" || !V_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    if (!(await tablesQuiYVa(db))) throw new HttpError(404, "introuvable");
    const d = await db.prepare("SELECT id FROM departs WHERE id = ?1 AND user_id = ?2 AND retire_le IS NULL").bind(body.id, u.sub).first();
    if (!d) throw new HttpError(404, "introuvable");
    await o.ecritures(ctx, u.sub);
    // Effacement réel, sauf sous scellé ou quand une demande en cours ou un contact ouvert pointe encore vers lui : il
    // disparaît alors de toutes les vues et la tâche de nuit l'efface plus tard (un contact ne pointe jamais vers un départ effacé).
    const garde = `(scelle_jusqu_au > ?2 OR EXISTS (SELECT 1 FROM demandes_contact x WHERE (x.depart_id = departs.id OR x.depart_vise_id = departs.id)
      AND x.etat IN ${ACTIFS} AND x.retiree_le IS NULL))`;
    await db.batch([
      db.prepare(`UPDATE departs SET visible = 0, retire_le = ?2, maj_le = ?2 WHERE id = ?1 AND ${garde}`).bind(body.id, now),
      db.prepare("DELETE FROM departs WHERE id = ?1 AND retire_le IS NULL").bind(body.id),
    ]);
    return json(200, { ok: true });
  }

  // ----- voir qui y va -----
  async function quiYVa(ctx) {
    const u = await requireUser(ctx);
    const cfg = await etat(ctx);
    const vide = { cartes: [], assez: false, plus: false };
    if (!cfg.quiYVa) return json(200, { ouvert: false, ...vide }, { "cache-control": "private, no-store" });
    await limit(ctx, "qui-y-va-ip", ctx.ip, [[120, MIN]]);
    const p = await o.profil(ctx, u.sub);
    if (!p) throw new HttpError(403, "profil_requis");
    if (p.restreint_le) throw new HttpError(403, "compte_restreint");
    if (!p.majeur_confirme_le) throw new HttpError(403, "age_18_requis");
    if (p.relation_suspendue_le || p.banni_le) throw new HttpError(403, "relation_suspendue");
    if (!p.pseudo) throw new HttpError(403, "pseudo_requis");
    const d = await monDepart(ctx, u.sub, ctx.url.searchParams.get("depart"), cfg);
    await limit(ctx, "qui-y-va-lire", u.sub, [[LECTURES_JOUR, DAY]]);
    const now = ctx.now(), db = ctx.env.DB;
    const tete = { ouvert: true, lieu: lieuPropre(d), mois: d.mois };
    const liste = await eligibles(ctx, u.sub, d, cfg);
    // Seuil (§ 5.2) : il compte exactement l'ensemble rendu, avant la coupe à 20 ; en dessous, aucune carte et aucun chiffre.
    if (liste.length < cfg.seuil) return json(200, { ...tete, ...vide }, { "cache-control": "private, no-store" });
    // Ordre tiré au hasard une fois par jour et par lecteur : clé secrète du jour, puis un hachage de chaque départ.
    const graine = await o.hmac(ctx, `qui-y-va|${u.sub}|${jour(now)}`);
    const rang = (id) => { let h = 2166136261; for (const c of graine + id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
    liste.sort((a, b) => rang(a.id) - rang(b.id) || (a.id < b.id ? -1 : 1));
    const montres = liste.slice(0, CARTES_MAX);
    // Même filtre que la règle de la paire à l'envoi : une demande close il y a plus de 180 jours ne compte plus.
    const { results: demandes } = await db.prepare(`SELECT de, vers, etat, ouvert_le, expire_le FROM demandes_contact WHERE de = ?1
      AND (etat IN ${ACTIFS} OR ${FIN_PAIRE} > ?2) AND vers IN (${marques(montres.length, 3)})`)
      .bind(u.sub, now - PAIRE_MS, ...montres.map((r) => r.user_id)).all();
    const deja = new Set(demandes.map((x) => x.vers));
    const redemande = (vers) => (deja.has(vers) ? redemandeLe(demandes.filter((x) => x.vers === vers), u.sub, now) : null);
    const lecteur = await o.hmac(ctx, `carte|${u.sub}`);
    const cartes = [];
    for (const r of montres) {
      cartes.push({ carte: await chiffrerCarte(ctx, lecteur, r.id, now), pays: r.pays, mois: r.mois, activites: lireJson(r.activites, []),
        ...(r.niveau ? { niveau: r.niveau } : {}), envies: lireJson(r.envies, []), ...enrichi(r), dejaDemande: deja.has(r.user_id), redemandeLe: redemande(r.user_id) });
    }
    return json(200, { ...tete, cartes, assez: true, plus: liste.length > CARTES_MAX }, { "cache-control": "private, no-store" });
  }

  // ----- demandes -----
  function lireMoyen(m) {
    if (!m || typeof m !== "object" || Array.isArray(m) || Object.keys(m).some((k) => k !== "type" && k !== "valeur")) throw new HttpError(400, "champ_invalide");
    if (!Object.hasOwn(MOYENS, m.type) || typeof m.valeur !== "string" || !MOYENS[m.type].test(m.valeur)) throw new HttpError(400, "champ_invalide");
    return { type: m.type, valeur: m.valeur };
  }
  /** État d'une demande vu par le DEMANDEUR (§ 6.3) : jamais « refusee » ; refus et oubli se lisent pareil. */
  function etatDemandeur(x, now) {
    if (x.etat === "refusee" || x.etat === "envoyee") return now < x.expire_le ? "envoyee" : "sans_suite";
    if (x.etat === "expiree") return "sans_suite";
    return x.etat;
  }
  /** État vu par le DESTINATAIRE : il ne voit jamais une demande en relecture ni rejetée. */
  const etatDestinataire = (x, now) => (x.etat === "envoyee" && now >= x.expire_le ? "expiree" : x.etat);

  async function contactEnvoyer(ctx) {
    const cfg = await ouvertOuErreur(ctx, true);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 2048);
    if (Object.keys(body).some((k) => !CHAMPS_DEMANDE.has(k))) throw new HttpError(400, "champ_invalide");
    if (typeof body.id !== "string" || !X_RE.test(body.id) || typeof body.depart !== "string" || typeof body.carte !== "string" || !PHRASES.includes(body.phrase))
      throw new HttpError(400, "champ_invalide");
    const moyen = lireMoyen(body.moyen);
    // Message libre : fermé au départ (CONTACTS_TEXTE_LIBRE) ; ouvert, il est filtré et attend la relecture du fondateur.
    let texte = null;
    if (!absent(body.texte)) {
      if (!cfg.texteLibre) throw new HttpError(400, "champ_invalide");
      const f = filtrerConseil(body.texte, { min: 10, max: 280 });
      if (!f.ok || !f.texte) throw erreur(HttpError, 422, "texte_refuse", { raison: f.ok ? "longueur" : f.raison });
      texte = f.texte;
    }
    if (body.conseils !== cfg.conseils) throw new HttpError(400, "conseils_requis");
    await relation(ctx, u);
    const db = ctx.env.DB, now = ctx.now();
    const a = await db.prepare("SELECT created_at FROM accounts WHERE user_id = ?1").bind(u.sub).first();
    if (!a) throw new HttpError(403, "compte_trop_recent");
    // possibleLe : le jour où le compte aura 7 jours (une date est plus claire qu'un refus ; elle ne parle que de soi).
    if (a.created_at > now - COMPTE_MIN_MS) throw erreur(HttpError, 403, "compte_trop_recent", { possibleLe: jour(a.created_at + COMPTE_MIN_MS) });
    const ancienne = await db.prepare("SELECT * FROM demandes_contact WHERE id = ?1").bind(body.id).first();
    if (ancienne) {
      if (ancienne.de !== u.sub || ancienne.retiree_le) throw new HttpError(404, "introuvable");
      return json(200, { id: ancienne.id, etat: etatDemandeur(ancienne, now), expireLe: dernierJour(ancienne.expire_le) });
    }
    const mien = await monDepart(ctx, u.sub, body.depart, cfg);
    // La carte : ce lecteur, aujourd'hui ou hier, et une personne encore éligible pour lui ; sinon la même réponse partout.
    const vise = await dechiffrerCarte(ctx, await o.hmac(ctx, `carte|${u.sub}`), body.carte, now);
    const cible = vise ? (await eligibles(ctx, u.sub, mien, cfg)).find((r) => r.id === vise) : null;
    if (!cible) throw new HttpError(404, "introuvable");
    // Une demande par paire : en cours, ou close il y a moins de 180 jours (un refus compte depuis son expiration : silencieux).
    const { results: paires } = await db.prepare(`SELECT de, etat, ouvert_le, expire_le FROM demandes_contact WHERE ${PAIRE}
      AND (etat IN ${ACTIFS} OR ${FIN_PAIRE} > ?3) LIMIT 20`).bind(u.sub, cible.user_id, now - PAIRE_MS).all();
    if (paires.length) throw erreur(HttpError, 409, "deja_demande", { redemandeLe: redemandeLe(paires, u.sub, now) });
    // En attente : une demande refusée compte jusqu'à son expiration, comme une demande sans réponse (sinon le refus se verrait).
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM demandes_contact WHERE de = ?1 AND etat IN ('relecture','envoyee','refusee') AND expire_le > ?2 AND retiree_le IS NULL")
      .bind(u.sub, now).first();
    if (n >= ENVOYEES_EN_ATTENTE_MAX) throw new HttpError(409, "demandes_en_attente");
    await o.ecritures(ctx, u.sub);
    // 3 demandes par jour, 10 par semaine, avec le jour où ça repasse (§ 6.2) ; le Guard reste le filet (429 rate_limited).
    const { results: recentes } = await db.prepare("SELECT cree_le FROM demandes_contact WHERE de = ?1 AND cree_le > ?2 ORDER BY cree_le DESC LIMIT 10")
      .bind(u.sub, now - 7 * DAY).all();
    const duJour = recentes.filter((r) => r.cree_le > now - DAY);
    const libreJour = duJour.length >= 3 ? duJour[2].cree_le + DAY : 0;
    const libreSemaine = recentes.length >= 10 ? recentes[9].cree_le + 7 * DAY : 0;
    // Les deux limites atteintes : la plus tardive des deux dates, sinon le demandeur reviendrait pour un second refus.
    if (libreJour || libreSemaine)
      throw erreur(HttpError, 429, "limite_demandes", { limite: libreSemaine >= libreJour ? "semaine" : "jour", possibleLe: jour(Math.max(libreJour, libreSemaine)) });
    await limit(ctx, "contacts-envoyer", u.sub, [[3, DAY], [10, 7 * DAY]]);
    const b = await guardCall(ctx.env, `day:contacts:${jour(now)}`, "/budget", { limit: cfg.contactsBudget });
    if (!b.ok) throw new HttpError(503, "contacts_pleins");
    const expire = expirationDemande(now, cible.mois);
    const etatNaissance = texte ? "relecture" : "envoyee";
    await db.batch([
      db.prepare(`INSERT INTO demandes_contact (id, de, vers, depart_id, depart_vise_id, phrase, texte, etat, cree_le, expire_le)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`).bind(body.id, u.sub, cible.user_id, mien.id, cible.id, body.phrase, texte, etatNaissance, now, expire),
      db.prepare("INSERT INTO contact_moyens (demande_id, user_id, type, valeur) VALUES (?1, ?2, ?3, ?4)").bind(body.id, u.sub, moyen.type, moyen.valeur),
    ]);
    logEvent({ evt: "contacts", reason: "demande" });
    // expireLe au jour : il n'est montré qu'au demandeur lui-même (G4).
    return json(201, { id: body.id, etat: etatNaissance, expireLe: dernierJour(expire) });
  }

  async function contactsLire(ctx) {
    const u = await requireUser(ctx);
    const cfg = await etat(ctx);
    const prive = { "cache-control": "private, no-store" };
    if (!cfg.contacts) return json(200, { ouvert: false, conseils: cfg.conseils, recues: [], envoyees: [], ouverts: [], plus: { recues: false, envoyees: false, ouverts: false } }, prive);
    await majeur(ctx, u.sub);
    await limit(ctx, "contacts-lire", u.sub, [[60, MIN]]);
    const db = ctx.env.DB, now = ctx.now();
    const { results: recues } = await db.prepare(
      `SELECT x.*, p.pseudo, p.activites AS p_activites, p.niveau, p.visibilite, p.interets, p.langues, d.pays, d.mois
       FROM demandes_contact x JOIN profils_publics p ON p.user_id = x.de JOIN accounts a ON a.user_id = x.de LEFT JOIN departs d ON d.id = x.depart_id
       WHERE x.vers = ?1 AND x.retiree_le IS NULL AND x.etat IN ('envoyee','refusee') AND x.expire_le > ?2 AND ${active("p", "a")}
       ORDER BY x.cree_le DESC, x.id LIMIT 11`,
    ).bind(u.sub, now).all();
    const { results: envoyees } = await db.prepare(
      `SELECT x.*, d.pays, d.mois, d.activites FROM demandes_contact x LEFT JOIN departs d ON d.id = x.depart_vise_id
       WHERE x.de = ?1 AND x.retiree_le IS NULL AND x.etat NOT IN ('ouvert','ferme') ORDER BY x.cree_le DESC, x.id LIMIT 11`,
    ).bind(u.sub).all();
    const { results: ouverts } = await db.prepare(
      `SELECT x.id, x.etat, x.de, x.vers, x.ouvert_le, p.pseudo, d.pays, d.zone, d.mois, d.quinzaine, m.type, m.valeur, m.efface_le
       FROM demandes_contact x
       LEFT JOIN profils_publics p ON p.user_id = CASE WHEN x.de = ?1 THEN x.vers ELSE x.de END
       LEFT JOIN departs d ON d.id = CASE WHEN x.de = ?1 THEN x.depart_vise_id ELSE x.depart_id END
       LEFT JOIN contact_moyens m ON m.demande_id = x.id AND x.etat = 'ouvert' AND m.user_id = CASE WHEN x.de = ?1 THEN x.vers ELSE x.de END
       WHERE (x.de = ?1 OR x.vers = ?1) AND x.retiree_le IS NULL AND x.etat IN ('ouvert','ferme')
       ORDER BY x.etat = 'ouvert' DESC, x.ouvert_le DESC, x.id LIMIT 21`,
    ).bind(u.sub).all();
    const deVue = (x) => {
      const vis = lireVisibilite(x.visibilite);
      return { pseudo: x.pseudo, ...(montre(vis, "activites") ? { activites: lireJson(x.p_activites, []) } : {}),
        ...(montre(vis, "niveau") && x.niveau ? { niveau: x.niveau } : {}), ...enrichi(x) };
    };
    return json(200, {
      ouvert: true,
      conseils: cfg.conseils,
      // Reçues : le pseudo du demandeur (montré en envoyant) et ce que montrerait sa carte. Jamais son moyen avant l'accord.
      recues: recues.slice(0, 10).map((x) => ({ id: x.id, etat: etatDestinataire(x, now), de: deVue(x), ...(x.pays ? { pays: x.pays, mois: x.mois } : {}),
        phrase: x.phrase, recueLe: jour(x.cree_le), expireLe: dernierJour(x.expire_le) })),
      // Envoyées : rien de plus que la carte (ni pseudo, ni zone, ni quinzaine, ni moyen) ; jamais « refusee ».
      envoyees: envoyees.slice(0, 10).map((x) => ({ id: x.id, vers: x.pays ? { pays: x.pays, mois: x.mois, activites: lireJson(x.activites, []) } : null,
        etat: etatDemandeur(x, now), expireLe: dernierJour(x.expire_le) })),
      // Ouverts (des deux côtés) : le pseudo, le moyen, le lieu large et la quinzaine de l'autre. Fermés : sans rien de tout cela,
      // pseudo compris (il suivrait sinon les changements de pseudo de l'autre pendant 180 jours).
      ouverts: ouverts.slice(0, 20).map((x) => (x.etat === "ouvert"
        ? { id: x.id, etat: "ouvert", avec: { pseudo: x.pseudo ?? null }, moyen: x.type ? { type: x.type, valeur: x.valeur } : null,
          lieu: x.pays ? lieuLarge(x) : null, periode: x.mois ? { mois: x.mois, ...(x.quinzaine ? { quinzaine: x.quinzaine } : {}) } : null,
          ouvertLe: jour(x.ouvert_le), effaceLe: x.efface_le ? dernierJour(x.efface_le) : null }
        : { id: x.id, etat: "ferme", avec: { pseudo: null } })),
      plus: { recues: recues.length > 10, envoyees: envoyees.length > 10, ouverts: ouverts.length > 20 },
    }, prive);
  }

  async function contactRepondre(ctx) {
    const cfg = await ouvertOuErreur(ctx, true);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 1024);
    if (typeof body.id !== "string" || !X_RE.test(body.id) || typeof body.accepte !== "boolean") throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const x = await db.prepare("SELECT * FROM demandes_contact WHERE id = ?1 AND vers = ?2 AND de IS NOT NULL AND retiree_le IS NULL AND etat IN ('envoyee','refusee','ouvert','ferme')")
      .bind(body.id, u.sub).first();
    // Le demandeur est relu : restreint, suspendu, banni, sans réponse « oui » à l'âge ou parti depuis l'envoi → même 404.
    const demandeur = x ? await db.prepare(`SELECT 1 AS x FROM profils_publics p JOIN accounts a ON a.user_id = p.user_id WHERE p.user_id = ?1 AND ${active("p", "a")}`)
      .bind(x.de).first() : null;
    if (!x || !demandeur || (x.etat === "envoyee" && now >= x.expire_le)) throw new HttpError(404, "introuvable");
    if (x.etat !== "envoyee") throw new HttpError(409, "deja_repondu");
    if (!body.accepte) {
      // Refus silencieux : le demandeur lira « envoyee » jusqu'à expireLe, puis « sans_suite ». Son moyen est effacé tout de suite.
      await db.batch([
        db.prepare("UPDATE demandes_contact SET etat = 'refusee', ferme_le = ?2 WHERE id = ?1 AND etat = 'envoyee'").bind(x.id, now),
        db.prepare(`DELETE FROM contact_moyens WHERE demande_id = ?1 AND ${libre(2)}`).bind(x.id, now),
      ]);
      return json(200, { ok: true, etat: "refusee" });
    }
    const moyen = lireMoyen(body.moyen);
    if (body.conseils !== cfg.conseils) throw new HttpError(400, "conseils_requis");
    await relation(ctx, u);
    await o.ecritures(ctx, u.sub);
    const mois = await db.prepare("SELECT (SELECT mois FROM departs WHERE id = ?1) AS a, (SELECT mois FROM departs WHERE id = ?2) AS b").bind(x.depart_id, x.depart_vise_id).first();
    const efface = effacementMoyens(now, mois?.a, mois?.b);
    await db.batch([
      db.prepare("UPDATE demandes_contact SET etat = 'ouvert', ouvert_le = ?2 WHERE id = ?1 AND etat = 'envoyee'").bind(x.id, now),
      db.prepare("INSERT INTO contact_moyens (demande_id, user_id, type, valeur) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(demande_id, user_id) DO UPDATE SET type = excluded.type, valeur = excluded.valeur")
        .bind(x.id, u.sub, moyen.type, moyen.valeur),
      db.prepare("UPDATE contact_moyens SET efface_le = ?2 WHERE demande_id = ?1").bind(x.id, efface),
    ]);
    logEvent({ evt: "contacts", reason: "ouvert" });
    return json(200, { ok: true, etat: "ouvert" });
  }

  async function contactFermer(ctx) {
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 512);
    if (typeof body.id !== "string" || !X_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    if (!(await tablesQuiYVa(db))) throw new HttpError(404, "introuvable");
    const x = await db.prepare("SELECT id, etat FROM demandes_contact WHERE id = ?1 AND (de = ?2 OR vers = ?2) AND retiree_le IS NULL").bind(body.id, u.sub).first();
    if (!x) throw new HttpError(404, "introuvable");
    if (x.etat !== "ouvert") throw new HttpError(409, "statut_bloque");
    await db.batch([
      db.prepare("UPDATE demandes_contact SET etat = 'ferme', ferme_le = ?2 WHERE id = ?1 AND etat = 'ouvert'").bind(x.id, now),
      db.prepare(`DELETE FROM contact_moyens WHERE demande_id = ?1 AND ${libre(2)}`).bind(x.id, now),
    ]);
    return json(200, { ok: true });
  }

  return {
    "POST /api/v1/departs": ["departs_creer", departCreer],
    "GET /api/v1/departs/miens": ["departs_miens", departsMiens, { csrf: false }],
    "POST /api/v1/departs/visible": ["departs_visible", departVisible],
    "POST /api/v1/departs/retirer": ["departs_retirer", departRetirer],
    "GET /api/v1/qui-y-va": ["qui_y_va", quiYVa, { csrf: false }],
    "POST /api/v1/contacts": ["contacts_envoyer", contactEnvoyer],
    "GET /api/v1/contacts": ["contacts_lire", contactsLire, { csrf: false }],
    "POST /api/v1/contacts/repondre": ["contacts_repondre", contactRepondre],
    "POST /api/v1/contacts/fermer": ["contacts_fermer", contactFermer],
  };
}

// ---------- modération (fondateur seul, depuis src/communaute-moderation.js) ----------
export const ACTIONS_QUI_Y_VA = ["publier_demande", "rejeter_demande", "signalement_autorites", "lever_scelle"];

/**
 * Dossier visé par signalement_autorites ou lever_scelle (§ 3.6) : une demande « x_… », ou la personne d'un dossier de
 * signalement « u_… » (personne) ou « v_… » (carte, donc départ), retrouvée par vise_user_id (ou, pour un départ scellé
 * listé dans la file, par son départ). 400 si la cible est mal formée, 404 si elle est inconnue.
 */
async function dossierScelle(db, cible, HttpError) {
  if (typeof cible === "string" && X_RE.test(cible)) {
    if (!(await db.prepare("SELECT 1 AS x FROM demandes_contact WHERE id = ?1").bind(cible).first())) throw new HttpError(404, "introuvable");
    return { cible, type: "demande", u: null };
  }
  const type = typeof cible !== "string" ? null : U_RE.test(cible) ? "personne" : V_RE.test(cible) ? "depart" : null;
  if (!type) throw new HttpError(400, "champ_invalide");
  const s = (await db.prepare("SELECT vise_user_id AS u FROM signalements_contenus WHERE cible_type = ?1 AND cible_id = ?2 AND vise_user_id IS NOT NULL LIMIT 1").bind(type, cible).first())
    ?? (type === "depart" ? await db.prepare("SELECT user_id AS u FROM departs WHERE id = ?1").bind(cible).first() : null);
  if (!s?.u) throw new HttpError(404, "introuvable");
  return { cible, type, u: s.u };
}
/**
 * Périmètre du scellé d'un dossier, en trois morceaux [table, condition, paramètres] :
 *   - demande « x_ » : elle, ses deux moyens, ses deux départs ;
 *   - personne « u_ » ou départ « v_ » : le départ signalé, ses départs déjà scellés, ses demandes avec ceux qui l'ont
 *     signalée dans CE dossier ou déjà sous scellé, leurs moyens et leurs départs. Jamais une demande d'un tiers sans rapport
 *     avec le dossier ni avec un scellé (elle le retiendrait sans raison, suppression de son compte comprise).
 * Paramètres : ?1 cible, ?2 personne, ?3 maintenant, ?4 type du dossier ; l'appelant ajoute ?5 (la date du scellé).
 */
function perimetreScelle(d, now) {
  if (d.type === "demande") {
    const p = [d.cible, null, now, d.type];
    return [
      ["departs", "id IN (SELECT depart_id FROM demandes_contact WHERE id = ?1 UNION SELECT depart_vise_id FROM demandes_contact WHERE id = ?1)", p],
      ["contact_moyens", "demande_id = ?1", p],
      ["demandes_contact", "id = ?1", p],
    ];
  }
  const sig = "SELECT auteur FROM signalements_contenus WHERE cible_type = ?4 AND cible_id = ?1";
  const siennes = `(de = ?2 OR vers = ?2) AND (scelle_jusqu_au > ?3 OR de IN (${sig}) OR vers IN (${sig}))`;
  const p = [d.cible, d.u, now, d.type];
  return [
    ["departs", `(id = ?1 OR (user_id = ?2 AND scelle_jusqu_au > ?3) OR id IN (SELECT depart_id FROM demandes_contact WHERE ${siennes}
      UNION SELECT depart_vise_id FROM demandes_contact WHERE ${siennes}))`, p],
    ["contact_moyens", `demande_id IN (SELECT id FROM demandes_contact WHERE ${siennes})`, p],
    ["demandes_contact", siennes, p],
  ];
}
/** Lignes du périmètre que les autorités ont prolongées (au-delà de 12 mois) : ce que lever_scelle ramène à 12 mois. */
async function prolongees(db, morceaux, limite) {
  let n = 0;
  for (const [t, w, p] of morceaux) n += (await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE (${w}) AND scelle_jusqu_au > ?5`).bind(...p, limite).first())?.n ?? 0;
  return n;
}

/** Demandes en relecture (message libre ouvert) : à modérer. */
export async function aModererQuiYVa(db) {
  if (!(await tablesQuiYVa(db))) return 0;
  return (await db.prepare("SELECT COUNT(*) AS n FROM demandes_contact WHERE etat = 'relecture' AND retiree_le IS NULL").first())?.n ?? 0;
}
/**
 * Listes de la file : demandes en relecture (texte, phrase), et preuves sous scellé (demandes, pseudos du moment, les deux
 * moyens, les départs ; puis les départs scellés eux-mêmes, avec leur dossier « v_ »), celles d'une personne dont la mise en
 * relation est suspendue en tête. Jamais un identifiant de compte.
 * Chaque lecture des scellés écrit une ligne « consulter_scelle » au journal (§ 3.6).
 */
export async function fileQuiYVa(db, now) {
  if (!(await tablesQuiYVa(db))) return {};
  const { results: relecture } = await db.prepare("SELECT id, phrase, texte, cree_le FROM demandes_contact WHERE etat = 'relecture' AND retiree_le IS NULL ORDER BY cree_le LIMIT 50").all();
  const { results: s } = await db.prepare(
    `SELECT x.*, (SELECT COUNT(*) FROM profils_publics p WHERE p.user_id IN (x.de, x.vers) AND p.relation_suspendue_le IS NOT NULL) AS suspendus
     FROM demandes_contact x WHERE x.scelle_jusqu_au > ?1 ORDER BY suspendus > 0 DESC, x.cree_le LIMIT 50`,
  ).bind(now).all();
  const scelles = [];
  for (const x of s) {
    const { results: m } = await db.prepare("SELECT user_id, type, valeur FROM contact_moyens WHERE demande_id = ?1").bind(x.id).all();
    const dep = async (id) => (id ? db.prepare("SELECT pays, zone, mois, quinzaine FROM departs WHERE id = ?1").bind(id).first() : null);
    scelles.push({
      demande: x.id, urgent: x.suspendus > 0, etat: x.etat, phrase: x.phrase, texte: x.texte, pseudos: lireJson(x.pseudos_scelles, null),
      moyens: m.map((y) => ({ de: y.user_id === x.de ? "demandeur" : "destinataire", type: y.type, valeur: y.valeur })),
      departs: { demandeur: await dep(x.depart_id), destinataire: await dep(x.depart_vise_id) },
      creeLe: x.cree_le, ouvertLe: x.ouvert_le, fermeLe: x.ferme_le, scelleJusquAu: x.scelle_jusqu_au,
    });
  }
  // Départs sous scellé (une carte signalée, ou à l'origine d'une demande scellée) : leur identifiant est le dossier « v_ »
  // de la file des personnes ; le pseudo actuel de la personne (la carte n'en montrait aucun) ; suspendus en tête.
  const { results: dd } = await db.prepare(
    `SELECT d.id, d.pays, d.zone, d.mois, d.quinzaine, d.activites, d.envies, d.retire_le, d.scelle_jusqu_au, p.pseudo,
       (p.relation_suspendue_le IS NOT NULL) AS suspendu,
       EXISTS (SELECT 1 FROM signalements_contenus s WHERE s.cible_type = 'depart' AND s.cible_id = d.id) AS signale
     FROM departs d LEFT JOIN profils_publics p ON p.user_id = d.user_id WHERE d.scelle_jusqu_au > ?1 ORDER BY suspendu DESC, d.cree_le LIMIT 50`,
  ).bind(now).all();
  const departs = dd.map((d) => ({ dossier: d.id, signale: d.signale === 1, urgent: d.suspendu === 1, pseudo: d.pseudo ?? null, pays: d.pays, zone: d.zone, mois: d.mois,
    quinzaine: d.quinzaine, activites: lireJson(d.activites, []), envies: lireJson(d.envies, []), retire: !!d.retire_le, scelleJusquAu: d.scelle_jusqu_au }));
  const lus = scelles.length + departs.length;
  if (lus) await db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (NULL, 'consulter_scelle', ?1, ?2)").bind(String(lus), now).run();
  return { demandes: relecture.map((x) => ({ id: x.id, phrase: x.phrase, texte: x.texte, creeLe: x.cree_le })), scelles, departs };
}
/**
 * Décisions : publier ou rejeter une demande en relecture (message libre) ; signaler aux autorités (DSA art. 18), qui prolonge
 * le scellé du périmètre du dossier (perimetreScelle) jusqu'à ce que le fondateur le lève (lever_scelle : 12 mois de plus, puis
 * effacement) et n'écrit au journal que la date et le pays. null si l'action ne le concerne pas.
 */
export async function deciderQuiYVa(ctx, body, { json, HttpError, logEvent }) {
  if (!ACTIONS_QUI_Y_VA.includes(body.action)) return null;
  const db = ctx.env.DB, now = ctx.now();
  if (!(await tablesQuiYVa(db))) throw new HttpError(404, "introuvable");
  const { action, cible } = body;
  if (action === "signalement_autorites") {
    if (typeof body.pays !== "string" || !/^[A-Z]{2}$/.test(body.pays)) throw new HttpError(400, "champ_invalide");
    const morceaux = perimetreScelle(await dossierScelle(db, cible, HttpError), now);
    // Les départs et les moyens d'abord (ils se lisent par les demandes), les demandes ensuite (pseudos du moment gardés).
    await db.batch([
      ...morceaux.map(([t, w, p]) => db.prepare(`UPDATE ${t} SET scelle_jusqu_au = MAX(COALESCE(scelle_jusqu_au, 0), ?5)${t === "demandes_contact" ? `, pseudos_scelles = ${PSEUDOS}` : ""}
        WHERE ${w}`).bind(...p, SCELLE_AUTORITES)),
      db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (NULL, 'signalement_autorites', ?1, ?2)").bind(body.pays, now),
    ]);
    logEvent({ evt: "moderation", reason: "signalement_autorites" });
    return json(200, { ok: true });
  }
  if (action === "lever_scelle") {
    // Le fondateur lève le scellé prolongé pour les autorités : il repart pour 12 mois à compter d'aujourd'hui (puis la tâche
    // de nuit efface, § 3.6). Rien à lever : 409. Journal sans identifiant ni texte.
    const morceaux = perimetreScelle(await dossierScelle(db, cible, HttpError), now);
    const douzeMois = now + SCELLE_MS;
    if (!(await prolongees(db, morceaux, douzeMois))) throw new HttpError(409, "statut_bloque");
    await db.batch([
      ...morceaux.map(([t, w, p]) => db.prepare(`UPDATE ${t} SET scelle_jusqu_au = ?5 WHERE (${w}) AND scelle_jusqu_au > ?5`).bind(...p, douzeMois)),
      db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (NULL, 'lever_scelle', NULL, ?1)").bind(now),
    ]);
    logEvent({ evt: "moderation", reason: "lever_scelle" });
    return json(200, { ok: true });
  }
  if (typeof cible !== "string" || !X_RE.test(cible)) throw new HttpError(400, "champ_invalide");
  const x = await db.prepare("SELECT * FROM demandes_contact WHERE id = ?1").bind(cible).first();
  if (!x) throw new HttpError(404, "introuvable");
  if (x.etat !== "relecture") throw new HttpError(409, "statut_bloque");
  const journal = (m = null) => db.prepare("INSERT INTO journal_moderation (cible, action, motif, le) VALUES (?1, ?2, ?3, ?4)").bind(cible, action, m, now);
  if (action === "publier_demande") {
    await db.batch([db.prepare("UPDATE demandes_contact SET etat = 'envoyee' WHERE id = ?1 AND etat = 'relecture'").bind(cible), journal()]);
    return json(200, { ok: true });
  }
  const motif = absent(body.motif) ? null : body.motif;
  if (motif !== null && !MOTIFS_REJET.includes(motif)) throw new HttpError(400, "champ_invalide");
  const faits = lireFaits(body, nettoyerTexte, HttpError);
  exigerFaits({ motif, faits }, HttpError);
  await db.batch([
    db.prepare("UPDATE demandes_contact SET etat = 'rejetee', ferme_le = ?2 WHERE id = ?1 AND etat = 'relecture'").bind(cible, now),
    db.prepare(`DELETE FROM contact_moyens WHERE demande_id = ?1 AND ${libre(2)}`).bind(cible, now),
    ...(x.de ? [exposePour(db, x.de, { type: "personne", decision: "demande_rejetee", motif, faits, now })] : []),
    journal(motif),
  ]);
  return json(200, { ok: true });
}

// ---------- compte : suppression, export, nuit ----------
/**
 * Suppression du compte (même lot que l'effacement du compte, § 3.5) : ses départs, ses moyens, ses demandes ; chez l'autre
 * personne, un contact ouvert passe à « fermé » et perd les deux moyens. Ce qui est sous scellé reste (suppression différée),
 * retiré de toutes les vues.
 */
export async function instructionsSuppressionQuiYVa(db, sub, now) {
  if (!(await tablesQuiYVa(db))) return [];
  return [
    // Contacts ouverts avec elle : « fermé » pour l'autre, sans rien garder de la personne partie (sauf scellé).
    db.prepare(`UPDATE demandes_contact SET etat = 'ferme', ferme_le = ?2, de = CASE WHEN de = ?1 THEN NULL ELSE de END, vers = CASE WHEN vers = ?1 THEN NULL ELSE vers END
      WHERE (de = ?1 OR vers = ?1) AND etat = 'ouvert' AND ${libre(2)}`).bind(sub, now),
    db.prepare(`DELETE FROM contact_moyens WHERE ${libre(2)} AND (user_id = ?1 OR demande_id IN (SELECT id FROM demandes_contact WHERE etat = 'ferme' AND ferme_le = ?2 AND (de IS NULL OR vers IS NULL)))`).bind(sub, now),
    db.prepare(`DELETE FROM demandes_contact WHERE (de = ?1 OR vers = ?1) AND ${libre(2)}`).bind(sub, now),
    // Sous scellé : fermé et retiré des vues, gardé pour le fondateur jusqu'à la fin du scellé.
    db.prepare(`UPDATE demandes_contact SET etat = CASE WHEN etat IN ${ACTIFS} THEN 'ferme' ELSE etat END, ferme_le = COALESCE(ferme_le, ?2), retiree_le = COALESCE(retiree_le, ?2)
      WHERE de = ?1 OR vers = ?1`).bind(sub, now),
    db.prepare(`DELETE FROM departs WHERE user_id = ?1 AND ${libre(2)}`).bind(sub, now),
    db.prepare("UPDATE departs SET visible = 0, retire_le = COALESCE(retire_le, ?2) WHERE user_id = ?1").bind(sub, now),
  ];
}

/**
 * Export (§ 3.5) : ses départs et ses demandes. Une demande envoyée garde l'état vu par le demandeur (jamais « refusee ») ; un
 * contact ouvert est exporté avec son propre moyen, jamais celui de l'autre ; rien de ce qui est retiré des vues (scellé).
 * Son propre moyen n'est exporté que pour un contact ouvert : effacé au refus, il trahirait sinon le refus.
 */
export async function exportQuiYVa(db, sub, now) {
  if (!(await tablesQuiYVa(db))) return {};
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const { results: d } = await db.prepare("SELECT * FROM departs WHERE user_id = ?1 AND retire_le IS NULL ORDER BY cree_le").bind(sub).all();
  const { results: x } = await db.prepare(`SELECT x.*, m.type, m.valeur FROM demandes_contact x LEFT JOIN contact_moyens m ON m.demande_id = x.id AND m.user_id = ?1 AND x.etat = 'ouvert'
    WHERE (x.de = ?1 OR x.vers = ?1) AND x.retiree_le IS NULL ORDER BY x.cree_le`).bind(sub).all();
  const vu = (y) => (y.de === sub
    ? (y.etat === "refusee" || y.etat === "envoyee" ? (now < y.expire_le ? "envoyee" : "sans_suite") : y.etat === "expiree" ? "sans_suite" : y.etat)
    : (y.etat === "envoyee" && now >= y.expire_le ? "expiree" : y.etat));
  const ligne = (y) => ({ id: y.id, etat: vu(y), phrase: y.phrase, ...(y.texte && y.de === sub ? { texte: y.texte } : {}), le: iso(y.cree_le),
    expireLe: dernierJour(y.expire_le) });
  return {
    departs: d.map((y) => ({ id: y.id, lieu: lieuPropre(y), mois: y.mois, quinzaine: y.quinzaine, activites: lireJson(y.activites, []), envies: lireJson(y.envies, []),
      visible: y.visible === 1, le: iso(y.cree_le) })),
    contacts: {
      envoyes: x.filter((y) => y.de === sub).map(ligne),
      recus: x.filter((y) => y.vers === sub && !["relecture", "rejetee"].includes(y.etat)).map(ligne),
      ouverts: x.filter((y) => y.etat === "ouvert").map((y) => ({ id: y.id, monMoyen: y.type ? { type: y.type, valeur: y.valeur } : null, ouvertLe: iso(y.ouvert_le) })),
    },
  };
}

/**
 * Tâche de nuit : demandes expirées (moyen du demandeur effacé) ; moyens effacés à effaceLe (le contact se ferme) ; demandes
 * closes effacées 180 jours après (un refus compte depuis son expiration) ; départs effacés 30 jours après la fin de leur mois,
 * ou à l'effacement des moyens du dernier contact qui pointe vers eux ; fin des scellés (ce qui était retiré est alors
 * effacé) ; empreintes d'IP de plus de 30 jours. Rien de ce qui est sous scellé n'est effacé. Ne lève jamais.
 */
export async function quiYVaNuit(env, deps, logEvent) {
  const db = env.DB, now = deps.now();
  if (!(await tablesQuiYVa(db))) return;
  try {
    await db.batch([
      // Fin des scellés.
      db.prepare("UPDATE departs SET scelle_jusqu_au = NULL WHERE scelle_jusqu_au <= ?1").bind(now),
      db.prepare("UPDATE demandes_contact SET scelle_jusqu_au = NULL, pseudos_scelles = NULL WHERE scelle_jusqu_au <= ?1").bind(now),
      db.prepare("UPDATE contact_moyens SET scelle_jusqu_au = NULL WHERE scelle_jusqu_au <= ?1").bind(now),
      // Expirations : le moyen du demandeur part.
      db.prepare(`DELETE FROM contact_moyens WHERE scelle_jusqu_au IS NULL AND demande_id IN (SELECT id FROM demandes_contact WHERE etat IN ('relecture','envoyee') AND expire_le <= ?1)`).bind(now),
      db.prepare("UPDATE demandes_contact SET etat = 'expiree', ferme_le = expire_le WHERE etat IN ('relecture','envoyee') AND expire_le <= ?1").bind(now),
      // Contacts ouverts arrivés à effaceLe : les moyens sont effacés, le contact se ferme.
      db.prepare(`UPDATE demandes_contact SET etat = 'ferme', ferme_le = ?1 WHERE etat = 'ouvert'
        AND EXISTS (SELECT 1 FROM contact_moyens m WHERE m.demande_id = demandes_contact.id AND m.efface_le <= ?1)`).bind(now),
      db.prepare("DELETE FROM contact_moyens WHERE scelle_jusqu_au IS NULL AND demande_id IN (SELECT id FROM demandes_contact WHERE etat NOT IN ('relecture','envoyee','ouvert'))"),
      // Une demande close est gardée sans moyen ni texte (§ 6.4).
      db.prepare(`UPDATE demandes_contact SET texte = NULL WHERE texte IS NOT NULL AND scelle_jusqu_au IS NULL AND etat NOT IN ${ACTIFS}`),
      // Demandes closes : 180 jours (règle « une demande par paire »), puis effacées ; retirées des vues : dès la fin du scellé.
      db.prepare(`DELETE FROM demandes_contact WHERE scelle_jusqu_au IS NULL AND etat NOT IN ${ACTIFS}
        AND (${FIN_PAIRE} <= ?1 OR retiree_le IS NOT NULL)`).bind(now - PAIRE_MS),
      // Départs : 30 jours après la fin de leur mois, ou retirés ; jamais tant qu'une demande en cours ou un contact ouvert pointe vers eux.
      db.prepare(`DELETE FROM departs WHERE scelle_jusqu_au IS NULL AND (retire_le IS NOT NULL OR mois < ?1)
        AND NOT EXISTS (SELECT 1 FROM demandes_contact x WHERE (x.depart_id = departs.id OR x.depart_vise_id = departs.id) AND x.etat IN ${ACTIFS})`)
        .bind(moisDe(now - EFFACE_APRES_JOURS * DAY)),
      db.prepare("DELETE FROM relation_ip WHERE cree_le <= ?1").bind(now - IP_FENETRE_MS),
    ]);
    logEvent({ evt: "qui_y_va_nuit", reason: "ok" });
  } catch {
    logEvent({ evt: "qui_y_va_nuit", reason: "purge_echec" });
  }
}
