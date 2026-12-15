// Contrôle des pages publiques générées par scripts/build-seo.cjs.
//
//   node scripts/check-seo.mjs
//       Le jeu français commité à la racine du dépôt, puis le site complet (français, en/, es/, « où partir quand »),
//       généré pour l'occasion dans un dossier temporaire avec « build-seo.cjs --all ».
//   node scripts/check-seo.mjs --fr              seulement le jeu français commité (rapide)
//   node scripts/check-seo.mjs --root=<dossier>  un site déjà construit, par exemple .build/static : contrôle strict,
//       tout ce que les pages appellent doit être dans ce dossier (index.html, seo.css, privacy.html, assets/).
//
// Exporte checkSeo(root, { repo, pagesSeules }) -> { errors, warnings, stats } (tests/seo-site.test.js,
// tests/seo-langues.test.js). « root » contient les pages ; « repo » est le dépôt (catalogue, traductions). Avec
// pagesSeules (dossier temporaire de build-seo.cjs --out, qui ne contient que des pages), les fichiers que les pages
// appellent hors des pages générées (assets/, seo.css, privacy.html) se cherchent aussi dans le dépôt. Sans, un dossier
// autre que le dépôt est un site construit : rien n'y est emprunté au dépôt, et l'accueil y est exigé.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { LANGS, T } = require('./seo-textes.cjs');
const APP_ID = '6811870966';
const KB = 1024;

/* Poids maximal d'une page (HTML seul), par type. Une fiche tient en 30 Ko, comme avant. Une liste porte une carte par
   spot (environ 0,35 Ko) : 40 Ko pour un pays (la France, 98 spots, pèse 34 Ko) ; 160 Ko pour une page « où partir »
   (avec les 980 fiches de décembre 2026, la baignade en août en retient près de 300, avec quatre mesures chacune :
   136 Ko au plus, environ 16 Ko une fois compressée). Au-delà, mieux vaut découper la page que relever encore la limite. */
export const MAX_BYTES = { fiche: 30 * KB, liste: 40 * KB, mois: 160 * KB };

/* Mots qui n'existent ni en anglais ni en espagnol, et élisions (« l'eau », « n'est ») : leur présence sur une page en/
   ou es/ signale un texte resté en français. Les noms propres (crédits photo, aéroports) sont retirés avant la
   recherche ; une élision suivie d'une majuscule (« Côte d'Azur », « L'Escala ») est un nom propre. */
const FRENCH = [
  /(?<![\p{L}\p{N}])(?:avec|très|où|aussi|sont|cette|depuis|toujours|beaucoup|peut|dans|selon|mais|plusieurs|quand|toutes?|tous|année|mois|près|puis|donc|ainsi|leurs|jamais|janvier|février|juin|juillet|août|septembre|octobre|novembre|décembre|été|hiver|printemps|plongée|baignade|houle|marée|falaises|vagues)(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}'’])(?:[ldnjcsLDJCS]|[Qq]u)['’][a-zàâéèêîôû]/u,
];
/* Jamais sur une page : l'intelligence artificielle, une preuve sociale inventée, un classement. Le classement se
   cherche dans ce que le générateur écrit (« ours ») : la description d'un spot vient du catalogue de l'app, qui dit
   parfois « l'un des meilleurs spots de… » en citant sa source. */
const FORBIDDEN = [
  [/(?<![\p{L}\p{N}])(?:IA|AI)(?![\p{L}\p{N}])|intelligence artificielle|artificial intelligence|inteligencia artificial/u, 'mention de l\'intelligence artificielle', false],
  [/\d[\d\s.,]*\s(?:avis|téléchargements|reviews|downloads|descargas|reseñas|opiniones)(?![\p{L}])|note des utilisateurs|user rating|valoración de los usuarios/iu, 'avis, note ou nombre de téléchargements', false],
  [/meilleurs? spots?(?![\p{L}])|best spots?(?![\p{L}])|mejor(?:es)? spots?(?![\p{L}])|(?<![\p{L}])top\s?\d+|n°\s?1(?!\d)|#1(?!\d)/iu, 'classement', true],
];
const RATING = /aggregateRating|reviewRating|ratingValue|reviewCount|interactionStatistic/;

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[2] ?? m[3]) : null;
};
const metaContent = (html, key, val) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) if (attr(m[0], key) === val) return attr(m[0], 'content');
  return null;
};
const metaAll = (html, key, val) => [...html.matchAll(/<meta\b[^>]*>/gi)].filter((m) => attr(m[0], key) === val).map((m) => attr(m[0], 'content'));
const linkHref = (html, rel) => {
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) if (attr(m[0], 'rel') === rel) return attr(m[0], 'href');
  return null;
};
const jsonLd = (html, errors, label) => {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { out.push(JSON.parse(m[1])); } catch (e) { errors.push(`${label} : JSON-LD invalide (${e.message})`); }
  }
  return out;
};
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const noScript = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, '');
/* Le texte lu par un visiteur ou un moteur : titre, description, puis le contenu, sans les noms propres. Avec
   « ours », seulement ce que le générateur écrit : sans la description, les dangers et le conseil du catalogue. */
const visibleText = (html, ours) => {
  let body = noScript(html.replace(/^[\s\S]*?<body>/i, '')).replace(/<p class="credit">[\s\S]*?<\/p>/g, ' ').replace(/<ul class="aps">[\s\S]*?<\/ul>/g, ' ');
  if (ours) body = body.replace(/<p class="lead">[\s\S]*?<\/p>/g, ' ').replace(/<ul class="list">[\s\S]*?<\/ul>/g, ' ').replace(/<section class="box tip">[\s\S]*?<\/section>/g, ' ');
  return [(html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '', ours ? '' : metaContent(html, 'name', 'description') || '', body.replace(/<[^>]+>/g, ' ')].map(unesc).join(' \n ');
};
const around = (text, m) => text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ').trim();

const TREES = ['spot', 'spots', 'en', 'es', 'quand-partir'];
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name === 'index.html' ? [path.join(d, e.name)] : [])) : []);

export function checkSeo(root = REPO, { repo = REPO, pagesSeules = false } = {}) {
  root = path.resolve(root); repo = path.resolve(repo);
  /* Le dépôt sert de secours seulement pour un dossier de pages seules. */
  const emprunte = pagesSeules && root !== repo;
  const errors = [], warnings = [];
  const catalog = JSON.parse(fs.readFileSync(path.join(repo, 'data/catalog.json'), 'utf8'));
  const spots = Array.isArray(catalog) ? catalog : catalog.spots;
  const byId = new Map(spots.map((s) => [String(s.id), s]));
  const dict = {};
  for (const L of LANGS) if (L !== 'fr') dict[L] = JSON.parse(fs.readFileSync(path.join(repo, 'locales/translations', L + '.json'), 'utf8'));
  /* Site complet (trois langues, « où partir quand ») ou jeu français autonome ? */
  const full = fs.existsSync(path.join(root, 'en/spots/index.html'));
  const langs = full ? LANGS : ['fr'];
  const stats = { full, spotPages: 0, indexPages: 0, sitemapUrls: 0, langs: {} };
  for (const L of langs) stats.langs[L] = { pages: 0, bytes: 0, max: 0, maxPage: '', types: {} };

  /* Un fichier appelé par une page : dans le dossier contrôlé ; pour un dossier de pages seules, sinon (hors pages
     générées) dans le dépôt. */
  const exists = (target) => {
    const rel = path.relative(root, target);
    if (rel.startsWith('..')) return 'dehors';
    const t = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
    if (fs.existsSync(t)) return 'ok';
    const r = path.relative(root, t);
    if (emprunte && !TREES.includes(r.split(path.sep)[0]) && fs.existsSync(path.join(repo, r))) return 'ok';
    return 'absent';
  };
  function checkLinks(html, file, label) {
    const dir = path.dirname(file), body = noScript(html);
    for (const m of body.matchAll(/<(a|link|img|source)\b[^>]*>/gi)) {
      const urls = [];
      for (const name of ['href', 'src']) { const v = attr(m[0], name); if (v) urls.push(v); }
      const set = attr(m[0], 'srcset');
      if (set) for (const part of set.split(',')) urls.push(part.trim().split(/\s+/)[0]);
      for (const v of urls) {
        if (/^(https?:|mailto:|tel:|data:)/i.test(v)) continue;
        if (/^javascript:/i.test(v)) { errors.push(`${label} : lien javascript`); continue; }
        if (v.startsWith('#')) { if (v.length > 1 && !body.includes(`id="${v.slice(1)}"`)) errors.push(`${label} : ancre absente « ${v} »`); continue; }
        if (v.startsWith('/')) { errors.push(`${label} : chemin absolu « ${v} » (le site doit rester déplaçable)`); continue; }
        const clean = unesc(v).split('#')[0].split('?')[0];
        if (!clean) continue; // « ?spot=… » : la page elle-même
        const state = exists(path.resolve(dir, decodeURIComponent(clean)));
        if (state === 'dehors') errors.push(`${label} : lien hors du site « ${v} »`);
        else if (state === 'absent') errors.push(`${label} : lien cassé « ${v} »`);
      }
    }
  }

  /* ---------- Toutes les pages ---------- */
  const pages = new Map(); // adresse canonique -> { label, L, alternates }
  const titles = {}, descs = {};
  let base = null;
  const files = (full ? TREES : ['spot', 'spots']).flatMap((t) => walk(path.join(root, t))).sort();
  for (const file of files) {
    const label = path.relative(root, file).split(path.sep).join('/');
    const pagePath = label.replace(/index\.html$/, '');
    const L = LANGS.find((l) => l !== 'fr' && pagePath.startsWith(l + '/')) || 'fr';
    const t = T[L], inner = pagePath.slice(t.prefix.length).split('/').filter(Boolean);
    const type = inner[0] === 'spot' ? 'fiche' : inner[0] === t.when && inner.length === 3 ? 'mois' : 'liste';
    const html = fs.readFileSync(file, 'utf8'), bytes = Buffer.byteLength(html);
    const st = stats.langs[L];
    st.pages++; st.bytes += bytes;
    if (bytes > st.max) { st.max = bytes; st.maxPage = pagePath; }
    const ty = st.types[type] = st.types[type] || { pages: 0, bytes: 0, max: 0 };
    ty.pages++; ty.bytes += bytes; ty.max = Math.max(ty.max, bytes);
    if (L === 'fr' && type === 'fiche') stats.spotPages++;
    if (L === 'fr' && inner[0] === 'spots') stats.indexPages++;

    if (bytes > MAX_BYTES[type]) errors.push(`${label} : ${bytes} octets, plus que ${MAX_BYTES[type] / KB} Ko (${type})`);
    if (!/^\s*<!doctype html>/i.test(html)) errors.push(`${label} : pas de doctype`);
    const lang = (html.match(/<html[^>]*\blang="([^"]+)"/i) || [])[1];
    if (lang !== t.html) errors.push(`${label} : <html lang="${lang}">, attendu "${t.html}"`);
    if (!/<meta[^>]*name=["']viewport["']/i.test(html)) errors.push(`${label} : pas de viewport`);
    const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1]?.trim();
    const desc = metaContent(html, 'name', 'description');
    if (!title) errors.push(`${label} : pas de titre`);
    else ((titles[L] = titles[L] || new Map()).get(title) || titles[L].set(title, []).get(title)).push(pagePath);
    if (!desc || desc.length < 20) errors.push(`${label} : pas de description`);
    else if (type === 'fiche') ((descs[L] = descs[L] || new Map()).get(desc) || descs[L].set(desc, []).get(desc)).push(pagePath);

    /* Adresse canonique : absolue, en https, celle de la page, sur la même base que toutes les autres. */
    const canon = linkHref(html, 'canonical');
    if (!canon || !/^https:\/\//.test(canon) || !canon.endsWith('/' + pagePath)) errors.push(`${label} : adresse canonique « ${canon} », attendue https://…/${pagePath}`);
    else {
      const b = canon.slice(0, canon.length - pagePath.length);
      if (base == null) base = b; else if (b !== base) errors.push(`${label} : base « ${b} » différente de « ${base} »`);
      if (metaContent(html, 'property', 'og:url') !== canon) errors.push(`${label} : og:url différent de l'adresse canonique`);
    }
    /* Langues : hreflang réciproques sur le site complet ; aucun sur le jeu français autonome. */
    const alternates = {};
    for (const m of html.matchAll(/<link\b[^>]*>/gi)) if (attr(m[0], 'rel') === 'alternate' && attr(m[0], 'hreflang')) alternates[attr(m[0], 'hreflang')] = attr(m[0], 'href');
    if (canon) pages.set(canon, { label, L, alternates });
    if (!full && Object.keys(alternates).length) errors.push(`${label} : hreflang sur le jeu français autonome (les autres langues n'y sont pas)`);
    if (metaContent(html, 'property', 'og:locale') !== t.og) errors.push(`${label} : og:locale attendu ${t.og}`);
    if (full) {
      const want = LANGS.filter((l) => l !== L).map((l) => T[l].og).sort().join(',');
      if (metaAll(html, 'property', 'og:locale:alternate').sort().join(',') !== want) errors.push(`${label} : og:locale:alternate attendu ${want}`);
    }
    if (!metaContent(html, 'property', 'og:title')) errors.push(`${label} : pas de og:title`);
    if (!metaContent(html, 'property', 'og:description')) errors.push(`${label} : pas de og:description`);
    if (!metaContent(html, 'name', 'twitter:card')) errors.push(`${label} : pas de twitter:card`);
    if (!new RegExp('app-id=' + APP_ID).test(metaContent(html, 'name', 'apple-itunes-app') || '')) errors.push(`${label} : pas de apple-itunes-app ${APP_ID}`);
    const h1s = [...html.matchAll(/<h1\b/gi)].length;
    if (h1s !== 1) errors.push(`${label} : ${h1s} h1 (un seul attendu)`);
    const ld = jsonLd(html, errors, label);
    if (!ld.some((o) => o['@type'] === 'BreadcrumbList')) errors.push(`${label} : pas de fil d'Ariane (BreadcrumbList)`);

    /* Ni JavaScript, ni style en ligne, ni texte caché. */
    const body = noScript(html), bare = body.replace(/"[^"]*"/g, '""'); // « bare » : les balises sans la valeur de leurs attributs
    if ([...html.matchAll(/<script\b[^>]*>/gi)].some((m) => attr(m[0], 'type') !== 'application/ld+json')) errors.push(`${label} : script (les pages publiques n'ont pas de JavaScript)`);
    if (/<style\b|<[a-z][^>]*\sstyle\s*=/i.test(bare)) errors.push(`${label} : style en ligne (tout est dans seo.css)`);
    if (/<[a-z][^>]*\shidden(?=[\s>=])/i.test(bare)) errors.push(`${label} : attribut hidden (texte caché)`);
    /* Images : attribut alt présent (vide pour une image décorative), dimensions, chargement paresseux hors en-tête. */
    for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
      const src = attr(m[0], 'src'), top = /class="hero-(img|art)"/.test(m[0]);
      if (attr(m[0], 'alt') == null) errors.push(`${label} : image sans attribut alt (${src})`);
      if (top && /hero-img/.test(m[0]) && !attr(m[0], 'alt')) errors.push(`${label} : la photo d'en-tête n'a pas de texte alternatif`);
      if (!attr(m[0], 'width') || !attr(m[0], 'height')) errors.push(`${label} : image sans largeur ni hauteur (${src})`);
      if (!top && attr(m[0], 'loading') !== 'lazy') errors.push(`${label} : image sous l'en-tête sans loading="lazy" (${src})`);
    }
    checkLinks(html, file, label);

    /* Fiche : le spot existe, lien vers l'app, lien App Store de la langue. */
    if (type === 'fiche') {
      const id = inner[1], s = byId.get(id);
      if (!s) errors.push(`${label} : pas de spot « ${id} » au catalogue`);
      if (!ld.some((o) => o['@type'] === 'TouristAttraction')) errors.push(`${label} : pas de TouristAttraction`);
      if (!html.includes(t.store(APP_ID))) errors.push(`${label} : pas de lien App Store (${t.store(APP_ID)})`);
      const deep = `href="${'../'.repeat(inner.length + (t.prefix ? 1 : 0))}?spot=${encodeURIComponent(id)}${L === 'fr' ? '' : '&amp;lang=' + L}"`;
      if (!html.includes(deep)) errors.push(`${label} : pas de lien vers l'app ${deep}`);
      /* Un texte du catalogue traduit ne doit pas rester en français. */
      if (s && L !== 'fr') for (const fr of [s.desc, s.tip, ...(s.dangers || []).map((d) => d && d[1])]) {
        if (fr && dict[L][fr] && dict[L][fr] !== fr && html.includes(esc(fr))) errors.push(`${label} : texte resté en français « ${String(fr).slice(0, 60)} »`);
      }
    }
    const text = visibleText(html);
    if (L !== 'fr') for (const re of FRENCH) { const m = re.exec(text); if (m) { errors.push(`${label} : texte français sur une page ${L} « ${around(text, m)} »`); break; } }
    const ours = visibleText(html, true);
    for (const [re, what, own] of FORBIDDEN) { const src = own ? ours : text, m = re.exec(src); if (m) errors.push(`${label} : ${what} « ${around(src, m)} »`); }
    if (RATING.test(html)) errors.push(`${label} : balisage de note ou d'avis`);
  }

  /* Une fiche par spot et par langue. */
  for (const L of langs) for (const s of spots) if (!fs.existsSync(path.join(root, T[L].prefix, 'spot', String(s.id), 'index.html'))) errors.push(`${T[L].prefix}spot/${s.id}/index.html : absente`);
  if (!stats.indexPages) errors.push('spots/ : aucune page de liste');
  for (const L of langs) {
    for (const [t, where] of titles[L] || []) if (where.length > 1) errors.push(`titre en double (${L}) sur ${where.length} pages : « ${t} » (${where.slice(0, 3).join(', ')})`);
    for (const [, where] of descs[L] || []) if (where.length > 1) warnings.push(`description en double (${L}) sur ${where.length} fiches (${where.slice(0, 3).join(', ')})`);
  }
  /* hreflang : fr, en, es et x-default (l'anglais) ; chaque version existe et renvoie exactement les mêmes adresses. */
  if (full) for (const [canon, p] of pages) {
    const a = p.alternates, keys = Object.keys(a).sort().join(',');
    if (keys !== [...LANGS, 'x-default'].sort().join(',')) { errors.push(`${p.label} : hreflang « ${keys} », attendu ${LANGS.join(', ')} et x-default`); continue; }
    if (a[p.L] !== canon) errors.push(`${p.label} : son hreflang ${p.L} n'est pas sa propre adresse`);
    if (a['x-default'] !== a.en) errors.push(`${p.label} : x-default doit être la version anglaise`);
    for (const l of LANGS) {
      const o = pages.get(a[l]);
      if (!o) errors.push(`${p.label} : hreflang ${l} vers une page absente (${a[l]})`);
      else if (o.L !== l) errors.push(`${p.label} : hreflang ${l} vers une page en ${o.L}`);
      else if (JSON.stringify(Object.entries(o.alternates).sort()) !== JSON.stringify(Object.entries(a).sort())) errors.push(`${p.label} : hreflang non réciproque avec ${o.label}`);
    }
  }

  /* ---------- Plan du site et robots.txt ---------- */
  const smPath = path.join(root, 'sitemap.xml');
  if (!fs.existsSync(smPath)) errors.push('sitemap.xml : absent');
  else {
    const xml = fs.readFileSync(smPath, 'utf8');
    if (!/^\s*<\?xml[^>]*\?>\s*<urlset\b[^>]*sitemaps\.org\/schemas\/sitemap\/0\.9/.test(xml) || !/<\/urlset>\s*$/.test(xml)) errors.push('sitemap.xml : enveloppe XML incorrecte');
    const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
      loc: unesc((m[1].match(/<loc>([^<]+)<\/loc>/) || [])[1] || ''),
      alt: Object.fromEntries([...m[1].matchAll(/<xhtml:link\b[^>]*\/>/g)].map((x) => [attr(x[0], 'hreflang'), unesc(attr(x[0], 'href') || '')])),
    }));
    const locs = urls.map((u) => u.loc);
    stats.sitemapUrls = locs.length;
    if (new Set(locs).size !== locs.length) errors.push('sitemap.xml : adresse en double');
    if (locs.length > 50000) errors.push('sitemap.xml : plus de 50 000 adresses');
    const listed = new Set(locs);
    for (const u of urls) {
      if (!/^https:\/\/[^/]+\//.test(u.loc)) { errors.push(`sitemap.xml : adresse non absolue ${u.loc}`); continue; }
      const p = pages.get(u.loc);
      if (!p) { if (u.loc !== base) errors.push(`sitemap.xml : ${u.loc} ne correspond à aucune page`); continue; }
      if (full ? JSON.stringify(Object.entries(u.alt).sort()) !== JSON.stringify(Object.entries(p.alternates).sort()) : Object.keys(u.alt).length) errors.push(`sitemap.xml : alternates de ${u.loc} différents de ceux de la page`);
    }
    const missing = [...pages.keys()].filter((c) => !listed.has(c));
    if (missing.length) errors.push(`sitemap.xml : ${missing.length} page(s) absente(s), dont ${missing[0]}`);
    if (full && !/xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/.test(xml)) errors.push('sitemap.xml : espace de noms xhtml absent');
  }
  const rp = path.join(root, 'robots.txt');
  if (!fs.existsSync(rp)) errors.push('robots.txt : absent');
  else {
    const r = fs.readFileSync(rp, 'utf8');
    if (!/^Sitemap:\s*https:\/\/\S+\/sitemap\.xml/mi.test(r)) errors.push('robots.txt : pas de ligne Sitemap absolue');
    if (/^Disallow:\s*\/\s*$/mi.test(r)) errors.push('robots.txt : bloque tout le site');
  }
  const cssPath = (emprunte ? [root, repo] : [root]).map((d) => path.join(d, 'seo.css')).find((f) => fs.existsSync(f));
  if (!cssPath) errors.push('seo.css : absente' + (root !== repo && !emprunte ? ' du site construit' : ''));
  else {
    const css = fs.readFileSync(cssPath, 'utf8');
    if (Buffer.byteLength(css) > 14 * KB) errors.push(`seo.css : ${Buffer.byteLength(css)} octets, plus que 14 Ko`);
    if (/@import|url\(\s*["']?https?:|@font-face/i.test(css)) errors.push('seo.css : ressource ou police externe');
  }

  /* ---------- Accueil de l'app et paquet statique ---------- */
  /* Site construit (--root) : l'accueil, la page de confidentialité et les images que les pages appellent y sont. */
  if (!emprunte) {
    for (const f of ['index.html', 'privacy.html']) if (!fs.existsSync(path.join(root, f))) errors.push(`${f} : absente du site`);
    if (!fs.existsSync(path.join(root, 'assets')) || !fs.statSync(path.join(root, 'assets')).isDirectory()) errors.push('assets/ : absent du site');
  }
  if (fs.existsSync(path.join(root, 'index.html'))) {
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    if (!/<title>[\s\S]+?<\/title>/i.test(home)) errors.push('index.html : pas de titre');
    if (!metaContent(home, 'name', 'description')) errors.push('index.html : pas de description');
    if (!linkHref(home, 'canonical')) errors.push('index.html : pas d\'adresse canonique');
    if (!new RegExp('app-id=' + APP_ID).test(metaContent(home, 'name', 'apple-itunes-app') || '')) errors.push('index.html : pas de apple-itunes-app');
    const hs = JSON.stringify(jsonLd(home, errors, 'index.html'));
    if (!hs.includes('WebSite') || !hs.includes('MobileApplication')) errors.push('index.html : JSON-LD WebSite et MobileApplication attendus');
    if (/aggregateRating|ratingValue|reviewRating/.test(home)) errors.push('index.html : balisage de note interdit');
    if (!fs.existsSync(path.join(root, 'deep-link.js'))) warnings.push('deep-link.js : absent');
  }
  if (root === repo) {
    /* Le paquet publié : le jeu français de secours est copié, puis le site complet est généré par-dessus. */
    const bs = fs.readFileSync(path.join(repo, 'scripts/build-static.cjs'), 'utf8');
    for (const n of ['spot', 'spots', 'sitemap.xml', 'robots.txt']) if (!bs.includes(`'${n}'`)) errors.push(`build-static.cjs ne copie pas ${n}`);
    if (!/build-seo\.cjs'\)?\s*,\s*'--all'\s*,\s*'--out'/.test(bs)) errors.push('build-static.cjs ne génère pas le site complet (build-seo.cjs --all --out)');
    /* Les arbres générés à la construction ne se commitent pas. */
    const gi = fs.readFileSync(path.join(repo, '.gitignore'), 'utf8').split('\n').map((l) => l.trim());
    for (const d of ['/en/', '/es/', '/quand-partir/']) if (!gi.includes(d)) errors.push(`.gitignore : ${d} manque (pages générées à la construction)`);
  }
  return { errors, warnings, stats };
}

/* Génère le site complet dans un dossier temporaire, le contrôle, puis efface le dossier. */
export function checkFullSite({ repo = REPO } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-seo-'));
  try {
    execFileSync(process.execPath, [path.join(repo, 'scripts/build-seo.cjs'), '--all', '--out', tmp], { stdio: ['ignore', 'pipe', 'pipe'] });
    return checkSeo(tmp, { repo, pagesSeules: true });
  } catch (e) {
    return { errors: ['build-seo.cjs --all : ' + String((e.stderr && e.stderr.toString()) || e.message).trim()], warnings: [], stats: { full: true, langs: {} } };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function report(name, { errors, warnings, stats }) {
  const ko = (n) => (n / KB).toFixed(1).replace('.', ',') + ' Ko';
  console.log(`\n${name}`);
  for (const [L, s] of Object.entries(stats.langs || {})) {
    console.log(`  ${L} : ${s.pages} pages, ${ko(s.bytes / Math.max(1, s.pages))} en moyenne, ${ko(s.max)} au plus (${s.maxPage})`);
    for (const [ty, x] of Object.entries(s.types)) console.log(`       ${ty} : ${x.pages}, ${ko(x.bytes / x.pages)} en moyenne, ${ko(x.max)} au plus (limite ${MAX_BYTES[ty] / KB} Ko)`);
  }
  if (stats.sitemapUrls != null) console.log(`  plan du site : ${stats.sitemapUrls} adresses`);
  for (const w of warnings.slice(0, 10)) console.log('  ATTENTION', w);
  if (warnings.length > 10) console.log(`  … et ${warnings.length - 10} autres avertissements`);
  for (const e of errors.slice(0, 50)) console.log('  ERREUR', e);
  if (errors.length > 50) console.log(`  … et ${errors.length - 50} autres erreurs`);
  return errors.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootArg = process.argv.find((a) => a.startsWith('--root='))?.slice(7);
  let n = 0;
  if (rootArg) n += report(`Site dans ${rootArg}`, checkSeo(rootArg));
  else {
    n += report('Jeu français commité (racine du dépôt)', checkSeo(REPO));
    if (!process.argv.includes('--fr')) n += report('Site complet (build-seo.cjs --all, dossier temporaire)', checkFullSite());
  }
  console.log(n ? `\nContrôle SEO : ÉCHEC (${n} erreurs)` : '\nContrôle SEO : OK');
  process.exit(n ? 1 : 0);
}
