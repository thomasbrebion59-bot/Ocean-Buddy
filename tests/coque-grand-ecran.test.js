'use strict';
/* Coque en grand écran (lot A1 de la refonte, 14 déc. 2026) : plus de barre du haut de 80 px à 960 px et plus, barre
   latérale en trois groupes avec trois paliers de hauteur, bouton son déplacé (jamais dupliqué), écran Pays fini.
   Lecture du texte des feuilles et des scripts, comme tests/pays-ordinateur.test.js. */
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const noCom=s=>s.replace(/\/\*[\s\S]*?\*\//g,'');
const nav=read('ui-nav.css');
const debut=nav.indexOf('Coque en grand écran (lot A1');
const bloc=noCom(nav.slice(nav.indexOf('*/',debut)+2,nav.indexOf('/* Barre latérale foncée (teinte Lagon')));

test('coque : la barre du haut devient un calque transparent qui ne prend aucune place (960 px et plus)',()=>{
  assert.ok(debut>0,'bloc absent de ui-nav.css');
  assert.match(bloc,/^\s*@media\(min-width:960px\)\{/,'tout le bloc vaut à partir de 960 px');
  assert.match(bloc,/html body\.ocean-v2 \.app-chrome\{position:fixed;[^}]*top:16px;[^}]*height:44px;[^}]*background:none;box-shadow:none;pointer-events:none\}/);
  assert.match(bloc,/html body\.ocean-v2 \.app-chrome>\*\{pointer-events:auto\}/,'ses boutons restent actifs');
  assert.match(bloc,/\.app-chrome>:is\(\.chrome-title,\.chrome-search,\.chrome-user\)\{display:none\}/);
  assert.match(bloc,/html body\.ocean-v2 \.screen-wrap\{height:100dvh;padding-top:24px\}/);
  assert.match(bloc,/html body\.ocean-v2:is\(\.has-app-back,\.pv-sub\) \.screen-wrap\{padding-top:72px\}/,'72 px sous « Retour »');
  /* design.css ne retire plus 80 px à la hauteur utile. */
  assert.doesNotMatch(read('design.css'),/100dvh - 80px/);
  /* Le téléphone garde sa barre : les règles de pointeur ne valent qu’en grand écran. */
  assert.doesNotMatch(noCom(read('design.css')),/\.app-chrome\{[^}]*pointer-events/);
});

test('barre latérale : trois groupes, carte Poulpy au milieu de l’espace libre, trois paliers de hauteur',()=>{
  assert.match(bloc,/\.nav \.sidebar-bottom\{display:contents\}/);
  assert.match(bloc,/\.nav \.sidebar-poulpy\{[^}]*height:148px;[^}]*margin:auto 0;/);
  assert.match(nav,/@media\(min-width:960px\) and \(max-height:819px\)\{[^@]*\.sidebar-poulpy\{height:132px;[^@]*\.sidebar-motto\{display:none\}/);
  assert.match(nav,/@media\(min-width:960px\) and \(max-height:729px\)\{[^@]*\.sidebar-poulpy\{display:grid;[^}]*height:64px;/);
  assert.match(bloc,/html body\.ocean-v2 \.nav\{[^}]*overflow-y:auto;/,'sous 640 px de haut, elle défile');
  assert.doesNotMatch(read('design.css'),/@media\(min-width:960px\) and \(max-height:760px\)/,'l’ancien seuil unique est remplacé');
  /* Textes de 13 px au moins, cibles de 40 px au moins. */
  for(const m of bloc.matchAll(/font-size:(\d+(?:\.\d+)?)px/g))assert.ok(+m[1]>=13,'texte de '+m[1]+' px');
  for(const m of bloc.matchAll(/font:\d+ (\d+(?:\.\d+)?)px/g))assert.ok(+m[1]>=13,'texte de '+m[1]+' px');
  assert.match(bloc,/\.sidebar-community\{[^}]*height:40px/);
  assert.match(bloc,/\.sidebar-settings\{[^}]*height:40px/);
  assert.match(bloc,/\.sidebar-user\{[^}]*height:60px/);
});

test('ligne du profil : chevron et même fond actif que les entrées sur le Profil, le Jeu et les Défis',()=>{
  const js=read('design.js');
  assert.match(js,/<svg class="sidebar-user-chev"[^`]*aria-hidden="true"/);
  assert.match(js,/mine=\(typeof tabOf==='function'\?tabOf\(page\):page\)==='profile';/);
  assert.match(bloc,/\.nav \.sidebar-user\[aria-current=page\]\{background:var\(--t-pill\)/);
  /* Revues des 14 et 15 déc. : ligne active adoucie (pastille claire translucide, liseré soleil à gauche, texte clair). */
  assert.ok(nav.includes('html:not([data-teinte="0"]) .ocean-v2 .nav .sidebar-user[aria-current=page]{background:color-mix(in srgb,var(--t-side-ink) 12%,var(--t-side))!important;color:var(--t-side-ink)!important;box-shadow:inset 3px 0 0 var(--t-side-on)}'));
});

test('bouton son : un seul nœud, déplacé selon la largeur (barre latérale à 960 px et plus, barre du haut en dessous)',()=>{
  const js=read('ocean-sound.js');
  assert.equal((js.match(/document\.createElement\('button'\)/g)||[]).length,1,'un seul bouton créé');
  assert.match(js,/window\.matchMedia\('\(min-width:960px\)'\)/);
  assert.match(js,/wide\.addEventListener\('change', place\)/);
  assert.match(js,/document\.querySelector\('\.nav \.sidebar-line'\)/);
  assert.match(js,/chrome\.insertBefore\(button, anchor \|\| chrome\.lastChild\)/,'sous 960 px : avant la loupe, comme avant');
  /* La ligne « Réglages » est posée après le rangement de « Parle-nous » (qui reste avant elle). */
  const d=read('design.js');
  assert.ok(d.indexOf("line.classList.add('sidebar-line')")>d.indexOf("c.classList.add('sidebar-community');s.before(c);"));
  /* Allumé dans la barre latérale : pas de pulsation en boucle. */
  assert.match(read('polish.css'),/\.sidebar-line>\.chrome-sound\{[^}]*animation:none/);
});

test('hors connexion : la pastille se pose en haut du calque en grand écran, jamais pendue sous la barre',()=>{
  const p=read('polish.css');
  assert.match(p,/@media \(min-width:960px\)\{body\.is-offline \.app-chrome::after\{top:-?\d+px;bottom:auto;font-size:13px;/);
});

test('Pays en grand écran : en-tête sur une ligne, rangée de saison sans carte coupée, 1440 px au plus',()=>{
  const c=read('cultures.css');
  const b=c.slice(c.indexOf('Grand écran (lot A1 de la refonte'),c.indexOf('Fiche pays sur ordinateur'));
  assert.match(b,/\.pays-top\{grid-template-columns:auto minmax\(0,480px\) auto;/);
  assert.match(b,/\.pays-head\{display:contents\}/);
  assert.match(b,/\.pays-rail\{[^}]*gap:14px;grid-auto-columns:calc\(\(100% - 42px\)\/4\)/);
  assert.match(b,/@media\(min-width:960px\) and \(max-width:1199px\)\{\.pays-rail\{grid-auto-columns:calc\(\(100% - 28px\)\/3\)\}\}/);
  assert.match(b,/@media\(min-width:1628px\)\{\.pays-rail\{grid-auto-columns:calc\(\(100% - 56px\)\/5\)\}\}/);
  assert.match(read('design.css'),/\.ocean-v2 #pays,\.ocean-v2 #trips\{max-width:1440px\}/);
});

/* Relecture du 14 déc. : la carte du Profil, en bas de la barre latérale, dit « Profil » (nom accessible et texte
   visible), sur une ligne ; le titre du niveau reste en infobulle. On exécute la vraie fonction identity() de design.js. */
test('carte du Profil de la barre latérale : « Profil » dans son nom, niveau sur une ligne',()=>{
  const vm=require('node:vm');
  const js=read('design.js');
  const src=js.slice(js.indexOf('  const identity = () => {'),js.indexOf('\n  };',js.indexOf('  const identity = () => {'))+5);
  const node=()=>({textContent:'',title:''});
  const xpEl=node(),names=[node()],initials=[node()];
  const ctx={userName:'Explorateur',xp:0,window:{OceanProgress:{level:()=>({n:1,title:'Moussaillon'})}},
    $:s=>s==='#sidebarXp'?xpEl:null,document:{querySelectorAll:s=>s==='.user-name'?names:s==='.user-initial'?initials:[]}};
  vm.createContext(ctx);vm.runInContext(src+'\nidentity();',ctx);
  /* Nom accessible du bouton = son texte (pas d’aria-label qui le remplacerait). */
  const name=[initials[0].textContent,names[0].textContent,xpEl.textContent].join(' ');
  assert.match(name,/Profil/,'« Profil » dans le nom accessible');
  assert.equal(xpEl.textContent,'Profil · Niv. 1');
  assert.equal(xpEl.title,'Niv. 1, Moussaillon');
  assert.doesNotMatch(js.match(/<button class="sidebar-user"[^>]*>/)[0],/aria-label/,'aucune étiquette ne masque le texte');
});
