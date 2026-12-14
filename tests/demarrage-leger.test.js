/* Démarrage allégé (14 déc. 2026, audit de fluidité, lot 1) : rien de lourd ni d'inutile avant l'accueil.
   Poulpy en petites réductions, accueil de première ouverture chargé seulement s'il s'affiche, photos de transition
   au repos, dictionnaire de langue sans bloquer le <head>, polices locales, cache HTTP prudent. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = read('index.html');

function webpInfo(f) {
  const b = fs.readFileSync(path.join(ROOT, f));
  assert.equal(b.toString('ascii', 12, 16), 'VP8X', f);
  return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), alpha: !!(b[20] & 0x10) };
}

test('Poulpy : réductions 160, 320 et 640 px des sept personnages, transparence gardée', () => {
  for (const file of ['surfeur', 'plongeur', 'paddle', 'kitesurfeur', 'voyageur', 'naturaliste', 'fete'])
    for (const w of [160, 320, 640]) {
      const info = webpInfo(`assets/poulpy/adulte/${file}-${w}.webp`);
      assert.deepEqual([info.w, info.h], [w, w], `${file}-${w}`);
      assert.ok(info.alpha, `${file}-${w} : transparence`);
    }
});

test('Poulpy : plus aucun avatar ne demande le grand fichier de 1254 px', () => {
  const poulpy = read('poulpy.js');
  assert.match(poulpy, /const fit = \(key,css=80\) => \{const w=SIZES\.find\(s=>s>=css\*2\);/, 'deux fois la taille affichée');
  assert.match(poulpy, /<image href="\$\{fit\(key,css\)\}"/);
  assert.match(poulpy, /srcset="\$\{srcset\(key\)\}" sizes="\$\{sizes\}"/);
  assert.doesNotMatch(poulpy, /el\.src=src\(/, 'bulles et avatars : jamais l’original');
  /* Relais lu par app.js avant poulpy.js : même géométrie que poulpy.js (82 % du cadre), en 160 px. */
  const ctx = { window: {} };
  vm.runInNewContext(read('poulpy-icons.js'), ctx);
  assert.equal(ctx.window.OceanPoulpy.svgImage(ctx.window.OceanPoulpy.context()),
    '<image href="assets/poulpy/adulte/voyageur-160.webp" x="12.6" y="12.6" width="114.8" height="114.8" preserveAspectRatio="xMidYMid meet"/>');
  for (const k of ['refresh', 'openWorlds', 'openWardrobe', 'decorateOnboarding', 'focusOnboarding']) assert.equal(typeof ctx.window.OceanPoulpy[k], 'function', k);
  assert.match(read('poulpy-assistant.js'), /<image href="assets\/poulpy\/adulte\/voyageur-160\.webp"/);
  assert.doesNotMatch(read('sw.js'), /'assets\/poulpy\/adulte\/voyageur\.webp'/, 'le service worker ne précharge plus 1,25 Mo');
});

test('accueil de première ouverture : logo et Poulpy qui fête chargés seulement s’il s’affiche', () => {
  assert.match(html, /<img class="onb-poulpy" src="assets\/brand\/poulpy-logo-512\.png" srcset="assets\/brand\/poulpy-logo-256\.png 256w, assets\/brand\/poulpy-logo-512\.png 512w" sizes="112px" loading="lazy"/);
  const poulpy = read('poulpy.js');
  assert.doesNotMatch(poulpy, /\n  setSvg\('#logoOcto2','celebrate'\);/, 'plus posé au chargement');
  assert.match(poulpy, /if\(visible\)onboardingArt\(\);/);
});

test('photos de transition : au repos après la levée du rideau, pas au chargement du script', () => {
  let images = 0; const timers = [];
  const ctx = { window: {}, document: { body: { classList: { contains: () => false } } }, matchMedia: () => ({ matches: false }),
    Image: class { constructor() { images++; } }, setTimeout: (fn, ms) => timers.push(fn), CustomEvent: class {} };
  vm.runInNewContext(read('activity-transition.js'), ctx);
  assert.equal(images, 0, 'rien au chargement');
  timers.forEach(fn => fn());
  assert.equal(images, 9, 'les neuf photos ensuite');
});

test('jeu de surf : planches des personnages chargées quand l’onglet s’affiche', () => {
  assert.match(read('surf-tab.js'), /new IntersectionObserver\(es=>\{if\(es\.some\(e=>e\.isIntersecting\)\)\{io\.disconnect\(\);drawChars\(\);\}\}\);io\.observe\(root\);/);
});

test('dictionnaire : préchargé depuis le <head>, exécuté juste avant le premier script de l’app', () => {
  assert.match(html, /<script src="i18n\.js\?v=[0-9a-f]{12}" data-dict="later"><\/script>/, 'src en premier : build-static et build-mobile repèrent les scripts par <script src="');
  const relay = html.indexOf('<script src="i18n-dict.js?v='), first = html.indexOf('<script src="photo-catalog.js?v=');
  assert.ok(relay > 0 && first > relay && !/<script src="/.test(html.slice(html.indexOf('</head>'), relay)), 'aucun script entre le <head> et le relais');
  /* i18n.js avec data-dict="later" : préchargement, pas d’écriture ; le relais écrit le dictionnaire. */
  const run = later => {
    const writes = [], links = [];
    const doc = { readyState: 'loading', documentElement: {}, title: '', addEventListener() {}, getElementById() { return null; }, write: s => writes.push(s),
      currentScript: { src: 'https://x/i18n.js?v=1', getAttribute: k => (k === 'data-dict' && later ? 'later' : null) },
      createElement: () => ({}), head: { appendChild: l => links.push(l) } };
    const ctx = vm.createContext({ document: doc, localStorage: { getItem: () => 'en', setItem() {} }, navigator: { languages: ['en'] },
      location: { search: '', href: 'https://x/' }, URLSearchParams, URL, Intl, Number, console, setTimeout, NodeFilter: {} });
    ctx.window = ctx;
    vm.runInContext(read('i18n.js'), ctx);
    return { writes, links, ctx, doc };
  };
  const old = run(false);
  assert.equal(old.writes.length, 1, 'autres pages : écrit dans le <head> comme avant');
  assert.match(old.writes[0], /<script src="https:\/\/x\/locales\/en\.js\?v=[0-9a-f]+"><\\?\/script>/);
  const web = run(true);
  assert.equal(web.writes.length, 0);
  assert.equal(web.links.length, 1);
  assert.equal(web.links[0].rel, 'preload'); assert.equal(web.links[0].as, 'script');
  assert.equal(web.links[0].href, web.ctx.OB_I18N.dictSrc);
  vm.runInContext(read('i18n-dict.js'), web.ctx);
  assert.deepEqual(web.writes, ['<script src="' + web.ctx.OB_I18N.dictSrc + '"></script>']);
});

test('app iPhone : dictionnaire écrit dans le <head> comme avant, polices locales du site', () => {
  const b = read('scripts/build-mobile.cjs');
  /* Même opération que le script, sur le vrai index.html : la balise redevient celle d’avant, sans data-dict. */
  const rule = b.match(/html=html\.replace\((\/\(<script src="i18n[^\n]*?) data-dict="later"\/,'\$1'\);/);
  assert.ok(rule, 'règle de build-mobile');
  const out = html.replace(new RegExp(rule[1].slice(1) + ' data-dict="later"'), '$1');
  assert.doesNotMatch(out, /data-dict/);
  assert.match(out, /<script src="i18n\.js\?v=[0-9a-f]{12}"><\/script>/);
  /* build-static.cjs et build-mobile.cjs copient les scripts déclarés par <script src="…"> : i18n.js et le relais en font partie. */
  const declared = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1].split('?')[0]);
  assert.ok(declared.includes('i18n.js') && declared.includes('i18n-dict.js'));
  assert.match(b, /if\(\/data-dict=\/\.test\(html\)\)throw Error/);
  assert.match(b, /if\(file==='i18n-dict\.js'\)return '';/);
  assert.match(read('scripts/build-static.cjs'), /vendor\/fonts/);
});

test('cache HTTP : jamais « immutable » sur des JS/CSS appelés aussi sans empreinte, aucun Cache-Control joint', () => {
  const h = read('cloudflare/_headers');
  const blocks = h.split(/\n(?=\/)/).map(b => ({ path: b.split('\n')[0], body: b }));
  const rule = p => blocks.find(b => b.path === p)?.body || '';
  for (const p of ['/*.js', '/*.css', '/vendor/*']) {
    assert.match(rule(p), /Cache-Control: public, max-age=300, stale-while-revalidate=86400/, p);
    assert.doesNotMatch(rule(p), /immutable/, p);
  }
  /* Les blocs après /*.js qui couvrent aussi des .js ou .css retirent d’abord la valeur précédente. */
  for (const p of ['/sw.js', '/vendor/*', '/assets/*', '/assets/app/*', '/app-update/files/*']) assert.match(rule(p), /! Cache-Control/, p);
  assert.ok(h.indexOf('\n/*.js') < h.indexOf('\n/sw.js') && h.indexOf('\n/*.js') < h.indexOf('\n/assets/*'));
  assert.doesNotMatch(h, /googleapis|gstatic/, 'polices locales : plus de Google Fonts dans la CSP');
});
