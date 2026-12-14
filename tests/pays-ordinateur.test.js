'use strict';
/* Fiche pays sur ordinateur (14 déc. 2026) : la page prend la largeur et ses rangées deviennent des grilles,
   sans rien changer en dessous de 960 px. Lecture du texte de cultures.css, comme tests/carte-tablette.test.js. */
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');

const css=fs.readFileSync(path.join(__dirname,'..','cultures.css'),'utf8');
const debut=css.indexOf('Fiche pays sur ordinateur');
const bloc=css.slice(debut);

test('fiche pays sur ordinateur : le bloc existe et ne vaut qu’à partir de 960 px',()=>{
  assert.ok(debut>0,'bloc absent');
  const regles=bloc.slice(bloc.indexOf('*/')+2).trim();
  assert.ok(regles.startsWith('@media(min-width:960px){'),'les règles doivent toutes être sous un seuil de 960 px');
  /* Aucune règle hors requête d’écran : tout ce qui suit le commentaire commence par @media. */
  for(const m of regles.split(/\n(?=@media)/))assert.match(m,/^@media\(min-width:960px\)/);
});

test('fiche pays sur ordinateur : la page s’élargit et les trois rangées deviennent des grilles',()=>{
  assert.match(bloc,/\.cult-sheet \.cult-hero-tx,\.cult-sheet \.cult-body\{max-width:1120px\}/);
  assert.match(bloc,/\.cult-body \.cg-cards,\.cult-body \.cg-cults,\.cult-body \.cult-spots-rail\{display:grid;grid-auto-flow:row;[^}]*overflow:visible/);
  assert.match(bloc,/\.cult-body \.cg-cults\{grid-template-columns:repeat\(6,/);
  assert.match(bloc,/\.cult-body \.cult-spots-rail\{grid-template-columns:repeat\(5,/);
});

test('fiche pays sur ordinateur : les colonnes des sports suivent le nombre de cartes (1, 2 ou 3 dans le guide)',()=>{
  assert.match(bloc,/\.cg-cards\.is-one\{grid-template-columns:minmax\(0,520px\)\}/);
  assert.match(bloc,/\.cg-cards:has\(>:nth-child\(2\):last-child\)\{grid-template-columns:repeat\(2,/);
  assert.match(bloc,/\.cg-cards:has\(>:nth-child\(3\):last-child\)[^{]*\{grid-template-columns:repeat\(3,/);
  /* Le guide ne dépasse pas trois familles de sports par pays : si cela change, revoir la grille. */
  const guide=JSON.parse(fs.readFileSync(path.join(__dirname,'..','assets','data','country-guide.fr.json'),'utf8'));
  const pays=guide.countries||guide;
  const max=Math.max(...Object.values(pays).filter(v=>v&&typeof v==='object').map(v=>Array.isArray(v.sports)?v.sports.length:Object.keys(v.sports||{}).length));
  assert.ok(max<=3,'un pays a plus de trois familles de sports : '+max);
});

test('fiche pays sur ordinateur : le survol respecte « réduire les animations »',()=>{
  assert.match(bloc,/@media\(min-width:960px\) and \(prefers-reduced-motion:reduce\)\{[^}]*transition:none/);
});
