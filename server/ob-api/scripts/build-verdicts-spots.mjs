// Produit server/ob-api/src/verdicts-spots.js depuis data/catalog.json et app.js : ce dont la route des verdicts
// (src/verdicts.js, contrat VERDICTS-CONTRAT.md) a besoin pour juger chaque spot comme l'appareil le fait.
//   id -> [lat, lon, intérieur (1/0), activités, vent du catalogue, jauge de danger 0 à 4 ou null]
// - Activités : celles de spotSports (app.js), c'est-à-dire les ids connus de SPORTS, sans doublon, dans l'ordre du catalogue.
// - Intérieur : isInland (app.js), waterType « lake » ou « inland ».
// - Jauge de danger : dangerGauge (app.js), LE MÊME CODE, lu dans app.js et exécuté ici (aucune copie des règles).
//   null = non évalué (jamais « sans danger »).
// À relancer après chaque changement du catalogue ou du barème : node server/ob-api/scripts/build-verdicts-spots.mjs
// Le test tests/contrat-m4.test.mjs vérifie que le fichier produit correspond au catalogue.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..', '..', '..');

/** Extrait de app.js la liste des activités (SPORTS) et la fonction dangerGauge, sans rien recopier à la main. */
export function lireApp(texte) {
  const s0 = texte.indexOf('const SPORTS=[');
  const s1 = s0 >= 0 ? texte.indexOf('];', s0) : -1;
  if (s0 < 0 || s1 < 0) throw new Error('SPORTS introuvable dans app.js');
  const sports = [...texte.slice(s0, s1).matchAll(/\bid:'([a-z_]+)'/g)].map((m) => m[1]);
  const g0 = texte.indexOf('var DANGER_GAUGE=[');
  const g1 = texte.indexOf('window.dangerGauge=dangerGauge;', g0);
  if (g0 < 0 || g1 < 0) throw new Error('dangerGauge introuvable dans app.js');
  // eslint-disable-next-line no-new-func
  const dangerGauge = new Function(`${texte.slice(g0, g1)}\nreturn dangerGauge;`)();
  return { sports, dangerGauge };
}

export function construireSpots(catalogue, { sports, dangerGauge }) {
  const connus = new Set(sports);
  const out = {};
  for (const s of [...catalogue].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (!s || typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,79}$/.test(s.id)) continue;
    const c = s.coords || {};
    const lat = Number(c.lat), lon = Number(c.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const acts = Array.isArray(s.sports) ? s.sports.filter((id, i, all) => connus.has(id) && all.indexOf(id) === i) : [];
    if (!acts.length) continue;
    let g = null;
    try { const n = dangerGauge(s).n; g = Number.isFinite(n) ? Math.max(0, Math.min(4, Math.round(n))) : null; } catch { g = null; }
    const inland = ['lake', 'inland'].includes(s.waterType) ? 1 : 0;
    out[s.id] = [lat, lon, inland, acts, typeof s.wind === 'string' ? s.wind : null, g];
  }
  return out;
}

export function texteModule(spots) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-verdicts-spots.mjs depuis data/catalog.json et app.js : ne pas modifier à la main.\n` +
    `// Spot -> [lat, lon, intérieur 1/0, activités, vent du catalogue, jauge de danger 0 à 4 ou null] (données publiques du catalogue).\n` +
    `export default ${JSON.stringify(spots)};\n`;
}

export function lireDonnees() {
  return {
    catalogue: JSON.parse(readFileSync(join(racine, 'data', 'catalog.json'), 'utf8')),
    app: lireApp(readFileSync(join(racine, 'app.js'), 'utf8')),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { catalogue, app } = lireDonnees();
  const spots = construireSpots(catalogue, app);
  writeFileSync(join(ici, '..', 'src', 'verdicts-spots.js'), texteModule(spots));
  console.log(`${Object.keys(spots).length} spots écrits dans src/verdicts-spots.js`);
}
