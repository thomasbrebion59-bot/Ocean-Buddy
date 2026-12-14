#!/usr/bin/env node
/*
 * Table légère des saisons : pour chaque spot et chacun de ses sports, le niveau des douze mois et les meilleurs mois,
 * calculés avec le modèle des fiches (spot-data-model.js : yearFor, level, topMonths). Une fiche et un voyage ne peuvent
 * donc pas dire deux choses différentes. L’onglet Voyages la charge à la demande (trips.js), sans lire les 965 Ko des
 * normales complètes.
 *
 *   node scripts/build-season-levels.cjs           écrit assets/data/spot-saisons.js
 *   node scripts/build-season-levels.cjs --check   échoue si le fichier n’est plus à jour
 *
 * À relancer après tout changement de data/climate.json, du catalogue ou du modèle (tests/season-levels.test.js le rappelle).
 * Forme : { id: { sport: ["332211001233", 3075] } } : douze chiffres de 0 (peu favorable) à 3 (top), « - » sans relevé ;
 * puis les meilleurs mois en masque de bits (bit 0 = janvier). « u » : sport de vent que nos moyennes ne voient pas.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets/data/spot-saisons.js');
const HEAD = '/* Généré par scripts/build-season-levels.cjs. Niveaux de saison par spot et par sport (0 à 3, « - » sans relevé) et meilleurs mois en masque de bits. */\n';
const WIND = ['kitesurf', 'windsurf', 'wingfoil'];

function catalog() {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'catalog-runtime.js'), 'utf8'), box);
  return box.window.OCEAN_CATALOG;
}

function build() {
  const M = require(path.join(ROOT, 'spot-data-model.js'));
  const climate = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/climate.json'), 'utf8')).spots;
  const out = {};
  for (const s of catalog().slice().sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const c = climate[s.id];
    if (!c) continue;
    const entry = {};
    for (const act of [...new Set(s.sports || [])]) {
      const kiteMax = (M.month(c, 0) || {}).kiteMax;
      if (WIND.includes(act) && kiteMax != null && kiteMax <= M.WIND_SEEN) { entry[act] = 'u'; continue; }
      const y = M.yearFor(c, act, s);
      if (!y.some(v => v != null)) continue;
      const levels = y.map(v => { const L = M.level(v); return L == null ? '-' : String(L); }).join('');
      const mask = M.topMonths(y, act).months.reduce((bits, m) => bits | (1 << m), 0);
      entry[act] = [levels, mask];
    }
    if (Object.keys(entry).length) out[s.id] = entry;
  }
  return HEAD + 'window.OCEAN_SEASON_LEVELS=' + JSON.stringify(out) + ';\n';
}

if (require.main === module) {
  const text = build();
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (now !== text) { console.error('assets/data/spot-saisons.js n’est plus à jour : relance node scripts/build-season-levels.cjs'); process.exit(1); }
    console.log('Table des saisons à jour.');
  } else {
    fs.writeFileSync(OUT, text);
    const n = Object.keys(JSON.parse(text.slice(text.indexOf('=') + 1, -2))).length;
    console.log(`Table des saisons : ${n} spots, ${(text.length / 1024).toFixed(0)} Ko.`);
  }
}
module.exports = { build, OUT };
