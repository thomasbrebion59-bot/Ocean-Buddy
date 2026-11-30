/* Poulpy jeune adulte (30 nov. 2026) : sept personnages détourés en pleine définition, plus aucune ancienne scène
   dans l’interface, Poulpy jamais rogné, nouvelle icône de l’app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
/* En-tête WebP : dimensions (VP8X, VP8 ou VP8L) et présence d’une couche alpha. */
function webp(f) {
  const b = fs.readFileSync(path.join(ROOT, f));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  const tag = b.toString('ascii', 12, 16);
  if (tag === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), alpha: !!(b[20] & 0x10), lossless: b.includes(Buffer.from('VP8L')) };
  if (tag === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, alpha: false, lossless: false };
  const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff), alpha: !!((v >> 28) & 1), lossless: true };
}
function png(f) {
  const b = fs.readFileSync(path.join(ROOT, f));
  assert.equal(b.toString('ascii', 1, 4), 'PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
}

const poulpy = read('poulpy.js');
const FILES = { surf: 'surfeur', dive: 'plongeur', paddle: 'paddle', kite: 'kitesurfeur', travel: 'voyageur', eco: 'naturaliste', celebrate: 'fete' };

test('sept personnages : WebP sans perte, 1254 × 1254, transparence gardée', () => {
  for (const file of Object.values(FILES)) {
    const info = webp(`assets/poulpy/adulte/${file}.webp`);
    assert.deepEqual([info.w, info.h], [1254, 1254], file);
    assert.ok(info.alpha, file + ' : transparence');
    assert.ok(info.lossless, file + ' : sans perte');
  }
  assert.deepEqual(png('assets/brand/poulpy-app-icon-source.png'), { w: 1254, h: 1254, colorType: 2 }, 'source de l’icône (RGB)');
});

test('poulpy.js : les clés de toujours (choix enregistré compatible) et une clé kite', () => {
  const block = poulpy.slice(poulpy.indexOf('const variants = {'), poulpy.indexOf('const storageKey'));
  for (const [key, file] of Object.entries(FILES)) assert.match(block, new RegExp(`\\b${key}: \\{file:'${file}', name:'`), key);
  assert.match(block, /travel: \{file:'voyageur', name:'Le voyageur'/);
  assert.match(block, /eco: \{file:'naturaliste', name:'Le naturaliste'/);
  assert.match(block, /kite: \{file:'kitesurfeur', name:'Le kitesurfeur'/);
  assert.match(poulpy, /const storageKey = 'oceanbuddy_poulpy_style_v1';/, 'même clé de stockage');
  assert.match(poulpy, /if\(saved==='auto'\|\|Object\.hasOwn\(variants,saved\)\)preferred=saved;/, 'un ancien choix (surf, dive, travel…) reste valable');
  assert.match(poulpy, /windsurf:'kite',kitesurf:'kite'/, 'kitesurf et windsurf : le kitesurfeur');
  assert.match(poulpy, /const src = key => `assets\/poulpy\/adulte\/\$\{variants\[Object\.hasOwn\(variants,key\)\?key:'travel'\]\.file\}\.webp`;/);
});

test('jamais rogné : SVG en meet et réduit dans le rond, choix de Poulpy en huit tuiles', () => {
  assert.doesNotMatch(noComments(poulpy), /slice/, 'plus de preserveAspectRatio slice');
  assert.match(poulpy, /const FIT = \.82;/);
  assert.match(poulpy, /preserveAspectRatio="xMidYMid meet"/);
  assert.match(read('app.js'), /function poulpySVG\(\)\{\n  if\(window\.OceanPoulpy\)return window\.OceanPoulpy\.svgImage\(window\.OceanPoulpy\.context\(\)\);/);
  assert.match(poulpy, /class="poulpy-choice choice-auto" type="button" data-poulpy-choice="auto"/, '« Selon ton activité » est une tuile de la grille');
  const css = read('poulpy-adulte.css');
  assert.ok(css.startsWith('/* @creme-tokens */'));
  assert.match(css, /html body img\[src\*="assets\/poulpy\/adulte\/"\]\{object-fit:contain!important;/);
  assert.match(css, /html body \.poulpy-wardrobe\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\);/);
  assert.match(css, /@media \(max-width:640px\)\{\n  html body \.poulpy-wardrobe\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  const html = read('index.html');
  assert.ok(html.indexOf('poulpy-adulte.css?v=') > 0 && html.indexOf('poulpy-adulte.css?v=') < html.indexOf('fiche.css?v='));
});

test('plus aucune ancienne scène de Poulpy dans le code de l’app', () => {
  const files = ['poulpy.js', 'app.js', 'design.js', 'app-shell.js', 'poulpy-assistant.js', 'explore-list.js', 'cultures.js', 'trips.js',
    'app-update.js', 'ocean-map.js', 'community.js', 'spot-voyage.js', 'sw.js', 'index.html', 'scripts/build-seo.cjs', 'ios/App/App/OceanGlass.swift'];
  for (const f of files) assert.doesNotMatch(read(f), /assets\/poulpy\/(scenes\/|(surf|dive|paddle|travel|eco|celebrate)\.webp)|assets\/design\/poulpy\.webp/, f);
  assert.match(read('app.js'), /return 'assets\/poulpy\/adulte\/'\+file\+'\.webp';/, 'repli d’un spot sans photo');
  assert.match(read('scripts/build-seo.cjs'), /<link rel="icon" type="image\/png" sizes="32x32" href="\$\{root\}assets\/app\/favicon-32\.png">/);
});

test('icône de l’app : Poulpy, aux tailles attendues, sans alpha sur iOS', () => {
  for (const [f, n] of [['assets/app/icon-512.png', 512], ['assets/app/icon-192.png', 192], ['assets/app/apple-touch-icon.png', 180], ['assets/app/favicon-32.png', 32], ['assets/app/icon-maskable-512.png', 512]])
    assert.deepEqual(png(f), { w: n, h: n, colorType: 2 }, f);
  assert.deepEqual(png('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'), { w: 1024, h: 1024, colorType: 2 }, 'iOS : RGB sans alpha');
  assert.match(read('android/app/src/main/res/values/ic_launcher_background.xml'), /<color name="ic_launcher_background">#0035B5<\/color>/);
  assert.match(read('scripts/build-mobile.cjs'), /poulpy-app-icon-source\\\.png/, 'la source de 2 Mo reste hors du paquet de l’app');
});
