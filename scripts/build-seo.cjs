#!/usr/bin/env node
/* Génère les pages publiques statiques, celles que les moteurs de recherche indexent.

     node scripts/build-seo.cjs
         Jeu français autonome, écrit à la racine du dépôt et COMMITÉ : spot/<id>/, spots/<monde>/,
         spots/<monde>/<pays>/, sitemap.xml, robots.txt. Aucun lien vers les arbres qui ne sont pas commités.

     node scripts/build-seo.cjs --all --out <dossier>
         Site complet, écrit dans <dossier> au moment de la construction (scripts/build-static.cjs) : les mêmes pages
         en français, en anglais (en/) et en espagnol (es/), les pages « Où partir quand » (quand-partir/,
         en/when-to-go/, es/cuando-ir/), les balises hreflang réciproques et le plan du site de toutes les langues.

     node scripts/build-seo.cjs --out <dossier>
         Le jeu français autonome, dans <dossier> (tests).

   Sans dépendance, idempotent : aucune date d'exécution, ordre stable. L'adresse publique vient de
   scripts/site-base.cjs (OB_SITE_BASE). Les libellés sont dans scripts/seo-textes.cjs, les données et les saisons
   (le modèle de l'app, spot-data-model.js) dans scripts/seo-modele.cjs. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = require('./site-base.cjs').OB_SITE_BASE; // adresse publique unique (OB_SITE_BASE, ancien SITE_BASE accepté)
const APP_ID = '6811870966';
const { LANGS, SPORT_IDS, WORLD_IDS, T } = require('./seo-textes.cjs');
const S = require('./seo-modele.cjs');
const { M, clean, has, num, periode, cap } = S;
/* Version de la feuille de style dans son adresse (empreinte du fichier, pas une date) : une page régénérée ne s'affiche
   jamais avec l'ancienne feuille restée en cache. */
const CSS_V = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'seo.css'))).digest('hex').slice(0, 8);

/* ---------- Petits outils ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Clé de tri et d'adresse sans accents : l'ordre alphabétique ne dépend pas de la machine. */
const key = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slug = (s) => key(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'autre';
const alpha = (a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0; };
function clip(s, n) {
  s = clean(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  if (stop > n * 0.55) return cut.slice(0, stop + 1);
  return cut.replace(/\s+\S*$/, '') + '…';
}
const join = (L, list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + T[L].and + list[list.length - 1]);
const depth = (p) => p.split('/').filter(Boolean).length;
const up = (from) => '../'.repeat(depth(from));
/* Lien relatif le plus court d'une page vers une autre (chemins depuis la racine du site, « / » final). */
function rel(from, to) {
  const a = from.split('/').filter(Boolean), b = to.split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return '../'.repeat(a.length - i) + b.slice(i).map((x) => x + '/').join('');
}
const enc = (src) => src.split('/').map(encodeURIComponent).join('/');

/* Dimensions d'une vignette WebP, lues dans son en-tête (attributs width et height : pas de saut de mise en page). */
function webpSize(file) {
  const fd = fs.openSync(file, 'r'), b = Buffer.alloc(32);
  try { fs.readSync(fd, b, 0, 32, 0); } finally { fs.closeSync(fd); }
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  return null;
}
const photoCache = new Map();
function photoOf(s) {
  if (photoCache.has(s.id)) return photoCache.get(s.id);
  const p = s.photo;
  let out = null;
  if (p && p.src && fs.existsSync(path.join(ROOT, p.src))) {
    out = { p, src: p.src, w: p.width || null, h: p.height || null, thumb: null };
    const tf = p.thumb && path.join(ROOT, p.thumb);
    if (tf && fs.existsSync(tf)) { const d = /\.webp$/i.test(tf) ? webpSize(tf) : null; if (d) out.thumb = { src: p.thumb, w: d[0], h: d[1] }; }
  }
  photoCache.set(s.id, out);
  return out;
}

/* ---------- Adresses ---------- */
const world = (s) => (WORLD_IDS.includes(s.world) ? s.world : 'eu');
/* Pages « où partir » : la France est un pays d'Europe (le catalogue en fait une région à part pour l'app). */
const continent = (s) => (world(s) === 'fr' ? 'eu' : world(s));

function main(opts) {
  const all = !!opts.all;
  const OUT = opts.out ? path.resolve(opts.out) : ROOT;
  if (all && OUT === ROOT) throw Error('build-seo : --all demande --out <dossier> hors de la racine du dépôt (les pages françaises commitées sont le jeu autonome).');
  const langs = all ? LANGS : ['fr'];
  const D = opts.donnees || S.donnees(); // « donnees » : un catalogue réduit ou modifié, pour les tests
  const spots = D.catalog;
  const manques = [];
  const tr = {};
  for (const L of LANGS) tr[L] = S.traducteur(L, manques);

  function write(relPath, content) {
    const file = path.join(OUT, relPath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return;
    fs.writeFileSync(file, content);
  }
  const rmrf = (relPath) => fs.rmSync(path.join(OUT, relPath), { recursive: true, force: true });

  /* Arbre monde → pays → spots (identifiants dans l'ordre du catalogue trié). */
  const tree = {};
  for (const s of spots) ((tree[world(s)] = tree[world(s)] || {})[clean(s.country)] = tree[world(s)][clean(s.country)] || []).push(s);
  const worlds = WORLD_IDS.filter((w) => tree[w]);
  /* Adresse d'un pays dans chaque langue (nom traduit, sans accents ; un doublon reçoit un suffixe). */
  const countrySlug = {};
  for (const L of LANGS) {
    countrySlug[L] = {};
    for (const w of worlds) {
      const used = new Set(); countrySlug[L][w] = {};
      for (const c of Object.keys(tree[w]).sort(alpha)) { let cs = slug(tr[L](c, 'pays')); while (used.has(cs)) cs += '-2'; used.add(cs); countrySlug[L][w][c] = cs; }
    }
  }
  const P = {
    spot: (L, id) => `${T[L].prefix}spot/${id}/`,
    spots: (L) => `${T[L].prefix}spots/`,
    world: (L, w) => `${T[L].prefix}spots/${w}/`,
    country: (L, w, c) => `${T[L].prefix}spots/${w}/${countrySlug[L][w][c]}/`,
    when: (L) => `${T[L].prefix}${T[L].when}/`,
    sport: (L, a) => `${T[L].prefix}${T[L].when}/${T[L].sports[a].slug}/`,
    month: (L, a, m) => `${T[L].prefix}${T[L].when}/${T[L].sports[a].slug}/${T[L].monthSlugs[m]}/`,
  };

  /* ---------- Calculs par spot, communs aux trois langues ---------- */
  const info = new Map();
  for (const s of spots) {
    const c = D.climate[s.id] || null;
    const cals = c ? S.calendriers(s, c) : [];
    const main = c ? S.mainAct(s, c) : undefined;
    const mainCal = cals.find((k) => k.act === main && !k.unseen && k.top.ranges.length) || null;
    /* « good » : la meilleure barre du sport principal vaut au moins « Bon ». En dessous, la période ne s'annonce pas
       comme une saison (titres, descriptions, cartes) : elle reste dans la frise, avec son niveau. */
    info.set(s.id, { c, cals, mainCal, good: mainCal && mainCal.top.level >= 2 ? mainCal : null, photo: photoOf(s), acc: D.access[s.id] || null });
  }
  /* Par sport : les spots qui ont un calendrier noté. */
  const bySport = {};
  for (const a of SPORT_IDS) bySport[a] = [];
  for (const s of spots) for (const k of info.get(s.id).cals) if (!k.unseen) bySport[k.act].push({ s, cal: k });
  const seasonSpots = (a, m) => bySport[a].filter((x) => S.enSaison(x.cal, m)).map((x) => x.s);
  const monthPages = {};
  for (const a of SPORT_IDS) monthPages[a] = Array.from({ length: 12 }, (_, m) => seasonSpots(a, m));
  const sportsOn = SPORT_IDS.filter((a) => monthPages[a].some((l) => l.length));

  /* ---------- Gabarit commun ---------- */
  function layout(L, { from, paths, title, description, ogImage, ogType, jsonld, body }) {
    const t = T[L], root = up(from), canonical = BASE + from, store = t.store(APP_ID);
    const appHome = root + (L === 'fr' ? '' : '?lang=' + L);
    const ld = jsonld.map((o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>').join('\n');
    const alt = all ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(BASE + paths[l])}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${esc(BASE + paths.en)}">\n` : '';
    const ogAlt = all ? LANGS.filter((l) => l !== L).map((l) => `<meta property="og:locale:alternate" content="${T[l].og}">`).join('\n') + '\n' : '';
    const langNav = all ? `<p>${LANGS.map((l) => (l === L ? `<b>${T[l].name}</b>` : `<a href="${rel(from, paths[l])}" hreflang="${l}" lang="${l}">${T[l].name}</a>`)).join('')}</p>` : '';
    return `<!doctype html>
<html lang="${t.html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${alt}<meta name="apple-itunes-app" content="app-id=${APP_ID}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:site_name" content="Ocean Buddy">
<meta property="og:type" content="${ogType || 'website'}">
<meta property="og:locale" content="${t.og}">
${ogAlt}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${esc(ogImage)}">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<link rel="icon" type="image/png" sizes="32x32" href="${root}assets/app/favicon-32.png">
<link rel="apple-touch-icon" href="${root}assets/app/apple-touch-icon.png">
<link rel="stylesheet" href="${root}seo.css?v=${CSS_V}">
${ld}
</head>
<body>
<header class="top"><a class="brand" href="${appHome}">${t.brand}</a><nav aria-label="${esc(t.navAria)}"><a href="${rel(from, P.spots(L))}">${esc(t.navSpots)}</a>${all ? `<a href="${rel(from, P.when(L))}">${esc(t.navWhen)}</a>` : ''}</nav><a class="store" href="${esc(store)}" rel="noopener">${esc(t.navStore)}</a></header>
<main>
${body}
</main>
<footer class="foot"><p>${esc(t.foot)}</p><p><a href="${appHome}">${esc(t.footOpen)}</a><a href="${root}privacy.html">${esc(t.footPrivacy)}</a></p>${langNav}</footer>
</body>
</html>
`;
  }
  /* Fil d'Ariane : items = [{ name, path }] (path depuis la racine du site ; le dernier est la page). */
  function crumbs(L, from, items) {
    const root = up(from), home = root + (L === 'fr' ? '' : '?lang=' + L);
    const full = [{ name: 'Ocean Buddy', path: '', href: home }].concat(items.map((c) => ({ ...c, href: rel(from, c.path) })));
    const html = `<nav class="crumbs" aria-label="${esc(T[L].crumbsAria)}"><ol>` + full.map((c, i) => (i === full.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.href}">${esc(c.name)}</a></li>`)).join('') + '</ol></nav>';
    const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: full.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: BASE + c.path })) };
    return { html, ld };
  }
  /* Le monde « France » ne contient qu'un pays, du même nom : le fil d'Ariane ne le répète pas. */
  const worldCrumb = (L, w, c) => (key(T[L].worlds[w]) === key(tr[L](c, 'pays')) ? [] : [{ name: T[L].worlds[w], path: P.world(L, w) }]);
  function cta(L, from, spotId) {
    const t = T[L], root = up(from);
    const q = [spotId ? 'spot=' + encodeURIComponent(spotId) : '', L === 'fr' ? '' : 'lang=' + L].filter(Boolean).join('&amp;');
    return `<aside class="cta"><div><img src="${root}assets/app/icon-192.png" alt="" width="192" height="192" loading="lazy"><h2>${esc(t.ctaTitle)}</h2><p>${esc(t.ctaLine)}</p></div><p class="btns"><a class="open" href="${root}${q ? '?' + q : ''}">${esc(spotId ? t.open : t.openApp)}</a> <a class="badge" href="${esc(t.store(APP_ID))}" rel="noopener">${esc(t.badge)}</a></p></aside>`;
  }
  /* Lieu sans le pays, quand la carte est déjà rangée sous son pays. */
  function place(L, s) {
    const parts = tr[L](s.loc, s.id + '.loc').split(',').map((x) => x.trim()).filter(Boolean);
    if (parts.length && key(parts[parts.length - 1]) === key(tr[L](s.country, 'pays'))) parts.pop();
    return parts.join(', ');
  }
  /* Carte d'un spot (listes) : vignette si le spot a une photo, sinon le pictogramme d'un de ses sports (« act », ou le
     premier), puis le nom et « inner ». */
  function card(L, from, s, inner, act) {
    const ph = info.get(s.id).photo, im = ph && (ph.thumb || ph), root = up(from), ic = act || S.spotSports(s)[0];
    const img = im ? `<img src="${root}${enc(im.src)}" alt=""${im.w && im.h ? ` width="${im.w}" height="${im.h}"` : ''} loading="lazy">`
      : ic ? `<img src="${root}assets/ui/sports/${ic}.webp" alt="" width="384" height="384" loading="lazy">` : '';
    return `<li class="card${img ? '' : ' np'}">${img}<div><a href="${rel(from, P.spot(L, s.id))}">${esc(tr[L](s.name, s.id + '.name'))}</a>${inner}</div></li>`;
  }
  /* En-tête avec une grande photo : le texte (« inner ») se pose dessus, sur un dégradé sombre. « of » nomme le spot
     photographié quand la page n'est pas sa fiche. Illustration (pas une photo du lieu) : une seule mention, sans « Photo ». */
  function photoHero(L, from, s, inner, of) {
    const t = T[L], ph = info.get(s.id).photo, p = ph.p, root = up(from), sep = L === 'fr' ? ' : ' : ': ';
    const name = tr[L](s.name, s.id + '.name');
    const credit = (of ? esc(name) + '. ' : '') + (p.label === 'Illustration'
      ? `${esc(tr[L](p.author || 'Illustration Ocean Buddy', s.id + '.photo'))}, ${esc(t.illusNote)}${p.source ? ` (<a href="${esc(p.source)}" rel="noopener nofollow">${esc(t.illusCredits)}</a>)` : ''}`
      : `${esc([p.author && t.photoBy + sep + clean(p.author), p.license].filter(Boolean).join(', '))}${p.source ? `, <a href="${esc(p.source)}" rel="noopener nofollow">${esc(t.photoSource)}</a>` : ''}`);
    const srcset = ph.thumb && ph.w ? ` srcset="${root}${enc(ph.thumb.src)} ${ph.thumb.w}w, ${root}${enc(ph.src)} ${ph.w}w" sizes="(min-width: 1280px) 1280px, 100vw"` : '';
    return `<header class="hero has-img"><img class="hero-img" src="${root}${enc(ph.src)}"${srcset} alt="${esc(name + ', ' + tr[L](s.loc, s.id + '.loc'))}"${ph.w && ph.h ? ` width="${ph.w}" height="${ph.h}"` : ''} fetchpriority="high" decoding="async"><div class="hero-tx">${inner}</div><p class="credit">${credit}</p></header>`;
  }
  const sportNames = (L, s) => S.spotSports(s).map((a) => T[L].sports[a].n);

  /* ---------- Fiche d'un spot ---------- */
  function seasonBlock(L, from, s) {
    const t = T[L], I = info.get(s.id), c = I.c;
    if (!c) return '';
    const colon = L === 'fr' ? ' :' : ':';
    const cals = I.cals.map((k) => {
      const sp = t.sports[k.act];
      const more = all ? `<p class="more"><a href="${rel(from, P.sport(L, k.act))}">${esc(t.whereLink(sp.where))}</a></p>` : '';
      if (k.unseen) return `<div class="cal"><h3>${esc(cap(sp.n))}</h3><p class="note">${esc(t.unseen)}</p>${more}</div>`;
      /* Sous chaque barre : l'initiale du mois, complétée (<i>) quand la frise a la place (seo.css). */
      const bars = k.levels.map((lv, m) => { const ab = cap(t.monthAbbr[m]); return `<li class="${lv == null ? 'lx' : 'l' + lv}${k.off[m] ? ' o' : ''}">${esc(ab[0])}<i>${esc(ab.slice(1))}</i></li>`; }).join('');
      const months = (test) => k.levels.map((lv, m) => (test(lv, m) ? m : -1)).filter((m) => m >= 0);
      const legend = [];
      for (const lv of [3, 2, 1, 0]) {
        const on = months((x, m) => x === lv && !k.off[m]);
        if (on.length) legend.push(`<li class="l${lv}"><b>${esc(t.season[lv])}${colon}</b> ${esc(periode(L, M.ranges(on)))}</li>`);
        const off = months((x, m) => x === lv && k.off[m]);
        if (off.length) legend.push(`<li class="l${lv} o"><b>${esc(t.season[lv])}, ${esc(t.offSeason)}${colon}</b> ${esc(periode(L, M.ranges(off)))}</li>`);
      }
      const none = months((x) => x == null);
      if (none.length) legend.push(`<li class="lx"><b>${esc(t.noData)}${colon}</b> ${esc(periode(L, M.ranges(none)))}</li>`);
      const per = k.top.ranges.length ? periode(L, k.top.ranges) : t.noPeriod;
      return `<div class="cal"><h3>${esc(cap(sp.n))}</h3><p class="per">${esc(cap(per))}</p><ol class="yr" aria-hidden="true">${bars}</ol><ul class="lg">${legend.join('')}</ul>${more}</div>`;
    });
    /* Tableau des douze mois : eau, air max, soleil, jours de pluie, puis houle ou vent selon les sports du spot. */
    const a = c.air || {}, w = c.wave || {}, acts = S.spotSports(s);
    const cols = [
      [t.colWater, t.uTemp, c.sea, 1], [t.colAir, t.uTemp, a.tx, 0], [t.colSun, t.uSun, a.sun, 0], [t.colRain, t.uRain, a.wet, 0],
      acts.some((x) => S.fourth(x) === 'swell') ? [t.colSwell, t.uSwell, w.hs, 1] : null,
      acts.some((x) => S.fourth(x) === 'wind') ? [t.colWind, t.uWind, a.wind, 0] : null,
    ].filter((r) => r && Array.isArray(r[2]) && r[2].some(has));
    const table = cols.length ? `<h3>${esc(t.tableTitle)}</h3><div class="tw"><table><caption>${esc(t.tableCaption(tr[L](s.name, s.id + '.name')))}</caption><thead><tr><th scope="col">${esc(t.colMonth)}</th>${cols.map((r) => `<th scope="col">${esc(r[0])} <small>${esc(r[1])}</small></th>`).join('')}</tr></thead><tbody>${t.months.map((mn, m) => `<tr><th scope="row">${esc(cap(mn))}</th>${cols.map((r) => `<td>${has(r[2][m]) ? num(L, r[2][m], r[3]) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    /* Sources : celles que l'app nomme sous son calendrier (spot-data.js, sources). */
    const parts = [];
    if (c.sea) parts.push(t.srcSea);
    if (c.air && c.air.yrs) parts.push(t.srcAir(c.air.yrs[0], c.air.yrs[1]));
    if (c.wave && c.wave.yrs) parts.push((c.wave.src === 'era5' ? t.srcEra5 : t.srcWw3)(c.wave.yrs[0], c.wave.yrs[1]));
    const ed = /^(\d{4})-(\d{2})$/.exec(D.climateEdition);
    const src = `<p class="src">${esc(t.srcIntro)} ${esc(parts.join(t.srcSep))}.${c.air ? ' ' + esc(t.srcSun) : ''}${c.wave ? ' ' + esc(t.srcSwell) : ''}${ed ? ' ' + esc(t.srcEdition(t.edition(t.months[+ed[2] - 1], ed[1]))) : ''}</p>`;
    const gap = S.desaccord(s, c) ? `<p class="warn">${esc(t.gapNote)}</p>` : '';
    /* À partir de trois sports, les frises se rangent deux par deux sur grand écran (classe « duo »). */
    return `<section class="box when"><h2>${esc(t.whenTitle)}</h2><p class="note">${esc(t.calcNote)}</p>${gap}<div class="cals${cals.length > 2 ? ' duo' : ''}">${cals.join('')}</div>${table}${src}</section>`;
  }

  function spotPage(L, s) {
    const t = T[L], I = info.get(s.id), c = I.c, from = P.spot(L, s.id), w = world(s), cn = clean(s.country);
    const paths = {}; for (const l of LANGS) paths[l] = P.spot(l, s.id);
    const x = (v, f) => tr[L](v, s.id + '.' + f);
    const name = x(s.name, 'name'), loc = x(s.loc, 'loc'), desc = x(s.desc, 'desc'), country = tr[L](cn, 'pays');
    const sports = sportNames(L, s), level = t.levels[s.level];
    const url = BASE + from;
    const title = clip(t.spotTitle(name, join(L, sports), loc), 90);
    const sea = S.extremes(c && c.sea), air = S.extremes(c && c.air && c.air.tx);
    const best = I.mainCal ? periode(L, I.mainCal.top.ranges) : '';
    const forIt = I.mainCal ? t.sports[I.mainCal.act].forIt : '';
    /* Description : le nom et le lieu d'abord (elle reste propre à la fiche), puis la saison et l'eau, puis le texte du spot s'il reste de la place. */
    const metaDesc = clip([`${name}, ${loc}.`, I.good && t.descPeriod(forIt, best), sea && t.descWater(num(L, sea.min), num(L, sea.max)), desc].filter(Boolean).join(' '), 158);
    const ph = I.photo;
    const imgAbs = ph ? BASE + enc(ph.src) : null;
    const cr = crumbs(L, from, [{ name: t.crumbSpots, path: P.spots(L) }].concat(worldCrumb(L, w, cn), [{ name: country, path: P.country(L, w, cn) }, { name, path: from }]));
    const ld = { '@context': 'https://schema.org', '@type': 'TouristAttraction', name, description: desc, url, inLanguage: t.html };
    if (imgAbs) ld.image = imgAbs;
    if (s.coords && isFinite(s.coords.lat) && isFinite(s.coords.lon)) ld.geo = { '@type': 'GeoCoordinates', latitude: s.coords.lat, longitude: s.coords.lon };
    if (s.loc) ld.address = { '@type': 'PostalAddress', addressRegion: loc, addressCountry: country };
    if (sports.length) ld.touristType = sports;

    /* En-tête : photo large, lieu, nom, sports ; sans photo, un panneau clair. */
    const heroTx = `<p class="hero-loc">${esc(loc)}</p><h1>${esc(name)}</h1>${sports.length ? `<ul class="tags">${sports.map((n) => `<li>${esc(cap(n))}</li>`).join('')}</ul>` : ''}`;
    const hero = ph ? photoHero(L, from, s, heroTx, false) : `<header class="hero"><div class="hero-tx">${heroTx}</div></header>`;

    /* En bref : trois ou quatre repères, tous tirés des données de la fiche. Une meilleure barre qui n'est que
       « Possible » est annoncée avec son niveau. */
    const brief = [];
    if (best) brief.push(`<li><span>${esc(t.briefBest(forIt))}</span><b>${esc(cap(best))}${I.good ? '' : ` (${esc(t.season[I.mainCal.top.level].toLowerCase())})`}</b></li>`);
    if (sea) brief.push(`<li><span>${esc(t.briefWater)}</span><b>${esc(t.briefRange(num(L, sea.min), t.months[sea.lo], num(L, sea.max), t.months[sea.hi]))}</b></li>`);
    else if (air) brief.push(`<li><span>${esc(t.briefAir)}</span><b>${esc(t.briefRange(num(L, air.min), t.months[air.lo], num(L, air.max), t.months[air.hi]))}</b></li>`);
    if (level) brief.push(`<li><span>${esc(t.briefLevel)}</span><b>${esc(level)}</b></li>`);
    /* Jauge de danger de l'app, seulement quand elle vient des dangers affichés sur cette page (pas du carnet). */
    const g = D.gauge(s);
    if (g && g.n != null && g.basis === 'catalogue') brief.push(`<li><span>${esc(t.briefDanger)}</span><b>${esc(t.dangerOf(g.n))}<i class="pips p${g.n}"></i></b><small>${esc(t.dangerBy)}</small></li>`);

    /* Y aller : les trois aéroports les plus proches, comme la fiche de l'app. */
    const aps = ((I.acc && I.acc.ap) || []).slice(0, 3);
    const facts = [];
    if (s.waterType && t.waterTypes[s.waterType]) facts.push([t.factWater, t.waterTypes[s.waterType]]);
    if (s.coords && isFinite(s.coords.lat) && isFinite(s.coords.lon)) {
      const approx = s.coordinatePrecision && !/exact|precise/.test(s.coordinatePrecision) ? ` (${t.approx})` : '';
      facts.push([t.factCoords, `${s.coords.lat.toFixed(2)}, ${s.coords.lon.toFixed(2)}${approx}`]);
    }
    const factsHtml = facts.length ? `<dl class="facts">${facts.map((r) => `<div><dt>${esc(r[0])}${L === 'fr' ? ' :' : ':'}</dt> <dd>${esc(r[1])}</dd></div>`).join('')}</dl>` : '';
    const go = aps.length || facts.length ? `<section class="box go"><h2>${esc(t.goTitle)}</h2>${aps.length ? `<ul class="aps">${aps.map((p) => `<li><b>${esc(p[1])}</b><span>${esc([p[0], p[2], p[4] ? t.intl : ''].filter(Boolean).join(', '))}</span><em>${esc(t.km(num(L, p[3])))}</em></li>`).join('')}</ul><p class="note">${esc(t.goNote)}</p>` : ''}${factsHtml}</section>` : '';

    const dl = (s.dangers || []).filter((d) => d && d[1]);
    const dangers = dl.length ? `<section class="box"><h2>${esc(t.dangersTitle)}</h2><ul class="list">${dl.map((d, i) => `<li>${esc(x(d[1], 'dangers.' + i))}</li>`).join('')}</ul></section>` : '';
    const tip = s.tip ? `<section class="box tip"><h2>${esc(t.tipTitle)}</h2><p>${esc(x(s.tip, 'tip'))}</p></section>` : '';
    const sl = s.source || {}, sep = L === 'fr' ? ' : ' : ': ';
    const source = sl.label ? `<p class="note">${esc(t.source)}${sep}${sl.url ? `<a href="${esc(sl.url)}" rel="noopener nofollow">${esc(x(sl.label, 'source'))}</a>` : esc(x(sl.label, 'source'))}.</p>` : '';

    /* Spots voisins : les six suivants du même pays, dans l'ordre du catalogue (pas un classement). */
    const list = tree[w][cn], idx = list.findIndex((o) => o.id === s.id), near = [];
    for (let k = 1; near.length < 6 && k <= list.length; k++) { const o = list[(idx + k) % list.length]; if (o.id !== s.id && !near.includes(o)) near.push(o); }
    const nearHtml = near.length ? `<section class="sec near"><h2>${esc(t.others(country))}</h2><ul class="cards">${near.map((o) => card(L, from, o, `<p>${esc(cap(join(L, sportNames(L, o))))}</p>`)).join('')}</ul></section>` : '';

    const body = [
      `<article class="wrap">`,
      cr.html,
      hero,
      brief.length ? `<section class="box brief"><h2>${esc(t.brief)}</h2><ul>${brief.join('')}</ul></section>` : '',
      `<div class="cols"><div>`,
      `<p class="lead">${esc(desc)}</p>`,
      seasonBlock(L, from, s),
      `</div><div>`,
      go, dangers, tip, source,
      `</div></div>`,
      cta(L, from, s.id),
      nearHtml,
      `</article>`,
    ].filter(Boolean).join('\n');
    return { from, paths, html: layout(L, { from, paths, title, description: metaDesc, ogImage: imgAbs, ogType: 'article', jsonld: [ld, cr.ld], body }) };
  }

  /* ---------- Listes : tous les spots, un monde, un pays ---------- */
  const count = (w) => Object.values(tree[w]).reduce((n, a) => n + a.length, 0);
  const listHero = (h1, lead, art, from) => `<header class="hero${art ? ' has-art' : ''}"><div class="hero-tx">${art ? `<img class="hero-art" src="${up(from)}assets/ui/sports/${art}.webp" alt="" width="384" height="384">` : ''}<h1>${esc(h1)}</h1><p class="hero-lead">${esc(lead)}</p></div></header>`;
  function spotsIndex(L) {
    const t = T[L], from = P.spots(L), paths = {}; for (const l of LANGS) paths[l] = P.spots(l);
    const cr = crumbs(L, from, [{ name: t.crumbSpots, path: from }]);
    const tiles = worlds.map((w) => `<li><a href="${rel(from, P.world(L, w))}">${esc(t.worlds[w])}<span>${esc(t.nSpots(count(w)))}, ${esc(t.nCountries(Object.keys(tree[w]).length))}</span></a></li>`).join('');
    const whenLink = all ? `<section class="sec"><h2>${esc(t.whenHomeH1)}</h2><p class="pills">${sportsOn.map((a) => `<a href="${rel(from, P.sport(L, a))}">${esc(cap(t.sports[a].n))}</a>`).join('')}</p></section>` : '';
    const body = `<div class="wrap">\n${cr.html}\n${listHero(t.spotsH1, t.spotsLead(spots.length), null, from)}\n<section class="sec"><ul class="tiles">${tiles}</ul></section>\n${whenLink}\n${cta(L, from, null)}\n</div>`;
    return { from, paths, html: layout(L, { from, paths, title: t.spotsTitle, description: t.spotsDesc(spots.length), jsonld: [cr.ld], body }) };
  }
  function worldPage(L, w) {
    const t = T[L], from = P.world(L, w), paths = {}; for (const l of LANGS) paths[l] = P.world(l, w);
    const countries = Object.keys(tree[w]).sort((a, b) => alpha(tr[L](a, 'pays'), tr[L](b, 'pays')));
    const total = count(w);
    const cr = crumbs(L, from, [{ name: t.crumbSpots, path: P.spots(L) }, { name: t.worlds[w], path: from }]);
    const tiles = countries.map((c) => `<li><a href="${rel(from, P.country(L, w, c))}">${esc(tr[L](c, 'pays'))}<span>${esc(t.nSpots(tree[w][c].length))}</span></a></li>`).join('');
    const body = `<div class="wrap">\n${cr.html}\n${listHero(t.worldH1(t.worlds[w]), t.worldLead(total, countries.length), null, from)}\n<section class="sec"><ul class="tiles">${tiles}</ul></section>\n${cta(L, from, null)}\n</div>`;
    return { from, paths, html: layout(L, { from, paths, title: t.worldTitle(t.worlds[w]), description: t.worldDesc(total, t.worlds[w], countries.length), jsonld: [cr.ld], body }) };
  }
  function countryPage(L, w, c) {
    const t = T[L], from = P.country(L, w, c), paths = {}; for (const l of LANGS) paths[l] = P.country(l, w, c);
    const cname = tr[L](c, 'pays');
    const list = tree[w][c].slice().sort((a, b) => alpha(tr[L](a.name, a.id + '.name'), tr[L](b.name, b.id + '.name')));
    const cr = crumbs(L, from, [{ name: t.crumbSpots, path: P.spots(L) }].concat(worldCrumb(L, w, c), [{ name: cname, path: from }]));
    const cards = list.map((s) => {
      const I = info.get(s.id), lvl = s.level !== 'variable' && t.levels[s.level], pl = place(L, s);
      const best = I.good ? `<p class="best">${esc(cap(t.cardBest(t.sports[I.good.act].n, periode(L, I.good.top.ranges))))}</p>` : '';
      return card(L, from, s, `${pl ? `<p>${esc(pl)}</p>` : ''}<p>${esc(cap(join(L, sportNames(L, s))))}${lvl ? ` (${esc(lvl.toLowerCase())})` : ''}</p>${best}`);
    }).join('');
    const names = list.slice(0, 4).map((s) => tr[L](s.name, s.id + '.name')).join(', ');
    /* En tête, la photo du premier spot du pays qui en a une (ordre alphabétique, pas un choix), nommé dans le crédit. */
    const shown = list.find((s) => { const ph = info.get(s.id).photo; return ph && ph.p.label !== 'Illustration' && ph.w >= 900; });
    const lead = t.countryLead(list.length, worldCrumb(L, w, c).length ? t.worlds[w] : '');
    const hero = shown ? photoHero(L, from, shown, `<h1>${esc(t.countryH1(cname))}</h1>`, true) + `\n<p class="lead intro">${esc(lead)}</p>` : listHero(t.countryH1(cname), lead, null, from);
    const body = `<div class="wrap">\n${cr.html}\n${hero}\n<section class="sec"><ul class="cards">${cards}</ul></section>\n${cta(L, from, null)}\n</div>`;
    const ogImage = shown ? BASE + enc(info.get(shown.id).photo.src) : null;
    return { from, paths, html: layout(L, { from, paths, title: t.countryTitle(cname), description: clip(t.countryDesc(list.length, cname, names, list.length > 4), 158), ogImage, jsonld: [cr.ld], body }) };
  }

  /* ---------- Où partir quand ---------- */
  const fourthLabel = (L, a) => (S.fourth(a) === 'wind' ? T[L].colWind : T[L].colSwell);
  const countriesOf = (list) => new Set(list.map((s) => continent(s) + '|' + clean(s.country))).size;
  function whenHome(L) {
    const t = T[L], from = P.when(L), paths = {}; for (const l of LANGS) paths[l] = P.when(l);
    const cr = crumbs(L, from, [{ name: t.navWhen, path: from }]);
    const blocks = sportsOn.map((a) => {
      const sp = t.sports[a];
      const pills = monthPages[a].map((l, m) => (l.length ? `<a href="${rel(from, P.month(L, a, m))}">${esc(cap(t.months[m]))}<small>${l.length}</small></a>` : '')).join('');
      return `<div class="sport"><img src="${up(from)}assets/ui/sports/${a}.webp" alt="" width="384" height="384" loading="lazy"><h2><a href="${rel(from, P.sport(L, a))}">${esc(cap(sp.n))}</a></h2><p class="note">${esc(sp.where)}</p><p class="pills">${pills}</p></div>`;
    }).join('\n');
    const body = `<div class="wrap">\n${cr.html}\n${listHero(t.whenHomeH1, t.whenHomeLead, null, from)}\n<section class="sec">${blocks}</section>\n<section class="sec"><h2>${esc(t.methodTitle)}</h2><p class="note">${esc(t.calcNote)} ${esc(t.srcMonth)}</p></section>\n${cta(L, from, null)}\n</div>`;
    return { from, paths, html: layout(L, { from, paths, title: t.whenHomeTitle, description: t.whenHomeDesc, jsonld: [cr.ld], body }) };
  }
  const sportPills = (L, from, cur, to, label) => `<div class="pick"><span>${esc(label)}</span><p class="pills">${sportsOn.map((a) => (a === cur ? `<b>${esc(cap(T[L].sports[a].n))}</b>` : to(a) ? `<a href="${rel(from, to(a))}">${esc(cap(T[L].sports[a].n))}</a>` : '')).join('')}</p></div>`;
  function sportPage(L, a) {
    const t = T[L], sp = t.sports[a], from = P.sport(L, a), paths = {}; for (const l of LANGS) paths[l] = P.sport(l, a);
    const cr = crumbs(L, from, [{ name: t.navWhen, path: P.when(L) }, { name: cap(sp.n), path: from }]);
    const tiles = monthPages[a].map((l, m) => (l.length ? `<li><a href="${rel(from, P.month(L, a, m))}">${esc(cap(t.months[m]))}<span>${esc(t.monthStat(l.length, countriesOf(l)))}</span></a></li>` : '')).join('');
    const body = `<div class="wrap">\n${cr.html}\n${listHero(t.sportH1(sp.where), t.sportLead(sp.spots), a, from)}\n<section class="sec"><ul class="tiles">${tiles}</ul></section>\n${sportPills(L, from, a, (b) => P.sport(L, b), t.allSports)}\n<section class="sec"><h2>${esc(t.methodTitle)}</h2><p class="note">${esc(t.calcNote)} ${esc(t.srcMonth)}</p></section>\n${cta(L, from, null)}\n</div>`;
    return { from, paths, html: layout(L, { from, paths, title: t.sportTitle(sp.where), description: t.sportDesc(sp.spots), jsonld: [cr.ld], body }) };
  }
  function monthPage(L, a, m) {
    const t = T[L], sp = t.sports[a], from = P.month(L, a, m), paths = {}; for (const l of LANGS) paths[l] = P.month(l, a, m);
    const list = monthPages[a][m], mn = t.months[m], k = countriesOf(list), f4 = S.fourth(a);
    const cr = crumbs(L, from, [{ name: t.navWhen, path: P.when(L) }, { name: cap(sp.n), path: P.sport(L, a) }, { name: cap(mn), path: from }]);
    /* Les mêmes quatre mesures, dans le même ordre, sur chaque carte : eau, air, jours de pluie, houle ou vent. */
    const measures = (s) => {
      const d = M.month(info.get(s.id).c, m);
      const cell = (label, v) => `<div><dt>${esc(label)}</dt><dd>${v}</dd></div>`;
      return `<dl class="ms">${cell(t.colWater, has(d.sea) ? num(L, d.sea, 1) + ' °C' : '–')}${cell(t.colAir, has(d.tx) ? num(L, d.tx) + ' °C' : '–')}${cell(t.colRain, has(d.wet) ? esc(t.days(num(L, d.wet))) : '–')}${f4 === 'wind' ? cell(t.colWind, has(d.wind) ? num(L, d.wind) + ' km/h' : '–') : cell(t.colSwell, has(d.hs) ? num(L, d.hs, 1) + ' m' : '–')}</dl>`;
    };
    /* Continent, puis pays, puis spot : ordre alphabétique, jamais un classement. */
    const groups = {};
    for (const s of list) ((groups[continent(s)] = groups[continent(s)] || {})[clean(s.country)] = groups[continent(s)][clean(s.country)] || []).push(s);
    const conts = Object.keys(groups).sort((x, y) => alpha(t.worlds[x], t.worlds[y]));
    const sections = conts.map((w) => {
      const cs = Object.keys(groups[w]).sort((x, y) => alpha(tr[L](x, 'pays'), tr[L](y, 'pays')));
      /* Un bloc par pays, large d'autant de colonnes qu'il a de spots (« n1 » à « n4 ») : les petits pays se suivent
         sur la même ligne, dans l'ordre alphabétique, au lieu de laisser des lignes presque vides. */
      return `<section class="sec grp" id="${w}"><h2>${esc(t.worlds[w])}</h2><div class="ctrs">` + cs.map((c) => {
        const ss = groups[w][c].slice().sort((x, y) => alpha(tr[L](x.name, x.id + '.name'), tr[L](y.name, y.id + '.name')));
        return `<div class="ctry n${Math.min(4, ss.length)}"><h3><a href="${rel(from, P.country(L, world(ss[0]), c))}">${esc(tr[L](c, 'pays'))}</a></h3><ul class="cards">${ss.map((s) => { const pl = place(L, s); return card(L, from, s, (pl ? `<p>${esc(pl)}</p>` : '') + measures(s), a); }).join('')}</ul></div>`;
      }).join('') + '</div></section>';
    }).join('\n');
    const jump = `<div class="pick"><span>${esc(t.jump)}</span><p class="pills">${conts.map((w) => `<a href="#${w}">${esc(t.worlds[w])}<small>${Object.values(groups[w]).reduce((n, x) => n + x.length, 0)}</small></a>`).join('')}</p></div>`;
    const monthsNav = `<div class="pick"><span>${esc(t.allMonths)}</span><p class="pills">${t.months.map((x, i) => (i === m ? `<b>${esc(cap(x))}</b>` : monthPages[a][i].length ? `<a href="${rel(from, P.month(L, a, i))}">${esc(cap(x))}</a>` : '')).join('')}</p></div>`;
    /* À garder pour plus tard : les pays où aucun spot de ce sport n'est en saison ce mois-ci, avec les mois où ils le sont. */
    const byCountry = {};
    for (const x of bySport[a]) { const id = world(x.s) + '|' + clean(x.s.country); (byCountry[id] = byCountry[id] || []).push(x.cal); }
    const later = Object.keys(byCountry).map((id) => {
      const cals = byCountry[id];
      if (cals.some((cal) => S.enSaison(cal, m))) return null;
      const months = Array.from({ length: 12 }, (_, i) => i).filter((i) => cals.some((cal) => S.enSaison(cal, i)));
      if (!months.length) return null;
      const [w, c] = id.split('|');
      return { w, c, name: tr[L](c, 'pays'), text: t.laterIn(periode(L, M.ranges(months))) };
    }).filter(Boolean).sort((x, y) => alpha(x.name, y.name));
    const laterHtml = later.length ? `<section class="sec box later"><h2>${esc(t.laterTitle)}</h2><p>${esc(t.laterLead(sp.spots, mn))}</p><ul>${later.map((x) => `<li><a href="${rel(from, P.country(L, x.w, x.c))}">${esc(x.name)}</a><span>${esc(x.text)}</span></li>`).join('')}</ul></section>` : '';
    const near = (i) => (monthPages[a][i].length ? `<a href="${rel(from, P.month(L, a, i))}">${esc(cap(t.months[i]))}</a>` : '');
    const after = `<section class="sec"><h2>${esc(t.afterTitle(mn))}</h2><p class="next">${near((m + 1) % 12)}${near((m + 2) % 12)}</p>${sportPills(L, from, a, (b) => (monthPages[b][m].length ? P.month(L, b, m) : null), t.otherSports(mn))}</section>`;
    const method = `<section class="sec"><h2>${esc(t.methodTitle)}</h2><p class="note">${esc(t.monthRule(mn, sp.forIt))} ${esc(t.srcMonth)}</p></section>`;
    const body = `<div class="wrap">\n${cr.html}\n${listHero(t.monthH1(sp.where, mn), t.monthLead(list.length, sp.spots, mn, k), a, from)}\n${monthsNav}\n${jump}\n${sections}\n${laterHtml}\n${after}\n${method}\n${cta(L, from, null)}\n</div>`;
    const fourthWord = fourthLabel(L, a).toLowerCase();
    return { from, paths, html: layout(L, { from, paths, title: t.monthTitle(sp.where, mn, list.length), description: t.monthDesc(list.length, sp.spots, mn, k, fourthWord), jsonld: [cr.ld], body }) };
  }

  /* ---------- Écriture ---------- */
  for (const dir of all ? ['spot', 'spots', 'en', 'es', 'quand-partir'] : ['spot', 'spots']) rmrf(dir);
  /* Ordre du plan du site : les fiches, l'index des spots, puis chaque monde et ses pays, puis « où partir ». */
  const pages = [];
  for (const s of spots) pages.push((L) => spotPage(L, s));
  pages.push((L) => spotsIndex(L));
  for (const w of worlds) {
    pages.push((L) => worldPage(L, w));
    for (const c of Object.keys(tree[w]).sort(alpha)) pages.push((L) => countryPage(L, w, c));
  }
  if (all) {
    pages.push((L) => whenHome(L));
    for (const a of sportsOn) {
      pages.push((L) => sportPage(L, a));
      for (let m = 0; m < 12; m++) if (monthPages[a][m].length) pages.push((L) => monthPage(L, a, m));
    }
  }
  const entries = [];
  let bytes = 0;
  for (const make of pages) for (const L of langs) {
    const p = make(L);
    write(p.from + 'index.html', p.html);
    bytes += Buffer.byteLength(p.html);
    entries.push({ L, from: p.from, paths: p.paths });
  }
  if (manques.length) {
    const seen = new Set(), lines = [];
    for (const x of manques) { const k = x.lang + '|' + x.text; if (!seen.has(k)) { seen.add(k); lines.push(`  [${x.lang}] ${x.where} : ${x.text.slice(0, 120)}`); } }
    throw Error(`build-seo : ${lines.length} texte(s) sans traduction (locales/translations/<langue>.json, ou NOMS_PROPRES dans scripts/seo-textes.cjs si c'est un nom propre identique dans les trois langues) :\n` + lines.slice(0, 60).join('\n') + (lines.length > 60 ? `\n  … et ${lines.length - 60} autres` : ''));
  }

  /* Plan du site : une adresse par page ; en construction complète, chaque langue et ses alternates hreflang. */
  const link = (l, href) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(href)}"/>`;
  const rows = entries.map((e) => `  <url><loc>${esc(BASE + e.from)}</loc>${all ? LANGS.map((l) => link(l, BASE + e.paths[l])).join('') + link('x-default', BASE + e.paths.en) : ''}</url>`);
  const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${all ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ''}>\n  <url><loc>${esc(BASE)}</loc></url>\n${rows.join('\n')}\n</urlset>\n`;
  write('sitemap.xml', sm);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
  console.log(`build-seo: ${spots.length} spots, ${entries.length + 1} URLs${all ? ` (${langs.join(', ')})` : ''}, ${Math.round(bytes / 1024)} Ko, base ${BASE}${OUT === ROOT ? '' : ', dans ' + path.relative(process.cwd(), OUT)}`);
  return { pages: entries.length, bytes };
}

function cli(argv) {
  const o = { all: false, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') o.all = true;
    else if (a === '--out') o.out = argv[++i];
    else if (a.startsWith('--out=')) o.out = a.slice(6);
    else throw Error('build-seo : option inconnue « ' + a + ' » (options : --all, --out <dossier>)');
  }
  if (o.out === undefined || o.out === '') throw Error('build-seo : --out demande un dossier');
  return o;
}

if (require.main === module) {
  try { main(cli(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exit(1); }
} else module.exports = { main };
