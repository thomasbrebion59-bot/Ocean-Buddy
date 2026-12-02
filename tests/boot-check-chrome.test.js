/* npm run check:boot : Chrome compose en logiciel (--disable-gpu-compositing). Avec la composition sur SwiftShader, le
   rechargement de native-restore bloquait le fil principal de la nouvelle page pendant la fermeture du compositeur de
   l'ancienne (WidgetBase::Shutdown, ProxyMain::Stop) : 0,1 à 4,5 s selon la charge du Mac, dans la version publiée comme
   dans la suivante (traces du 2 déc. 2026). La levée du rideau mesurait alors le Mac, pas l'app. WebGL garde SwiftShader. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const runner = fs.readFileSync(path.join(__dirname, '..', 'scripts/boot-check/runner.mjs'), 'utf8');
const launch = runner.slice(runner.indexOf('spawn(chromePath()'), runner.indexOf("{ stdio: 'ignore' }"));

test('le banc check:boot lance Chrome avec la composition logicielle', () => {
  assert.ok(launch.length > 0, 'lancement de Chrome introuvable dans runner.mjs');
  assert.match(launch, /'--disable-gpu-compositing'/);
});

test('WebGL reste disponible pour le globe (SwiftShader)', () => {
  assert.match(launch, /'--enable-unsafe-swiftshader'/);
  assert.match(launch, /'--use-angle=swiftshader'/);
});
