/* Lot Ambiance (DIRECTION.md § 2.1) : « Nuit du lieu » par défaut, « Plein soleil » en réglage, « Auto » qui suit le
   téléphone. Vérifie : la teinte du lieu (OBKit.teinte) et ses planchers, le repli sans image, la persistance du
   réglage (ob_ambiance_v1), l'attribut html[data-ambiance] posé avant le premier rendu, et l'absence de couleur codée
   en dur hors de activity-theme.css. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chargerKit } = require('./ob-kit-outils.cjs');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function hsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return { h, s, l };
}

/* Faux <html> : style.setProperty, attributs. */
function fauxDoc(extra = {}) {
  const vars = {}, attrs = {};
  const root = { style: { setProperty: (k, v) => { vars[k] = v; } }, setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: k => attrs[k] ?? null,
    classList: { toggle() {} } };
  return { vars, attrs, doc: { documentElement: root, querySelector: () => null, getElementById: () => null, ...extra } };
}

test('teinte : une couleur grise, presque blanche ou hors de la mer retombe sur le plancher bleu océan', () => {
  const K = chargerKit();
  const pl = K.teinte.plancher();
  assert.equal(pl.plancher, true);
  for (const c of ['#808080', '#f2f2f2', '#111111', '#a040c0', '#c0503a']) {
    const g = K.teinte.couleur(c);
    assert.equal(g.fond, pl.fond, c + ' : fond du plancher');
  }
  /* Plancher : bleu océan profond autour de #0e2a44, jamais gris ni ardoise. */
  const f = hsl(pl.fond);
  assert.ok(f.h >= 200 && f.h <= 215, 'teinte du plancher bleu océan : ' + f.h);
  assert.ok(f.s >= 0.56, 'plancher saturé : ' + f.s);
  assert.ok(Math.abs(f.l - hsl('#0e2a44').l) < 0.02, 'luminosité proche de #0e2a44');
});

test('teinte : une couleur terne ou trop claire ressort au-dessus du plancher de saturation et sous le plafond de luminosité', () => {
  const K = chargerKit();
  const B = K.teinte.BORNES;
  for (const c of ['#cdeff5', '#9fc9cf', '#7fa0a8', '#bfe6d8', '#1a9fb0', '#2f7a3a', '#2050a0', '#e8fbff']) {
    const g = K.teinte.couleur(c);
    const f = hsl(g.fond);
    assert.ok(f.s >= B.saturation - 0.01, c + ' : saturation du fond ' + f.s.toFixed(2));
    assert.ok(f.l <= B.fondMax + 0.01, c + ' : luminosité du fond ' + f.l.toFixed(3) + ' sous le plafond');
    assert.ok(f.l >= B.fondMin - 0.01, c + ' : luminosité du fond au-dessus du plancher');
    for (const k of ['voile', 'carte', 'carte2', 'haut']) assert.ok(hsl(g[k]).s >= 0.4, c + ' ' + k + ' jamais gris');
    /* Texte sable lisible sur toute la gamme ; le sable secondaire est relevé au contraste. */
    for (const k of ['fond', 'carte', 'carte2', 'haut']) {
      assert.ok(K.teinte.rapport('#f4e7cf', g[k]) >= 4.5, c + ' : sable sur ' + k);
      assert.ok(K.teinte.rapport(g.sable2, g[k]) >= 4.5, c + ' : sable-2 sur ' + k);
    }
  }
});

test('teinte : trois familles nettes (lagon, jungle, mer profonde) tirées des pixels, plancher pour une image grise', () => {
  const K = chargerKit();
  const image = (rgb, w = 12, h = 16) => { const px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) px.set([...rgb, 255], i * 4); return [px, w, h]; };
  const lagon = K.teinte.pixels(...image([40, 200, 205]));
  const jungle = K.teinte.pixels(...image([40, 140, 60]));
  const profonde = K.teinte.pixels(...image([30, 80, 170]));
  const grise = K.teinte.pixels(...image([128, 128, 128]));
  assert.ok(lagon.teinte >= 176 && lagon.teinte <= 186, 'lagon ' + lagon.teinte);
  assert.ok(jungle.teinte >= 160 && jungle.teinte <= 176, 'jungle ' + jungle.teinte);
  assert.ok(profonde.teinte >= 200 && profonde.teinte <= 224, 'mer profonde ' + profonde.teinte);
  assert.equal(grise.plancher, true);
  assert.notEqual(lagon.fond, profonde.fond);
});

test('teinte sans image (ou image d’une autre origine) : le plancher est posé sur <html>, sans erreur', () => {
  const { vars, attrs, doc } = fauxDoc();
  const K = chargerKit({ document: doc });
  const g = K.teinte(null);
  assert.equal(g.plancher, true);
  assert.equal(attrs['data-lieu'], 'plancher');
  for (const k of ['voile', 'fond', 'haut', 'carte', 'carte2', 'filet', 'sable2']) assert.match(vars['--ob-lieu-' + k], /^#[0-9a-f]{6}$/, k);
  /* Image décodée mais illisible (canvas refusé : SecurityError) : repli sur le plancher. */
  const img = { nodeType: 1, tagName: 'IMG', complete: true, naturalWidth: 800, naturalHeight: 600, currentSrc: 'https://ailleurs.example/x.jpg', getAttribute: () => null, closest: () => null };
  doc.createElement = () => ({ getContext: () => ({ drawImage() {}, getImageData() { throw new Error('SecurityError'); } }) });
  assert.equal(K.teinte(img).plancher, true);
  /* data-dom : la couleur dominante fournie par les données sert quand l'image ne se lit pas. */
  const el = { nodeType: 1, tagName: 'DIV', getAttribute: k => (k === 'data-dom' ? '#1a9fb0' : null), querySelector: () => null, closest: () => null };
  assert.equal(K.teinte(el).plancher, false);
});

test('réglage : ob_ambiance_v1 persiste nuit, soleil ou auto, pose html[data-ambiance] tout de suite ; défaut nuit', () => {
  const store = {};
  const { attrs, doc } = fauxDoc();
  const K = chargerKit({ document: doc, fenetre: {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    matchMedia: q => ({ matches: /light/.test(q) }), dispatchEvent() {}, CustomEvent: function () {}
  } });
  assert.equal(K.ambiance(), 'nuit', 'défaut : Nuit du lieu');
  assert.equal(K.ambiance.CLE, 'ob_ambiance_v1');
  K.ambiance('soleil');
  assert.equal(store.ob_ambiance_v1, 'soleil');
  assert.equal(attrs['data-ambiance'], 'soleil');
  K.ambiance('auto');
  assert.equal(store.ob_ambiance_v1, 'auto');
  assert.equal(attrs['data-ambiance'], 'soleil', 'auto + téléphone en clair = Plein soleil');
  K.ambiance('violet');
  assert.equal(store.ob_ambiance_v1, 'auto', 'valeur inconnue ignorée');
  K.ambiance('nuit');
  assert.equal(attrs['data-ambiance'], 'nuit');
});

test('démarrage : le script du rideau pose data-ambiance avant toute feuille de style (rien ne change après le rideau)', () => {
  const html = read('index.html');
  const head = html.slice(0, html.indexOf('</head>'));
  const src = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('OceanBoot'));
  assert.ok(src.includes("'ob_ambiance_v1'"));
  assert.ok(head.indexOf(src) < head.indexOf('<link rel="stylesheet"'), 'avant la première feuille');
  const run = (stored, light) => {
    const attrs = {};
    const root = { classList: { add() {}, remove() {}, contains: () => false }, setAttribute: (k, v) => { attrs[k] = v; } };
    const ctx = { document: { documentElement: root, getElementById: () => null, querySelector: () => null, createElement: () => ({ setAttribute() {} }), head: { appendChild() {} } },
      location: { protocol: 'https:' }, performance: { now: () => 1 }, setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame() {},
      localStorage: { getItem: k => (k === 'ob_ambiance_v1' ? stored : null) }, matchMedia: q => ({ matches: /light/.test(q) ? light : false }),
      addEventListener() {}, dispatchEvent() {}, CustomEvent: class {} };
    ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
    return attrs['data-ambiance'];
  };
  assert.equal(run(null, true), 'nuit', 'sans réglage : Nuit du lieu');
  assert.equal(run('soleil', false), 'soleil');
  assert.equal(run('auto', true), 'soleil');
  assert.equal(run('auto', false), 'nuit');
  assert.equal(run('nimporte', true), 'nuit');
});

test('Profil > Réglages : trois choix (Nuit du lieu, Plein soleil, Auto), traduits, et la clé effacée avec les données', () => {
  const html = read('index.html');
  for (const v of ['nuit', 'soleil', 'auto']) assert.match(html, new RegExp(`name="setAmb" value="${v}" onchange="OBKit\\.ambiance\\(this\\.value\\)"`));
  const fr = JSON.parse(read('locales/source/lot-Ambiance.json'));
  for (const s of ['Ambiance', 'Nuit du lieu', 'Plein soleil', 'Auto']) assert.ok(fr.includes(s), s);
  for (const l of ['en', 'es']) { const t = JSON.parse(read(`locales/translations/lot-Ambiance/${l}.json`)); for (const s of fr) assert.ok(t[s], l + ' : ' + s); }
  assert.match(read('privacy.js'), /'ob_ambiance_v1'/);
  assert.match(read('onboarding.js'), /OBKit\.ambiance\(\)/, 'les Réglages cochent le choix en cours à l’ouverture');
});

test('couleurs : aucun hex hors de activity-theme.css ; les jetons --ob-lieu-* y sont déclarés en couleurs animables', () => {
  const css = read('ambiance.css');
  assert.ok(css.includes('/* @creme-tokens */'));
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((?:[^()]|\([^()]*\))*\)/g, '');
  assert.deepEqual(sans.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) || [], []);
  assert.match(read('index.html'), /<link rel="stylesheet" href="ambiance\.css\?v=/);
  const theme = read('activity-theme.css');
  for (const k of ['voile', 'fond', 'haut', 'carte', 'carte2', 'filet', 'sable2']) assert.match(theme, new RegExp(`@property --ob-lieu-${k}\\{syntax:'<color>'`));
  assert.match(theme, /html\[data-ambiance=nuit\]:root,html\[data-ambiance=nuit\] \.ob-immersion/);
  assert.match(theme, /html\[data-ambiance=soleil\]:root,/);
  assert.match(theme, /@media\(prefers-reduced-motion:reduce\)\{html\[data-ambiance\]\{transition:none\}\}/);
});

test('en-tête : sa zone vide laisse passer les touchers tant que la page n’a pas défilé, ses boutons restent touchables', () => {
  const css = read('app-shell.css');
  assert.match(css, /body\.ocean-v2:not\(\.is-scrolled\) \.app-chrome\{pointer-events:none\}/);
  assert.match(css, /body\.ocean-v2:not\(\.is-scrolled\) \.app-chrome :is\(button,a,input,select,label,\[role=button\]/);
});

test('tour 2 : en Nuit du lieu, le texte posé sur photo (--t-on-main) est sable, jamais la nuit ; vignettes scène sans carré masqué', () => {
  const theme = read('activity-theme.css');
  const bloc = theme.slice(theme.indexOf('html[data-ambiance=nuit]:root'), theme.indexOf('/* --- Plein soleil'));
  assert.match(bloc, /--t-on-main:var\(--ob-nl-sable\)/);
  assert.doesNotMatch(bloc, /--t-on-main:var\(--ob-lieu-voile\)/);
  const css = read('ambiance.css');
  /* Les aplats --t-main (sable) reçoivent l'encre nuit du lieu. */
  assert.match(css, /\.ui-btn,\.pp-go|\.trip-primary,\.trip-switch button\.active/);
  assert.match(css, /\.ac-act-ic--scene::before\{content:none\}/);
  assert.match(css, /html\[data-ambiance=nuit\] #onb \.onb-step :is\(\.onb-kicker,h1,h2\)\{color:var\(--ob-nl-sable\)!important\}/);
  /* Les aplats de Plein soleil ne changent aucune hauteur : dessinés par ::before. */
  assert.match(css, /html\[data-ambiance=soleil\] \.ocean-v2 #home :is\(\.ac-month,\.ac-pays-sec\)::before\{/);
});
