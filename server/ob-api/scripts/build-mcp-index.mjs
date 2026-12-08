// Produit server/ob-api/src/mcp-index.js : l'index public, en LECTURE SEULE, que le connecteur pour les agents
// (src/mcp.js, POST /api/v1/mcp) consulte. Sources : data/catalog.json (spots), data/seasons.json (meilleurs mois),
// data/spot-guides.json et .en.json (saison racontée), data/country-guide.json (guide des pays). Les mêmes données
// que le site public oceanbuddy.app : rien de privé, rien d'inventé, aucun retour de membre (ceux-là sont lus en direct).
// Choix : un index construit ici plutôt qu'un appel réseau vers oceanbuddy.app/data/*.json : pas de dépendance réseau,
// pas d'analyse de 1,7 Mo à chaque démarrage, testé hors ligne, et la même voie que src/spots-retours.js.
// À relancer après chaque changement du catalogue : node server/ob-api/scripts/build-mcp-index.mjs
// Le test tests/ob-api-mcp.test.mjs vérifie que le fichier produit correspond aux données.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..', '..', '..');

const WORLDS = ['fr', 'eu', 'as', 'oc', 'af', 'na', 'sa'];
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// Même découpage d'adresse que scripts/build-seo.cjs (pages /spots/<monde>/<pays>/).
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'autre';
function paysAdresse(spot) {
  const parts = clean(spot.loc).split(',').map((x) => x.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : 'Autre';
}
function couper(s, n) {
  s = clean(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const stop = cut.lastIndexOf('. ');
  if (stop > n * 0.55) return cut.slice(0, stop + 1);
  return cut.replace(/\s+\S*$/, '') + '…';
}
const trois = (o) => (o && typeof o === 'object' ? { fr: clean(o.fr), en: clean(o.en || o.fr), es: clean(o.es || o.en || o.fr) } : null);

/** Noms anglais et espagnols des pays du catalogue (Intl, au build seulement), pour qu'un agent trouve « South Africa ». */
function nomsPays(noms) {
  const fr = new Intl.DisplayNames(['fr'], { type: 'region' });
  const en = new Intl.DisplayNames(['en'], { type: 'region' });
  const es = new Intl.DisplayNames(['es'], { type: 'region' });
  const parFr = new Map();
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const a of L) for (const b of L) {
    const code = a + b;
    let n;
    try { n = fr.of(code); } catch { continue; }
    if (n && n !== code) parFr.set(slug(n), code);
  }
  const ALIAS = { 'salvador': 'SV', 'la-reunion': 'RE', 'maurice': 'MU', 'saint-vincent-et-les-grenadines': 'VC', 'grenadines': 'VC', 'bonaire': 'BQ', 'hong-kong': 'HK', 'vietnam': 'VN' };
  const out = {};
  for (const nom of noms) {
    const code = parFr.get(slug(nom)) ?? ALIAS[slug(nom)] ?? null;
    out[nom] = code ? { code, en: en.of(code), es: es.of(code) } : { code: null, en: nom, es: nom };
  }
  return out;
}

export function construireIndex({ catalogue, saisons, guides, guidesEn, pays, base }) {
  const spots = [...catalogue].filter((s) => typeof s.id === 'string' && /^[a-z0-9][a-z0-9_-]{1,79}$/.test(s.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Pages pays du site, comme scripts/build-seo.cjs (doublons de nom dans un même monde : suffixe -2).
  const arbre = {};
  for (const s of spots) {
    const w = WORLDS.includes(s.world) ? s.world : 'eu';
    ((arbre[w] ??= {})[paysAdresse(s)] ??= []).push(s);
  }
  const pageDe = new Map(); // `${monde}|${pays d'adresse}` -> URL
  for (const w of Object.keys(arbre)) {
    const used = new Set();
    for (const c of Object.keys(arbre[w]).sort((a, b) => a.localeCompare(b, 'fr'))) {
      let cs = slug(c);
      while (used.has(cs)) cs += '-2';
      used.add(cs);
      pageDe.set(`${w}|${c}`, `${base}spots/${w}/${cs}/`);
    }
  }
  const sortie = [];
  const pagesPays = {};
  for (const s of spots) {
    const w = WORLDS.includes(s.world) ? s.world : 'eu';
    const g = guides.spots?.[s.id] ?? null, ge = guidesEn.spots?.[s.id] ?? null;
    const mois = Array.isArray(saisons[s.id]) ? saisons[s.id].filter((m) => Number.isInteger(m) && m >= 0 && m <= 11).map((m) => m + 1) : [];
    const page = pageDe.get(`${w}|${paysAdresse(s)}`);
    const pays = clean(s.country) || paysAdresse(s);
    if (page && (paysAdresse(s) === pays || !pagesPays[pays])) pagesPays[pays] = page;
    sortie.push({
      id: s.id,
      n: clean(s.name),
      l: clean(s.loc),
      c: pays,
      w,
      lv: ['debutant', 'intermediaire', 'expert'].includes(s.level) ? s.level : 'variable',
      d: Number.isInteger(s.danger) ? Math.min(4, Math.max(0, s.danger)) : null, // null = « Danger non évalué » (jamais une valeur rassurante)
      sp: (s.sports ?? []).filter((x) => typeof x === 'string'),
      m: mois,
      sf: g?.season ? clean(g.season) : null,
      se: ge?.season ? clean(ge.season) : null,
      ds: couper(s.desc, 420),
      dg: (s.dangers ?? []).map((x) => clean(Array.isArray(x) ? x[1] : x)).filter(Boolean).slice(0, 6),
      t: s.tip ? clean(s.tip) : null,
      ve: s.editorialStatus === 'reviewed',
    });
  }
  const noms = nomsPays(Object.keys(pays.countries ?? {}).concat(sortie.map((s) => s.c)).filter((v, i, a) => a.indexOf(v) === i).sort());
  const outPays = {};
  for (const [nom, info] of Object.entries(noms)) {
    const g = pays.countries?.[nom];
    const brief = {};
    for (const [k, v] of Object.entries(g?.brief ?? {})) {
      const t = trois(v);
      if (t?.fr) brief[k] = { ...t, src: v.src?.url ?? null };
    }
    const sports = {};
    for (const [k, v] of Object.entries(g?.sports ?? {})) {
      sports[k] = {
        story: trois(v.story),
        tips: (v.tips ?? []).map(trois).filter((x) => x?.fr).slice(0, 6),
        sources: (v.sources ?? []).map((x) => (typeof x === 'string' ? x : x?.url)).filter((u) => typeof u === 'string' && u.startsWith('https://')).slice(0, 6),
      };
    }
    outPays[nom] = { code: info.code, en: info.en, es: info.es, page: pagesPays[nom] ?? null, revu: g?.reviewed ?? null, brief, sports };
  }
  return { base, spots: sortie, pays: outPays };
}

export function texteModule(index) {
  return `// FICHIER PRODUIT par server/ob-api/scripts/build-mcp-index.mjs depuis data/*.json : ne pas modifier à la main.\n` +
    `// Index public du connecteur pour les agents (src/mcp.js) : spots, saisons, guide des pays. Lecture seule.\n` +
    `export default ${JSON.stringify(index)};\n`;
}

export function lireDonnees() {
  const lire = (f) => JSON.parse(readFileSync(join(racine, 'data', f), 'utf8'));
  return {
    catalogue: lire('catalog.json'),
    saisons: lire('seasons.json'),
    guides: lire('spot-guides.json'),
    guidesEn: lire('spot-guides.en.json'),
    pays: lire('country-guide.json'),
    base: 'https://oceanbuddy.app/', // adresse publique (scripts/site-base.cjs) : les liens donnés aux agents pointent toujours ici
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const index = construireIndex(lireDonnees());
  const texte = texteModule(index);
  writeFileSync(join(ici, '..', 'src', 'mcp-index.js'), texte);
  console.log(`${index.spots.length} spots et ${Object.keys(index.pays).length} pays écrits dans src/mcp-index.js (${Math.round(texte.length / 1024)} Ko)`);
}
