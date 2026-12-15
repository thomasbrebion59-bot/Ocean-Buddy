'use strict';
/* Lot C de la refonte grand écran (14 déc. 2026) : « la planète vraiment en grand ». À 960 px et plus, la vue Planète
   d'Explorer occupe toute la zone de contenu ; l'en-tête devient un panneau flottant compact et repliable ; Pays a son
   onglet ; un seul endroit pour les filtres ; tampon WebGL plafonné à 6 millions de pixels. Ces tests gardent ce contrat. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const M = require('../ocean-map-model.js');

test('coque : body.explore-wide hors téléphone en vue Planète, explore-immersive sur téléphone', () => {
  const src = read('app-shell.js');
  assert.match(src, /const on=phone\(\)&&shown,wide=!phone\(\)&&shown;/);
  assert.match(src, /body\.classList\.toggle\('explore-wide',wide\);/);
  /* À l'entrée : la scène part du haut, et le panneau prend son état (replié d'office sous 1000 px de scène). */
  assert.match(src, /if\(wide&&!wasWide\)\{wrap\.scrollTop=0;body\.classList\.remove\('is-scrolled'\);window\.OceanExploreList\?\.enterWide\?\.\(\);\}/);
});

test('scène bord à bord ; filtres de la carte masqués (un seul endroit pour les filtres)', () => {
  const css = read('app-shell.css');
  const block = css.slice(css.indexOf('body.explore-wide{--exw-panel'));
  assert.ok(block.length > 0, 'bloc explore-wide présent');
  assert.match(css, /body\.explore-wide\{--exw-panel:clamp\(332px,26vw,360px\);/);
  assert.match(css, /body\.explore-wide \.omap-filters\{display:none!important\}/);
  assert.match(css, /body\.explore-wide\.explore-folded\{--exw-free-l:0px\}/);
});

test('sélecteur à deux boutons, tuile « Paddle », panneau repliable mémorisé', () => {
  const src = read('explore-list.js');
  assert.ok(!src.includes('data-exl-view="countries"'), 'pas de bouton Pays dans Explorer');
  assert.match(src, /const tileLabel = id => \(id === 'paddle' \? 'Paddle' : SPORTMAP\[id\]\.label\);/);
  /* État gardé par la coque (la liste d’Explorer n’écrit rien dans le stockage, explore-list.test.js). */
  assert.match(src, /if \(user\) window\.OceanShell\?\.explorePanel\?\.set\(on \? 'folded' : 'open'\);/);
  assert.match(src, /setFold\(wrap\.clientWidth < 1000 \|\| window\.OceanShell\?\.explorePanel\?\.get\(\) === 'folded'\);/);
  assert.match(read('app-shell.js'), /const PANEL_KEY='oceanbuddy_explore_panel';/);
  for (const t of ['aria-label="Replier le panneau"', 'Ouvrir le panneau']) assert.ok(src.includes(t), t);
  assert.match(src, /window\.OceanExploreList = \{ render, sync, enterWide,/);
  /* Textes nouveaux traduits. */
  for (const lang of ['en', 'es']) {
    const tr = JSON.parse(read(`locales/translations/${lang}.json`));
    for (const k of ['Replier le panneau', 'Ouvrir le panneau']) assert.ok(tr[k], `${lang} : ${k}`);
  }
});

test('historique : un ancien état « countries » d’Explorer mène à l’onglet Pays', () => {
  const src = read('navigation.js');
  assert.match(src, /const toPays=route\.view==='countries'&&route\.screen==='spots';/);
  assert.match(src, /go\(toPays\?'pays':route\.screen==='detail'\?'home':route\.screen\)/);
});

test('planète : marges larges, remplissage 0,86, recentrage animé (rien en mouvement réduit)', () => {
  const map = read('ocean-map.js'), globe = read('ocean-globe.js');
  assert.match(map, /if\(wide\(\)\)\{const c=cardH\(\);return \{top:0,bottom:c\?c\+40:0,left:wideLeft\(\),right:74\};\}/);
  assert.match(map, /planet\.setFill\?\.\(w\?\.86:null\)/);
  assert.match(map, /function wideRepad\(\)\{if\(wide\(\)&&!flight&&mode==='globe'\)repad\(\{ms:300\}\);\}/);
  assert.match(globe, /setPadding\(p,o\)\{\s*const to=\{\.\.\.pad,\.\.\.p\},ms=o&&o\.ms>0&&!reduced\(\)&&!document\.body\.classList\.contains\('reduce-motion'\)\?o\.ms:0;/);
  assert.match(globe, /setFill\(f\)\{const v=f>0&&f<1\?f:FILL;/);
  /* Cadre vide (écran caché sous une fiche) : la taille gardée ne bouge pas, la Terre ne revient pas minuscule ; le tampon
     revient à 1 × 1 (comportement : tests/globe-tampon-memoire.test.js). */
  assert.match(globe, /if\(r\.width<2\|\|r\.height<2\)\{renderer\.setPixelRatio\(1\);renderer\.setSize\(1,1,false\);return;\}/);
});

test('mémoire : 6 Mpx de tampon au plus pour la planète et la carte détaillée, sur tous les appareils, jamais sous ×1', () => {
  const globe = read('ocean-globe.js'), map = read('ocean-map.js');
  assert.match(globe, /const dpr=dprEff=Math\.min\(devicePixelRatio\|\|1,dprNow,Math\.max\(1,M\.budgetRatio\(W,H\)\)\);/);
  assert.ok(!/mobile\?Infinity/.test(globe), 'plus d’exception pour les appareils tactiles');
  assert.match(map, /function mapBudget\(\)\{if\(!map\|\|!map\.setPixelRatio\)return;/);
  assert.equal(Math.round(1242 * 2) * Math.round(840 * 2), 2484 * 1680);
  assert.ok(M.budgetRatio(1242, 840) >= 2, '1470 × 840 en ×2 : tampon 2484 × 1680 gardé');
  assert.ok(M.budgetRatio(1692, 1080) < 2, '1920 × 1080 : plafonné');
});

test('seuil téléphone inchangé (959 px) pour la coque et la carte', () => {
  const map = read('ocean-map.js');
  assert.match(map, /const mobile=\(\)=>matchMedia\('\(max-width:959px\)'\)\.matches;/);
  assert.match(read('ocean-map.css'), /@media\(min-width:960px\)\{/);
});
