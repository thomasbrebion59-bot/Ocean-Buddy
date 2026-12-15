const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../trip-model.js');
const S = require('../spot-data-model.js');
const { build, OUT } = require('../scripts/build-season-levels.cjs');
const root = path.join(__dirname, '..');

const table = (() => { const w = {}; vm.runInNewContext(fs.readFileSync(OUT, 'utf8'), { window: w }); return w.OCEAN_SEASON_LEVELS; })();
const catalog = (() => { const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(root, 'catalog-runtime.js'), 'utf8'), box); return box.window.OCEAN_CATALOG; })();
const climate = JSON.parse(fs.readFileSync(path.join(root, 'data/climate.json'), 'utf8')).spots;

test('la table des saisons est à jour (node scripts/build-season-levels.cjs)', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), build());
});
test('la table dit la même chose que le modèle des fiches, pour chaque spot et chaque sport', () => {
  let checked = 0;
  for (const s of catalog) {
    const c = climate[s.id];
    for (const act of new Set(s.sports || [])) {
      const e = M.seasonEntry(table, s.id, act);
      if (!c) { assert.equal(e, null, s.id); continue; }
      const y = S.yearFor(c, act, s);
      if (e && e.unseen) { assert.ok(y.every(v => v == null), `${s.id} ${act} : vent non vu mais noté`); continue; }
      if (!y.some(v => v != null)) { assert.equal(e, null, `${s.id} ${act}`); continue; }
      assert.deepEqual(e.levels, y.map(v => S.level(v)), `${s.id} ${act} : niveaux`);
      assert.deepEqual(e.best, S.topMonths(y, act).months, `${s.id} ${act} : meilleurs mois`);
      checked++;
    }
  }
  assert.ok(checked > 1500, `seulement ${checked} couples spot et sport vérifiés`);
});
test('une entrée inconnue, malformée ou héritée du prototype ne rend rien', () => {
  assert.equal(M.seasonEntry(table, 'nexistepas', 'surf'), null);
  assert.equal(M.seasonEntry(table, 'constructor', 'surf'), null);
  assert.equal(M.seasonEntry({ a: { surf: ['333', 1] } }, 'a', 'surf'), null);
  assert.equal(M.seasonEntry(null, 'a', 'surf'), null);
  assert.deepEqual(M.seasonEntry({ a: { kitesurf: 'u' } }, 'a', 'kitesurf'), { levels: Array(12).fill(null), best: [], unseen: true });
});
test('le sport lu est le sport voulu, sinon le premier sport noté du spot', () => {
  const t = { a: { plongee: ['333333333333', 4095], snorkeling: ['223333333333', 4092] } };
  assert.equal(M.seasonPick(t, 'a', ['plongee', 'snorkeling'], 'snorkeling').sport, 'snorkeling');
  assert.equal(M.seasonPick(t, 'a', ['surf', 'snorkeling'], 'surf').sport, 'snorkeling');
  assert.equal(M.seasonPick(t, 'b', ['surf'], 'surf'), null);
});
test('mois d’une étape : sa date, sinon le départ, sinon rien', () => {
  const t = M.create({ start: '2027-02-10', end: '2027-03-05' }, ['anchorpoint']);
  assert.equal(M.stepMonth(t, t.steps[0]), 1);
  assert.equal(M.stepMonth(t, { ...t.steps[0], date: '2027-03-01' }), 2);
  assert.equal(M.stepMonth(M.create({}, ['anchorpoint']), {}), null);
});
test('saison d’un voyage : les mois où le plus d’étapes sont au mieux en même temps', () => {
  const e = (levels, best) => ({ levels: [...levels].map(Number), best, unseen: false });
  const winter = e('333000000033', [0, 1, 2, 10, 11]), spring = e('003330000000', [2, 3, 4]);
  const both = M.tripSeason([winter, spring, null, { levels: Array(12).fill(null), best: [], unseen: true }]);
  assert.equal(both.rated, 2);
  assert.deepEqual(both.window, [2]);
  assert.equal(both.all, true);
  assert.equal(both.months[6].low, 2);
  const apart = M.tripSeason([winter, e('000003330000', [5, 6, 7])]);
  assert.equal(apart.all, false);
  assert.equal(apart.max, 1);
  assert.deepEqual(M.tripSeason([]).window, []);
});
test('idée « Surf d’hiver au Maroc » : les trois étapes sont au mieux en même temps de novembre à février au moins', () => {
  const entries = ['anchorpoint', 'tamraght', 'mirleft'].map(id => M.seasonEntry(table, id, 'surf'));
  const season = M.tripSeason(entries);
  assert.equal(season.rated, 3);
  assert.equal(season.all, true);
  for (const m of [10, 11, 0, 1]) assert.ok(season.window.includes(m), `mois ${m}`);
});
test('préparation : le plan pèse 60 %, la liste 40 %, et la suite à faire suit l’ordre d’un voyage', () => {
  let t = M.create({}, []);
  assert.deepEqual([M.readiness(t).pct, M.readiness(t).next], [0, 'steps']);
  t = M.addStep(t, 'biarritz', ['biarritz']);
  assert.deepEqual([M.readiness(t).pct, M.readiness(t).next], [15, 'dates']);
  t = M.edit(t, { start: '2027-06-01', end: '2027-06-08' });
  assert.equal(M.readiness(t).next, 'stay');
  t = M.editStep(t, t.steps[0].id, { accommodation: 'Chez Maia' });
  assert.equal(M.readiness(t).next, 'transport');
  t = M.edit(t, { transport: 'Train' });
  assert.deepEqual([M.readiness(t).pct, M.readiness(t).next], [60, 'checklist']);
  t = { ...t, checklist: t.checklist.map(c => ({ ...c, done: true })) };
  assert.deepEqual([M.readiness(t).pct, M.readiness(t).next], [100, null]);
  assert.equal(M.readiness({ ...t, checklist: [] }).pct, 100);
});
test('ordre le plus court : le départ reste en tête, le trajet ne s’allonge jamais', () => {
  const p = (id, lat, lon) => ({ id, lat, lon });
  const zig = [p('a', 0, 0), p('b', 0, 3), p('c', 0, 1), p('d', 0, 2)];
  const r = M.shortestOrder(zig);
  assert.deepEqual(r.order, ['a', 'c', 'd', 'b']);
  assert.ok(r.after < r.before && Math.abs(r.saved - (r.before - r.after)) < 1e-9 && r.changed);
  const straight = M.shortestOrder([p('a', 0, 0), p('b', 0, 1), p('c', 0, 2)]);
  assert.equal(straight.changed, false);
  assert.equal(straight.saved, 0);
  assert.equal(M.shortestOrder([p('a', 0, 0), p('b', 0, 1)]), null);
  assert.equal(M.shortestOrder([p('a', 0, 0), null, p('c', 0, 2)]), null);
  /* Douze étapes (au-delà des permutations) : jamais plus long que l’ordre de départ, mêmes étapes, même départ. */
  const many = Array.from({ length: 12 }, (_, i) => p('s' + i, (i * 37) % 11, (i * 53) % 13));
  const big = M.shortestOrder(many);
  assert.equal(big.order[0], 's0');
  assert.deepEqual(big.order.slice().sort(), many.map(x => x.id).sort());
  assert.ok(big.after <= big.before + 1e-9);
});
test('réordonner garde les étapes et leurs notes ; un ordre incomplet ne change rien', () => {
  let t = M.create({}, ['biarritz', 'anglet', 'hossegor']);
  t = M.editStep(t, t.steps[2].id, { notes: 'marée basse' });
  const ids = t.steps.map(s => s.id);
  const next = M.reorder(t, [ids[0], ids[2], ids[1]]);
  assert.deepEqual(next.steps.map(s => s.spotId), ['biarritz', 'hossegor', 'anglet']);
  assert.equal(next.steps[1].notes, 'marée basse');
  assert.equal(M.reorder(t, [ids[0], ids[1]]), t);
  assert.equal(M.reorder(t, [ids[0], ids[1], 'x']), t);
});
test('voyage d’exemple : le drapeau survit à l’enregistrement, et lui seul', () => {
  const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const ex = M.create({ name: 'Exemple' }, ['biarritz'], { example: true }), mine = M.create({ name: 'Le mien' }, ['biarritz']);
  assert.equal(ex.example, true);
  assert.equal('example' in mine, false);
  M.save(storage, [ex, mine, { ...mine, id: 'x', example: 'oui' }]);
  const back = M.load(storage, ['biarritz']);
  assert.deepEqual(back.map(t => t.example), [true, undefined, undefined]);
});
test('ordre plus court : parmi les plus courts, les spots voisins restent ensemble', () => {
  /* Mirleft, Anchor Point, Legzira, Tamraght, Dakhla, Tarifa (positions arrondies) : Tamraght et Anchor Point sont à 6 km. */
  const pts = [['mirleft', 29.58, -10.03], ['anchor', 30.54, -9.71], ['legzira', 29.44, -10.12], ['tamraght', 30.51, -9.68], ['dakhla', 23.7, -15.93], ['tarifa', 36.01, -5.6]].map(([id, lat, lon]) => ({ id, lat, lon }));
  const r = M.shortestOrder(pts), at = id => r.order.indexOf(id);
  assert.equal(r.order[0], 'mirleft');
  assert.equal(Math.abs(at('anchor') - at('tamraght')), 1, r.order.join(' > '));
  assert.equal(at('legzira'), 1, 'Legzira est à 15 km du départ : ' + r.order.join(' > '));
  assert.ok(r.after <= M.shortestOrder(pts.slice().reverse().reverse()).after + 1e-9);
  assert.ok(r.after < r.before);
});
test('lien de partage : aller-retour fidèle, dates seulement si on les demande, rien de privé', () => {
  const ids = ['biarritz', 'anglet', 'hossegor'];
  let t = M.create({ name: 'Été à la côte « basque » & co', destination: 'Pays basque, España', start: '2027-07-03', end: '2027-07-17' }, ids);
  t = M.edit(t, { notes: 'code de la porte 4521', accommodation: 'Chez Maia, 12 rue du Port', transport: 'Vol AF123', budget: '900' });
  t = M.editStep(t, t.steps[0].id, { notes: 'privé', accommodation: 'privé aussi' });
  const plain = M.shareCode(t), dated = M.shareCode(t, { dates: true });
  assert.match(plain, /^[\w-]+$/);
  const back = M.fromShareCode(plain, ids);
  assert.deepEqual(back, { name: t.name, destination: t.destination, start: '', end: '', spotIds: ids, missing: 0 });
  assert.deepEqual([M.fromShareCode(dated, ids).start, M.fromShareCode(dated, ids).end], ['2027-07-03', '2027-07-17']);
  const clear = Buffer.from(dated.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  for (const secret of ['4521', 'Maia', 'AF123', '900', 'privé']) assert.ok(!clear.includes(secret), 'le lien contient ' + secret);
  assert.deepEqual(Object.keys(JSON.parse(clear)).sort(), ['a', 'b', 'd', 'n', 's', 'v']);
});
test('lien de partage : un lien abîmé, étranger ou trop long est refusé ; les spots inconnus sont laissés de côté', () => {
  const ids = ['biarritz', 'anglet'], enc = o => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  for (const code of ['', 'abc', '!!!!!!!!!!!!', enc({ v: 2, n: 'x', s: ['biarritz'] }), enc({ v: 1, n: 'x', s: 'biarritz' }), enc({ v: 1, n: 'x', s: ['inconnu'] }), enc([1, 2, 3]), 'A'.repeat(5000), enc({ v: 1, n: 'x', s: Array(31).fill('biarritz') })])
    assert.throws(() => M.fromShareCode(code, ids), /ne peut pas être lu/, String(code).slice(0, 20));
  const mixed = M.fromShareCode(enc({ v: 1, n: '<img src=x onerror=1>', d: 42, s: ['biarritz', 'nouveau-spot', 7, 'anglet'], a: '2027-13-40', b: '2027-01-01' }), ids);
  assert.deepEqual(mixed, { name: '<img src=x onerror=1>', destination: '', start: '', end: '', spotIds: ids, missing: 2 });
  assert.equal(M.fromShareCode(enc({ v: 1, s: ['biarritz'] }), ids).name, 'Voyage partagé');
  assert.throws(() => M.shareCode(M.create({ name: 'vide' })), /entre 1 et 30/);
});
/* Carte « Quand partir » (trips.js) : la phrase de tête et le verdict, avec la vraie table. tr écrit le gabarit tel quel ;
   period et monthName rendent des repères lisibles. */
test('carte « Quand partir » : jamais « au mieux . », singulier quand une seule étape est notée, « ton étape » pour une étape seule', () => {
  const { load } = require('./src-extract.cjs');
  const fill = (k, ...v) => v.reduce((s, x, i) => s.split('{' + i + '}').join(String(x)), k);
  const ctx = load('trips.js', ['seasonLead', 'seasonVerdict'], { tr: fill, period: w => w.length ? 'de ' + w.join('-') : '', monthName: m => 'mois' + m });
  const pick = (id, sport) => M.seasonEntry(table, id, sport);
  /* Une étape dont tous les mois sont « peu favorable » : aucun meilleur mois. */
  const flat = Object.keys(table).map(id => Object.keys(table[id]).map(a => [id, a])).flat().find(([id, a]) => Array.isArray(table[id][a]) && table[id][a][1] === 0 && /^0+$/.test(table[id][a][0]));
  assert.ok(flat, 'la table a des entrées sans meilleur mois');
  const none = M.tripSeason([pick(...flat)]);
  assert.deepEqual([none.rated, none.max, none.window.length], [1, 0, 0]);
  assert.equal(ctx.seasonLead(none, 1), 'Pas de meilleure période connue pour cette étape.');
  assert.equal(ctx.seasonLead(none, 2), '', 'plusieurs étapes : rien plutôt qu’une phrase vide');
  assert.equal(ctx.seasonVerdict(none, 1, 6), '', 'pas de verdict sans meilleure période');
  for (const n of [1, 2, 3]) assert.doesNotMatch(ctx.seasonLead(none, n), /au mieux \./);
  /* Une seule étape notée parmi plusieurs (l’autre n’a pas de moyennes). */
  const surf = pick('anchorpoint', 'surf'), one = M.tripSeason([surf, null]);
  assert.deepEqual([one.rated, one.all], [1, true]);
  assert.match(ctx.seasonLead(one, 2), /^Une seule étape a des moyennes : elle est au mieux de [\d-]+\.$/);
  assert.match(ctx.seasonLead(one, 1), /^Ton étape est au mieux de [\d-]+\.$/);
  for (const n of [2, 3]) assert.doesNotMatch(ctx.seasonLead(one, n), /Les 1 étapes/);
  const inSeason = surf.best[0], off = [...Array(12).keys()].find(m => !surf.best.includes(m));
  assert.equal(ctx.seasonVerdict(one, 1, inSeason), `En mois${inSeason}, ton étape est dans sa meilleure période.`);
  assert.equal(ctx.seasonVerdict(one, 3, inSeason), `En mois${inSeason}, l’étape qui a des moyennes est dans sa meilleure période.`);
  assert.equal(ctx.seasonVerdict(one, 3, off), `En mois${off}, l’étape qui a des moyennes n’est pas dans sa meilleure période.`);
  assert.equal(ctx.seasonVerdict(one, 1, null), '');
  /* Plusieurs étapes notées : le pluriel, inchangé. */
  const three = M.tripSeason(['anchorpoint', 'tamraght', 'mirleft'].map(id => pick(id, 'surf')));
  assert.match(ctx.seasonLead(three, 3), /^Tes 3 étapes sont au mieux de [\d-]+\.$/);
  assert.match(ctx.seasonLead(three, 4), /^Les 3 étapes notées sont au mieux/);
});
