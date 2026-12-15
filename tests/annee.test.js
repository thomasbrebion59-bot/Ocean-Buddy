/* « Ton année d’océan » : le calcul ne dit que ce que le carnet contient, et l’écran reste dans les règles de l’app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../annee-model.js');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const at = (y, m, d, h = 10) => new Date(y, m, d, h).getTime();
const NOW = at(2026, 11, 14, 12);
const SPOTS = [
  { id: 'anchorpoint', name: 'Anchor Point — Taghazout', country: 'Maroc', sports: ['surf'], coords: { lat: 30.545, lon: -9.725 } },
  { id: 'tamraght', name: 'Tamraght', country: 'Maroc', sports: ['surf'], coords: { lat: 30.51, lon: -9.68 } },
  { id: 'mirleft', name: 'Mirleft', country: 'Maroc', sports: ['surf'], coords: { lat: 29.58, lon: -10.04 } },
  { id: 'hossegor', name: 'Hossegor — La Gravière', country: 'France', sports: ['surf', 'bodyboard'], coords: { lat: 43.66, lon: -1.44 } },
  { id: 'tarifa', name: 'Tarifa', country: 'Espagne', sports: ['kitesurf', 'windsurf'], coords: { lat: 36.01, lon: -5.6 } },
  { id: 'lac', name: 'Lac sans pays', sports: ['paddle'] },
];
const S = (id, m, d, act = 'surf', extra = {}) => ({ spot: SPOTS.find(s => s.id === id).name.split(' — ')[0], date: 'x', act, ts: at(2026, m, d), id, ...extra });
const BOOK = [S('anchorpoint', 0, 12), S('anchorpoint', 0, 14), S('mirleft', 1, 3), S('anchorpoint', 1, 8), S('hossegor', 7, 3), S('hossegor', 7, 5), S('tarifa', 7, 16, 'kitesurf'), S('tarifa', 7, 16, 'kitesurf', { ts: at(2026, 7, 16, 17) })];
const stats = (over = {}) => M.stats({ year: 2026, now: NOW, sessions: BOOK, spots: SPOTS, ...over });

test('fenêtre d’affichage : du 10 décembre au 15 janvier, sur l’année qui s’achève', () => {
  assert.deepEqual(M.season(at(2026, 11, 9)), { open: false, year: 2026 });
  assert.deepEqual(M.season(at(2026, 11, 10)), { open: true, year: 2026 });
  assert.deepEqual(M.season(at(2026, 11, 31, 23)), { open: true, year: 2026 });
  assert.deepEqual(M.season(at(2027, 0, 15, 23)), { open: true, year: 2026 });
  assert.deepEqual(M.season(at(2027, 0, 16)), { open: false, year: 2026 });
  assert.equal(M.season(at(2026, 5, 1)).open, false);
});

test('le carnet de l’année : totaux, spots, pays, sports, mois, jours distincts', () => {
  const R = stats();
  assert.equal(R.total, 8);
  assert.equal(R.days, 7, 'deux sessions le même jour comptent pour un jour à l’eau');
  assert.deepEqual(R.places.map(p => [p.name, p.count]), [['Anchor Point', 3], ['Tarifa', 2], ['Hossegor', 2], ['Mirleft', 1]]);
  assert.deepEqual(R.countries, ['Maroc', 'Espagne', 'France']);
  assert.deepEqual(R.sports, [{ id: 'surf', count: 6 }, { id: 'kitesurf', count: 2 }]);
  assert.deepEqual(R.months, [2, 2, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0]);
  assert.deepEqual([R.bestMonth, R.bestCount, R.bestShared, R.activeMonths], [7, 4, false, 3]);
  assert.deepEqual(R.topSpot && [R.topSpot.id, R.topSpot.runs], ['anchorpoint', [[0, 1]]]);
  assert.equal(R.enough, true);
  assert.ok(R.days <= R.total && R.places.length <= R.total);
});

test('rien n’est inventé : sessions sans date complète, d’une autre année ou dans le futur ignorées ; spot inconnu compté sans pays', () => {
  const R = stats({ sessions: [...BOOK,
    { spot: 'Anchor Point', date: '3 mars', act: 'surf' },
    { spot: 'Anchor Point', date: '3 mars', act: 'surf', ts: 'hier', id: 'anchorpoint' },
    { spot: 'Mirleft', date: 'x', act: 'surf', ts: at(2025, 11, 31), id: 'mirleft' },
    { spot: 'Mirleft', date: 'x', act: 'surf', ts: at(2026, 11, 30), id: 'mirleft' },
    { spot: 'Hossegor', date: 'x', act: 'surf', ts: at(2026, 8, 2) },
    { spot: 'Crique secrète', date: 'x', act: 'snorkeling', ts: at(2026, 8, 3), id: 'supprime' },
    null, 7, {}] });
  assert.equal(R.total, 10, 'seules deux sessions valables s’ajoutent');
  assert.equal(R.places.find(p => p.name === 'Hossegor').count, 3, 'une session sans identifiant retrouve son spot par le nom');
  assert.deepEqual(R.places.find(p => p.name === 'Crique secrète'), { id: null, name: 'Crique secrète', country: '', count: 1, months: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], dates: [at(2026, 8, 3)], runs: [[8, 8]], sport: 'snorkeling' });
  assert.deepEqual(R.countries, ['Maroc', 'France', 'Espagne']);
  assert.ok(!('eco' in R), 'les gestes pour l’océan n’ont pas d’année dans le carnet : ils n’entrent pas dans le bilan');
  const none = stats({ sessions: 'pas un tableau', trips: null });
  assert.deepEqual([none.total, none.enough, none.bestMonth, none.topSpot], [0, false, null, null]);
  assert.deepEqual(M.cards(none), []);
});

test('voyages de l’année : datés, commencés, ni exemple ni archive, avec une session notée entre leurs dates ; distance entre les étapes', () => {
  const step = id => ({ id: 's-' + id, spotId: id });
  const trips = [
    { id: 'a', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [step('anchorpoint'), step('tamraght'), step('mirleft')] },
    { id: 'b', name: 'Exemple', start: '2026-02-01', end: '2026-02-05', example: true, steps: [step('hossegor')] },
    { id: 'c', name: 'Archivé', start: '2026-03-01', end: '2026-03-05', archived: true, steps: [step('hossegor')] },
    { id: 'd', name: 'Sans date', start: '', end: '', steps: [step('hossegor')] },
    { id: 'e', name: 'L’an dernier', start: '2025-08-01', end: '2025-08-09', steps: [step('hossegor')] },
    { id: 'f', name: 'Pas encore parti', start: '2026-12-26', end: '2026-12-30', steps: [step('tarifa')] },
    { id: 'g', name: 'Spots retirés', start: '2026-04-01', end: '2026-04-03', steps: [step('disparu')] },
    { id: 'h', name: 'Week-end', start: '2026-08-15', end: '2026-08-16', steps: [step('tarifa'), step('lac')] },
    { id: 'i', name: 'Prévu, sans session notée', start: '2026-05-01', end: '2026-05-09', steps: [step('tarifa'), step('hossegor')] },
  ];
  const R = stats({ trips });
  assert.deepEqual(R.trips.map(t => [t.name, t.days, t.steps, t.km]), [['Maroc', 11, 3, 115], ['Week-end', 2, 2, null]]);
  assert.deepEqual([R.tripDays, R.tripKm], [13, 115]);
  /* Un voyage daté et commencé sans aucune session notée pendant ses dates : le carnet prouve un plan, pas un départ. */
  assert.ok(!R.trips.some(t => t.id === 'i'), 'un voyage sans session entre ses dates n’est pas compté');
  const planned = stats({ sessions: [], trips });
  assert.deepEqual([planned.trips, planned.tripDays, planned.tripKm, planned.enough], [[], 0, 0, false]);
  assert.deepEqual(M.cards(planned), [], 'des voyages sans aucune session : pas de bilan');
  const outside = stats({ sessions: [S('mirleft', 1, 3), S('hossegor', 5, 3), S('tarifa', 8, 16, 'kitesurf'), S('tarifa', 8, 17, 'kitesurf')], trips });
  assert.deepEqual(outside.trips, []); assert.ok(!M.cards(outside).includes('trips'), 'aucun voyage prouvé : pas de carte voyages');
  /* Les bornes comptent : une session le premier ou le dernier jour suffit ; la veille ou le lendemain, non. */
  const edge = (m, d, h) => stats({ sessions: [{ ...S('tarifa', m, d), ts: at(2026, m, d, h) }], trips: [trips[8]] }).trips.length;
  assert.deepEqual([edge(3, 30, 23), edge(4, 1, 0), edge(4, 9, 23), edge(4, 10, 0)], [0, 1, 1, 0]);
  const one = stats({ sessions: [S('tamraght', 0, 12)], trips });
  assert.equal(one.enough, true, 'un voyage avec une session suffit à ouvrir le bilan');
  assert.deepEqual(M.cards(one), ['cover', 'numbers', 'trips', 'share']);
  assert.deepEqual(M.cards(stats({ trips, favs: ['anchorpoint'], table: { anchorpoint: { surf: ['333322112233', 1] } } })), ['cover', 'numbers', 'sport', 'spot', 'month', 'trips', 'next', 'share']);
});

test('voyages : seuls les jours déjà vécus dans l’année comptent, et la distance d’un voyage en cours attend sa fin', () => {
  const step = id => ({ id: 's-' + id, spotId: id });
  const going = stats({ sessions: [...BOOK, S('anchorpoint', 11, 13)], trips: [{ id: 'a', name: 'En route', start: '2026-12-12', end: '2026-12-20', steps: [step('anchorpoint'), step('mirleft')] }] });
  assert.deepEqual(going.trips.map(t => [t.days, t.ongoing, t.km > 0]), [[3, true, true]], 'du 12 au 14 décembre : trois jours, pas neuf');
  assert.deepEqual([going.tripDays, going.tripKm], [3, 0]);
  const over = M.stats({ year: 2026, now: at(2027, 0, 8, 12), sessions: [...BOOK, S('anchorpoint', 11, 29)], spots: SPOTS, trips: [{ id: 'a', name: 'Réveillon', start: '2026-12-28', end: '2027-01-05', steps: [step('anchorpoint'), step('mirleft')] }] });
  assert.deepEqual(over.trips.map(t => [t.days, t.ongoing]), [[4, false]], 'du 28 au 31 décembre : les jours de janvier sont à l’année suivante');
  assert.ok(over.tripKm > 0, 'le voyage est fini : sa distance compte');
  assert.equal(stats({ trips: [{ id: 'a', name: 'Fini', start: '2026-01-10', end: '2026-01-20', steps: [step('tamraght')] }] }).trips[0].ongoing, false);
});

test('la suite : les favoris dans leur meilleure période le mois qui vient', () => {
  const table = { anchorpoint: { surf: ['333322112233', 0b111000000111] }, hossegor: { surf: ['112233332211', 0b001111110000], bodyboard: ['112233332211', 0b000000000001] }, tarifa: { kitesurf: ['------------', 'u'] } };
  const R = stats({ favs: ['anchorpoint', 'hossegor', 'tarifa', 'inconnu', 'mirleft'], table });
  assert.equal(R.nextMonth, 0);
  assert.deepEqual(R.next, [{ id: 'anchorpoint', sport: 'surf' }, { id: 'hossegor', sport: 'bodyboard' }]);
  assert.deepEqual(stats({ favs: ['anchorpoint'], table: null }).next, []);
  /* En janvier, la carte parle de janvier : le mois qu’on vit, pas février. */
  const jan = M.stats({ year: 2026, now: at(2027, 0, 8, 12), sessions: BOOK, spots: SPOTS, favs: ['anchorpoint', 'hossegor'], table });
  assert.equal(jan.nextMonth, 0);
  assert.deepEqual(jan.next, R.next);
});

test('sessions sans date complète : pas comptées, et leur nombre est connu pour le dire', () => {
  const R = stats({ sessions: [...BOOK, { spot: 'Hossegor', date: '3 août', act: 'surf' }, { spot: 'Tarifa', date: '2 mai', act: 'kitesurf', ts: 'hier' }, null, { spot: 'Demain', ts: NOW + 86400000 }] });
  assert.deepEqual([R.total, R.undated], [stats().total, 2], 'la session future et l’entrée vide ne sont ni comptées ni annoncées');
  assert.equal(stats().undated, 0);
});

test('égalités et sessions sans sport : dites, jamais tranchées en silence', () => {
  const tie = stats({ sessions: [S('hossegor', 7, 3), S('hossegor', 7, 5), S('tarifa', 7, 16, 'kitesurf'), S('tarifa', 7, 17, 'kitesurf'), S('mirleft', 1, 3)] });
  assert.deepEqual([tie.topSpot.name, tie.spotTies], ['Tarifa', ['Hossegor']]);
  assert.deepEqual([tie.sports[0].id, tie.sportTies], ['surf', []]);
  const even = stats({ sessions: [S('hossegor', 7, 3), S('hossegor', 7, 5), S('tarifa', 7, 16, 'kitesurf'), S('tarifa', 7, 17, 'kitesurf')] });
  assert.deepEqual([even.sports[0].count, even.sportTies.length], [2, 1]);
  const partial = stats({ sessions: [S('hossegor', 7, 3), S('hossegor', 7, 5), ...BOOK.slice(0, 3).map(({ act, ...s }) => s)] });
  assert.deepEqual([partial.total, partial.sportTotal, partial.sports.length], [5, 2, 1], 'un seul sport noté ne veut pas dire « toutes tes sessions »');
  assert.deepEqual([stats().sportTotal, stats().spotTies, stats().sportTies], [8, [], []]);
  /* Deux spots au même nom court : le nom n’est pas répété dans « à égalité avec ». */
  const twins = stats({ spots: [...SPOTS, { id: 'tarifa2', name: 'Tarifa — Valdevaqueros', country: 'Espagne' }], sessions: [S('tarifa', 7, 16, 'kitesurf'), S('tarifa', 7, 17, 'kitesurf'), { spot: 'Tarifa', date: 'x', act: 'kitesurf', ts: at(2026, 7, 18), id: 'tarifa2' }, { spot: 'Tarifa', date: 'x', act: 'kitesurf', ts: at(2026, 7, 19), id: 'tarifa2' }] });
  assert.deepEqual(twins.spotTies, []);
});

test('le mois le plus actif : son spot n’est nommé que s’il domine vraiment ce mois-là', () => {
  assert.equal(stats().bestMonth, 7);
  assert.equal(stats().monthSpot, null, 'en août, Hossegor et Tarifa ont deux sessions chacun : aucun n’est nommé');
  const clear = stats({ sessions: [...BOOK, S('hossegor', 7, 9)] });
  assert.deepEqual(clear.monthSpot, { id: 'hossegor', name: 'Hossegor', count: 3 });
  const once = stats({ sessions: [S('mirleft', 1, 3), S('hossegor', 7, 3), S('tarifa', 7, 16, 'kitesurf'), S('anchorpoint', 7, 20)] });
  assert.equal(once.monthSpot, null, 'une seule session par spot : personne ne domine');
  assert.deepEqual(clear.topSpot.dates, [at(2026, 7, 3), at(2026, 7, 5), at(2026, 7, 9)], 'les jours du spot de l’année, dans l’ordre');
});

test('les cartes : une carte n’existe que si elle a quelque chose de vrai à dire', () => {
  assert.deepEqual(M.cards(stats()), ['cover', 'numbers', 'sport', 'spot', 'month', 'share']);
  const two = stats({ sessions: BOOK.slice(0, 2) });
  assert.equal(two.enough, false); assert.deepEqual(M.cards(two), []);
  const tie = stats({ sessions: [S('mirleft', 1, 3), S('hossegor', 7, 3), S('tarifa', 8, 16, 'kitesurf')] });
  assert.equal(tie.bestShared, true);
  assert.equal(tie.topSpot, null, 'un spot vu une seule fois n’est pas « le spot de l’année »');
  assert.deepEqual(M.cards(tie), ['cover', 'numbers', 'sport', 'share']);
  const noAct = stats({ sessions: BOOK.slice(0, 4).map(({ act, ...s }) => s) });
  assert.deepEqual(noAct.sports, []); assert.ok(!M.cards(noAct).includes('sport'));
});

test('photos : des spots du carnet, jamais la même sur deux cartes qui se suivent quand on peut l’éviter ; la couverture prend la plus grande', () => {
  const R = stats({ trips: [{ id: 'a', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [{ id: 's', spotId: 'tamraght' }] }] }), list = M.cards(R), back = M.backdrops(R, list);
  /* Les cartes en pleine couleur (sport, mois) n’ont pas de photo ; la carte des chiffres a sa mosaïque. */
  assert.deepEqual(Object.keys(back).sort(), ['cover', 'mosaic', 'share', 'spot', 'thumbs', 'trips']);
  assert.equal(back.spot, 'anchorpoint'); assert.equal(back.share, 'anchorpoint'); assert.equal(back.cover, 'tarifa');
  assert.deepEqual(back.mosaic, ['anchorpoint', 'hossegor', 'mirleft'], 'la mosaïque : les spots visités, sans la photo de la couverture (sa voisine)');
  assert.deepEqual(back.thumbs, { a: 'tamraght' }); assert.notEqual(back.trips, 'tamraght', 'la grande photo des voyages n’est pas une vignette de la liste');
  const on = (b, c) => ({ cover: [b.cover], numbers: b.mosaic.length >= 3 ? b.mosaic : [b.numbers], spot: [b.spot], month: [b.month], trips: [b.trips, ...Object.values(b.thumbs || {})], next: (b.next || []).slice(0, 3), share: [b.share] })[c]?.filter(Boolean) || [];
  const apart = (b, l) => { for (let i = 1; i < l.length; i++) { const x = on(b, l[i - 1]), y = on(b, l[i]); assert.ok(!x.some(id => y.includes(id)), l[i - 1] + ' / ' + l[i] + ' : ' + x + ' | ' + y); } };
  apart(back, list);
  for (const id of [back.cover, back.trips, ...back.mosaic]) assert.ok(SPOTS.some(s => s.id === id));
  /* Avec la taille des photos : la couverture prend la plus grande parmi les spots visités, et un spot sans photo n’est jamais choisi.
     Trop peu de photos pour une mosaïque sans la couverture : la carte des chiffres prend une autre photo, seule. */
  const sized = M.backdrops(R, list, { pixels: id => ({ anchorpoint: 9, hossegor: 2, tarifa: 5, mirleft: 0, tamraght: 7 })[id] || 0 });
  assert.equal(sized.cover, 'tarifa'); assert.ok(sized.mosaic.length < 3); assert.ok(sized.numbers && sized.numbers !== sized.cover);
  assert.ok(!JSON.stringify(sized).includes('mirleft')); apart(sized, list);
  assert.deepEqual(M.backdrops(R, list, { pixels: () => 0 }), { mosaic: [] });
  const lonely = stats({ sessions: [S('lac', 5, 1, 'paddle'), S('lac', 5, 2, 'paddle'), S('lac', 5, 3, 'paddle')] });
  assert.deepEqual([...new Set(Object.values(M.backdrops(lonely, M.cards(lonely))).flat())], ['lac']);
  assert.deepEqual(lonely.countries, []);
  /* Voyages et favoris en saison qui se recoupent : les favoris (le contenu de leur carte) d’abord, les voyages prennent une
     étape qui n’est pas montrée juste après ; le spot du mois n’a pas de vignette quand la carte du spot, juste avant, le montre. */
  const step = id => ({ id: 's-' + id, spotId: id }), lvl = sp => ({ [sp]: ['3', 1] });
  const R2 = stats({ sessions: [...BOOK, S('tamraght', 0, 15), S('hossegor', 7, 8)], favs: ['anchorpoint', 'mirleft', 'tarifa', 'hossegor', 'lac'],
    trips: [{ id: 'm', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [step('tamraght'), step('mirleft')] }, { id: 'b', name: 'Basque', start: '2026-08-02', end: '2026-08-12', steps: [step('hossegor'), step('tarifa')] }],
    table: { anchorpoint: lvl('surf'), mirleft: lvl('surf'), tarifa: lvl('kitesurf'), hossegor: lvl('surf'), lac: lvl('paddle') } });
  const l2 = M.cards(R2), b2 = M.backdrops(R2, l2);
  assert.deepEqual(l2, ['cover', 'numbers', 'sport', 'spot', 'month', 'trips', 'next', 'share']);
  assert.equal(b2.spot, 'hossegor'); assert.equal(R2.monthSpot.id, 'hossegor'); assert.equal(b2.month, undefined);
  assert.deepEqual(b2.next.slice(-1), ['hossegor'], 'le spot de l’année, sur l’image juste après, passe en dernier');
  assert.ok(!Object.values(b2.thumbs).includes(b2.trips)); apart(b2, l2);
});

test('écran : chargé seulement dans la fenêtre, jamais d’écriture dans le carnet, règles de style de l’app', () => {
  const js = read('annee.js'), css = read('annee.css'), trips = read('trips.js');
  assert.match(css, /\.oy-c-spot \.oy-days\{margin-bottom:24px\}/, 'carte du spot : le bouton suit les dates');
  assert.ok(!/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon/.test(js), 'le bilan lit le carnet en mémoire et n’envoie rien');
  assert.ok(!/\bIA\b|intelligence artificielle/i.test(js + css));
  assert.match(trips, /const yearOpen=\(\)=>\{const d=new Date\(\),m=d\.getMonth\(\),day=d\.getDate\(\);return m===11&&day>=10\|\|m===0&&day<=15;\};/);
  assert.match(trips, /if\(!t&&yearOpen\(\)&&!window\.OceanYear\)loadYear\(\)/);
  assert.ok(!/src="annee[^"]*\.js/.test(read('index.html')), 'rien n’est chargé au démarrage');
  /* Noms longs et carnets chargés : les listes ne poussent pas la carte hors de l’écran, l’image coupe par « … » au lieu d’écraser le texte. */
  assert.match(css, /\.oy-c-trips ul\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.oy-tiles\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /\.oy-tiles b\{[^}]*text-overflow:ellipsis;white-space:nowrap\}/);
  assert.match(css, /\.oy-where\{[^}]*max-width:100%/);
  assert.match(css, /\.oy-dots i\{[^}]*width:100%;max-width:24px;aspect-ratio:1/);
  assert.match(js, /const fit=\(c,t,max\)=>/);
  assert.doesNotMatch(js, /fillText\([^;]*,[^,;]*,[^,;]*,[^,;)]*W[^;)]*\);/, 'pas de largeur maximale passée à fillText pour un texte libre (elle écrase les lettres)');
  assert.match(js, /S\.countries\.length>4\?' \+'\+\(S\.countries\.length-3\):''/, 'plus de quatre pays : la liste le dit');
  /* Chargés à la demande, donc absents d’index.html : ils doivent être nommés dans le paquet du site ET dans celui de l’app. */
  for (const f of ['scripts/build-static.cjs', 'scripts/build-mobile.cjs']) assert.match(read(f), /'annee-model\.js','annee\.js'/, f);
  assert.ok(css.startsWith('/* @creme-tokens */'));
  const sizes = [...css.matchAll(/font:(?:\d{3} )?(?:clamp\()?([\d.]+)px/g)].map(m => +m[1]);
  assert.ok(sizes.length > 30 && Math.min(...sizes) >= 12, 'plus petit texte : ' + Math.min(...sizes) + ' px');
  for (const [, name, body] of css.matchAll(/@keyframes (oy-[\w-]+)\{((?:[^{}]*\{[^{}]*\})+)\}/g))
    for (const [, decl] of body.matchAll(/\{([^{}]*)\}/g))
      for (const prop of decl.split(';').filter(Boolean).map(d => d.split(':')[0].trim())) assert.ok(['opacity', 'transform'].includes(prop), name + ' anime ' + prop);
  assert.match(css, /body\.reduce-motion \.oy \*[^{]*\{animation:none!important;transition:none!important\}/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\.oy \*[^{]*\{animation:none!important;transition:none!important\}\}/);
  assert.match(js, /const still=\(\)=>document\.body\.classList\.contains\('reduce-motion'\)/);
  /* Les cartes ont leur propre préfixe : une carte « next » ou « share » ne prend jamais le style d’un bouton du même nom. */
  assert.match(js, /<section class="oy-card oy-c-\$\{id\}" data-card="\$\{id\}" role="group">/);
  for (const id of M.cards(stats({ trips: [{ id: 'a', name: 'x', start: '2026-01-10', end: '2026-01-12', steps: [{ id: 's', spotId: 'mirleft' }] }], favs: ['anchorpoint'], table: { anchorpoint: { surf: ['3', 1] } } }))) {
    assert.match(js, new RegExp('\\n    ' + id + ':(\\(S,back\\)|S)=>'), 'carte sans gabarit : ' + id);
  }
  /* L’aperçu de la dernière carte est l’image qui part : un seul dessin, 1080 × 1350, et un texte de remplacement complet. */
  assert.match(js, /W=1080,H=1350/);
  assert.match(js, /<img alt="\$\{esc\(posterAlt\(S\)\)\}" width="1080" height="1350" decoding="async" hidden>/);
  assert.match(js, /if\(state\?\.url\)URL\.revokeObjectURL\(state\.url\)/, 'l’adresse temporaire de l’image est rendue à la fermeture');
  assert.match(js, /say\(tr\('Image enregistrée\.'\)\)/);
  assert.match(js, /say\(tr\('Partage impossible sur cet appareil\.'\)\)/);
  /* Le texte des favoris en saison compte tous les favoris, pas seulement les trois montrés. */
  assert.match(js, /tr\('En \{0\}, \{1\} de tes favoris sont dans leur meilleure période\.',m,list\.length\)/);
  /* Ce que l’écran promet est vrai : l’aperçu est l’image qui part, la photo y est créditée, rien ne reste sur l’appareil. */
  assert.match(js, /tr\('L’image contient seulement ce que tu vois ici\.'\)/);
  assert.ok(!/ne contient que ces chiffres/.test(js), 'l’image porte aussi le sport, le spot et sa photo');
  assert.match(js, /credit=m&&m\.author\?tr\('Photo : \{0\}',\[m\.author,m\.license\]\.filter\(Boolean\)\.join\(' · '\)\):''/, 'la photo quitte l’app avec son auteur et sa licence');
  assert.match(js, /Filesystem\?\.deleteFile\(\{path:state\.file,directory:'CACHE'\}\)/, 'l’image écrite pour la feuille de partage est supprimée à la fermeture');
  /* Lecteur d’écran et clavier : les boutons précèdent les cartes, restent focalisables au bout du parcours, chaque carte a son nom. */
  assert.ok(js.indexOf('class="oy-prev"') < js.indexOf('<div class="oy-stage">') && js.indexOf('class="oy-next"') < js.indexOf('<div class="oy-stage">'));
  assert.ok(!/\.oy-(prev|next)'\)\.disabled/.test(js)); assert.match(js, /setAttribute\('aria-disabled',i===n-1\?'true':'false'\)/);
  /* Lecteur d’écran : chaque carte porte le nom court de son surtitre ; l’annonce dit où l’on est (et le surtitre si le focus
     n’y va pas) ; la carte des chiffres a son titre h2. Jamais trois fois la même chose. */
  assert.match(js, /h\.id='oy-h-'\+c\.dataset\.card;h\.tabIndex=-1;c\.setAttribute\('aria-labelledby',h\.id\);/);
  assert.doesNotMatch(js, /spoken\(|setAttribute\('aria-label',spoken/);
  assert.match(js, /tr\('Carte \{0\} sur \{1\}',i\+1,n\)\+\(toHead\|\|first\?'':', '\+\(h\?h\.textContent\.trim\(\):''\)\)/);
  assert.match(js, /<h2 class="oy-eyebrow oy-in">\$\{esc\(tr\('Ton carnet \{0\}',S\.year\)\)\}<\/h2>/);
  /* À l’ouverture : au clavier « Carte suivante » (visible), sinon le surtitre de la carte, jamais un bouton invisible. */
  assert.doesNotMatch(js, /autofocus/);
  assert.match(js, /\(lastKbd\?dlg\.querySelector\('\.oy-next'\):head\(card\)\|\|dlg\.querySelector\('\.oy-next'\)\)\.focus\(\{preventScroll:true\}\)/);
  /* Sorties : une fiche, un voyage ou les favoris ouverts depuis le bilan le rouvrent au retour, sur la même carte. */
  assert.match(js, /comeBack\(\);/); assert.match(js, /a\.idx===null\|\|n===a\.idx\|\|a\.kind==='trip'&&n===a\.idx\+1/);
  for (const k of ['spot', 'favs']) assert.match(js, new RegExp("leave\\('" + k + "'\\)"));
  /* Plus d’impasse : la liste des favoris, la liste des voyages, l’image en grand. */
  assert.match(js, /data-oy="favs"/); assert.match(js, /data-oy="alltrips"/); assert.match(js, /data-oy="zoom"/); assert.match(js, /data-oy="unzoom"/);
  /* À la souris, « Continuer » ; sans partage de fichier, le bouton dit qu’il enregistre l’image. */
  assert.match(js, /tr\(fine\(\)\?'Continuer':'Touche pour continuer'\)/);
  assert.match(js, /send=canFiles\(\)\?\[SHARE,tr\('Partager mon année'\)\]:\[SAVE,tr\('Enregistrer l’image'\)\]/);
  /* Sport : le picto du sport en grand ; deux lignes distinctes pour les autres sports et les sessions sans sport. */
  assert.match(js, /\$\{medal\(top\.id\)\}/); assert.match(js, /assets\/pictos\/sports\/\$\{esc\(id\)\}\.webp/); assert.doesNotMatch(js, /POSE/);
  assert.match(js, /more=S\.sportTotal-shown\.reduce\(\(n,x\)=>n\+x\.count,0\),none=S\.total-S\.sportTotal;/);
  assert.match(js, /name:tr\('Autres sports'\),count:more/); assert.match(js, /name:tr\('Sans sport noté'\),count:none/);
  assert.match(css, /\.oy-s2\{background:var\(--t-cream\);box-shadow:inset 0 0 0 1\.5px var\(--t-acc-ink\)\}/);
  /* Grands titres : corps réduit au-delà de 16 signes, interlignage 1 dès qu’ils passent à la ligne. */
  assert.match(js, /const big=t=>'oy-big'\+\(String\(t\)\.length>16\?' oy-big-l':''\);/);
  assert.match(css, /\.oy-big\.oy-wrap\{line-height:1;/);
  /* Image : légendes « Sport de l’année » et « Spot de l’année », crédit en bas à droite de la photo, site en pied. */
  assert.match(js, /legend\(tr\('Sport de l’année'\),L,w\)/); assert.match(js, /legend\(tr\('Spot de l’année'\),spotX,W-L-spotX\)/);
  assert.match(js, /c\.textAlign='right'[^\n]*const line=fit\(c,credit,W-2\*L-300\);c\.fillText\(line,W-22-340\+22,TOP-22\)/);
  assert.match(js, /c\.fillText\(SITE,W\/2,H-40\)/);
  /* Les boutons ronds : au clavier seulement (le focus donné par autofocus ne les fait pas apparaître au doigt). */
  assert.match(css, /\.oy-kbd \.oy-prev:focus-visible,\.oy-kbd \.oy-next:focus-visible\{opacity:1/);
  assert.doesNotMatch(css, /(^|\})\.oy-prev:focus-visible,\.oy-next:focus-visible\{opacity:1/);
  assert.match(js, /classList\.toggle\('oy-kbd',lastKbd\)/);
  assert.match(js, /<span class="oy-sr">\$\{esc\(tr\(more>1\?'et \{0\} autres sessions':'et \{0\} autre session',more\)\)\}<\/span>/, 'la pastille « +N » dit ce qu’elle compte');
  assert.match(js, /<span data-count="\$\{n\}" aria-hidden="true" translate="no">\$\{nb\(n\)\}<\/span><span class="oy-sr">\$\{nb\(n\)\}<\/span>/, 'le lecteur d’écran lit la valeur finale, pas un compteur en route');
  assert.match(js, /if\(e\.target\.closest\('a,button,input,\.oy-poster'\)\)return;/, 'toucher l’image à partager ne change pas de carte');
  /* Changement de carte : un glissement, jamais deux cartes mélangées par transparence ; la première carte ne glisse pas. */
  assert.match(css, /\.oy-card\.on\{animation:oy-push /); assert.match(css, /\.oy-card\.on\.first\{animation:none\}/);
  assert.match(js, /c\.classList\.toggle\('first',on&&first\)/);
  assert.ok(!/\.oy-card\{[^}]*opacity:0/.test(css), 'les cartes ne se croisent pas en fondu');
  /* Une seule boucle de comptage par chiffre, même en tapotant vite. */
  assert.match(js, /run=\(el\._oy=\(el\._oy\|\|0\)\+1\)/); assert.match(js, /if\(el\._oy!==run\)return;/);
  /* Jury n° 3. Un seul Poulpy : la pose « surfeur » (plus jeune, mèche blonde) n’est jamais montrée. */
  assert.doesNotMatch(js, /'surfeur'/);
  /* Égalités : au-delà de trois noms, le nombre des autres est dit. Un mois vide n’a qu’un trait, et n’est pas lu. */
  assert.match(js, /tr\(others>1\?'À égalité avec \{0\} et \{1\} autres\.':'À égalité avec \{0\} et \{1\} autre\.',named,others\)/);
  assert.match(js, /const spokenMonths=months=>months\.map\(\(n,m\)=>n\?monthName\(m\)\+' '\+n:''\)\.filter\(Boolean\)/);
  assert.match(js, /--h:\$\{n\?Math\.max\(\.1,n\/max\)\.toFixed\(3\):0\}/); assert.match(css, /\.oy-months \.none i\{height:2px/);
  /* Ce qui ressemble à un lien en est un : le spot du mois ouvre sa fiche, une ligne de voyage ouvre ce voyage. */
  assert.match(js, /<button type="button" class="oy-where oy-in" data-oy="spot" data-id="\$\{esc\(where\.id\)\}">/);
  assert.match(js, /<button type="button" data-oy="trip" data-id="\$\{esc\(t\.id\)\}">/);
  assert.match(js, /if\(a==='trip'\)\{const id=b\.dataset\.id;leave\('trip'\);close\(\(\)=>\{try\{window\.OceanTrips\.openTrip\(id\);\}catch\(_\)\{\}\}\);\}/);
  assert.match(trips, /openTrip:id=>\{if\(!active\(\)\.some\(t=>t\.id===id\)\)return;[^}]*window\.OceanNavigation\?\.begin\(\);selected=id;/, 'ouvert depuis la liste (le bilan), le voyage a son entrée d’historique : le Retour ramène à la liste');
  /* Couverture : tout toucher avance. Reprise à la même carte dans le quart d’heure, en mémoire seulement. */
  assert.match(js, /if\(state\.i>0&&e\.clientX-r\.left<r\.width\*\.3\)show\(state\.i-1,-1\);else show\(state\.i\+1,1\);/);
  assert.match(js, /RESUME=15\*60\*1000/); assert.match(js, /Date\.now\(\)-left\.at<RESUME&&R\.list\.indexOf\(left\.card\)<R\.list\.length-1\?R\.list\.indexOf\(left\.card\):0/);
  /* Le focus ne se perd pas dans une carte quittée ; anneau d’encre sur la carte jaune. */
  assert.match(js, /lost=!f\|\|f===document\.body\|\|f===dlg\|\|!dlg\.contains\(f\)\|\|!!f\.closest\('\.oy-card:not\(\.on\)'\)/);
  assert.match(js, /if\(lost&&!first\)\(toHead\?h:dlg\.querySelector\('\.oy-next'\)\)\.focus/);
  assert.match(css, /\.oy-stage\[data-card="sport"\] button:focus-visible\{outline-color:var\(--t-acc-ink\)\}/);
  assert.match(css, /:is\(\.oy-c-spot,\.oy-c-trips\) \.oy-body button:focus-visible\{outline-color:var\(--t-main\)\}/);
  /* Mouvement : retour en arrière posé, tapotage rapide sans carte qui repart de zéro, barres du mois en une seconde. */
  assert.match(js, /countUp\(cards\[i\],dir<0\)/); assert.match(css, /\.oy-card\.on\.back :is\(\.oy-in,\.oy-medal,\.oy-medal>i,\.oy-poulpy,\.oy-split\)/);
  /* Tapotage rapide, geste au doigt : une carte repart d’où elle est à l’écran (jamais posée d’un coup, jamais de sa place de départ). */
  assert.doesNotMatch(css + js, /snap/);
  assert.match(css, /@keyframes oy-push\{from\{transform:translate3d\(var\(--from,100%\),0,0\)\}/);
  assert.match(css, /@keyframes oy-away\{from\{transform:translate3d\(var\(--wfrom,0px\),0,0\);opacity:var\(--wop,1\)\}to\{transform:translate3d\(-16%,0,0\);opacity:\.5\}\}/);
  assert.match(js, /const at=new Map\(moving\?cards\.filter\(seen\)\.map\(c=>\[c,pose\(c\)\]\):\[\]\);/);
  assert.match(css, /\.oy-card\.was\.gone\{z-index:0\}/); assert.match(css, /\.oy-card\.drag\{visibility:visible;z-index:3\}/);
  /* Le glissement suit le doigt, finit avec la même courbe dans le temps qui reste ; vers le bas, le bilan se ferme. */
  assert.match(js, /if\(ok\)show\(to,dir,\{dur:Math\.max\(180,Math\.round\(430\*\(1-Math\.min\(1,Math\.abs\(G\.dx\)\/G\.w\)\)\)\)\}\);else settle\(\);/);
  assert.match(js, /else if\(!cancel&&\(G\.dy>90\|\|G\.dy>24&&v>\.5\)\)close\(\);/);
  assert.match(js, /if\(!b&&Date\.now\(\)-\(state\.swiped\|\|0\)<350\)return;/, 'après un geste, seul le clic sur la scène est ignoré, pas un bouton');
  assert.match(js, /if\(still\(\)\)return;\n\s*if\(g\.mode==='x'\)follow\(\);else drop\(\);/, 'mouvement réduit : le geste marche, sans suivi');
  assert.match(css, /isolation:isolate;touch-action:none;/); assert.match(css, /\.oy-body\{touch-action:none\}\.oy-body\.oy-scroll\{touch-action:pan-y\}/);
  /* Ouverture : le fond avec la scène ; fermeture : un fondu court, coupé en mouvement réduit. */
  assert.match(css, /\.oy::backdrop\{background:transparent\}/); assert.match(css, /\.oy\.opening\{animation:oy-open \.3s /);
  assert.match(css, /\.oy\.closing\{animation:oy-shut \.18s /); assert.match(js, /if\(still\(\)\)\{shut\(\);return;\}/);
  assert.match(css, /body\.reduce-motion \.oy \*,body\.reduce-motion \.oy-entry \*,body\.reduce-motion \.oy\{animation:none!important/);
  assert.match(css, /\.oy-card\.on \.oy-split\{animation:oy-wide \.45s \.2s /);
  assert.match(css, /@media \(hover:hover\) and \(pointer:fine\)\{\.oy-entry:hover>img\{transform:scale\(1\.04\)\}\}/);
  assert.doesNotMatch(css, /(^|\n)\.oy-entry:hover>img/);
  /* Graphique des mois : le bloc ne bouge pas ; les barres poussent une fois la carte arrivée, chaque chiffre en fondu au bout de sa barre. */
  assert.match(js, /<div class="oy-months" role="img"/);
  assert.match(css, /\.oy-card\.on \.oy-months i\{animation:oy-grow \.45s [^}]*animation-delay:calc\(\.42s \+ var\(--d\)\*20ms\)\}/);
  assert.match(css, /\.oy-card\.on \.oy-months b\{animation:oy-open \.2s linear both;animation-delay:calc\(\.82s \+ var\(--d\)\*20ms\)\}/);
  /* L’image : le sport et le spot en deux mentions, jamais une seule ligne qui les associe. */
  assert.doesNotMatch(js, /posterLine/); assert.match(js, /const posterFacts=S=>\[/);
  /* Les mots techniques (polices, nom de marque) ne passent pas par la traduction. */
  assert.ok(!/'[^']*(Barlow Condensed|Figtree)[^']*'/.test(js), 'les polices viennent des jetons --impact et --body');
});
