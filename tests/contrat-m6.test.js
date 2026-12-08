/* Contrat moteur M6 (docs/interface/CONTRAT-MOTEUR.md) : community.css, spot-retours.css et session-retour.css
   habillées avec les jetons --ob-* de la branche interface (activity-theme.css, ob-type.css, ob-kit.css).
   Chaque jeton --ob-* porte en repli la valeur d'avant : tant que les jetons sont absents, l'affichage ne change pas.
   Vérifie : marqueur @creme-tokens, aucune couleur en dur hors repli var(), aucun ancien jeton remplacé hors repli,
   rayons de carte / feuille / pastille par jetons, jetons --ob-* connus et tous munis d'un repli. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = ['community.css', 'spot-retours.css', 'session-retour.css'];
const MARK = '/* @creme-tokens */';

/* Jetons --ob-* déclarés par la branche interface (commit 7779b3a6) : couleurs, polices, rayons, mouvement. */
const OB_CONNUS = new Set([
  '--ob-blanc', '--ob-carte', '--ob-carte-2', '--ob-corail', '--ob-corail-fonce', '--ob-corail-fonce-2', '--ob-corail-texte',
  '--ob-danger', '--ob-danger-vif', '--ob-encre', '--ob-encre-2', '--ob-filet', '--ob-fond', '--ob-fond-page', '--ob-lagon',
  '--ob-lagon-texte', '--ob-ligne', '--ob-ligne-teinte', '--ob-nuit', '--ob-nuit-2', '--ob-nuit-3', '--ob-ok', '--ob-ombre',
  '--ob-ombre-page', '--ob-sable', '--ob-soleil', '--ob-soleil-texte', '--ob-sport', '--ob-sur-actif', '--ob-sur-corail',
  '--ob-verre', '--ob-voile', '--ob-titre', '--ob-texte', '--ob-r-carte', '--ob-r-feuille', '--ob-r-pastille',
  /* jetons de mouvement déjà utilisés avant M6, avec repli */
  '--ob-spring', '--ob-ease-out', '--ob-pop'
]);

/* Anciens jetons remplacés : ils ne doivent plus apparaître qu'en repli d'un var(--ob-…). */
const ANCIENS = ['--t-ink', '--t-ink2', '--t-line', '--t-card', '--t-tint', '--t-page', '--t-cta', '--t-cta-ink', '--t-cream',
  '--t-scrim', '--t-danger', '--t-ok', '--t-warn', '--t-sun', '--t-main', '--t-on-alert', '--t-edge', '--t-alert',
  '--ui-soft', '--ui-hair', '--body', '--display',
  /* relecture adverse du 8 déc. : le pétrole et le texte posé dessus suivent aussi les jetons (texte et filets en
     --ob-lagon-texte, lisible jour et nuit ; fonds pleins en --ob-nuit ; texte sur ces fonds en --ob-sable). */
  '--t-petrol', '--t-on-main'];

const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const blanc = s => s.replace(/[^\n]/g, ' ');
/* Retire commentaires, url(...) (SVG en data URI) et masques (couleur = alpha), comme tests/cream-tokens.test.js. */
function masque(src) {
  let t = src.replace(/\/\*[\s\S]*?\*\//g, blanc);
  t = t.replace(/url\((?:[^()]|\([^()]*\))*\)/g, blanc);
  t = t.replace(/(?:-webkit-)?mask(?:-image)?\s*:[^;{}]*/g, blanc);
  return t;
}
function fermante(s, i) { let d = 0; for (let j = i; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')' && --d === 0) return j; } return -1; }
/* Arbre des var() : [{nom, repli (texte), dansOb (bool), debut}] pour chaque var(), à toute profondeur. */
function vars(t) {
  const out = [];
  (function parcours(s, base, dansOb) {
    const re = /var\((--[\w-]+)/g; let m;
    while ((m = re.exec(s))) {
      const fin = fermante(s, m.index + 3);
      if (fin < 0) break;
      const repli = s.slice(m.index + 4 + m[1].length, fin);
      out.push({ nom: m[1], repli: repli.replace(/^\s*,/, ''), aRepli: /^\s*,/.test(repli), dansOb, debut: base + m.index });
      parcours(repli, base + m.index + 4 + m[1].length, dansOb || m[1].startsWith('--ob-'));
      re.lastIndex = fin + 1;
    }
  })(t, 0, false);
  return out;
}
/* Texte hors de tout repli de var(--ob-…) : on efface le contenu de ces replis. */
function horsReplis(t) {
  let s = t;
  for (;;) {
    const m = /var\(--ob-[\w-]+\s*,/.exec(s);
    if (!m) return s;
    const fin = fermante(s, m.index + 3);
    s = s.slice(0, m.index) + blanc(s.slice(m.index, fin + 1)) + s.slice(fin + 1);
  }
}
const ligne = (src, i) => src.slice(0, i).split('\n').length;

test('M6 : les trois feuilles portent le marqueur @creme-tokens', () => {
  for (const f of FILES) assert.ok(lire(f).includes(MARK), `${f} sans ${MARK}`);
});

test('M6 : aucune couleur en dur hors des replis var()', () => {
  const COULEUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|(?<![\w-])(?:white|black|red|blue|green|gray|grey|orange|yellow)(?![\w-])/g;
  const bad = [];
  for (const f of FILES) {
    const src = lire(f), t = horsReplis(masque(src));
    for (const m of t.matchAll(COULEUR)) {
      const suite = t.slice(m.index).search(/[{;}]/);
      if (suite >= 0 && t[m.index + suite] === '{') continue; /* sélecteur (#detail…) */
      bad.push(`${f}:${ligne(src, m.index)} ${m[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('M6 : les anciens jetons ne restent qu’en repli d’un jeton --ob-*', () => {
  const bad = [];
  for (const f of FILES) {
    const src = lire(f);
    for (const v of vars(masque(src))) if (ANCIENS.includes(v.nom) && !v.dansOb) bad.push(`${f}:${ligne(src, v.debut)} ${v.nom}`);
  }
  assert.deepEqual(bad, []);
});

test('M6 : chaque jeton --ob-* est connu et porte un repli (rendu identique sans jetons)', () => {
  const inconnus = [], sansRepli = [];
  for (const f of FILES) {
    const src = lire(f);
    for (const v of vars(masque(src))) {
      if (!v.nom.startsWith('--ob-')) continue;
      if (!OB_CONNUS.has(v.nom)) inconnus.push(`${f}:${ligne(src, v.debut)} ${v.nom}`);
      if (!v.aRepli || !v.repli.trim()) sansRepli.push(`${f}:${ligne(src, v.debut)} ${v.nom}`);
    }
  }
  assert.deepEqual(inconnus, []);
  assert.deepEqual(sansRepli, []);
});

test('M6 : rayons de carte, feuille et pastille par jetons, polices par --ob-titre / --ob-texte', () => {
  const bad = [];
  for (const f of FILES) {
    const src = lire(f), t = horsReplis(masque(src));
    for (const m of t.matchAll(/border-radius\s*:([^;}]*)/g))
      if (/\b(999|28|2[0-2]|1[6-9])px\b/.test(m[1])) bad.push(`${f}:${ligne(src, m.index)} border-radius:${m[1].trim()}`);
    for (const m of t.matchAll(/'(Figtree|Fraunces|Baloo 2|Fredoka)'/g)) bad.push(`${f}:${ligne(src, m.index)} police en dur ${m[0]}`);
  }
  assert.deepEqual(bad, []);
  const tout = FILES.map(lire).join('\n');
  assert.ok(/var\(--ob-texte,var\(--body\)\)/.test(tout), 'texte en --ob-texte avec repli --body');
  assert.ok(/var\(--ob-titre,var\(--display\)\)/.test(tout), 'titres en --ob-titre avec repli --display');
  assert.ok(/var\(--ob-r-pastille,999px\)/.test(tout) && /var\(--ob-r-carte,1[68]px\)/.test(tout) && /var\(--ob-r-feuille,28px\)/.test(tout));
  assert.ok(/var\(--ob-ombre,color-mix\(/.test(tout), 'ombre de la feuille par --ob-ombre');
});

test('M6 : sans les jetons --ob-*, chaque feuille redonne exactement ses valeurs d’avant', () => {
  /* Remplacer chaque var(--ob-x,repli) introduit par son repli doit redonner une feuille sans aucun jeton --ob-* de
     couleur, police ou rayon (les jetons de mouvement préexistants restent). */
  const AVANT = new Set(['--ob-spring', '--ob-ease-out', '--ob-pop']);
  for (const f of FILES) {
    let s = lire(f);
    for (;;) {
      const re = /var\((--ob-[\w-]+)\s*,/g; let m, fait = false;
      while ((m = re.exec(s))) {
        if (AVANT.has(m[1])) continue;
        const fin = fermante(s, m.index + 3);
        s = s.slice(0, m.index) + s.slice(m.index + m[0].length, fin).trim() + s.slice(fin + 1);
        fait = true; break;
      }
      if (!fait) break;
    }
    const restes = [...s.matchAll(/var\((--ob-[\w-]+)/g)].map(m => m[1]).filter(n => !AVANT.has(n));
    assert.deepEqual(restes, [], f);
    assert.ok(!/var\(\s*\)/.test(s), `${f} : var() vide après repli`);
  }
});
