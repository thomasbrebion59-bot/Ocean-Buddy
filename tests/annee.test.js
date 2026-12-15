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

test('voyages de l’année (v11) : tous ceux que l’onglet dit « En cours » ou « Terminé », même sans session ; ni exemple, ni archive, ni à venir ; distance entre les étapes', () => {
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
  /* Le voyage « Prévu, sans session notée » (1er au 9 mai, fini) compte : l’onglet le dit « Terminé » ; « Spots retirés »
     aussi (ses étapes ont quitté le catalogue : ni étape ni distance). Exclus : l’exemple, l’archivé, le sans date, celui
     de l’an dernier, celui pas encore commencé. */
  assert.deepEqual(R.trips.map(t => [t.name, t.days, t.steps, t.km, t.logged]), [['Maroc', 11, 3, 115, true], ['Spots retirés', 3, 0, null, false], ['Prévu, sans session notée', 9, 2, 921, false], ['Week-end', 2, 2, null, true]]);
  assert.deepEqual(R.trips.map(t => t.id), ['a', 'g', 'i', 'h']);
  /* Recoupements : les jours (11 + 3 + 9 + 2) et les km (Maroc 115 + Tarifa–Hossegor 921 ; Week-end sans distance). */
  assert.deepEqual([R.tripDays, R.tripKm], [25, 1036]);
  assert.equal(R.tripDays, R.trips.reduce((n, t) => n + t.days, 0));
  assert.equal(R.tripKm, R.trips.reduce((n, t) => n + (t.ongoing ? 0 : t.km || 0), 0));
  /* Aucune session nulle part : pas de bilan (il n’aurait que des zéros), même avec des voyages finis. */
  const planned = stats({ sessions: [], trips });
  assert.equal(planned.trips.length, 4); assert.equal(planned.enough, false);
  assert.deepEqual(M.cards(planned), [], 'des voyages sans aucune session : pas de bilan');
  /* Des sessions, aucune pendant un voyage : le bilan s’ouvre (assez de sessions) et les voyages comptent tous. */
  const outside = stats({ sessions: [S('mirleft', 1, 3), S('hossegor', 5, 3), S('tarifa', 8, 16, 'kitesurf'), S('tarifa', 8, 17, 'kitesurf')], trips });
  assert.equal(outside.trips.length, 4); assert.ok(outside.trips.every(t => t.logged === false));
  assert.ok(M.cards(outside).includes('trips'), 'les voyages finis ont leur carte, même sans session pendant');
  /* Les bornes de « logged » : une session le premier ou le dernier jour compte ; la veille ou le lendemain, non. */
  const edge = (m, d, h) => stats({ sessions: [{ ...S('tarifa', m, d), ts: at(2026, m, d, h) }], trips: [trips[8]] }).trips[0].logged;
  assert.deepEqual([edge(3, 30, 23), edge(4, 1, 0), edge(4, 9, 23), edge(4, 10, 0)], [false, true, true, false]);
  /* Une seule session hors voyage : pas assez pour un bilan ; une seule pendant un voyage : assez. */
  assert.equal(stats({ sessions: [S('tarifa', 3, 30)], trips }).enough, false);
  /* Sans date de fin : la date de départ (comme l’onglet). */
  const noEnd = stats({ trips: [{ id: 'z', name: 'Un jour', start: '2026-06-02', end: '', steps: [step('tarifa')] }] }).trips[0];
  assert.deepEqual([noEnd.end, noEnd.days, noEnd.ongoing], ['2026-06-02', 1, false]);
  assert.ok(!stats({ trips: [{ ...trips[0], id: 'x', deleted: true }] }).trips.length, 'un voyage supprimé ne compte pas');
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
  assert.deepEqual(R.next, [{ id: 'anchorpoint', sport: 'surf', sports: ['surf'] }, { id: 'hossegor', sport: 'bodyboard', sports: ['bodyboard'] }]);
  assert.deepEqual(stats({ favs: ['anchorpoint'], table: null }).next, []);
  /* En janvier, la carte parle de janvier : le mois qu’on vit, pas février. */
  const jan = M.stats({ year: 2026, now: at(2027, 0, 8, 12), sessions: BOOK, spots: SPOTS, favs: ['anchorpoint', 'hossegor'], table });
  assert.equal(jan.nextMonth, 0);
  assert.deepEqual(jan.next, R.next);
  /* Le titre dit l’année du mois qui vient : « Janvier 2027 » vu en décembre 2026 comme en janvier 2027. */
  assert.equal(R.nextYear, 2027); assert.equal(jan.nextYear, 2027);
});

test('pays : l’outre-mer compte avec la France (le nom affiché ne change pas)', () => {
  /* Carnet chargé : Maroc, France, Martinique, Espagne, Guadeloupe → 3 pays, et 4 avec le Portugal ; jamais 5. */
  const far = [
    { id: 'stpierre', name: 'Épaves de la rade de Saint-Pierre', country: 'Martinique', sports: ['plongee'] },
    { id: 'malendure', name: 'Malendure', country: 'Guadeloupe', sports: ['plongee'] },
    { id: 'reunion', name: 'Saint-Leu', country: 'La Réunion', sports: ['surf'] },
    { id: 'peniche', name: 'Peniche', country: 'Portugal', sports: ['surf'] },
  ];
  const book = [...BOOK, S2('stpierre', 6, 2), S2('malendure', 6, 9)], spots = [...SPOTS, ...far];
  function S2(id, m, d) { return { spot: far.find(s => s.id === id).name, date: 'x', act: 'plongee', ts: at(2026, m, d), id }; }
  const R = M.stats({ year: 2026, now: NOW, sessions: book, spots });
  assert.ok(R.countries.includes('Martinique') && R.countries.includes('Guadeloupe'), 'les noms restent ceux du carnet');
  assert.equal(R.countryCount, 3);
  assert.equal(M.stats({ year: 2026, now: NOW, sessions: [...book, S2('reunion', 7, 1), S2('peniche', 7, 3)], spots }).countryCount, 4);
  assert.deepEqual(['Martinique', 'La Réunion', 'Polynésie française', 'Nouvelle-Calédonie', 'Saint-Barthélemy', 'Maroc'].map(M.nation), ['France', 'France', 'France', 'France', 'France', 'Maroc']);
  /* L’écran et l’image partagée comptent le même nombre. */
  assert.match(read('annee.js'), /S\.countryCount\?\[S\.countryCount,/); assert.match(read('annee.js'), /const cells=CELLS\(S\)/);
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

test('photos : des spots du carnet, jamais deux fois la même dans tout le bilan ; le décor choisi par éclat et par taille', () => {
  /* Toutes les photos que montrent les cartes (l’image à partager mise à part : elle reprend le spot de l’année, son sujet). */
  const photos = (b, px = () => 1) => [b.cover, ...(b.mosaic.length ? b.mosaic : [b.numbers]), b.spot, b.month, b.trips, ...Object.values(b.thumbs || {}),
    ...(b.next || []).slice(0, M.shown((b.next || []).length)).filter(id => px(id) > 0 && !(b.bare || []).includes(id))].filter(Boolean);
  const once = (b, px) => { const p = photos(b, px); assert.equal(new Set(p).size, p.length, 'photo en double : ' + p.join(', ')); };
  const R = stats({ trips: [{ id: 'a', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [{ id: 's', spotId: 'tamraght' }] }] }), list = M.cards(R), back = M.backdrops(R, list);
  /* Les cartes en pleine couleur (sport, mois) n’ont pas de photo. */
  assert.equal(back.spot, 'anchorpoint'); assert.equal(back.share, 'anchorpoint'); assert.equal(back.cover, 'tarifa');
  assert.deepEqual(back.thumbs, { a: 'tamraght' }); once(back);
  /* Deux photos libres seulement après la couverture et la vignette : les chiffres les montrent toutes deux, côte à côte ;
     plus rien pour la grande photo des voyages, qui passe en fond uni plutôt que de reprendre une photo déjà vue. */
  assert.deepEqual(back.mosaic, ['hossegor', 'mirleft']); assert.equal(back.numbers, undefined); assert.equal(back.trips, undefined);
  for (const id of photos(back)) assert.ok(SPOTS.some(s => s.id === id));
  /* Avec la taille des photos : la couverture prend la plus grande parmi les spots visités, et un spot sans photo n’est jamais choisi. */
  const pxs = id => ({ anchorpoint: 9e6, hossegor: 2e6, tarifa: 5e6, mirleft: 0, tamraght: 7e5 })[id] || 0, sized = M.backdrops(R, list, { pixels: pxs });
  assert.equal(sized.cover, 'tarifa'); assert.ok(!JSON.stringify(sized).includes('mirleft')); once(sized, pxs);
  assert.deepEqual(M.backdrops(R, list, { pixels: () => 0 }), { mosaic: [] });
  /* Jury n° 6 : une petite photo (moins d’un million de points) ne passe jamais en grand : ni en couverture, ni seule sur la
     carte des chiffres, ni en grand sur celle des voyages ; seulement en vignette ou en case. Aucune grande : pas de photo. */
  const tiny = M.backdrops(R, list, { pixels: id => id === 'mirleft' ? 0 : 6e5 });
  assert.equal(tiny.cover, undefined); assert.equal(tiny.numbers, undefined); assert.equal(tiny.trips, undefined);
  for (const sz of [pxs, id => id === 'hossegor' ? 2e6 : 6e5, () => 8e5]) {
    const x = M.backdrops(R, list, { pixels: sz });
    for (const id of [x.cover, x.numbers, x.trips].filter(Boolean)) assert.ok(sz(id) >= 1e6, 'petite photo en grand : ' + id);
  }
  /* Une photo prise sous l’eau passe après les autres en couverture (souvent voilée, son bleu gonfle l’éclat). */
  const deep = M.backdrops(R, list, { pixels: () => 2e6, vivid: id => ({ tarifa: 90, hossegor: 60 })[id] ?? 50, under: id => id === 'tarifa' });
  assert.equal(deep.cover, 'hossegor');
  /* Seule sur la carte des chiffres aussi : une photo prise sous l’eau seulement s’il n’y a pas d’autre grande photo. */
  const R1 = stats({ sessions: [S('tamraght', 0, 1), S('tamraght', 0, 2), S('tamraght', 0, 3), S('mirleft', 1, 3), S('hossegor', 2, 4), S('anchorpoint', 3, 5)] }), l1 = M.cards(R1);
  const one = M.backdrops(R1, l1, { pixels: () => 2e6, vivid: id => ({ mirleft: 90, hossegor: 80 })[id] ?? 30, under: id => id === 'hossegor' });
  assert.deepEqual([one.spot, one.cover, one.numbers], ['tamraght', 'mirleft', 'anchorpoint'], JSON.stringify(one));
  /* Ni en grand sur la carte des voyages quand ce n’est pas une de leurs étapes (le carnet chargé : la statue de Molinière). */
  const R3 = stats({ trips: [{ id: 'a', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [{ id: 's', spotId: 'tamraght' }] }] }), l3 = M.cards(R3);
  const three = M.backdrops(R3, l3, { pixels: () => 2e6, vivid: id => ({ mirleft: 90, hossegor: 80 })[id] ?? 30, under: id => id === 'hossegor' });
  assert.ok(l3.includes('trips')); assert.deepEqual([three.cover, three.numbers, three.trips], ['mirleft', 'tarifa', undefined], JSON.stringify(three));
  /* Un carnet d’une seule photo : la couverture et la carte de son spot la montrent toutes deux (rien d’autre à montrer). */
  const lonely = stats({ sessions: [S('lac', 5, 1, 'paddle'), S('lac', 5, 2, 'paddle'), S('lac', 5, 3, 'paddle')] });
  assert.deepEqual([...new Set(Object.values(M.backdrops(lonely, M.cards(lonely))).flat())], ['lac']);
  assert.deepEqual(lonely.countries, []);
  /* Un carnet bien rempli, avec voyages et favoris qui se recoupent, des photos ternes et des photos de kite sous un favori
     dont c’est la saison du surf. */
  const step = id => ({ id: 's-' + id, spotId: id }), lvl = (...sp) => Object.fromEntries(sp.map(x => [x, ['3', 1]]));
  const more = ['imsouane', 'biarritz', 'lacanau', 'dakhla', 'essaouira'].map(id => ({ id, name: id, country: id === 'biarritz' || id === 'lacanau' ? 'France' : 'Maroc', sports: id === 'dakhla' ? ['kitesurf'] : ['surf', 'kitesurf'] }));
  const R2 = stats({ spots: [...SPOTS, ...more], sessions: [...BOOK, S('tamraght', 0, 15), S('hossegor', 7, 8), ...['imsouane', 'biarritz', 'lacanau'].map((id, i) => ({ spot: id, act: 'surf', ts: at(2026, 9, 3 + i), id }))],
    favs: ['essaouira', 'dakhla', 'hossegor', 'anchorpoint', 'lac'],
    trips: [{ id: 'm', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [step('tamraght'), step('mirleft')] }, { id: 'b', name: 'Basque', start: '2026-08-02', end: '2026-08-12', steps: [step('hossegor'), step('tarifa')] }],
    table: { essaouira: lvl('surf'), dakhla: lvl('kitesurf'), hossegor: lvl('surf'), anchorpoint: lvl('surf'), lac: lvl('paddle') } });
  const l2 = M.cards(R2);
  assert.deepEqual(l2, ['cover', 'numbers', 'sport', 'spot', 'month', 'trips', 'next', 'share']);
  const vivid = id => ({ lacanau: 30, tarifa: 41, anchorpoint: 38, mirleft: 82, biarritz: 85, imsouane: 79, tamraght: 75, dakhla: 55, essaouira: 50, hossegor: 46 })[id] ?? null;
  const big = id => id === 'lac' ? 0 : id === 'tamraght' ? 9e5 : 2e6, shows = id => ({ tarifa: 'kitesurf', essaouira: 'kitesurf', dakhla: 'kitesurf', anchorpoint: 'surf' })[id] || null;
  const b2 = M.backdrops(R2, l2, { pixels: big, vivid, shows });
  once(b2, big);
  assert.equal(b2.spot, 'hossegor'); assert.equal(R2.monthSpot.id, 'hossegor'); assert.equal(b2.month, undefined, 'le spot du mois est le spot de l’année : pas de seconde vignette');
  /* Favoris : photo libre et du bon sport d’abord (Dakhla, Anchor Point) ; les photos de kite sous la saison du surf après. */
  assert.deepEqual(b2.next.slice(0, 3), ['dakhla', 'anchorpoint', 'essaouira'], 'Essaouira : une photo de kite sous la saison du surf');
  assert.ok(b2.next.indexOf('hossegor') >= M.shown(b2.next.length), 'la photo du spot de l’année n’est pas reprise par une tuile');
  /* Le décor : jamais une photo terne (Lacanau, Tarifa, Anchor Point) ni trop petite (Tamraght) en grand ; la mosaïque est faite de
     photos vives, 4 cases au plus (le carnet a moins de 9 photos). */
  for (const id of [b2.cover, b2.trips, ...b2.mosaic]) assert.ok(!['lacanau', 'tarifa', 'anchorpoint'].includes(id), id);
  assert.ok(![b2.cover, b2.trips].includes('tamraght'));
  assert.equal(b2.cover, 'biarritz', 'la couverture : la photo la plus vive des spots visités');
  /* La bannière de Voyages est dessinée avant que la table des saisons arrive (elle n’arrive qu’à l’ouverture) : la
     couverture ne dépend pas des favoris, la photo qui grandit depuis la bannière est bien celle de la couverture. */
  const input = table => ({ spots: [...SPOTS, ...more], sessions: [...BOOK, S('tamraght', 0, 15), S('hossegor', 7, 8), ...['imsouane', 'biarritz', 'lacanau'].map((id, i) => ({ spot: id, act: 'surf', ts: at(2026, 9, 3 + i), id }))],
    favs: ['biarritz', 'essaouira', 'dakhla', 'hossegor', 'anchorpoint'], table, trips: [{ id: 'm', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [step('tamraght'), step('mirleft')] }, { id: 'b', name: 'Basque', start: '2026-08-02', end: '2026-08-12', steps: [step('hossegor'), step('tarifa')] }] });
  const before = stats(input(null)), after = stats(input({ biarritz: lvl('surf'), essaouira: lvl('surf'), dakhla: lvl('kitesurf'), hossegor: lvl('surf'), anchorpoint: lvl('surf') }));
  assert.deepEqual([before.next.length, after.next.length], [0, 5]);
  for (const opts of [{ pixels: big, vivid, shows }, { pixels: big }, {}]) {
    const a = M.backdrops(before, M.cards(before), opts), z = M.backdrops(after, M.cards(after), opts);
    assert.equal(z.cover, a.cover, 'la couverture ne change pas quand les favoris arrivent'); once(z, opts.pixels || (() => 1));
  }
  /* Jury n° 9 : chaque case de la mosaïque est une grande photo. Tamraght (0,9 million de points) n’y entre plus : Imsouane
     reste seule, en grand. */
  assert.deepEqual([b2.mosaic, b2.numbers], [[], 'imsouane'], 'une petite photo ne prend pas une case de la mosaïque');
  /* Rien d’assez vif pour la grande photo des voyages : fond uni (annee.js agrandit alors les vignettes). */
  const dull = M.backdrops(R2, l2, { pixels: big, vivid: id => id === 'biarritz' ? 90 : 20, shows });
  assert.equal(dull.trips, undefined); once(dull, big);
  /* Sans mesure (pas encore faite), le choix se fait par taille, et rien ne se répète pour autant. */
  once(M.backdrops(R2, l2, { pixels: big }), big); once(M.backdrops(R2, l2), () => 1);
});

test('mosaïque des chiffres : 4 cases quand le carnet a moins de 9 photos, 6 au plus, des photos vives seulement', () => {
  const extra = Array.from({ length: 10 }, (_, i) => ({ id: 'e' + i, name: 'Spot ' + i, country: 'Maroc', sports: ['surf'] }));
  const book = n => { const R = stats({ spots: [...SPOTS, ...extra], sessions: [...BOOK, ...extra.slice(0, n).map((x, i) => ({ spot: x.name, act: 'surf', ts: at(2026, 3, i + 1), id: x.id }))] }); return M.backdrops(R, M.cards(R), { pixels: () => 2e6, vivid: id => id === 'e1' ? 20 : 70 }); };
  const four = book(4), six = book(8);
  assert.equal(four.mosaic.length, 4, '8 photos dans le carnet : ' + four.mosaic); assert.equal(six.mosaic.length, 6, '12 photos : ' + six.mosaic);
  for (const b of [four, six]) assert.ok(!b.mosaic.includes('e1'), 'une photo terne ne prend pas une case');
});

test('carte des chiffres : jamais vide tant qu’une photo reste libre (carnet d’exemple, photos du 15 décembre)', () => {
  /* Le carnet d’exemple des captures : 15 sessions sur 7 spots, deux voyages, huit favoris ; l’éclat mesuré dans l’app le
     15 décembre sur les photos du catalogue (nouvelles photos d’Hossegor, Essaouira, Anchor Point). Toutes les photos vives
     y sont prises par d’autres cartes : la carte des chiffres en montrait aucune (un aplat vide sur 60 % de l’écran). */
  const more = ['biarritz', 'lacanau', 'portcros', 'imsouane', 'dakhla', 'essaouira'].map(id => ({ id, name: id, country: id === 'imsouane' || id === 'dakhla' || id === 'essaouira' ? 'Maroc' : 'France', sports: id === 'portcros' ? ['plongee'] : id === 'dakhla' ? ['kitesurf'] : ['surf', 'kitesurf'] }));
  const step = id => ({ id: 's-' + id, spotId: id }), lvl = (...sp) => Object.fromEntries(sp.map(x => [x, ['3', 1]]));
  const sessions = [['tamraght', 0, 12], ['mirleft', 0, 14], ['mirleft', 1, 3], ['tamraght', 1, 8], ['mirleft', 1, 9], ['hossegor', 5, 21], ['hossegor', 6, 4], ['hossegor', 7, 3], ['hossegor', 7, 5], ['lacanau', 7, 8],
    ['tarifa', 7, 16, 'kitesurf'], ['tarifa', 7, 17, 'kitesurf'], ['hossegor', 7, 24], ['portcros', 8, 12, 'plongee'], ['biarritz', 9, 18]].map(([id, m, d, act = 'surf']) => ({ spot: id, act, ts: at(2026, m, d), id }));
  const R = stats({ spots: [...SPOTS, ...more], sessions, favs: ['anchorpoint', 'tamraght', 'mirleft', 'hossegor', 'tarifa', 'imsouane', 'dakhla', 'essaouira'],
    trips: [{ id: 'm', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [step('tamraght'), step('mirleft'), step('anchorpoint')] }, { id: 'b', name: 'Basque', start: '2026-08-02', end: '2026-08-12', steps: [step('hossegor'), step('biarritz'), step('lacanau')] }],
    table: { anchorpoint: lvl('surf'), tamraght: lvl('surf'), mirleft: lvl('surf'), tarifa: lvl('surf', 'kitesurf'), essaouira: lvl('surf') } });
  const list = M.cards(R), V = { tamraght: 76, mirleft: 84, hossegor: 41, lacanau: 41, tarifa: 43, biarritz: 86, anchorpoint: 64, imsouane: 80, essaouira: 105, portcros: 70, dakhla: 55 };
  const shown = b => b.mosaic.length ? b.mosaic : [b.numbers].filter(Boolean);
  assert.ok(list.includes('numbers'));
  const b = M.backdrops(R, list, { pixels: () => 2e6, vivid: id => V[id] ?? null });
  assert.ok(shown(b).length >= 1, 'la carte des chiffres montre au moins une photo : ' + JSON.stringify(b));
  /* Toutes ternes : une seule, la moins terne, plutôt que rien. */
  const grey = M.backdrops(R, list, { pixels: () => 2e6, vivid: id => (V[id] ?? 40) / 3 });
  assert.equal(shown(grey).length, 1);
  /* Et rien ne se répète pour autant. */
  for (const x of [b, grey]) { const all = [x.cover, ...shown(x), x.spot, x.month, x.trips, ...Object.values(x.thumbs || {}), ...(x.next || []).slice(0, M.shown(x.next.length)).filter(id => !(x.bare || []).includes(id))].filter(Boolean); assert.equal(new Set(all).size, all.length, all.join(', ')); }
  /* Aucune photo du tout : rien à montrer (l’écran recentre alors les chiffres, voir le test de l’écran). */
  assert.deepEqual(M.backdrops(R, list, { pixels: () => 0 }).mosaic, []);
});

test('listes : tout jusqu’à quatre, sinon trois et un lien qui cache au moins deux éléments', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map(M.shown), [1, 2, 3, 4, 3, 3, 3]);
  for (let n = 1; n < 12; n++) assert.ok(n - M.shown(n) === 0 || n - M.shown(n) >= 2, n + ' : jamais « et 1 autre »');
});

test('légende des sports : jamais un groupe à égalité coupé en deux', () => {
  const book = list => stats({ sessions: list.flatMap(([act, n], k) => Array.from({ length: n }, (_, i) => S('hossegor', k, i + 1, act))) });
  /* Paddle, Plongée et Windsurf à égalité derrière Surf et Kitesurf : aucun des trois n’est nommé seul, tous vont dans « Autres sports ». */
  const R = book([['surf', 6], ['kitesurf', 4], ['paddle', 2], ['plongee', 2], ['windsurf', 2]]);
  assert.deepEqual([R.sports.slice(0, 2).map(s => s.id), R.sportShown], [['surf', 'kitesurf'], 2]);
  assert.equal(book([['surf', 6], ['kitesurf', 4], ['paddle', 3], ['plongee', 2]]).sportShown, 3);
  assert.equal(book([['surf', 6], ['kitesurf', 4], ['paddle', 2], ['plongee', 2]]).sportShown, 2);
  assert.equal(book([['surf', 3], ['kitesurf', 3], ['paddle', 3], ['plongee', 3]]).sportShown, 1, 'égalité en tête : le titre la dit, la légende ne tranche pas');
  assert.equal(book([['surf', 6], ['kitesurf', 4]]).sportShown, 2);
  assert.equal(stats().sportShown, 2);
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
  assert.match(js, /const C=M\.countryLine\(S,tr,incl\),land=C\.shown\.length\?C\.shown\.join\(', '\)\+\(C\.more\?'\\u00a0\+'\+nb\(C\.more\):''\):'';/, 'la ligne des pays vient des pays comptés');
  assert.doesNotMatch(js, /S\.countries\.(slice|length)/, 'jamais la liste brute des lieux sous « N pays »');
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
  assert.match(js, /const said=\[author,author&&m\.license\]\.filter\(Boolean\)\.join\(' · '\),credit=where\?\(said\?tr\('Photo \(\{0\}\) : \{1\}',where,said\):tr\('Photo : \{0\}',where\)\):said\?tr\('Photo : \{0\}',said\):'';/, 'la photo quitte l’app avec son auteur et sa licence (et son lieu, si ce n’est pas le spot de l’année)');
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
  assert.match(js, /tr\(fine\(\)\?'Clique pour continuer':'Touche pour continuer'\)/);
  assert.match(js, /send=canFiles\(\)\?\[SHARE,tr\('Partager mon année'\)\]:\[SAVE,tr\('Enregistrer l’image'\)\]/);
  /* Sport : le picto du sport en grand ; deux lignes distinctes pour les autres sports et les sessions sans sport. */
  assert.match(js, /\$\{medal\(top\.id\)\}/); assert.match(js, /assets\/pictos\/sports\/\$\{esc\(id\)\}\.webp/); assert.doesNotMatch(js, /POSE/);
  assert.match(js, /more=S\.sportTotal-shown\.reduce\(\(n,x\)=>n\+x\.count,0\),none=S\.total-S\.sportTotal;/);
  assert.match(js, /name:tr\('Autres sports'\),count:more/); assert.match(js, /name:tr\('Sans sport noté'\),count:none/);
  /* Jury n° 6 : teintes pleines de la charte (pétrole à 100, 60 et 30 % vers le crème), « Autres » en hachures fines, pastilles rondes. */
  /* Légende des sports : trois teintes franches (3:1 au moins sur le jaune), un filet crème entre les parts, « Autres » hachuré. */
  assert.match(css, /\.oy-s1\{background:color-mix\(in srgb,var\(--t-alert\) 88%,var\(--t-ink\)\)\}\.oy-s2\{background:color-mix\(in srgb,var\(--t-bright\) 75%,var\(--t-acc-ink\)\)\}/);
  assert.match(css, /\.oy-split i\+i\{border-left:2px solid var\(--t-cream\)\}/);
  assert.match(css, /\.oy-s3\{background:repeating-linear-gradient\(135deg,var\(--t-acc-ink\) 0 1\.5px,var\(--t-cream\) 1\.5px 4\.5px\)\}/);
  assert.doesNotMatch(css, /\.oy-s\d\{[^}]*(--t-acc\)|background:none)/, 'jamais mêlé au jaune, jamais une case vide');
  assert.match(css, /\.oy-legend i\{width:14px;height:14px;border-radius:50%;/);
  /* Grands titres : corps réduit au-delà de 16 signes, interlignage 1 dès qu’ils passent à la ligne. */
  assert.match(js, /const big=t=>\{const n=String\(t\)\.length;return 'oy-big'\+\(n>16\?' oy-big-l':''\)\+\(n>28\?' oy-big-xl':''\);\};/);
  assert.match(css, /\.oy-big\.oy-big-xl\{font-size:clamp\(34px,/);
  assert.match(css, /\.oy-big\.oy-wrap\{line-height:1;/);
  /* Image : légendes « Sport de l’année » et « Spot de l’année », crédit en bas à droite de la photo, site en pied. */
  assert.match(js, /legend\(tr\('Sport de l’année'\),L,w,CAP\)/); assert.match(js, /legend\(tr\('Spot de l’année'\),spotX,/);
  /* Jury n° 5 : le spot calé sur la 2e colonne des chiffres, une troisième mention vraie (mois le plus actif, sinon jours à
     l’eau) dans le tiers droit, le crédit en bas à gauche de la photo (loin de Poulpy), l’adresse alignée à gauche. */
  assert.match(js, /col=\(E-L\)\/3,X=k=>L\+k\*col,spotX=X\(sport\?1:0\)/);
  assert.match(js, /const busiest=S=>S\.total>=M\.MIN_SESSIONS&&S\.bestMonth!==null&&!S\.bestShared\?\{cap:tr\('Mois le plus actif'\)/);
  /* Jury n° 6 : le crédit court (auteur · licence, sans « from Paris ») en pied, sur la feuille, jamais sur le sujet ; marge
     basse de 72 px ; les chiffres en jaune sur un bandeau pétrole ; le pays entre parenthèses s’efface avant la troisième
     mention ; le calendrier à la hauteur du repère de lieu. */
  assert.match(js, /c\.fillText\(SITE,L,H-72\)/); assert.match(js, /const line=fit\(c,credit,E-L-siteW-48\);c\.fillText\(line,E,H-72\)/);
  assert.doesNotMatch(js, /TOP-22|H-40/); assert.doesNotMatch(js, /textAlign='center'/);
  assert.match(js, /replace\(\/\\s\+from\\s\+\.\+\$\/i,''\)/);
  /* Jury n° 9 : un seul bord droit, 1040 (le bandeau, les mentions, le crédit). v11 : une seule grille de trois colonnes
     égales de L à E pour le bandeau et la rangée Sport / Spot / Mois, chaque case calée à gauche sur sa colonne. */
  assert.match(js, /const E=W-40,\[sport,spot\]=posterFacts\(S\),more=busiest\(S\),col=\(E-L\)\/3/);
  /* Le bord droit ne s’appelle pas R : R est la lecture du carnet passée à poster (zone morte de const, image jamais faite). */
  assert.doesNotMatch(js.slice(js.indexOf('function poster('), js.indexOf('const say=')), /const R=/);
  assert.match(js, /c\.fillStyle=deep;sheet\(c,L-36,TOP\+412,E-\(L-36\),196,28\);/); assert.match(js, /c\.fillStyle=acc;c\.font=font\(800,120,IMPACT\);c\.fillText\(nb\(n\),x,TOP\+526\)/);
  assert.match(js, /const cells=CELLS\(S\),cellX=i=>X\(i\);/); assert.match(js, /thirdX=more\?X\(\(sport\?1:0\)\+\(spot\?1:0\)\):null/);
  assert.doesNotMatch(js, /moreW|cellW|E-36-/, 'plus rien de calé à droite dans la grille');
  assert.doesNotMatch(js, /bandR/);
  assert.match(js, /r=tryFit\(spot,w,TWO\.slice\(0,3\)\)\|\|tryFit\(short,w,TWO\)/);
  assert.match(js, /if\(more\)\{if\(sport\)\{thirdX=L;stack=true;\}else thirdX=null;\}/, 'nom long : le mois passe sous le sport');
  assert.match(js, /sheet\(c,x\+4,V-29,36,34,7\)/);
  assert.match(js, /const alt=posterAlt\(S,thirdX!==null\)/, 'le texte de remplacement dit ce que l’image montre, ni plus ni moins');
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
  assert.match(js, /--h:\$\{n\?Math\.max\(\.1,n\/max\)\.toFixed\(3\):0\}/); assert.match(css, /\.oy-months \.none i\{height:3px;border-radius:2px;background:color-mix\(in srgb,var\(--t-on-main\) 65%,transparent\)\}/);
  /* Ce qui ressemble à un lien en est un : le spot du mois ouvre sa fiche, une ligne de voyage ouvre ce voyage. */
  assert.match(js, /<button type="button" class="oy-where oy-in" data-oy="spot" data-id="\$\{esc\(where\.id\)\}">/);
  /* Voyages : rien n’est un lien sur une photo ; un seul bouton, en bas, ouvre l’onglet Voyages. */
  assert.match(js, /return `<li class="oy-in">\$\{pic\}<span><span class="oy-tname">\$\{cut\(weld\(t\.name\)\)\}<\/span><small class="oy-facts">\$\{facts\(info,\[\],t\.ongoing\?tr\('en cours'\):''\)\}<\/small><\/span><\/li>`;/);
  assert.match(js, /<button type="button" class="oy-link oy-in" data-oy="alltrips">\$\{esc\(own\('Ouvrir mes voyages \(bilan de l’année\)','Ouvrir mes voyages'\)\)\}\$\{CHEV\}<\/button>/);
  assert.match(js, /<button type="button" class="oy-link oy-in" data-oy="favs">\$\{esc\(tr\('Voir mes favoris'\)\)\}\$\{CHEV\}<\/button>/);
  assert.match(js, /<p class="oy-rest oy-in">\$\{esc\(tr\(rest>1\?'et \{0\} autres favoris dans leur meilleure période':'et \{0\} autre favori dans sa meilleure période',nb\(rest\)\)\)\}<\/p>/);
  assert.doesNotMatch(js, /bonne période|aussi dans leur/, 'le même mot que le titre, sans « aussi »');
  assert.match(js, /if\(a==='trip'\)\{const id=b\.dataset\.id;leave\('trip'\);close\(\(\)=>\{try\{window\.OceanTrips\.openTrip\(id\);\}catch\(_\)\{\}\}\);\}/);
  assert.match(trips, /openTrip:id=>\{if\(!active\(\)\.some\(t=>t\.id===id\)\)return;[^}]*window\.OceanNavigation\?\.begin\(\);selected=id;/, 'ouvert depuis la liste (le bilan), le voyage a son entrée d’historique : le Retour ramène à la liste');
  /* Couverture : tout toucher avance. v11 : une tuile (favori, voyage, photo et texte compris) avance toujours, avant le
     test du tiers gauche, qui ne recule qu’en dehors des tuiles. Reprise à la même carte dans le quart d’heure. */
  assert.match(js, /if\(e\.target\.closest\('\.oy-tile,\.oy-c-trips li'\)\)show\(state\.i\+1,1\);\n\s*else if\(state\.i>0&&e\.clientX-r\.left<r\.width\*\.3\)show\(state\.i-1,-1\);else show\(state\.i\+1,1\);/);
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
  /* Jury n° 5 : la carte quittée ne devient jamais transparente, un voile pétrole opaque s’épaissit sur elle. */
  assert.match(css, /@keyframes oy-away\{from\{transform:translate3d\(var\(--wfrom,0px\),0,0\)\}to\{transform:translate3d\(-16%,0,0\)\}\}/);
  assert.match(css, /\.oy-card::after\{content:'';position:absolute;inset:0;z-index:10;background:var\(--t-deep\);opacity:var\(--dim,0\)/);
  assert.match(css, /@keyframes oy-dim\{from\{opacity:var\(--wdim,0\)\}to\{opacity:\.5\}\}/); assert.match(css, /\.oy-card\.was::after\{animation:oy-dim /);
  for (const [, sel, body] of css.matchAll(/(\.oy-card[^{}]*)\{([^{}]*)\}/g)) if (!/[\s>]/.test(sel.trim()) && !sel.includes('::after')) assert.ok(!/(^|;)opacity:/.test(body), 'une carte ne devient pas transparente : ' + sel);
  assert.doesNotMatch(js, /style\.opacity|'gone'/);
  assert.match(js, /const at=new Map\(moving\?cards\.filter\(seen\)\.map\(c=>\[c,pose\(c\)\]\):\[\]\);/);
  assert.doesNotMatch(css, /\.gone/); assert.match(css, /\.oy-card\.drag\{visibility:visible;z-index:3\}/);
  /* Le glissement suit le doigt, finit avec la même courbe dans le temps qui reste ; vers le bas, le bilan se ferme. */
  assert.match(js, /if\(ok\)show\(to,dir,\{dur:Math\.max\(180,Math\.round\(430\*\(1-Math\.min\(1,Math\.abs\(G\.dx\)\/G\.w\)\)\)\)\}\);else settle\(\);/);
  assert.match(js, /else if\(!cancel&&\(G\.dy>90\|\|G\.dy>24&&v>\.5\)\)close\(\);/);
  assert.match(js, /if\(!b&&Date\.now\(\)-\(state\.swiped\|\|0\)<350\)return;/, 'après un geste, seul le clic sur la scène est ignoré, pas un bouton');
  assert.match(js, /if\(still\(\)\)return;\n\s*if\(g\.mode==='x'\)follow\(\);else drop\(\);/, 'mouvement réduit : le geste marche, sans suivi');
  assert.match(css, /isolation:isolate;touch-action:none;/); assert.match(css, /\.oy-body\{touch-action:none\}\.oy-body\.oy-scroll\{touch-action:pan-y\}/);
  /* Ouverture : le fond avec la scène ; fermeture : un fondu court, coupé en mouvement réduit. */
  assert.match(css, /\.oy::backdrop\{background:transparent\}/);
  /* Jury n° 5 : à l’ouverture, le voile est opaque d’emblée (le dialogue ne passe plus en fondu) ; la photo de la bannière grandit
     jusqu’à la couverture, transform seulement, l’image contre-déformée (jamais étirée) ; la feuille monte du bas. */
  assert.doesNotMatch(css, /\.oy\.opening\{animation/);
  assert.match(css, /\.oy\.opening\.oy-plain \.oy-card\.on\.first>\.oy-body\{animation:oy-rise /);
  assert.match(js, /const from=!still\(\)&&at<=0\?launch\(R\):null;/); assert.match(js, /outer\.push\(\{offset:t,transform:`translate\(/); assert.match(js, /inner\.push\(\{offset:t,transform:`translate\(/);
  assert.match(js, /im\.dataset\.id!==R\.back\.cover\)return null;/, 'seulement si la bannière montre bien la photo de la couverture');
  assert.match(css, /@media \(min-width:760px\)\{[^]*\.oy-veil\{background:color-mix\(in srgb,var\(--t-deep\) 94%,transparent\)\}/, 'grand écran : la page ne se lit plus derrière la carte');
  assert.match(css, /\.oy\.closing\{animation:oy-shut \.18s /); assert.match(js, /if\(still\(\)\)\{shut\(\);return;\}/);
  assert.match(css, /body\.reduce-motion \.oy \*,body\.reduce-motion \.oy-entry \*,body\.reduce-motion \.oy\{animation:none!important/);
  assert.match(css, /\.oy-card\.on \.oy-split\{animation:oy-wide \.4s \.18s /);
  assert.match(css, /@media \(hover:hover\) and \(pointer:fine\)\{\.oy-entry:hover>img\{transform:scale\(1\.04\)\}\}/);
  assert.doesNotMatch(css, /(^|\n)\.oy-entry:hover>img/);
  /* Graphique des mois : le bloc ne bouge pas ; les barres poussent une fois la carte arrivée, chaque chiffre en fondu au bout de sa barre. */
  assert.match(js, /<div class="oy-months" role="img"/);
  /* Tout est posé avant 0,9 s : décembre (d = 11) finit à 0,26 + 0,11 + 0,36 = 0,73 s, son chiffre à 0,62 + 0,11 + 0,1 = 0,83 s. */
  assert.match(css, /\.oy-card\.on \.oy-months i\{animation:oy-grow \.36s [^}]*animation-delay:calc\(\.26s \+ var\(--d\)\*10ms\)\}/);
  assert.match(css, /\.oy-card\.on \.oy-months b\{animation:oy-open \.1s linear both;animation-delay:calc\(\.62s \+ var\(--d\)\*10ms\)\}/);
  /* L’image : le sport et le spot en deux mentions, jamais une seule ligne qui les associe. */
  assert.doesNotMatch(js, /posterLine/); assert.match(js, /const posterFacts=S=>\[/);
  /* Jury n° 5. Pictos des sports en vecteurs (nets à 300 px), sur la carte comme sur l’image ; plus de picto en pixels sur l’image. */
  for (const id of ['surf', 'bodyboard', 'baignade', 'paddle', 'kayak', 'snorkeling', 'plongee', 'kitesurf', 'windsurf']) assert.match(js, new RegExp('\\n    ' + id + ":\\['M"), 'picto vectoriel : ' + id);
  assert.match(js, /\$\{picto\(id\)\|\|/); assert.match(js, /drawPicto\(c,S\.sports\[0\]\.id,/); assert.doesNotMatch(js, /get\(S\.sports\[0\]\?'assets/);
  /* « et 8 autres » en texte, pas une pastille jaune ; « Surf en janvier · Espagne » ; égalités de la légende jamais coupées. */
  assert.match(js, /esc\(tr\(more>1\?'et \{0\} autres':'et \{0\} autre',nb\(more\)\)\)/); assert.doesNotMatch(css, /\.oy-more\{[^}]*--t-acc\)/);
  assert.match(js, /\[sportName\(season\(n\)\),n\.spot\.country\?tr\(n\.spot\.country\):''\]/, 'sous la tuile : « Surf · Maroc »');
  assert.match(js, /shown=S\.sports\.slice\(0,S\.sportShown\|\|3\)/);
  /* Quatre voyages ou quatre favoris : tous montrés ; le lien n’existe qu’à partir de deux cachés. */
  assert.match(js, /shown=S\.trips\.slice\(0,M\.shown\(S\.trips\.length\)\)/); assert.match(js, /shown=list\.slice\(0,M\.shown\(list\.length\)\)/);
  assert.doesNotMatch(js, /'et \{0\} autre voyage'|'et \{0\} autre favori'/);
  /* Un toucher d’avance ne sort pas du bilan : une demi-seconde après l’arrivée d’une carte, ses sorties ne répondent pas au doigt. */
  assert.match(js, /if\(e\.detail>0&&EXITS\.includes\(a\)&&performance\.now\(\)-\(state\.shownAt\|\|0\)<500\)return;/);
  /* Carte des chiffres : deux photos et plus en mosaïque (deux côte à côte), une seule en grand, aucune : les chiffres en très
     grand au milieu de la carte (solo), jamais un aplat vide au-dessus. */
  assert.match(js, /mosaic=tiles\.length>=2,solo=!mosaic&&!photo\(back\.numbers,960\)/); assert.match(js, /<div class="oy-body\$\{solo\?' oy-solo':''\}">/);
  assert.match(css, /\.oy-mosaic\.oy-n2\{grid-template-columns:minmax\(0,1fr\);grid-template-rows:repeat\(2,minmax\(0,1fr\)\)\}/, 'deux photos : deux bandes sur toute la largeur');
  assert.match(css, /\.oy-c-numbers:has\(\.oy-solo\) \.oy-bg\{display:none\}/); assert.match(css, /\.oy-c-numbers \.oy-body\.oy-solo\{flex:1 1 auto;max-height:none;margin-top:0;justify-content:center;/);
  /* Voyages sans grande photo : des cartes postales sur la crème (photo, puis le nom à côté, jamais sur la photo : aucun voile),
     une ou deux en grand ; les favoris, eux, en tuiles photo sur le pétrole (pas la même forme). */
  assert.match(css, /\.oy-c-trips \.oy-flat ul\{flex:1 1 0;/); assert.match(css, /\.oy-c-trips \.oy-flat li img,\.oy-c-trips \.oy-flat li \.oy-noimg\{width:auto;height:auto;flex:0 0 40%;/);
  assert.match(css, /\.oy-c-trips \.oy-flat ul\.oy-wide li\{flex-direction:column;/); assert.match(js, /wide=flat&&shown\.length<=2/);
  /* Jury n° 8 : aucune flèche ni pastille sur une photo, la toucher fait avancer ; le voile des favoris ne couvre que la bande
     du nom ; sous le nom, « Surf · Maroc » sur une ligne. */
  assert.match(js, /`<div class="oy-tile">\$\{pic\(n,k\)\}<p class="oy-cap">/); assert.doesNotMatch(js, /<button type="button" data-oy="(trip|spot)"/);
  assert.match(css, /\.oy-tile::after\{content:'';position:absolute;inset:auto 0 0 0;height:92px;/);
  assert.match(css, /\.oy-tiles small\{display:block;[^}]*white-space:nowrap\}/);
  assert.match(js, /b\.textContent=w\.join\(' '\)\.replace\(\/\[\\s,;:·–—-\]\+\$\/,''\)\+'…'/);
  /* Petit téléphone : le titre des voyages en tuiles ne saute pas ; les dates du spot en texte simple ; dates à la britannique. */
  assert.match(css, /\.oy-c-share \.oy-body,\.oy-c-trips \.oy-body\.oy-flat\{padding-top:calc\(env\(safe-area-inset-top,0px\) \+ 66px\)\}/);
  assert.match(js, /per=Math\.ceil\(days\.length\/Math\.ceil\(days\.length\/3\)\)/); assert.match(js, /\.join\(' · '\)\}\$\{k===rows\.length-1&&more>0\?` <span class="oy-more">/);
  assert.doesNotMatch(css, /\.oy-days>span\{padding/);
  assert.match(js, /const dates=\(\)=>\/\^en\\b\/i\.test\(locale\(\)\)\?'en-GB':locale\(\);/);
  /* Titre du spot : sans le pays déjà dit dessous, traits d’union insécables. */
  assert.match(js, /name=glue\(bare\(p\.name,p\.country\)\)/);
  /* Mouvement : la feuille monte de 35 % au rythme de la photo ; Poulpy opaque dès le premier quart ; la barre et la croix
     changent de couleur d’un coup au milieu du glissement ; la carte d’avant reste dessous tant que la quittée arrive. */
  assert.match(css, /@keyframes oy-rise\{from\{transform:translate3d\(0,35%,0\)\}/); assert.match(css, /\.oy\.opening\.oy-plain \.oy-card\.on\.first>\.oy-body\{animation:oy-rise \.35s cubic-bezier\(\.33,1,\.68,1\) both\}/);
  assert.match(css, /@keyframes oy-perch\{0%\{opacity:0;transform:translate3d\(0,12px,0\)\}25%\{opacity:1\}/); assert.match(css, /\.oy-card\.on \.oy-poulpy\{animation:oy-perch /);
  /* Barre et croix dessinées dans chaque carte : elles glissent avec elle, jamais de couleur d’emprunt sur la carte jaune. */
  assert.match(js, /const chrome=\(list,k\)=>`<div class="oy-chrome" aria-hidden="true"><div class="oy-bars">/);
  assert.match(css, /\.oy-close\{[^}]*background:none;color:transparent;/); assert.doesNotMatch(css, /background-color \.3s/);
  /* v11 : barre de 4 px ; le reste, un trait de 2 px centré, à 3:1 au moins sur son fond (crème à 60 % sur photo, encre à
     65 % sur le jaune, pétrole à 60 % sur la crème) ; le fait et la carte en cours en encre pleine sur les 4 px. */
  assert.match(css, /\.oy-bars i\{--rest:color-mix\(in srgb,var\(--t-on-main\) 60%,transparent\);flex:1;height:4px;border-radius:2px;background:linear-gradient\(var\(--rest\),var\(--rest\)\) 0 50%\/100% 2px no-repeat;/);
  assert.match(css, /\.oy-bars b\{display:block;height:100%;background:var\(--t-on-main\);/);
  assert.match(css, /\.oy-c-sport \.oy-bars i\{--rest:color-mix\(in srgb,var\(--t-acc-ink\) 65%,transparent\)\}/, 'carte jaune : le reste à 3:1');
  assert.match(css, /\.oy-c-trips:has\(\.oy-flat\) \.oy-bars i\{--rest:color-mix\(in srgb,var\(--t-main\) 60%,transparent\)\}/);
  assert.doesNotMatch(css, /acc-ink\) 30%|RESTE_/, 'plus d’encre à 30 %, et les valeurs mesurées écrites');
  /* Carte jaune sous le voile : 0,3 au plus. v11 : ouverture immédiate, l’envol prend l’image de la bannière elle-même
     (twin : même adresse, sinon une copie en canvas), jamais sauté, jamais rechargé. */
  assert.match(js, /const dimMax=c=>c&&c\.dataset\.card==='sport'\?\.3:\.5;/);
  assert.doesNotMatch(js, /Promise\.race\(\[typeof im\.decode|pending/);
  assert.match(js, /if\(from\)from\.img=twin\(from\.el\);\n\s*build\(R,at,from&&from\.img\?from:null\);/);
  assert.match(js, /function twin\(im\)\{\n\s*const c=document\.createElement\('img'\);c\.alt='';c\.decoding='sync';c\.src=im\.currentSrc\|\|im\.src;if\(c\.complete&&c\.naturalWidth\)return c;/);
  assert.match(css, /\.oy \.oy-bg :is\(img,canvas\)\.oy-fly\{/);
  /* Fermeture : le fond devient translucide pendant le geste ; depuis la couverture, l’envol à l’envers vers la bannière. */
  assert.match(js, /function homeward\(\)\{/); assert.doesNotMatch(js, /function shrink\(/); assert.match(css, /\.oy-veil\{position:fixed;inset:0;background:var\(--t-scrim\);opacity:var\(--veil,1\)\}/);
  assert.match(css, /\.oy-card\.oy-hold\{visibility:visible;z-index:0\}/); assert.match(js, /keep=moving&&open&&!on&&!isOld&&\(c\.classList\.contains\('was'\)\|\|c\.classList\.contains\('oy-hold'\)\)/);
  assert.match(css, /\.oy-c-numbers \.oy-bg\{max-height:54%\}/); assert.match(css, /\.oy-c-numbers \.oy-bg\+\.oy-body:not\(\.oy-solo\)\{flex:1 0 auto;justify-content:center\}/);
  assert.doesNotMatch(css, /\.oy-bg\+\.oy-body[ >{]/, 'les règles de la photo seule ne touchent pas les chiffres sans photo (solo)');
  assert.doesNotMatch(css, /\.oy-flat\{justify-content:center\}|oy-body\.oy-flat\{justify-content:center\}/);
  assert.match(js, /wide\?`<img src="\$\{esc\(photo\(id,960\)\)\}"\$\{srcset\(id\)\}/, 'carte postale en grand : la photo en grand');
  /* Chiffres : la largeur du nombre final est réservée d’avance. */
  assert.match(js, /<b style="--w:\$\{String\(nb\(n\)\)\.length\}ch">/); assert.match(css, /\.oy-figs b\{display:grid;justify-items:start;min-width:var\(--w,0\);/);
  /* Grand écran : « Clique pour continuer ». Noms des sports propres au bilan, cohérents en anglais. Tournures du jury. */
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  assert.deepEqual(['Surf', 'Kitesurf', 'Plongée', 'Windsurf', 'Paddle'].map(k => en[k + ' (bilan de l’année)']), ['Surfing', 'Kitesurfing', 'Diving', 'Windsurfing', 'Paddleboarding']);
  assert.equal(es['Ton carnet {0}'], 'Tu bitácora {0}'); assert.equal(es['Le plus souvent : {0}'], 'Sobre todo en {0}');
  assert.equal(en['{0} jour de voyage'], '{0} day of travel'); assert.equal(en['{0} jours de voyage'], '{0} days of travel');
  assert.equal(es['Voir mes favoris'], 'Ver mis favoritos'); assert.equal(es['À l’eau {0} mois sur 12.'], '{0} de 12 meses en el agua.');
  /* Jury n° 9 : « meilleure période », le mot du titre, dans chaque langue, sans « aussi » ; « See my trips ». */
  assert.equal(en['et {0} autres favoris dans leur meilleure période'], 'and {0} more favourites in their best season');
  assert.equal(es['et {0} autres favoris dans leur meilleure période'], 'y {0} favoritos más en su mejor época');
  assert.ok(en['En {0}, {1} de tes favoris sont dans leur meilleure période.'].includes('best season') && es['En {0}, {1} de tes favoris sont dans leur meilleure période.'].includes('mejor época'));
  for (const d of [en, es]) for (const k of ['et {0} autres favoris dans leur meilleure période', 'et {0} autre favori dans sa meilleure période']) assert.ok(!/\b(too|also|también)\b/i.test(d[k]), k);
  assert.equal(en['Ouvrir mes voyages (bilan de l’année)'], 'See my trips'); assert.equal(en['Ouvrir mes voyages'], 'Open my trips', 'Poulpy garde son libellé');
  assert.equal(en['L’image contient seulement ce que tu vois ici.'], 'The image contains only what you see here.');
  assert.equal(en['Clique pour continuer'], 'Click to continue');
  for (const d of [en, es]) for (const k of ['Clique pour continuer', 'et {0} autres', '{0} en {1}', 'Mois le plus actif', 'Jours à l’eau']) assert.ok(d[k], k);
  assert.ok(!/\b(su|usted)\b/i.test(['Tu bitácora {0}', 'Haz clic para continuar'].map(k => es[k] || k).join(' ')));
  /* Les mots techniques (polices, nom de marque) ne passent pas par la traduction. */
  assert.ok(!/'[^']*(Barlow Condensed|Figtree)[^']*'/.test(js), 'les polices viennent des jetons --impact et --body');
});

test('jury n° 9 : la ligne des pays tombe juste avec le nombre affiché (outre-mer compté avec la France)', () => {
  const far = [
    { id: 'stpierre', name: 'Épaves de la rade de Saint-Pierre', country: 'Martinique', sports: ['plongee'] },
    { id: 'malendure', name: 'Malendure', country: 'Guadeloupe', sports: ['plongee'] },
    { id: 'peniche', name: 'Peniche', country: 'Portugal', sports: ['surf'] },
    { id: 'cagliari', name: 'Poetto', country: 'Italie', sports: ['surf'] },
    { id: 'milos', name: 'Milos', country: 'Grèce', sports: ['snorkeling'] },
  ];
  const spots = [...SPOTS, ...far], go = (id, m, d) => ({ spot: id, act: 'surf', ts: at(2026, m, d), id });
  /* Maroc, France, Martinique, Guadeloupe, Portugal : 3 pays, et 3 entrées. */
  const book = [S('anchorpoint', 0, 12), S('anchorpoint', 0, 13), S('hossegor', 7, 3), S('hossegor', 7, 4), go('stpierre', 6, 2), go('malendure', 6, 9), go('peniche', 7, 1)];
  const R = M.stats({ year: 2026, now: NOW, sessions: book, spots }), line = M.countryLine(R);
  assert.deepEqual(R.countries, ['France', 'Maroc', 'Guadeloupe', 'Martinique', 'Portugal'], 'les lieux du carnet, inchangés');
  assert.equal(R.countryCount, 3);
  /* v11 : la métropole fait partie du groupe (Hossegor) : « France (dont …) », jamais « France (Guadeloupe, Martinique) »,
     qui se lirait « la France, c’est-à-dire ces îles ». Le chiffre ne bouge pas. */
  assert.deepEqual(line, { shown: ['France (dont Guadeloupe, Martinique)', 'Maroc', 'Portugal'], more: 0 });
  assert.deepEqual(R.homes, [true, false, false]);
  assert.equal(line.shown.length + line.more, R.countryCount, 'nombre affiché = entrées visibles + N');
  /* La Martinique seule de son pays : son nom ne change pas. */
  const alone = M.stats({ year: 2026, now: NOW, sessions: [S('anchorpoint', 0, 12), go('stpierre', 6, 2), go('stpierre', 6, 3)], spots });
  assert.deepEqual(M.countryLine(alone), { shown: ['Martinique', 'Maroc'], more: 0 }); assert.equal(alone.countryCount, 2);
  /* Sans la métropole, deux lieux d’outre-mer : un seul pays, rangés sous la France (jamais « Martinique (Guadeloupe) »). */
  const isles = M.stats({ year: 2026, now: NOW, sessions: [go('stpierre', 6, 2), go('stpierre', 6, 3), go('malendure', 6, 9)], spots });
  assert.deepEqual([isles.countryCount, M.countryLine(isles).shown], [1, ['France (Martinique, Guadeloupe)']]);
  /* Au-delà de quatre pays : trois entrées et « +N », qui compte des pays (Italie, Grèce), jamais des lieux. */
  const many = M.stats({ year: 2026, now: NOW, sessions: [...book, S('tarifa', 7, 16, 'kitesurf'), go('cagliari', 8, 1), go('milos', 8, 2)], spots }), ml = M.countryLine(many);
  assert.equal(many.countryCount, 6); assert.equal(ml.shown.length, 3); assert.equal(ml.more, 3);
  assert.equal(ml.shown.length + ml.more, many.countryCount);
  assert.ok(ml.more >= 2, 'jamais « +1 »');
  /* La traduction passe par chaque nom. */
  assert.equal(M.countryLine(R, n => n.toUpperCase()).shown[0], 'FRANCE (dont GUADELOUPE, MARTINIQUE)');
  /* La tournure « dont » vient de l’écran (traduite) : elle reçoit le pays et les lieux traduits, puis les noms bruts
     (l’accord espagnol en dépend). */
  const seen = []; const viaIncl = M.countryLine(R, n => n.toUpperCase(), (k, places, raw) => { seen.push([k, places, raw]); return k + ' [' + places.join('+') + ']'; });
  assert.deepEqual(viaIncl.shown[0], 'FRANCE [GUADELOUPE+MARTINIQUE]'); assert.deepEqual(seen, [['FRANCE', ['GUADELOUPE', 'MARTINIQUE'], ['Guadeloupe', 'Martinique']]]);
  /* Un seul lieu d’outre-mer avec la métropole : « France (dont Martinique) » ; l’outre-mer seul reste inchangé (plus haut). */
  const one = M.stats({ year: 2026, now: NOW, sessions: [S('hossegor', 7, 3), go('stpierre', 6, 2)], spots });
  assert.deepEqual([one.countryCount, M.countryLine(one).shown], [1, ['France (dont Martinique)']]);
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  assert.equal(en['{0} (dont {1})'], '{0} (including {1})'); assert.equal(es['{0} (dont {1})'], '{0} (incluida {1})');
  assert.equal(es['{0} (dont {1}) (masculin)'], '{0} (incluido {1})'); assert.equal(es['{0} (dont {1}) (pluriel)'], '{0} (incluidas {1})'); assert.equal(es['{0} (dont {1}) (pluriel masculin)'], '{0} (incluidos {1})');
  for (const k of ['{0} (dont {1}) (masculin)', '{0} (dont {1}) (pluriel)', '{0} (dont {1}) (pluriel masculin)']) assert.equal(en[k], '{0} (including {1})');
  assert.match(read('annee.js'), /const MASC=\/\^saint-\(martin\|barthelemy\)\$\/;/);
  /* L’image partagée ne liste pas de noms de pays : seulement le même nombre. */
  const js = read('annee.js'); assert.doesNotMatch(js.slice(js.indexOf('function poster(')), /countries|countryLine/);
});

test('jury n° 9 : mosaïque des chiffres, chaque case une grande photo, celles prises sous l’eau en dernier', () => {
  const extra = Array.from({ length: 6 }, (_, i) => ({ id: 'e' + i, name: 'Spot ' + i, country: 'Maroc', sports: ['surf'] }));
  const R = stats({ spots: [...SPOTS, ...extra], sessions: [...BOOK, ...extra.map((x, i) => ({ spot: x.name, act: 'surf', ts: at(2026, 3, i + 1), id: x.id }))] }), list = M.cards(R);
  const px = id => (id === 'e1' || id === 'e2' ? 6e5 : 2e6);
  const b = M.backdrops(R, list, { pixels: px, vivid: id => (id === 'e0' ? 95 : 60), under: id => id === 'e0' });
  assert.ok(b.mosaic.length >= 2);
  for (const id of b.mosaic) assert.ok(px(id) >= 1e6, 'petite photo dans une case : ' + id);
  assert.ok(!b.mosaic.includes('e0') || b.mosaic.indexOf('e0') === b.mosaic.length - 1, 'la photo sous l’eau, la plus vive, passe en dernier : ' + b.mosaic);
  /* Une seule grande photo libre : seule, jamais une mosaïque d’une case. */
  const one = M.backdrops(R, list, { pixels: id => (id === 'e3' ? 2e6 : 6e5) });
  assert.deepEqual([one.mosaic, one.numbers].map(x => x && (Array.isArray(x) ? x.length : x)), [0, one.numbers]);
  /* L’écran : la case charge la photo à sa taille (hauteur × format), jamais une vignette « 50vw » agrandie. */
  const js = read('annee.js');
  assert.doesNotMatch(js, /\$\{tiles\.length%2&&!i\?100:50\}vw/);
  assert.match(js, /const fitPx=\(p,w,h\)=>\{const \[W,H\]=card\(\);return Math\.ceil\(Math\.max\(W\*w,H\*h\*ratio\(p\)\)\*1\.11\)\+'px';\};/);
  assert.match(js, /tiles\.map\(\(id,i\)=>photo\(id,960\)\?img\(meta\(id\),wide\(i\)\?1:\.5,\.62\/rows,` data-id="\$\{esc\(id\)\}"`\):''\)/);
});

test('jury n° 9 : petits textes, lignes de faits, « à ce jour », tuile jamais vide', () => {
  const js = read('annee.js'), css = read('annee.css');
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  /* Pas de ponctuation avant « … » : la coupe au mot comme la coupe à la lettre retirent , ; : · – et l’espace ; un nom sur
     deux lignes (voyage) est mesuré en hauteur aussi. */
  assert.match(js, /b\.textContent=w\.join\(' '\)\.replace\(\/\[\\s,;:·–—-\]\+\$\/,''\)\+'…'/);
  assert.match(js, /b\.textContent=t\.replace\(\/\[\\s,;:·–—-\]\+\$\/,''\)\+'…'/);
  assert.match(js, /over=\(\)=>b\.scrollWidth>b\.clientWidth\+1\|\|b\.scrollHeight>b\.clientHeight\+1/);
  assert.doesNotMatch(js, /trimEnd\(\)\+'…'/);
  for (const sample of ['Surf d’hiver au Maroc avec toute la bande,', 'Grand tour ;', 'Été basque –', 'Kite · ']) assert.ok(!/[\s,;:·–—-]…$/.test(sample.replace(/[\s,;:·–—-]+$/, '') + '…'), sample);
  /* Jamais de « · » en fin de ligne : une seule fonction (facts) pour la bannière, les chiffres, le spot et les voyages ;
     chaque fait entier, son point posé devant lui dans une marge que la ligne cache. */
  assert.match(js, /const facts=\(list,free=\[\],tag=''\)=>`<span class="oy-fx">\$\{tag\?`<em class="oy-now">\$\{esc\(tag\)\}<\/em>`:''\}/);
  assert.match(js, /<span class="oy-facts">\$\{facts\(line\)\}<\/span>/, 'bannière');
  assert.match(js, /<p class="oy-foot oy-facts oy-in">\$\{facts\(\[land,/, 'chiffres');
  assert.match(js, /<p class="oy-lead oy-facts oy-in">\$\{facts\(\[p\.country/, 'spot');
  assert.match(js, /<span class="oy-tname">\$\{cut\(weld\(t\.name\)\)\}<\/span><small class="oy-facts">\$\{facts\(info,\[\],t\.ongoing\?tr\('en cours'\):''\)\}<\/small>/, 'voyages');
  assert.doesNotMatch(js, /\.filter\(Boolean\)\.join\(' · '\);\n    return `<button type="button" class="oy-entry"/);
  assert.match(css, /\.oy-facts\{display:block;overflow:hidden\}/);
  const shift = css.match(/\.oy-fx\{display:block;margin-left:-([\d.]+)em\}/), dot = css.match(/\.oy-fx>span::before\{content:'·';display:inline-block;width:([\d.]+)em;/);
  assert.ok(shift && dot && shift[1] === dot[1], 'le point du premier fait d’une ligne tombe dans la marge cachée');
  assert.match(css, /\.oy-fx>span\{white-space:nowrap\}/);
  /* Un fait libre trop long (liste de pays) passe à la ligne en bloc décalé : sa suite n’entre jamais dans la marge cachée
     (« …France (Martinique), Espagne », jamais « spagne »). */
  assert.match(css, /\.oy-fx>\.oy-free\{display:inline-block;white-space:normal;padding-left:\.51em\}/); assert.match(css, /\.oy-fx>\.oy-free::before\{margin-left:-\.51em\}/);
  /* v11 : « En cours » ouvre la ligne des faits, une pastille sans « · » (jamais collée au nom : « Noël au / soleil ») ;
     le nom passe par weld (« au soleil » ne se coupe pas). */
  assert.doesNotMatch(js, /t\.ongoing\?tr\('en cours'\):''\]/); assert.doesNotMatch(js, /\$\{t\.ongoing\?`<em class="oy-now">/);
  assert.match(css, /\.oy-tname\{display:block;min-width:0\}/); assert.match(css, /\.oy-now\{display:inline-block;margin:0 0 0 \.51em;/); assert.match(css, /\.oy-now\+span::before\{visibility:hidden\}/);
  const weld = new Function('return ' + js.match(/const weld=(t=>[^;]+;)/)[1].slice(0, -1))();
  assert.equal(weld('Noël au soleil'), 'Noël au\u00a0soleil'); assert.ok(!/ au$/.test(weld('Noël au soleil').split(' ')[0]));
  /* « 56 jours de voyage à ce jour » quand un voyage est en cours (ses jours à venir ne comptent pas). */
  const R = stats({ trips: [{ id: 'n', name: 'Noël', start: '2026-12-10', end: '2026-12-22', steps: [{ id: 's', spotId: 'tarifa' }] }], sessions: [...BOOK, S('tarifa', 11, 12, 'kitesurf')] });
  assert.deepEqual([R.trips[0].ongoing, R.tripDays], [true, 5]);
  assert.match(js, /S\.trips\.some\(t=>t\.ongoing\)\?tr\(S\.tripDays>1\?'\{0\} jours de voyage à ce jour':'\{0\} jour de voyage à ce jour'/);
  assert.equal(en['{0} jours de voyage à ce jour'], '{0} days of travel so far'); assert.equal(es['{0} jours de voyage à ce jour'], '{0} días de viaje hasta hoy');
  /* Tuile d’un favori dont la photo est déjà montrée : une autre grande photo du spot, sinon la même ; jamais une case vide.
     Les photos de la carte suivante sont chargées et décodées d’avance, une photo en retard entre en fondu de 200 ms. */
  assert.match(js, /const o=bare\.has\(n\.id\)&&other\(n\.id\),p=o\|\|\(photo\(n\.id,960\)\?meta\(n\.id\):null\);/);
  assert.match(js, /\(\+p\.width\|\|0\)\*\(\+p\.height\|\|0\)>=1e6/);
  assert.match(js, /ready\(cards\[i\],cards\[i\+1\],fresh\);/); assert.match(js, /if\(im\.loading==='lazy'\)im\.loading='eager';if\(!im\.complete&&!im\._oyDec\)/);
  assert.match(css, /\.oy \.oy-card img\.oy-late\{opacity:0;animation-play-state:paused!important\}/); assert.match(css, /\.oy \.oy-card img\.oy-lit\{transition:opacity \.2s linear\}/);
  assert.match(js, /const PICS='[^']*img\.oy-poulpy'/); assert.match(css, /\.oy \.oy-card img\.oy-poulpy\.oy-late\{animation:none;opacity:0\}/);
  /* Hossegor à 375 px : le passant du bord gauche sort du cadre ; Tarifa : le point vertical tout en haut, le sac du bas de
     la photo sort du cadre (réglages liés au fichier de la photo). */
  assert.match(js, /const FRAME=\{'assets\/spots\/hossegor\.webp':'62% 50%','assets\/spots\/tarifa\.webp':'50% 0%'\};/);
});

test('jury n° 9 : mouvement, une barre à la fois, fermeture opaque, ouverture sans fondu laiteux', () => {
  const js = read('annee.js'), css = read('annee.css');
  /* Une seule barre et une seule croix : celles de la carte qui s’en va disparaissent dès la première image. */
  assert.match(css, /\.oy-card\.was \.oy-chrome,\.oy-card\.oy-hold \.oy-chrome,\.oy-card\.drag:not\(\.on\) \.oy-chrome\{visibility:hidden\}/);
  /* Décalage d’entrée de la carte jaune : 24 px. */
  assert.match(css, /@keyframes oy-slide\{from\{transform:translate3d\(24px,0,0\)\}/); assert.doesNotMatch(css, /translate3d\(56px/);
  /* Fermeture vers la bannière : le contenu (textes, barre, croix) s’efface dans les 100 premières ms. */
  assert.match(css, /\.oy\.oy-shrink \.oy-cards>\.oy-card\.on>\.oy-body>\*,\.oy\.oy-shrink \.oy-cards>\.oy-card\.on>\.oy-chrome\{animation:oy-shut \.1s linear both\}/);
  assert.ok(css.lastIndexOf('.oy.oy-shrink .oy-cards>') > css.lastIndexOf('.oy-card.on.oy-c-numbers .oy-body>.oy-foot{animation-delay'), 'le fondu de fermeture vient après les entrées');
  assert.match(css, /@keyframes oy-gone\{to\{opacity:0\}\}/); assert.match(css, /\.oy\.oy-shrink>\.oy-prev,\.oy\.oy-shrink>\.oy-next\{animation:oy-gone \.1s linear both;pointer-events:none\}/);
  /* v11, rafale h : la tirée n’efface plus rien (drop sans ink) ; lâchée sous 90 px, la carte revient telle quelle. */
  assert.doesNotMatch(js, /\binks\b|unink|\bink\(/); assert.match(js, /function drop\(\)\{const s=dlg\.querySelector\('\.oy-stage'\),d=Math\.max\(0,g\.dy\),p=Math\.min\(1,d\/g\.h\);s\.style\.translate=/);
  /* Depuis la couverture, bannière visible : un clone de la bannière, une seule durée (340 ms) et une seule courbe pour
     le déplacement, l’échelle et la découpe, après 100 ms où il apparaît et où le contenu s’efface ; « 2026 / Voir » dans
     les 120 dernières ms ; le clone part avec le dialogue (aucun fondu final). */
  const home = js.slice(js.indexOf('function homeward('), js.indexOf('/* L’image à partager, en grand'));
  assert.match(home, /const HOLD=100,FLY=340,o=\{duration:FLY,delay:HOLD,easing:'cubic-bezier\(\.4,0,\.2,1\)',fill:'both'\};/);
  assert.match(home, /home\.animate\(\[\{opacity:0\},\{opacity:1\}\],\{duration:HOLD,easing:'linear',fill:'backwards'\}\);/);
  assert.match(home, /face\.animate\(\[\{opacity:0\},\{opacity:0,offset:\(FLY-120\)\/FLY\},\{opacity:1\}\]/);
  assert.match(home, /up\.push\(\{offset:t,transform:`scale\(\$\{\(1\/sx\)/, '« 2026 / Voir » contre-déformés, jamais étirés');
  assert.match(home, /a\.finished\.then\(shut,shut\);/); assert.doesNotMatch(home, /FADE|CUT/);
  assert.match(home, /if\(!state\|\|state\.list\[state\.i\]!=='cover'\)return false;/);
  assert.match(js, /if\(!afterClose&&banner\(\)&&homeward\(\)\)\{closing=setTimeout\(shut,1000\);return;\}/);
  /* Ailleurs : la carte descend de 40 px et s’efface en 180 ms, le voile avec elle. */
  assert.match(js, /s\.animate\(\[\{transform:'translateY\(0px\)'\},\{transform:'translateY\(40px\)'\}\],\{duration:180,easing:'cubic-bezier\(\.4,0,1,1\)',fill:'forwards',composite:'add'\}\);/);
  assert.match(css, /\.oy\.closing\{animation:oy-shut \.18s cubic-bezier\(\.4,0,1,1\) both;pointer-events:none\}/);
  assert.doesNotMatch(css, /\.oy\.oy-shrink \.oy-stage\{/);
  /* Ouverture : le voile d’abord (90 ms), la feuille opaque dès sa première image (aucun fondu), « 2026 / Voir » qui
     s’efface en 60 ms dès la première image (v11), toujours en courbe. */
  assert.match(css, /\.oy\.opening \.oy-veil\{animation:oy-open \.09s linear both\}/);
  assert.doesNotMatch(js, /sheet\.push\(\{offset:t,opacity/);
  assert.match(js, /gh\.push\(\{offset:t,opacity:\(Math\.max\(0,1-t\*350\/60\)\*\*2\)/);
  /* La fin de l’envol ne relance jamais l’entrée sans envol (feuille qui redescend, photo qui repart de zéro). */
  assert.doesNotMatch(css, /opening:not\(\.flying\)/); assert.match(js, /dlg\.classList\.toggle\('oy-plain',!from\);/);
});

test('v11 : l’image à partager ne prend la photo du spot de l’année que si elle est vive ; sinon celle de la couverture, et son lieu est nommé', () => {
  const R = stats({ trips: [{ id: 'a', name: 'Maroc', start: '2026-01-10', end: '2026-01-20', steps: [{ id: 's', spotId: 'tamraght' }] }] }), list = M.cards(R);
  const v = n => id => (id === 'anchorpoint' ? n : 80);
  const dull = M.backdrops(R, list, { vivid: v(40) }), bright = M.backdrops(R, list, { vivid: v(M.VIVID) });
  /* Terne (40 < 45) : la couverture ; la carte du spot garde sa photo. Vive (45) : le spot de l’année. */
  assert.equal(M.VIVID, 45);
  assert.deepEqual([dull.spot, dull.share === dull.cover, !!dull.cover], ['anchorpoint', true, true]);
  assert.equal(bright.share, 'anchorpoint');
  const js = read('annee.js');
  assert.match(js, /const sp=im&&R\.back\.share&&R\.back\.share!==\(S\.topSpot&&S\.topSpot\.id\)\?spotOf\(R\.back\.share\):null/);
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  assert.equal(en['Photo ({0}) : {1}'], 'Photo ({0}): {1}'); assert.equal(es['Photo ({0}) : {1}'], 'Foto ({0}): {1}');
});

test('v11 : le chiffre des voyages est le même sur la bannière, la carte et la liste ; « aucune session notée » sur la ligne', () => {
  const js = read('annee.js');
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  /* Un seul calcul : S.trips (annee-model.js) pour la bannière, la carte des chiffres et la carte des voyages. */
  assert.ok((js.match(/S\.trips\.length/g) || []).length >= 2);
  assert.doesNotMatch(js, /trips\.filter\([^)]*logged/, 'aucun voyage écarté à l’écran');
  assert.match(js, /t\.logged===false\?tr\('aucune session notée'\):''\]/);
  assert.match(js, /t\.steps\?tr\(t\.steps>1\?'\{0\} étapes':'\{0\} étape',t\.steps\):''/, 'jamais « 0 étape »');
  assert.equal(en['aucune session notée'], 'no sessions logged'); assert.equal(es['aucune session notée'], 'ninguna sesión anotada');
  /* Le carnet chargé des captures : Kite à Tarifa (1er au 9 mai, sans session) compte, et ses jours avec lui. */
  const step = id => ({ id: 's-' + id, spotId: id });
  const R = stats({ trips: [{ id: 'k', name: 'Kite à Tarifa', start: '2026-05-01', end: '2026-05-09', steps: [step('tarifa')] }, { id: 'n', name: 'Noël au soleil', start: '2026-12-10', end: '2026-12-22', steps: [step('tarifa'), step('hossegor')] }] });
  assert.deepEqual(R.trips.map(t => [t.name, t.logged, t.ongoing, t.days]), [['Kite à Tarifa', false, false, 9], ['Noël au soleil', false, true, 5]]);
  assert.deepEqual([R.tripDays, R.tripKm], [14, 0], 'à ce jour : 9 + 5 jours ; la distance du voyage en cours attend sa fin');
});

test('v11 : réseau lent, jamais d’aplat vide ; affiche après les trois premières cartes ; préchargement à la bannière', () => {
  const js = read('annee.js'), css = read('annee.css');
  /* gauge garde les vignettes 480 : l’attente floutée les reprend sans rien recharger. */
  assert.match(js, /const glow=new Map\(\),kept=new Map\(\)/); assert.match(js, /kept\.set\(id,im\);/);
  assert.match(js, /function stand\(im\)\{\n\s*const src=kept\.get\(im\.dataset\.id\)/);
  assert.match(css, /\.oy-stand>canvas\{display:block;width:100%;height:100%;filter:blur\(16px\);transform:scale\(1\.12\)\}/);
  assert.match(css, /\.oy-stand\{position:absolute;z-index:-1;/); assert.match(css, /\.oy-bg,\.oy-tile,\.oy-c-trips li\{isolation:isolate\}/);
  /* Chiffres : le choix solo se fait à l’arrivée de la carte (jamais pendant qu’elle est à l’écran). */
  assert.match(js, /if\(fresh&&card\.dataset\.card==='numbers'\)\{/); assert.match(js, /body\.classList\.toggle\('oy-solo',pics\.some\(im=>!drawn\(im\)&&!kept\.has\(im\.dataset\.id\)\)\)/);
  assert.match(js, /if\(!nx\.classList\.contains\('drag'\)\)arrive\(nx,true\);/);
  assert.match(css, /\.oy-c-numbers:has\(\.oy-solo\) :is\(\.oy-bg,\.oy-mosaic\)\{display:none\}/);
  /* La barre sur une photo : un voile court sous elle (le reste tient 3:1 même sur un ciel clair). */
  assert.match(css, /\.oy-card:not\(\.oy-c-sport\):not\(:has\(\.oy-solo\)\):has\(>\.oy-bg>img,>\.oy-mosaic>img\)>\.oy-chrome::before\{/);
  /* Préchargement en priorité basse dès la bannière : Poulpy (320 et 640), la couverture et les deux cartes suivantes. */
  assert.match(js, /\['fete-320','fete-640'\]/); assert.match(js, /im\.fetchPriority='low'/); assert.match(js, /R\.list\.slice\(0,3\)\.map\(id=>`<section>\$\{CARD\[id\]\(R\.S,R\.back\)\}<\/section>`\)/);
  /* L’affiche n’est dessinée qu’une fois les photos des trois premières cartes arrivées (8 s au plus). */
  assert.match(js, /slice\(Math\.max\(0,at\),Math\.max\(0,at\)\+3\)\.flatMap\(c=>\[\.\.\.c\.querySelectorAll\(PICS\)\]\)/);
  assert.match(js, /new Promise\(r=>setTimeout\(r,8000\)\)\]\)\.then\(\(\)=>state===mine\?poster\(R\):null\)/);
  /* La couverture garde l’image de l’envol sous sa grande photo jusqu’au décodage, puis fondu de 200 ms. */
  assert.match(js, /if\(late\)\{real\.classList\.add\('oy-late'\);/); assert.match(js, /real\.classList\.add\('oy-lit'\);real\.classList\.remove\('oy-late'\);setTimeout\(\(\)=>im\.remove\(\),260\);/);
});
