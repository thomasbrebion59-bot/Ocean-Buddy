/* Banc d’essai de Poulpy : le moteur (poulpy-brain.js) branché sur les VRAIES données de l’app, sans DOM.
   Sert aux tests (tests/poulpy-*.test.js) et au relevé des essais (docs/poulpy/ESSAIS.md, scripts/poulpy-essais.cjs).
   Rien n’est simulé : catalogue, saisons, normales du climat, guide des pays, cultures, numéros d’urgence, jauge de
   danger et zones de l’onglet Nature viennent des fichiers que l’app charge ; les textes passent par le vrai i18n.js. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const json = f => JSON.parse(read(f));
/* Le vrai i18n.js dans un contexte à part : il redirige Intl et les dates « fr-FR » vers la langue de l’app, ce qui ne
   doit pas déborder sur le reste du test (le contexte garde ses propres Intl, Date et Number). */
function i18nContext(lang) {
  const doc = { readyState: 'loading', documentElement: {}, currentScript: null, addEventListener() {}, getElementById() { return null; }, title: '', write() {} };
  const ctx = vm.createContext({ document: doc, localStorage: { getItem: () => lang, setItem() {} }, navigator: { languages: [lang] },
    location: { search: '', href: 'http://x/' }, URLSearchParams, URL, console, setTimeout, NodeFilter: {} });
  ctx.window = ctx;
  vm.runInContext(read('locales/' + lang + '.js'), ctx);
  vm.runInContext(read('i18n.js'), ctx);
  return ctx;
}

const Brain = require('../poulpy-brain.js');
const Knowledge = require('../poulpy-knowledge.js');
const SDM = require('../spot-data-model.js');
const CM = require('../cultures-model.js');
const Rank = require('../spot-rank-model.js');
const Fit = require('../spot-fit-model.js');
const Guide = require('../spot-guide-model.js');
const CondModel = require('../conditions-model.js');
/* Compte Instagram : écrit dans social-links.js seulement (tests/social-links.test.js). */
const Social = require('../social-links.js');

/* Fichiers de données chargés par l’app (window.X = …). */
function windowData(file, name) { const ctx = { window: {} }; vm.runInNewContext(read(file), ctx); return ctx.window[name]; }
let cache = null;
function data() {
  if (cache) return cache;
  const app = require('./src-extract.cjs').appSource(); /* app.js et les fichiers qui en sont sortis au lot 0a */
  const slice = (a, b) => { const i = app.indexOf(a); if (i < 0) throw Error('app.js : ' + a); const j = app.indexOf(b, i); if (j < 0) throw Error('app.js : ' + b); return app.slice(i, j + b.length); };
  const line = start => { const i = app.indexOf('\n' + start); if (i < 0) throw Error('app.js : ' + start); return app.slice(i + 1, app.indexOf('\n', i + 1)); };
  const ctx = {};
  vm.runInNewContext([
    slice('function countryEmergency', '/*/EMERGENCY*/'),
    slice('var DANGER_GAUGE=', 'window.dangerGauge=dangerGauge;').replace('window.dangerGauge=dangerGauge;', ''),
    line('var BIOZONE='), line('var SPOT_ZONE='),
    'this.out={countryEmergency,dangerGauge,BIOZONE,SPOT_ZONE};'
  ].join('\n'), ctx);
  cache = {
    app: ctx.out,
    spots: windowData('catalog-runtime.js', 'OCEAN_CATALOG'),
    seasons: json('data/seasons.json'),
    photoScores: json('data/photo-scores.json'),
    lite: windowData('assets/data/spot-climate-lite.js', 'OCEAN_CLIMATE_LITE'),
    climate: windowData('assets/data/spot-climate.js', 'OCEAN_CLIMATE').spots,
    guides: windowData('assets/data/spot-guides.js', 'OCEAN_SPOT_GUIDES'),
    lexique: windowData('assets/data/poulpy-lexique.js', 'POULPY_LEXIQUE'),
    cultures: { fr: json('assets/data/cultures.fr.json').countries, en: json('assets/data/cultures.en.json').countries, es: json('assets/data/cultures.es.json').countries },
    guide: { fr: json('assets/data/country-guide.fr.json').countries, en: json('assets/data/country-guide.en.json').countries, es: json('assets/data/country-guide.es.json').countries }
  };
  return cache;
}
const i18n = {};
/* Traducteur de la langue : le dictionnaire d’abord (clé exacte), sinon le moteur de l’app (gabarits, libellés assemblés). */
function translator(lang) {
  if (lang === 'fr') return k => k;
  if (!i18n[lang]) { const c = i18nContext(lang); c.obT('Bonjour'); i18n[lang] = c; }
  const c = i18n[lang];
  return k => { const d = c.OB_I18N.dict; return d && Object.prototype.hasOwnProperty.call(d, k) ? d[k] : c.obT(k); };
}
const LOCALE = { fr: 'fr-FR', en: 'en', es: 'es' };

/* opts : lang, now (Date), user {level, sport, name, favs, xp}, screen {spot, country, trip}, trips [], conditions {id: {at, now}},
   budget (true : repère de prix chargé), sans : ['climate','lite','cultures','guide'] (données pas encore chargées), seed. */
function makeEnv(opts = {}) {
  const D = data(), lang = opts.lang || 'fr', t = translator(lang), sans = new Set(opts.sans || []);
  const now = () => opts.now || new Date(2026, 11, 3, 10, 0, 0);
  /* Tirage reproductible ; la graine est brassée pour que le premier tirage varie d’une graine à l’autre. */
  let seed = ((opts.seed == null ? 7 : opts.seed) * 1103515245 + 12345) % 2147483647;
  const state = { screen: opts.screen || {}, budget: opts.budget !== false };
  const monthName = m => new Intl.DateTimeFormat(LOCALE[lang], { month: 'long' }).format(new Date(2026, m, 15));
  const num = (v, d) => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
  const env = {
    lang, t, state,
    spots: D.spots, lexique: D.lexique, knowledge: Knowledge, SDM, CM, rank: Rank, fit: Fit,
    random: () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; },
    now, monthName,
    countryName: c => (D.cultures[lang][c] && D.cultures[lang][c].name) || t(c),
    guideLabel: c => (lang === 'en' ? 'Guide: ' : lang === 'es' ? 'Guía: ' : 'Guide : ') + ((D.cultures[lang][c] && D.cultures[lang][c].name) || c),
    units: (kind, v) => (kind === 'wind' ? num(v, 0) + ' km/h' : kind === 'length' ? num(v, 1) + ' m' : num(v, 0) + ' °C'),
    dateText: iso => new Date(iso + 'T12:00:00').toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric' }),
    gauge: s => D.app.dangerGauge(s),
    emergency: x => D.app.countryEmergency(x),
    inland: s => ['lake', 'inland'].includes(s && s.waterType),
    zone: s => D.app.BIOZONE[D.app.SPOT_ZONE[s.id]] || null,
    seasons: () => D.seasons, photoScores: () => D.photoScores,
    lite: () => (sans.has('lite') ? null : D.lite),
    climate: () => (sans.has('climate') ? null : D.climate),
    cultures: () => (sans.has('cultures') ? null : D.cultures[lang]),
    guide: () => (sans.has('guide') ? null : D.guide[lang]),
    user: () => Object.assign({ level: null, sport: null, name: '', favs: new Set(), xp: 0 }, opts.user || {}),
    screen: () => state.screen,
    trips: () => opts.trips || [],
    conditions: s => {
      const rec = opts.conditions && opts.conditions[s.id]; if (!rec) return null;
      return { now: rec.now, at: rec.at, stale: CondModel.isStale(rec, now().getTime()), stamp: CondModel.stampText(rec, now().getTime(), { tr: t, lang, locale: LOCALE[lang] }) };
    },
    checklist: () => [],
    social: () => ({ instagram: Social && Social.handle ? Social.handle() : null }),
    budgetReady: () => state.budget,
    budget: s => {
      const g = D.guides.spots[s.id] || {}, e = Guide.estimate({ country: g.c || s.country, loc: s.loc, world: s.world, name: s.name, id: s.id }, state.budget ? g.z : null);
      return e ? { lo: e.lo, hi: e.hi, peakLo: e.peakLo, peakHi: e.peakHi, peak: e.peak, label: e.label } : null;
    }
  };
  return env;
}
function makeGuide(opts) { const env = makeEnv(opts); const guide = Brain.create(env); guide.env = env; return guide; }
/* Réponse en texte lisible (pour les essais et les messages d’erreur des tests). */
const strip = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
function plain(ans) {
  const strip0 = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const out = ans.text.map(strip);
  for (const f of ans.facts) out.push('  - ' + (f.k ? f.k + ' : ' : '') + f.v);
  for (const t of ans.after || []) out.push(strip(t));
  for (const c of ans.cards) out.push('  [carte] ' + c.title + ', ' + c.sub + ' (' + c.tags.join(', ') + ')' + (c.lines.length ? ' : ' + c.lines.join(' ; ') : ''));
  if (ans.note) out.push('  (' + ans.note + ')');
  if (ans.actions.length) out.push('  [boutons] ' + ans.actions.map(a => a.label).join(' | '));
  if (ans.chips.length) out.push('  [suggestions] ' + ans.chips.map(c => c.label).join(' | '));
  return out.join('\n');
}
module.exports = { strip, Brain, Knowledge, SDM, CM, Rank, Fit, Guide, CondModel, data, makeEnv, makeGuide, translator, plain, root, read };
