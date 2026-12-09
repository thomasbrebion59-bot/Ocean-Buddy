/* Thème crème : garde-fou des couleurs codées en dur.
   Règle : dans les CSS d'interface, aucune valeur hex, rgb(a)( ou hsl(a)( hors fichiers de jetons (activity-theme.css).
   Flous permis : none, var(--as-blur) et les jetons var(--ob-flou-*) déclarés dans activity-theme.css (lot Ambiance).
   Ne comptent pas : commentaires, url(...) (SVG en data URI), propriétés mask / -webkit-mask (couleur = alpha),
   et les blocs /* @creme-exception <étiquette> *\/ … /* @creme-exception-end *\/ dont l'étiquette figure dans EXCEPTIONS.
   Migration fichier par fichier : un fichier est vérifié dès qu'il porte le marqueur /* @creme-tokens *\/ (posé par
   le groupe qui l'a migré). Le test « tous les CSS d’interface migrés » est actif ; native-glass.css est exempté (MARK_EXEMPT). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
/* Fichier de jetons : activity-theme.css (app). */
const TOKEN_FILES = new Set(['activity-theme.css']);
/* Exceptions autorisées : étiquette → fichiers où elle peut apparaître, et justification. */
const EXCEPTIONS = {
  'tb-medaille': { files: ['badges.css'], why: 'Médailles et trophées : dégradés métalliques (or, argent, bronze, irisé) = emblèmes, pas interface.' },
  'surf-avatar': { files: ['surf.css'], why: 'Avatars de secours du Jeu (peau, combinaison) : illustration.' },
  'jeu-scene': { files: ['surf-tab.css', 'surf.css'], why: 'Ciel et vagues de la carte du Jeu et fond de la scène : la scène de mer garde ses couleurs.' },
  'voyage-scene': { files: ['spot-voyage.css'], why: 'Cartes et scènes illustrées du voyage dans le spot (.vx-*) : illustration.' },
  'donnees': { files: ['spot-data.css', 'spot-immersion.css'], why: 'Couleurs de données (eau/air, échelles ordinales, schémas) vérifiées daltonisme : pas des couleurs de thème.' },
  'ambiance-masquee': { files: ['base.css'], why: 'Calque .ambiance : masqué par design.css (display:none!important), illustration jamais affichée ; non supprimé faute de preuve d’absence sur tous les écrans.' }
};
/* Fichiers exemptés du marqueur (interdits au chantier) : aucune couleur ni flou codé en dur, vérifié par le test. */
const MARK_EXEMPT = { 'native-glass.css': 'Verre natif : fichier interdit au chantier crème (cahier §2 r.2) ; sans aucune couleur codée en dur, vérifié par le test.' };
const MARK = '/* @creme-tokens */';
const COLOR = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{4}\b|#[0-9a-fA-F]{3}\b|\brgba?\(|\bhsla?\(/g;

function uiCss() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const linked = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+\.css)/g)].map(m => m[1]);
  return [...new Set(linked)].filter(f => !TOKEN_FILES.has(f) && fs.existsSync(path.join(ROOT, f)));
}
function blank(s) { return s.replace(/[^\n]/g, ' '); }
function masked(src) {
  let t = src.replace(/\/\*\s*@creme-exception\s+[\w-]+\s*\*\/[\s\S]*?\/\*\s*@creme-exception-end\s*\*\//g, blank);
  t = t.replace(/\/\*[\s\S]*?\*\//g, blank);
  t = t.replace(/url\((?:[^()]|\([^()]*\))*\)/g, blank);
  t = t.replace(/(?:-webkit-)?mask(?:-image)?\s*:[^;{}]*/g, blank);
  return t;
}
function offenders(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), t = masked(src), out = [];
  for (const m of t.matchAll(COLOR)) {
    /* Sélecteur (#feed, :not(#bad)…) : le prochain séparateur est « { » ; une déclaration finit par « ; » ou « } ». */
    const next = t.slice(m.index).search(/[{;}]/);
    if (next >= 0 && t[m.index + next] === '{') continue;
    out.push(`${file}:${src.slice(0, m.index).split('\n').length} ${m[0]}`);
  }
  for (const m of t.matchAll(/backdrop-filter\s*:\s*([^;}]+)/g)) if (!/^\s*(none|var\(--as-blur\)|var\(--ob-flou-[\w-]+\))\s*(!important)?\s*$/.test(m[1])) out.push(`${file}:${src.slice(0, m.index).split('\n').length} backdrop-filter:${m[1].trim()}`);
  return out;
}

test('fichiers migrés (@creme-tokens) : aucune couleur codée en dur ni flou de verre', () => {
  const bad = uiCss().filter(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes(MARK)).flatMap(offenders);
  assert.deepEqual(bad, []);
});

test('exceptions : étiquettes connues, dans les bons fichiers, blocs fermés', () => {
  const bad = [];
  for (const f of uiCss()) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const opens = [...src.matchAll(/@creme-exception\s+([\w-]+)/g)], ends = (src.match(/@creme-exception-end/g) || []).length;
    if (opens.length !== ends) bad.push(`${f} : ${opens.length} ouverture(s), ${ends} fermeture(s)`);
    for (const m of opens) { const e = EXCEPTIONS[m[1]]; if (!e) bad.push(`${f} : étiquette inconnue ${m[1]}`); else if (!e.files.includes(f)) bad.push(`${f} : ${m[1]} non autorisée ici`); }
  }
  assert.deepEqual(bad, []);
});

test('le fichier de jetons déclare les jetons crème utilisés par les CSS', () => {
  const css = fs.readFileSync(path.join(ROOT, 'activity-theme.css'), 'utf8');
  const root = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map(m => m[1]).join(';');
  const declared = new Set([...root.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  /* Variables locales non colorées, déclarées dans leur propre fichier (pas des jetons de couleur). */
  const LOCAL_OK = { '--t-icon-rot': 'angle de hue-rotate des pictogrammes par activité (spot-immersion.css)' };
  const used = new Set();
  for (const f of uiCss()) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/var\((--(?:t|g|a|k)-[\w-]+)/g)) used.add(m[1]);
  const missing = [...used].filter(v => !declared.has(v) && !(v in LOCAL_OK));
  assert.deepEqual(missing, [], 'jetons utilisés mais absents de :root dans activity-theme.css');
});

test('fichiers exemptés du marqueur : aucune couleur codée en dur ni flou', () => {
  const linked = uiCss();
  const stale = Object.keys(MARK_EXEMPT).filter(f => !linked.includes(f));
  assert.deepEqual(stale, [], 'exemption périmée : fichier absent de index.html');
  const bad = uiCss().filter(f => f in MARK_EXEMPT).flatMap(offenders);
  assert.deepEqual(bad, []);
});

test('tous les CSS d’interface sont migrés vers les jetons crème', () => {
  const left = uiCss().filter(f => !(f in MARK_EXEMPT)).filter(f => !fs.readFileSync(path.join(ROOT, f), 'utf8').includes(MARK));
  assert.deepEqual(left, []);
});

/* ---------- Palette de marque --ob-* (DIRECTION.md § 2.2, lot 0a) ---------- */
const OB_FIXES = ['--ob-nuit', '--ob-nuit-2', '--ob-nuit-3', '--ob-sable', '--ob-lagon', '--ob-corail', '--ob-sur-corail', '--ob-soleil',
  '--ob-danger-vif', '--ob-voile', '--ob-verre', '--ob-corail-fonce', '--ob-corail-fonce-2', '--ob-sport', '--ob-sport-nuit'];
const OB_PAGE = ['--ob-fond', '--ob-carte', '--ob-carte-2', '--ob-encre', '--ob-encre-2', '--ob-ligne', '--ob-ligne-teinte', '--ob-filet',
  '--ob-lagon-texte', '--ob-corail-texte', '--ob-soleil-texte', '--ob-danger', '--ob-ok', '--ob-ombre'];
const T_SURFACES = ['--t-page', '--t-card', '--t-ink', '--t-ink2', '--t-line', '--t-bar', '--t-tint', '--t-pill'];
function themeCss() { return fs.readFileSync(path.join(ROOT, 'activity-theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); }
function blockOf(css, selectorRe) { const m = css.match(new RegExp(selectorRe + '\\s*\\{([^}]*)\\}')); return m ? new Set([...m[1].matchAll(/(--[\w-]+)\s*:/g)].map(x => x[1])) : null; }

test('palette --ob-* : jetons fixes et jetons de page (jour) déclarés dans :root de activity-theme.css', () => {
  const css = themeCss();
  const root = new Set([...css.matchAll(/(?:^|\n):root\s*\{([^}]*)\}/g)].flatMap(m => [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map(x => x[1])));
  assert.deepEqual([...OB_FIXES, ...OB_PAGE].filter(k => !root.has(k)), []);
});

test('bloc sombre : html[data-theme="nuit"] et .ob-immersion réaffectent tous les jetons de page, l’accent du sport et les alias --t-*', () => {
  const dark = blockOf(themeCss(), 'html\\[data-theme="nuit"\\],\\.ob-immersion');
  assert.ok(dark, 'bloc html[data-theme="nuit"],.ob-immersion introuvable');
  assert.deepEqual([...OB_PAGE, '--ob-sport', ...T_SURFACES].filter(k => !dark.has(k)), []);
  assert.match(themeCss(), /\.ob-immersion\{[^}]*--ob-sport:var\(--ob-sport-nuit\)/);
});

test('mode Nuit pas activé par défaut (lot Z) : aucun script ne pose data-theme', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.doesNotMatch(src, /dataset\.theme\s*=|setAttribute\(\s*['"]data-theme['"]/, f);
  }
});

test('un jeton --ob-* de couleur utilisé par une feuille est déclaré dans activity-theme.css', () => {
  const css = themeCss();
  const declared = new Set([...css.matchAll(/(--ob-[\w-]+)\s*:/g)].map(m => m[1]));
  const used = new Set();
  for (const f of uiCss()) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/var\((--ob-[\w-]+)/g)) used.add(m[1]);
  const palette = [...used].filter(v => [...OB_FIXES, ...OB_PAGE].includes(v) || /^--ob-(nuit|sable|lagon|corail|soleil|fond|carte|encre|ligne|filet|danger|ok|ombre|voile|verre|sport)/.test(v));
  assert.deepEqual(palette.filter(v => !declared.has(v)), []);
});
