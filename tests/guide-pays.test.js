/* Guide des pays (29 nov. 2026) : data/country-guide.json (fiches relues, scripts/assemble-country-guide.cjs), fichiers
   de l’app assets/data/country-guide.<fr|en|es>.json (scripts/build-cultures.cjs), page du pays enrichie (cultures.js),
   vue « Pays » d’Explorer et lien « Le guide de l’Inde » en bas de la page Le coin de la fiche. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../cultures-model.js');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = f => JSON.parse(read(f));
const catalog = json('data/catalog.json');
const guide = json('data/country-guide.json');
const LANGS = ['fr', 'en', 'es'];
const FORBIDDEN = /[—–·•→←↗↘⟶➜➔]/;

test('données : le guide est valide (schéma, langues, sources https, familles du catalogue)', () => {
  assert.deepEqual(M.validateGuide(guide, catalog), []);
  assert.ok(Object.keys(guide.countries).length >= 6, 'les six pays pilotes au moins');
  for (const c of ['Inde', 'Indonésie', 'Maroc', 'France', 'Égypte', 'Brésil']) assert.ok(guide.countries[c], c);
});

test('chaque phrase existe en français, en anglais et en espagnol, sans tiret long ni point médian', () => {
  const texts = [];
  for (const [name, e] of Object.entries(guide.countries)) {
    for (const [k, b] of Object.entries(e.brief || {})) texts.push([`${name}.brief.${k}`, b]);
    for (const [f, s] of Object.entries(e.sports || {})) {
      texts.push([`${name}.${f}.story`, s.story]);
      s.tips.forEach((t, i) => texts.push([`${name}.${f}.tips[${i}]`, t]));
    }
  }
  assert.ok(texts.length > 40);
  for (const [where, t] of texts) for (const l of LANGS) {
    assert.equal(typeof t[l], 'string', `${where}.${l}`);
    assert.ok(t[l].trim().length > 1, `${where}.${l} vide`);
    assert.doesNotMatch(t[l], FORBIDDEN, `${where}.${l}`);
    assert.doesNotMatch(t[l], /\bIA\b|intelligence artificielle|\bAI\b|inteligencia artificial/i, `${where}.${l} : aucune mention d’IA`);
  }
  /* Les trois langues sont bien différentes (pas une phrase française recopiée). */
  for (const [where, t] of texts) if (t.fr.length > 30) assert.notEqual(t.fr, t.en, where);
  /* Fichiers de l’app : la langue du fichier, les mêmes pays, aucun caractère interdit. */
  for (const l of LANGS) {
    const raw = read(`assets/data/country-guide.${l}.json`), d = JSON.parse(raw);
    assert.equal(d.lang, l);
    assert.deepEqual(Object.keys(d.countries).sort(), Object.keys(guide.countries).sort());
    assert.doesNotMatch(raw, FORBIDDEN, `country-guide.${l}.json`);
    assert.equal(d.countries.Inde.sports.surf.story, M.guideRuntime(guide, l, l === 'fr' ? v => v.replace(/(\p{L})'(?=\p{L})/gu, '$1’') : v => v).countries.Inde.sports.surf.story);
  }
  /* Français : apostrophes typographiques dans le fichier de l’app. */
  assert.doesNotMatch(JSON.stringify(json('assets/data/country-guide.fr.json').countries), /\p{L}'\p{L}/u);
});

test('chaque section a au moins une source en https', () => {
  for (const [name, e] of Object.entries(guide.countries)) {
    for (const [k, b] of Object.entries(e.brief || {})) assert.match(b.src.url, /^https:\/\/[^\s/]+\.[^\s/]+\//, `${name}.brief.${k}`);
    for (const [f, s] of Object.entries(e.sports || {})) {
      assert.ok(s.sources.length >= 1, `${name}.${f}`);
      for (const x of s.sources) { assert.ok(x.label.trim(), `${name}.${f} : nom de la source`); assert.match(x.url, /^https:\/\//, `${name}.${f}`); }
    }
  }
  /* Adresses propres dans l’app : espaces et lettres accentuées encodés. */
  for (const l of LANGS) for (const e of Object.values(json(`assets/data/country-guide.${l}.json`).countries)) {
    const urls = [...Object.values(e.brief || {}).map(b => b.src[1]), ...Object.values(e.sports || {}).flatMap(s => s.sources.map(x => x[1]))];
    for (const u of urls) { assert.match(u, /^https:\/\//); assert.doesNotMatch(u, /[\s\u00c0-\uffff]/, u); }
  }
});

test('les familles correspondent aux sports du catalogue (surf + bodyboard, kite + windsurf, plongée + snorkeling)', () => {
  assert.deepEqual(M.FAMILIES, { surf: ['surf', 'bodyboard'], vent: ['kitesurf', 'windsurf'], sousleau: ['plongee', 'snorkeling'] });
  for (const [name, e] of Object.entries(guide.countries)) {
    const fams = M.familiesOf(catalog, name);
    for (const f of Object.keys(e.sports || {})) assert.ok(fams.includes(f), `${name} : ${f} sans spot de ce sport`);
  }
  /* Les pays pilotes : une section pour chaque famille présente dans leurs spots. */
  assert.deepEqual(M.familiesOf(catalog, 'Inde'), ['surf', 'sousleau']);
  assert.deepEqual(M.familiesOf(catalog, 'Égypte'), ['vent', 'sousleau']);
  assert.deepEqual(M.familiesOf(catalog, 'Maroc'), ['surf', 'vent']);
  for (const c of ['Inde', 'Indonésie', 'Maroc', 'France', 'Égypte', 'Brésil']) assert.deepEqual(Object.keys(guide.countries[c].sports), M.familiesOf(catalog, c), c);
  /* Validation : une famille sans spot est refusée, une source http aussi. */
  const bad = JSON.parse(JSON.stringify(guide));
  bad.countries.Égypte.sports.surf = bad.countries.Inde.sports.surf;
  bad.countries.Inde.sports.surf.sources[0].url = 'http://example.org/';
  bad.countries.Maroc.sports.vent.story.es = 'Texto — con raya';
  const errs = M.validateGuide(bad, catalog).join('\n');
  assert.match(errs, /Égypte\.sports\.surf : aucun spot du pays ne pratique surf ni bodyboard/);
  assert.match(errs, /Inde\.sports\.surf\.sources\[0\]\.url : adresse https/);
  assert.match(errs, /Maroc\.sports\.vent\.story\.es : tiret long, point médian ou flèche interdits/);
});

test('meilleurs mois : les meilleurs mois de la fiche (chapitre Saisons) de chaque spot, puis la part des spots mois par mois', () => {
  /* Le vrai SpotDataModel (year, best, ranges) sur des normales d’essai. */
  const vmCtx = { window: {} }; vmCtx.window = vmCtx; vm.createContext(vmCtx); vm.runInContext(read('spot-data-model.js'), vmCtx);
  const real = vmCtx.SpotDataModel;
  const row = v => Array.from({ length: 12 }, (_, m) => v(m));
  const notes = { a: { surf: row(m => m < 4 ? .9 : .3), bodyboard: row(m => m === 11 ? .95 : .2) }, b: { surf: row(m => m < 2 || m === 6 ? .8 : .4) }, c: { kitesurf: row(() => .9) }, d: { surf: row(m => m === 8 ? .9 : .5) } };
  const SDM = { year: (c, a) => c[a], best: real.best, ranges: real.ranges };
  const spots = [{ id: 'a', sports: ['surf', 'bodyboard'] }, { id: 'b', sports: ['surf'] }, { id: 'c', sports: ['kitesurf'] }, { id: 'd', sports: ['surf'] }, { id: 'z', sports: ['surf'] }];
  const r = M.bestMonths(spots, 'surf', notes, SDM);
  assert.equal(r.spots, 3, 'seuls les spots de la famille qui ont des normales');
  /* a : janvier à avril et décembre (bodyboard) ; b : janvier, février, juillet ; d : septembre. */
  assert.deepEqual(r.votes, [2, 2, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1]);
  assert.deepEqual(r.months, [0, 1], 'au moins la moitié des spots');
  assert.deepEqual(JSON.parse(JSON.stringify(r.ranges)), [[0, 1]], 'plages de SpotDataModel.ranges');
  assert.deepEqual(r.levels, ['best', 'best', 'good', 'good', 'low', 'low', 'good', 'low', 'good', 'low', 'low', 'good']);
  assert.equal(M.bestMonths(spots, 'sousleau', notes, SDM), null);
  /* Aucun mois ne réunit la moitié des spots : les mois les plus cités. */
  const few = M.bestMonths([{ id: 'x', sports: ['surf'] }, { id: 'y', sports: ['surf'] }, { id: 'w', sports: ['surf'] }], 'surf', { x: { surf: row(m => m === 3 ? .9 : .2) }, y: { surf: row(m => m === 5 ? .9 : .2) }, w: { surf: row(m => m === 3 || m === 9 ? .9 : .2) } }, SDM);
  assert.deepEqual(few.months, [3]);
  /* La page appelle bien les normales du chapitre Saisons (OceanSpotData.load('climate'), SpotDataModel). */
  const js = read('cultures.js');
  assert.match(js, /SD\.load\('climate'\)\.then\(C=>\{/);
  assert.match(js, /M\.bestMonths\(M\.familySpots\(SPOT_LIST\(\),c,f\),f,C&&C\.spots,SDM\)/);
  assert.match(js, /<b>Les meilleurs mois<\/b> <small>d’après nos spots<\/small>/);
});

/* ---------- La page du pays dans un contexte vm (vrai cultures-boot.js et vrai cultures.js) ---------- */
async function view(lang, withGuide) {
  const store = {};
  const doc = { readyState: 'loading', documentElement: { lang, classList: { add() {}, remove() {} } }, body: { classList: { contains: () => false } },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {} }) };
  const ctx = { document: doc, console, setTimeout, clearTimeout, Intl, URL, Date, Promise, Map, Set, JSON, Math, Object, Array, String, Number, RegExp, Error,
    navigator: {}, location: { hash: '', pathname: '/', search: '' }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    matchMedia: () => ({ matches: false }), requestAnimationFrame: () => 0, addEventListener() {}, MutationObserver: class { observe() {} },
    SPOTS: catalog, OB_I18N: { lang },
    fetch: url => {
      const m = /assets\/data\/(cultures|country-guide)\.(\w+)\.json/.exec(url);
      if (!m || (m[1] === 'country-guide' && !withGuide)) return Promise.resolve({ ok: false, status: 404 });
      return Promise.resolve({ ok: true, json: () => Promise.resolve(json(`assets/data/${m[1]}.${m[2]}.json`)) });
    } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('cultures-model.js'), ctx);
  vm.runInContext(read('cultures-boot.js'), ctx);
  vm.runInContext(read('cultures.js'), ctx);
  const v = ctx.OceanCultures._view;
  await v.load();
  await v.loadGuide().catch(() => null);
  return v;
}

test('la page d’un pays sans guide ne change pas ; un pays du guide gagne « En bref » et ses sections de sports', async () => {
  const withG = await view('fr', true), without = await view('fr', false);
  const noGuide = [...new Set(catalog.map(s => s.country))].filter(c => !guide.countries[c]);
  assert.ok(noGuide.includes('Tanzanie'));
  for (const c of noGuide.slice(0, 40).concat('Tanzanie')) {
    const page = withG.pageHTML(c);
    assert.equal(page, without.pageHTML(c), c + ' : page identique avec ou sans guide');
    assert.doesNotMatch(page, /cg-brief|cg-sport|cg-months|Guide du pays relu/, c + ' : aucune section du guide');
  }
  const inde = withG.pageHTML('Inde');
  assert.match(inde, /<section class="cg-brief"[^>]*><h2 class="cg-h" id="cgBriefTitle">En bref<\/h2>/);
  for (const k of ['Langues', 'Monnaie', 'Prises électriques', 'Conduite', 'Urgence']) assert.match(inde, new RegExp(`<dt>${k}</dt>`), k);
  assert.equal((inde.match(/class="cg-sport"/g) || []).length, 2);
  assert.match(inde, /id="cgTitle-surf" translate="no" data-no-i18n>Le surf en Inde<\/h2>/);
  assert.match(inde, /id="cgTitle-sousleau" translate="no" data-no-i18n>La plongée et le snorkeling en Inde<\/h2>/);
  assert.doesNotMatch(inde, /data-cg-family="vent"/, 'pas de section vide');
  /* Ordre : haut, En bref, cartes de culture, sports, spots du pays, pays suivant. */
  const at = s => inde.indexOf(s);
  assert.ok(at('cult-hero') < at('cg-brief') && at('cg-brief') < at('cult-words') && at('cult-words') < at('cult-sea') && at('cult-sea') < at('data-cg-family="surf"')
    && at('data-cg-family="surf"') < at('data-cg-family="sousleau"') && at('data-cg-family="sousleau"') < at('class="cult-spots"') && at('class="cult-spots"') < at('cult-next'));
  /* Chaque fait d’« En bref » et chaque section a son lien de source. */
  assert.equal((inde.match(/<a class="cult-src" href="https:/g) || []).length >= 4 + 1, true);
  assert.equal((inde.match(/<p class="cg-sources"><span>Sources :<\/span> <a href="https:/g) || []).length, 2);
  /* Sans le guide (hors connexion), l’Inde garde sa page d’avant. */
  assert.doesNotMatch(without.pageHTML('Inde'), /cg-/);
  assert.match(withG.pageHTML('Égypte'), />Le kite et la planche à voile en Égypte</);
});

test('titres et lien du guide dans les trois langues (articles corrects, tournure sûre pour un pays inconnu)', async () => {
  const fr = await view('fr', true), en = await view('en', true), es = await view('es', true);
  assert.match(en.pageHTML('Indonésie'), />Diving and snorkelling in Indonesia</);
  assert.match(es.pageHTML('Indonésie'), />El buceo y el snorkel en Indonesia</);
  assert.match(en.pageHTML('Inde'), /<p class="cg-story" translate="no" data-no-i18n>The Mantra Surf Club was founded in 2004/);
  assert.match(es.pageHTML('Maroc'), />El kitesurf y el windsurf en Marruecos</);
  void fr;
  const ctx = { document: { addEventListener() {}, querySelector: () => null }, addEventListener() {}, location: { hash: '' }, setTimeout, console };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('cultures-boot.js'), ctx);
  const C = ctx.OceanCultures;
  const want = { Inde: 'Le guide de l’Inde', Maroc: 'Le guide du Maroc', France: 'Le guide de la France', Égypte: 'Le guide de l’Égypte', Brésil: 'Le guide du Brésil', Indonésie: 'Le guide de l’Indonésie', Philippines: 'Le guide des Philippines', Oman: 'Le guide d’Oman', Cuba: 'Le guide de Cuba' };
  for (const [c, t] of Object.entries(want)) assert.equal(C.guideLink(c, 'fr'), t);
  assert.equal(C.guideLink('Atlantide', 'fr'), 'Guide du pays : Atlantide', 'pays inconnu : sans article');
  assert.equal(C.guideLink('Philippines', 'en', 'Philippines'), 'Guide to the Philippines');
  assert.equal(C.guideLink('Royaume-Uni', 'es', 'Reino Unido'), 'Guía del Reino Unido');
  /* Tous les pays du catalogue ont un article connu (aucun ne tombe dans la tournure de secours). */
  for (const c of new Set(catalog.map(s => s.country))) assert.doesNotMatch(C.guideLink(c, 'fr'), /^Guide du pays/, c);
  assert.equal(C.sportTitle('surf', ['surf', 'bodyboard'], 'Inde', 'fr'), 'Le surf en Inde');
  assert.equal(C.sportTitle('vent', ['kitesurf'], 'Tanzanie', 'fr'), 'Le kite en Tanzanie', 'seulement les sports présents');
  assert.equal(C.sportTitle('sousleau', ['plongee', 'snorkeling'], 'Philippines', 'fr'), 'La plongée et le snorkeling aux Philippines');
  assert.equal(C.sportTitle('vent', ['kitesurf', 'windsurf'], 'Maroc', 'fr'), 'Le kite et la planche à voile au Maroc');
});

test('Explorer : une vue « Pays » à côté de Liste et Carte, et le lien du guide en bas de Le coin', () => {
  const ex = read('explore-list.js'), app = read('app.js'), nav = read('navigation.js'), js = read('cultures.js'), css = read('cultures.css');
  assert.match(ex, /data-exl-view="list" aria-pressed="true">Liste<\/button><button type="button" data-exl-view="map" aria-pressed="false">Carte<\/button><button type="button" data-exl-view="countries"/);
  assert.match(ex, /const COUNTRIES_LABEL = \{ fr: 'Pays', en: 'Countries', es: 'Países' \};/);
  assert.match(read('index.html'), /<div id="countryView" style="display:none"><\/div>/);
  assert.match(app, /if\(v==='countries'&&window\.OceanCultures\)OceanCultures\.ensure\(\)\.then\(x=>x\.renderCountries\(cv\)\)/);
  assert.match(nav, /view:\$\('#countryView'\)&&\$\('#countryView'\)\.style\.display!=='none'\?'countries':/);
  /* Liste : continents, recherche, photo, nombre de spots, sports, tampon ; une ligne ouvre la page du pays. */
  assert.match(js, /data-cult-open="\$\{esc\(c\)\}" data-cult-from="explore"/);
  assert.match(js, /\$\{on\?stampHTML\(c,s\.stamps\[c\]\):/);
  assert.match(js, /placeholder="Rechercher un pays" data-cty-q/);
  assert.match(js, /const matches=\(key,q\)=>!q\|\|\(' '\+key\)\.includes\(' '\+q\);/);
  /* Lien de la fiche : dernier élément de Le coin (après « J'ai surfé ici »). */
  assert.match(app, /renderCountryGuideLink\(_cty\);/);
  assert.match(app, /esc\(OceanCultures\.guideLink\(country\)\)/);
  assert.match(css, /\.ocean-v2 #detail \.dcat\[data-cat="infos"\]\.field-overview>#dCountryGuide\{order:99\}/);
});

test('« Dhanyavād » : le guillemet fermant ne passe plus seul à la ligne', () => {
  const js = read('cultures.js'), css = read('cultures.css');
  /* Espaces insécables autour du mot en français, dans la page (qw) et dans le texte partagé (qt). */
  assert.match(js, /const QT=\{fr:\['«\\u00a0','\\u00a0»'\],/);
  assert.match(js, /const qw=w=>\{const \[o,c\]=QT\[LG\(\)\];return esc\(o\)\+esc\(w\)\+esc\(c\);\};/);
  /* La carte ne coupe plus n’importe où (ce qui séparait « » ») : un mot trop long prend un corps plus petit. */
  const rule = css.match(/\.cult-word b\{([^}]*)\}/)[1];
  assert.match(rule, /overflow-wrap:normal/);
  assert.doesNotMatch(rule, /anywhere/);
  assert.match(js, /current=c;show\(pageHTML\(c,\{fresh:isNew\}\)\);fitWords\(\);fillMonths\(c\);/);
  assert.match(css, /\.cult-word b\[data-fit="1"\]\{font-size:24\.5px\}/);
});

test('assemblage : seules les fiches du dossier donné, validées, triées ; build-cultures écrit un fichier par langue', () => {
  const { assemble } = require('../scripts/assemble-country-guide.cjs');
  const { build } = require('../scripts/build-cultures.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-guide-'));
  const w = (rel, data) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data)); };
  const I = t => ({ fr: t + ' d\'essai', en: 'EN ' + t, es: 'ES ' + t });
  const S = { label: 'Source d’essai', url: 'https://example.org/a b' };
  w('data/catalog.json', [{ id: 'a1', country: 'Pays A', world: 'as', sports: ['surf'] }, { id: 'b1', country: 'Pays B', world: 'eu', sports: ['plongee'] }]);
  w('data/spot-guides.json', { countries: {} });
  w('cultures-boot.js', "const V='000000000000';\n");
  w('fiches/b.json', { 'Pays B': { reviewed: '2026-11-29', sports: { sousleau: { story: I('Récit'), tips: [I('Conseil')], sources: [S] } } } });
  w('fiches/a.json', { 'Pays A': { reviewed: '2026-11-29', brief: { currency: { ...I('Monnaie'), src: S } }, sports: { surf: { story: I('Récit'), tips: [I('Conseil')], sources: [S] } } } });
  w('fiches/pilote/a.json', { 'Pays A': { reviewed: '2026-11-29', sports: { vent: {} } } });
  const r = assemble(root, path.join(root, 'fiches'));
  assert.deepEqual(r.countries, ['Pays A', 'Pays B'], 'le sous-dossier pilote/ est ignoré');
  const out = JSON.parse(fs.readFileSync(path.join(root, 'data/country-guide.json'), 'utf8'));
  assert.deepEqual(Object.keys(out.countries), ['Pays A', 'Pays B']);
  const b = build(root, { log() {} });
  for (const l of LANGS) assert.ok(b.written.includes(`assets/data/country-guide.${l}.json`), l);
  const fr = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/country-guide.fr.json'), 'utf8'));
  assert.equal(fr.countries['Pays A'].sports.surf.story, 'Récit d’essai', 'apostrophe typographique');
  assert.deepEqual(fr.countries['Pays A'].brief.currency, { t: 'Monnaie d’essai', src: ['Source d’essai', 'https://example.org/a%20b'] });
  /* Un guide invalide arrête tout, avant toute écriture. */
  w('fiches2/a.json', { 'Pays A': { reviewed: '2026-11-29', sports: { vent: { story: I('Récit'), tips: [I('Conseil')], sources: [S] } } } });
  assert.throws(() => assemble(root, path.join(root, 'fiches2')), /aucun spot du pays ne pratique kitesurf ni windsurf/);
});
