/* Lots de données des fiches (scripts/build-spot-shards.cjs, assets/data/lots/).
   1. Les lots sur le disque sont ceux que le générateur écrirait aujourd’hui : après un changement du catalogue, du
      climat, de l’accès, de la faune ou des carnets, relancer `node scripts/build-spot-shards.cjs`.
   2. Lus comme le navigateur les lit, les lots donnent pour chaque spot exactement ce que donnent les fichiers complets.
   3. Les vrais chargeurs (spot-data.js, spot-guide.js), exécutés dans un contexte vm avec un faux réseau : une fiche ne
      demande que le sommaire et le lot de son pays ; qui a besoin de tous les spots reçoit toujours le fichier complet.
   4. Le piège : une globale posée par un lot (partial = true) ne veut pas dire « tous les spots sont là ». */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const shards = require('../scripts/build-spot-shards.cjs');
const { lotResolver } = require('../spot-data-model.js');
const RELANCER = 'Relancer : node scripts/build-spot-shards.cjs, puis python3 scripts/version-assets.py';

const catalog = shards.view(root, 'catalog-runtime.js', 'OCEAN_CATALOG');
const byId = Object.fromEntries(catalog.map(s => [s.id, s]));
const full = Object.fromEntries(Object.entries(shards.SOURCES).map(([k, [file, name]]) => [k, shards.view(root, file, name)]));
const lotDir = path.join(root, shards.DIR);
const lotFiles = fs.existsSync(lotDir) ? fs.readdirSync(lotDir).sort() : [];
/* Tous les fichiers de lots, exécutés comme dans la page : chacun se dépose dans window.OCEAN_SPOT_LOTS.
   structuredClone, jamais un aller-retour JSON : il effacerait le signe des zéros négatifs du climat (voir plus bas). */
const deposited = (() => {
  const win = {};
  for (const f of lotFiles) vm.runInNewContext(read(`${shards.DIR}/${f}`), { window: win }, { filename: f });
  return structuredClone(win);
})();
const LOTS = deposited.OCEAN_SPOT_LOTS || {}, INDEX = deposited.OCEAN_SPOT_LOTS_INDEX || {};
const lotOf = lotResolver(INDEX);

test('lots à jour : le disque correspond à ce que le générateur écrirait', () => {
  const d = shards.drift(root);
  assert.deepEqual(d.slice(0, 12), [], `Lots de fiches périmés (${d.length} écarts). ${RELANCER}`);
});

test('poids et nombre : aucun fichier au-dessus du plafond, moins de 700 fichiers, sommaire sous 15 Ko', () => {
  assert.ok(lotFiles.length > 100 && lotFiles.length < 700, `${lotFiles.length} fichiers dans ${shards.DIR}`);
  for (const f of lotFiles) {
    assert.match(f, /^(index|[a-z0-9-]+(\.(fr|en|es))?)\.js$/, f);
    const size = fs.statSync(path.join(lotDir, f)).size;
    assert.ok(size <= (f === 'index.js' ? shards.SOMMAIRE_MAX : shards.PLAFOND), `${f} : ${size} octets`);
  }
  /* Quatre fichiers par lot, et le sommaire. */
  const names = Object.keys(INDEX.v);
  assert.equal(lotFiles.length, names.length * 4 + 1);
  for (const n of names) for (const ext of ['', '.fr', '.en', '.es']) assert.ok(lotFiles.includes(`${n}${ext}.js`), `${n}${ext}.js`);
  assert.deepEqual(Object.keys(LOTS).sort(), names.flatMap(n => ['', '.fr', '.en', '.es'].map(e => n + e)).sort());
});

test('sommaire : chaque spot du catalogue a un lot, et un seul ; en-têtes des fichiers complets repris tels quels', () => {
  assert.deepEqual(INDEX.meta, { climate: full.climate.meta, access: full.access.meta, wild: full.wild.meta });
  assert.equal(INDEX.edition, full.fr.edition);
  const seen = new Map();
  for (const s of catalog) {
    const lot = lotOf(s);
    assert.ok(lot && INDEX.v[lot], `${s.id} (${s.country}) : pas de lot. ${RELANCER}`);
    assert.match(INDEX.v[lot], /^[0-9a-f]{8}$/);
    seen.set(s.id, lot);
  }
  /* Les pays recoupés listent leurs spots ; aucun identifiant dans deux lots, aucun lot de pays entier en double. */
  const listed = Object.values(INDEX.spots).flatMap(ids => ids.split(' '));
  assert.equal(new Set(listed).size, listed.length);
  for (const id of listed) assert.ok(byId[id], id);
  for (const [country, lot] of Object.entries(INDEX.pays)) assert.ok(!INDEX.spots[lot] && catalog.some(s => s.country === country), country);
  /* Hors catalogue : un spot personnel n’a pas de lot (l’app charge alors les fichiers complets, comme avant). */
  assert.equal(lotOf({ id: 'custom-ma-crique', custom: true, loc: 'Chez moi' }), null);
  assert.equal(lotOf({ id: 'custom-x', country: 'constructor' }), null);
  assert.equal(lotOf({ id: 'custom-y', country: 'France' }), null, 'un pays recoupé ne se devine pas par son nom');
  assert.equal(lotOf(null), null);
});

test('contenu : pour chaque spot, le lot donne exactement ce que donnent les fichiers complets', () => {
  const where = { climate: new Map(), access: new Map(), wild: new Map(), fr: new Map(), en: new Map(), es: new Map() };
  for (const name of Object.keys(INDEX.v)) {
    const n = LOTS[name];
    assert.deepEqual(Object.keys(n), ['climate', 'access', 'wild'], name);
    assert.deepEqual([Object.keys(n.climate), Object.keys(n.access), Object.keys(n.wild)], [['spots'], ['countries', 'spots'], ['taxa', 'spots']], name);
    for (const [key, table] of [['climate', n.climate.spots], ['access', n.access.spots], ['wild', n.wild.spots]]) for (const id of Object.keys(table)) {
      assert.ok(!where[key].has(id), `${id} en double (${key})`);
      where[key].set(id, name);
      assert.equal(lotOf(byId[id]), name, `${id} rangé dans ${name}`);
      assert.deepEqual(table[id], full[key].spots[id], `${key} de ${id}. ${RELANCER}`);
    }
    /* Tables partagées : chaque ligne présente est celle du fichier complet, et rien ne manque à un spot du lot. */
    for (const [cc, row] of Object.entries(n.access.countries)) assert.deepEqual(row, full.access.countries[cc], `pays ${cc} (${name})`);
    for (const [t, row] of Object.entries(n.wild.taxa)) assert.deepEqual(row, full.wild.taxa[t], `espèce ${t} (${name})`);
    for (const a of Object.values(n.access.spots)) if (a && a.cc && full.access.countries[a.cc] !== undefined) assert.ok(n.access.countries[a.cc], `pays ${a.cc} absent de ${name}`);
    for (const w of Object.values(n.wild.spots)) for (const r of (w && w.sp) || []) if (full.wild.taxa[r[0]] !== undefined) assert.ok(n.wild.taxa[r[0]], `espèce ${r[0]} absente de ${name}`);
    for (const lang of ['fr', 'en', 'es']) {
      const g = LOTS[`${name}.${lang}`];
      assert.deepEqual(Object.keys(g), ['countries', 'spots'], `${name}.${lang}`);
      for (const id of Object.keys(g.spots)) {
        assert.ok(!where[lang].has(id), `${id} en double (${lang})`);
        where[lang].set(id, name);
        assert.equal(lotOf(byId[id]), name, `${id} rangé dans ${name}.${lang}`);
        assert.deepEqual(g.spots[id], full[lang].spots[id], `carnet ${lang} de ${id}. ${RELANCER}`);
      }
      for (const [c, row] of Object.entries(g.countries)) assert.deepEqual(row, full[lang].countries[c], `repères ${lang} de ${c} (${name})`);
    }
  }
  /* Rien d’oublié : tout relevé d’un spot du catalogue est dans le lot de ce spot, avec les repères de son pays (celui
     du catalogue et celui que le carnet corrige par son champ c). */
  for (const s of catalog) {
    const name = lotOf(s);
    for (const key of ['climate', 'access', 'wild', 'fr', 'en', 'es']) if (full[key].spots[s.id] !== undefined) assert.equal(where[key].get(s.id), name, `${key} de ${s.id} absent de son lot. ${RELANCER}`);
    for (const lang of ['fr', 'en', 'es']) for (const c of [full.fr.spots[s.id] && full.fr.spots[s.id].c, s.country]) {
      if (c && full[lang].countries[c] !== undefined) assert.deepEqual(LOTS[`${name}.${lang}`].countries[c], full[lang].countries[c], `repères ${lang} de ${c} pour ${s.id}`);
    }
  }
  for (const key of Object.keys(where)) assert.equal(where[key].size, catalog.filter(s => full[key].spots[s.id] !== undefined).length, key);
});

test('zéro négatif : une normale « -0.0 » du climat reste négative dans son lot (la fiche l’affiche « -0 »)', () => {
  /* Trouvé à l’écran le 14 déc. 2026 : la température minimale de mars à Hood River, -0.0 dans le fichier complet,
     devenait 0 dans le lot (JSON.stringify), et la fiche affichait « 0 » au lieu de « -0 ». */
  const zeros = [];
  (function walk(v, at) { if (typeof v === 'number') { if (Object.is(v, -0)) zeros.push(at); } else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], at.concat(k)); })(full.climate.spots, []);
  for (const at of zeros) {
    const inLot = at.reduce((v, k) => v[k], LOTS[lotOf(byId[at[0]])].climate.spots);
    assert.ok(Object.is(inLot, -0), `${at.join('.')} : zéro négatif perdu dans le lot. ${RELANCER}`);
  }
  assert.equal(shards.dump({ a: [-0, 0, 1.5, 'x', null], b: { c: -0 } }), '{"a":[-0,0,1.5,"x",null],"b":{"c":-0}}');
  assert.ok(Object.is(vm.runInNewContext('(' + shards.dump([-0]) + ')')[0], -0));
});

/* ------------------------------------------------------------------------------------------------------------------
   Les vrais chargeurs dans un contexte vm. Le faux réseau lit les fichiers du dépôt ; `block` rend une adresse
   injoignable. `preset` exécute des fichiers complets avant les chargeurs (comme une page où ils sont déjà là). */
class El {
  constructor(tag) {
    const self = this;
    this.tag = tag; this.id = ''; this.hidden = false; this.innerHTML = ''; this.children = []; this.cls = new Set(); this.clientWidth = 340; this.dataset = {};
    this.classList = { add: c => { self.cls.add(c); }, remove: c => { self.cls.delete(c); }, contains: c => self.cls.has(c), toggle(c, force) { const on = force === undefined ? !self.cls.has(c) : !!force; if (on) self.cls.add(c); else self.cls.delete(c); return on; } };
  }
  prepend(el) { this.children.unshift(el); }
  append(el) { this.children.push(el); }
  after() {}
  before() {}
  insertBefore() {}
  remove() {}
  setAttribute() {}
  closest() { return null; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  insertAdjacentHTML() {}
}
function browser({ lang = 'fr', block = () => false, preset = [], fiche = false } = {}) {
  const requests = [], made = [];
  const infos = new El('div'), faune = new El('div'), prep = new El('div'), seasonsHost = new El('div');
  faune.cls.add('dcat');
  /* fiche : la page « Le coin » a son récit, de quoi laisser spot-guide.js monter ses sections (mount). */
  if (fiche) { const story = new El('div'); infos.querySelector = sel => (sel === '.field-story' ? story : null); }
  const withId = (host, id) => host.children.find(e => e.id === id) || null;
  let ctx;
  const doc = {
    head: { append(s) {
      const url = String(s.src); requests.push(url);
      const file = url.split('?')[0];
      setImmediate(() => {
        if (block(url) || !fs.existsSync(path.join(root, file))) { if (s.onerror) s.onerror(); return; }
        vm.runInContext(read(file), ctx, { filename: file });
        if (s.onload) s.onload();
      });
    } },
    createElement: t => { const e = new El(t); made.push(e); return e; },
    addEventListener() {},
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector(sel) {
      switch (sel) {
        case '#dSeasons': return seasonsHost;
        case '#detail .dcat[data-cat="infos"]': return infos;
        case '#detail .dcat[data-cat="faune"]': return faune;
        case '#detail .dcat[data-cat="activites"]': return prep;
        case '#dSeasonTeaser': return withId(infos, 'dSeasonTeaser');
        case '#dWild': return withId(faune, 'dWild');
        case '#dGo': return withId(prep, 'dGo');
        default: return null;
      }
    }
  };
  ctx = vm.createContext({ document: doc, console, Intl, setTimeout, clearTimeout, addEventListener() {} });
  ctx.window = ctx;
  ctx.OB_I18N = { lang };
  /* Temps figé au 15 juillet 2026 : les rendus comparés ne dépendent pas de l’heure du test. */
  vm.runInContext('(function(){const R=Date;globalThis.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(2026,6,15)}static now(){return new R(2026,6,15).getTime()}}})()', ctx);
  vm.runInContext(read('catalog-runtime.js') + ';var SPOTS=window.OCEAN_CATALOG;', ctx);
  for (const f of preset) vm.runInContext(read(f), ctx, { filename: f });
  for (const f of ['spot-guide-model.js', 'spot-guide.js', 'spot-data-model.js', 'spot-data.js']) vm.runInContext(read(f), ctx, { filename: f });
  const spot = id => vm.runInContext(`SPOTS.find(s=>s.id===${JSON.stringify(id)})`, ctx);
  const snap = () => JSON.stringify({ seasons: seasonsHost.innerHTML, teaser: withId(infos, 'dSeasonTeaser') && [withId(infos, 'dSeasonTeaser').hidden, withId(infos, 'dSeasonTeaser').innerHTML], wild: withId(faune, 'dWild') && [withId(faune, 'dWild').hidden, withId(faune, 'dWild').innerHTML], go: withId(prep, 'dGo') && [withId(prep, 'dGo').hidden, withId(prep, 'dGo').innerHTML] });
  return { ctx, requests, spot, snap, made: id => made.find(e => e.id === id) || null, data: ctx.OceanSpotData, guide: ctx.OceanSpotGuide, plain: v => structuredClone(v === undefined ? null : v) };
}
const settle = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const bare = list => list.map(u => u.split('?')[0]);
const FULL = { climate: 'assets/data/spot-climate.js', access: 'assets/data/spot-access.js', wild: 'assets/data/spot-wildlife.js', fr: 'assets/data/spot-guides.js', en: 'assets/data/spot-guides.en.js', es: 'assets/data/spot-guides.es.js' };
const lot = (id, ext = '') => `${shards.DIR}/${lotOf(byId[id])}${ext}.js`;
const SOMMAIRE = `${shards.DIR}/index.js`;
/* Une mer en France (pays recoupé), une mer au Maroc sans relevé de faune, un lac, un spot dont le carnet corrige le pays. */
const SAMPLE = ['hossegor', 'tamri', 'annecy', 'uluwatu', 'cabopulmo'];

test('fiche : seuls le sommaire et le lot du pays sont demandés, et le rendu est celui des fichiers complets', async () => {
  for (const id of SAMPLE) assert.ok(byId[id], `spot d’essai absent du catalogue : ${id}`);
  const whole = browser({ preset: [FULL.climate, FULL.access, FULL.wild] });
  const lots = browser();
  let asked = [SOMMAIRE];
  for (const id of SAMPLE) {
    whole.data.update(whole.spot(id)); lots.data.update(lots.spot(id));
    await settle();
    if (!asked.includes(lot(id))) asked.push(lot(id));
    assert.deepEqual(bare(lots.requests), asked, `requêtes après ${id}`);
    assert.equal(lots.snap(), whole.snap(), `rendu de ${id} : lots et fichiers complets diffèrent`);
    assert.ok(lots.snap().length > 2000, `rendu de ${id} vide`);
    for (const key of ['climate', 'access', 'wild']) assert.deepEqual(lots.plain(lots.ctx[shards.SOURCES[key][1]].spots[id]), full[key].spots[id] ?? null, `${key} de ${id}`);
  }
  assert.deepEqual(whole.requests, [], 'fichiers complets déjà là : aucun lot demandé');
  /* Les adresses portent l’empreinte du sommaire : un lot modifié change d’adresse. */
  assert.match(lots.requests[0], /^assets\/data\/lots\/index\.js\?v=[0-9a-f]{12}$/);
  assert.equal(lots.requests[1], `${lot('hossegor')}?v=${INDEX.v[lotOf(byId.hossegor)]}`);
  /* Mêmes structures que les fichiers complets, marquées partial (non énumérable : la forme ne change pas). */
  const C = lots.ctx.OCEAN_CLIMATE, A = lots.ctx.OCEAN_ACCESS, W = lots.ctx.OCEAN_WILDLIFE;
  assert.deepEqual([Object.keys(C), Object.keys(A), Object.keys(W)].map(k => [...k]), [['meta', 'spots'], ['meta', 'countries', 'spots'], ['meta', 'taxa', 'spots']]);
  assert.deepEqual([C.partial, A.partial, W.partial], [true, true, true]);
  assert.deepEqual(lots.plain([C.meta, A.meta, W.meta]), [full.climate.meta, full.access.meta, full.wild.meta]);
  assert.ok(Object.keys(C.spots).length < catalog.length / 3);
});

test('qui demande tous les spots reçoit le fichier complet, même après une fiche (le piège de la globale partielle)', async () => {
  const b = browser();
  b.data.update(b.spot('tamri'));
  await settle();
  assert.equal(b.ctx.OCEAN_CLIMATE.partial, true);
  /* Poulpy (poulpy-assistant.js) : son accès aux normales rend null tant que le jeu n’est pas complet. */
  const src = read('poulpy-assistant.js'), m = /climate: (\(\) => \{[^\n]*?\}),\n/.exec(src);
  assert.ok(m, 'poulpy-assistant.js : accès climate() introuvable');
  const climate = vm.runInContext(`(${m[1]})`, b.ctx);
  assert.equal(climate(), null, 'Poulpy ne doit pas lire un lot comme s’il avait tous les spots');
  const got = await b.data.load('climate');
  assert.ok(bare(b.requests).includes(FULL.climate));
  assert.notEqual(got.partial, true);
  assert.equal(Object.keys(got.spots).length, Object.keys(full.climate.spots).length);
  assert.equal(b.ctx.OCEAN_CLIMATE, got);
  assert.equal(climate(), got.spots);
  /* Une fiche d’un autre pays : le climat complet est là, le lot n’apporte que l’accès et la faune. */
  b.data.update(b.spot('hossegor'));
  await settle();
  assert.equal(b.ctx.OCEAN_CLIMATE, got);
  assert.equal(b.ctx.OCEAN_ACCESS.partial, true);
  assert.deepEqual(b.plain(b.ctx.OCEAN_ACCESS.spots.hossegor), full.access.spots.hossegor);
  assert.ok(!bare(b.requests).includes(FULL.access) && !bare(b.requests).includes(FULL.wild));
  /* La vue légère (accueil, planificateur) n’est pas concernée par les lots. */
  const before = b.requests.length;
  await b.data.load('lite');
  assert.equal(bare(b.requests.slice(before)).join(), 'assets/data/spot-climate-lite.js');
});

test('sans lot (lots injoignables, spot personnel) : les fichiers complets, comme avant', async () => {
  const whole = browser({ preset: [FULL.climate, FULL.access, FULL.wild] });
  whole.data.update(whole.spot('hossegor'));
  await settle();
  const down = browser({ block: u => u.includes('/lots/') });
  down.data.update(down.spot('hossegor'));
  await settle();
  assert.deepEqual(bare(down.requests).sort(), [SOMMAIRE, FULL.climate, FULL.access, FULL.wild].sort());
  assert.equal(down.snap(), whole.snap());
  assert.notEqual(down.ctx.OCEAN_CLIMATE.partial, true);
  /* Le lot seul est injoignable (sommaire reçu). */
  const half = browser({ block: u => /\/lots\/fr-/.test(u) });
  half.data.update(half.spot('hossegor'));
  await settle();
  assert.deepEqual(bare(half.requests).sort(), [SOMMAIRE, lot('hossegor'), FULL.climate, FULL.access, FULL.wild].sort());
  assert.equal(half.snap(), whole.snap());
  /* Spot personnel : aucun lot ; les fichiers complets répondent, sans relevé pour lui. */
  const mine = browser();
  mine.data.update({ id: 'custom-ma-crique', custom: true, name: 'Ma crique', loc: 'Chez moi', world: 'fr', coords: { lat: 43.5, lon: -1.5 }, sports: ['surf'], level: 'variable', waterType: 'sea', dangers: [] });
  await settle();
  assert.deepEqual(bare(mine.requests).sort(), [SOMMAIRE, FULL.climate, FULL.access, FULL.wild].sort());
  /* Tout est injoignable : la fiche garde ses messages hors connexion, sans erreur. */
  const off = browser({ block: () => true });
  off.data.update(off.spot('hossegor'));
  await settle();
  assert.match(off.snap(), /Normales indisponibles hors connexion/);
});

test('carnet : la fiche lit le lot de son pays ; comparateur, voyages et Poulpy attendent le carnet complet', async () => {
  const whole = browser({ preset: [FULL.fr] });
  await whole.guide.load();
  assert.equal(whole.guide.ready(), true);
  const b = browser();
  const want = id => whole.plain({ e: whole.guide.estimate(whole.spot(id)), c: whole.guide.culture(whole.spot(id)), p: whole.guide.priceFor(id, 7) });
  const have = id => b.plain({ e: b.guide.estimate(b.spot(id)), c: b.guide.culture(b.spot(id)), p: b.guide.priceFor(id, 7) });
  const around = await b.guide.around(b.spot('hossegor'));
  assert.deepEqual(bare(b.requests), [SOMMAIRE, lot('hossegor', '.fr')], 'ni carnet complet, ni autre langue');
  assert.deepEqual(b.plain(around), whole.plain(await whole.guide.around(whole.spot('hossegor'))));
  assert.ok(around.length > 0);
  assert.equal(b.ctx.OCEAN_SPOT_GUIDES.partial, true);
  assert.deepEqual([...Object.keys(b.ctx.OCEAN_SPOT_GUIDES)], ['edition', 'countries', 'spots']);
  assert.equal(b.ctx.OCEAN_SPOT_GUIDES.edition, full.fr.edition);
  /* ready() : tous les spots (Poulpy, comparateur, voyages) ; ready(id) : ce spot. */
  assert.equal(b.guide.ready(), false);
  assert.equal(b.guide.ready('hossegor'), true);
  const other = catalog.find(s => s.country === 'France' && lotOf(s) !== lotOf(byId.hossegor)).id;
  assert.equal(b.guide.ready(other), false);
  assert.equal(b.guide.ready('tamri'), false);
  /* Tout le lot donne les mêmes prix et les mêmes repères que le carnet complet. */
  const mates = catalog.filter(s => lotOf(s) === lotOf(byId.hossegor)).map(s => s.id);
  for (const id of mates) { assert.equal(b.guide.ready(id), true, id); assert.deepEqual(have(id), want(id), `carnet de ${id}`); }
  /* Un spot dont le carnet corrige le pays : les repères du pays suivent. */
  await b.guide.around(b.spot('cabopulmo'));
  assert.deepEqual(have('cabopulmo'), want('cabopulmo'));
  assert.ok(have('cabopulmo').c.hello, 'repères du pays absents du lot');
  /* Comparateur : pas de prix calculé sur un carnet incomplet ; il attend, et demande le carnet complet. */
  assert.ok(!bare(b.requests).includes(FULL.fr));
  assert.match(b.guide.compareCell(b.spot('tamri')), /guide-compare-wait/);
  assert.match(b.guide.compareSpirit(b.spot('tamri')), /guide-compare-wait/);
  assert.equal(b.guide.compareCheapest(['hossegor', mates[1]]), null);
  assert.ok(bare(b.requests).includes(FULL.fr), 'le comparateur doit demander le carnet complet');
  await settle();
  assert.equal(b.guide.ready(), true);
  assert.notEqual(b.ctx.OCEAN_SPOT_GUIDES.partial, true);
  assert.equal(Object.keys(b.ctx.OCEAN_SPOT_GUIDES.spots).length, Object.keys(full.fr.spots).length);
  for (const id of ['tamri', other, 'uluwatu', 'hossegor']) assert.deepEqual(have(id), want(id), `carnet complet de ${id}`);
  assert.equal(b.guide.compareCell(b.spot('tamri')), whole.guide.compareCell(whole.spot('tamri')));
  assert.equal(b.guide.compareCheapest(['hossegor', 'tamri', 'uluwatu']), whole.guide.compareCheapest(['hossegor', 'tamri', 'uluwatu']));
  /* Carnet complet là : une fiche ne demande plus de lot. */
  const n = b.requests.length;
  await b.guide.around(b.spot('uluwatu'));
  assert.equal(b.requests.length, n);
});

test('carnet en anglais et en espagnol : le lot français et celui de la langue, avec les mêmes replis', async () => {
  for (const lang of ['en', 'es']) {
    const whole = browser({ lang, preset: [FULL.fr, FULL[lang]] });
    await whole.guide.load();
    const b = browser({ lang });
    const ids = ['tamri', 'hossegor', 'annecy'];
    for (const id of ids) await b.guide.around(b.spot(id));
    assert.deepEqual(bare(b.requests).sort(), [SOMMAIRE, ...ids.flatMap(id => [lot(id, '.fr'), lot(id, '.' + lang)])].sort(), lang);
    for (const id of ids) {
      assert.deepEqual(b.plain(b.guide.culture(b.spot(id))), whole.plain(whole.guide.culture(whole.spot(id))), `${lang} ${id}`);
      assert.deepEqual(b.plain(await b.guide.around(b.spot(id))), whole.plain(await whole.guide.around(whole.spot(id))), `${lang} ${id}`);
      assert.notDeepEqual(b.plain(b.guide.culture(b.spot(id))).respect, full.fr.spots[id].r, `${id} resté en français`);
    }
    assert.equal(b.ctx['OCEAN_SPOT_GUIDES_' + lang.toUpperCase()].partial, true);
    /* Puis le carnet complet (Poulpy, comparateur) : français et langue, complets. */
    await b.guide.load();
    assert.ok(bare(b.requests).includes(FULL.fr) && bare(b.requests).includes(FULL[lang]));
    assert.equal(b.guide.ready(), true);
    assert.deepEqual(b.plain(b.guide.culture(b.spot('uluwatu'))), whole.plain(whole.guide.culture(whole.spot('uluwatu'))));
  }
  /* Lot espagnol injoignable : l’anglais du même lot, comme avec les fichiers complets. */
  const es = browser({ lang: 'es', block: u => /\.es\.js/.test(u) });
  const en = browser({ lang: 'en', preset: [FULL.fr, FULL.en] });
  await en.guide.load();
  await es.guide.around(es.spot('tamri'));
  assert.deepEqual(bare(es.requests).sort(), [SOMMAIRE, lot('tamri', '.fr'), lot('tamri', '.es'), lot('tamri', '.en')].sort());
  assert.deepEqual(es.plain(es.guide.culture(es.spot('tamri'))), en.plain(en.guide.culture(en.spot('tamri'))));
  /* Lots injoignables : le carnet complet. */
  const down = browser({ block: u => u.includes('/lots/') });
  await down.guide.around(down.spot('tamri'));
  assert.deepEqual(bare(down.requests), [SOMMAIRE, FULL.fr]);
  assert.equal(down.guide.ready(), true);
});

test('carnet : une fiche qui attend son lot ne garde rien de la fiche précédente', async () => {
  /* Avant les lots, le carnet était là pour tous les spots ou pour aucun. Avec eux, une fiche peut s’ouvrir sans son
     carnet (lot en route, ou injoignable hors connexion) juste après une fiche déjà peinte : sans remise à zéro,
     « Ici, on vit comme ça », le coût sur place et « Sur place » du spot précédent restaient sur la nouvelle fiche. */
  const b = browser({ fiche: true, block: u => !u.includes('/lots/index.js') });
  b.guide.update(b.spot('hossegor')); // monte les sections ; rien n’arrive, tout est bloqué
  await settle(30);
  const SECTIONS = ['guideSpirit', 'guideAround', 'guideSleep', 'guideGlance', 'guideLive', 'guideCost', 'guidePrep'];
  for (const id of SECTIONS) assert.ok(b.made(id), `section ${id} non montée : le test ne vérifie plus rien`);
  /* Ce qu’aurait laissé une fiche peinte. */
  for (const id of SECTIONS) b.made(id).innerHTML = '<p>Hossegor</p>';
  b.made('guideLive').hidden = false; b.made('guideCost').hidden = false;
  b.guide.update(b.spot('tamri'));
  for (const id of SECTIONS) assert.doesNotMatch(b.made(id).innerHTML, /Hossegor/, `${id} garde le contenu de la fiche précédente pendant que le lot de la nouvelle se charge`);
  assert.match(b.made('guideSpirit').innerHTML, /guide-loading/);
  assert.equal(b.made('guideCost').hidden, true, 'le coût sur place reste masqué tant que le carnet n’est pas là');
  await settle(30);
  for (const id of SECTIONS) assert.doesNotMatch(b.made(id).innerHTML, /Hossegor/, `${id} garde le contenu de la fiche précédente après l’échec du chargement`);
  assert.match(b.made('guideSpirit').innerHTML, /n’a pas pu se charger/);
  /* Toute section montée est remise à zéro : en ajouter une à mount() sans la vider ici ferait échouer ce test. */
  const mounted = read('spot-guide.js').match(/section=\{([a-z,]+)\};/);
  assert.ok(mounted, 'liste des sections introuvable dans spot-guide.js');
  assert.equal(mounted[1].split(',').length, SECTIONS.length, 'une section du carnet a été ajoutée ou retirée : mettre ce test à jour');
});

test('garde-fou : seuls les fichiers relus pour les lots lisent les globales des données de spots', () => {
  /* Une de ces globales peut ne contenir qu’un lot (partial = true). Un fichier qui la lit doit soit ne viser que le
     spot ouvert, soit vérifier qu’elle est complète (OceanSpotData.load('climate'), OceanSpotGuide.load() et ready()).
     Avant d’ajouter un fichier à cette liste, vérifier qu’il ne prend pas « la globale existe » pour « tout est chargé ». */
  const REVIEWED = new Set(['spot-data.js', 'spot-guide.js', 'poulpy-assistant.js', 'attente-model.js']);
  const GLOBALS = /\bOCEAN_(?:CLIMATE(?!_LITE)|ACCESS|WILDLIFE|SPOT_GUIDES)\b/;
  const readers = fs.readdirSync(root).filter(f => f.endsWith('.js') && GLOBALS.test(read(f)));
  assert.deepEqual(readers.filter(f => !REVIEWED.has(f)), [], 'nouveau lecteur d’une globale de données de spots : voir le commentaire de ce test');
  const data = read('spot-data.js'), guide = read('spot-guide.js');
  /* Les chargeurs du jeu complet ne se contentent jamais de l’existence de la globale. */
  assert.match(data, /function load\(key\) \{\n    if \(whole\(key\)\) return Promise\.resolve\(window\[GLOBAL\[key\]\]\);/);
  assert.match(data, /const whole = key => \{ const g = window\[GLOBAL\[key\]\]; return !!g && g\.partial !== true; \};/);
  assert.match(guide, /if\(!loading\)loading=\(whole\(window\.OCEAN_SPOT_GUIDES\)\?Promise\.resolve\(\):inject\(DATA_URL\)\)/);
  assert.doesNotMatch(guide, /if\(!data\)\{/, 'comparateur, voyages et sélecteur d’étapes testent full, pas data');
  assert.match(read('poulpy-assistant.js'), /climate: \(\) => \{ const C = window\.OCEAN_CLIMATE; return \(C && C\.partial !== true && C\.spots\) \|\| null; \}/);
  /* Les adresses des fichiers complets restent dans les chargeurs : leurs générateurs y écrivent leur empreinte. */
  for (const f of ['spot-climate', 'spot-access', 'spot-wildlife']) assert.match(data, new RegExp(`assets/data/${f}\\.js\\?v=[0-9a-f]+`));
  for (const f of ['spot-guides', 'spot-guides\\.en', 'spot-guides\\.es']) assert.match(guide, new RegExp(`assets/data/${f}\\.js\\?v=[0-9a-f]+`));
});
