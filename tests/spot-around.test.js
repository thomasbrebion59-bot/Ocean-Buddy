/* « Autour d’ici » (13 décembre 2026) : les spots voisins en bas de l’onglet « Le coin » d’une fiche (spot-around.js). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require(path.join(root, 'spot-around.js'));
const catalog = JSON.parse(read('data/catalog.json'));
const byId = Object.fromEntries(catalog.map(s => [s.id, s]));
const spot = (id, lat, lon, o) => ({ id, name: id, coords: { lat, lon }, sports: ['surf'], country: 'France', ...o });

test('distance du grand cercle : Paris – Londres environ 344 km, un point avec lui-même 0 km', () => {
  const paris = { lat: 48.8566, lon: 2.3522 }, londres = { lat: 51.5074, lon: -0.1278 };
  assert.ok(Math.abs(M.km(paris, londres) - 344) < 3, String(M.km(paris, londres)));
  assert.equal(M.km(paris, paris), 0);
  /* Antipodes : pas de NaN (arrondi au-delà de 1 dans l’arc sinus). */
  assert.ok(Number.isFinite(M.km({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })));
});

test('voisins : du plus proche au plus loin, jamais le spot lui-même, jamais un spot ajouté à la main', () => {
  const here = spot('ici', 43.5, -1.5);
  const list = [here, spot('loin', 45.4, -1.2), spot('proche', 43.6, -1.5), spot('moyen', 44.2, -1.3), spot('perso', 43.51, -1.5, { custom: true })];
  const r = M.around(here, list);
  assert.equal(r.kind, 'near');
  assert.deepEqual(r.list.map(x => x.s.id), ['proche', 'moyen', 'loin']);
  assert.ok(r.list.every((x, i, a) => !i || a[i - 1].km <= x.km));
});

test('rayon de 300 km et huit cartes au plus', () => {
  assert.equal(M.RADIUS, 300); assert.equal(M.MAX, 8);
  const here = spot('ici', 0, 0), many = [here];
  for (let i = 1; i <= 12; i++) many.push(spot('v' + i, 0, i * 0.2));
  many.push(spot('horsRayon', 0, 5, { country: 'Ailleurs' }));
  const r = M.around(here, many);
  assert.equal(r.list.length, 8);
  assert.equal(r.list.some(x => x.s.id === 'horsRayon'), false);
});

test('un sport choisi : seulement les voisins où il se pratique, s’il y en a au moins deux', () => {
  const here = spot('ici', 0, 0);
  const list = [here, spot('surf1', 0, 0.1), spot('plongee1', 0, 0.2, { sports: ['plongee'] }), spot('plongee2', 0, 0.3, { sports: ['plongee', 'snorkeling'] }), spot('surf2', 0, 0.4)];
  const dive = M.around(here, list, { sport: 'plongee' });
  assert.equal(dive.sport, 'plongee');
  assert.deepEqual(dive.list.map(x => x.s.id), ['plongee1', 'plongee2']);
  /* Un seul voisin pour ce sport : on montre tous les voisins plutôt qu’une rangée d’une carte. */
  const kite = M.around(here, list.concat(spot('kite1', 0, 0.5, { sports: ['kitesurf'] })), { sport: 'kitesurf' });
  assert.equal(kite.sport, null);
  assert.equal(kite.list.length, 5);
});

test('spot isolé : repli sur le même pays, avec les distances ; rien du tout sans deux spots', () => {
  const here = spot('ici', -32, 115, { country: 'Australie' });
  const list = [here, spot('est', -33.9, 151.2, { country: 'Australie' }), spot('nord', -16.9, 145.8, { country: 'Australie' }), spot('voisinSeul', -31.9, 115.1, { country: 'Australie' })];
  /* Un seul voisin dans le rayon : pas assez pour « Autour d’ici », le pays prend le relais et garde ce voisin. */
  const r = M.around(here, list);
  assert.equal(r.kind, 'country');
  assert.deepEqual(r.list.map(x => x.s.id), ['voisinSeul', 'est', 'nord']);
  const alone = M.around(here, [here, spot('autrePays', 10, 10, { country: 'Ailleurs' })]);
  assert.deepEqual(alone, { kind: null, sport: null, list: [] });
  /* Sans coordonnées : rien, sans erreur. */
  assert.equal(M.around({ id: 'x', coords: null }, list).kind, null);
  assert.equal(M.around(null, list).kind, null);
});

test('distances écrites : mètres sous 1 km, une décimale sous 10 km, entier au-delà', () => {
  const fr = (n, d) => n.toFixed(d).replace('.', ',');
  assert.equal(M.label(0.04, fr), '100 m');
  assert.equal(M.label(0.84, fr), '800 m');
  assert.equal(M.label(1.62, fr), '1,6 km');
  assert.equal(M.label(9.04, fr), '9 km');
  assert.equal(M.label(9.7, fr), '9,7 km');
  assert.equal(M.label(14.4, fr), '14 km');
  assert.equal(M.label(1249.6, fr), '1250 km');
  assert.equal(M.label(3.44), '3.4 km');
});

test('sur le vrai catalogue : Uluwatu a Padang Padang pour premier voisin, et la plupart des fiches ont un bloc', () => {
  const r = M.around(byId.uluwatu, catalog);
  assert.equal(r.kind, 'near');
  assert.equal(r.list[0].s.id, 'padang');
  assert.ok(r.list[0].km < 5);
  const kinds = catalog.map(s => M.around(s, catalog).kind);
  const n = k => kinds.filter(x => x === k).length;
  assert.ok(n('near') >= catalog.length * 0.75, 'voisins : ' + n('near'));
  assert.ok(n(null) <= catalog.length * 0.08, 'sans bloc : ' + n(null));
  /* Aucune carte au-delà du rayon sous le titre « Autour d’ici ». */
  for (const s of catalog) { const a = M.around(s, catalog); if (a.kind === 'near') assert.ok(a.list.every(x => x.km <= M.RADIUS), s.id); }
});

test('fiche : le bloc est posé par openSpot, après les replis et avant « J’ai surfé ici »', () => {
  const app = read('app.js'), css = read('fiche.css'), html = read('index.html'), js = read('spot-around.js');
  assert.match(app, /try\{window\.OceanAround\?\.update\(s\);\}catch\(e\)\{console\.warn\('autour',e\);\}/);
  assert.match(css, /\.dcat\[data-cat="infos"\]\.field-overview>#spotAround\{order:60\}/);
  /* Entre « Comprendre le spot » (50, 51) et le bouton du carnet (95) : replis.css. */
  const replis = read('replis.css');
  assert.match(replis, /\.obf-head\[data-obf-group="reperes"\]\{order:50\}/);
  assert.match(replis, /#dLogBtn\{order:95\}/);
  const at = f => html.indexOf(`<script src="${f}`);
  assert.ok(at('spot-around.js') > 0);
  /* Un toucher ouvre la fiche voisine, lue depuis le haut. */
  assert.match(js, /openSpot\(b\.dataset\.aroundSpot\);/);
  assert.match(js, /w\.scrollTop = 0;/);
  /* Les noms propres et les distances ne passent pas par la traduction automatique. */
  assert.match(js, /<span class="sa-km" translate="no" data-no-i18n>/);
  assert.match(js, /<b translate="no" data-no-i18n>\$\{esc\(shortName\(s\)\)\}<\/b>/);
});

test('aucun classement, et les trois textes sont traduits', () => {
  const js = read('spot-around.js');
  const texts = ['Autour d’ici', 'Dans le même pays', 'Du plus proche au plus loin, à vol d’oiseau.'];
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  for (const t of texts) { assert.ok(js.includes(t), t); assert.ok(en[t], 'en : ' + t); assert.ok(es[t], 'es : ' + t); assert.doesNotMatch(t, /meilleur|\btop\b|classement/i); }
});
