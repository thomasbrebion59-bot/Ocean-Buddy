// Produit server/ob-api/src/spots-retours.js depuis data/catalog.json : la liste des spots qui acceptent des retours
// et leur jauge de danger (0 à 4), en LECTURE SEULE. Le Worker ne modifie jamais cette jauge : il s'en sert seulement pour
// ajouter de la prudence (conseil « qui minimise » refusé sur un spot à 3 ou 4, signalement « conseil dangereux »).
// À relancer après chaque changement du catalogue : node server/ob-api/scripts/build-spot-ids.mjs
// Le test tests/ob-api-retours.test.mjs vérifie que le fichier produit correspond au catalogue.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..', '..', '..');

export function construireSpots(catalogue) {
  const out = {};
  for (const s of [...catalogue].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,79}$/.test(s.id)) continue;
    const d = Number.isInteger(s.danger) ? Math.min(4, Math.max(0, s.danger)) : 4; // inconnu = le plus prudent
    out[s.id] = d;
  }
  return out;
}

export function texteModule(spots) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-spot-ids.mjs depuis data/catalog.json : ne pas modifier à la main.\n` +
    `// Spot du catalogue -> jauge de danger (0 à 4), lue seulement pour ajouter de la prudence.\n` +
    `export default ${JSON.stringify(spots)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const catalogue = JSON.parse(readFileSync(join(racine, 'data', 'catalog.json'), 'utf8'));
  const spots = construireSpots(catalogue);
  writeFileSync(join(ici, '..', 'src', 'spots-retours.js'), texteModule(spots));
  console.log(`${Object.keys(spots).length} spots écrits dans src/spots-retours.js`);
}
