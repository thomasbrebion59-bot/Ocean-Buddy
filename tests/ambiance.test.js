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
  for (const c of ['#808080', '#f2f2f2', '#111111', '#9a9890', '#fbfbfa']) {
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
    for (const k of ['voile', 'carte', 'carte2', 'haut']) assert.ok(hsl(g[k]).s >= 0.3, c + ' ' + k + ' jamais gris');
    assert.ok(f.s <= B.saturationMax + 0.01, c + ' : jamais criard ' + f.s.toFixed(2));
    /* Texte sable lisible sur toute la gamme ; le sable secondaire est relevé au contraste. */
    for (const k of ['fond', 'carte', 'carte2', 'haut']) {
      assert.ok(K.teinte.rapport('#f4e7cf', g[k]) >= 4.5, c + ' : sable sur ' + k);
      assert.ok(K.teinte.rapport(g.sable2, g[k]) >= 4.5, c + ' : sable-2 sur ' + k);
    }
  }
});

/* Image synthétique : ciel en haut, `bas` (liste de [rgb, part]) dans la moitié basse. */
function photo(ciel, bas, w = 12, h = 16) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let rgb = ciel;
    if (y >= h / 2) { let acc = 0; const t = x / w; rgb = bas[bas.length - 1][0]; for (const [c, part] of bas) { acc += part; if (t < acc) { rgb = c; break; } } }
    px.set([...rgb, 255], (y * w + x) * 4);
  }
  return [px, w, h];
}
const CIEL = [90, 150, 230];
test('teinte (arbitrage B) : la couleur dominante PERCEPTIBLE de la moitié basse, pondérée par la saturation', () => {
  const K = chargerKit();
  const B = K.teinte.BORNES;
  const jungle = K.teinte.pixels(...photo(CIEL, [[[70, 120, 40], 0.6], [[40, 170, 160], 0.4]]));   /* Raja Ampat : îles vertes, eau turquoise */
  const lagon = K.teinte.pixels(...photo(CIEL, [[[230, 215, 185], 0.6], [[30, 200, 200], 0.4]])); /* Île Saona : sable pâle (peu saturé), mer turquoise */
  const couchant = K.teinte.pixels(...photo([250, 170, 90], [[[120, 40, 70], 0.5], [[200, 90, 40], 0.5]]));
  const profonde = K.teinte.pixels(...photo(CIEL, [[[20, 60, 150], 1]]));
  const grise = K.teinte.pixels(...photo(CIEL, [[[128, 128, 128], 1]]));
  assert.ok(jungle.teinte >= 145 && jungle.teinte <= 185, 'jungle → émeraude ou teal : ' + jungle.teinte);
  assert.ok(lagon.teinte >= 165 && lagon.teinte <= 185, 'lagon clair → turquoise (le sable pâle ne compte presque pas) : ' + lagon.teinte);
  assert.ok(couchant.teinte <= 40 || couchant.teinte >= 300, 'couchant → aubergine ou brun chaud : ' + couchant.teinte);
  assert.ok(profonde.teinte >= 210 && profonde.teinte <= 230, 'mer profonde → bleu : ' + profonde.teinte);
  assert.equal(grise.plancher, true, 'photo grise : le plancher');
  /* Le ciel ne compte pas : même bas, ciel différent, même teinte. */
  assert.equal(K.teinte.pixels(...photo([250, 120, 60], [[[30, 200, 200], 1]])).teinte, K.teinte.pixels(...photo(CIEL, [[[30, 200, 200], 1]])).teinte);
  /* Écart visible : 25° au moins entre deux photos différentes. */
  const ecart = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  for (const [a, b] of [[jungle, lagon], [lagon, couchant], [jungle, couchant], [couchant, profonde]]) assert.ok(ecart(a.teinte, b.teinte) >= 25, a.teinte + ' / ' + b.teinte);
  /* Bornes : saturation 38 à 60 %, fond 11 à 17 %, texte sable lisible. */
  for (const g of [jungle, lagon, couchant, profonde]) {
    const f = hsl(g.fond);
    assert.ok(f.s >= B.saturation - 0.02 && f.s <= B.saturationMax + 0.02, 'saturation ' + f.s.toFixed(2));
    assert.ok(f.l >= B.fondMin - 0.01 && f.l <= B.fondMax + 0.01, 'luminosité ' + f.l.toFixed(3));
    for (const k of ['fond', 'carte', 'carte2', 'haut']) assert.ok(K.teinte.rapport('#f4e7cf', g[k]) >= 4.5, 'sable sur ' + k);
  }
  /* Deux mers de même teinte mais de clarté différente (Sayulita, eau sombre ; Île Saona, lagon clair) : 25° d'écart au
     moins, et la plus claire donne un fond plus clair (relevé réel : h195 / h170). */
  const sayulita = K.teinte.pixels(...photo(CIEL, [[[40, 105, 110], 1]])), saona = K.teinte.pixels(...photo(CIEL, [[[70, 180, 170], 1]]));
  assert.ok(ecart(sayulita.teinte, saona.teinte) >= 25, 'Sayulita / Saona : ' + sayulita.teinte + ' / ' + saona.teinte);
  assert.ok(saona.luminosite > sayulita.luminosite, 'lagon clair, fond plus clair');
  /* Jamais de violet ; l'émeraude plafonnée à 45 % de saturation (pas de « sapin de Noël » à côté du corail). */
  for (const c of ['#6a3fa0', '#5a3cc8', '#7d2fbf', '#3a2a90']) { const t = K.teinte.couleur(c).teinte; assert.ok(!(t > 235 && t < 315), c + ' → ' + t); }
  const violette = K.teinte.pixels(...photo(CIEL, [[[110, 60, 170], 1]]));
  assert.ok(!(violette.teinte > 235 && violette.teinte < 315), 'photo violette → ' + violette.teinte);
  const emeraude = K.teinte.pixels(...photo(CIEL, [[[10, 170, 90], 1]]));
  assert.ok(hsl(emeraude.fond).s <= B.saturationEmeraude + 0.02, 'émeraude saturée à ' + hsl(emeraude.fond).s.toFixed(2));
  /* Plage : le sable clair pèse peu, la mer turquoise l'emporte même minoritaire. */
  const plage = K.teinte.pixels(...photo(CIEL, [[[225, 190, 140], 0.75], [[40, 180, 190], 0.25]]));
  assert.ok(plage.teinte >= 160 && plage.teinte <= 200, 'plage → la mer : ' + plage.teinte);
  /* Déterministe : même image à deux définitions (390 et 430 px de large) → même teinte, même gamme. */
  const p1 = photo(CIEL, [[[70, 120, 40], 0.6], [[40, 170, 160], 0.4]], 12, 16), p2 = photo(CIEL, [[[70, 120, 40], 0.6], [[40, 170, 160], 0.4]], 48, 64);
  assert.deepEqual(K.teinte.pixels(...p1), K.teinte.pixels(...p2));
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

test('tour 3 (arbitrage A) : en Nuit du lieu, les aplats --t-main sont des tuiles sombres du lieu à texte sable ; plus de liste blanche', () => {
  const theme = read('activity-theme.css');
  const bloc = theme.slice(theme.indexOf('html[data-ambiance=nuit]:root'), theme.indexOf('/* --- Plein soleil'));
  assert.match(bloc, /--t-on-main:var\(--ob-nl-sable\)/);
  assert.match(bloc, /--t-main:var\(--ob-lieu-carte2\);--t-main2:var\(--ob-lieu-carte\);--t-main-texte:var\(--ob-nl-sable\)/);
  const css = read('ambiance.css');
  assert.doesNotMatch(css, /\.trip-primary,\.trip-switch button\.active/, 'liste blanche manuelle supprimée');
  /* Le bouton d'action principal reste corail brique, texte blanc. */
  assert.match(css, /html\[data-ambiance=nuit\] \.ocean-v2 :is\(\.ac-go,[^{]*\)\{background:linear-gradient\(135deg,var\(--ob-nl-corail\),var\(--ob-nl-corail-2\)\)!important;color:var\(--ob-nl-blanc\)!important/);
  assert.match(css, /\.ac-act-ic--scene::before\{content:none\}/);
  assert.match(css, /html\[data-ambiance=soleil\] \.ocean-v2 #home :is\(\.ac-month,\.ac-pays-sec\)::before\{/);
});

test('arbitrage A : toute règle de toutes les feuilles qui pose un aplat var(--t-main…) avec un texte en jeton garde 4,5:1, en nuit ET en soleil', () => {
  const C = require('./contraste-aplats.cjs');
  const regles = C.aplats();
  assert.ok(regles.length > 50, 'les règles sont bien relevées : ' + regles.length);
  assert.ok(regles.filter(r => r.texte === 'var(--t-on-main)').length > 50);
  const fautes = [];
  for (const mode of ['nuit', 'soleil']) {
    const v = C.jetons(mode), page = C.couleur('var(--ob-fond)', v);
    assert.ok(page, mode + ' : fond de page résolu');
    for (const r of regles) {
      const b = C.couleur(r.fond, v), t = C.couleur(r.texte, v);
      assert.ok(b && t, `${mode} : jetons résolus pour ${r.fichier} ${r.selecteur}`);
      const fond = C.sur(b, page), k = C.rapport(C.sur(t, fond), fond);
      if (k < 4.5) fautes.push(`${mode} ${k.toFixed(2)}:1 ${r.fichier} ${r.selecteur} (${r.texte})`);
    }
  }
  assert.deepEqual(fautes, []);
});

test('arbitrage M : la barre du navigateur suit l’ambiance ; activity-theme.js n’écrase plus le choix du rideau', () => {
  const js = read('activity-theme.js');
  assert.match(js, /root\.hasAttribute\('data-ambiance'\)/);
  assert.match(js, /OBKit\.ambiance\.barre/);
  const meta = { v: '#000000', getAttribute() { return this.v; }, setAttribute(k, v) { this.v = v; } };
  const { doc } = fauxDoc({ querySelector: q => (/theme-color/.test(q) ? meta : null) });
  doc.documentElement.setAttribute('data-ambiance', 'nuit');
  const K = chargerKit({ document: doc });
  K.ambiance.barre();
  assert.equal(meta.v, K.teinte.plancher().fond, 'nuit sans lieu : le plancher');
  const g = K.teinte.couleur('#1a9fb0');
  K.teinte(Object.assign({ nodeType: 1, tagName: 'DIV', getAttribute: k => (k === 'data-dom' ? '#1a9fb0' : null), querySelector: () => null, closest: () => null }));
  assert.equal(meta.v, g.fond, 'nuit : le fond du lieu affiché');
  /* Relecture technique (8), tour 6 : sous le rideau de nuit (même fond que l'écran de lancement natif), la barre reste nuit ;
     la couleur de l'ambiance arrive à la levée. */
  const html = read('index.html');
  assert.match(html, /<meta name="theme-color" content="#10283f">/);
  assert.match(html, /html\.ob-booting,html\.ob-booting body\{background:#10283f!important\}/, 'fond du démarrage : la nuit du lancement natif');
  assert.match(html, /#obBoot\{[^}]*background:#10283f/, 'rideau : la nuit du lancement natif');
  assert.match(html, /html\[data-ambiance=soleil\] #obBoot\.is-out\{background:#f4ecdd\}/, 'Plein soleil : le rideau fond vers le papier');
  assert.match(read('capacitor.config.json'), /"backgroundColor": "#10283F"/, 'lancement natif en nuit');
  assert.match(read('ios/App/App/Base.lproj/LaunchScreen.storyboard'), /red="0\.0627" green="0\.1569" blue="0\.2471"/, 'écran de lancement iOS : #10283f');
  assert.doesNotMatch(html.slice(0, html.indexOf('ready:function')), /TC\.setAttribute/, 'rien ne change la barre avant la levée');
  assert.match(html, /d\.classList\.remove\('ob-booting'\);[\s\S]{0,300}OBKit\.ambiance\.barre\(\)[\s\S]{0,200}'soleil'\?'#f4ecdd':'#10283f'/, 'à la levée : la couleur de l’ambiance');
  doc.documentElement.classList.contains = k => k === 'ob-booting';
  meta.v = '#10283f'; K.ambiance.barre();
  assert.equal(meta.v, '#10283f', 'sous le rideau : la barre reste nuit');
});

/* ---------- Tour 4 : relecture technique (points 1, 3 et 4) ---------- */
function gammesLieux(K) {
  /* Le plancher (null) et quatre lieux types : lagon, brun chaud, émeraude, aubergine. */
  return [null, ...['#1a9fb0', '#c0662a', '#2f8f4a', '#7a3a5a'].map(c => {
    const g = K.teinte.couleur(c), o = {};
    for (const k of ['voile', 'fond', 'haut', 'carte', 'carte2', 'filet', 'sable2']) o['--ob-lieu-' + k] = g[k];
    return o;
  })];
}
test('tour 4 (A élargi) : tout aplat de la famille --t-main (dégradés, color-mix, replis, alias compris) garde 4,5:1 avec son texte, en nuit (plancher et 4 lieux) ET en soleil', () => {
  const C = require('./contraste-aplats.cjs'), K = chargerKit();
  const main = /var\(--(t-main2?|ocean|ocean-light|g-main|g-lift|ob-cobalt|poulpy-blue|as-accent|blue)[,)]/;
  const regles = C.paires().filter(r => main.test(r.fond));
  assert.ok(regles.length > 100, 'règles relevées : ' + regles.length);
  const fautes = [];
  for (const [mode, lieux] of [['nuit', gammesLieux(K)], ['soleil', [null]]]) for (const lieu of lieux) {
    const v = C.jetonsComplets(mode, lieu), page = C.couleur('var(--ob-fond)', v);
    for (const r of regles) {
      if (mode === 'nuit' && /data-ambiance=soleil/.test(r.selecteur)) continue;
      if (mode === 'soleil' && /data-ambiance=nuit/.test(r.selecteur)) continue;
      const t = C.couleur(r.texte, v);
      if (!t || t[3] < 0.5) continue;
      for (const f of C.fonds(r.fond)) {
        const b = C.couleur(f, v);
        if (!b || b[3] < 0.5) continue;
        const fond = C.sur(b, page), k = C.rapport(C.sur(t, fond), fond);
        if (k < 4.5) { fautes.push(`${mode}${lieu ? ' (lieu)' : ''} ${k.toFixed(2)}:1 ${r.fichier} ${r.selecteur} (${f} / ${r.texte})`); break; }
      }
    }
  }
  assert.deepEqual([...new Set(fautes)], []);
});

test('tour 4 (relecture, point 1) : aucune couleur de TEXTE ne prend un jeton à double usage (aplat sombre en nuit) ni un de ses alias ; les variantes -texte le font', () => {
  const C = require('./contraste-aplats.cjs');
  const doubles = C.aliasDoubles();
  for (const n of ['ocean-deep', 'ob-navy', 'ob-cobalt', 'poulpy-ink', 'tb-navy', 't-sun', 't-acc']) assert.ok(doubles.has(n) || n === 'ocean-deep', n + ' reconnu comme alias');
  const fautes = [];
  /* Les replis (var(--a,var(--b))) ne comptent pas quand --a est un jeton toujours défini : on ne lit que le premier nom. */
  const sansReplis = v => { let x = v, y; do { y = x; x = x.replace(/,\s*var\((?:[^()]|\([^()]*\))*\)/g, ''); } while (x !== y); return x; };
  for (const t of C.textes()) for (const m of sansReplis(t.valeur).matchAll(/var\(--([\w-]+)/g)) if (doubles.has(m[1])) fautes.push(`${t.fichier} ${t.selecteur} : ${t.valeur}`);
  /* Seule exception : un texte posé sur un aplat clair en nuit, dans la même règle, et lisible (créneau « bon » de la météo). */
  assert.deepEqual(fautes.filter(f => !/\.wx-slot\.is-good \.wx-slot-q : var\(--t-cream\)/.test(f)), []);
  /* --ocean-deep (50 textes) est un alias de texte : il suit --t-deep-texte (ou --t-main-texte). */
  for (const f of ['base.css', 'design.css', 'adventure.css']) assert.match(read(f), /--ocean-deep:var\(--t-deep-texte\)/, f);
  assert.match(read('coastal.css'), /--ocean-deep:var\(--t-main-texte\)/);
});

test('tour 4 (relecture, points 1 et 3) : variantes -texte et accent du sport lisibles sur la page, la carte et la carte-2, en nuit (plancher, 4 lieux) et en soleil, pour les 9 sports', () => {
  const C = require('./contraste-aplats.cjs'), K = chargerKit();
  const theme = read('activity-theme.css');
  const sports = [...theme.matchAll(/html\[data-act="(\w+)"\][^{]*\{[^}]*--ob-sport-nuit:(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]);
  assert.equal(sports.length, 9);
  const fautes = [];
  for (const [mode, lieux] of [['nuit', gammesLieux(K)], ['soleil', [null]]]) for (const lieu of lieux) for (const [sport, nuit] of sports) {
    const v = C.jetonsComplets(mode, lieu); v['--ob-sport-nuit'] = nuit;
    for (const fondJ of ['--ob-fond', '--ob-carte', '--ob-carte-2']) {
      const fond = C.sur(C.couleur(`var(${fondJ})`, v), [255, 255, 255, 1]);
      for (const j of ['--t-deep-texte', '--t-sun-texte', '--t-acc-texte', '--t-petrol-texte', '--t-main-texte', '--t-main2-texte', '--ocean-deep', '--ob-sport']) {
        const c = C.couleur(`var(${j})`, v);
        assert.ok(c, `${mode} ${j} résolu`);
        const k = C.rapport(C.sur(c, fond), fond);
        if (k < 4.5) fautes.push(`${mode}${lieu ? ' (lieu)' : ''} ${sport} ${j} sur ${fondJ} : ${k.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual([...new Set(fautes)], []);
});

test('tour 5 (relecture, point 2) : les traits et remplissages des pictos SVG (fill, stroke) ne prennent pas un jeton à double usage (aplat sombre en nuit) : l\'ocre et les accents passent par leurs variantes -texte', () => {
  const C = require('./contraste-aplats.cjs');
  const doubles = C.aliasDoubles();
  const sansReplis = v => { let x = v, y; do { y = x; x = x.replace(/,\s*var\((?:[^()]|\([^()]*\))*\)/g, ''); } while (x !== y); return x; };
  const fautes = [];
  for (const t of C.textes({ traits: true })) {
    if (t.prop !== 'fill' && t.prop !== 'stroke') continue;
    /* Dessins à fond fixe (scène du voyage sur sable clair, vagues du jeu Surf) : des formes, pas des pictos posés sur la page. */
    if (/\.vx-|\.sf-wave/.test(t.selecteur)) continue;
    for (const m of sansReplis(t.valeur).matchAll(/var\(--([\w-]+)/g)) if (doubles.has(m[1])) fautes.push(`${t.fichier} ${t.selecteur} : ${t.prop}:${t.valeur}`);
  }
  assert.deepEqual(fautes, []);
});

test('tour 5 (relecture, point 1) : en Plein soleil, --t-sun-texte et --t-acc-texte gardent 4,5:1 sur le papier et la carte (plus d\'ocre à 2,1:1)', () => {
  const C = require('./contraste-aplats.cjs');
  const v = C.jetonsComplets('soleil', null);
  for (const j of ['--t-sun-texte', '--t-acc-texte']) for (const f of ['--ob-fond', '--ob-carte']) {
    const fond = C.sur(C.couleur(`var(${f})`, v), [255, 255, 255, 1]);
    const k = C.rapport(C.sur(C.couleur(`var(${j})`, v), fond), fond);
    assert.ok(k >= 4.5, `${j} sur ${f} : ${k.toFixed(2)}:1`);
  }
});

test('tour 5 (relecture, point 1) : toute règle qui pose un texte d\'accent (--t-sun-texte, --t-acc-texte, --t-acc-sombre) sur un aplat garde 4,5:1, en nuit ET en soleil', () => {
  const C = require('./contraste-aplats.cjs');
  const fautes = [];
  for (const mode of ['nuit', 'soleil']) {
    const v = C.jetonsComplets(mode, null), page = C.couleur('var(--ob-fond)', v);
    for (const r of C.paires()) {
      if (!/--t-(sun|acc)-texte|--t-acc-sombre/.test(r.texte)) continue;
      if (mode === 'nuit' && /data-ambiance=soleil/.test(r.selecteur)) continue;
      if (mode === 'soleil' && /data-ambiance=nuit/.test(r.selecteur)) continue;
      const t = C.couleur(r.texte, v);
      if (!t || t[3] < 0.5) continue;
      for (const f of C.fonds(r.fond)) {
        const b = C.couleur(f, v);
        if (!b || b[3] < 0.5) continue;
        const fond = C.sur(b, page), k = C.rapport(C.sur(t, fond), fond);
        if (k < 4.5) { fautes.push(`${mode} ${k.toFixed(2)}:1 ${r.fichier} ${r.selecteur}`); break; }
      }
    }
  }
  assert.deepEqual(fautes, []);
});
