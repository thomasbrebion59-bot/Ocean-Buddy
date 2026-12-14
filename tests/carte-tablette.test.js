'use strict';
/* Explorer sur tablette (14 déc. 2026). La coque de l'app passe en mode téléphone jusqu'à 959 px (app-shell.css) ; la carte
   gardait son panneau d'ordinateur dès 760 px : entre les deux, le panneau glissait sous la barre du haut et la planète
   restait petite. Les deux seuils doivent rester les mêmes. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('carte : le seuil « téléphone » est celui de la coque (959 px), dans le style et dans le code', () => {
  const css = read('ocean-map.css'), js = read('ocean-map.js'), shell = read('app-shell.css');
  assert.match(shell, /@media\(max-width:959px\)\{/, 'la coque passe en mode téléphone à 959 px');
  assert.match(js, /const mobile=\(\)=>matchMedia\('\(max-width:959px\)'\)\.matches;/);
  assert.match(css, /@media\(max-width:959px\)\{\n  \.ocean-v2 #spotMapWrap\.omap\{display:block;/, 'la feuille du bas jusqu’à 959 px');
  assert.match(css, /@media\(min-width:960px\) and \(max-width:1100px\)\{\.ocean-v2 #spotMapWrap\.omap\{grid-template-columns:300px/);
  assert.doesNotMatch(css + js, /max-width:759px|min-width:760px\) and/, 'plus de seuil à 760 px pour la mise en page de la carte');
});

test('carte : feuille ouverte sur les régions, la rangée de cartes en doublon s’efface', () => {
  const css = read('ocean-map.css');
  assert.match(css, /@media\(max-width:959px\)\{\n  \.omap\.sheet-open \.omap-panel:has\(#omapList>\.omap-regions\) \.ex-regions\{display:none\}\n\}/);
});
