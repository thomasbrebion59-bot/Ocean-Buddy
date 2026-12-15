/* Aperçu des trois teintes (lot D de la refonte, 14 déc. 2026) : ?teinte=a|b|c en local seulement, sans rien changer
   pour un visiteur sans le paramètre. Contrastes des teintes : tests/activity-palette.test.mjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = read('index.html');
const head = html.slice(0, html.indexOf('</head>'));
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const boot = inline.find(s => s.includes('OceanBoot')) || '';
const tintSrc = boot.slice(boot.indexOf('/* Aperçu des teintes'), boot.indexOf('/* Rideau de démarrage'));
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

/* Exécute le script d’aperçu avec une adresse donnée ; localStorage n’existe pas (aucun accès permis). */
function run({ hostname = '127.0.0.1', search = '', protocol = 'http:', stored = null, capacitor = false } = {}) {
  const attrs = {}, session = new Map(stored ? [['ob_teinte', stored]] : []), writes = [];
  const sessionStorage = {
    getItem: k => (session.has(k) ? session.get(k) : null),
    setItem: (k, v) => { writes.push(['set', k, v]); session.set(k, String(v)); },
    removeItem: k => { writes.push(['remove', k]); session.delete(k); }
  };
  const localStorage = new Proxy({}, { get() { throw new Error('localStorage ne doit pas être lu'); } });
  const ctx = { location: { hostname, search, protocol }, sessionStorage, localStorage,
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } } };
  if (capacitor) ctx.Capacitor = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(tintSrc, ctx);
  return { teinte: attrs['data-teinte'], session: session.get('ob_teinte') ?? null, writes };
}

test('index.html : un seul script en ligne (empreinte CSP de build-cloudflare.cjs), l’aperçu y passe avant le rideau', () => {
  assert.equal(inline.length, 1, 'scripts/build-cloudflare.cjs exige exactement un script en ligne');
  assert.ok(tintSrc.length > 50, 'code de l’aperçu introuvable dans le script de démarrage');
  assert.ok(head.indexOf('/* Aperçu des teintes') < head.indexOf('OceanBoot'));
  assert.ok(head.indexOf('<meta name="viewport"') < head.indexOf('/* Aperçu des teintes'));
});

test('local seulement : localhost, 127.0.0.1, 192.168.*, *.local ; jamais en ligne ni dans l’app native', () => {
  for (const h of ['localhost', '127.0.0.1', '192.168.1.20', 'mon-mac.local'])
    assert.equal(run({ hostname: h, search: '?teinte=a' }).teinte, 'a', h);
  for (const h of ['oceanbuddy.app', 'www.oceanbuddy.app', 'oceanbuddy.pages.dev', '10.0.0.5', '127.0.0.1.example.com']) {
    const r = run({ hostname: h, search: '?teinte=a' });
    assert.equal(r.teinte, undefined, h);
    assert.deepEqual(r.writes, [], h + ' : rien n’est écrit');
  }
  assert.equal(run({ hostname: 'localhost', protocol: 'capacitor:', search: '?teinte=a' }).teinte, undefined, 'iOS');
  assert.equal(run({ hostname: 'localhost', protocol: 'https:', capacitor: true, search: '?teinte=a' }).teinte, undefined, 'Android');
});

test('?teinte=a|b|c pose la teinte et la garde pour l’onglet ; ?teinte=0 revient à l’actuel ; sans paramètre, rien', () => {
  for (const k of ['a', 'b', 'c']) {
    const r = run({ search: `?lang=fr&teinte=${k.toUpperCase()}` });
    assert.equal(r.teinte, k);assert.equal(r.session, k);
  }
  assert.equal(run({ stored: 'b' }).teinte, 'b', 'rechargement ou autre écran dans le même onglet');
  const off = run({ search: '?teinte=0', stored: 'c' });
  assert.equal(off.teinte, undefined);assert.equal(off.session, null);
  assert.equal(run({ search: '?teinte=z', stored: 'a' }).teinte, undefined, 'valeur inconnue : retour à l’actuel');
  const none = run();
  assert.equal(none.teinte, undefined);assert.deepEqual(none.writes, []);
});

test('rideau de démarrage et repère : couleurs des trois teintes, repère statique après le rideau', () => {
  const style = head.match(/<style>([\s\S]*?)<\/style>/)[1];
  for (const [k, c] of [['a', '#f6fbfa'], ['b', '#fbf8f3'], ['c', '#f7f9fc']])
    assert.ok(style.includes(`html[data-teinte="${k}"].ob-booting,html[data-teinte="${k}"].ob-booting body,html[data-teinte="${k}"] #obBoot{background:${c}!important}`), k);
  assert.match(html, /<div id="obBoot"[^>]*>[\s\S]*?<\/div>\n<div id="teinteRepere" aria-hidden="true" translate="no"><\/div>/);
  const css = read('activity-theme.css');
  assert.match(css, /#teinteRepere\{display:none\}/);
  assert.match(css, /html\[data-teinte\] #teinteRepere\{display:block;position:fixed;[^}]*pointer-events:none/);
  for (const [k, t] of [['a', 'Teinte A : Lagon'], ['b', 'Teinte B : Sable et corail'], ['c', 'Teinte C : Grand large']])
    assert.ok(css.includes(`html[data-teinte="${k}"] #teinteRepere::before{content:"${t}"}`), k);
});

test('barre latérale foncée : grand écran seulement, chaque règle préfixée par html[data-teinte] ; --t-side* lus nulle part ailleurs', () => {
  const nav = noComments(read('ui-nav.css'));
  const at = nav.indexOf('html[data-teinte]');
  assert.ok(at > 0, 'règles de la barre latérale foncée absentes');
  const block = nav.slice(nav.lastIndexOf('@media(min-width:960px){', at));
  assert.ok(block.startsWith('@media(min-width:960px){'), 'règles hors du grand écran');
  const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.css'));
  const bad = [];
  for (const f of files) {
    const src = noComments(read(f));
    for (const m of src.matchAll(/([^{};]+)\{([^{}]*var\(--t-side[^{}]*)\}/g)) {
      const sels = m[1].trim().split(/,(?![^(]*\))/).map(s => s.trim());
      if (!sels.every(s => s.startsWith('html[data-teinte'))) bad.push(`${f} : ${m[1].trim()}`);
    }
  }
  assert.deepEqual(bad, []);
  assert.match(nav, /html\[data-teinte\] \.ocean-v2 \.nav\{background:var\(--t-side\)!important/);
  assert.match(nav, /html\[data-teinte\] \.ocean-v2 \.nav>button\[data-s\]\.active,html\[data-teinte\] \.ocean-v2 \.nav>button\[aria-current=page\]\{background:color-mix\(in srgb,var\(--t-side-on\) 20%,var\(--t-side\)\)!important;color:var\(--t-side-ink\)!important;box-shadow:inset 3px 0 0 var\(--t-side-on\)!important\}/);
  assert.match(nav, /html\[data-teinte\] \.ocean-v2 \.nav \.sidebar-user>\.personal-poulpy\{box-shadow:0 0 0 2px var\(--t-side-ink\)\}/);
});

test('barre d’état (theme-color) : --t-page de la teinte en mode aperçu, inchangée sinon', () => {
  const make = teinte => {
    const meta = { content: '#fef9eb' };
    const style = { getPropertyValue: k => (k === '--t-page' ? ' rgb(246, 251, 250)' : '#0a7d8f'), setProperty() {}, removeProperty() {} };
    const document = { readyState: 'loading', hidden: false, body: { classList: { contains: () => false }, prepend() {} },
      documentElement: { dataset: teinte ? { teinte } : {}, style, classList: { add() {}, remove() {} } },
      createElement: () => ({ setAttribute() {}, set innerHTML(v) {}, querySelector: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }),
      querySelector: s => (s === 'meta[name=theme-color]' ? meta : null), getElementById: () => null, addEventListener() {} };
    const ctx = vm.createContext({ document, window: {}, matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => style,
      addEventListener() {}, innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, performance: { now: () => 0 }, setTimeout: () => 0, clearTimeout() {},
      requestAnimationFrame: () => 1, cancelAnimationFrame() {}, SPORTMAP: {}, console });
    ctx.window = ctx;
    vm.runInContext(read('activity-theme.js'), ctx);
    return { set: id => ctx.OceanTheme.set(id), meta };
  };
  const t = make('a');t.set(null);assert.equal(t.meta.content, 'rgb(246, 251, 250)');
  t.set('surf');assert.equal(t.meta.content, 'rgb(246, 251, 250)', 'la teinte l’emporte sur le sport');
  const d = make(null);d.set('surf');assert.equal(d.meta.content, '#f2f2ec');d.set(null);assert.equal(d.meta.content, '#fef9eb');
});

test('carte détaillée : palette du fond clair lue dans les jetons en mode aperçu seulement, avant chaque style', () => {
  const map = read('ocean-map.js');
  assert.match(map, /function tintPalette\(\)\{\n\s*if\(!document\.documentElement\.dataset\.teinte\)return;/);
  assert.match(map, /function style\(projection\)\{\n\s*tintPalette\(\);/);
  const body = map.slice(map.indexOf('function tintPalette'), map.indexOf('function style('));
  for (const k of ['halo:page', 'sky:page', 'skyHorizon:page', 'fog:page', 'road:card', 'ice:card', "land:themeColor('--t-bar'", 'urban:tint', 'building:tint', 'buildingEdge:line', 'roadMajorFar:line', "country:themeColor('--t-ink'", "place:themeColor('--t-ink2'"])
    assert.ok(body.includes(k), k);
  for (const k of ['sand', 'park', 'wood', 'water']) assert.ok(!new RegExp(`\\b${k}:`).test(body), `${k} garde sa couleur naturelle`);
});
