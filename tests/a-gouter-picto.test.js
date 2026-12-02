/* « À goûter » (2 déc. 2026) : la peinture assets/fiche/table.webp (poisson grillé avec du riz) ne sert plus de repli
   pour le plat d'un pays : elle contredisait la plupart des plats (poisson cru au lait de coco, ragoûts, viandes…). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('Guide des pays : le plat sans peinture propre a le pictogramme en trait, jamais table.webp', () => {
  const src = read('cultures.js');
  assert.match(src, /food:\['assets\/guide-pays\/plat\.webp',null\]/);
  assert.match(src, /const LINE_ART=\{hello:CG\.talk,thanks:CG\.talk,food:CG\.fork\};/);
  assert.match(src, /fork:'<path d="[^"]+"\/>'/);
  assert.doesNotMatch(src, /food:\[[^\]]*table\.webp/);
});

test('Fiche, Le coin : le plat du pays a la vignette sobre « À goûter », pas la table peinte', () => {
  const src = read('spot-guide.js');
  assert.match(src, /if\(food\)cards\.push\(`<li class="gl-card" style="--i:\$\{cards\.length\}">\$\{PICTO\('gout'\)\}<span class="fx-label">À goûter<\/span>/);
  assert.doesNotMatch(src, /if\(food\)[^\n]*ILLU\('table'\)/);
});

test('Guide des pays : « À goûter » a sa peinture neutre, une table dressée sans aucun plat (2 déc.)', () => {
  const src = read('cultures.js');
  assert.match(src, /const ART_READY=new Set\(\[[^\]]*'assets\/guide-pays\/plat\.webp'/);
  const buf = fs.readFileSync(path.join(__dirname, '..', 'assets/guide-pays/plat.webp'));
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
});
