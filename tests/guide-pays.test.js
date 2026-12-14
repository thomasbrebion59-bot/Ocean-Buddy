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

/* Revue du 29 nov. 2026, défaut 2 : le guide suit EXACTEMENT la règle du calendrier Saisons de la fiche
   (SpotDataModel.topMonths, la même fonction que spot-data.js), ligne par ligne (un spot, un sport de la famille). */
test('meilleurs mois : la règle du calendrier Saisons de la fiche, mois « Top » pour tous nos spots (sinon « surtout »)', () => {
  const vmCtx = { window: {} }; vmCtx.window = vmCtx; vm.createContext(vmCtx); vm.runInContext(read('spot-data-model.js'), vmCtx);
  const real = vmCtx.SpotDataModel;
  const row = v => Array.from({ length: 12 }, (_, m) => v(m));
  /* Niveaux : .8 = Top, .6 = Bon, .45 = Possible, .2 = Peu favorable. */
  const notes = { a: { surf: row(m => m < 5 || m > 8 ? .8 : .45), bodyboard: row(m => m < 6 || m > 9 ? .8 : .6) }, b: { surf: row(m => m < 10 ? .8 : .6) }, c: { kitesurf: row(() => .9) }, d: { surf: row(m => m === 8 ? .45 : .8) } };
  const SDM = { year: (c, a) => c[a], topMonths: real.topMonths, ranges: real.ranges };
  const spots = [{ id: 'a', sports: ['surf', 'bodyboard'] }, { id: 'b', sports: ['surf'] }, { id: 'c', sports: ['kitesurf'] }, { id: 'd', sports: ['surf'] }, { id: 'z', sports: ['surf'] }];
  const r = M.bestMonths(spots, 'surf', notes, SDM);
  assert.equal(r.rows, 4, 'une ligne par spot et par sport de la famille, comme le calendrier de la fiche');
  assert.equal(r.spots, 3, 'seuls les spots de la famille qui ont des normales');
  /* a (surf) : top hors juin à septembre ; a (bodyboard) : hors juillet à octobre ; b : de janvier à octobre ; d : sauf septembre. */
  assert.deepEqual(r.votes, [4, 4, 4, 4, 4, 3, 2, 2, 1, 3, 3, 3]);
  assert.deepEqual(r.months, [0, 1, 2, 3, 4], 'les mois « Top » pour toutes les lignes');
  assert.equal(r.mostly, false);
  assert.deepEqual(JSON.parse(JSON.stringify(r.ranges)), [[0, 4]]);
  assert.deepEqual(r.levels, ['best', 'best', 'best', 'best', 'best', 'good', 'good', 'good', 'low', 'good', 'good', 'good']);
  assert.equal(M.bestMonths(spots, 'sousleau', notes, SDM), null);
  /* Aucun mois commun : les mois « Top » pour la moitié des lignes ou plus, dits « surtout ». */
  const few = M.bestMonths([{ id: 'x', sports: ['surf'] }, { id: 'y', sports: ['surf'] }], 'surf', { x: { surf: row(m => m < 3 ? .8 : .3) }, y: { surf: row(m => m > 8 ? .8 : .3) } }, SDM);
  assert.deepEqual(few.all, []); assert.equal(few.mostly, true); assert.deepEqual(few.months, [0, 1, 2, 9, 10, 11]);
  /* « Toute l’année » seulement si les douze mois sont « Top » partout. */
  const year = M.bestMonths([{ id: 'x', sports: ['surf'] }, { id: 'y', sports: ['surf'] }], 'surf', { x: { surf: row(() => .8) }, y: { surf: row(() => .6) } }, SDM);
  assert.deepEqual(JSON.parse(JSON.stringify(year.ranges)), [[0, 11]], 'chaque ligne a ses douze mois au plus haut niveau atteint');
  /* La page appelle les normales du chapitre Saisons et la même fonction que la fiche. */
  const js = read('cultures.js');
  assert.match(js, /SD\.load\('climate'\)\.then\(C=>\{/);
  assert.match(js, /M\.bestMonths\(M\.familySpots\(SPOT_LIST\(\),c,f\),f,C&&C\.spots,SDM\)/);
  assert.match(js, /<b>Les meilleurs mois<\/b> <small>d’après nos spots<\/small>/);
  assert.match(read('cultures-model.js'), /for\(const m of SDM\.topMonths\(y,a\)\.months\)votes\[m\]\+\+;/);
  assert.match(read('spot-data.js'), /b = M\.topMonths\(y, a\)/);
  /* Une période « surtout » de douze mois n’est jamais écrite « toute l’année » (cultures.js, monthsText). */
  assert.match(js, /if\(r\.mostly&&r\.months\.length===12\)return '';/);
});

test('meilleurs mois sur les vraies normales : l’Inde n’a jamais le surf « top » pendant la mousson, Varkala d’accord avec sa fiche', () => {
  const ctxC = { window: {} }; vm.createContext(ctxC); vm.runInContext(read('assets/data/spot-climate.js'), ctxC);
  const C = ctxC.window.OCEAN_CLIMATE.spots, SDM = require('../spot-data-model.js');
  const r = M.bestMonths(M.familySpots(catalog, 'Inde', 'surf'), 'surf', C, SDM);
  for (const m of [5, 6, 7, 8]) assert.ok(!r.months.includes(m), 'mousson (juin à septembre) : ' + m);
  assert.notDeepEqual(JSON.parse(JSON.stringify(r.ranges)), [[0, 11]], 'jamais « toute l’année »');
  assert.equal(r.mostly, false);
  /* Chaque meilleur mois du pays est un mois « Top » du calendrier de la fiche de Varkala. */
  const varkala = catalog.find(s => s.id === 'varkala'), top = SDM.topMonths(SDM.year(C.varkala, 'surf', varkala.level), 'surf').months;
  for (const m of r.months) assert.ok(top.includes(m), 'Varkala, mois ' + m);
  /* Aucune ligne ne dit « toute l’année » sans que toutes les fiches le disent : vérifié pour les six pays pilotes. */
  for (const c of ['Inde', 'Indonésie', 'Maroc', 'France', 'Égypte', 'Brésil']) for (const f of M.familiesOf(catalog, c)) {
    const x = M.bestMonths(M.familySpots(catalog, c, f), f, C, SDM); if (!x || x.mostly || x.all.length < 12) continue;
    for (const s of M.familySpots(catalog, c, f)) for (const a of s.sports.filter(a => M.FAMILIES[f].includes(a))) if (C[s.id]) assert.equal(SDM.topMonths(SDM.year(C[s.id], a, s.level), a).months.length, 12, `${c} ${f} ${s.id}`);
  }
});

/* ---------- La page du pays dans un contexte vm (vrai cultures-boot.js et vrai cultures.js) ---------- */
/* withGuide : true (guide entier), false (aucun guide) ou une liste de pays retirés du guide chargé. */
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
      const data = json(`assets/data/${m[1]}.${m[2]}.json`);
      if (m[1] === 'country-guide' && Array.isArray(withGuide)) for (const c of withGuide) delete (data.countries || data)[c];
      return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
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

test('la page d’un pays sans guide ne change pas ; un pays du guide gagne « En bref » et « Les sports », le détail au toucher', async () => {
  /* Tous les pays du catalogue ont leur guide : on en retire quelques-uns du guide chargé pour simuler « sans guide ». */
  const noGuide = ['Islande', 'Finlande', 'Pologne', 'Suisse', 'Tanzanie', 'Kenya', 'Japon', 'Chine', 'Hong Kong', 'Malawi'];
  for (const c of noGuide) assert.ok(guide.countries[c], c + ' : présent dans le guide intégré');
  const withG = await view('fr', true), without = await view('fr', false), partial = await view('fr', noGuide);
  for (const c of noGuide) {
    const page = partial.pageHTML(c);
    assert.equal(page, without.pageHTML(c), c + ' : page identique à celle sans aucun guide quand le pays n’y est pas');
    assert.doesNotMatch(page, /cg-brief|cg-tile|cg-card|cg-months|Guide du pays relu|Les sports/, c + ' : aucune section du guide, aucune section vide');
  }
  const inde = withG.pageHTML('Inde');
  /* Haut : grande photo, nom, nombre de spots, langues ; plus de sur-titre en capitales. */
  assert.match(inde, /<h1 id="cultTitle" translate="no" data-no-i18n>Inde<\/h1>\s*<p class="cult-count">.*<span>8 spots<\/span><\/p>\s*<p class="cult-langs"/);
  assert.doesNotMatch(inde, /cult-kicker|Tour du monde des cultures/);
  /* En bref : quatre tuiles, un ou deux mots tirés du fait sourcé ; le fait entier et sa source au toucher. */
  assert.match(inde, /<h2 class="cg-h" id="cgBriefTitle">En bref<\/h2><div class="cg-tiles" style="--n:4">/);
  for (const [k, short] of [['currency', 'INR'], ['plugs', 'C, D, M'], ['driving', 'À gauche'], ['emergency', '112']]) assert.match(inde, new RegExp(`data-cg-open="brief:${k}"[^>]*>.*?<span>${short}</span></button>`), k);
  assert.equal(withG.briefShort('emergency', 'Police 122 (ou 112), ambulance 123, pompiers 180'), 'Plusieurs numéros', 'jamais un seul numéro de police donné pour « Urgence »');
  assert.equal(withG.briefShort('emergency', '112, ou 15 (ambulance), 17 (police)'), '112');
  assert.equal(withG.briefShort('plugs', 'Prises de types C et N, 60 Hz, 127 V ou 220 V selon les endroits'), 'C, N');
  /* Vague 2 : « (XPF ou CFP) » donne le code, et une source sans type de prise donne les tensions, jamais la phrase entière. */
  assert.equal(withG.briefShort('currency', 'Franc Pacifique (XPF ou CFP)'), 'XPF');
  assert.equal(withG.briefShort('plugs', 'Courant de 110 V et 220 V dans les hôtels, pense à prendre ton adaptateur'), '110 / 220 V');
  const brief = withG.briefPage('Inde');
  for (const k of ['Langues', 'Monnaie', 'Prises électriques', 'Conduite', 'Urgence']) assert.match(brief, new RegExp(`<dt>${k}</dt>`), k);
  assert.ok((brief.match(/<a class="cult-src" href="https:/g) || []).length >= 4);
  /* Les sports : une carte photo par famille présente (jamais vide), le détail dans sa page. */
  assert.equal((inde.match(/class="cg-card" data-cg-open="sport:/g) || []).length, 2);
  assert.match(inde, /data-cg-open="sport:surf">.*?<b translate="no" data-no-i18n>Le surf en Inde<\/b><small>3 spots<\/small><small class="cg-when" data-cg-when="surf"/);
  assert.doesNotMatch(inde, /sport:vent/, 'pas de carte vide');
  assert.doesNotMatch(inde, /class="cg-story"|class="cg-tips"/, 'histoire et conseils derrière un geste');
  const surf = withG.sportPage('Inde', 'surf');
  assert.match(surf, /id="cgTitle-surf" tabindex="-1" translate="no" data-no-i18n>Le surf en Inde<\/h2>/);
  assert.ok(surf.indexOf('data-cg-months="surf"') < surf.indexOf('class="cg-story"'), 'les mois (visuels) avant le texte');
  assert.match(surf, /<p class="cg-sources"><span>Sources :<\/span> <a href="https:/);
  assert.equal(withG.sportPage('Inde', 'vent'), '');
  /* La culture : cartes illustrées, un mot ; le texte au toucher. */
  for (const k of ['hello', 'thanks', 'food', 'fete', 'sea', 'respect']) assert.match(inde, new RegExp(`data-cg-open="cult:${k}"`), k);
  /* Revue du 30 nov. : plus de poignée de main pour « Pour saluer » (contre-sens pour Namaste) ni de pictogramme de l’app
     pour « Pour dire merci » : un pictogramme neutre en trait, en attendant saluer.webp et merci.webp. */
  /* 1er déc. : la main ouverte de saluer.webp contredirait « mains jointes » (Inde, Cambodge, Sri Lanka) : ces pays ont
     la peinture des mains jointes ; les autres pays du guide ont la main ouverte. */
  assert.match(inde, /data-cg-open="cult:hello"[^>]*><span class="cg-cult-art" aria-hidden="true"><img src="assets\/guide-pays\/saluer-mains-jointes\.webp"/);
  assert.doesNotMatch(inde, /guide-pays\/saluer\.webp/);
  assert.match(withG.culturePage('Inde', 'hello'), /saluer-mains-jointes\.webp/);
  const salutAilleurs = Object.keys(guide.countries).filter(c => c !== 'Inde' && !/mains jointes/.test(((withG.data?.[c] || {}).hello || [])[1] || ''));
  assert.ok(salutAilleurs.some(c => /data-cg-open="cult:hello"[^>]*><span class="cg-cult-art" aria-hidden="true"><img src="assets\/guide-pays\/saluer\.webp"/.test(withG.pageHTML(c))), 'la peinture saluer.webp sert aux autres pays');
  assert.match(inde, /data-cg-open="cult:thanks"[^>]*><span class="cg-cult-art" aria-hidden="true"><img src="assets\/guide-pays\/merci\.webp"/);
  assert.doesNotMatch(inde, /accueil\.webp|g-speech\.webp/);
  /* Monnaie : des billets en trait, jamais un « $ » sur la roupie. */
  assert.match(inde, /data-cg-open="brief:currency"[^>]*><svg class="cg-ic"[^>]*><rect x="2\.5" y="6" width="19" height="12" rx="2"\/>/);
  assert.match(withG.culturePage('Inde', 'sea'), /Le kettuvallam du Kerala<\/h2><p class="cg-sub-text"[^>]*>Coque en bois/);
  /* Ordre : haut, En bref, Les sports, La culture, spots du pays, pays suivant, sources repliées. */
  const at = s => inde.indexOf(s);
  assert.ok(at('cult-hero') < at('cgBriefTitle') && at('cgBriefTitle') < at('cgSportsTitle') && at('cgSportsTitle') < at('cgCultTitle') && at('cgCultTitle') < at('class="cult-spots"') && at('class="cult-spots"') < at('cult-next') && at('cult-next') < at('cult-sources'));
  /* Sans le guide (hors connexion), l’Inde garde une page propre : ni En bref ni Les sports. */
  assert.doesNotMatch(without.pageHTML('Inde'), /cg-tile|cg-card|cgBriefTitle|cgSportsTitle/);
  assert.match(withG.pageHTML('Égypte'), />Le kite et la planche à voile en Égypte</);
});

/* Pages de détail : focus sur leur titre, retour à la carte d’origine, Échap et Retour de l’app les ferment d’abord. */
test('page de détail d’un pays : région nommée, focus au titre puis à la carte d’origine, fermée avant la feuille', () => {
  const js = read('cultures.js');
  assert.match(js, /<section class="cg-subpage" data-cg-sub role="region" aria-labelledby="cgSubTitle" hidden><\/section>/);
  assert.match(js, /\(t\|\|\$\('\[data-cg-back\]',sub\)\)\?\.focus\(\{preventScroll:true\}\);/);
  assert.match(js, /const f=subFrom;subFrom=null;if\(!silent&&f\?\.isConnected\)try\{f\.focus\(\{preventScroll:true\}\);\}catch\(_\)\{\}/);
  assert.match(js, /box\.inert=true;box\.setAttribute\('aria-hidden','true'\);/, 'la page du pays dessous est inerte');
  assert.match(js, /dlg\.addEventListener\('cancel',e=>\{if\(closeSub\(\)\)e\.preventDefault\(\);\}\);/);
  assert.match(read('app-shell.js'), /if\(window\.OceanCultures\?\._view\?\.closeSub\?\.\(\)\)return true;\n\s*const dlg=/);
  assert.match(read('cultures.css'), /@keyframes cg-sub-in\{from\{transform:translate3d\(100%,0,0\)\}to\{transform:none\}\}/);
  assert.match(read('cultures.css'), /@media\(prefers-reduced-motion:reduce\)\{\.cg-subpage\.is-in\{animation:none\}/);
});

test('titres et lien du guide dans les trois langues (articles corrects, tournure sûre pour un pays inconnu)', async () => {
  const fr = await view('fr', true), en = await view('en', true), es = await view('es', true);
  assert.match(en.pageHTML('Indonésie'), />Diving and snorkelling in Indonesia</);
  assert.match(es.pageHTML('Indonésie'), />El buceo y el snorkel en Indonesia</);
  assert.match(en.sportPage('Inde', 'surf'), /<p class="cg-story" translate="no" data-no-i18n>The Mantra Surf Club was founded in 2004/);
  assert.match(fr.sportPage('Inde', 'surf'), /<p class="cg-story" translate="no" data-no-i18n>Le Mantra Surf Club a été fondé en 2004/, 'revue, défaut 14');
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

test('Explorer : les pays ont leur onglet (lot C), la vue « Pays » reste joignable, et le lien du guide en bas de Le coin', () => {
  const ex = read('explore-list.js'), app = read('app.js'), nav = read('navigation.js'), js = read('cultures.js'), css = read('cultures.css');
  /* Lot C (14 déc. 2026) : le sélecteur d’Explorer n’a plus que Planète et Liste ; « Pays » est l’onglet du menu, et un
     ancien état d’historique « countries » y mène. */
  assert.match(ex, /data-exl-view="map" aria-pressed="true" translate="no" data-no-i18n>[^<]*<\/button><button type="button" data-exl-view="list" aria-pressed="false">Liste<\/button><\/div>/);
  assert.match(nav, /const toPays=route\.view==='countries'&&route\.screen==='spots';/);
  assert.match(ex, /const COUNTRIES_LABEL = \{ fr: 'Pays', en: 'Countries', es: 'Países' \};/);
  assert.match(read('index.html'), /<div id="countryView" style="display:none"><\/div>/);
  assert.match(app, /if\(v==='countries'&&window\.OceanCultures\)OceanCultures\.ensure\(\)\.then\(x=>x\.renderCountries\(cv\)\)/);
  assert.match(nav, /view:\$\('#countryView'\)&&\$\('#countryView'\)\.style\.display!=='none'\?'countries':/);
  /* Liste : continents, recherche, photo, nombre de spots, sports, tampon ; une ligne ouvre la page du pays. */
  assert.match(js, /data-cult-open="\$\{esc\(c\)\}" data-cult-from="explore"/);
  assert.match(js, /\$\{on\?stampHTML\(c,s\.stamps\[c\]\):/);
  /* La recherche de l’en-tête d’Explorer filtre les pays dans cette vue (plus de second champ). */
  assert.match(js, /function queryCountries\(q\)\{cQuery=String\(q\|\|''\);filterCountries\(\);\}/);
  assert.match(ex, /if \(A\.countriesShown\(\) && A\.world\(\)\) \{ window\.OceanCultures\?\._view\?\.queryCountries\?\.\(v\); return; \}/);
  /* Revue, défaut 3 : sports lus par VoiceOver dans la langue de l’app (pas une liste française jointe). */
  assert.match(js, /const sportLabel=id=>\{const l=\(typeof SPORTMAP!=='undefined'&&SPORTMAP\[id\]\?\.label\)\|\|id;return window\.obT\?obT\(l\):l;\};/);
  assert.match(js, /<span class="cty-sports" role="img" aria-label="\$\{esc\(sp\.map\(sportName\)\.join\(', '\)\)\}"\$\{NT\}>/);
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

test('meilleurs mois : une famille de vent entièrement non vue le dit, au lieu de « pas encore de repère »', () => {
  const SDMx = require('../spot-data-model.js');
  const row12 = f => Array.from({ length: 12 }, (_, m) => f(m));
  const calm = { sea: row12(() => 22), air: { tx: row12(() => 26), tn: row12(() => 18), wind: row12(() => 20), kite: row12(() => 30) } };
  assert.equal(M.bestMonths([{ id: 'v', sports: ['kitesurf'] }], 'vent', { v: calm }, SDMx), 'unseen');
  assert.match(read('cultures.js'), /r==='unseen'/);
});
