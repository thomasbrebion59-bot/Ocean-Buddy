/* Typographie en rem (DIRECTION.md § 3, lot 0a). La conversion se fait lot par lot : ce test ne vise que les feuilles de
   la liste blanche (tests/typo-rem.liste.json), que chaque lot complète à sa livraison. Dans ces feuilles, aucune taille
   de police n'est écrite en px nus : elles passent par l'unité --ob-u, les jetons --ob-fs-*, rem ou em. Le px n'est
   permis que comme borne d'un min(), max() ou clamp() qui contient aussi une taille relative (les plafonds des titres :
   « min(calc(2 * var(--ob-u)), 44px) »), puisqu'un plafond en rem grossirait avec la base et ne plafonnerait rien. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LISTE = JSON.parse(fs.readFileSync(path.join(__dirname, 'typo-rem.liste.json'), 'utf8')).fichiers;

const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/@font-face\s*\{[^}]*\}/g, ' ');
/* Déclarations font-size et font (raccourci), et jetons --ob-fs-* : leur valeur. */
function sizes(css) {
  const out = [];
  for (const m of strip(css).matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':'); if (i < 0) continue;
      const prop = d.slice(0, i).trim().toLowerCase(), value = d.slice(i + 1).trim();
      if (prop === 'font-size' || prop === 'font' || /^--ob-fs-/.test(prop)) out.push({ sel, prop, value });
    }
  }
  return out;
}
/* px nu : un px hors de toute fonction min/max/clamp, ou une fonction de ce genre qui ne contient que des px. */
function barePx(value) {
  let v = value.replace(/!important/, '');
  /* Interligne du raccourci (« 17px/1.4 » compte ; « …/20px » d'interligne aussi, refusé) */
  const fns = [];
  /* Fonctions min/max/clamp de premier niveau, parenthèses équilibrées (elles s'imbriquent : min(clamp(calc(var())))). */
  for (let m; (m = /\b(?:min|max|clamp)\(/.exec(v));) {
    let depth = 0, j = m.index + m[0].length - 1;
    for (; j < v.length; j++) { if (v[j] === '(') depth++; else if (v[j] === ')' && --depth === 0) break; }
    fns.push(v.slice(m.index, j + 1)); v = v.slice(0, m.index) + ' FN ' + v.slice(j + 1);
  }
  if (/(?:^|[\s,/(])-?\d*\.?\d+px\b/.test(v)) return true;
  return fns.some(f => /\d+px/.test(f) && !/rem|em\b|var\(|vw|vh|svh|%/.test(f.replace(/\d*\.?\d+px/g, '')));
}

test('liste blanche : chaque fichier existe et est chargé par index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(LISTE.length >= 1);
  for (const f of LISTE) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), f);
    /* La liste porte aussi les scripts refaits (glyphes fermés, contenu visible sans animation) : chargés par src=. */
    assert.match(html, new RegExp(`(?:href|src)="${f.replace('.', '\\.')}(\\?v=[^"]*)?"`), f + ' absent de index.html');
  }
});

for (const f of LISTE.filter(f => f.endsWith('.css'))) {
  test(`${f} : aucune taille de police en px nus (rem, --ob-u, jetons ; px seulement comme plafond)`, () => {
    const all = sizes(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    assert.ok(all.length > 0, 'aucune taille trouvée : lecteur cassé ?');
    assert.deepEqual(all.filter(d => barePx(d.value)).map(d => `${d.sel} { ${d.prop}: ${d.value} }`), []);
  });
}

test('ob-type.css : unité --ob-u (16/17 rem sous iOS), échelle du § 3, plafonds des titres en px', () => {
  const css = strip(fs.readFileSync(path.join(ROOT, 'ob-type.css'), 'utf8'));
  assert.match(css, /--ob-u:1rem/);
  assert.match(css, /@supports \(font:-apple-system-body\)\{\s*html\{font:-apple-system-body\}\s*:root\{--ob-u:calc\(1rem \* 16 \/ 17\)\}/);
  assert.match(css, /html\{font-size:100%\}/);
  const tok = Object.fromEntries(sizes(css).filter(d => d.prop.startsWith('--ob-fs-')).map(d => [d.prop, d.value]));
  const lecture = { mention: .75, note: .8125, label: .9375, texte: 1.0625, bouton: 1.0625 };
  for (const [k, r] of Object.entries(lecture)) assert.equal(tok['--ob-fs-' + k], `calc(${String(r).replace(/^0/, '')} * var(--ob-u))`, k + ' : sans plafond');
  const titres = { t3: [1.25, 30], t2: [1.5, 36], t1: [2, 44], chiffre: [1.5, 32], jx: [4, 88] };
  for (const [k, [r, cap]] of Object.entries(titres)) assert.equal(tok['--ob-fs-' + k], `min(calc(${r} * var(--ob-u)), ${cap}px)`, k + ' : plafond en px');
  assert.match(tok['--ob-fs-hero'], /^min\(clamp\(calc\(2\.25 \* var\(--ob-u\)\), 9\.6vw, calc\(2\.75 \* var\(--ob-u\)\)\), 56px\)$/);
  /* Plancher : rien sous 0,75 u. */
  for (const [k, v] of Object.entries(tok)) { const m = /calc\(([\d.]+) \*/.exec(v); if (m) assert.ok(+m[1] >= .75, k); }
});

test('le lecteur repère les px nus et laisse passer les plafonds', () => {
  assert.equal(barePx('14px'), true);
  assert.equal(barePx('600 15px/1.3 var(--ob-texte)'), true);
  assert.equal(barePx('min(12px, 14px)'), true, 'une fonction qui ne contient que des px');
  assert.equal(barePx('min(calc(2 * var(--ob-u)), 44px)'), false);
  assert.equal(barePx('calc(.75 * var(--ob-u))'), false);
  assert.equal(barePx('600 var(--ob-fs-label)/var(--ob-lh-label) var(--ob-texte)'), false);
  assert.equal(barePx('min(clamp(calc(2.25 * var(--ob-u)), 9.6vw, calc(2.75 * var(--ob-u))), 56px)'), false);
  assert.equal(barePx('1.0625rem'), false);
});
