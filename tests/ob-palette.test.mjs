/* Palette de marque --ob-* (DIRECTION.md § 2.2 et § 2.3, lot 0a) : contrastes calculés (WCAG 2.2) à partir des valeurs
   réellement déclarées dans activity-theme.css, en mode Jour (:root), en mode Nuit (html[data-theme="nuit"]) et à
   l'intérieur d'une zone d'immersion (.ob-immersion). Texte : 4,5:1. Gros texte, bords de contrôle, graphiques : 3:1.
   Les « interdits » du § 2.3 sont vérifiés aussi : ils doivent rester sous le seuil, sinon la règle n'a plus lieu d'être
   et le document doit être corrigé. Lancer seul avec un tableau : node tests/ob-palette.test.mjs --table */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const IDS = ['surf', 'bodyboard', 'baignade', 'paddle', 'kayak', 'snorkeling', 'plongee', 'kitesurf', 'windsurf'];

const raw = fs.readFileSync(new URL('../activity-theme.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/* Sans les @media (réduire la transparence, contraste accru) : on vérifie les valeurs de base. */
const css = raw.replace(/@media\s*\([^)]*\)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
const decls = body => Object.fromEntries([...body.matchAll(/(--(?:ob|t)-[\w-]+)\s*:\s*([^;}]+)/g)].map(m => [m[1], m[2].trim().toLowerCase()]));
const ROOT = Object.assign({}, ...[...css.matchAll(/(?:^|\n):root\s*\{([^}]*)\}/g)].map(m => decls(m[1])));
const DARK_BODY = (css.match(/html\[data-theme="nuit"\],\.ob-immersion\s*\{([^}]*)\}/) || [])[1];
const DARK = DARK_BODY ? decls(DARK_BODY) : null;
const own = id => decls((css.match(new RegExp(`html\\[data-act="${id}"\\][^{]*\\{([^}]*)\\}`)) || [, ''])[1]);

/* Couleurs : hex opaque, color-mix(in srgb, X p%, transparent) (gardé avec son alpha), var(). */
function resolver(map) {
  const get = (v, n = 0) => {
    if (n > 8) throw Error('var() en boucle : ' + v);
    v = String(v).trim();
    let m;
    if ((m = /^var\((--[\w-]+)\)$/.exec(v))) { assert.ok(m[1] in map, 'jeton non déclaré : ' + m[1]); return get(map[m[1]], n + 1); }
    if ((m = /^#([0-9a-f]{6})$/i.exec(v))) return { rgb: [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)), a: 1 };
    if ((m = /^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%\s*,\s*transparent\s*\)$/.exec(v))) { const c = get(m[1], n + 1); return { rgb: c.rgb, a: c.a * +m[2] / 100 }; }
    throw Error('couleur non comprise : ' + v);
  };
  return k => (k.startsWith('--') ? get(map[k] === undefined ? (assert.fail('jeton absent : ' + k)) : `var(${k})`) : get(k));
}
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = rgb => { const [r, g, b] = rgb.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/* Couleur translucide posée sur un fond opaque. */
const over = (c, bg) => (c.a >= 1 ? c.rgb : c.rgb.map((v, i) => v * c.a + bg.rgb[i] * (1 - c.a)));
export function ratio(fg, bg) {
  const b = over(bg, { rgb: [255, 255, 255], a: 1 }), f = over(fg, { rgb: b, a: 1 });
  const x = lum(f), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const JOUR = ROOT;
const NUIT = DARK ? { ...ROOT, ...DARK } : ROOT;

/* [libellé, texte, fond, minimum]. Fond « voile80 » et « verre » : posés sur une image entièrement blanche (pire cas). */
const PAIRS_JOUR = [
  ['encre / fond', '--ob-encre', '--ob-fond', 4.5], ['encre / carte', '--ob-encre', '--ob-carte', 4.5], ['encre / carte-2', '--ob-encre', '--ob-carte-2', 4.5],
  ['encre-2 / fond', '--ob-encre-2', '--ob-fond', 4.5], ['encre-2 / carte', '--ob-encre-2', '--ob-carte', 4.5], ['encre-2 / carte-2', '--ob-encre-2', '--ob-carte-2', 4.5],
  ['lagon-texte / fond', '--ob-lagon-texte', '--ob-fond', 4.5], ['lagon-texte / carte', '--ob-lagon-texte', '--ob-carte', 4.5], ['lagon-texte / carte-2', '--ob-lagon-texte', '--ob-carte-2', 4.5],
  ['blanc / lagon-texte (pastille active)', '#ffffff', '--ob-lagon-texte', 4.5],
  ['corail-texte / fond', '--ob-corail-texte', '--ob-fond', 4.5], ['sur-corail / corail (bouton principal)', '--ob-sur-corail', '--ob-corail', 4.5],
  ['corail / fond (bord, picto)', '--ob-corail', '--ob-fond', 3],
  ['soleil-texte / fond', '--ob-soleil-texte', '--ob-fond', 4.5], ['soleil-texte / carte', '--ob-soleil-texte', '--ob-carte', 4.5],
  ['encre / soleil (« Possible »)', '--ob-encre', '--ob-soleil', 4.5],
  ['danger / fond', '--ob-danger', '--ob-fond', 4.5], ['danger / carte', '--ob-danger', '--ob-carte', 4.5], ['danger / carte-2 (jauge, plein contre vide)', '--ob-danger', '--ob-carte-2', 4.5],
  ['blanc / danger (urgence)', '#ffffff', '--ob-danger', 4.5], ['ok / fond', '--ob-ok', '--ob-fond', 4.5], ['blanc / ok (« Bon »)', '#ffffff', '--ob-ok', 4.5],
  ['ligne / fond', '--ob-ligne', '--ob-fond', 3], ['ligne / carte', '--ob-ligne', '--ob-carte', 3],
  ['ligne-teinte / carte-2', '--ob-ligne-teinte', '--ob-carte-2', 3], ['ligne-teinte / fond', '--ob-ligne-teinte', '--ob-fond', 3], ['ligne-teinte / carte', '--ob-ligne-teinte', '--ob-carte', 3],
  ['danger-vif / fond (liseré)', '--ob-danger-vif', '--ob-fond', 3], ['danger-vif / carte (liseré)', '--ob-danger-vif', '--ob-carte', 3],
  ['blanc / corail foncé', '#ffffff', '--ob-corail-fonce', 4.5], ['blanc / corail foncé 2', '#ffffff', '--ob-corail-fonce-2', 4.5],
  ['sable / corail foncé (sous-titre)', '--ob-sable', '--ob-corail-fonce', 4.5], ['sable / corail foncé 2', '--ob-sable', '--ob-corail-fonce-2', 4.5],
  ['sable / voile 80 % sur blanc', '--ob-sable', 'voile80', 4.5], ['soleil / voile 80 % sur blanc (kicker)', '--ob-soleil', 'voile80', 4.5],
  ['sable / verre sur blanc', '--ob-sable', '--ob-verre', 4.5],
  ['sport / fond (accent du sport)', '--ob-sport', '--ob-fond', 4.5]
];
const PAIRS_NUIT = [
  ['encre / fond', '--ob-encre', '--ob-fond', 4.5], ['encre / carte', '--ob-encre', '--ob-carte', 4.5], ['encre / carte-2', '--ob-encre', '--ob-carte-2', 4.5],
  ['encre-2 / fond', '--ob-encre-2', '--ob-fond', 4.5], ['encre-2 / carte', '--ob-encre-2', '--ob-carte', 4.5], ['encre-2 / carte-2', '--ob-encre-2', '--ob-carte-2', 4.5],
  ['lagon-texte / fond', '--ob-lagon-texte', '--ob-fond', 4.5], ['lagon-texte / carte', '--ob-lagon-texte', '--ob-carte', 4.5],
  ['nuit / lagon (pastille active pleine)', '--ob-nuit', '--ob-lagon', 4.5], ['lagon / carte-2 (graphique)', '--ob-lagon', '--ob-carte-2', 3],
  ['corail-texte / fond', '--ob-corail-texte', '--ob-fond', 4.5], ['corail-texte / carte', '--ob-corail-texte', '--ob-carte', 4.5],
  ['soleil / fond', '--ob-soleil', '--ob-fond', 4.5], ['soleil / carte', '--ob-soleil', '--ob-carte', 4.5], ['soleil / carte-2', '--ob-soleil', '--ob-carte-2', 4.5],
  ['soleil-texte / fond', '--ob-soleil-texte', '--ob-fond', 4.5],
  ['danger / fond', '--ob-danger', '--ob-fond', 4.5], ['danger / carte', '--ob-danger', '--ob-carte', 4.5], ['danger / carte-2 (jauge)', '--ob-danger', '--ob-carte-2', 3],
  ['ok / carte', '--ob-ok', '--ob-carte', 4.5], ['nuit / ok (« Bon »)', '--ob-nuit', '--ob-ok', 4.5], ['nuit / soleil', '--ob-nuit', '--ob-soleil', 4.5], ['nuit / sable (bouton clair)', '--ob-nuit', '--ob-sable', 4.5],
  ['ligne / fond', '--ob-ligne', '--ob-fond', 3], ['ligne / carte', '--ob-ligne', '--ob-carte', 3], ['ligne / carte-2', '--ob-ligne', '--ob-carte-2', 3],
  ['ligne-teinte / carte-2', '--ob-ligne-teinte', '--ob-carte-2', 3],
  ['corail / carte (anneau de l’onglet actif)', '--ob-corail', '--ob-carte', 3],
  ['sport / carte (accent en immersion)', '--ob-sport', '--ob-carte', 3],
  /* Les alias --t-* suivent : un ancien composant posé dans une zone d'immersion reste lisible. */
  ['t-ink / t-page', '--t-ink', '--t-page', 4.5], ['t-ink2 / t-card', '--t-ink2', '--t-card', 4.5], ['t-ink / t-tint', '--t-ink', '--t-tint', 4.5]
];
/* Interdits écrits au § 2.3 : ils restent sous le seuil (sinon la règle est caduque). */
const FORBIDDEN = [
  [JOUR, 'lagon / fond jour (jamais du texte)', '--ob-lagon', '--ob-fond', 4.5],
  [JOUR, 'blanc / corail vif (jamais du texte)', '#ffffff', '--ob-corail', 4.5],
  [JOUR, 'sable / corail vif (jamais du texte)', '--ob-sable', '--ob-corail', 4.5],
  [JOUR, 'danger-vif / fond (jamais du texte)', '--ob-danger-vif', '--ob-fond', 4.5],
  [JOUR, 'soleil / verre (sur le verre, le texte est sable)', '--ob-soleil', '--ob-verre', 4.5],
  [JOUR, 'ligne / carte-2 (utiliser ligne-teinte)', '--ob-ligne', '--ob-carte-2', 3],
  [NUIT, 'danger-vif / carte nuit', '--ob-danger-vif', '--ob-carte', 3],
  [NUIT, 'corail-texte / carte-2 nuit', '--ob-corail-texte', '--ob-carte-2', 4.5],
  [JOUR, 'lagon-texte de jour posé sur la nuit (d’où .ob-immersion)', '--ob-lagon-texte', '--ob-nuit', 4.5]
];

function rows(map, pairs, extra = {}) {
  const m = { ...map, ...extra }, c = resolver(m);
  const voile80 = { rgb: c('--ob-voile').rgb, a: .8 };
  const col = k => (k === 'voile80' ? voile80 : c(k));
  return pairs.map(([label, fg, bg, min]) => ({ label, ratio: ratio(col(fg), col(bg)), min }));
}
const fail = list => list.filter(r => r.ratio < r.min).map(r => `${r.label} = ${r.ratio.toFixed(2)} < ${r.min}`);

test('les blocs existent : jetons --ob-* dans :root, bloc sombre html[data-theme="nuit"],.ob-immersion', () => {
  assert.ok(ROOT['--ob-fond'] && ROOT['--ob-nuit'], 'jetons --ob-* absents de :root');
  assert.ok(DARK, 'bloc sombre introuvable');
});

test('mode Jour : les couples du § 2.3 atteignent leur seuil', () => {
  assert.deepEqual(fail(rows(JOUR, PAIRS_JOUR)), []);
});

test('mode Nuit au large : les couples du § 2.3 atteignent leur seuil', () => {
  assert.deepEqual(fail(rows(NUIT, PAIRS_NUIT)), []);
});

test('à l’intérieur de .ob-immersion (sur une page de jour) : mêmes couples que la nuit, accent du sport compris', () => {
  /* Une zone d'immersion hérite des jetons fixes de la page de jour et applique le bloc sombre. */
  assert.deepEqual(fail(rows({ ...JOUR, ...DARK }, PAIRS_NUIT)), []);
  assert.equal(DARK['--ob-sport'], 'var(--ob-sport-nuit)');
});

test('accent de chaque sport : 4,5:1 sur le fond de jour, 3:1 sur nuit-2 en immersion (plongée corrigée en #5AA9E6)', () => {
  const bad = [];
  for (const id of IDS) {
    const pal = { ...ROOT, ...own(id) };
    for (const r of rows(pal, [['sport jour / fond', '--ob-sport', '--ob-fond', 4.5]])) if (r.ratio < r.min) bad.push(`${id} ${r.label} ${r.ratio.toFixed(2)}`);
    for (const r of rows({ ...pal, ...DARK }, [['sport nuit / carte (nuit-2)', '--ob-sport', '--ob-carte', 3], ['sport nuit / fond (nuit)', '--ob-sport', '--ob-fond', 3]]))
      if (r.ratio < r.min) bad.push(`${id} ${r.label} ${r.ratio.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
  assert.equal(own('plongee')['--ob-sport-nuit'], '#5aa9e6');
});

test('interdits du § 2.3 : toujours sous le seuil (la règle d’usage reste nécessaire)', () => {
  const ok = FORBIDDEN.filter(([map, label, fg, bg, min]) => rows(map, [[label, fg, bg, min]])[0].ratio >= min).map(f => f[1]);
  assert.deepEqual(ok, []);
});

test('valeurs de la table du § 2.2 (jour et nuit)', () => {
  const J = { '--ob-fond': '#fef9eb', '--ob-carte': '#fffdf7', '--ob-carte-2': '#fcebcb', '--ob-encre': '#10262e', '--ob-encre-2': '#4a5a5f', '--ob-ligne': '#7c928f',
    '--ob-ligne-teinte': '#66807c', '--ob-lagon-texte': '#0a6f6a', '--ob-corail-texte': '#b93a14', '--ob-soleil-texte': '#8a5300', '--ob-danger': '#b42318', '--ob-ok': '#17693a',
    '--ob-nuit': '#07242b', '--ob-nuit-2': '#0d3a44', '--ob-nuit-3': '#14505c', '--ob-sable': '#fff1dc', '--ob-lagon': '#22bdb0', '--ob-corail': '#f2542d',
    '--ob-sur-corail': '#1b1410', '--ob-soleil': '#ffc24b', '--ob-danger-vif': '#e5383b', '--ob-voile': '#04141b', '--ob-corail-fonce': '#c24019', '--ob-corail-fonce-2': '#b93a14' };
  const N = { '--ob-fond': '#07242b', '--ob-carte': '#0d3a44', '--ob-carte-2': '#14505c', '--ob-encre': '#fff1dc', '--ob-encre-2': '#a9c2c4', '--ob-ligne': '#7fa9b1',
    '--ob-ligne-teinte': '#7fa9b1', '--ob-lagon-texte': '#22bdb0', '--ob-corail-texte': '#ff8a66', '--ob-soleil-texte': '#ffc24b', '--ob-danger': '#ff7a7c', '--ob-ok': '#6fd39a' };
  for (const [k, v] of Object.entries(J)) assert.equal(ROOT[k], v, 'jour ' + k);
  for (const [k, v] of Object.entries(N)) assert.equal(DARK[k], v, 'nuit ' + k);
  assert.match(ROOT['--ob-verre'], /^color-mix\(in srgb,var\(--ob-voile\) 66%,transparent\)$/, 'verre à 66 %, jamais moins');
});

if (process.argv.includes('--table')) {
  for (const [nom, map, pairs] of [['jour', JOUR, PAIRS_JOUR], ['nuit', NUIT, PAIRS_NUIT], ['immersion', { ...JOUR, ...DARK }, PAIRS_NUIT]]) {
    console.log(`\n| ${nom} | ratio | min |\n|---|---|---|`);
    for (const r of rows(map, pairs)) console.log(`| ${r.label} | ${r.ratio.toFixed(2)} | ${r.min} |`);
  }
}
