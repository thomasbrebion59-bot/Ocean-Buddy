// Produit server/ob-api/src/lieux-index.js depuis data/catalog.json et data/culture-zones.json (GENS-CONTRAT.md § 2.2) :
// les pays (code ISO 3166-1 alpha-2 et nom français), les zones (avec leur pays) et le pays de chaque spot. Une seule source
// pour le serveur : un contenu rattaché à un pays, une zone ou (plus tard) un établissement passe par cette table.
// Le catalogue range les pays par NOM FRANÇAIS : la table ci-dessous, écrite à la main, donne leur code. Le script ÉCHOUE si un
// pays du catalogue n'a pas de code, si une zone vise un pays absent, ou si un spot rangé « France » est hors de la métropole et
// de la Corse. Outre-mer : chaque territoire a SON code (RE, GP, MQ, PF, NC, YT, GF, MF, BL, WF) ; FR = métropole et Corse.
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
 * @returns {{ pays: {iso:string, nom:string}[], zones: {id:string, pays:string}[], spots: Record<string,string> }}
 */
export function construireLieux(catalogue, zones, table = PAYS_ISO) {
  const noms = new Map();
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
  }
  if (manquants.size) throw new Error(`Pays du catalogue sans code ISO : ${[...manquants].sort().join(', ')}.`);
  const liste = [];
  for (const [id, z] of Object.entries(zones ?? {})) {
    if (!ZONE_RE.test(id)) throw new Error(`Identifiant de zone invalide : « ${id} ».`);
    if (!noms.has(z.country)) throw new Error(`La zone « ${id} » vise le pays « ${z.country} », absent du catalogue.`);
    liste.push({ id, pays: z.country });
  }
  const pays = [...noms].map(([iso, nom]) => ({ iso, nom })).sort((a, b) => (a.iso < b.iso ? -1 : 1));
  liste.sort((a, b) => (a.id < b.id ? -1 : 1));
  const triSpots = Object.fromEntries(Object.entries(spots).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { pays, zones: liste, spots: triSpots };
}

export function texteModule(lieux) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-lieux.mjs depuis data/catalog.json et data/culture-zones.json :\n` +
    `// ne pas modifier à la main. Pays (ISO 3166-1, nom français), zones (avec leur pays), pays de chaque spot.\n` +
    `export default ${JSON.stringify(lieux)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const catalogue = JSON.parse(readFileSync(join(racine, 'data', 'catalog.json'), 'utf8'));
  const zones = JSON.parse(readFileSync(join(racine, 'data', 'culture-zones.json'), 'utf8')).zones;
  const lieux = construireLieux(catalogue, zones);
  writeFileSync(join(ici, '..', 'src', 'lieux-index.js'), texteModule(lieux));
  console.log(`${lieux.pays.length} pays, ${lieux.zones.length} zones, ${Object.keys(lieux.spots).length} spots écrits dans src/lieux-index.js`);
}
