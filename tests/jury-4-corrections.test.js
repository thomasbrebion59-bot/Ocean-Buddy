'use strict';
/* Corrections du jury n° 4 de la refonte grand écran (15 déc. 2026) : la moyenne du mois jamais coupée dans la liste
   d'Explorer, l'ordre du clavier sur l'accueil, le mot du jour à la hauteur de la saison de vent, le panneau de culture à
   la hauteur de son contenu, le crédit de la photo du vent toujours visible, et le héros du téléphone lisible. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('liste d’Explorer : la moyenne du mois sur sa propre ligne, entière, dans la place réservée de 56 px', () => {
  const css = read('ui-listes.css');
  assert.match(css, /\.ocean-v2 \.exl-live\{[^}]*height:56px/);
  assert.match(css, /\.ocean-v2 \.exl-live:has\(>\.ui-clim\)\{grid-template-columns:auto minmax\(0,1fr\);column-gap:12px;row-gap:6px;align-items:center\}/);
  assert.match(css, /\.ocean-v2 \.exl-live>\.ui-clim\{display:contents\}/);
  assert.match(css, /\.ocean-v2 \.exl-live>\.ui-clim>\.ui-clim-m\{grid-area:2\/1\/3\/3;[^}]*font-size:13px;[^}]*white-space:nowrap/);
  assert.match(css, /\.ocean-v2 \.exl-live>\.ui-clim~\*\{grid-area:1\/2;/);
});

test('accueil, ordinateur : l’ordre du document suit la grille (Tab), le téléphone garde le sien', () => {
  const L = require('../home-layout-model.js');
  assert.deepEqual(L.V17.flat(), ['mesSpots', 'bon', 'mois', 'types', 'pays', 'voyage', 'porte']);
  assert.deepEqual(L.V17_WIDE.flat(), ['bon', 'mesSpots', 'mois', 'voyage', 'types', 'pays', 'porte']);
  assert.deepEqual([...L.V17.flat()].sort(), [...L.V17_WIDE.flat()].sort(), 'les mêmes rubriques');
  const feed = read('home-feed.js');
  assert.match(feed, /const cols=\(wideNow&&Layout\?\.V17_WIDE\)\|\|Layout\?\.V17\|\|/);
  assert.match(feed, /function rewide\(\)\{if\(V2&&built&&matchMedia\('\(min-width:960px\)'\)\.matches!==builtWide\)mount\(\);\}/);
  /* reading-flow faisait passer Tab deux fois par « Mes spots » (colonnes en display:contents). */
  assert.doesNotMatch(read('ui-accueil.css').replace(/\/\*[\s\S]*?\*\//g, ''), /reading-flow/);
});

test('Découverte : mot du jour et saison de vent à la même hauteur, panneau à la hauteur de son contenu, crédit visible', () => {
  const css = read('decouverte.css');
  assert.match(css, /\.ocean-v2 #decouverte \.dc-duo\{grid-template-columns:minmax\(0,7fr\) minmax\(0,5fr\);gap:20px;align-items:stretch\}/);
  assert.match(css, /@media\(min-width:1440px\)\{[^@]*\.ac-quiz-pic[^{]*\{width:275px;height:275px\}/);
  assert.match(css, /\.ocean-v2 \.dc-panel\{bottom:auto;max-height:calc\(100vh - 32px\)/);
  assert.match(css, /\.ocean-v2 \.dc-pn-other:last-child:nth-child\(odd\)\{grid-column:1\/-1\}/);
  assert.match(css, /\.ocean-v2 #decouverte \.ac-wind-ph>\.ph-credit\{[^}]*display:block;[^}]*font:500 13px\/1\.3 var\(--body\);[^}]*opacity:1/);
});

test('héros du téléphone : voile local et pastilles sous « Eau en … » et le libellé du sport', () => {
  const css = read('ui-accueil.css');
  const i = css.indexOf('Jury n° 4 (téléphone et tablette)');
  assert.ok(i > 0);
  const bloc = css.slice(i, css.indexOf('}\n', css.indexOf('.ac-slide-acts small{', i)) + 2);
  assert.match(bloc, /@media\(max-width:959px\)\{/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide::after\{content:"";[^}]*z-index:-1;pointer-events:none;/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide-sea>small\{[^}]*background:color-mix\(in srgb,var\(--t-scrim\) 50%,transparent\)/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide-acts small\{[^}]*background:color-mix\(in srgb,var\(--t-scrim\) 50%,transparent\)/);
});
