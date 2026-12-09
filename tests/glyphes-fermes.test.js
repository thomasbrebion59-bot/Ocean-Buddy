/* Glyphes : la liste fermée (DIRECTION.md § 4.16). Douze glyphes, dessinés une seule fois dans ob-kit.js (la flèche de
   marée a deux sens, d'où treize noms). Tout autre symbole passe par un médaillon peint. Aucun <svg> d'icône hors de
   ob-kit.js dans les fichiers de la liste blanche ; trait d'au moins 2,5 px, bouts ronds, 20 px dans une cible de 44. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, read, chargerKit } = require('./ob-kit-outils.cjs');

const K = chargerKit();
const LISTE = JSON.parse(read('tests/typo-rem.liste.json')).fichiers;
const NOMS = ['retour', 'suite', 'croix', 'pause', 'lecture', 'menu', 'info', 'cadenas', 'maree-montante', 'maree-descendante', 'loupe', 'partage', 'coche', 'hors-ligne'];

test('la liste est fermée : exactement les 13 glyphes du § 4.16 (14 noms, dont le nuage barré du tour 6), rien d’autre', () => {
  assert.deepEqual([...K.GLYPHES].sort(), [...NOMS].sort());
  assert.equal(K.glyphe('etoile'), '');
  assert.equal(K.glyphe(''), '');
  assert.equal(K.glyphe(undefined), '');
});

test('chaque glyphe : SVG 20 px, viewBox 24, décoratif (aria-hidden, focusable=false), sans couleur en dur', () => {
  for (const n of NOMS) {
    const s = K.glyphe(n);
    assert.match(s, /^<svg class="ob-glyphe ob-glyphe--[\w-]+" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">/, n);
    assert.doesNotMatch(s, /fill="#|stroke="#|style=|<text|<image/, n);
  }
});

test('trait : 2,5 px au moins, bouts et jointures ronds (ob-kit.css)', () => {
  const css = read('ob-kit.css');
  const m = /\.ob-glyphe\{([^}]*)\}/.exec(css);
  assert.ok(m, '.ob-glyphe absent');
  const w = /stroke-width:\s*([\d.]+)/.exec(m[1]);
  assert.ok(w && +w[1] >= 2.5, 'stroke-width ' + (w && w[1]));
  assert.match(m[1], /stroke-linecap:\s*round/);
  assert.match(m[1], /stroke-linejoin:\s*round/);
  assert.match(m[1], /width:\s*20px/);
  /* Aucune règle ne l'amincit. */
  for (const r of css.matchAll(/([^{}]*\.ob-glyphe[^{}]*)\{([^}]*)\}/g)) {
    const sw = /stroke-width:\s*([\d.]+)/.exec(r[2]);
    if (sw) assert.ok(+sw[1] >= 2.5, r[1].trim() + ' : ' + sw[1]);
  }
});

test('liste blanche : aucun <svg> d’icône hors de ob-kit.js', () => {
  const fautes = [];
  for (const f of LISTE) {
    if (f === 'ob-kit.js' || !fs.existsSync(path.join(ROOT, f))) continue;
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    if (/<svg\b/i.test(src)) fautes.push(f + ' : <svg>');
    if (/url\(\s*["']?data:image\/svg/i.test(src)) fautes.push(f + ' : SVG en data:');
  }
  assert.deepEqual(fautes, []);
});

test('ob-kit.js : ses seuls <svg> sont les glyphes, l’anneau de progression du bouton « lecture » et le tracé de la houle (§ 4.2, pas une icône)', () => {
  const src = read('ob-kit.js');
  const svgs = [...src.matchAll(/<svg class="([^"\s]+)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(svgs)].sort(), ['ob-btn__anneau', 'ob-glyphe', 'ob-houle__trace'].sort());
});
