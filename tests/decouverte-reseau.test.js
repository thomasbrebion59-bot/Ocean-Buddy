/* Découverte : retour du réseau et passage de minuit (relecture du 14 déc. 2026), sur un faux DOM léger (vrai
   decouverte.js, vrai cultures-boot.js pour whenOnline).
   - plusieurs écrans attendent le réseau : chacun est rappelé au retour (avant, seul le premier l’était) ;
   - écran resté « hors connexion » : le retour sur l’onglet relance le remplissage ;
   - onglet réveillé un autre jour : le contenu du jour est refait. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function el() {
  const attrs = {};
  return { innerHTML: '', textContent: '', attrs, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute(n, v) { attrs[n] = v; }, removeAttribute(n) { delete attrs[n]; }, getAttribute: n => attrs[n] ?? null,
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
}
/* Monde d’essai : la date est réglable (now), l’accès aux données des cultures marche ou non (net). */
function world() {
  const w = { now: new Date(2026, 11, 14, 23, 50), net: false, ensures: 0, pools: 0, listeners: {}, docListeners: {} };
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(w.now.getTime()); } static now() { return w.now.getTime(); } }
  const screen = el(), host = el();
  const view = { dayPool: () => { w.pools++; return Promise.resolve({ full: ['Japon', 'Maroc'], season: [] }); }, tour: () => ({ n: 0, total: 94, recent: [] }), fillHome() {} };
  const doc = {
    documentElement: { lang: 'fr' }, visibilityState: 'visible',
    body: { dataset: { screen: 'decouverte' }, classList: { contains: () => false } },
    querySelector: s => s === '#decouverte' ? screen : s === '#decouverteBody' ? host : null,
    addEventListener(t, fn) { (w.docListeners[t] ||= []).push(fn); }
  };
  const ctx = {
    console, Date: FakeDate, Intl, document: doc, setTimeout: () => 0, clearTimeout() {},
    matchMedia: () => ({ matches: true }),
    addEventListener(t, fn, o) { (w.listeners[t] ||= []).push({ fn, once: !!o?.once }); },
    OceanCultures: null
  };
  ctx.window = ctx;
  w.ctx = vm.createContext(ctx);
  /* whenOnline vient du vrai cultures-boot.js : une seule écoute « online », tous les rappels. */
  const boot = read('cultures-boot.js');
  const whenOnlineSrc = boot.slice(boot.indexOf('  const netWait='), boot.indexOf('\n  }', boot.indexOf('function whenOnline(')) + 4);
  vm.runInContext(whenOnlineSrc + '\nthis.__whenOnline=whenOnline;', w.ctx);
  ctx.OceanCultures = { ensure: () => { w.ensures++; return w.net ? Promise.resolve(view) : Promise.reject(new TypeError('Failed to fetch')); },
    offline() {}, whenOnline: fn => w.ctx.__whenOnline(fn), _view: view };
  w.fire = t => { const l = w.listeners[t] || []; w.listeners[t] = l.filter(x => !x.once); l.forEach(x => x.fn({ type: t })); };
  w.count = t => (w.listeners[t] || []).length;
  w.settle = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  vm.runInContext(read('decouverte.js'), w.ctx);
  w.D = w.ctx.OceanDecouverte;
  return w;
}

test('whenOnline : deux demandeurs pendant la coupure, une seule écoute, les deux rappelés au retour du réseau', async () => {
  const w = world();
  const calls = [];
  const a = () => calls.push('accueil'), b = () => calls.push('decouverte');
  w.ctx.__whenOnline(a); w.ctx.__whenOnline(b); w.ctx.__whenOnline(a);
  assert.equal(w.count('online'), 1, 'une seule écoute');
  w.fire('online');
  assert.deepEqual(calls, ['accueil', 'decouverte'], 'chacun une fois');
  assert.equal(w.count('online'), 0);
});

test('Découverte hors connexion : le retour du réseau remplit l’écran, même si l’accueil attendait déjà', async () => {
  const w = world();
  /* L’accueil s’est inscrit le premier (avant la correction, Découverte était alors ignorée). */
  let home = 0; w.ctx.__whenOnline(() => home++);
  await w.settle();
  assert.equal(w.ensures, 1);
  assert.equal(w.pools, 0);
  assert.equal(w.count('online'), 1, 'une seule écoute pour les deux');
  w.net = true; w.fire('online'); await w.settle();
  assert.equal(home, 1, 'accueil rappelé');
  assert.equal(w.ensures, 2, 'Découverte retente');
  assert.equal(w.pools, 1, 'culture du jour remplie');
});

test('Découverte hors connexion : le retour sur l’onglet relance le remplissage, une seule fois', async () => {
  const w = world();
  await w.settle();
  assert.equal(w.pools, 0);
  w.net = true;
  w.D.refresh(); await w.settle();
  assert.equal(w.ensures, 2);
  assert.equal(w.pools, 1, 'rempli au retour sur l’onglet');
  /* Écran rempli : un nouveau retour ne recharge rien, et l’écoute du réseau restée posée ne relance rien non plus. */
  w.D.refresh(); w.fire('online'); await w.settle();
  assert.equal(w.ensures, 2);
  assert.equal(w.pools, 1);
});

test('Découverte ouverte au passage de minuit : au réveil de l’onglet, le contenu du lendemain', async () => {
  const w = world();
  w.net = true;
  w.D.refresh(); await w.settle();
  const pools = w.pools;
  /* Même jour : rien n’est refait. */
  (w.docListeners.visibilitychange || []).forEach(f => f());
  await w.settle();
  assert.equal(w.pools, pools);
  /* Minuit passé : refait. */
  w.now = new Date(2026, 11, 15, 0, 5);
  assert.ok((w.docListeners.visibilitychange || []).length, 'écoute du réveil de l’onglet');
  w.docListeners.visibilitychange.forEach(f => f());
  await w.settle();
  assert.equal(w.pools, pools + 1, 'tirage du jour refait');
  /* Retour sur l’onglet un autre jour : refait aussi. */
  w.now = new Date(2026, 11, 16, 8, 0);
  w.D.refresh(); await w.settle();
  assert.equal(w.pools, pools + 2);
});
