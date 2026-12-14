const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
/* 14 déc. 2026 : motion-plus.css redéclarait `scroll-timeline` sur #screenWrap avec son seul nom (--mp-page) et
   effaçait celui de polish.css (--ob-wrap). L'animation qui en dépend (dérive de la photo d'en-tête) n'avait plus de
   ligne de temps : avec `both`, elle restait sur sa dernière image et la photo de chaque fiche descendait de 252 px.
   Règle : toute ligne de temps nommée utilisée par une animation est déclarée, et un élément qui en porte plusieurs
   les déclare toutes dans chaque règle qui le vise. */
const files = fs.readdirSync(root).filter(f => f.endsWith('.css'));
const css = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]));
const all = Object.values(css).join('\n');

test('défilement : chaque ligne de temps nommée utilisée par une animation est déclarée', () => {
  const used = new Set([...all.matchAll(/animation-timeline:\s*(--[\w-]+)/g)].map(m => m[1]));
  const declared = new Set();
  for (const m of all.matchAll(/(?:scroll|view)-timeline(?:-name)?:\s*([^;}]+)/g)) for (const n of m[1].matchAll(/--[\w-]+/g)) declared.add(n[0]);
  assert.ok(used.size >= 4, 'des animations liées au défilement existent');
  for (const n of used) assert.ok(declared.has(n), `${n} est utilisée mais jamais déclarée`);
});

test('défilement : #screenWrap garde tous ses noms dans chaque règle qui le nomme', () => {
  const names = new Set(), rules = [];
  for (const [f, s] of Object.entries(css)) for (const m of s.matchAll(/#screenWrap\s*\{[^}]*?scroll-timeline:\s*([^;}]+)/g)) {
    const list = [...m[1].matchAll(/--[\w-]+/g)].map(x => x[0]);
    list.forEach(n => names.add(n)); rules.push({ f, list });
  }
  assert.ok(names.has('--ob-wrap') && names.has('--mp-page'));
  /* La règle la plus spécifique l'emporte en entier : elle doit porter tous les noms. */
  const last = rules.find(r => r.f === 'motion-plus.css');
  assert.ok(last, 'motion-plus.css nomme le défilement');
  for (const n of names) assert.ok(last.list.includes(n), `motion-plus.css efface ${n}`);
});

test('défilement : la photo d’en-tête de la fiche dérive sur --ob-wrap', () => {
  assert.match(css['polish.css'], /#dHeroPhoto\{animation:ob-hero-drift linear both;animation-timeline:--ob-wrap;animation-range:0px 900px\}/);
});
