// Produit server/ob-api/src/lieux-index.js depuis data/catalog.json et data/culture-zones.json (GENS-CONTRAT.md § 2.2) :
// les pays (code ISO 3166-1 alpha-2 et nom français), les zones (avec leur pays) et le pays de chaque spot. Une seule source
// pour le serveur : un contenu rattaché à un pays, une zone ou (plus tard) un établissement passe par cette table.
// Le catalogue range les pays par NOM FRANÇAIS : la table ci-dessous, écrite à la main, donne leur code. Le script ÉCHOUE si un
// pays du catalogue n'a pas de code, si une zone vise un pays absent, ou si un spot rangé « France » est hors de la métropole et
// de la Corse. Outre-mer : chaque territoire a SON code (RE, GP, MQ, PF, NC, YT, GF, MF, BL, WF) ; FR = métropole et Corse.
// Libellé large des zones (GENS-CONTRAT.md § 6.3) : certaines zones de la culture portent des noms de spots (« Hossegor,
// Seignosse et Capbreton ») ; liée à une personne, une zone se montre par un libellé LARGE, sans nom de spot (table ZONES_LARGES,
// écrite à la main). Le script ÉCHOUE si un libellé contient le nom d'un spot du catalogue. Une zone sans libellé large est
// montrée comme son pays seul.
// Spots de chaque zone (GENS-CONTRAT.md § 7, lot d) : « zonesSpots » donne les spots du catalogue rangés dans chaque zone, pour la
// preuve « y est allé·e » d'une réponse (un retour sur un spot de la zone). Jamais rendu à l'app (GET /apports/etat n'en lit rien).
// Lit data/ sans jamais le modifier. À relancer après chaque changement du catalogue ou des zones :
//   node server/ob-api/scripts/build-lieux.mjs
// Le test tests/ob-api-gens.test.mjs vérifie que le fichier produit correspond aux données.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..', '..', '..');

/** Nom français du catalogue -> code ISO 3166-1 alpha-2. */
export const PAYS_ISO = {
  'Afrique du Sud': 'ZA', 'Allemagne': 'DE', 'Angola': 'AO', 'Argentine': 'AR', 'Aruba': 'AW', 'Australie': 'AU', 'Autriche': 'AT',
  'Bahamas': 'BS', 'Barbade': 'BB', 'Belize': 'BZ', 'Bonaire': 'BQ', 'Brésil': 'BR',
  'Cambodge': 'KH', 'Canada': 'CA', 'Cap-Vert': 'CV', 'Chili': 'CL', 'Chine': 'CN', 'Chypre': 'CY', 'Colombie': 'CO',
  'Corée du Sud': 'KR', 'Costa Rica': 'CR', 'Croatie': 'HR', 'Cuba': 'CU', 'Curaçao': 'CW',
  'Danemark': 'DK', 'Djibouti': 'DJ', 'Dominique': 'DM',
  'Égypte': 'EG', 'Émirats arabes unis': 'AE', 'Équateur': 'EC', 'Espagne': 'ES', 'États-Unis': 'US',
  'Fidji': 'FJ', 'Finlande': 'FI', 'France': 'FR',
  'Gambie': 'GM', 'Ghana': 'GH', 'Grèce': 'GR', 'Grenade': 'GD', 'Guadeloupe': 'GP', 'Guatemala': 'GT', 'Guyane': 'GF',
  'Honduras': 'HN', 'Hong Kong': 'HK', 'Hongrie': 'HU',
  'Îles Caïmans': 'KY', 'Îles Cook': 'CK', 'Îles Salomon': 'SB', 'Îles Turques-et-Caïques': 'TC', 'Îles Vierges britanniques': 'VG',
  'Îles Vierges des États-Unis': 'VI', 'Inde': 'IN', 'Indonésie': 'ID', 'Irlande': 'IE', 'Islande': 'IS', 'Israël': 'IL', 'Italie': 'IT',
  'Jamaïque': 'JM', 'Japon': 'JP', 'Jordanie': 'JO',
  'Kenya': 'KE',
  'La Réunion': 'RE', 'Liberia': 'LR',
  'Macédoine du Nord': 'MK', 'Madagascar': 'MG', 'Malaisie': 'MY', 'Malawi': 'MW', 'Maldives': 'MV', 'Malte': 'MT', 'Maroc': 'MA',
  'Martinique': 'MQ', 'Maurice': 'MU', 'Mayotte': 'YT', 'Mexique': 'MX', 'Micronésie': 'FM', 'Monténégro': 'ME', 'Mozambique': 'MZ',
  'Namibie': 'NA', 'Nicaragua': 'NI', 'Norvège': 'NO', 'Nouvelle-Calédonie': 'NC', 'Nouvelle-Zélande': 'NZ',
  'Oman': 'OM',
  'Palaos': 'PW', 'Panama': 'PA', 'Papouasie-Nouvelle-Guinée': 'PG', 'Pays-Bas': 'NL', 'Pérou': 'PE', 'Philippines': 'PH', 'Pologne': 'PL',
  'Polynésie française': 'PF', 'Porto Rico': 'PR', 'Portugal': 'PT',
  'République dominicaine': 'DO', 'Royaume-Uni': 'GB',
  'Saint-Barthélemy': 'BL', 'Saint-Martin': 'MF', 'Saint-Vincent-et-les-Grenadines': 'VC', 'Sainte-Lucie': 'LC', 'Salvador': 'SV',
  'Samoa': 'WS', 'Sénégal': 'SN', 'Seychelles': 'SC', 'Sierra Leone': 'SL', 'Slovénie': 'SI', 'Sri Lanka': 'LK', 'Suède': 'SE', 'Suisse': 'CH',
  'Taïwan': 'TW', 'Tanzanie': 'TZ', 'Thaïlande': 'TH', 'Tonga': 'TO', 'Tunisie': 'TN', 'Turquie': 'TR',
  'Uruguay': 'UY',
  'Vanuatu': 'VU', 'Venezuela': 'VE', 'Vietnam': 'VN',
  'Wallis-et-Futuna': 'WF',
};

/** Zone de data/culture-zones.json -> libellé large, en français simple, sans aucun nom de spot du catalogue. Une zone
 *  absente n'a pas de libellé juste (zone qui couvre presque tout son pays, ou île qui porte le nom du spot) : pays seul. */
export const ZONES_LARGES = {
  'au-whitsundays-whitehaven': 'Côte du Queensland', 'br-noronha': 'Nord-est du Brésil', 'br-santacatarina-floripa': 'Sud du Brésil',
  'cl-pichilemu': 'Côte centrale du Chili', 'co-sanandres': 'Caraïbes colombiennes', 'cr-nicoya': 'Péninsule de Nicoya', 'cv-sal': 'Île de Sal',
  'dk-jutland-hvidesande': 'Côte ouest du Jutland', 'ec-galapagos-puntacarola': 'Îles Galápagos', 'eg-mer-rouge-elgouna': 'Côte égyptienne de la mer Rouge',
  'es-andalousie-tarifa': 'Sud de l’Andalousie', 'es-canaries-lanzarote': 'Île de Lanzarote', 'es-galice-razo': 'Côte de Galice',
  'es-minorque-macarella': 'Île de Minorque', 'es-paysbasque-guipuzcoa-biscaye': 'Pays basque espagnol', 'fj-vitilevu-beqa': 'Sud de Viti Levu',
  'fr-bretagne-saintmalo': 'Nord de la Bretagne', 'fr-corse-rondinara': 'Sud de la Corse', 'fr-finistere-penhors': 'Sud du Finistère',
  'fr-gironde-lacanau': 'Côte de Gironde', 'fr-landes-hossegor': 'Sud des Landes', 'fr-morbihan-belleile': 'Sud du Morbihan',
  'fr-normandie-dieppe': 'Côte de Seine-Maritime', 'fr-normandie-etretat': 'Côte de Seine-Maritime', 'fr-paysbasque-cotebasque': 'Côte basque',
  'fr-paysbasque-guethary': 'Côte basque', 'fr-provence-calanques': 'Région de Marseille', 'fr-var-pampelonne': 'Côte du Var', 'fr-var-portcros': 'Côte du Var',
  'fr-verdon-saintecroix': 'Haute-Provence', 'gb-cornwall-fistral': 'Cornouailles', 'gb-gower-rhossili': 'Sud du pays de Galles',
  'gp-basseterre-cousteau': 'Ouest de la Guadeloupe', 'gp-desirade-petiteterre': 'Est de la Guadeloupe', 'gr-cephalonie-myrtos': 'Île de Céphalonie',
  'gr-crete-balos': 'Ouest de la Crète', 'gr-cyclades-milos': 'Cyclades', 'gr-zakynthos-navagio': 'Île de Zante', 'hr-dalmatie-brac': 'Centre de la Dalmatie',
  'id-bali-bukit': 'Sud de Bali', 'id-bali-nusapenida': 'Sud-est de Bali', 'id-lombok-gili': 'Nord-ouest de Lombok', 'id-papua-rajaampat': 'Ouest de la Papouasie',
  'ie-clare-lahinch': 'Ouest de l’Irlande', 'ie-sligo-easkey': 'Nord-ouest de l’Irlande', 'it-campanie-capri': 'Golfe de Naples',
  'it-sardaigne-stintino': 'Nord-ouest de la Sardaigne', 'jp-kanagawa-shonan': 'Côte de Kanagawa', 'ma-essaouira-sidikaouki': 'Côte atlantique du Maroc',
  'ma-souss-agadir-taghazout': 'Région d’Agadir', 'mq-anses-darlet-dufour': 'Sud-ouest de la Martinique', 'mu-lemorne': 'Sud-ouest de Maurice',
  'mx-islamujeres': 'Péninsule du Yucatán', 'nl-la-haye-scheveningen': 'Région de La Haye', 'no-jaeren-borestranda': 'Région de Stavanger',
  'nz-coromandel-cathedralcove': 'Péninsule de Coromandel', 'nz-raglan': 'Côte ouest de l’île du Nord', 'pf-societe-tahiti': 'Îles de la Société',
  'pf-tuamotu-tikehau': 'Archipel des Tuamotu', 'pt-ericeira': 'Région de Lisbonne', 'pt-leiria-nazare': 'Centre du Portugal', 'pt-madere-jardimdomar': 'Île de Madère',
  'pt-peniche': 'Centre du Portugal', 're-ermitage': 'Ouest de La Réunion', 'se-bohuslan-kosterhavet': 'Côte ouest de la Suède', 'sn-dakar-ouakam': 'Région de Dakar',
  'th-surat-thani-kohtao': 'Golfe de Thaïlande', 'to-vavau': 'Nord des Tonga', 'tz-zanzibar-mnemba': 'Île de Zanzibar', 'us-floride-keylargo': 'Sud de la Floride',
  'us-hawaii-kona': 'Grande île d’Hawaï', 'us-hawaii-oahu': 'Île d’Oahu', 'yt-mayotte-ngouja': 'Sud de Mayotte',
};

/** Texte comparable : sans accents ni ponctuation, en minuscules, entouré d'espaces (comparaison par mots entiers). */
const comparable = (s) => ` ${String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/**
 * Noms d'un spot du catalogue : son nom sans la précision de lieu qui suit « — » ni ce qui est entre parenthèses (« Uluwatu —
 * Bali » : « Uluwatu »), puis chacune de ses parties (« Hossegor, La Nord » : « Hossegor », « La Nord »). 3 lettres au moins.
 */
function nomsDuSpot(nom) {
  const base = String(nom ?? '').split(/ [—–] /)[0].replace(/\([^)]*\)/g, ' ');
  return [base, ...base.split(/,|\/|:| - | et /)].map(comparable).filter((x) => x.trim().length >= 3);
}

// France métropolitaine et Corse (cadre large) : un spot rangé « France » hors de ce cadre est un territoire d'outre-mer mal rangé.
const METROPOLE = { latMin: 41.2, latMax: 51.3, lonMin: -5.5, lonMax: 9.8 };
const ZONE_RE = /^[a-z]{2}-[a-z0-9-]{1,77}$/;
const SPOT_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/;

function position(s) {
  const c = s.coords;
  if (Array.isArray(c)) return { lat: Number(c[0]), lon: Number(c[1]) };
  return { lat: Number(c?.lat), lon: Number(c?.lon ?? c?.lng) };
}

/**
 * Construit l'index. Lève une erreur (message en français) si une règle n'est pas tenue.
 * @returns {{ pays: {iso:string, nom:string}[], zones: {id:string, pays:string, nomLarge?:string}[], spots: Record<string,string>,
 *   zonesSpots: Record<string,string[]> }}
 */
export function construireLieux(catalogue, zones, table = PAYS_ISO, larges = ZONES_LARGES) {
  const noms = new Map();
  const nomsSpots = new Set();
  const spots = {};
  const manquants = new Set();
  for (const s of catalogue) {
    if (typeof s.id !== 'string' || !SPOT_RE.test(s.id)) continue;
    const iso = Object.hasOwn(table, s.country) ? table[s.country] : null;
    if (!iso) { manquants.add(String(s.country)); continue; }
    if (iso === 'FR') {
      const { lat, lon } = position(s);
      if (!(lat >= METROPOLE.latMin && lat <= METROPOLE.latMax && lon >= METROPOLE.lonMin && lon <= METROPOLE.lonMax))
        throw new Error(`Spot « ${s.id} » rangé « France » hors de la métropole et de la Corse : il lui faut le code de son territoire.`);
    }
    noms.set(iso, s.country);
    spots[s.id] = iso;
    for (const n of nomsDuSpot(s.name)) nomsSpots.add(n);
  }
  if (manquants.size) throw new Error(`Pays du catalogue sans code ISO : ${[...manquants].sort().join(', ')}.`);
  const liste = [];
  const zonesSpots = {};
  for (const [id, z] of Object.entries(zones ?? {})) {
    if (!ZONE_RE.test(id)) throw new Error(`Identifiant de zone invalide : « ${id} ».`);
    if (!noms.has(z.country)) throw new Error(`La zone « ${id} » vise le pays « ${z.country} », absent du catalogue.`);
    const large = Object.hasOwn(larges ?? {}, id) ? larges[id] : null;
    if (large !== null) {
      if (typeof large !== 'string' || !large.trim() || large.length > 60) throw new Error(`Libellé large invalide pour la zone « ${id} ».`);
      const c = comparable(large);
      const spot = [...nomsSpots].find((n) => c.includes(n));
      if (spot) throw new Error(`Le libellé large « ${large} » (zone « ${id} ») contient le nom d'un spot du catalogue (« ${spot.trim()} ») : trop précis pour une personne.`);
    }
    liste.push({ id, pays: z.country, ...(large ? { nomLarge: large } : {}) });
    // Spots de la zone : seulement ceux du catalogue, et du pays de la zone.
    const dans = [...new Set(Array.isArray(z.spots) ? z.spots : [])].filter((s) => typeof s === 'string' && spots[s] === z.country).sort();
    if (dans.length) zonesSpots[id] = dans;
  }
  for (const id of Object.keys(larges ?? {})) if (!Object.hasOwn(zones ?? {}, id)) throw new Error(`Libellé large pour une zone inconnue : « ${id} ».`);
  const pays = [...noms].map(([iso, nom]) => ({ iso, nom })).sort((a, b) => (a.iso < b.iso ? -1 : 1));
  liste.sort((a, b) => (a.id < b.id ? -1 : 1));
  const triSpots = Object.fromEntries(Object.entries(spots).sort(([a], [b]) => (a < b ? -1 : 1)));
  const triZonesSpots = Object.fromEntries(Object.entries(zonesSpots).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { pays, zones: liste, spots: triSpots, zonesSpots: triZonesSpots };
}

export function texteModule(lieux) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-lieux.mjs depuis data/catalog.json et data/culture-zones.json :\n` +
    `// ne pas modifier à la main. Pays (ISO 3166-1, nom français), zones (avec leur pays et leur libellé large), pays de chaque spot, spots de chaque zone.\n` +
    `export default ${JSON.stringify(lieux)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const catalogue = JSON.parse(readFileSync(join(racine, 'data', 'catalog.json'), 'utf8'));
  const zones = JSON.parse(readFileSync(join(racine, 'data', 'culture-zones.json'), 'utf8')).zones;
  const lieux = construireLieux(catalogue, zones);
  writeFileSync(join(ici, '..', 'src', 'lieux-index.js'), texteModule(lieux));
  console.log(`${lieux.pays.length} pays, ${lieux.zones.length} zones, ${Object.keys(lieux.spots).length} spots écrits dans src/lieux-index.js`);
}
