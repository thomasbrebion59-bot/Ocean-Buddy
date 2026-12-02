// Poulpy est le logo de l'app depuis le 2 déc. 2026 : plus aucune manta comme marque (icône, démarrage, en-tête, Réglages, pages, partage).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const MANTA_BRAND = /assets\/brand\/manta|logo-complet|og-partage-1200x630|c[01]-manta|splash-logo\.webp/;

test('aucune page ni script de l’app ne charge la manta comme logo', () => {
  for (const f of ['index.html', 'design.js', 'app-update.js', 'motion-media.js', 'sw.js', 'photos.html', 'privacy.html', 'support.html', 'community-rules.html', 'scripts/build_photo_catalog.py', 'manifest.webmanifest']) {
    assert.doesNotMatch(read(f), MANTA_BRAND, f);
  }
});

test('le logo Poulpy est en place partout où la marque apparaît', () => {
  const html = read('index.html');
  assert.match(html, /<div id="obBoot"[^>]*><img src="assets\/app\/splash-logo-poulpy\.webp"/);
  assert.match(html, /class="onb-poulpy" src="assets\/brand\/poulpy-logo-512\.png"/);
  assert.match(html, /class="brand-poulpy" src="assets\/brand\/poulpy-logo-128\.png"/);
  assert.match(html, /class="set-logo" src="assets\/brand\/logo-poulpy-complet\.png"/);
  assert.match(html, /og:image" content="https:\/\/oceanbuddy\.app\/assets\/brand\/og-partage-poulpy-1200x630\.png"/);
  assert.match(read('design.js'), /sidebar-brand[^`]*assets\/brand\/poulpy-logo-256\.png/);
  assert.match(read('app-update.js'), /assets\/brand\/poulpy-logo-512\.png/);
  for (const f of ['assets/brand/poulpy-logo-512.png', 'assets/brand/poulpy-logo-256.png', 'assets/brand/poulpy-logo-128.png', 'assets/brand/logo-poulpy-complet.png', 'assets/brand/og-partage-poulpy-1200x630.png', 'assets/app/splash-logo-poulpy.webp'])
    assert.ok(fs.existsSync(path.join(root, f)), f);
});

test('l’écran de lancement iOS est le même visuel que le rideau web (2732 px, carré central de 900 px)', () => {
  const png = f => { const b = fs.readFileSync(path.join(root, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
    assert.deepEqual(png('ios/App/App/Assets.xcassets/Splash.imageset/' + f), [2732, 2732], f);
  assert.match(read('index.html'), /#obBoot img\{display:block;width:calc\(max\(100vw,100vh\) \* \.3294\)/, '900 / 2732 = 0,3294');
  const webp = fs.readFileSync(path.join(root, 'assets/app/splash-logo-poulpy.webp'));
  assert.equal(webp.toString('ascii', 12, 16), 'VP8L', 'WebP sans perte');
  const bits = webp.readUInt32LE(21);
  assert.deepEqual([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], [900, 900]);
});
