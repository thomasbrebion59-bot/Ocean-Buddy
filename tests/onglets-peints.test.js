/* Lot 0b (DIRECTION.md § 4.3 et § 9.2) : la barre d'onglets est peinte (médaillons d'ob-pictos.json, 28 px au repos,
   44 px actif) et le verre natif est coupé par défaut (seulement avec ?glass=on ou le réglage « on »). */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, fnSource } = require('./src-extract.cjs');

const ONGLETS = { home: 'accueil', spots: 'explorer', tribu: 'tribu', trips: 'voyages', profile: 'profil' };

test('chaque onglet porte les médaillons d’ob-pictos.json, au repos et actif', () => {
  const html = read('index.html'), pictos = JSON.parse(read('ob-pictos.json')).pictos;
  const nav = html.slice(html.indexOf('id="obOnglets"'), html.indexOf('</nav>', html.indexOf('id="obOnglets"')));
  for (const [s, nom] of Object.entries(ONGLETS)) {
    const b = nav.slice(nav.indexOf(`data-s="${s}"`), nav.indexOf('</button>', nav.indexOf(`data-s="${s}"`)));
    assert.match(b, new RegExp(`class="ob-onglet__repos" src="${pictos['onglets/' + nom].src}"[^>]*width="28"`), s + ' au repos');
    assert.match(b, new RegExp(`class="ob-onglet__actif" src="${pictos['onglets/' + nom + '-actif'].src}"[^>]*width="44"`), s + ' actif');
  }
  assert.match(html, /<div id="obCouches"/, 'le calque des couches existe');
  assert.doesNotMatch(read('ui-tabbar.css'), /#[0-9a-fA-F]{3,8}\b/, 'aucun hex : jetons --ob-* seulement');
});

test('verre natif coupé par défaut', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fnSource(read('native-glass.js'), 'glassWanted'), ctx);
  assert.equal(ctx.glassWanted('', null), false);
  assert.equal(ctx.glassWanted('?x=1', 'off'), false);
  assert.equal(ctx.glassWanted('?glass=on', null), true);
  assert.equal(ctx.glassWanted('', 'on'), true);
});

test('la barre peinte se range sur la fiche et la carte plein écran (même force que son display:grid)', () => {
  const css = read('ui-tabbar.css');
  assert.match(css, /body\.ocean-v2\[data-screen=detail\] #obOnglets[^{]*\{display:none!important\}/);
  assert.match(css, /body\.mapfull\.ocean-v2 #obOnglets[^{]*\{display:none!important\}/);
});
