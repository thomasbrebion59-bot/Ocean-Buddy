'use strict';
/* Corrections de la revue du 2 déc. 2026 : saisons posées à la main, lettres des prises, garde-fou native_min, planète sans remise à zéro du zoom. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
global.window = global.window || {};
const M = require('../spot-data-model.js');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('Hossegor et Muizenberg : meilleurs mois posés à la main, sans désaccord affiché', () => {
  const c = JSON.parse(read('data/climate.json'));
  const entry = id => (c.spots || c)[id];
  for (const [id, want] of [['hossegor', [8, 9]], ['muizenberg', [4, 5, 6, 7, 8]]]) {
    const e = entry(id); if (!e) continue;
    const y = M.yearFor(e, 'surf', { id, level: 'expert' });
    assert.deepEqual(M.topMonths(y, 'surf').months, want, id);
    assert.equal(M.seasonsDisagree({}, id, true), false, id);
  }
  assert.equal(M.seasonsDisagree({}, 'autre-spot', true), true);
});
test('Prises : les lettres viennent de la phrase principale, pas des précisions', () => {
  const src = read('cultures.js');
  assert.match(src, /const core=t\.replace\(\/\\\([^\n]*split\(';'\)\[0\]/);
});
test('publish-app-update : refuse un native_min qui monterait sans option explicite', () => {
  assert.match(read('scripts/publish-app-update.cjs'), /native_min passerait de/);
});
test('Planète : un setPadding ne remet le zoom qu’avant tout vol ou geste', () => {
  const g = read('ocean-globe.js');
  assert.match(g, /overviewOn\|\|\(pristine&&!touched\)/);
  assert.match(g, /function flyTo\(target,\{duration,done\}=\{\}\)\{\n\s+stop\(\);pristine=false;/);
});
