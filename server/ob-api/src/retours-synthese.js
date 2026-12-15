// Synthèse des retours d'un spot (« Ils y étaient ») et règles de sécurité. Fonctions PURES : testables seules.
// Conception : CONCEPTION-AVIS-SPOTS.md § 2.2, § 2.4 et § 3.
//
// Règle d'or : un retour peut ajouter de la prudence, jamais en retirer.
//   - Rien ici ne produit un niveau, une jauge de danger, un verdict ou un classement : la synthèse ne contient que des
//     comptes de ressentis. Le niveau et la jauge restent ceux du catalogue (lecture seule, src/spots-retours.js).
//   - Aucune pastille rassurante n'existe (« facile », « sans danger »… : voir POINTS, test dédié).
//   - En cas d'égalité, la valeur la plus prudente gagne (plus de vagues, plus de monde, combinaison plus épaisse).
//   - Une alerte citée au moins 2 fois en 30 jours remonte UNE ligne vers le chapitre Sécurité (« Signalé par des membres
//     ce mois-ci : … Non vérifié. »). Jamais l'inverse : aucun retour ne peut retirer une alerte du catalogue.
//   - Moyenne des notes seulement à partir de 5 retours (en dessous, une moyenne a l'air précise et ne l'est pas).

const DAY = 86_400_000;
export const FENETRE_SYNTHESE_MS = 365 * DAY; // 12 mois
export const DUREE_PUBLIQUE_MS = 730 * DAY; // 24 mois, puis effacé par la tâche de nuit
export const NOTE_MIN = 5;
export const COMBI_MIN = 5;

export const ACTIVITES = ["surf", "bodyboard", "windsurf", "kitesurf", "plongee", "snorkeling", "baignade", "kayak", "paddle"];
export const NIVEAUX = ["debutant", "intermediaire", "expert"];
export const MOMENTS = ["matin", "midi", "soir"];
export const RESSENTIS = ["cordes", "limite", "trop"];

/** Choix rapides : chaque liste va du plus calme au plus fort (l'ordre sert à départager vers la prudence). */
export const CHOIX = {
  taille: ["plat", "genou", "taille", "epaule", "tete", "plus"],
  visibilite: ["moins5", "5a10", "10a20", "plus20"],
  surface: ["lisse", "clapot", "agitee"],
  vent: ["aucun", "leger", "moyen", "fort"],
  eau: ["chaude", "bonne", "fraiche", "froide"],
  combi: ["aucune", "shorty", "3/2", "4/3", "5/4"],
  foule: ["personne", "quelques", "monde", "bonde"],
  courant: ["aucun", "leger", "fort"],
};
/** Points forts : AUCUN ne dit « facile », « sans danger », « calme » ni « idéal débutant » (règle § 3). */
export const POINTS = ["vagues_propres", "longues_vagues", "plusieurs_pics", "vent_regulier", "grand_plan_eau", "eau_claire", "belle_faune",
  "beau_cadre", "ambiance", "peu_de_monde", "acces_simple", "parking_proche", "snack_proche"];
/** À savoir : ce qui AJOUTE de la prudence. */
export const ALERTES = ["courant_fort", "baine", "rochers", "oursins", "meduses", "foule_tendue", "bateaux", "eau_sale", "vent_rafaleux",
  "acces_difficile", "parking_payant"];
/** Alertes qui parlent de sécurité dans l'eau (celles qui peuvent remonter vers le chapitre Sécurité). */
export const ALERTES_SECURITE = ["courant_fort", "baine", "rochers", "oursins", "meduses", "bateaux", "eau_sale", "vent_rafaleux"];

const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
const tsJour = (d) => Date.parse(`${d}T12:00:00Z`);

function compter(liste, valeurs) {
  const out = {};
  for (const v of valeurs) out[v] = 0;
  for (const x of liste) if (x in out) out[x]++;
  return out;
}
/** Valeur la plus citée ; à égalité, la plus « forte » (la plus prudente). null si rien. */
export function plusCite(compte, ordre) {
  let best = null, n = 0;
  for (const v of ordre) if (compte[v] > 0 && compte[v] >= n) { best = v; n = compte[v]; }
  return best ? { valeur: best, n } : null;
}
function lire(r, champ) {
  const v = r[champ];
  if (typeof v === "string") { try { return JSON.parse(v); } catch { return champ === "choix" ? {} : []; } }
  return v ?? (champ === "choix" ? {} : []);
}

/**
 * rows : retours VISIBLES du spot (colonnes de la table retours ; choix, points, alertes en JSON ou déjà lus),
 *        sur 24 mois au plus. Renvoie l'objet « synthese » du contrat (RETOURS-CONTRAT.md).
 */
export function syntheseSpot(rows, { now }) {
  const depuis12 = now - FENETRE_SYNTHESE_MS;
  const r12 = rows.filter((r) => tsJour(r.date_session) >= depuis12 - DAY);
  const choix = r12.map((r) => lire(r, "choix"));
  const n = r12.length;
  const note = n >= NOTE_MIN ? Math.round((r12.reduce((s, r) => s + r.note, 0) / n) * 10) / 10 : null;
  const ressenti = {};
  for (const niv of NIVEAUX) ressenti[niv] = compter(r12.filter((r) => r.niveau === niv).map((r) => r.ressenti), RESSENTIS);
  const comptes = {};
  for (const k of ["taille", "foule", "vent", "eau", "visibilite", "surface", "courant"]) comptes[k] = compter(choix.map((c) => c[k]).filter(Boolean), CHOIX[k]);

  // Combinaison : mois en cours (toutes années, sur 24 mois) dès 5 retours, sinon 12 mois.
  const mois = new Date(now).getUTCMonth() + 1;
  const duMois = rows.filter((r) => Number(r.date_session.slice(5, 7)) === mois).map((r) => lire(r, "choix").combi).filter(Boolean);
  let combi = null;
  if (duMois.length >= COMBI_MIN) {
    const p = plusCite(compter(duMois, CHOIX.combi), CHOIX.combi);
    if (p) combi = { mois, valeur: p.valeur, n: p.n, base: "mois" };
  } else {
    const tous = choix.map((c) => c.combi).filter(Boolean);
    const p = plusCite(compter(tous, CHOIX.combi), CHOIX.combi);
    if (p) combi = { mois, valeur: p.valeur, n: p.n, base: "annee" };
  }

  const alertes = new Map(), points = new Map();
  for (const r of r12) {
    for (const a of lire(r, "alertes")) {
      if (!ALERTES.includes(a)) continue;
      // G4 (GENS-CONTRAT.md) : au mois. Au jour, une alerte citée par un seul retour signé dirait le jour de sa séance.
      const m = r.date_session.slice(0, 7);
      const e = alertes.get(a) ?? { id: a, n: 0, dernier: m };
      e.n++;
      if (m > e.dernier) e.dernier = m;
      alertes.set(a, e);
    }
    for (const p of lire(r, "points")) if (POINTS.includes(p)) points.set(p, (points.get(p) ?? 0) + 1);
  }
  const trierN = (a, b) => b.n - a.n || (a.id < b.id ? -1 : 1);
  return {
    retours: n,
    auteurs: new Set(r12.map((r) => r.user_id ?? r.auteur)).size,
    fenetre: "12m",
    note,
    noteMin: NOTE_MIN,
    ressenti,
    foule: comptes.foule,
    taille: comptes.taille,
    vent: comptes.vent,
    eau: comptes.eau,
    visibilite: comptes.visibilite,
    surface: comptes.surface,
    courant: comptes.courant,
    combi,
    // « À savoir » d'abord, toujours (l'app les montre avant les points forts).
    alertes: [...alertes.values()].sort(trierN),
    points: [...points.entries()].map(([id, k]) => ({ id, n: k })).sort(trierN),
    securite: ligneSecurite(rows, { now }),
    jour: resumeJour(rows, { now }),
  };
}

/** Une ligne au plus pour le chapitre Sécurité : l'alerte de sécurité la plus citée, au moins 2 fois en 30 jours. */
export function ligneSecurite(rows, { now }) {
  const depuis = jour(now - 30 * DAY);
  const c = new Map();
  for (const r of rows) {
    if (r.date_session < depuis) continue;
    for (const a of lire(r, "alertes")) if (ALERTES_SECURITE.includes(a)) c.set(a, (c.get(a) ?? 0) + 1);
  }
  let best = null;
  for (const id of ALERTES_SECURITE) {
    const n = c.get(id) ?? 0;
    if (n >= 2 && (!best || n > best.n)) best = { id, n };
  }
  return best ? { alerte: best.id, n: best.n, jours: 30, verifie: false } : null;
}

/**
 * Carte « Sur place ces dernières 24 h » (Conditions) : null sans retour frais (jamais de case vide). Un retour rendu signé
 * (signeRendu, posé par l'appelant) n'y compte pas, comme dans « recents24h » (G4, GENS-CONTRAT.md).
 */
export function resumeJour(rows, { now }) {
  const frais = rows.filter((r) => r.cree_le >= now - DAY && r.signeRendu !== true);
  if (!frais.length) return null;
  const choix = frais.map((r) => lire(r, "choix"));
  const t = plusCite(compter(choix.map((c) => c.taille).filter(Boolean), CHOIX.taille), CHOIX.taille);
  const f = plusCite(compter(choix.map((c) => c.foule).filter(Boolean), CHOIX.foule), CHOIX.foule);
  const al = new Map();
  for (const r of frais) for (const a of lire(r, "alertes")) if (ALERTES.includes(a)) al.set(a, (al.get(a) ?? 0) + 1);
  let alerte = null, k = 0;
  for (const id of ALERTES) if ((al.get(id) ?? 0) > k) { alerte = id; k = al.get(id); }
  return { n: frais.length, taille: t?.valeur ?? null, foule: f?.valeur ?? null, alerte };
}

/** Synthèse d'un spot sans aucun retour : l'app affiche « Sois le premier à raconter ». */
export function syntheseVide() {
  return syntheseSpot([], { now: Date.now() });
}
