'use strict';
/* Saisons de surf posées à la main du 15 déc. 2026 : une source lue par spot, citée dans HAND_SEASONS (spot-data-model.js).
   Cap Ferret, Cloud 9, Tofino, Huanchaco, Fistral, Taghazout : le carnet disait déjà ces mois. Sennen, Scheveningen, Thurso :
   carnet réécrit d'après la source (The Surf Atlas). */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
global.window = global.window || {};
const M = require('../spot-data-model.js');
const { months } = require('../scripts/build-seasons.cjs');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const climate = (c => c.spots || c)(JSON.parse(read('data/climate.json')));
const catalog = JSON.parse(read('data/catalog.json'));
const spot = id => { const s = catalog.find(x => x.id === id); assert.ok(s, id); return s; };

/* [id, meilleurs mois, mois creux] */
const WANT = [
  ['capferret', [8, 9, 10]],
  ['cloud9', [8, 9, 10]],
  ['tofino', [8, 9, 10]],
  ['huanchaco', [3, 4, 5, 6, 7, 8, 9]],
  ['fistral', [8, 9, 10]],
  ['taghazout', [0, 1, 2, 9, 10, 11], [5, 6, 7]],
  ['sennen', [5, 6, 7, 8]],
  ['scheveningen', [0, 1, 2, 10, 11], [5, 6, 7]],
  ['thurso', [0, 1, 2, 9, 10, 11]]
];

test('Surf : le calendrier et « Quand partir ? » nomment les mois des sources ; mois creux au plus « possible »', () => {
  for (const [id, top, low = []] of WANT) {
    const y = M.yearFor(climate[id], 'surf', spot(id));
    assert.deepEqual(M.topMonths(y, 'surf').months, top, `${id} : calendrier`);
    assert.deepEqual(M.best(y).months, top, `${id} : Quand partir ?`);
    for (const m of low) assert.ok(y[m] == null || M.level(y[m]) <= 1, `${id} mois creux ${m}`);
  }
});

test('Le carnet fr dit les mêmes mois, seasons.json garde le spot et la note de désaccord disparaît', () => {
  const g = JSON.parse(read('data/spot-guides.json')).spots, seasons = JSON.parse(read('data/seasons.json'));
  for (const [id, top] of WANT) {
    const carnet = months(g[id].season);
    assert.ok(carnet.length, `${id} : carnet sans mois lisible`);
    for (const m of carnet) assert.ok(top.includes(m), `${id} : le carnet annonce le mois ${m}`);
    assert.ok(Array.isArray(seasons[id]) && seasons[id].length, `${id} : seasons.json vide`);
    assert.equal(M.seasonsDisagree(seasons, id, g[id].season), false, id);
  }
  /* Les trois carnets réécrits nomment leur source, dans les trois langues. */
  for (const f of ['data/spot-guides.json', 'data/spot-guides.en.json', 'data/spot-guides.es.json'])
    for (const id of ['sennen', 'scheveningen', 'thurso']) assert.match(JSON.parse(read(f)).spots[id].season, /The Surf Atlas/, `${f} ${id}`);
});

test('Spots aux sources en conflit ou trop vagues : rien de posé à la main', () => {
  for (const id of ['capbreton', 'polzeath', 'perranporth', 'saintlunaire', 'rhossili', 'santabarbara', 'hendaye']) assert.equal(M.hasHand(id), false, id);
});
