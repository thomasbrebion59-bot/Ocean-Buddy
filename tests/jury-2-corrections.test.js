'use strict';
/* Corrections du jury n° 2 de la refonte grand écran (15 déc. 2026). Ces tests gardent le contrat de chaque correction :
   un nombre jamais rogné dans « Mes spots », le cœur du héros à 10 px du bouton, les pays les plus fournis en grand (jamais
   plus de deux colonnes), le Profil sans bande vide, les cartes de culture pleines et leur panneau en grand écran, la
   région qui s’ouvre depuis la liste du téléphone, les cinq libellés de la barre sous 360 px et le crédit des photos. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('« Mes spots » : deux colonnes sous 1200 px, mesures qui passent à la ligne, carte qui grandit', () => {
  const css = read('ui-accueil.css');
  assert.match(css, /@media\(min-width:960px\) and \(max-width:1199px\)\{\n\s*\.ocean-v2 #home \.ac-minis\[data-n="2"\]\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(css, /\.ocean-v2 #home \.ac-minis\[data-n="2"\]>\.ac-mini-add\{grid-column:1\/-1;height:56px;/);
  assert.match(css, /\.ocean-v2 #home \.ac-mini\{height:auto;min-height:98px\}/);
  assert.match(css, /\.ocean-v2 #home \.ac-mini \.ui-live \.ui-cond:not\(\.ui-clim\)\{flex-wrap:wrap;overflow:visible\}/);
});

test('héros : le cœur à côté du bouton, centré, sans le décalage de .hf-fav (top/right)', () => {
  const css = read('ui-accueil.css');
  assert.match(css, /\.ocean-v2 \.ac-slide-cta\{display:flex;align-items:center;gap:10px;/);
  assert.match(css, /\.ocean-v2 \.ac-hero \.ac-fav\{position:relative;inset:auto;/);
});

test('Pays : les premiers pays du continent en double largeur, jamais plus de deux colonnes, photo à leur taille', () => {
  const js = read('cultures.js');
  const fn = js.slice(js.indexOf('function paysBalance(){'), js.indexOf("addEventListener('resize',()=>{clearTimeout(pBalT)"));
  assert.ok(fn.length > 0);
  assert.match(fn, /el\.style\.gridColumn='span'\+' '\+2;/);
  assert.ok(!/base\+\(i<extra/.test(fn), 'plus de carte étirée sur toute la rangée');
  assert.match(fn, /if\(cols-pos>=2&&inRow<cap\)/, 'une carte large ne commence jamais sur la dernière colonne');
  assert.match(fn, /plan\(Math\.max\(1,Math\.floor\(cols\/3\)\)\)/, 'jury n° 3 : au plus un tiers des colonnes élargies par rangée');
  assert.match(fn, /im\.sizes=w2\+'px'/, 'la photo suit la largeur de la carte');
});

test('crédit des photos : pastille au survol (accueil, Pays), sous la grande photo d’Explorer', () => {
  const feed = read('home-feed.js'), cult = read('cultures.js'), map = read('ocean-map.js'), css = read('ui-v2.css');
  for (const src of [feed, cult]) assert.match(src, /<span class="ph-credit" aria-hidden="true">\$\{esc\(`Photo : \$\{who\}`\)\}<\/span>/);
  assert.equal((feed.match(/\$\{creditS\((s|cov)\.id\)\}/g) || []).length, 4, 'mois, pays, envies, saison de vent (jury n° 3)');
  assert.equal((cult.match(/\$\{creditS\(cv\.s\.id\)\}/g) || []).length, 2, 'carte pays et grande carte de saison');
  assert.match(map, /<img class="omap-card-photo"[^`]*\$\{cardCredit\(s\)\}/);
  assert.match(css, /\.ocean-v2 :is\(\.ac-card,\.ac-pays,\.pays-card,\.pays-big\):is\(:hover,:focus-visible\)>\.ph-credit\{opacity:1;transform:none\}/);
  assert.match(css, /\.ocean-v2\.reduce-motion \.ph-credit\{transition:none;transform:none\}/);
  assert.match(read('ocean-map.css'), /\.omap-card-credit\{display:none\}/);
});

test('Explorer sur téléphone : la feuille se ferme et la planète prend ses marges AVANT le cadrage de la région', () => {
  const js = read('ocean-map.js');
  const fn = js.slice(js.indexOf('function zoomRegion(id){'), js.indexOf('let pickRegion=null;'));
  const close = fn.indexOf('if(!wide()&&sheetOpen){setSheet(false);repad();}'), fit = fn.indexOf('planet.fit(');
  assert.ok(close > 0 && fit > close, 'fermeture et marges avant planet.fit');
});

test('barre du bas sous 360 px : les cinq libellés restent, Poulpy en 44 px, cibles de 44 px', () => {
  const css = read('ui-nav.css');
  assert.ok(!/:not\(\.active\):not\(\[aria-current=page\]\) \.tab-label\{display:none\}/.test(css), 'aucun libellé masqué');
  assert.match(css, /\.tab-poulpy\{right:8px;width:44px;height:44px;/);
  assert.match(css, /\.ocean-v2 \.nav,html\[data-act\] \.ocean-v2 \.nav\{left:8px;right:calc\(8px \+ 44px \+ 8px\)\}/);
  assert.match(css, /\.ocean-v2 \.nav>button\[data-s\],html\[data-act\] \.ocean-v2 \.nav>button\[data-s\]\{min-width:44px\}/);
});

test('Profil : « Ajouter un spot » au bout des favoris, rangée « En saison », réglages sous le passeport', () => {
  const js = read('ui-nav.js'), css = read('ui-nav.css'), html = read('index.html');
  assert.match(js, /class="pv-spot pv-add" data-pv-explore>/);
  assert.match(js, /function seasonPicks\(fav,n\)\{/);
  assert.match(js, /renderLevel\(\);renderSpots\(m\);renderSeason\(m\);/);
  assert.match(html, /<section class="pv-sec pv-season" id="pvSeason" hidden aria-labelledby="pvSeasonT">/);
  assert.match(css, /\.ocean-v2 \.pv-side>\.pv-list\{grid-column:2;grid-row:4;align-self:start;/);
});

test('Découverte : cartes de culture pleines, sans coupure de mot, panneau en grand écran', () => {
  const js = read('decouverte.js'), css = read('decouverte.css');
  assert.match(js, /<span class="dc-cult-d"\$\{NT\}>/);
  assert.ok(!/<i\$\{NT\}>\$\{esc\(w\)\}<\/i>/.test(js), 'le bonjour n’est plus répété sous le nom du pays');
  assert.match(js, /if\(wide\(\)\)\{C\.ensure\(\)\.then\(view=>\{if\(!openPanel\(view,c,/);
  assert.match(js, /root\.OceanDecouverte=\{render:\(\)=>render\(\),refresh,model:Model,panelOpen,closePanel:\(\)=>closePanel\(\)\};/);
  assert.match(css, /\.ocean-v2 #decouverte \.dc-cult-t>b\{[^}]*hyphens:manual;text-wrap:balance\}/);
  assert.match(css, /\.ocean-v2 \.dc-panel\{position:fixed;[^}]*width:min\(520px,/);
  assert.match(read('app-shell.js'), /if\(window\.OceanDecouverte\?\.panelOpen\?\.\(\)\)\{window\.OceanDecouverte\.closePanel\(\);return true;\}/);
  for (const lang of ['en', 'es']) assert.ok(JSON.parse(read(`locales/translations/${lang}.json`))['À découvrir aussi'], lang);
});
