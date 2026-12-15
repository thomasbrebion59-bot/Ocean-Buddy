// Filtre du texte libre des retours (« Un conseil pour le prochain ? », 140 caractères) et des pseudos.
// Conception : CONCEPTION-AVIS-SPOTS.md § 5.2 et § 3. Fonctions PURES, sans réseau ni base : testables seules.
// Le contrôle de l'app n'est qu'une politesse : la décision est toujours prise ici, par le serveur.
//
// Refus immédiat (raison donnée à l'app) : lien, e-mail, téléphone (8 chiffres ou plus), « @pseudo », coordonnées,
// mot grossier ou haineux (liste courte FR, EN, ES, PT, gardée sur le serveur seulement).
// Étiquettes (le conseil attend toujours le fondateur, les étiquettes l'aident à décider) :
//   « prudence » : mots qui minimisent le danger (facile, sans danger, safe…) ; refusé d'office au bout de 7 jours
//                  sur un spot à 3 ou 4 sur 4 (tâche de nuit) ;
//   « pub »      : promo, code, réduction, pourcentage…

import { nettoyerTexte, longueur } from "./notify.js";

export const CONSEIL_MAX = 140;
export const CONSEIL_MIN = 3;

/** Forme de comparaison : minuscules, accents retirés, chiffres déguisés remplacés, lettres doublées réduites,
 *  tout ce qui n'est ni lettre ni chiffre devient une espace. « C0nnaaard !! » -> « conard ». */
export function normaliser(texte) {
  const leet = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "€": "e" };
  return String(texte ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/(?<=[a-z])[013457@$€](?=[a-z])|(?<=[a-z])[013457@$€]$|^[013457@$€](?=[a-z])/g, (c) => leet[c] ?? c)
    .replace(/(?<=\s|^)[013457@$€](?=[a-z])/g, (c) => leet[c] ?? c)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([a-z])\1+/g, "$1")
    .trim();
}

// Mots grossiers ou haineux, déjà sous forme normalisée (lettres doublées réduites). « * » final = préfixe.
const GROSSIERS = [
  // fr
  "conard", "conase", "conasse", "salope", "salaud", "encule*", "enkule*", "pute", "putain", "nique", "niquer", "ntm", "fdp",
  "batard", "merde", "chiote*", "couile*", "pede", "tapete", "negre", "bougnoul*", "youpin", "bicot", "gouine",
  // en
  "fuck*", "shit*", "bitch*", "cunt*", "ashole*", "dick", "dickhead", "motherfuck*", "nigga*", "fagot*", "fag", "whore*", "slut*", "bastard",
  // es
  "puta", "puto", "mierda", "cabron*", "gilipol*", "maricon*", "pendejo*", "joder", "hijueputa",
  // pt
  "caralho", "merda", "viado", "buceta", "foda*", "fodase", "porra", "arombado", "otario",
].map((m) => m.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ñ/g, "n"));

// Mots qui minimisent le danger (§ 3) : FR, EN, ES, PT. Expressions normalisées, cherchées mot à mot.
const MINIMISENT = [
  "facile", "trop facile", "sans danger", "aucun danger", "pas de danger", "sans risque", "aucun risque", "safe", "tranquile", "pour debutants",
  "pour les debutants", "ideal debutant", "ideal pour debuter", "parfait pour debuter", "zero danger",
  "easy", "no danger", "not dangerous", "harmles", "beginer friendly", "for beginers", "perfect for beginers", "no risk",
  "facil", "sin peligro", "ningun peligro", "seguro", "tranquilo", "para principiantes", "sin riesgo",
  "sem perigo", "seguro", "para iniciantes", "tranquilo",
].map(normaliser);

const PUB = ["promo", "code promo", "code", "reduction", "remise", "discount", "coupon", "descuento", "desconto", "codigo", "offre speciale", "soldes"].map(normaliser);

function contientExpression(norme, expr) {
  return ` ${norme} `.includes(` ${expr} `);
}
function contientGrossier(norme) {
  const mots = norme.split(" ");
  // Mots collés en un seul (« sale-con » est déjà séparé par normaliser) et lettres espacées « c o n a r d ».
  const colle = norme.replace(/\b([a-z]) (?=[a-z]\b)/g, "$1");
  const candidats = new Set([...mots, ...colle.split(" ")]);
  for (const g of GROSSIERS) {
    if (g.endsWith("*")) {
      const p = g.slice(0, -1);
      for (const m of candidats) if (m.startsWith(p)) return true;
    } else if (candidats.has(g)) return true;
  }
  return false;
}

const LIEN_RE = /(https?:\/\/|hxxps?:\/\/|www\s*\.|\b[a-z0-9-]{2,}\s*(\.|\[\.\]|\(\.\)|\[dot\]|\(dot\))\s*(com|fr|net|org|io|app|es|pt|co|me|ly|gl|be|ch|de|uk|info|shop|xyz|link|site|online|store|tv|gg)\b)/i;
const EMAIL_RE = /[a-z0-9._%+-]+\s*(@|\[at\]|\(at\))\s*[a-z0-9-]+(\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,}/i;
const PSEUDO_RE = /(^|[\s(,;:])@[a-z0-9_.]{2,}/i;
const COORD_RE = /-?\d{1,3}[.,]\d{3,}\s*[,;/\s]\s*-?\d{1,3}[.,]\d{3,}|\d{1,3}\s*°\s*\d{1,2}\s*['′]/;
const POURCENT_RE = /\d\s*%|%\s*\d/;

function telephone(texte) {
  // Suite de chiffres séparés seulement par des espaces, points, tirets, parenthèses ou un « + » : 8 chiffres ou plus.
  for (const m of String(texte).matchAll(/\+?[\d][\d\s.\-()]{6,}[\d]/g)) if (m[0].replace(/\D/g, "").length >= 8) return true;
  // Chiffres écrits en lettres collées (« zero six douze… ») : laissés au fondateur, le conseil attend toujours sa décision.
  return false;
}

/**
 * Filtre d'un conseil. Renvoie :
 *   { ok: true, texte: null }                               conseil absent ou vide ;
 *   { ok: true, texte, norme, etiquettes: [...] }           à mettre en attente du fondateur ;
 *   { ok: false, raison }                                   raison ∈ format, longueur, lien, email, telephone, pseudo, coordonnees, mot.
 * `max` et `min` règlent la longueur au champ (questions 140, réponses 280, pépites 90, surnoms 20…) ; défaut : conseil.
 */
export function filtrerConseil(brut, { max = CONSEIL_MAX, min = CONSEIL_MIN } = {}) {
  if (brut === undefined || brut === null) return { ok: true, texte: null };
  if (typeof brut !== "string" || brut.length > 1000) return { ok: false, raison: "format" };
  const texte = nettoyerTexte(brut).replace(/\s+/g, " ").trim();
  if (texte === "") return { ok: true, texte: null };
  const n = longueur(texte);
  if (n < min || n > max) return { ok: false, raison: "longueur" };
  if (EMAIL_RE.test(texte)) return { ok: false, raison: "email" };
  if (LIEN_RE.test(texte)) return { ok: false, raison: "lien" };
  if (PSEUDO_RE.test(texte)) return { ok: false, raison: "pseudo" };
  if (COORD_RE.test(texte)) return { ok: false, raison: "coordonnees" };
  if (telephone(texte)) return { ok: false, raison: "telephone" };
  const norme = normaliser(texte);
  if (contientGrossier(norme)) return { ok: false, raison: "mot" };
  const etiquettes = [];
  if (MINIMISENT.some((e) => contientExpression(norme, e))) etiquettes.push("prudence");
  if (POURCENT_RE.test(texte) || PUB.some((e) => contientExpression(norme, e))) etiquettes.push("pub");
  return { ok: true, texte, norme: norme.slice(0, 200), etiquettes };
}

// Accusations pénales (GENS-CONTRAT.md § 2.4, point 7) : FR, EN, ES, PT, normalisées ; « * » final = préfixe.
const ACCUSATIONS = [
  "arnaqueur*", "arnaqueuse*", "voleur*", "voleuse*", "escroc*", "escroquerie*", "mafieux", "mafia*", "criminel*",
  "scammer*", "thief", "thieves", "crook*", "fraudster*", "conman", "conmen", "criminal*",
  "estafador*", "ladron*", "timador*", "ratero*", "delincuente*",
  "golpista*", "ladrao", "ladroes", "ladra", "vigarista*", "trapaceiro*",
].map((m) => (m.endsWith("*") ? `${normaliser(m.slice(0, -1))}*` : normaliser(m)));

/**
 * Étiquettes d'aide propres au contenu des gens (aucune ne publie ni ne refuse seule) :
 *   « accusation » : arnaqueur, voleur, escroc… ;
 *   « nom_propre » : mot à majuscule hors début de phrase (le filtre ne sait pas reconnaître un nom : il aide la relecture).
 */
export function etiquettesGens(texte) {
  const t = String(texte ?? "");
  const out = [];
  const mots = normaliser(t).split(" ");
  if (ACCUSATIONS.some((a) => (a.endsWith("*") ? mots.some((m) => m.startsWith(a.slice(0, -1))) : mots.includes(a)))) out.push("accusation");
  for (const phrase of t.split(/[.!?…:;\n]+/)) {
    const ms = phrase.trim().split(/[\s,()«»"“”]+/).filter(Boolean);
    if (ms.slice(1).some((m) => /^\p{Lu}/u.test(m) && m !== "I" && !/^\p{Lu}+$/u.test(m))) { out.push("nom_propre"); break; }
  }
  return out;
}

/** Un texte minimise-t-il le danger ? (utilisé aussi pour les tests de la règle « jamais rassurant »). */
export function minimiseLeDanger(texte) {
  const norme = normaliser(texte);
  return MINIMISENT.some((e) => contientExpression(norme, e));
}

// Pseudos réservés (marque, rôles, plateformes) : comparés sous forme normalisée, sans espaces.
const RESERVES = ["oceanbuddy", "ocean buddy", "poulpy", "admin", "administrateur", "moderateur", "moderation", "moderator", "support",
  "contact", "equipe", "team", "staff", "officiel", "official", "apple", "fondateur", "founder", "root", "system", "systeme"]
  .map((r) => normaliser(r).replace(/ /g, ""));

export const PSEUDO_RE_FORME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;

/** Pseudo public : 3 à 20 caractères, lettres sans accent, chiffres, point, tiret, tiret bas ; ni grossier, ni réservé,
 *  ni numéro de téléphone. Renvoie { ok: true, pseudo, cle } (cle = minuscules, pour l'unicité) ou { ok: false, raison }. */
export function verifierPseudo(brut) {
  if (typeof brut !== "string") return { ok: false, raison: "format" };
  const pseudo = brut.trim();
  if (!PSEUDO_RE_FORME.test(pseudo)) return { ok: false, raison: "format" };
  if (/\d{6,}/.test(pseudo.replace(/[._-]/g, ""))) return { ok: false, raison: "format" };
  const norme = normaliser(pseudo.replace(/[._-]/g, " "));
  const colle = norme.replace(/ /g, "");
  if (contientGrossier(norme) || contientGrossier(colle)) return { ok: false, raison: "mot" };
  if (RESERVES.some((r) => colle.includes(r))) return { ok: false, raison: "reserve" };
  return { ok: true, pseudo, cle: pseudo.toLowerCase() };
}
