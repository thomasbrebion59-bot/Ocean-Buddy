/* Données et calculs des pages publiques (scripts/build-seo.cjs), sans HTML : lus aussi par les tests.
   Les saisons ne sont PAS recalculées ici : elles viennent du modèle de l'app (spot-data-model.js), avec les règles de
   l'onglet Saisons de la fiche (spot-data.js) : mêmes sports, mêmes quatre niveaux, même période en toutes lettres.
   Une page publique ne peut donc pas dire autre chose que l'app. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SPORT_IDS, NOMS_PROPRES, T } = require('./seo-textes.cjs');

const ROOT = path.resolve(__dirname, '..');
const M = require(path.join(ROOT, 'spot-data-model.js'));
const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const has = (v) => v != null && Number.isFinite(v);
const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/* ---------- Chargement (une fois) ---------- */
let cache = null;
function donnees() {
  if (cache) return cache;
  const climate = json('data/climate.json'), access = json('data/access.json');
  cache = {
    catalog: json('data/catalog.json').slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    climate: climate.spots, climateEdition: (climate.meta || {}).edition || '',
    access: access.spots,
    guides: json('data/spot-guides.json').spots || {},
    seasons: json('data/seasons.json'),
    dict: { en: json('locales/translations/en.json'), es: json('locales/translations/es.json') },
    gauge: dangerGaugeFromApp(),
  };
  return cache;
}

/* Jauge de danger de l'app, lue dans app.js sans le modifier (même extraction que tests/poulpy-helpers.cjs) : le poids
   le plus fort parmi les lignes de danger, de 1 à 4. Si app.js ne contient plus ces repères, on s'arrête en le disant
   plutôt que de publier des fiches sans jauge ou avec une jauge différente de celle de l'app. */
function dangerGaugeFromApp() {
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const a = 'var DANGER_GAUGE=', b = 'window.dangerGauge=dangerGauge;';
  const i = app.indexOf(a), j = i < 0 ? -1 : app.indexOf(b, i);
  if (i < 0 || j < 0) throw Error('build-seo : jauge de danger introuvable dans app.js (repères « ' + a + ' » … « ' + b + ' »)');
  const ctx = {};
  vm.runInNewContext(app.slice(i, j) + '\nthis.out=dangerGauge;', ctx);
  return ctx.out;
}

/* ---------- Traductions ---------- */
/* Texte du catalogue dans la langue de la page. La clé du dictionnaire est le texte français exact. Un texte absent du
   dictionnaire et de NOMS_PROPRES est noté dans « manques » : le générateur s'arrête à la fin en les nommant, pour
   qu'aucune phrase française ne sorte sur une page anglaise ou espagnole. */
function traducteur(lang, manques) {
  if (lang === 'fr') return (text) => clean(text);
  const dict = donnees().dict[lang];
  const own = (k) => Object.prototype.hasOwnProperty.call(dict, k);
  return (text, where) => {
    const raw = String(text == null ? '' : text), c = clean(raw);
    if (!c) return '';
    if (own(raw)) return clean(dict[raw]);
    if (own(c)) return clean(dict[c]);
    if (NOMS_PROPRES.has(c)) return c;
    manques.push({ lang, where: where || '', text: c });
    return c;
  };
}

/* ---------- Saisons : les règles de spot-data.js (onglet Saisons) ---------- */
const WIND_ACTS = ['kitesurf', 'windsurf', 'wingfoil'];
const WAVE_ACTS = ['surf', 'bodyboard'];
/* app.js, spotSports : les sports connus de la fiche, sans doublon, dans l'ordre du catalogue. */
const spotSports = (s) => (Array.isArray(s.sports) ? s.sports.filter((id, i, all) => SPORT_IDS.includes(id) && all.indexOf(id) === i) : []);
/* spot-data.js, windUnseen : le vent du spot ne se voit pas dans nos normales, le modèle ne le note pas. */
const windUnseen = (c, a) => { if (!WIND_ACTS.includes(a)) return false; const k = (M.month(c, 0) || {}).kiteMax; return k != null && k <= M.WIND_SEEN; };
/* spot-data.js, calActs : sports du calendrier (notés, ou vent non vu). */
const calActs = (s, c) => (c ? spotSports(s).filter((a) => windUnseen(c, a) || M.yearFor(c, a, s).some((v) => v != null)) : []);
/* spot-data.js, calAct sans choix de l'utilisateur : le premier sport de la fiche s'il est au calendrier, sinon le premier du calendrier. */
const mainAct = (s, c) => { const acts = calActs(s, c), want = spotSports(s)[0]; return acts.includes(want) ? want : acts[0]; };

/* Calendrier d'un sport : notes, niveaux (0 à 3, null sans relevé), meilleurs mois (topMonths) et mois du meilleur
   niveau laissés hors pleine saison (spot-data.js, offSeason). */
function calendrier(s, c, a) {
  if (windUnseen(c, a)) return { act: a, unseen: true };
  const y = M.yearFor(c, a, s), top = M.topMonths(y, a), keep = new Set(top.months);
  const levels = y.map((v) => M.level(v));
  const off = y.map((v, m) => top.level >= 1 && M.level(v) === top.level && !keep.has(m));
  return { act: a, unseen: false, y, levels, off, top };
}
const calendriers = (s, c) => calActs(s, c).map((a) => calendrier(s, c, a));
/* Page « où partir » : le mois fait partie des meilleurs mois du sport (topMonths), au niveau « bon » au moins. */
const enSaison = (cal, m) => !!cal && !cal.unseen && cal.top.level >= 2 && cal.top.months.includes(m);

/* Le carnet donne une saison mais data/seasons.json n'a aucun mois pour ce spot (spot-data.js, seasonsGap). */
function desaccord(s, c) {
  const D = donnees(), g = D.guides[s.id] || {};
  const carnet = !!(g.season || (s.editorialStatus === 'reviewed' && s.visit && s.visit.bestPeriod));
  const acts = calActs(s, c), unseenAll = acts.length > 0 && acts.every((a) => windUnseen(c, a));
  return M.seasonsDisagree(D.seasons, s.id, carnet) && !unseenAll;
}

/* ---------- Nombres et périodes ---------- */
/* Même arrondi que l'app (Intl), puis le séparateur décimal de la langue. « en-US » pour des chiffres stables d'une
   version de Node à l'autre ; aucun groupe de milliers (les valeurs restent sous 10 000). */
const fmtCache = {};
function num(lang, v, d = 0) {
  if (!has(v)) return '–';
  const f = fmtCache[d] || (fmtCache[d] = new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: false }));
  const out = f.format(v).replace(/^-0(\.0+)?$/, '0$1');
  return T[lang].dec === ',' ? out.replace('.', ',') : out;
}
const periode = (lang, ranges) => M.periodText(ranges, (m) => T[lang].months[m], lang);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/* Mois le plus froid et le plus chaud d'une série (le premier en cas d'égalité) ; null si la série est vide. */
function extremes(arr) {
  if (!Array.isArray(arr)) return null;
  let lo = -1, hi = -1;
  arr.forEach((v, m) => { if (!has(v)) return; if (lo < 0 || v < arr[lo]) lo = m; if (hi < 0 || v > arr[hi]) hi = m; });
  return lo < 0 ? null : { lo, hi, min: arr[lo], max: arr[hi] };
}
/* Quatrième mesure d'une carte et colonne du tableau : la houle pour les sports de vagues et sous l'eau, le vent pour
   le kite, le windsurf, le paddle et le kayak (ce que la fiche de l'app met en avant pour ces sports). */
const fourth = (a) => (['kitesurf', 'windsurf', 'paddle', 'kayak'].includes(a) ? 'wind' : 'swell');

module.exports = {
  ROOT, M, donnees, traducteur, clean, has, num, periode, cap, extremes, fourth,
  WIND_ACTS, WAVE_ACTS, spotSports, windUnseen, calActs, mainAct, calendrier, calendriers, enSaison, desaccord,
};
