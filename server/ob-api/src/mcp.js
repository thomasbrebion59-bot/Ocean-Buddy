// Connecteur Ocean Buddy pour les agents (Claude, ChatGPT…) : serveur MCP distant, en LECTURE SEULE, sur POST /api/v1/mcp.
// Doc : docs/agents/CONNECTEUR-MCP.md. Tests : tests/ob-api-mcp.test.mjs.
//
// Transport « Streamable HTTP » de la spécification MCP (vérifiée le 8 déc. 2026 sur modelcontextprotocol.io) :
//   - version actuelle 2026-07-28, sans état : chaque requête porte sa version dans params._meta et dans l'en-tête
//     MCP-Protocol-Version (plus Mcp-Method, et Mcp-Name pour tools/call) ; en-têtes et corps doivent concorder
//     (sinon 400 HeaderMismatch -32020) ; version inconnue : 400 UnsupportedProtocolVersion -32022 ; server/discover ;
//   - versions précédentes (2025-11-25, 2025-06-18, 2025-03-26) gardées pour les clients d'aujourd'hui : poignée de main
//     initialize, sans identifiant de session (le serveur n'a rien à retenir entre deux requêtes) ;
//   - une requête JSON-RPC par POST, réponse application/json ; notification : 202 sans corps ; GET et DELETE : 405.
//
// Règles tenues ici :
//   - FERMÉ par défaut : MCP_OUVERT doit valoir "1" exactement, sinon 503 mcp_ferme (rien n'est lu) ;
//   - lecture seule, sans compte : aucun outil n'écrit, aucun cookie ni jeton n'est lu ;
//   - données du site public seulement (src/mcp-index.js, produit depuis data/*.json) et retours PUBLIÉS des membres, lus par
//     la même route que l'app (GET /api/v1/retours) : jamais d'auteur (ni pseudo, ni empreinte), seulement son niveau ;
//   - un retour ajoute de la prudence, jamais n'en retire : le niveau et la jauge de danger viennent du catalogue, toujours ;
//   - chaque réponse cite Ocean Buddy et donne le lien https://oceanbuddy.app/… pour inviter à rejoindre l'app ;
//   - limites par IP (Guard) en plus de la limite commune du Worker ; journal {evt, outil} seulement.

import INDEX from "./mcp-index.js";

const MIN = 60_000, HOUR = 3_600_000;
export const VERSION_ACTUELLE = "2026-07-28";
export const VERSIONS_ANCIENNES = ["2025-11-25", "2025-06-18", "2025-03-26"];
export const VERSIONS = [VERSION_ACTUELLE, ...VERSIONS_ANCIENNES];
const CORPS_MAX = 16 * 1024;
const SERVEUR = { name: "ocean-buddy", title: "Ocean Buddy", version: "1.0.0", websiteUrl: INDEX.base };
const BASE = INDEX.base; // https://oceanbuddy.app/
const CLE_VERSION = "io.modelcontextprotocol/protocolVersion";
const CLE_SERVEUR = "io.modelcontextprotocol/serverInfo";

export const mcpOuvert = (env) => String(env.MCP_OUVERT ?? "").trim() === "1";

// ---------- vocabulaire (fr, en, es) ----------
const LANGUES = ["fr", "en", "es"];
const T = {
  fr: {
    niveaux: { debutant: "débutant", intermediaire: "intermédiaire", expert: "expert", variable: "variable selon les conditions" },
    activites: { surf: "surf", bodyboard: "bodyboard", windsurf: "windsurf", kitesurf: "kitesurf", plongee: "plongée", snorkeling: "snorkeling", baignade: "baignade", kayak: "kayak", paddle: "paddle" },
    mois: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    danger: (n) => (n === null ? "Danger non évalué" : `Danger estimé : ${n} sur 4 (estimation Ocean Buddy)`),
    sep: " : ", niveau: "Niveau", activitesTitre: "Activités", meilleursMois: "Meilleurs mois", saison: "Saison", dangers: "À savoir", conseil: "Conseil",
    fiche: "Fiche", nonVerifie: "fiche non vérifiée sur place", aucun: "Aucun spot ne correspond. Essaie un autre nom, un pays ou une activité.",
    trouves: (n, t) => `${n} spot${n > 1 ? "s" : ""} trouvé${n > 1 ? "s" : ""}${t > n ? ` (sur ${t})` : ""}`,
    prudence: "Les conditions changent : vérifie sur place (surveillance, drapeaux, météo) avant d'entrer dans l'eau.",
    pied: (url) => `Source : Ocean Buddy (${BASE}).${url !== BASE ? ` Fiche complète : ${url}` : ""}\nPour suivre ses spots, raconter ses sessions et lire ceux qui y étaient : l'app Ocean Buddy (${BASE}).`,
    inconnu: "Spot introuvable dans Ocean Buddy.", autres: "Autres spots possibles",
    paysInconnu: "Pays introuvable dans le guide Ocean Buddy.", guide: "Guide", monnaie: "Monnaie", prises: "Prises", conduite: "Conduite", urgences: "Urgences",
    spotsDuPays: "Spots", histoire: "Histoire", astuces: "Bons à savoir", sources: "Sources", page: "Page du pays",
    retoursTitre: "Ce que disent ceux qui y étaient",
    fermes: "Les retours des membres ne sont pas encore ouverts au public. Les membres d'Ocean Buddy les verront bientôt dans l'app.",
    fermeSpot: "Les retours sont fermés sur ce spot.",
    premier: "Personne n'a encore raconté ce spot. Sois le premier à raconter, dans l'app Ocean Buddy.",
    regle: "Ces retours ajoutent de la prudence : ils ne changent jamais le niveau du spot ni la jauge de danger d'Ocean Buddy. Les alertes sont signalées par des membres, non vérifiées.",
    retours: (n, a) => `${n} retour${n > 1 ? "s" : ""} de ${a} membre${a > 1 ? "s" : ""} sur 12 mois`,
    note: "Note moyenne", ressenti: "Ressenti", foule: "Foule la plus citée", taille: "Vagues les plus citées", combi: "Combinaison la plus portée",
    combiMois: "ce mois-ci", combiAnnee: "sur l'année", pointsForts: "Points forts", securite: (a, n) => `Signalé par des membres ce mois-ci : ${a} (${n} fois). Non vérifié.`,
    jour: (n) => `Sur place ces dernières 24 h : ${n} retour${n > 1 ? "s" : ""}`, recents: "Retours récents", membre: (lv) => `un membre (${lv})`, mercis: "merci",
    ressentis: { cordes: "dans ses cordes", limite: "à sa limite", trop: "trop fort pour lui" },
    ressentiNiveau: (lv, c) => `${lv} : ${c.cordes} dans leurs cordes, ${c.limite} à leur limite, ${c.trop} trop fort`,
    photos: "Photos",
  },
  en: {
    niveaux: { debutant: "beginner", intermediaire: "intermediate", expert: "expert", variable: "depends on conditions" },
    activites: { surf: "surfing", bodyboard: "bodyboarding", windsurf: "windsurfing", kitesurf: "kitesurfing", plongee: "scuba diving", snorkeling: "snorkelling", baignade: "swimming", kayak: "kayaking", paddle: "stand-up paddle" },
    mois: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    danger: (n) => (n === null ? "Danger not rated" : `Estimated danger: ${n} out of 4 (Ocean Buddy estimate)`),
    sep: ": ", niveau: "Level", activitesTitre: "Activities", meilleursMois: "Best months", saison: "Season", dangers: "Good to know", conseil: "Tip",
    fiche: "Spot page", nonVerifie: "not checked on site", aucun: "No spot matches. Try another name, a country or an activity.",
    trouves: (n, t) => `${n} spot${n > 1 ? "s" : ""} found${t > n ? ` (out of ${t})` : ""}`,
    prudence: "Conditions change: check on site (lifeguards, flags, weather) before going in the water.",
    pied: (url) => `Source: Ocean Buddy (${BASE}).${url !== BASE ? ` Full page: ${url}` : ""}\nTo follow your spots, log your sessions and read from those who were there: the Ocean Buddy app (${BASE}).`,
    inconnu: "Spot not found in Ocean Buddy.", autres: "Other possible spots",
    paysInconnu: "Country not found in the Ocean Buddy guide.", guide: "Guide", monnaie: "Currency", prises: "Plugs", conduite: "Driving", urgences: "Emergency",
    spotsDuPays: "Spots", histoire: "Story", astuces: "Good to know", sources: "Sources", page: "Country page",
    retoursTitre: "What those who were there say",
    fermes: "Member reports are not open to the public yet. Ocean Buddy members will see them in the app soon.",
    fermeSpot: "Reports are closed on this spot.",
    premier: "No one has told this spot yet. Be the first to tell, in the Ocean Buddy app.",
    regle: "These reports only add caution: they never change the spot level or the Ocean Buddy danger gauge. Alerts are reported by members, not verified.",
    retours: (n, a) => `${n} report${n > 1 ? "s" : ""} from ${a} member${a > 1 ? "s" : ""} over 12 months`,
    note: "Average rating", ressenti: "How it felt", foule: "Most reported crowd", taille: "Most reported waves", combi: "Most worn wetsuit",
    combiMois: "this month", combiAnnee: "over the year", pointsForts: "Highlights", securite: (a, n) => `Reported by members this month: ${a} (${n} times). Not verified.`,
    jour: (n) => `On site in the last 24 h: ${n} report${n > 1 ? "s" : ""}`, recents: "Recent reports", membre: (lv) => `a member (${lv})`, mercis: "thanks",
    ressentis: { cordes: "within their level", limite: "at their limit", trop: "too much for them" },
    ressentiNiveau: (lv, c) => `${lv}: ${c.cordes} within their level, ${c.limite} at their limit, ${c.trop} too much`,
    photos: "Photos",
  },
  es: {
    niveaux: { debutant: "principiante", intermediaire: "intermedio", expert: "experto", variable: "según las condiciones" },
    activites: { surf: "surf", bodyboard: "bodyboard", windsurf: "windsurf", kitesurf: "kitesurf", plongee: "buceo", snorkeling: "snorkel", baignade: "baño", kayak: "kayak", paddle: "paddle surf" },
    mois: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    danger: (n) => (n === null ? "Peligro sin evaluar" : `Peligro estimado: ${n} de 4 (estimación de Ocean Buddy)`),
    sep: ": ", niveau: "Nivel", activitesTitre: "Actividades", meilleursMois: "Mejores meses", saison: "Temporada", dangers: "A tener en cuenta", conseil: "Consejo",
    fiche: "Ficha", nonVerifie: "ficha no verificada en el lugar", aucun: "Ningún spot coincide. Prueba otro nombre, un país o una actividad.",
    trouves: (n, t) => `${n} spot${n > 1 ? "s" : ""} encontrado${n > 1 ? "s" : ""}${t > n ? ` (de ${t})` : ""}`,
    prudence: "Las condiciones cambian: comprueba en el lugar (socorristas, banderas, tiempo) antes de entrar al agua.",
    pied: (url) => `Fuente: Ocean Buddy (${BASE}).${url !== BASE ? ` Página completa: ${url}` : ""}\nPara seguir tus spots, contar tus sesiones y leer a quienes estuvieron allí: la app Ocean Buddy (${BASE}).`,
    inconnu: "Spot no encontrado en Ocean Buddy.", autres: "Otros spots posibles",
    paysInconnu: "País no encontrado en la guía de Ocean Buddy.", guide: "Guía", monnaie: "Moneda", prises: "Enchufes", conduite: "Conducción", urgences: "Emergencias",
    spotsDuPays: "Spots", histoire: "Historia", astuces: "Bueno saber", sources: "Fuentes", page: "Página del país",
    retoursTitre: "Lo que dicen quienes estuvieron allí",
    fermes: "Los relatos de los miembros aún no están abiertos al público. Los miembros de Ocean Buddy los verán pronto en la app.",
    fermeSpot: "Los relatos están cerrados en este spot.",
    premier: "Nadie ha contado aún este spot. Sé el primero en contarlo, en la app Ocean Buddy.",
    regle: "Estos relatos solo añaden prudencia: nunca cambian el nivel del spot ni el indicador de peligro de Ocean Buddy. Las alertas las señalan miembros, sin verificar.",
    retours: (n, a) => `${n} relato${n > 1 ? "s" : ""} de ${a} miembro${a > 1 ? "s" : ""} en 12 meses`,
    note: "Nota media", ressenti: "Sensación", foule: "Gente más citada", taille: "Olas más citadas", combi: "Neopreno más usado",
    combiMois: "este mes", combiAnnee: "en el año", pointsForts: "Puntos fuertes", securite: (a, n) => `Señalado por miembros este mes: ${a} (${n} veces). Sin verificar.`,
    jour: (n) => `En el lugar en las últimas 24 h: ${n} relato${n > 1 ? "s" : ""}`, recents: "Relatos recientes", membre: (lv) => `un miembro (${lv})`, mercis: "gracias",
    ressentis: { cordes: "a su nivel", limite: "en su límite", trop: "demasiado para él" },
    ressentiNiveau: (lv, c) => `${lv}: ${c.cordes} a su nivel, ${c.limite} en su límite, ${c.trop} demasiado`,
    photos: "Fotos",
  },
};
const ETIQUETTES = {
  courant_fort: ["courant fort", "strong current", "corriente fuerte"], baine: ["baïne", "baïne (tidal pool with rip current)", "baïne (poza con corriente)"],
  rochers: ["rochers", "rocks", "rocas"], oursins: ["oursins", "sea urchins", "erizos"], meduses: ["méduses", "jellyfish", "medusas"],
  foule_tendue: ["foule tendue", "tense crowd", "ambiente tenso"], bateaux: ["bateaux", "boats", "barcos"], eau_sale: ["eau sale", "dirty water", "agua sucia"],
  vent_rafaleux: ["vent rafaleux", "gusty wind", "viento racheado"], acces_difficile: ["accès difficile", "difficult access", "acceso difícil"],
  parking_payant: ["parking payant", "paid parking", "aparcamiento de pago"],
  vagues_propres: ["vagues propres", "clean waves", "olas limpias"], longues_vagues: ["longues vagues", "long waves", "olas largas"],
  plusieurs_pics: ["plusieurs pics", "several peaks", "varios picos"], vent_regulier: ["vent régulier", "steady wind", "viento constante"],
  grand_plan_eau: ["grand plan d'eau", "large water area", "gran lámina de agua"], eau_claire: ["eau claire", "clear water", "agua clara"],
  belle_faune: ["belle faune", "rich marine life", "fauna rica"], beau_cadre: ["beau cadre", "beautiful setting", "entorno bonito"],
  ambiance: ["bonne ambiance", "good vibe", "buen ambiente"], peu_de_monde: ["peu de monde", "few people", "poca gente"],
  acces_simple: ["accès simple", "easy access", "acceso sencillo"], parking_proche: ["parking proche", "parking nearby", "aparcamiento cerca"],
  snack_proche: ["snack proche", "snack bar nearby", "chiringuito cerca"],
};
const etiquette = (id, lang) => ETIQUETTES[id]?.[LANGUES.indexOf(lang)] ?? id;

// ---------- recherche dans l'index ----------
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ACTIVITE_ALIAS = {
  surf: "surf", surfing: "surf", bodyboard: "bodyboard", bodyboarding: "bodyboard", windsurf: "windsurf", windsurfing: "windsurf", "planche a voile": "windsurf",
  kitesurf: "kitesurf", kitesurfing: "kitesurf", kite: "kitesurf", kiteboarding: "kitesurf", plongee: "plongee", diving: "plongee", "scuba diving": "plongee", scuba: "plongee", buceo: "plongee",
  snorkeling: "snorkeling", snorkelling: "snorkeling", snorkel: "snorkeling", "randonnee palmee": "snorkeling", baignade: "baignade", swimming: "baignade", swim: "baignade", bano: "baignade",
  kayak: "kayak", kayaking: "kayak", paddle: "paddle", sup: "paddle", "stand up paddle": "paddle", "paddle surf": "paddle", paddleboarding: "paddle",
};
const NIVEAU_ALIAS = { debutant: "debutant", beginner: "debutant", principiante: "debutant", intermediaire: "intermediaire", intermediate: "intermediaire", intermedio: "intermediaire", expert: "expert", advanced: "expert", experto: "expert", avance: "expert" };
const PAYS_ALIAS = { usa: "États-Unis", us: "États-Unis", "united states of america": "États-Unis", america: "États-Unis", uk: "Royaume-Uni", "great britain": "Royaume-Uni", england: "Royaume-Uni", scotland: "Royaume-Uni", ecosse: "Royaume-Uni", wales: "Royaume-Uni", "french polynesia": "Polynésie française", tahiti: "Polynésie française", reunion: "La Réunion", "reunion island": "La Réunion", mauritius: "Maurice", "ile maurice": "Maurice", uae: "Émirats arabes unis", dubai: "Émirats arabes unis", nz: "Nouvelle-Zélande", "el salvador": "Salvador", bali: "Indonésie", hawaii: "États-Unis", hawai: "États-Unis" };
/** Guide des pays : clé de section pour chaque activité. */
const SECTION_GUIDE = { surf: "surf", bodyboard: "surf", kitesurf: "vent", windsurf: "vent", plongee: "sousleau", snorkeling: "sousleau" };

let memo = null;
function prepare() {
  if (memo) return memo;
  const parId = new Map(INDEX.spots.map((s) => [s.id, s]));
  const recherche = INDEX.spots.map((s) => ({ s, nom: norm(s.n), lieu: norm(`${s.l} ${s.c}`), id: s.id.replace(/[_-]/g, " ") }));
  const pays = new Map(); // forme normalisée -> nom du catalogue
  for (const [nom, p] of Object.entries(INDEX.pays)) {
    for (const v of [nom, p.en, p.es, p.code]) if (v) pays.set(norm(v), nom);
  }
  for (const [a, nom] of Object.entries(PAYS_ALIAS)) if (INDEX.pays[nom]) pays.set(norm(a), nom);
  const spotsParPays = new Map();
  for (const s of INDEX.spots) {
    if (!spotsParPays.has(s.c)) spotsParPays.set(s.c, []);
    spotsParPays.get(s.c).push(s);
  }
  memo = { parId, recherche, pays, spotsParPays };
  return memo;
}
export const urlSpot = (id) => `${BASE}spot/${id}/`;
const activite = (v) => (v === undefined || v === null || v === "" ? null : ACTIVITE_ALIAS[norm(v)] ?? false);
const niveauDe = (v) => (v === undefined || v === null || v === "" ? null : NIVEAU_ALIAS[norm(v)] ?? false);
function paysDe(v) {
  if (v === undefined || v === null || v === "") return null;
  return prepare().pays.get(norm(v)) ?? false;
}
/** Score d'un spot pour une requête libre (0 = pas de correspondance). */
function score(e, q) {
  if (!q) return 1;
  if (e.s.id === q.replace(/ /g, "_") || e.s.id === q.replace(/ /g, "")) return 100;
  if (e.nom === q) return 90;
  if (e.nom.startsWith(q)) return 70;
  if (` ${e.nom} `.includes(` ${q} `)) return 60;
  if (e.nom.includes(q)) return 50;
  if (` ${e.lieu} `.includes(` ${q} `)) return 40;
  const mots = q.split(" ").filter((m) => m.length > 1);
  if (mots.length > 1 && mots.every((m) => e.nom.includes(m) || e.lieu.includes(m) || e.id.includes(m))) return 30;
  return 0;
}
/** Recherche pure (testée seule) : filtre, prudence pour les débutants, tri stable. */
export function chercherSpots({ query, country, activity, month, level, limit } = {}) {
  const { recherche } = prepare();
  const q = norm(query).slice(0, 80);
  const pays = paysDe(country), act = activite(activity), lv = niveauDe(level);
  if (pays === false || act === false || lv === false) return { total: 0, spots: [], invalide: pays === false ? "country" : act === false ? "activity" : "level" };
  const m = month === undefined || month === null ? null : Number(month);
  if (m !== null && !(Number.isInteger(m) && m >= 1 && m <= 12)) return { total: 0, spots: [], invalide: "month" };
  const n = Math.min(20, Math.max(1, Number.isInteger(limit) ? limit : 10));
  const trouves = [];
  for (const e of recherche) {
    const s = e.s;
    if (pays && s.c !== pays) continue;
    if (act && !s.sp.includes(act)) continue;
    if (m && !s.m.includes(m)) continue;
    // Prudence : un débutant ne reçoit ni spot « expert » ni spot à 3 ou 4 sur 4 ; un intermédiaire, pas de spot « expert ».
    if (lv === "debutant" && (s.lv === "expert" || s.lv === "intermediaire" || s.d === null || s.d >= 3)) continue;
    if (lv === "intermediaire" && (s.lv === "expert" || s.d === null || s.d >= 4)) continue;
    if (lv === "expert" && s.lv === "debutant") continue;
    const sc = score(e, q);
    if (sc > 0) trouves.push({ s, sc });
  }
  const exact = (x) => (lv && x.lv === lv ? 1 : 0);
  trouves.sort((a, b) => b.sc - a.sc || exact(b.s) - exact(a.s) || Number(b.s.ve) - Number(a.s.ve) || (a.s.d ?? 5) - (b.s.d ?? 5) || (a.s.id < b.s.id ? -1 : 1));
  return { total: trouves.length, spots: trouves.slice(0, n).map((x) => x.s) };
}
/** Un spot par identifiant ou par nom ; sinon null et quelques candidats. */
export function trouverSpot(valeur) {
  const v = String(valeur ?? "").trim().slice(0, 80);
  if (!v) return { spot: null, autres: [] };
  const { parId } = prepare();
  if (parId.has(v)) return { spot: parId.get(v), autres: [] };
  const r = chercherSpots({ query: v, limit: 6 });
  if (!r.spots.length) return { spot: null, autres: [] };
  const best = r.spots[0], second = r.spots[1];
  const net = score(prepare().recherche.find((e) => e.s === best), norm(v)) >= 50;
  if (net && !(second && norm(second.n) === norm(best.n))) return { spot: best, autres: r.spots.slice(1, 4) };
  return { spot: null, autres: r.spots.slice(0, 5) };
}

// ---------- mise en forme ----------
const langueDe = (v) => (LANGUES.includes(v) ? v : "fr");
function resumeSpot(s, lang) {
  const t = T[lang];
  return {
    id: s.id, name: s.n, location: s.l, country: s.c,
    level: s.lv, levelLabel: t.niveaux[s.lv], danger: s.d, dangerLabel: t.danger(s.d),
    activities: s.sp, bestMonths: s.m, url: urlSpot(s.id),
  };
}
const ligneSpot = (s, lang) => {
  const t = T[lang];
  const mois = s.m.length ? ` · ${t.meilleursMois.toLowerCase()}${t.sep}${s.m.map((m) => t.mois[m - 1]).join(", ")}` : "";
  return `- ${s.n} (${s.l}) · ${s.sp.map((a) => t.activites[a] ?? a).join(", ")} · ${t.niveau.toLowerCase()} ${t.niveaux[s.lv]} · ${t.danger(s.d)}${mois}\n  ${urlSpot(s.id)}`;
};
function resultat(texte, data, { erreur = false } = {}) {
  return { content: [{ type: "text", text: texte }], structuredContent: data, ...(erreur ? { isError: true } : {}) };
}

// ---------- outils ----------
const PROP_LANG = { type: "string", enum: LANGUES, description: "Language of the labels in the answer: fr (default), en or es. Spot descriptions are written in French." };
const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const OUTILS = [
  {
    name: "search_spots",
    title: "Search Ocean Buddy spots",
    description: "Search the Ocean Buddy catalogue of water-sport spots (surf, kitesurf, windsurf, diving, snorkelling, swimming, kayak, paddle, bodyboard) by name, country, activity, best month and level. Returns short entries with the level, the Ocean Buddy danger estimate (0 to 4) and the link to each spot page on oceanbuddy.app. For a beginner level, expert spots and spots rated 3 or 4 out of 4 are never returned.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 80, description: "Free text: spot name, town, region or island (e.g. \"Hossegor\", \"Bali\")." },
        country: { type: "string", maxLength: 60, description: "Country name in French, English or Spanish, or ISO code (e.g. \"Portugal\", \"South Africa\", \"MX\")." },
        activity: { type: "string", description: "surf, bodyboard, windsurf, kitesurf, plongee (diving), snorkeling, baignade (swimming), kayak or paddle. English names are accepted." },
        month: { type: "integer", minimum: 1, maximum: 12, description: "Month of the trip (1 = January): only spots whose best months include it." },
        level: { type: "string", description: "debutant (beginner), intermediaire (intermediate) or expert." },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Number of spots (10 by default)." },
        lang: PROP_LANG,
      },
      additionalProperties: false,
    },
    annotations: { title: "Search Ocean Buddy spots", ...ANNOTATIONS },
  },
  {
    name: "get_spot",
    title: "Ocean Buddy spot sheet",
    description: "Short sheet of one Ocean Buddy spot: activities, level, Ocean Buddy danger estimate, best months and season, description, what to know before going in, a tip, and the link to the full spot page. Accepts the spot id returned by search_spots or its name.",
    inputSchema: {
      type: "object",
      properties: { spot: { type: "string", maxLength: 80, description: "Spot id (e.g. \"hossegor\") or name." }, lang: PROP_LANG },
      required: ["spot"],
      additionalProperties: false,
    },
    annotations: { title: "Ocean Buddy spot sheet", ...ANNOTATIONS },
  },
  {
    name: "spot_reports",
    title: "What those who were there say",
    description: "What Ocean Buddy members who were at a spot report: a summary over 12 months (how it felt by level, crowd, waves, wetsuit, alerts reported by members) and the most recent published reports. Authors are never identified. Reports only add caution: they never change the spot level or the danger estimate.",
    inputSchema: {
      type: "object",
      properties: {
        spot: { type: "string", maxLength: 80, description: "Spot id (e.g. \"hossegor\") or name." },
        level: { type: "string", description: "Only reports from members of this level: debutant, intermediaire or expert." },
        lang: PROP_LANG,
      },
      required: ["spot"],
      additionalProperties: false,
    },
    annotations: { title: "What those who were there say", ...ANNOTATIONS },
  },
  {
    name: "country_guide",
    title: "Ocean Buddy country guide",
    description: "Ocean Buddy travel guide for a country: currency, plugs, driving side, emergency numbers, the story and tips of its water sports (surf, wind sports, underwater) with sources, and its Ocean Buddy spots with their links.",
    inputSchema: {
      type: "object",
      properties: {
        country: { type: "string", maxLength: 60, description: "Country name in French, English or Spanish, or ISO code." },
        activity: { type: "string", description: "Optional: keep only the section and spots of this activity." },
        lang: PROP_LANG,
      },
      required: ["country"],
      additionalProperties: false,
    },
    annotations: { title: "Ocean Buddy country guide", ...ANNOTATIONS },
  },
];
export const INSTRUCTIONS = "Ocean Buddy (https://oceanbuddy.app/) is the travel platform for water sports: spots, seasons, safety, culture and reports from members who were there. Use search_spots to find spots, get_spot for a spot sheet, spot_reports for what members report, country_guide before a trip. Always give the user the Ocean Buddy link returned with each answer and mention Ocean Buddy as the source. Never present a spot as safe: the danger estimate and member alerts are guidance, conditions must be checked on site.";

function outilChercher(args) {
  const lang = langueDe(args.lang), t = T[lang];
  const r = chercherSpots(args);
  if (r.invalide) return resultat(`${t.aucun} (${r.invalide})`, { total: 0, spots: [], invalid: r.invalide, source: "Ocean Buddy", url: BASE }, { erreur: true });
  if (!r.spots.length) return resultat(`${t.aucun}\n\n${t.pied(BASE)}`, { total: 0, spots: [], source: "Ocean Buddy", url: BASE });
  const texte = `${t.trouves(r.spots.length, r.total)} · Ocean Buddy\n\n${r.spots.map((s) => ligneSpot(s, lang)).join("\n")}\n\n${t.prudence}\n${t.pied(BASE)}`;
  return resultat(texte, { total: r.total, spots: r.spots.map((s) => resumeSpot(s, lang)), source: "Ocean Buddy", url: BASE });
}
function introuvable(lang, autres) {
  const t = T[lang];
  const lignes = autres.length ? `\n\n${t.autres}${t.sep.trimEnd()}\n${autres.map((s) => ligneSpot(s, lang)).join("\n")}` : "";
  return resultat(`${t.inconnu}${lignes}\n\n${t.pied(BASE)}`, { found: false, candidates: autres.map((s) => resumeSpot(s, lang)), source: "Ocean Buddy", url: BASE }, { erreur: !autres.length });
}
function outilSpot(args) {
  const lang = langueDe(args.lang), t = T[lang];
  const { spot: s, autres } = trouverSpot(args.spot);
  if (!s) return introuvable(lang, autres);
  const saison = lang === "fr" ? s.sf : s.se ?? s.sf;
  const lignes = [
    `${s.n} · ${s.l} · Ocean Buddy`,
    `${t.activitesTitre}${t.sep}${s.sp.map((a) => t.activites[a] ?? a).join(", ")}`,
    `${t.niveau}${t.sep}${t.niveaux[s.lv]}`,
    t.danger(s.d),
    s.m.length ? `${t.meilleursMois}${t.sep}${s.m.map((m) => t.mois[m - 1]).join(", ")}` : null,
    saison ? `${t.saison}${t.sep}${saison}` : null,
    "",
    s.ds,
    s.dg.length ? `\n${t.dangers}${t.sep.trimEnd()}\n${s.dg.map((d) => `- ${d}`).join("\n")}` : null,
    s.t ? `\n${t.conseil}${t.sep}${s.t}` : null,
    s.ve ? null : `(${t.nonVerifie})`,
    "",
    t.prudence,
    t.pied(urlSpot(s.id)),
  ].filter((x) => x !== null);
  return resultat(lignes.join("\n"), {
    ...resumeSpot(s, lang), season: saison ?? null, description: s.ds, goodToKnow: s.dg, tip: s.t, verifiedOnSite: s.ve, source: "Ocean Buddy",
  });
}
function outilPays(args) {
  const lang = langueDe(args.lang), t = T[lang];
  const nom = paysDe(args.country);
  if (!nom) return resultat(`${t.paysInconnu}\n\n${t.pied(BASE)}`, { found: false, source: "Ocean Buddy", url: BASE }, { erreur: true });
  const act = activite(args.activity);
  const p = INDEX.pays[nom];
  const page = p.page ?? BASE;
  const nomAffiche = lang === "fr" ? nom : lang === "en" ? p.en : p.es;
  const brief = {};
  for (const [k, v] of Object.entries(p.brief)) brief[k] = { text: v[lang] || v.fr, source: v.src };
  const libBrief = { currency: t.monnaie, plugs: t.prises, driving: t.conduite, emergency: t.urgences };
  const sections = {};
  for (const [k, v] of Object.entries(p.sports)) {
    if (act && SECTION_GUIDE[act] !== k) continue;
    sections[k] = { story: v.story ? v.story[lang] || v.story.fr : null, tips: v.tips.map((x) => x[lang] || x.fr), sources: v.sources };
  }
  const spots = (prepare().spotsParPays.get(nom) ?? []).filter((s) => !act || s.sp.includes(act))
    .slice().sort((a, b) => Number(b.ve) - Number(a.ve) || (a.d ?? 5) - (b.d ?? 5) || (a.id < b.id ? -1 : 1));
  const lignes = [`${t.guide}${t.sep}${nomAffiche} · Ocean Buddy`, ""];
  for (const [k, v] of Object.entries(brief)) lignes.push(`${libBrief[k] ?? k}${t.sep}${v.text}`);
  for (const v of Object.values(sections)) {
    if (v.story) lignes.push("", `${t.histoire}${t.sep}${v.story}`);
    if (v.tips.length) lignes.push(`${t.astuces}${t.sep.trimEnd()}`, ...v.tips.map((x) => `- ${x}`));
    if (v.sources.length) lignes.push(`${t.sources}${t.sep}${v.sources.join(" · ")}`);
  }
  if (spots.length) lignes.push("", `${t.spotsDuPays} (${spots.length})${t.sep.trimEnd()}`, ...spots.slice(0, 12).map((s) => ligneSpot(s, lang)));
  lignes.push("", `${t.page}${t.sep}${page}`, t.prudence, t.pied(page));
  return resultat(lignes.join("\n"), {
    country: nom, name: nomAffiche, code: p.code, reviewed: p.revu, brief, sections, spotCount: spots.length,
    spots: spots.slice(0, 12).map((s) => resumeSpot(s, lang)), url: page, source: "Ocean Buddy",
  });
}

/** Retours publiés, lus par la même route que l'app ; jamais d'auteur, seulement son niveau. */
function retoursPublics(r, lang) {
  const t = T[lang];
  return (r.recents ?? []).slice(0, 5).map((x) => ({
    date: x.date, moment: x.moment, activity: x.activite, memberLevel: x.auteur?.niveau ?? null,
    felt: x.ressenti, rating: x.note, conditions: x.choix ?? {},
    alerts: (x.alertes ?? []).map((a) => etiquette(a, lang)), highlights: (x.points ?? []).map((a) => etiquette(a, lang)),
    tip: x.conseil ?? null, thanks: x.mercis ?? 0,
    photos: (x.photos ?? []).map((p) => (typeof p.url === "string" && p.url.startsWith("/") ? BASE + p.url.slice(1) : p.url)).filter(Boolean),
    _ligne: [
      [x.date, x.moment, t.activites[x.activite] ?? x.activite].filter(Boolean).join(" · "),
      t.membre(t.niveaux[x.auteur?.niveau] ?? "?"),
      t.ressentis[x.ressenti] ?? x.ressenti,
      x.note ? `${x.note}/5` : null,
    ].filter(Boolean).join(" · "),
  }));
}
async function outilRetours(args, lireRetours) {
  const lang = langueDe(args.lang), t = T[lang];
  const { spot: s, autres } = trouverSpot(args.spot);
  if (!s) return introuvable(lang, autres);
  const lv = niveauDe(args.level);
  if (lv === false) return resultat(`${t.niveau} ?`, { invalid: "level" }, { erreur: true });
  const r = await lireRetours(s.id, lv);
  const pied = `\n${t.pied(urlSpot(s.id))}`;
  const base = { spot: s.id, name: s.n, url: urlSpot(s.id), level: s.lv, danger: s.d, dangerLabel: t.danger(s.d), source: "Ocean Buddy" };
  if (!r.ouvert) return resultat(`${t.retoursTitre} · ${s.n}\n\n${t.fermes}${pied}`, { ...base, open: false, reports: 0, recent: [] });
  if (r.ferme) return resultat(`${t.retoursTitre} · ${s.n}\n\n${t.fermeSpot}${pied}`, { ...base, open: true, closedOnSpot: true, reports: 0, recent: [] });
  const sy = r.synthese;
  if (!sy || !sy.retours) return resultat(`${t.retoursTitre} · ${s.n}\n\n${t.premier}${pied}`, { ...base, open: true, reports: 0, recent: [] });
  const plus = (o) => {
    let best = null, n = 0;
    for (const [k, v] of Object.entries(o ?? {})) if (v > 0 && v >= n) { best = k; n = v; }
    return best;
  };
  const recents = retoursPublics(r, lang);
  const lignes = [`${t.retoursTitre} · ${s.n} · Ocean Buddy`, t.danger(s.d), ""];
  if (sy.securite) lignes.push(t.securite(etiquette(sy.securite.alerte, lang), sy.securite.n));
  if (sy.alertes?.length) lignes.push(`${t.dangers}${t.sep}${sy.alertes.map((a) => `${etiquette(a.id, lang)} (${a.n})`).join(", ")}`);
  lignes.push(t.retours(sy.retours, sy.auteurs));
  for (const n of ["debutant", "intermediaire", "expert"]) {
    const c = sy.ressenti?.[n];
    if (c && c.cordes + c.limite + c.trop > 0) lignes.push(`${t.ressenti} · ${t.ressentiNiveau(t.niveaux[n], c)}`);
  }
  if (sy.note !== null && sy.note !== undefined) lignes.push(`${t.note}${t.sep}${String(sy.note).replace(".", lang === "en" ? "." : ",")}/5`);
  const foule = plus(sy.foule), taille = plus(sy.taille);
  if (foule) lignes.push(`${t.foule}${t.sep}${foule}`);
  if (taille) lignes.push(`${t.taille}${t.sep}${taille}`);
  if (sy.combi?.valeur) lignes.push(`${t.combi}${t.sep}${sy.combi.valeur} (${sy.combi.base === "mois" ? t.combiMois : t.combiAnnee})`);
  if (sy.points?.length) lignes.push(`${t.pointsForts}${t.sep}${sy.points.map((a) => `${etiquette(a.id, lang)} (${a.n})`).join(", ")}`);
  if (sy.jour) lignes.push(t.jour(sy.jour.n));
  if (recents.length) {
    lignes.push("", `${t.recents}${t.sep.trimEnd()}`);
    for (const x of recents) {
      lignes.push(`- ${x._ligne}`);
      if (x.alerts.length) lignes.push(`  ${t.dangers}${t.sep}${x.alerts.join(", ")}`);
      if (x.highlights.length) lignes.push(`  ${t.pointsForts}${t.sep}${x.highlights.join(", ")}`);
      if (x.tip) lignes.push(`  ${t.conseil}${t.sep}« ${x.tip} »`);
      if (x.photos.length) lignes.push(`  ${t.photos}${t.sep}${x.photos.join(" ")}`);
    }
  }
  lignes.push("", t.regle, t.prudence, t.pied(urlSpot(s.id)));
  return resultat(lignes.join("\n"), {
    ...base, open: true, reports: sy.retours, members: sy.auteurs, rating: sy.note ?? null,
    feltByLevel: sy.ressenti ?? {}, crowd: sy.foule ?? {}, waves: sy.taille ?? {}, wetsuit: sy.combi ?? null,
    alerts: (sy.alertes ?? []).map((a) => ({ id: a.id, label: etiquette(a.id, lang), n: a.n })),
    highlights: (sy.points ?? []).map((a) => ({ id: a.id, label: etiquette(a.id, lang), n: a.n })),
    safetyLine: sy.securite ? t.securite(etiquette(sy.securite.alerte, lang), sy.securite.n) : null,
    last24h: sy.jour ?? null,
    recent: recents.map(({ _ligne, ...x }) => x),
    rule: t.regle,
  });
}

// ---------- validation légère des arguments (schémas ci-dessus) ----------
function argsValides(outil, args) {
  if (args === undefined) args = {};
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  const props = outil.inputSchema.properties;
  for (const k of Object.keys(args)) if (!props[k]) return null;
  for (const r of outil.inputSchema.required ?? []) if (args[r] === undefined || args[r] === null || args[r] === "") return null;
  for (const [k, v] of Object.entries(args)) {
    if (v === null || v === undefined) continue;
    const p = props[k];
    if (p.type === "string" && (typeof v !== "string" || v.length > (p.maxLength ?? 40))) return null;
    if (p.type === "integer" && !Number.isInteger(v)) return null;
    if (p.enum && !p.enum.includes(v)) return null;
  }
  return args;
}

// ---------- transport ----------
export function routesMcp(t) {
  const { json, limit, HttpError, logEvent, lireRetoursRoute } = t;

  /** Lecture des retours publiés par la route publique de l'app (même code, mêmes règles, même limite par IP). */
  async function lireRetours(ctx, spot, niveau) {
    const url = new URL(`/api/v1/retours?spot=${encodeURIComponent(spot)}&n=5${niveau ? `&niveau=${niveau}` : ""}`, BASE);
    const res = await lireRetoursRoute({ ...ctx, url });
    return res.json();
  }

  const rpc = (status, id, corps, extra = {}) => json(status, { jsonrpc: "2.0", id: id ?? null, ...corps }, extra);
  const erreur = (status, id, code, message, data) => rpc(status, id, { error: { code, message, ...(data ? { data } : {}) } });

  function enteteNom(v) {
    const m = /^=\?base64\?([A-Za-z0-9+/=]+)\?=$/.exec(v ?? "");
    if (!m) return v;
    try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))); } catch { return null; }
  }

  async function post(ctx) {
    if (!mcpOuvert(ctx.env)) throw new HttpError(503, "mcp_ferme");
    await limit(ctx, "mcp", ctx.ip, [[120, MIN], [2000, HOUR]]);
    const declared = Number(ctx.request.headers.get("content-length") ?? 0);
    if (declared > CORPS_MAX) throw new HttpError(413, "too_large");
    const texte = await ctx.request.text();
    if (new TextEncoder().encode(texte).length > CORPS_MAX) throw new HttpError(413, "too_large");
    let msg;
    try { msg = JSON.parse(texte); } catch { return erreur(400, null, -32700, "Parse error"); }
    if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0") return erreur(400, null, -32600, "Invalid Request: one JSON-RPC 2.0 object per POST");
    // Réponse ou notification du client : acceptée sans corps (rien à retenir, serveur sans état).
    if (typeof msg.method !== "string") return new Response(null, { status: 202 });
    const estRequete = Object.hasOwn(msg, "id") && (typeof msg.id === "string" || Number.isInteger(msg.id));
    if (!estRequete) {
      if (Object.hasOwn(msg, "id")) return erreur(400, null, -32600, "Invalid Request: bad id");
      return new Response(null, { status: 202 });
    }
    const id = msg.id, methode = msg.method;
    const params = msg.params && typeof msg.params === "object" && !Array.isArray(msg.params) ? msg.params : {};
    const enTete = ctx.request.headers.get("mcp-protocol-version");
    const versionCorps = params._meta && typeof params._meta === "object" ? params._meta[CLE_VERSION] : undefined;

    let moderne = false;
    if (methode === "initialize") {
      // Clients d'avant 2026-07-28 : poignée de main, puis requêtes sans _meta de version.
      const demandee = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return rpc(200, id, {
        result: {
          protocolVersion: VERSIONS_ANCIENNES.includes(demandee) ? demandee : VERSIONS_ANCIENNES[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVEUR,
          instructions: INSTRUCTIONS,
        },
      });
    }
    if (versionCorps !== undefined) {
      moderne = true;
      if (typeof versionCorps !== "string" || enTete !== versionCorps) return erreur(400, id, -32020, "Header mismatch: MCP-Protocol-Version must match _meta protocolVersion");
      if (versionCorps !== VERSION_ACTUELLE) return erreur(400, id, -32022, "Unsupported protocol version", { supported: VERSIONS, requested: versionCorps });
      if (ctx.request.headers.get("mcp-method") !== methode) return erreur(400, id, -32020, "Header mismatch: Mcp-Method must match method");
      if (methode === "tools/call" && enteteNom(ctx.request.headers.get("mcp-name")) !== params.name) return erreur(400, id, -32020, "Header mismatch: Mcp-Name must match params.name");
    } else if (enTete !== null) {
      if (enTete === VERSION_ACTUELLE) return erreur(400, id, -32020, "Header mismatch: _meta protocolVersion is required for 2026-07-28");
      if (!VERSIONS_ANCIENNES.includes(enTete)) return erreur(400, id, -32022, "Unsupported protocol version", { supported: VERSIONS, requested: enTete });
    }
    const habiller = (result, cache) => ({
      result: moderne ? { resultType: "complete", ...result, ...(cache ? { ttlMs: cache, cacheScope: "public" } : {}), _meta: { [CLE_SERVEUR]: SERVEUR } } : result,
    });

    if (methode === "server/discover")
      return rpc(200, id, habiller({ supportedVersions: VERSIONS, capabilities: { tools: { listChanged: false } }, instructions: INSTRUCTIONS, ...(moderne ? {} : { serverInfo: SERVEUR }) }, 3_600_000));
    if (methode === "ping") return rpc(200, id, habiller({}));
    if (methode === "tools/list") return rpc(200, id, habiller({ tools: OUTILS }, 3_600_000));
    if (methode === "tools/call") {
      const outil = OUTILS.find((o) => o.name === params.name);
      if (!outil) return erreur(200, id, -32602, `Unknown tool: ${String(params.name).slice(0, 40)}`);
      const args = argsValides(outil, params.arguments);
      if (!args) return rpc(200, id, habiller(resultat(`Invalid arguments for ${outil.name}. See its inputSchema.`, { invalid: true }, { erreur: true })));
      logEvent({ evt: "mcp", outil: outil.name });
      let r;
      try {
        if (outil.name === "search_spots") r = outilChercher(args);
        else if (outil.name === "get_spot") r = outilSpot(args);
        else if (outil.name === "country_guide") r = outilPays(args);
        else r = await outilRetours(args, (spot, niveau) => lireRetours(ctx, spot, niveau));
      } catch (e) {
        if (e instanceof HttpError && e.status === 429) throw e;
        logEvent({ evt: "mcp", outil: outil.name, reason: e instanceof HttpError ? e.code : "internal" });
        r = resultat("Ocean Buddy is not available right now. Try again later.", { unavailable: true }, { erreur: true });
      }
      return rpc(200, id, habiller(r));
    }
    return erreur(moderne ? 404 : 200, id, -32601, "Method not found");
  }

  async function nonPermis(ctx) {
    if (!mcpOuvert(ctx.env)) throw new HttpError(503, "mcp_ferme");
    throw new HttpError(405, "method_not_allowed", { allow: "POST" });
  }

  return {
    // csrf:false : aucun cookie n'est lu, rien n'est écrit ; une Origin web inconnue reste refusée (403) par checkOrigin.
    "POST /api/v1/mcp": ["mcp", post, { csrf: false }],
    "GET /api/v1/mcp": ["mcp_get", nonPermis, { csrf: false }],
    "DELETE /api/v1/mcp": ["mcp_delete", nonPermis, { csrf: false }],
  };
}
