/* Aucun contenu ne dépend d'une animation pour être visible (DIRECTION.md § 5.4, lot 0a) : l'état de repos d'un élément
   est visible, c'est l'animation qui part d'un état caché. « animation-fill-mode: backwards » (et « both », qui le
   contient) ou « fill:'backwards' » laissent un contenu caché tant que l'animation n'a pas joué : l'audit a trouvé le
   Profil vide quand elle ne jouait pas. Vérifié sur les feuilles de la liste blanche (tests/typo-rem.liste.json, que
   chaque lot complète), et sur les fichiers du lot 0a qui animent : activity-theme.css et .js, motion.css en entier
   (§ 9.4 : « retrait des backwards de motion.css ») et design.css. Les entrées qui tiennent une attente dans leurs
   images clés (motion.js arrive(), entrée des blocs d'un écran) ne touchent pas l'opacité. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const code = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
const LISTE = JSON.parse(read('tests/typo-rem.liste.json')).fichiers;
const CSS = [...new Set([...LISTE.filter(f => f.endsWith('.css')), 'activity-theme.css', 'motion.css', 'design.css'])];
const JS = [...new Set([...LISTE.filter(f => f.endsWith('.js')), 'activity-theme.js'])];

/* Une déclaration animation (raccourci) ou animation-fill-mode qui garde l'état de départ. */
function hidingFills(css) {
  const out = [];
  for (const m of code(css).matchAll(/([^{};]+)\{([^{}]*)\}/g))
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':'); if (i < 0) continue;
      const prop = d.slice(0, i).trim(), value = d.slice(i + 1);
      if (/^animation(-fill-mode)?$/.test(prop) && /\b(backwards|both)\b/.test(value)) out.push(`${m[1].trim()} { ${prop}:${value.trim()} }`);
    }
  return out;
}

for (const f of CSS) test(`${f} : ni « backwards » ni « both » sur une animation`, () => {
  assert.deepEqual(hidingFills(read(f)), []);
});

for (const f of JS) test(`${f} : aucune animation Web en fill « backwards » ou « both » avec un délai`, () => {
  assert.doesNotMatch(code(read(f)), /fill\s*:\s*['"](backwards|both)['"]/);
});

test('motion.css : le contenu du héros de fiche revient par une transition d’opacité, visible au repos', () => {
  const css = code(read('motion.css'));
  const HERO = '#detailHero>:not(.ob-zoom,#dHeroPhoto,svg)';
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].includes(HERO));
  assert.ok(rules.length >= 2, 'règles du héros introuvables');
  for (const [, sel, body] of rules) {
    assert.doesNotMatch(body, /animation/, 'plus d’animation sur le contenu du héros : ' + sel.trim());
    /* Opacité 0 seulement pendant le vol (héros caché) ; ailleurs, l'état de repos est visible. */
    if (/opacity\s*:\s*0\b/.test(body)) assert.match(sel, /html\.ob-zoom-open /, 'opacité 0 hors du vol : ' + sel.trim());
  }
  assert.ok(css.includes(`html.ob-zoom-land ${HERO}{transition:opacity .22s var(--ob-ease-out)}`));
  assert.ok(css.includes(`html.ob-zoom-open ${HERO}{opacity:0}`));
  assert.ok(css.includes('html.ob-zoom-open #detailHero{visibility:hidden}'), 'pendant le vol, le héros entier est caché : le 0 ne se voit pas');
});

test('motion.css : la carte où la photo se repose garde son texte visible au repos (fondu sans « backwards »)', () => {
  const rule = code(read('motion.css')).match(/\.ob-zoom-landed>:not\(img\)\{([^}]*)\}/);
  assert.ok(rule);
  assert.doesNotMatch(rule[1], /backwards|both/);
  assert.deepEqual(hidingFills(rule[0]), []);
});

test('motion.js : l’entrée des blocs d’un écran (arrive) n’a ni délai, ni « fill », ni opacité, et attend l’app au premier plan', () => {
  const js = code(read('motion.js'));
  const body = js.slice(js.indexOf('function arrive(s){'), js.indexOf('M.arrive=arrive'));
  assert.ok(body.length > 50);
  assert.doesNotMatch(body, /fill\s*:|delay\s*:/);
  /* L'attente du rang est une première image répétée : elle ne doit pas cacher le bloc. */
  assert.doesNotMatch(body, /opacity/, 'aucune opacité : le bloc est visible pendant l’attente et si l’horloge s’arrête');
  assert.match(body, /\{transform:'translate3d\(0,0,0\)'\}\],\{duration:d\+w\}/, 'finit au repos, sans état gardé');
  assert.match(body, /document\.hidden\)return;/, 'rien ne part quand l’app est en arrière-plan');
});

test('motion.css : l’entrée des blocs d’un écran ne part plus d’une opacité 0 et n’a plus de délai', () => {
  const css = code(read('motion.css'));
  assert.match(css, /@keyframes ob-monte\{from\{transform:translate3d\(0,16px,0\)\}\}/);
  assert.match(css, /:root \.screen\.active>\*\{animation:ob-monte var\(--ob-t-tab\) /, 'remplace fadeUp (base.css) : montée seule, sans délai ni état gardé');
  assert.match(css, /:root \.ocean-hub\{animation:ob-monte-hub /, 'remplace hubIn (ocean-hub.css)');
  /* Les images clés des entrées de contenu de ce fichier ne partent jamais d'une opacité 0 avec une attente. */
  for (const m of css.matchAll(/:root \.screen\.active>\*[^{]*\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /delay|fadeUp/);
});

test('le lecteur repère « backwards » et « both »', () => {
  assert.equal(hidingFills('.a{animation:x .2s backwards}.b{animation-fill-mode:both}.c{animation:y .2s ease}.d{transition:opacity .2s}').length, 2);
});
