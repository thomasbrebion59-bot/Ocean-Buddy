// Composants d'interface de la tribu (ui-tribu.js / ui-tribu.css).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(ROOT, 'ui-tribu.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'ui-tribu.js'), 'utf8');

test('un retour ne prend jamais les couleurs du verdict ou de la jauge', () => {
  for (const v of ['--t-ok', '--ui-good', '--t-danger', '--fx-dots', 'fx-num', 'ui-num']) {
    assert.ok(!css.includes(v), `ui-tribu.css ne doit pas utiliser ${v}`);
  }
  assert.ok(/\.obt-alerte\{[^}]*--obt-alert/.test(css), 'les alertes gardent la couleur prudence');
});

test('aucune couleur en dur hors des pictogrammes', () => {
  const sansIcones = css.replace(/url\("data:image\/svg\+xml,[^"]*"\)/g, '');
  assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(sansIcones));
});

test('les adresses de photo dangereuses sont refusées', () => {
  const sandbox = { window: {}, document: {}, console };
  vm.runInNewContext(js.replace("window.OBUI = Object.assign", "window.__safeUrl = safeUrl; window.OBUI = Object.assign"), sandbox);
  const safe = sandbox.window.__safeUrl;
  assert.strictEqual(safe('javascript:alert(1)'), '');
  assert.strictEqual(safe('http://exemple.test/a.jpg'), '');
  assert.strictEqual(safe('//exemple.test/a.jpg'), '');
  assert.strictEqual(safe('data:text/html,x'), '');
  assert.strictEqual(safe('https://photos.oceanbuddy.app/a.jpg'), 'https://photos.oceanbuddy.app/a.jpg');
  assert.strictEqual(safe('assets/hero/a.jpg'), 'assets/hero/a.jpg');
  assert.strictEqual(typeof sandbox.window.OBUI.retourCard, 'function');
});
