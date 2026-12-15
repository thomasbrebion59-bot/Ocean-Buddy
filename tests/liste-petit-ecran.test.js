'use strict';
/* Explorer sur un téléphone court (revue du 14 déc. 2026). Sur 375 × 667 (iPhone SE) ou 320 × 568, la liste ouverte
   (« Voir la liste ») montait sous l'en-tête fixe d'Explorer : sa tête et son bouton « Voir la carte » étaient recouverts
   par les tuiles d'activité, la planète cachée, et toucher l'endroit choisissait un sport. Rien ne permettait de refermer.
   Le haut de la feuille ouverte est maintenant borné par le bas de l'en-tête, que explore-list.js mesure (--exl-head-h).
   Vérifié dans le navigateur à 320 × 568, 375 × 667, 390 × 664, 390 × 844 et 430 × 932 : la tête reste à 8 px sous
   l'en-tête et un toucher dessus referme la liste. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* Corps du bloc @media qui commence à l'index donné (accolades équilibrées). */
function mediaBody(css, at) {
  const open = css.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  return '';
}

test('la liste ouverte d’Explorer ne passe jamais sous l’en-tête sur un téléphone court', () => {
  const css = read('app-shell.css');
  /* Le bloc téléphone (il y en a plusieurs) qui porte la hauteur de la feuille ouverte. */
  const blocks = [];
  for (let at = css.indexOf('@media(max-width:959px){'); at >= 0; at = css.indexOf('@media(max-width:959px){', at + 1)) blocks.push(mediaBody(css, at));
  const phone = blocks.find(b => b.includes('body.explore-immersive .omap.sheet-open .omap-panel{height:'));
  assert.ok(phone, 'bloc téléphone de app-shell.css avec la feuille ouverte');
  const rule = phone.match(/body\.explore-immersive \.omap\.sheet-open \.omap-panel\{max-height:([^}]*)\}/);
  assert.ok(rule, 'la feuille ouverte a une hauteur maximale à part');
  const v = rule[1];
  assert.match(v, /var\(--exl-head-h,\s*\d+px\)/, 'bornée par le bas réel de l’en-tête');
  assert.match(v, /var\(--as-tab-h\)/, 'et par la barre d’onglets (la feuille est posée au-dessus)');
  assert.match(v, /var\(--as-tab-bottom\)/);
  /* Elle doit venir après la règle de hauteur de la feuille ouverte, qu'elle complète. */
  assert.ok(phone.indexOf(rule[0]) > phone.indexOf('body.explore-immersive .omap.sheet-open .omap-panel{height:'));
});

test('explore-list.js publie toujours la hauteur de l’en-tête que la feuille lit', () => {
  const js = read('explore-list.js');
  assert.match(js, /setProperty\('--exl-head-h', h \+ 'px'\)/);
  assert.match(js, /head\.getBoundingClientRect\(\)\.bottom/, 'mesurée au bas de l’en-tête, à l’écran');
});
