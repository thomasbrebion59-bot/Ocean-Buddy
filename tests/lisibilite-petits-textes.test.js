/* Lisibilité : aucun texte explicite sous 12 px dans community.css et trips.css,
   et sous 11 px dans les 7 CSS de la fiche spot (FILES_11).
   Hors commentaires, ni font-size ni raccourci font ne descendent sous le plancher (px, rem et em comptés en base 16).
   Pour clamp(), seul le minimum (premier argument) compte. Les tailles héritées ou en mots-clés ne sont pas vérifiées. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = ['community.css', 'trips.css'];
const MIN_PX = 12;
const FILES_11 = ['field-guide.css', 'spot-data.css', 'spot-experience.css', 'spot-guide.css', 'spot-immersion.css', 'spot-voyage.css', 'polish.css', 'spot-before.css'];
const MIN_PX_11 = 11;
/* Exceptions justifiées : { fichier: [[sélecteur exact, raison]] }. Chaque exception doit exister encore (sous 11 px). */
const EXCEPTIONS_11 = {
  'spot-data.css': [
    ['.hf-plan-tx small', "sélecteur de l'accueil (.hf-) : non modifié pour éviter un décalage de l'accueil"],
  ],
};

function strip(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ' '); }
function toPx(token) {
  const m = /^(\d*\.?\d+)(px|rem|em)$/.exec(token.trim());
  if (!m) return null;
  return parseFloat(m[1]) * (m[2] === 'px' ? 1 : 16);
}
/* Taille d'un font-size : longueur simple, ou premier argument d'un clamp()/max()/min(). */
function sizeOfValue(value) {
  const v = value.trim().replace(/!important$/, '').trim();
  const fn = /^(?:clamp|max|min)\(\s*([^,)]+)/.exec(v);
  return toPx(fn ? fn[1] : v);
}
/* Taille d'un raccourci font : premier jeton longueur (un éventuel /interligne est ignoré). */
function sizeOfShorthand(value) {
  const v = value.replace(/var\([^)]*\)/g, ' ').replace(/!important/, ' ');
  const fn = /(?:^|\s)(?:clamp|max|min)\(\s*([^,)]+)/.exec(v);
  if (fn) return toPx(fn[1]);
  for (const tok of v.trim().split(/\s+/)) {
    const size = toPx(tok.split('/')[0]);
    if (size !== null) return size;
  }
  return null;
}
function declarations(css) {
  const out = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = rule.exec(strip(css)))) {
    const selector = m[1].trim().replace(/\s+/g, ' ');
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i < 0) continue;
      const prop = d.slice(0, i).trim().toLowerCase(), value = d.slice(i + 1);
      if (prop === 'font-size') out.push({ selector, prop, value: value.trim(), px: sizeOfValue(value) });
      else if (prop === 'font') out.push({ selector, prop, value: value.trim(), px: sizeOfShorthand(value) });
    }
  }
  return out;
}

for (const file of FILES) {
  test(`${file} : aucune taille de police explicite sous ${MIN_PX}px`, () => {
    const decls = declarations(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    assert.ok(decls.filter(d => d.px !== null).length > 10, 'le lecteur de CSS ne trouve presque aucune taille : test vide');
    const small = decls.filter(d => d.px !== null && d.px < MIN_PX);
    assert.deepEqual(small.map(d => `${d.selector} { ${d.prop}: ${d.value} }`), []);
  });
}

for (const file of FILES_11) {
  test(`${file} : aucune taille de police explicite sous ${MIN_PX_11}px`, () => {
    const decls = declarations(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    assert.ok(decls.filter(d => d.px !== null).length > 3, 'le lecteur de CSS ne trouve presque aucune taille : test vide');
    const allowed = (EXCEPTIONS_11[file] || []).map(e => e[0]);
    const small = decls.filter(d => d.px !== null && d.px < MIN_PX_11);
    const smallSelectors = new Set(small.map(d => d.selector));
    for (const sel of allowed) assert.ok(smallSelectors.has(sel), `exception morte (plus sous ${MIN_PX_11}px) : ${sel}`);
    assert.deepEqual(small.filter(d => !allowed.includes(d.selector)).map(d => `${d.selector} { ${d.prop}: ${d.value} }`), []);
  });
}

test('le lecteur repère bien les tailles trop petites', () => {
  const bad = declarations('.a{font-size:11px}.b{font:700 10px var(--body)}.c{font:9px/1.5 x}.d{font-size:.7rem}.e{font:800 clamp(10px,5vw,20px)/1 y}.f{font-size:12px}.g{font:600 12px/1.2 z}/* .h{font-size:8px} */');
  assert.deepEqual(bad.filter(d => d.px < MIN_PX).map(d => d.selector), ['.a', '.b', '.c', '.d', '.e']);
  assert.equal(bad.length, 7);
});

/* Cascade : les feuilles chargées après (ocean-blue.css, app-shell.css) réimposent des tailles < 12 px sur ces sélecteurs ;
   trips.css doit garder une règle préfixée .ocean-v2 (plus spécifique) qui les remet à 12 px. community.css n’a plus de
   dialogue de partage (.community-share-step) depuis l’écran « Parle-nous » (2 déc.) : rien à neutraliser. */
test('surcharges de taille de ocean-blue.css et app-shell.css neutralisées', () => {
  const read = f => strip(fs.readFileSync(path.join(ROOT, f), 'utf8')).replace(/\s+/g, ' ');
  const trips = read('trips.css'), community = read('community.css'), communityJs = read('community.js');
  assert.match(trips, /\.ocean-v2 \.trip-step-info small ?\{ ?font-size:12px ?\}/);
  assert.match(trips, /\.ocean-v2 \.trip-step-photo button ?\{ ?font-size:12px ?\}/);
  assert.match(trips, /\.ocean-v2 \.trip-heading \.page-eyebrow[^{]*\{ ?font-size:12px ?!important/);
  assert.doesNotMatch(communityJs, /community-share-step/, 'plus de dialogue de partage dans Parle-nous');
  assert.doesNotMatch(community, /community-share-step/);
});

/* Lot 0a (DIRECTION.md § 3) : l'échelle d'ob-type.css a un plancher de 0,75 u, soit 12 px à la taille de base
   (--ob-u = 16 px, sur iOS comme ailleurs grâce au rapport 16/17). Les classes de l'échelle n'utilisent que ces jetons. */
test('ob-type.css : aucun jeton de taille sous 12 px à la taille de base, classes de l’échelle sur les jetons', () => {
  const css = strip(fs.readFileSync(path.join(ROOT, 'ob-type.css'), 'utf8'));
  const tokens = [...css.matchAll(/(--ob-fs-[\w-]+):([^;}]+)/g)];
  assert.ok(tokens.length >= 11, 'jetons de l’échelle : ' + tokens.length);
  const U = 16;
  for (const [, name, value] of tokens) {
    /* Le plus petit terme relatif de la valeur (calc(N * var(--ob-u)) ou un vw borné par un calc au-dessus). */
    const ns = [...value.matchAll(/calc\(([\d.]+) \* var\(--ob-u\)\)/g)].map(m => +m[1] * U);
    assert.ok(ns.length, name + ' sans --ob-u');
    assert.ok(Math.min(...ns) >= MIN_PX, `${name} = ${Math.min(...ns)} px`);
  }
  for (const d of declarations(fs.readFileSync(path.join(ROOT, 'ob-type.css'), 'utf8')).filter(d => d.prop === 'font' && d.value !== '-apple-system-body'))
    assert.match(d.value, /var\(--ob-fs-[\w-]+\)/, d.selector);
});
