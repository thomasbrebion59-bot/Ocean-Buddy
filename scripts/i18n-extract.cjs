#!/usr/bin/env node
/*
 * Extrait les textes français affichés par l'application vers locales/source/fr.json.
 * Chaque texte devient une clé ; les expressions des gabarits `${...}` deviennent {0}, {1}…
 * Le fichier sert de source aux dictionnaires de traduction chargés par i18n.js.
 *
 *   node scripts/i18n-extract.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP_JS = new Set([
  'i18n.js', 'sw.js', 'photo-catalog.js', 'community-config.js', 'poulpy-config.js',
  'community 2.js',
  'currency-model.js', // modèle pur : taux et noms de devises, jamais traduits
  'cultures-model.js', // modèle pur : messages de validation (build-cultures) et mots de comparaison, jamais affichés
  'lecons-model.js', // leçons « Apprendre » : ses textes viennent de textes() plus bas (briefs anglais et éditeurs exclus)
]);
const HTML_FILES = ['index.html', 'support.html', 'privacy.html', 'community-rules.html', 'photos.html'];

/* ---------- Lexer : chaînes, gabarits, commentaires, expressions régulières ---------- */
function extractLiterals(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  let lastSig = '';           // dernier caractère significatif du code (pour distinguer / division et regex)
  let lastWord = '';
  const REGEX_AFTER = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
  const REGEX_KEYWORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw']);

  function readQuoted(q) {
    let s = '';
    i++;
    while (i < n && src[i] !== q) {
      if (src[i] === '\\') { s += src[i] + src[i + 1]; i += 2; continue; }
      if (src[i] === '\n') break;
      s += src[i++];
    }
    i++;
    return s;
  }

  function readTemplate() {
    // Renvoie le texte du gabarit avec {k} pour chaque ${...} ; les chaînes internes sont extraites aussi.
    let s = '';
    let k = 0;
    i++;
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i] + src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        const start = i;
        let depth = 1;
        while (i < n && depth > 0) {
          const c = src[i];
          if (c === "'" || c === '"') { out.push(unescape(readQuoted(c))); continue; }
          if (c === '`') { out.push(readTemplate()); continue; }
          if (c === '{') depth++;
          else if (c === '}') { depth--; if (depth === 0) break; }
          i++;
        }
        void start;
        i++; // saute la }
        s += '{' + (k++) + '}';
        continue;
      }
      s += src[i++];
    }
    i++;
    return unescape(s);
  }

  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === "'" || c === '"') { out.push(unescape(readQuoted(c))); lastSig = 'x'; lastWord = ''; continue; }
    if (c === '`') { out.push(readTemplate()); lastSig = 'x'; lastWord = ''; continue; }
    if (c === '/' && (REGEX_AFTER.has(lastSig) || REGEX_KEYWORDS.has(lastWord))) {
      // expression régulière littérale
      i++;
      let inClass = false;
      while (i < n) {
        const d = src[i];
        if (d === '\\') { i += 2; continue; }
        if (d === '[') inClass = true;
        else if (d === ']') inClass = false;
        else if (d === '/' && !inClass) break;
        else if (d === '\n') break;
        i++;
      }
      i++;
      while (i < n && /[a-z]/i.test(src[i])) i++;
      lastSig = 'x';
      continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    if (/[A-Za-z0-9_$]/.test(c)) {
      let w = '';
      while (i < n && /[A-Za-z0-9_$]/.test(src[i])) w += src[i++];
      lastWord = w;
      lastSig = 'x';
      continue;
    }
    lastSig = c;
    lastWord = '';
    i++;
  }
  return out;
}

function unescape(s) {
  return s
    .replace(/\\n/g, '\n').replace(/\\t/g, ' ')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\(['"`\\/])/g, '$1');
}

/* ---------- Découpage HTML et filtre « texte humain » ---------- */
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&rsquo;': '’', '&hellip;': '…', '&mdash;': '—', '&middot;': '·' };
function decodeEntities(s) {
  return s.replace(/&(amp|lt|gt|quot|#39|nbsp|rsquo|hellip|mdash|middot);/g, m => ENTITIES[m] || m)
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));
}

function segments(text) {
  const segs = [];
  // attributs traduisibles
  for (const m of text.matchAll(/\b(?:placeholder|title|aria-label|alt|data-tip)=(["'])(.*?)\1/g)) segs.push(m[2]);
  if (/<[a-z!\/][^>]*>/i.test(text)) {
    for (const part of text.split(/<[^>]*>/)) segs.push(part);
  } else {
    segs.push(text);
  }
  return segs.map(s => decodeEntities(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const LETTERS = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]/g;
const SELECTOR_TOKEN = /^(?:[>+~]|(?:[a-z*][\w-]*)?(?:[.#][\w-]+|\[[\w-]+(?:[~|^$*]?=[^\]]*)?\]|::?[\w-]+(?:\([^)]*\))?)*,?)$/;
function isHumanText(s) {
  if (s.length < 2) return false;
  if ((s.match(LETTERS) || []).length < 2) return false;
  if (/^(https?:|mailto:|data:|\.\.?\/|#[\w-]|assets\/|[\w-]+\.(js|css|png|jpe?g|webp|svg|json|html)\b)/i.test(s)) return false;
  if (/[{};]\s*$/.test(s) && /:/.test(s) && !/\{\d+\}/.test(s)) return false;          // CSS
  if (/^[\w-]+\s*:\s*[^ ]+;/.test(s)) return false;                                      // style inline
  if (/^[.#\[][\w-]/.test(s)) return false;                                               // sélecteurs
  // sélecteurs composés qui commencent par une balise (« dialog.cult-sheet[open] .cult-ix ») : que des jetons de sélecteur
  if (/[.#\[][a-z]/.test(s) && !/[A-ZÀ-ÖØ-öø-ÿŒœ’]/.test(s) && s.split(/\s+/).every(t => SELECTOR_TOKEN.test(t))) return false;
  if (/\.(jpe?g|png|webp|tiff?|svg|gif)\b/i.test(s)) return false;                         // noms de fichiers
  if (/^(CC[ -]|Public domain|GFDL|Copyrighted free use)/i.test(s)) return false;            // licences
  if (/^(var|rgba?|hsla?|calc|url|translate|scale|rotate|cubic-bezier)\(/i.test(s)) return false;
  if (/^[\w.$]+\([^)]*\)$/.test(s)) return false;                                         // appels
  if (/^[\w-]+(=|:)[\w-]/.test(s) && !/\s/.test(s)) return false;
  if (/^[a-z0-9_$-]+$/.test(s)) return false;                                            // identifiants en minuscules
  if (/^[A-Z0-9_]+$/.test(s)) return false;                                               // CONSTANTES
  if (/^[\d\s.,:%°+\-/×x]+[a-zA-Z°%]{0,3}$/.test(s)) return false;                        // mesures
  if (/^(M|L|C|Q|A|Z|m|l|c|q|a|z|h|v|H|V)[\d\s.,-]/.test(s) && /\d/.test(s) && !/\s[a-zà-ÿ]{3,}/.test(s)) return false; // chemins SVG
  const hasSpace = /\s/.test(s);
  const hasAccent = /[À-ÖØ-öø-ÿŒœ’]/.test(s);
  const capitalWord = /^[A-ZÀ-Ö][a-zà-ÿ]+[!?.…]?$/.test(s);
  if (!hasSpace && !hasAccent && !capitalWord) return false;
  if (!hasSpace && /[A-Z][a-z]+[A-Z]/.test(s)) return false;                             // camelCase
  return true;
}

/* Phrases avec mise en forme : « ne retiens <b>jamais</b> ta respiration », « Le large se vit<br><b>ensemble.</b> »
   deviennent aussi une clé entière, balises comprises, que i18n.js traduit d'un bloc (les morceaux restent
   extraits en secours). Seules les balises sans attribut b, strong, em, i, span et <br> sont gardées. */
const RICH_TAG = /<\/?(?:b|strong|em|i|span)>|<br>/g;
function richSegments(text) {
  if (!/<(b|strong|em|i|span)>|<br\s*\/?>/.test(text)) return [];
  const out = [];
  for (const part of text.split(/<(?!\/?(?:b|strong|em|i|span)>|br\s*\/?>)[^>]*>/)) {
    const key = decodeEntities(part).replace(/<br\s*\/?>/g, '<br>').replace(/\s+/g, ' ').trim()
      .replace(/^(<br> ?)+|( ?<br>)+$/g, '');
    if (!/<(b|strong|em|i|span)>|<br>/.test(key)) continue;
    const plain = key.replace(RICH_TAG, ' ').replace(/\s+/g, ' ').trim();
    if (/[<>]/.test(plain) || !isHumanText(plain)) continue;
    // Balises vides (icônes) ou non refermées (texte concaténé) : pas de clé entière.
    if (/<(b|strong|em|i|span)> ?<\/\1>/.test(key)) continue;
    const opened = (key.match(/<(?:b|strong|em|i|span)>/g) || []).length, closed = (key.match(/<\/(?:b|strong|em|i|span)>/g) || []).length;
    if (opened !== closed) continue;
    // Au moins un mot hors des balises, sinon la clé simple suffit (« <b>Débutant</b> »).
    if ((key.replace(/<(b|strong|em|i|span)>[\s\S]*?<\/\1>/g, '').replace(/\{\d+\}/g, '').match(LETTERS) || []).length < 2) continue;
    out.push(key);
  }
  return out;
}

/* ---------- Collecte ---------- */
const found = new Map(); // clé -> Set(fichiers)
function add(key, file, forced) {
  if (!forced && !isHumanText(key)) return;
  if (!found.has(key)) found.set(key, new Set());
  found.get(key).add(file);
}

const jsFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.js') && !SKIP_JS.has(f));
for (const f of jsFiles) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const lit of extractLiterals(src)) {
    for (const seg of segments(lit)) add(seg, f);
    for (const seg of richSegments(lit)) add(seg, f, true);
  }
  // obT('jour') : mot isolé à traduire malgré le filtre (minuscules, sans espace).
  for (const m of src.matchAll(/\bobT\(\s*(['"])((?:\\.|(?!\1)[^\\\n])+)\1\s*\)/g)) add(unescape(m[2]), f, true);
}
for (const f of HTML_FILES) {
  let html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  html = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  if (f === 'photos.html') html = html.replace(/<(table|ul|ol|figure|dl|article)[\s\S]*?<\/\1>/gi, '');
  for (const seg of segments(html)) add(seg, f);
  for (const seg of richSegments(html)) add(seg, f, true);
  // <i data-i18n>jour</i> : mot isolé à traduire malgré le filtre.
  for (const m of html.matchAll(/<(\w+)\b[^>]*\bdata-i18n\b[^>]*>([^<]+)<\/\1>/g)) add(decodeEntities(m[2]).trim(), f, true);
  for (const m of html.matchAll(/<meta[^>]+(?:name|property)="(?:description|apple-mobile-web-app-title|og:title|og:description)"[^>]+content="([^"]+)"/g)) add(m[1], f);
}

// mobile/client.js : seuls les toasts (toast?.('…')) sont des textes affichés ; le reste du fichier est du code.
for (const m of fs.readFileSync(path.join(ROOT, 'mobile', 'client.js'), 'utf8').matchAll(/toast\?*\.?\(\s*'((?:[^'\\]|\\.)*)'/g)) {
  add(unescape(m[1]).replace(/\\'/g, "'"), 'mobile/client.js', true);
}

// Textes construits par concaténation ou par des fonctions que le scanner ne reconstitue pas :
// ils ne sont trouvés par aucune règle ci-dessus, donc on les garde explicitement (sinon ils disparaissent
// de locales/source/fr.json à chaque extraction). À compléter quand un texte affiché n'est pas extrait.
//   - « Défi validé ! +{0} XP » : addXP(ch.xp, 'Défi validé ! +'+ch.xp+' XP') dans app.js
//   - « pays » et « continents » : libellés d’un seul mot des chiffres du passeport (passport.js, stat(…, 'pays'))
//   - « Retour vers {0} » : libellé d’accessibilité du bouton Retour, 'Retour vers '+destination dans navigation.js
//     (« Volver hacia l’accueil » sans ce gabarit : seule la première moitié était traduite)
//   - « <b>{0} : {1}</b> » : pastille du verdict du mois (onglet Saisons, spot-data.js), seule dans son élément ; sans
//     mot hors des balises, la règle des phrases mises en forme ne l’extrait pas (ponctuation de la langue : « Surf: top »)
//   - noms d’espèces composés d’un seul mot à trait d’union (BIOZONE dans app.js, onglet Nature) : le filtre « texte
//     humain » les écarte (ni espace, ni accent), « Poisson-lune » restait en français en anglais et en espagnol
const KEEP_KEYS = [
  'Défi validé ! +{0} XP',
  'pays',
  'continents',
  'Retour vers {0}',
  '<b>{0} : {1}</b>',
  'Poisson-clown', 'Poisson-cocher', 'Poisson-lion', 'Poisson-lune', 'Poisson-papillon', 'Poisson-perroquet',
  'Poisson-pierre', 'Requin-baleine',
  // Poulpy (poulpy-brain.js, ANIMAL_RX) : libellés d’un seul mot à trait d’union, écartés par le même filtre
  'Requins-baleines', 'Poissons-clowns',
  // Lieu d’un spot (catalogue, champ loc) : un seul mot à trait d’union, écarté par le même filtre et laissé en français
  'Australie-Occidentale',
];
for (const k of KEEP_KEYS) add(k, 'app.js (conservé)', true);

// Leçons « Apprendre » (lecons-model.js) : le modèle donne lui-même ses textes affichés (titres, étapes, astuces, durées
// comme « 2 min », que le filtre des mesures écarterait). Les briefs d'illustration (en anglais) et les noms d'éditeurs
// des sources ne sont pas des textes à traduire.
for (const k of require(path.join(ROOT, 'lecons-model.js')).textes()) add(k, 'lecons-model.js (textes)', true);

// Légendes et titres des photos (photo-catalog.js, ignoré plus haut car c'est surtout des données) : seuls les champs
// « caption » et « label » sont des textes affichés (galerie et crédits du spot).
{
  const vm = require('vm');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'photo-catalog.js'), 'utf8'), ctx);
  const rows = [...Object.values(ctx.window.SPOT_PHOTOS || {}), ...[].concat(...Object.values(ctx.window.SPOT_GALLERIES || {}))];
  for (const p of rows) for (const f of ['caption', 'label']) if (typeof p[f] === 'string' && p[f].trim()) add(p[f], 'photo-catalog.js (légendes)', true);
  // Éditeurs des sources du Coin (data/culture-zones.json) : le nom d'un site se garde, « tourisme régional » se traduit.
  // Les pages Wikipédia, Wikivoyage et Wiktionnaire sont écrites par spot-guide-model.js (sourceLabel), sans traduction.
  const zones = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'culture-zones.json'), 'utf8')).zones || {};
  for (const z of Object.values(zones)) for (const fact of z.facts || []) {
    const pub = fact.source && fact.source.publisher;
    if (typeof pub === 'string' && pub.trim() && !/^(wikip[ée]dia|wikivoyage|wiktionnaire)\b/i.test(pub.trim())) add(pub.trim(), 'data/culture-zones.json (éditeurs)', true);
  }
}

// Écrits dans la langue de l'app par spot-guide-model.js lui-même (requêtes de recherche, noms de projets Wikimedia) :
// ce ne sont pas des textes français à traduire. On les retire s'ils ne viennent que de ce fichier.
const NOT_FRENCH = ['cheap hotels', 'hoteles baratos', 'escuela de', 'alquiler de material de', 'alquiler de material', 'equipment rental', 'Wikipedia', 'Wikivoyage', 'Wiktionary'];
for (const k of NOT_FRENCH) {
  const files = found.get(k);
  if (files && [...files].every(f => f === 'spot-guide-model.js')) found.delete(k);
}

/* Chaînes d'un lot (locales/source/lot-<X>.json, DIRECTION.md § 9.1) : elles restent dans le fichier de leur lot, avec ses
   traductions ; fr.json ne les reprend pas. i18n-build.cjs fusionne les deux. */
const LOT_KEYS = new Set();
{
  const src = path.join(ROOT, 'locales', 'source');
  if (fs.existsSync(src)) for (const f of fs.readdirSync(src)) if (/^lot-[A-Za-z0-9]+\.json$/.test(f)) {
    const list = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
    if (Array.isArray(list)) for (const k of list) LOT_KEYS.add(k);
  }
}
for (const k of LOT_KEYS) found.delete(k);
const keys = [...found.keys()].sort((a, b) => a.localeCompare(b, 'fr'));
const outDir = path.join(ROOT, 'locales', 'source');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'fr.json'), JSON.stringify(keys, null, 1) + '\n');
const chars = keys.reduce((a, k) => a + k.length, 0);
const byFile = {};
for (const [, files] of found) for (const f of files) byFile[f] = (byFile[f] || 0) + 1;
console.log(`${keys.length} textes, ${chars} caractères → locales/source/fr.json`);
console.log(Object.entries(byFile).sort((a, b) => b[1] - a[1]).map(([f, c]) => `  ${f}: ${c}`).join('\n'));
