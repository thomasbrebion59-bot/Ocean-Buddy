// Tribus de voyage : lien d'invitation signé et dates communes (TRIBU-CONTRAT.md § C.1 et § C.3).
// Fonctions PURES (aucune base, aucun réseau), testées seules : tests/tribus-lien.test.mjs.
//
// Lien : https://oceanbuddy.app/tribu/#i=<jeton>, jeton = v1.<id de l'invitation>.<expiration en secondes>.<signature>.
// Signature : HMAC-SHA256(TRIBUS_LIEN_CLE, "tribu-invite|v1|<id invitation>|<id tribu>|<expiration>") en base64url (43 car.).
// Le jeton est dans le fragment (#) : il ne part ni dans les journaux du serveur ni dans un en-tête Referer. Il ne contient
// ni nom, ni pseudo, ni identifiant de compte, ni même l'id de la tribu (retrouvé en base à partir de l'invitation).

export const LIEN_BASE = "https://oceanbuddy.app/tribu/#i=";
const JETON_RE = /^v1\.(i_[a-z0-9]{16,32})\.(\d{9,11})\.([A-Za-z0-9_-]{43})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

function base64url(octets) {
  let s = "";
  for (const b of octets) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const cles = new Map();
async function cleHmac(cle) {
  if (!cles.has(cle)) {
    if (cles.size > 8) cles.clear();
    cles.set(cle, crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]));
  }
  return cles.get(cle);
}

/** Signature base64url (43 caractères) d'une invitation. */
export async function signature(cle, { invitation, tribu, expire }) {
  const k = await cleHmac(cle);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`tribu-invite|v1|${invitation}|${tribu}|${expire}`));
  return base64url(new Uint8Array(sig));
}

/** Jeton signé. `expire` en secondes depuis 1970. */
export async function signerJeton(cle, { invitation, tribu, expire }) {
  return `v1.${invitation}.${expire}.${await signature(cle, { invitation, tribu, expire })}`;
}

export const lienInvitation = (jeton) => `${LIEN_BASE}${jeton}`;

/** Lecture de la FORME du jeton seulement (étape 1). null si mal formé. */
export function lireJeton(jeton) {
  if (typeof jeton !== "string" || jeton.length > 120) return null;
  const m = JETON_RE.exec(jeton);
  if (!m) return null;
  return { invitation: m[1], expire: Number(m[2]), sig: m[3] };
}

/** Comparaison en temps constant de deux chaînes de même alphabet. */
export function egalTempsConstant(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

/** Étape 2 : signature recalculée avec l'id de la tribu lu en base, comparée en temps constant. */
export async function signatureValide(cle, { invitation, tribu, expire, sig }) {
  return egalTempsConstant(await signature(cle, { invitation, tribu, expire }), sig);
}

// ---------- dates ----------
export function dateValide(s) {
  return typeof s === "string" && DATE_RE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}
const versJour = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / DAY);
const versDate = (j) => new Date(j * DAY).toISOString().slice(0, 10);

/**
 * Dates communes : les plages où le PLUS de membres sont libres en même temps, 3 au plus, d'au moins 2 jours chacune.
 * dispos : [{ m, debut, fin }] (dates incluses, AAAA-MM-JJ ; plusieurs plages possibles par membre).
 * Renvoie [{ debut, fin, membres }] triées par nombre de membres, puis par longueur, puis par date. Sans disponibilité : [].
 */
export function datesCommunes(dispos, { max = 3, minJours = 2 } = {}) {
  const plages = (Array.isArray(dispos) ? dispos : []).filter((d) => d && dateValide(d.debut) && dateValide(d.fin) && d.fin >= d.debut);
  if (!plages.length) return [];
  const parJour = new Map(); // jour -> Set des membres libres
  for (const d of plages) {
    const a = versJour(d.debut), b = Math.min(versJour(d.fin), a + 400);
    for (let j = a; j <= b; j++) {
      if (!parJour.has(j)) parJour.set(j, new Set());
      parJour.get(j).add(d.m);
    }
  }
  const jours = [...parJour.keys()].sort((x, y) => x - y);
  const nombre = (j) => parJour.get(j)?.size ?? 0;
  const plus = Math.max(...jours.map(nombre));
  const retenues = [];
  const chevauche = (a, b) => retenues.some((r) => !(b < r.a || a > r.b));
  for (let k = plus; k >= 1 && retenues.length < max; k--) {
    const candidates = [];
    let debut = null;
    for (let j = jours[0]; j <= jours[jours.length - 1] + 1; j++) {
      if (nombre(j) >= k) {
        if (debut === null) debut = j;
      } else if (debut !== null) {
        if (j - debut >= minJours) candidates.push({ a: debut, b: j - 1, k });
        debut = null;
      }
    }
    candidates.sort((x, y) => (y.b - y.a) - (x.b - x.a) || x.a - y.a);
    for (const c of candidates) {
      if (retenues.length >= max) break;
      if (!chevauche(c.a, c.b)) retenues.push(c);
    }
  }
  return retenues
    .sort((x, y) => y.k - x.k || (y.b - y.a) - (x.b - x.a) || x.a - y.a)
    .map((r) => ({ debut: versDate(r.a), fin: versDate(r.b), membres: r.k }));
}
