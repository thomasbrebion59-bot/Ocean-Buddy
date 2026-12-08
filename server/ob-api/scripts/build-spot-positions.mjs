// Produit server/ob-api/src/spots-positions.js depuis data/catalog.json : pour chaque spot du catalogue, [lat, lon, nom affiché].
// Sert aux pépites et spots secrets (src/pepites.js) : contrôle « 30 km au plus du spot », distance arrondie au kilomètre
// et mention « dans la région de … ». Jamais exposé tel quel : ce sont des données publiques du catalogue.
// À relancer après chaque changement du catalogue : node server/ob-api/scripts/build-spot-positions.mjs
// Le test tests/ob-api-pepites.test.mjs vérifie que le fichier produit correspond au catalogue.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..', '..', '..');

/** « Hossegor — La Gravière » -> « Hossegor » (la région, jamais le pic précis). */
export function nomRegion(nom) {
  return String(nom ?? '').split(/\s+[—–-]\s+/)[0].trim().slice(0, 60);
}

export function construirePositions(catalogue) {
  const out = {};
  for (const s of [...catalogue].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,79}$/.test(s.id)) continue;
    const lat = Number(s.coords?.lat), lon = Number(s.coords?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    out[s.id] = [lat, lon, nomRegion(s.name) || s.id];
  }
  return out;
}

export function texteModule(positions) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-spot-positions.mjs depuis data/catalog.json : ne pas modifier à la main.\n` +
    `// Spot du catalogue -> [lat, lon, nom affiché] (données publiques du catalogue).\n` +
    `export default ${JSON.stringify(positions)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const catalogue = JSON.parse(readFileSync(join(racine, 'data', 'catalog.json'), 'utf8'));
  const positions = construirePositions(catalogue);
  writeFileSync(join(ici, '..', 'src', 'spots-positions.js'), texteModule(positions));
  console.log(`${Object.keys(positions).length} spots écrits dans src/spots-positions.js`);
}
