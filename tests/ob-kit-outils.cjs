/* Outils communs des tests du kit (DIRECTION.md § 4, lot 0a) : charger ob-kit.js sans navigateur, lire le HTML qu'il
   rend (lecteur minimal, suffisant pour ce HTML bien formé), et mesurer une page dans Chrome sans écran quand Chrome est
   présent (sinon les tests qui en dépendent sont passés, pas échoués). */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ob-kit.js dans un contexte neuf. opts.lang : 'fr' | 'en' | 'es' ; opts.maintenant : horloge figée ; opts.document : faux DOM ;
   opts.fenetre : propriétés de window à simuler. */
function chargerKit(opts = {}) {
  const ctx = { console, Intl, Date, Math, JSON, Object, Array, String, Number, RegExp, isFinite, parseFloat };
  ctx.window = ctx;
  if (opts.lang) ctx.OB_I18N = { lang: opts.lang };
  if (opts.obT) ctx.obT = opts.obT;
  if (opts.fenetre) Object.assign(ctx, opts.fenetre); /* API de window à simuler (IntersectionObserver…) */
  if (opts.document) { ctx.document = opts.document; ctx.getComputedStyle = opts.getComputedStyle || (() => ({ fontSize: '16px' })); ctx.CSS = { supports: () => false }; }
  vm.createContext(ctx);
  vm.runInContext(read('ob-kit.js'), ctx, { filename: 'ob-kit.js' });
  const K = ctx.OBKit;
  if (opts.maintenant) K.maintenant = () => opts.maintenant;
  return K;
}

/* ---------- Lecteur HTML minimal ---------- */
const VIDES = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'wbr', 'area', 'col', 'embed', 'param', 'track', 'base']);
function attributs(s) {
  const a = {};
  for (const m of s.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return a;
}
function arbre(html) {
  const racine = { tag: '#racine', attrs: {}, classes: [], enfants: [], parent: null, texte: '' };
  let cur = racine;
  const src = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  for (const m of src.matchAll(/<\/?([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g)) {
    if (m[3] != null) { cur.enfants.push({ tag: '#texte', texte: m[3], parent: cur, enfants: [], attrs: {}, classes: [] }); continue; }
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') {
      let n = cur;
      while (n && n.tag !== tag) n = n.parent;
      if (n) cur = n.parent || racine;
      continue;
    }
    const attrs = attributs(m[2] || '');
    const el = { tag, attrs, classes: (attrs.class || '').split(/\s+/).filter(Boolean), enfants: [], parent: cur };
    cur.enfants.push(el);
    if (!VIDES.has(tag) && !/\/\s*$/.test(m[2] || '')) cur = el;
  }
  return racine;
}
function tous(n, f, out = []) { for (const e of n.enfants) { if (e.tag !== '#texte' && f(e)) out.push(e); tous(e, f, out); } return out; }
const a = (e, c) => e.classes.includes(c);
function texteDe(n) { return n.tag === '#texte' ? n.texte : n.enfants.map(texteDe).join(''); }

/* ---------- Chrome sans écran ---------- */
function chromePath() {
  return [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .filter(Boolean).find(p => fs.existsSync(p)) || null;
}
/* Ouvre une adresse (file:// ou http) et rend le DOM final. Aucun réseau : uniquement des fichiers du dépôt. */
function domChrome(url, { largeur = 500, hauteur = 900, budget = 9000 } = {}) {
  const chrome = chromePath();
  if (!chrome) return null;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-kit-test-'));
  try {
    const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${profil}`,
      `--window-size=${largeur},${hauteur}`, `--virtual-time-budget=${budget}`, '--dump-dom', url], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
    return r.status === 0 ? r.stdout : null;
  } finally { try { fs.rmSync(profil, { recursive: true, force: true }); } catch (_) { /* profil occupé */ } }
}
function urlFichier(rel) { return 'file://' + path.join(ROOT, rel).split(path.sep).map(encodeURIComponent).join('/'); }

module.exports = { ROOT, read, chargerKit, arbre, tous, a, texteDe, chromePath, domChrome, urlFichier };
