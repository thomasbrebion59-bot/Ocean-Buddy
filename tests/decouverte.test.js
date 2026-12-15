/* Onglet « Découverte » (lot A2 de la refonte, 14 déc. 2026) : écran racine entre Pays et Voyages, rempli par decouverte.js à
   la première ouverture. Sept blocs dans l’ordre, tous tirés d’un contenu qui existe (culture du jour, trois histoires de
   spots, mot du jour, saison de vent, tour du monde, quiz) ; la culture du jour change chaque jour et n’est jamais un pays
   de la rangée « À découvrir en <mois> » de l’onglet Pays ; « Tour du monde » une seule fois sur l’écran. */
const test = require('node:test'), assert = require('node:assert/strict');
const { read } = require('./src-extract.cjs');
const D = require('../decouverte.js');
const L = require('../home-layout-model.js');

const html = read('index.html'), js = read('decouverte.js'), css = read('decouverte.css'), feed = read('home-feed.js'), app = read('app.js');
const day = (m, d) => new Date(2026, m, d, 12);

test('jour de l’année : le même toute la journée, un de plus le lendemain', () => {
  assert.equal(D.dayOfYear(new Date(2026, 0, 1, 0, 5)), 0);
  assert.equal(D.dayOfYear(new Date(2026, 0, 1, 23, 55)), 0);
  assert.equal(D.dayOfYear(day(11, 14)) + 1, D.dayOfYear(day(11, 15)));
});

test('culture du jour : un pays aux six cartes, hors de la rangée de saison, qui change le lendemain', () => {
  const full = ['Brésil', 'Danemark', 'Espagne', 'France', 'Japon', 'Maroc', 'Portugal'], season = ['Brésil', 'Maroc'];
  const seen = new Set();
  for (let d = 1; d <= 20; d++) {
    const c = D.pickCulture({ full, season, date: day(11, d), rotate: L.rotate });
    assert.ok(full.includes(c), c); assert.ok(!season.includes(c), c);
    assert.notEqual(c, D.pickCulture({ full, season, date: day(11, d + 1), rotate: L.rotate }), 'un autre pays le lendemain');
    seen.add(c);
  }
  assert.equal(seen.size, full.length - season.length, 'tous les pays possibles passent');
  /* La liste qui suit (pays à découvrir quand il n’y a pas encore de tampon) commence par le pays du jour. */
  const list = D.cultureList({ full, season, date: day(11, 14), rotate: L.rotate });
  assert.equal(list[0], D.pickCulture({ full, season, date: day(11, 14), rotate: L.rotate }));
  assert.equal(D.pickCulture({ full: ['A'], season: ['A'], date: day(11, 14) }), null, 'aucun pays possible : rien');
});

test('trois histoires : anecdote et vraie photo, trois pays différents, autre tirage le lendemain, aucun classement', () => {
  const spots = [];
  for (let i = 0; i < 12; i++) spots.push({ id: 's' + String(i).padStart(2, '0'), country: 'P' + (i % 5) });
  spots.push({ id: 'z-sans-anecdote', country: 'Q' }, { id: 'z-sans-photo', country: 'R' }, { id: 'z-perso', country: 'S', custom: true });
  const anec = Object.fromEntries(spots.filter(s => s.id !== 'z-sans-anecdote').map(s => [s.id, 'Une histoire vraie.']));
  const hasPhoto = s => s.id !== 'z-sans-photo';
  const a = D.pickStories({ spots, anec, hasPhoto, date: day(11, 14), rotate: L.rotate });
  const b = D.pickStories({ spots, anec, hasPhoto, date: day(11, 15), rotate: L.rotate });
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map(s => s.country)).size, 3);
  for (const s of a) { assert.ok(anec[s.id]); assert.ok(hasPhoto(s)); assert.ok(!s.custom); }
  assert.notDeepEqual(a.map(s => s.id), b.map(s => s.id));
  /* Même tirage dans la même journée, quel que soit l’ordre du catalogue. */
  assert.deepEqual(D.pickStories({ spots: [...spots].reverse(), anec, hasPhoto, date: day(11, 14), rotate: L.rotate }).map(s => s.id), a.map(s => s.id));
});

test('écran posé dans index.html après Pays, styles et script reliés, titre hors traduction', () => {
  const at = html.indexOf('<section class="screen" id="pays"'), dc = html.indexOf('<section class="screen" id="decouverte" aria-labelledby="decouverteTitle">');
  assert.ok(at > 0 && dc > at, 'Découverte après Pays');
  assert.match(html, /<h1 id="decouverteTitle" tabindex="-1" translate="no" data-no-i18n>Découverte<\/h1>/);
  assert.match(html, /<div class="dc-body" id="decouverteBody" aria-busy="true"><\/div>/);
  assert.match(html, /<button class="n-decouverte" data-s="decouverte" onclick="go\('decouverte'\)" translate="no" data-no-i18n>Découverte<\/button>/);
  assert.ok(html.indexOf('href="decouverte.css') > html.indexOf('href="ui-accueil.css'));
  assert.ok(html.indexOf('src="decouverte.js') > html.indexOf('src="ui-nav.js'));
  assert.match(app, /const DECOUVERTE_LABEL=\{fr:'Découverte',en:'Discover',es:'Descubrir'\};/);
  /* Aucun script ne crée d’onglet après coup. */
  assert.doesNotMatch(js, /data-s=|\.nav\b/);
});

test('sept blocs dans l’ordre du plan ; « Tour du monde » une seule fois ; places réservées', () => {
  const tpl = js.slice(js.indexOf('host.innerHTML=`${cultureShell()}'), js.indexOf('host.removeAttribute(\'aria-busy\')'));
  const order = ['cultureShell()', 'storiesHTML(stories)', '${word}', '${wind}', 'tourShell()', 'quizHTML()'];
  const pos = order.map(s => tpl.indexOf(s));
  assert.ok(pos.every(p => p >= 0), JSON.stringify(pos));
  assert.deepEqual([...pos].sort((a, b) => a - b), pos, 'culture, histoires, mot, vent, tampons, quiz');
  assert.equal((js.match(/>Tour du monde</g) || []).length, 1, 'un seul « Tour du monde » écrit par l’écran');
  assert.match(feed, /const carnet=\{word:\(\)=>wordCard\(false,\{tour:false\}\)/, 'la carte du mot du jour, sans sa ligne « Tour du monde »');
  assert.match(feed, /\$\{mini\|\|!tour\?'':`<button type="button" class="ac-tour" data-cult-index>/);
  /* Les blocs qui attendent des données ont leur hauteur dès la pose. */
  assert.match(css, /\.dc-cult-grid\{display:grid;grid-template-columns:minmax\(0,1fr\);grid-template-rows:232px 160px;/);
  assert.match(css, /\.dc-tour-list\{[^}]*height:92px/);
  assert.match(css, /@media\(min-width:960px\)\{[\s\S]*\.dc-cult-grid\{grid-template-columns:minmax\(0,5fr\) minmax\(0,7fr\);grid-template-rows:300px/);
});

test('styles : jetons du thème, 1440 px au plus, survol à la souris seulement, mouvement réduit respecté', () => {
  assert.ok(css.startsWith('/* @creme-tokens */'));
  assert.match(css, /#decouverte\{max-width:1440px/);
  assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*scale\(1\.04\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{/);
  assert.match(css, /\.ocean-v2\.reduce-motion #decouverte/);
  /* Rien d’animé hors transform et opacity (transitions de l’écran). */
  const top = v => { const out = []; let depth = 0, cur = ''; for (const ch of v) { if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  for (const m of css.matchAll(/transition:([^;}]+)/g))
    for (const part of top(m[1])) assert.match(part.trim(), /^(none|transform|opacity)\b/, m[1]);
  /* Aucun texte sous 13 px. */
  for (const m of css.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 13, m[0]);
});

/* Relecture du 14 déc. : le tampon décoratif de « Tour du monde » ne descend pas sous 11 px (taille de base des tampons,
   tests/cultures-tampons.test.js) ; le nom du pays, lui, est écrit en clair à 13 px à côté. Il reste caché aux lecteurs
   d’écran (aria-hidden), puisque le nom en clair le dit. */
test('tampons de Découverte : 11 px au moins pour le dessin, nom en clair à 13 px', () => {
  const css = read('decouverte.css'), cult = read('cultures.js');
  const sf = css.match(/\.dc-stamp \.cult-stamp\{--sf:([\d.]+)px/);
  assert.ok(sf, 'taille du tampon déclarée');
  assert.ok(Number(sf[1]) >= 11, `tampon à ${sf[1]} px`);
  assert.match(css, /\.dc-stamp-n\{[^}]*font:600 13px/);
  assert.match(cult, /<span class="cult-stamp\$\{big\?' is-big':''\}[^>]*aria-hidden="true"/);
});
