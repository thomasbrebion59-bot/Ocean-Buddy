'use strict';
/* Saisons posées à la main du 2 déc. 2026 (Corée du Sud, Chine, Vietnam, Cap-Vert), d'après la vérité sourcée et relue
   (orga-docs/prochaine-version/saisons-calibrage/c1/verite-*.relu.json). */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
global.window = global.window || {};
const M = require('../spot-data-model.js');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const climate = (c => c.spots || c)(JSON.parse(read('data/climate.json')));
const catalog = JSON.parse(read('data/catalog.json'));
const spot = id => { const s = catalog.find(x => x.id === id); assert.ok(s, id); return s; };

/* [id, activité, meilleurs mois, mois à éviter, mois creux] */
const WANT = [
  ['jukdo', 'surf', [5, 6, 7], [], [10, 11, 0, 1, 2]],
  ['riyuebay', 'surf', [0, 1, 2, 9, 10, 11], [], [8]],
  ['mykhe', 'surf', [0, 1, 2], [], [4, 5, 6, 7]],
  ['mykhe', 'baignade', [4, 5, 6, 7], [9, 10], [0, 8, 11]],
  ['honmun', 'snorkeling', [3, 4, 5, 6, 7], [10, 11], [0, 8, 9]],
  ['honmun', 'plongee', [2, 3, 4, 5], [10, 11], [0, 8, 9]],
  ['phuquoc', 'snorkeling', [0, 1, 2, 3, 10, 11], [5, 6, 7, 8], [9]],
  ['phuquoc', 'plongee', [0, 1, 2, 3, 10, 11], [5, 6, 7, 8], [9]],
  ['condao', 'plongee', [2, 3, 4, 5, 6, 7, 8], [], [0, 1, 9, 10, 11]],
  ['condao', 'snorkeling', [2, 3], [], [9, 10, 11]],
  ['lanha', 'kayak', [2, 3, 9, 10], [], [4, 5, 6, 7, 8]],
  ['lanha', 'baignade', [4, 5, 6, 7, 8], [], [11, 0, 1, 2]],
  ['pontapreta', 'surf', [0, 1, 2, 11], []],
  ['pontapreta', 'windsurf', [0, 1, 2, 3, 11], []],
  ['salkite', 'kitesurf', [0, 1, 2, 3, 11], []],
  ['salkite', 'windsurf', [0, 1, 2, 3, 11], []],
  ['boavista', 'kitesurf', [0, 1, 2, 3, 11], []],
  ['boavista', 'windsurf', [0, 1, 2, 3, 11], []],
  ['baiadasgatas', 'kitesurf', [0, 1, 2, 3, 11], [], [6, 7, 8, 9]]
];

test('Calendrier et « Quand partir ? » nomment les mêmes meilleurs mois, ceux des sources', () => {
  for (const [id, act, top] of WANT) {
    const y = M.yearFor(climate[id], act, spot(id));
    assert.deepEqual(M.topMonths(y, act).months, top, `${id} ${act} : calendrier`);
    assert.equal(M.topMonths(y, act).level, 3, `${id} ${act} : niveau top`);
    assert.deepEqual(M.best(y).months, top, `${id} ${act} : Quand partir ?`);
  }
});

test('Mois déconseillés par les sources : « peu favorable » ; mois creux : au plus « possible » ; autres mois au plus « bon »', () => {
  for (const [id, act, top, avoid, low = []] of WANT) {
    const y = M.yearFor(climate[id], act, spot(id));
    for (const m of avoid) assert.equal(M.level(y[m]), 0, `${id} ${act} mois ${m}`);
    for (const m of low) assert.ok(y[m] == null || M.level(y[m]) <= 1, `${id} ${act} mois creux ${m}`);
    y.forEach((v, m) => { if (!top.includes(m) && v != null) assert.ok(M.level(v) <= 2, `${id} ${act} mois ${m}`); });
  }
});

test('Pas de saison posée sans vérité solide : Munseom, baignades de Boa Vista et de Baía das Gatas, vent de Mũi Né', () => {
  const y = M.year(climate.munseom, 'plongee', 'intermediaire');
  assert.deepEqual(M.yearFor(climate.munseom, 'plongee', spot('munseom')), y);
  for (const id of ['boavista', 'baiadasgatas']) assert.deepEqual(M.yearFor(climate[id], 'baignade', spot(id)), M.year(climate[id], 'baignade', spot(id).level), id);
  assert.ok(M.yearFor(climate.muine, 'kitesurf', spot('muine')).every(v => v == null), 'Mũi Né reste « vent local »');
});

test('Hossegor et Muizenberg gardent leurs mois', () => {
  assert.deepEqual(M.topMonths(M.yearFor(climate.hossegor, 'surf', spot('hossegor')), 'surf').months, [8, 9]);
  assert.deepEqual(M.topMonths(M.yearFor(climate.muizenberg, 'surf', spot('muizenberg')), 'surf').months, [4, 5, 6, 7, 8]);
});

test('Jukdo et baie de Riyue : le carnet dit les mêmes mois que le calendrier, et seasons.json suit la fiche', () => {
  const { months } = require('../scripts/build-seasons.cjs');
  const g = JSON.parse(read('data/spot-guides.json')).spots.jukdo;
  assert.deepEqual(months(g.season), [5, 6, 7]);
  for (const f of ['data/spot-guides.en.json', 'data/spot-guides.es.json']) assert.doesNotMatch(JSON.parse(read(f)).spots.jukdo.season, /October|octubre/, f);
  const seasons = JSON.parse(read('data/seasons.json'));
  assert.deepEqual(seasons.jukdo, [5, 6, 7]);
  assert.deepEqual(seasons.phuquoc, [0, 1, 2, 3, 10, 11]);
  /* Baie de Riyue : le carnet dit octobre à mars, comme les sources et le calendrier. */
  assert.deepEqual(months(JSON.parse(read('data/spot-guides.json')).spots.riyuebay.season), [0, 1, 2, 9, 10, 11]);
  assert.deepEqual(seasons.riyuebay, [0, 1, 2, 9, 10, 11]);
  assert.match(read('scripts/build-seasons-prudent.cjs'), /M\.best\(M\.yearFor\(climate,a,spot\)\)/);
});

test('Note « carnets et moyennes ne s’accordent pas » : gardée quand seul le vent est posé à la main', () => {
  const seasons = JSON.parse(read('data/seasons.json')), g = JSON.parse(read('data/spot-guides.json')).spots;
  assert.equal(M.seasonsDisagree(seasons, 'baiadasgatas', g.baiadasgatas.season), true);
  assert.equal(M.seasonsDisagree(seasons, 'muizenberg', g.muizenberg.season), false);
  assert.equal(M.seasonsDisagree(seasons, 'jukdo', g.jukdo.season), false);
});
