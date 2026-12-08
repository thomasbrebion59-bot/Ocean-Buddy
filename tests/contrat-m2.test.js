/* Contrat moteur M2 (docs/interface/CONTRAT-MOTEUR.md) : écritures publiques de OceanTrips, événement ocean:voyage,
   champs facultatifs écrits en version 1 (version 2 lue), règle de conflit branchée dans la synchronisation du compte,
   poids d'un voyage borné, plus d'injection de .home-trip-link dans l'accueil. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../trip-model.js');
const ids = ['biarritz', 'anglet', 'hossegor', 'uluwatu'];
const storage = () => { const data = new Map(); return { data, getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)) }; };
const T0 = Date.UTC(2026, 11, 8, 10);

/* ---------- modèle pur ---------- */
test('creer : nom requis, dates valides, spots du catalogue ; la liste reçue reste intacte', () => {
  const before = [];
  const r = M.creer(before, { name: 'Bali en mai', start: '2027-05-02', end: '2027-05-16' }, ['uluwatu'], ids, { maintenant: T0 });
  assert.equal(r.ok, true); assert.equal(typeof r.id, 'string');
  assert.equal(before.length, 0, 'aucune mutation');
  const t = r.trips[0];
  assert.equal(t.name, 'Bali en mai'); assert.equal(t.start, '2027-05-02'); assert.equal(t.modifie, T0);
  assert.deepEqual(t.steps.map(s => s.spotId), ['uluwatu']);
  assert.equal(M.creer([], { name: 'Sans spot' }).ok, true, 'spotIds facultatif');
  assert.deepEqual(M.creer([], { name: '   ' }, [], ids), { ok: false, erreur: 'nom_requis' });
  assert.deepEqual(M.creer([], {}, [], ids), { ok: false, erreur: 'nom_requis' });
  assert.deepEqual(M.creer([], { name: 'x', start: '2027-05-16', end: '2027-05-02' }, [], ids), { ok: false, erreur: 'dates_invalides' });
  assert.deepEqual(M.creer([], { name: 'x', start: '2027-02-30' }, [], ids), { ok: false, erreur: 'dates_invalides' });
  assert.deepEqual(M.creer([], { name: 'x', start: '02/05/2027' }, [], ids), { ok: false, erreur: 'dates_invalides' });
  assert.deepEqual(M.creer([], { name: 'x' }, ['atlantide'], ids), { ok: false, erreur: 'spot_inconnu' });
});

test('aucune exception sur une donnée de travers', () => {
  for (const bad of [null, undefined, 42, 'x', {}, [null, 3, { id: 7 }]]) {
    assert.doesNotThrow(() => M.creer(bad, bad, bad, bad, bad));
    assert.deepEqual(M.ajouterEtape(bad, 'a', 'biarritz', ids), { ok: false, erreur: 'introuvable' });
    assert.deepEqual(M.reordonner(bad, 'a', []), { ok: false, erreur: 'introuvable' });
    assert.deepEqual(M.changerDates(bad, 'a', '2027-01-01', '2027-01-02'), { ok: false, erreur: 'introuvable' });
    assert.deepEqual(M.ajouterConseil(bad, 'a', { texte: 'x' }, ids), { ok: false, erreur: 'introuvable' });
    assert.equal(M.copie(bad, 'a'), null);
    assert.doesNotThrow(() => M.changement(bad, bad));
    assert.doesNotThrow(() => M.horodater(bad, bad));
    assert.doesNotThrow(() => M.fusionner(bad, bad));
  }
  assert.equal(M.fusionner(null, null), null);
});

test('ajouterEtape, reordonner, changerDates', () => {
  let trips = M.creer([], { name: 'Landes', start: '2027-06-01', end: '2027-06-10' }, ['biarritz', 'anglet'], ids).trips;
  const id = trips[0].id;
  let r = M.ajouterEtape(trips, id, 'hossegor', ids, T0);
  assert.equal(r.ok, true); trips = r.trips;
  assert.deepEqual(trips[0].steps.map(s => s.spotId), ['biarritz', 'anglet', 'hossegor']);
  assert.equal(trips[0].modifie, T0);
  assert.deepEqual(M.ajouterEtape(trips, 'inconnu', 'hossegor', ids), { ok: false, erreur: 'introuvable' });
  assert.deepEqual(M.ajouterEtape(trips, id, 'atlantide', ids), { ok: false, erreur: 'spot_inconnu' });
  assert.deepEqual(M.ajouterEtape([{ ...trips[0], archived: true }], id, 'anglet', ids), { ok: false, erreur: 'introuvable' });

  const [a, b, c] = trips[0].steps.map(s => s.id);
  r = M.reordonner(trips, id, [c, a, b]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.trips[0].steps.map(s => s.spotId), ['hossegor', 'biarritz', 'anglet']);
  for (const wrong of [[a, b], [a, b, b], [a, b, 'z'], [a, b, c, 'z'], null, 'abc'])
    assert.deepEqual(M.reordonner(trips, id, wrong), { ok: false, erreur: 'etapes_differentes' });
  assert.deepEqual(M.reordonner(trips, 'nope', [a, b, c]), { ok: false, erreur: 'introuvable' });

  r = M.changerDates(trips, id, '2027-07-01', '2027-07-05');
  assert.equal(r.ok, true); assert.equal(r.trips[0].start, '2027-07-01'); assert.equal(r.trips[0].end, '2027-07-05');
  assert.equal(M.changerDates(trips, id, '', null).trips[0].start, '', 'date vide : retirée');
  for (const [s, e] of [['2027-07-05', '2027-07-01'], ['2027-13-01', ''], ['1/7/2027', ''], [20270701, '']])
    assert.deepEqual(M.changerDates(trips, id, s, e), { ok: false, erreur: 'dates_invalides' });
  /* Une étape datée hors des nouvelles dates : refusé, rien ne bouge. */
  const dated = [M.editStep(trips[0], a, { date: '2027-06-05' })];
  assert.deepEqual(M.changerDates(dated, id, '2027-06-06', '2027-06-09'), { ok: false, erreur: 'dates_invalides' });
});

test('ajouterConseil : texte requis, spot du catalogue gardé, rien d\'autre', () => {
  const trips = M.creer([], { name: 'Bali' }, ['uluwatu'], ids).trips, id = trips[0].id;
  const r = M.ajouterConseil(trips, id, { texte: '  Le parking du nord est gratuit avant 9 h.  ', spotId: 'uluwatu', source: 'carnet', pirate: 1 }, ids, T0);
  assert.equal(r.ok, true); assert.match(r.noteId, /^c_/);
  assert.deepEqual(r.trips[0].conseils, [{ id: r.noteId, texte: 'Le parking du nord est gratuit avant 9 h.', ajoute: T0, spotId: 'uluwatu', source: 'carnet' }]);
  assert.equal(M.ajouterConseil(trips, id, { texte: 'x', spotId: 'atlantide' }, ids).trips[0].conseils[0].spotId, undefined);
  for (const n of [{ texte: '   ' }, {}, null, { texte: 42 }])
    assert.deepEqual(M.ajouterConseil(trips, id, n, ids), { ok: false, erreur: 'texte_vide' });
  assert.deepEqual(M.ajouterConseil(trips, 'x', { texte: 'y' }, ids), { ok: false, erreur: 'introuvable' });
  assert.equal(trips[0].conseils, undefined, 'liste d\'origine intacte');
});

test('format : version 1 écrite (lue par les versions installées), version 2 lue', () => {
  const s = storage();
  let trips = M.creer([], { name: 'Bali' }, ['uluwatu'], ids, { maintenant: T0 }).trips;
  trips = M.ajouterConseil(trips, trips[0].id, { texte: 'Un conseil' }, ids, T0).trips;
  M.save(s, trips);
  assert.equal(JSON.parse(s.getItem(M.KEY)).version, 1);
  assert.equal(M.VERSION, 1);
  assert.deepEqual(M.load(s, ids), trips);
  /* Un carnet version 1 (sans conseils, sans horodatage) reste lu tel quel, sans champ ajouté. */
  const old = M.create({ name: 'Ancien' }, ['biarritz']);
  s.setItem(M.KEY, JSON.stringify({ version: 1, trips: [old] }));
  assert.deepEqual(M.load(s, ids), [old]);
  /* Données de travers dans les champs v2 : nettoyées, jamais d'erreur. */
  s.setItem(M.KEY, JSON.stringify({ version: 2, trips: [{ ...old, conseils: [null, { id: 'c', texte: '' }, { id: 'd', texte: 'ok', spotId: 5 }], modifie: 'hier', historique: 'x' }] }));
  const t = M.load(s, ids)[0];
  assert.deepEqual(t.conseils, [{ id: 'd', texte: 'ok' }]);
  assert.equal('modifie' in t, false); assert.deepEqual(t.historique, []);
  s.setItem(M.KEY, JSON.stringify({ version: 3, trips: [] }));
  assert.throws(() => M.load(s, ids), /lu/, 'version inconnue : le carnet n\'est pas écrasé');
});

test('changement : la raison de chaque enregistrement', () => {
  const a = M.create({ name: 'A' }), b = M.create({ name: 'B' });
  assert.deepEqual(M.changement([a], [a, b]), { raison: 'cree', id: b.id });
  assert.deepEqual(M.changement([a, b], [a, { ...b, name: 'B2' }]), { raison: 'modifie', id: b.id });
  assert.deepEqual(M.changement([a, b], M.removeTrip([a, b], a.id)), { raison: 'supprime', id: a.id });
  assert.deepEqual(M.changement([{ ...a, deleted: true }], [a]), { raison: 'restaure', id: a.id });
  assert.deepEqual(M.changement([a], [{ ...a, archived: true }]), { raison: 'archive', id: a.id });
  assert.deepEqual(M.changement([{ ...a, archived: true }], [a]), { raison: 'restaure', id: a.id });
  assert.deepEqual(M.changement([a, b], [b]), { raison: 'supprime', id: a.id });
  assert.deepEqual(M.changement([a], [a]), { raison: 'modifie', id: null });
});

test('horodater : seuls les voyages réécrits reçoivent « modifie »', () => {
  const a = M.create({ name: 'A' }), b = M.create({ name: 'B' }), b2 = { ...b, name: 'B2' };
  const out = M.horodater([a, b], [a, b2], T0);
  assert.equal(out[0], a); assert.equal(out[1].modifie, T0); assert.equal(b2.modifie, undefined);
});

test('fusionner : la dernière modification gagne, l\'autre va dans l\'historique', () => {
  const base = M.create({ name: 'Bali' });
  const local = { ...base, name: 'Bali local', modifie: 100 }, distant = { ...base, name: 'Bali distant', modifie: 200 };
  const f = M.fusionner(local, distant);
  assert.equal(f.name, 'Bali distant');
  assert.equal(f.historique.length, 1);
  assert.equal(f.historique[0].voyage.name, 'Bali local'); assert.equal(f.historique[0].remplace, 200);
  assert.equal(M.fusionner(distant, local).name, 'Bali distant', 'symétrique');
  assert.equal(M.fusionner(local, { ...local }), local, 'identiques : pas d\'historique');
  assert.equal(M.fusionner({ ...base, name: 'sans date' }, { ...base, name: 'autre' }).name, 'sans date', 'sans horodatage : le local gagne');
  let h = local; for (let i = 1; i <= 8; i++) h = M.fusionner(h, { ...base, name: 'v' + i, modifie: 100 + i * 10 });
  assert.equal(h.name, 'v8'); assert.equal(h.historique.length, 5, '5 versions au plus');
  assert.ok(h.historique.every(x => !('historique' in x.voyage)), 'pas d\'historique imbriqué');
});

test('copie : un voyage détaché, ou null', () => {
  const t = M.create({ name: 'A' }, ['biarritz']);
  const c = M.copie([t], t.id);
  assert.deepEqual(c, t); assert.notEqual(c, t); c.steps.push('x');
  assert.equal(t.steps.length, 1);
  assert.equal(M.copie([t], 'z'), null);
  assert.equal(M.copie([{ ...t, deleted: true }], t.id), null);
});

/* ---------- trips.js dans un faux navigateur ---------- */
function boot(seed, extra = {}) {
  const listeners = {}, events = [], toasts = [], st = storage();
  if (seed) st.setItem(M.KEY, JSON.stringify(seed));
  const el = (tag) => ({ tag, classList: { contains: () => false, toggle() {}, add() {} }, dataset: {}, style: {}, children: [], addEventListener(t, f) { (this.on ||= {})[t] = f; }, append(...k) { this.children.push(...k); }, after() { throw Error('trips.js ne doit rien insérer dans l\'accueil'); }, querySelector: () => null, querySelectorAll: () => [], showModal() {}, close() {}, setAttribute() {} });
  const nodes = { '#trips': el('section'), '#tripContent': el('div'), '#screenWrap': el('div'), '.hero-cta': el('button') };
  const document = {
    body: el('body'), activeElement: null,
    createElement: el, querySelector: s => nodes[s] || null, querySelectorAll: () => [],
    addEventListener(n, f) { (listeners[n] ||= []).push(f); },
    dispatchEvent(e) { events.push(e); (listeners[e.type] || []).forEach(f => f(e)); return true; },
  };
  document.body.dataset.screen = 'home';
  class CustomEvent { constructor(type, o) { this.type = type; this.detail = o && o.detail; this.bubbles = !!(o && o.bubbles); } }
  const ctx = {
    TripModel: M, SPOTS: ids.map(id => ({ id, name: id, loc: 'Lieu' })), document, CustomEvent, localStorage: st,
    renderProfile() {}, toast: m => toasts.push(m), go() {}, spotSports: () => ['surf'], activeSport: 'surf',
    addEventListener() {}, Element: function () {}, console, ...extra,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../trips.js'), 'utf8'), ctx);
  /* Les objets rendus viennent d'un autre contexte vm : on les recopie pour les comparer. */
  const plain = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const raw = ctx.OceanTrips, api = {};
  for (const k of Object.keys(raw)) api[k] = k === 'lienAccueil' ? raw[k] : (...a) => plain(raw[k](...a));
  return { api, events, toasts, st, ctx, nodes };
}

test('trips.js : écritures publiques sans fenêtre, enregistrées, et ocean:voyage émis', () => {
  const { api, events, toasts, st } = boot();
  const r = api.create({ name: 'Bali en mai', start: '2027-05-02', end: '2027-05-16' }, ['uluwatu']);
  assert.equal(r.ok, true); assert.deepEqual(Object.keys(r).sort(), ['id', 'ok']);
  assert.equal(api.count(), 1);
  assert.equal(JSON.parse(st.getItem(M.KEY)).version, 1);
  assert.deepEqual({ ...events.at(-1).detail }, { raison: 'cree', id: r.id, nombre: 1 });
  assert.equal(events.at(-1).type, 'ocean:voyage'); assert.equal(events.at(-1).bubbles, true);

  const n = api.addNote(r.id, { texte: 'Le parking du nord est gratuit avant 9 h.', spotId: 'uluwatu', source: 'carnet' });
  assert.equal(n.ok, true); assert.match(n.noteId, /^c_/);
  assert.equal(events.at(-1).detail.raison, 'modifie');
  assert.equal(api.get(r.id).conseils[0].texte, 'Le parking du nord est gratuit avant 9 h.');

  assert.deepEqual(api.addStep(r.id, 'biarritz'), { ok: true });
  const steps = api.get(r.id).steps.map(s => s.id);
  assert.deepEqual(api.reorder(r.id, steps.slice().reverse()), { ok: true });
  assert.deepEqual(api.get(r.id).steps.map(s => s.spotId), ['biarritz', 'uluwatu']);
  assert.deepEqual(api.setDates(r.id, '2027-05-03', '2027-05-10'), { ok: true });
  assert.equal(api.list()[0].start, '2027-05-03');
  assert.ok(api.get(r.id).modifie > 0, 'horodaté');

  /* get rend une copie : la modifier ne change rien. */
  const copy = api.get(r.id); copy.name = 'Piraté'; copy.steps.length = 0;
  assert.equal(api.list()[0].name, 'Bali en mai'); assert.equal(api.list()[0].steps.length, 2);
  assert.equal(api.get('nope'), null); assert.equal(api.get(null), null);

  /* Erreurs : aucun événement, aucun toast. */
  const before = events.length;
  assert.deepEqual(api.create({ name: '' }), { ok: false, erreur: 'nom_requis' });
  assert.deepEqual(api.create({ name: 'x', start: '2027-05-10', end: '2027-05-01' }), { ok: false, erreur: 'dates_invalides' });
  assert.deepEqual(api.addStep(r.id, 'atlantide'), { ok: false, erreur: 'spot_inconnu' });
  assert.deepEqual(api.addStep('nope', 'biarritz'), { ok: false, erreur: 'introuvable' });
  assert.deepEqual(api.reorder(r.id, ['a']), { ok: false, erreur: 'etapes_differentes' });
  assert.deepEqual(api.setDates(r.id, '2027-05-10', '2027-05-01'), { ok: false, erreur: 'dates_invalides' });
  assert.deepEqual(api.addNote(r.id, { texte: ' ' }), { ok: false, erreur: 'texte_vide' });
  assert.deepEqual(api.addNote('nope', { texte: 'x' }), { ok: false, erreur: 'introuvable' });
  for (const f of ['create', 'addStep', 'reorder', 'setDates', 'addNote']) assert.doesNotThrow(() => api[f](null, null, null));
  assert.equal(events.length, before); assert.deepEqual(toasts, []);
});

test('trips.js : stockage plein → {ok:false, erreur:\'stockage\'}, sans événement ni toast', () => {
  const { api, events, toasts, st } = boot();
  st.setItem = () => { throw Error('quota exceeded'); };
  assert.deepEqual(api.create({ name: 'Bali' }), { ok: false, erreur: 'stockage' });
  assert.equal(api.count(), 0); assert.equal(events.length, 0); assert.deepEqual(toasts, []);
});

test('trips.js : carnet illisible → stockage, et rien n\'est écrasé', () => {
  const { api, st, events } = boot({ version: 9, trips: [] });
  assert.deepEqual(api.create({ name: 'Bali' }), { ok: false, erreur: 'stockage' });
  assert.equal(JSON.parse(st.getItem(M.KEY)).version, 9); assert.equal(events.length, 0);
});

test('trips.js : un carnet version 1 est lu, puis réécrit en version 1 sans perte', () => {
  const old = M.create({ name: 'Ancien', start: '2027-01-01' }, ['anglet']);
  const { api, st } = boot({ version: 1, trips: [old] });
  assert.equal(api.count(), 1);
  assert.deepEqual(api.addStep(old.id, 'hossegor'), { ok: true });
  const saved = JSON.parse(st.getItem(M.KEY));
  assert.equal(saved.version, 1);
  assert.deepEqual(saved.trips[0].steps.map(s => s.spotId), ['anglet', 'hossegor']);
  assert.equal(saved.trips[0].name, 'Ancien'); assert.equal(saved.trips[0].start, '2027-01-01');
});

test('trips.js : plus d\'injection dans l\'accueil, lienAccueil() fabrique le bouton sans le poser', () => {
  const src = fs.readFileSync(path.join(__dirname, '../trips.js'), 'utf8');
  assert.doesNotMatch(src, /\.hero-cta'\)\.after/);
  const { api } = boot();
  const b = api.lienAccueil();
  assert.equal(b.className, 'home-trip-link'); assert.equal(b.type, 'button');
  assert.match(b.innerHTML, /Préparer mon voyage/); assert.equal(typeof b.onclick, 'function');
});

test('trips.js : persist annonce chaque enregistrement réussi et garde le moment « voyage » de la note App Store', () => {
  const src = fs.readFileSync(path.join(__dirname, '../trips.js'), 'utf8');
  const persist = src.slice(src.indexOf('function persist(next){'), src.indexOf('function update('));
  assert.match(persist, /trips=next;announce\(before,next\);/);
  assert.match(persist, /OceanNoteApp\?\.reussite\('voyage'/);
  assert.doesNotMatch(src, /\bIA\b/);
});

/* ---------- relecture adverse du 8 déc. : défauts corrigés ---------- */
const AM = require('../account-sync-model.js');

test('retour arrière : ce qu\'écrit cette version reste lisible par la version installée (version 1, champs gardés)', () => {
  const s = storage();
  let trips = M.creer([], { name: 'Bali' }, ['uluwatu'], ids, { maintenant: T0 }).trips;
  trips = M.ajouterConseil(trips, trips[0].id, { texte: 'Parking gratuit avant 9 h.' }, ids, T0).trips;
  M.save(s, trips);
  const data = JSON.parse(s.getItem(M.KEY));
  /* La version installée (avant le contrat M2) refusait tout ce qui n'était pas version 1. */
  assert.equal(data.version === 1 && Array.isArray(data.trips), true);
  /* Elle réécrit un voyage par edit(), qui recopie le voyage entier : les champs facultatifs survivent. */
  const reecrit = M.edit(data.trips[0], { name: 'Bali 2' });
  assert.equal(reecrit.conseils[0].texte, 'Parking gratuit avant 9 h.'); assert.equal(reecrit.modifie, T0);
  /* La synchronisation du compte écrit aussi version 1 : le marqueur ne change plus d'une écriture à l'autre. */
  const mem = storage(); AM.apply(mem, { ['trip:' + trips[0].id]: trips[0] });
  assert.equal(JSON.parse(mem.getItem(M.KEY)).version, 1);
  assert.deepEqual(M.load(mem, ids)[0].conseils, trips[0].conseils);
});

test('poids : un voyage reste sous la limite d\'un élément synchronisé, conseils et historique compris', () => {
  assert.ok(M.OCTETS_MAX < AM.LIMITS.itemBytes);
  let trips = M.creer([], { name: 'Gros' }, ['uluwatu'], ids).trips;
  const id = trips[0].id, long = 'é'.repeat(1000);
  let r, n = 0;
  for (; n < 200; n++) { r = M.ajouterConseil(trips, id, { texte: long }, ids, T0 + n); if (!r.ok) break; trips = r.trips; }
  assert.deepEqual(r, { ok: false, erreur: 'plein' }, 'refusé avant de dépasser');
  assert.ok(n > 5 && n < 200, String(n));
  assert.ok(M.poids(trips[0]) <= M.OCTETS_MAX);
  assert.equal(AM.checkPushItem({ kind: 'trip', id, u: 1, deleted: false, data: trips[0] }), null, 'accepté par le serveur');
  /* L'historique le plus ancien sort d'abord pour laisser la place à un conseil. */
  const lourd = { ...trips[0], conseils: [], historique: Array.from({ length: 5 }, (_, i) => ({ remplace: i, voyage: { ...trips[0], historique: undefined } })) };
  assert.ok(M.poids(lourd) > M.OCTETS_MAX);
  const r2 = M.ajouterConseil([lourd], id, { texte: 'court' }, ids, T0);
  assert.equal(r2.ok, true); assert.ok(M.poids(r2.trips[0]) <= M.OCTETS_MAX); assert.ok(r2.trips[0].historique.length < 5);
});

test('fusionnerDetail : la perdante entre dans l\'historique si elle y tient, sinon garde:false', () => {
  const base = M.create({ name: 'Bali' });
  const a = { ...base, name: 'A', modifie: 100 }, b = { ...base, name: 'B', modifie: 200 };
  const f = M.fusionnerDetail(a, b);
  assert.equal(f.garde, true); assert.equal(f.voyage.name, 'B'); assert.equal(f.voyage.historique.at(-1).voyage.name, 'A');
  const gros = { ...base, modifie: 300, notes: 'x'.repeat(14000) }, autre = { ...base, modifie: 100, notes: 'y'.repeat(14000) };
  const g = M.fusionnerDetail(gros, autre);
  assert.equal(g.garde, false, 'deux versions de 14 ko ne tiennent pas ensemble'); assert.ok(M.poids(g.voyage) <= M.OCTETS_MAX);
});

test('synchronisation du compte : la règle de conflit des voyages est branchée (merge + fuseTrip)', () => {
  const base = M.create({ name: 'Bali' }, ['uluwatu']), key = 'trip:' + base.id;
  const local = { ...base, name: 'Bali (téléphone)', modifie: 2000 }, distant = { ...base, name: 'Bali (ordinateur)', modifie: 1000 };
  const state = { v: 1, lastRev: 0, shadow: { [key]: { h: AM.hash(base), u: 500 } }, pend: { [key]: { h: AM.hash(local), u: 900 } } };
  const remote = [{ kind: 'trip', id: base.id, data: distant, u: 1000, rev: 3, deleted: false }];
  /* Avant : le compte gagnait (u plus récent) et le téléphone partait en Corbeille, malgré une modification plus récente. */
  const avant = AM.merge({ [key]: local }, remote, state, { now: 3000 });
  assert.equal(avant.local[key].name, 'Bali (ordinateur)'); assert.equal(avant.summary.copies, 1);
  /* Branché : la dernière modification gagne, l'autre va dans l'historique, et le résultat repart vers le compte. */
  const m = AM.merge({ [key]: local }, remote, state, { now: 3000, fuseTrip: M.fusionnerDetail });
  assert.equal(m.local[key].name, 'Bali (téléphone)');
  assert.equal(m.local[key].historique.at(-1).voyage.name, 'Bali (ordinateur)');
  assert.equal(m.summary.copies, 0, 'plus de copie en Corbeille');
  assert.equal(Object.keys(m.local).length, 1);
  const p = m.push.find(x => x.id === base.id); assert.ok(p && p.data.historique.length === 1, 'la version fusionnée repart');
  /* Sens inverse : le compte a la modification la plus récente. */
  const m2 = AM.merge({ [key]: { ...local, modifie: 10 } }, remote, state, { now: 3000, fuseTrip: M.fusionnerDetail });
  assert.equal(m2.local[key].name, 'Bali (ordinateur)'); assert.equal(m2.local[key].historique.at(-1).voyage.name, 'Bali (téléphone)');
  /* Première connexion, ou anciennes données sans « modifie » : la règle d'avant (copie en Corbeille). */
  assert.equal(AM.merge({ [key]: local }, remote, state, { now: 3000, first: true, fuseTrip: M.fusionnerDetail }).summary.copies, 1);
  const sans = { ...local }; delete sans.modifie;
  assert.equal(AM.merge({ [key]: sans }, remote, state, { now: 3000, fuseTrip: M.fusionnerDetail }).summary.copies, 1);
  /* Une fusion qui ne tient pas (garde:false) retombe sur la copie en Corbeille : rien n'est perdu. */
  assert.equal(AM.merge({ [key]: local }, remote, state, { now: 3000, fuseTrip: () => ({ voyage: local, garde: false }) }).summary.copies, 1);
  const src = fs.readFileSync(path.join(__dirname, '../account-sync.js'), 'utf8');
  assert.match(src, /fuseTrip=window\.TripModel&&typeof window\.TripModel\.fusionnerDetail==='function'/);
  assert.match(src, /M\.merge\(local,remote,scanned,\{now,first,fuseTrip\}\)/);
});

test('synchronisation du compte : un élément trop lourd ne fait plus refuser tout le lot', () => {
  const ok = { kind: 'trip', id: 'a', u: 1, deleted: false, data: { id: 'a', steps: [], checklist: [] } };
  const gros = { kind: 'trip', id: 'b', u: 1, deleted: false, data: { id: 'b', steps: [], checklist: [], notes: 'x'.repeat(40000) } };
  assert.equal(AM.checkPushItem(gros), 'size');
  assert.deepEqual(AM.sendable([ok, gros, null]), [ok]);
  assert.deepEqual(AM.sendable(null), []);
  const src = fs.readFileSync(path.join(__dirname, '../account-sync.js'), 'utf8');
  assert.match(src, /const push=M\.sendable\(m\.push\);/);
  assert.doesNotMatch(src, /m\.push\.slice\(/);
});

test('trips.js : enregistré = réussi, même si le profil ne se redessine pas', () => {
  let casse = false;
  const { api, events, st } = boot(null, { renderProfile() { if (casse) throw Error('profil absent'); } });
  casse = true;
  const r = api.create({ name: 'Bali' });
  assert.equal(r.ok, true, 'pas de faux échec');
  assert.equal(events.at(-1).detail.raison, 'cree');
  assert.equal(JSON.parse(st.getItem(M.KEY)).trips.length, 1);
});

test('trips.js : écritures de l\'écran (archiver, restaurer) annoncées ; échec dit par un toast, sans événement', () => {
  const { api, events, toasts, st, nodes } = boot();
  const id = api.create({ name: 'Bali' }).id;
  const clic = (action, dataId) => { try { nodes['#tripContent'].on.click({ target: { closest: () => ({ dataset: { action, id: dataId } }) } }); } catch (_) { /* le rendu du faux DOM peut lever après l'enregistrement */ } };
  api.restoreRoute({ selected: id });
  clic('archive');
  assert.deepEqual({ ...events.at(-1).detail }, { raison: 'archive', id, nombre: 0 });
  clic('restore', id);
  assert.deepEqual({ ...events.at(-1).detail }, { raison: 'restaure', id, nombre: 1 });
  assert.deepEqual(toasts.filter(t => /impossible/.test(t)), []);
  toasts.length = 0;
  /* Échec d'écriture depuis l'écran : le message revient (le drapeau « quiet » des écritures publiques est bien retombé). */
  const n = events.length;
  st.setItem = () => { throw Error('quota exceeded'); };
  api.restoreRoute({ selected: id });
  clic('archive');
  assert.equal(events.length, n, 'aucun événement après un échec');
  assert.equal(toasts.length, 1); assert.match(toasts[0], /Enregistrement impossible/);
  assert.equal(api.count(), 1, 'rien n\'a changé');
});

test('accueil : un lien vers Voyages reste, même sans .home-trip-link (home-feed.js)', () => {
  /* Le bouton retiré était posé dans .home-intro, que home-feed.js masque dès son montage (mountHero, sans condition). */
  const css = fs.readFileSync(path.join(__dirname, '../home-feed.css'), 'utf8');
  const feed = fs.readFileSync(path.join(__dirname, '../home-feed.js'), 'utf8');
  assert.match(css, /#home\.hf-on \.home-intro\{display:none!important\}/);
  assert.match(feed, /home\.classList\.add\('hf-on'\)/);
  assert.match(feed, /\n  mountHero\(\);/);
  assert.match(feed, /<h2 class="ui-title" id="acTripT">Ton voyage<\/h2><button type="button" class="ui-link" data-hf-go="trips">Voyages<\/button>/);
  assert.match(feed, /if\(go2\.dataset\.hfGo==='trips'\)\{go\('trips'\);\}/);
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const intro = html.slice(html.indexOf('<div class="home-intro">'));
  assert.ok(intro.indexOf('class="hero-cta"') > 0 && intro.indexOf('class="hero-cta"') < 1200, '.hero-cta est dans .home-intro');
});
