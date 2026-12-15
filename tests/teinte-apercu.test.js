/* Teintes (lot D de la refonte, 14 déc. 2026) : A « Lagon » est le thème par défaut depuis le 15 déc. ; en local
   seulement, ?teinte=b|c montre les deux autres et ?teinte=0 l’ancien crème. Contrastes : tests/activity-palette.test.mjs. */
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
    assert.equal(run({ hostname: h, search: '?teinte=b' }).teinte, 'b', h);
  for (const h of ['oceanbuddy.app', 'www.oceanbuddy.app', 'oceanbuddy.pages.dev', '10.0.0.5', '127.0.0.1.example.com']) {
    const r = run({ hostname: h, search: '?teinte=0' });
    assert.equal(r.teinte, undefined, h);
    assert.deepEqual(r.writes, [], h + ' : rien n’est écrit');
  }
  assert.equal(run({ hostname: 'localhost', protocol: 'capacitor:', search: '?teinte=0' }).teinte, undefined, 'iOS');
  assert.equal(run({ hostname: 'localhost', protocol: 'https:', capacitor: true, search: '?teinte=b' }).teinte, undefined, 'Android');
});

test('?teinte=b|c|0 pose la teinte et la garde pour l’onglet ; ?teinte=a revient au défaut ; sans paramètre, rien', () => {
  for (const k of ['b', 'c', '0']) {
    const r = run({ search: `?lang=fr&teinte=${k.toUpperCase()}` });
    assert.equal(r.teinte, k);assert.equal(r.session, k);
  }
  assert.equal(run({ stored: 'b' }).teinte, 'b', 'rechargement ou autre écran dans le même onglet');
  assert.equal(run({ stored: '0' }).teinte, '0', 'l’ancien crème tient aussi dans l’onglet');
  const back = run({ search: '?teinte=a', stored: 'c' });
  assert.equal(back.teinte, undefined, '?teinte=a : retour au défaut (Lagon)');assert.equal(back.session, null);
  assert.equal(run({ search: '?teinte=z', stored: '0' }).teinte, undefined, 'valeur inconnue : retour au défaut');
  assert.equal(run({ stored: 'a' }).teinte, undefined, 'ancienne valeur a gardée dans l’onglet : sans effet');
  const none = run();
  assert.equal(none.teinte, undefined);assert.deepEqual(none.writes, []);
});

test('sans paramètre, c’est la teinte A « Lagon » : :root la porte, la barre latérale foncée s’applique sans data-teinte', () => {
  /* Sans paramètre, le script ne pose rien (test ci-dessus) : ce qui s’affiche est donc :root et les règles qui ne
     demandent pas d’attribut. */
  assert.equal(run().teinte, undefined);
  const css = read('activity-theme.css');
  const root = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map(m => m[1]).find(b => /--t-main\s*:/.test(b));
  const v = k => (root.match(new RegExp(k + ':([^;]+)')) || [])[1];
  assert.equal(v('--t-main'), '#065a6c', 'pétrole lagon de la teinte A');
  assert.equal(v('--t-acc'), '#fdbb53', 'soleil du logo pour les actions');
  assert.equal(v('--t-page'), '#f5f3ef', 'fond grège adouci');
  assert.equal(v('--t-card'), '#ffffff');
  assert.equal(v('--t-side'), '#16232a', 'barre latérale foncée');
  /* La barre latérale foncée : chaque règle ne demande que l’absence de l’ancien crème. */
  const nav = noComments(read('ui-nav.css'));
  const sels = [...nav.matchAll(/([^{};]+)\{[^{}]*var\(--t-side[^{}]*\}/g)].flatMap(m => m[1].trim().split(/,(?![^(]*\))/).map(s => s.trim()));
  assert.ok(sels.length >= 15, sels.length + ' règles');
  for (const s of sels) {
    assert.ok(s.startsWith('html:not([data-teinte="0"]) '), s);
    assert.ok(!/\[data-teinte(?!="0"\])/.test(s), 'aucune règle ne demande ?teinte=… : ' + s);
  }
  /* Le rideau du web et la barre d’état prennent le fond Lagon d’emblée. */
  const style = head.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.ok(style.startsWith('html.ob-booting,html.ob-booting body{background:#f5f3ef!important}'));
  assert.match(style, /#obBoot\{[^}]*background:#f5f3ef;/);
  assert.match(head, /<meta name="theme-color" content="#f5f3ef">/);
});

test('rideau de démarrage et repère : couleurs des teintes, crème dans l’app native (comme son écran de lancement), repère statique', () => {
  const style = head.match(/<style>([\s\S]*?)<\/style>/)[1];
  for (const [k, c] of [['b', '#fbf8f3'], ['c', '#f7f9fc']])
    assert.ok(style.includes(`html[data-teinte="${k}"].ob-booting,html[data-teinte="${k}"].ob-booting body,html[data-teinte="${k}"] #obBoot{background:${c}!important}`), k);
  assert.ok(style.includes('html.native-app.ob-booting,html.native-app.ob-booting body,html.native-app #obBoot,html[data-teinte="0"].ob-booting,html[data-teinte="0"].ob-booting body,html[data-teinte="0"] #obBoot{background:#fef9eb!important}'));
  const cap = JSON.parse(read('capacitor.config.json'));
  assert.equal(cap.plugins.SplashScreen.backgroundColor.toLowerCase(), '#fef9eb', 'écran de lancement natif : crème jusqu’à la prochaine version App Store');
  assert.match(html, /<div id="obBoot"[^>]*>[\s\S]*?<\/div>\n<div id="teinteRepere" aria-hidden="true" translate="no"><\/div>/);
  const css = read('activity-theme.css');
  assert.match(css, /#teinteRepere\{display:none\}/);
  assert.match(css, /html\[data-teinte\] #teinteRepere\{display:block;position:fixed;[^}]*pointer-events:none/);
  for (const [k, t] of [['0', 'Ancien thème crème'], ['b', 'Teinte B : Sable et corail'], ['c', 'Teinte C : Grand large']])
    assert.ok(css.includes(`html[data-teinte="${k}"] #teinteRepere::before{content:"${t}"}`), k);
});

test('barre latérale foncée : grand écran seulement, chaque règle préfixée par html:not([data-teinte="0"]) ; --t-side* lus nulle part ailleurs', () => {
  const nav = noComments(read('ui-nav.css'));
  const at = nav.indexOf('html:not([data-teinte="0"])');
  assert.ok(at > 0, 'règles de la barre latérale foncée absentes');
  const block = nav.slice(nav.lastIndexOf('@media(min-width:960px){', at));
  assert.ok(block.startsWith('@media(min-width:960px){'), 'règles hors du grand écran');
  const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.css'));
  const bad = [];
  for (const f of files) {
    const src = noComments(read(f));
    for (const m of src.matchAll(/([^{};]+)\{([^{}]*var\(--t-side[^{}]*)\}/g)) {
      const sels = m[1].trim().split(/,(?![^(]*\))/).map(s => s.trim());
      if (!sels.every(s => s.startsWith('html:not([data-teinte="0"]) ') || s.startsWith('html[data-teinte'))) bad.push(`${f} : ${m[1].trim()}`);
    }
  }
  assert.deepEqual(bad, []);
  const P = 'html:not([data-teinte="0"]) ';
  assert.ok(nav.includes(P + '.ocean-v2 .nav{background:var(--t-side)!important'));
  /* Entrée active : pastille claire translucide et liseré soleil, plus d’aplat de couleur (revue du 15 déc.). */
  assert.ok(nav.includes(P + '.ocean-v2 .nav>button[data-s].active,' + P + '.ocean-v2 .nav>button[aria-current=page]{background:color-mix(in srgb,var(--t-side-ink) 12%,var(--t-side))!important;color:var(--t-side-ink)!important;box-shadow:inset 3px 0 0 var(--t-side-on)!important}'));
  assert.ok(!/background:var\(--t-side-on\)/.test(nav), 'aucun aplat soleil dans la barre latérale');
  assert.ok(nav.includes(P + '.ocean-v2 .nav .sidebar-user>.personal-poulpy{box-shadow:0 0 0 2px var(--t-side-ink)}'));
});

test('barre d’état (theme-color) : --t-page calculé en mode comparaison (b, c, 0), table COLORS sinon', () => {
  const make = teinte => {
    const meta = { content: '#f5f3ef' };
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
  const t = make('b');t.set(null);assert.equal(t.meta.content, 'rgb(246, 251, 250)');
  t.set('surf');assert.equal(t.meta.content, 'rgb(246, 251, 250)', 'la teinte l’emporte sur le sport');
  const c = make('0');c.set(null);assert.equal(c.meta.content, 'rgb(246, 251, 250)', 'ancien crème : fond calculé');
  const d = make(null);d.set('surf');assert.equal(d.meta.content, '#eaedf0');d.set(null);assert.equal(d.meta.content, '#f5f3ef');
});

test('carte détaillée : palette du fond clair lue dans les jetons (sauf ancien crème), avant chaque style', () => {
  const map = read('ocean-map.js');
  assert.match(map, /function tintPalette\(\)\{\n\s*if\(document\.documentElement\.dataset\.teinte==='0'\)return;/);
  assert.match(map, /function style\(projection\)\{\n\s*tintPalette\(\);/);
  const body = map.slice(map.indexOf('function tintPalette'), map.indexOf('function style('));
  for (const k of ['halo:page', 'sky:page', 'skyHorizon:page', 'fog:page', 'road:card', 'ice:card', "land:themeColor('--t-bar'", 'urban:tint', 'building:tint', 'buildingEdge:line', 'roadMajorFar:line', "country:themeColor('--t-ink'", "place:themeColor('--t-ink2'"])
    assert.ok(body.includes(k), k);
  for (const k of ['sand', 'park', 'wood', 'water']) assert.ok(!new RegExp(`\\b${k}:`).test(body), `${k} garde sa couleur naturelle`);
});
