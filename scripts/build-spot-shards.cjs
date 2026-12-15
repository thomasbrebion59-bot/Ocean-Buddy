#!/usr/bin/env node
/* Lots de données des fiches : ouvrir une fiche ne charge que les données de son pays, plus celles de tous les spots.
 *
 *   node scripts/build-spot-shards.cjs            écrit assets/data/lots/ et l’empreinte du sommaire dans spot-data.js
 *   node scripts/build-spot-shards.cjs --check    n’écrit rien ; sort en erreur si les lots ne sont plus à jour
 *
 * À lancer APRÈS build-climate.py, build-access.py, build-wildlife.py et build-spot-guides.cjs : ce script ne lit que
 * leurs vues navigateur (assets/data/spot-climate.js, spot-access.js, spot-wildlife.js, spot-guides.js, .en.js, .es.js)
 * et catalog-runtime.js. Les fichiers complets restent la référence : Poulpy, la page d’un pays, le comparateur et les
 * voyages les chargent toujours. Un lot n’est qu’un morceau de ces fichiers, à l’identique (tests/spot-shards.test.js).
 *
 * Découpage : un lot par pays (champ country du catalogue, celui que lit l’app). Un pays dont un fichier dépasserait
 * PLAFOND est recoupé en deux par la géographie (longitude ou latitude, selon sa plus grande étendue), autant de fois
 * qu’il le faut. Pas un fichier par spot : l’app se met à jour fichier par fichier.
 *
 * Par lot, quatre fichiers dans assets/data/lots/ :
 *   <lot>.js       climat, accès (avec les pays cités) et faune (avec les espèces citées) ;
 *   <lot>.fr.js    carnet en français (avec les repères des pays cités) ;
 *   <lot>.en.js, <lot>.es.js    textes du carnet en anglais et en espagnol, posés sur le français.
 * Et un sommaire, index.js (moins de 15 Ko, chargé avec la première fiche) :
 *   pays   pays entier dans un seul lot : nom du pays -> lot ;
 *   spots  pays recoupés : lot -> identifiants de ses spots, séparés par une espace ;
 *   v      empreinte de chaque lot (ses quatre fichiers) : elle change l’adresse du lot dès que son contenu change
 *          (assets/data/ est gardé en cache quelques minutes, puis revérifié : cloudflare/_headers) ;
 *   meta, edition   en-têtes des fichiers complets, repris tels quels dans les globales que remplissent les lots.
 */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const DIR = 'assets/data/lots';
const PLAFOND = 120 * 1024; // octets bruts : aucun fichier de lot au-dessus
const SOMMAIRE_MAX = 15 * 1024;
const LANGS = ['fr', 'en', 'es'];
const SOURCES = {
  climate: ['assets/data/spot-climate.js', 'OCEAN_CLIMATE'],
  access: ['assets/data/spot-access.js', 'OCEAN_ACCESS'],
  wild: ['assets/data/spot-wildlife.js', 'OCEAN_WILDLIFE'],
  fr: ['assets/data/spot-guides.js', 'OCEAN_SPOT_GUIDES'],
  en: ['assets/data/spot-guides.en.js', 'OCEAN_SPOT_GUIDES_EN'],
  es: ['assets/data/spot-guides.es.js', 'OCEAN_SPOT_GUIDES_ES']
};
const HEAD = '/* Généré par scripts/build-spot-shards.cjs. Ne pas modifier à la main. */\n';

/* Une vue navigateur (« window.X = … ») lue comme le navigateur la lit, puis ramenée en objets ordinaires.
   structuredClone, pas JSON : JSON.stringify écrit le zéro négatif « 0 », alors que le climat en contient (-0.0, une
   température arrondie depuis −0,04) et que la fiche l’affiche « -0 ». Un lot doit rendre la même valeur, au signe près. */
function view(root, file, name) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
  if (ctx.window[name] === undefined) throw Error(`${file} ne définit pas window.${name}`);
  return structuredClone(ctx.window[name]);
}
/* JSON compact qui garde le zéro négatif (écrit -0, relu -0 par le navigateur). */
function dump(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : JSON.stringify(v);
  if (typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(dump).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + dump(v[k])).join(',') + '}';
}
const bytes = s => Buffer.byteLength(s);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const lotFile = (stem, data) => `${HEAD}(window.OCEAN_SPOT_LOTS=window.OCEAN_SPOT_LOTS||{})[${JSON.stringify(stem)}]=${dump(data)};\n`;
const slug = v => String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* Calcule tous les fichiers sans rien écrire : { files: { nom: contenu }, index, lots, warnings }. */
function plan(root = ROOT) {
  const catalog = view(root, 'catalog-runtime.js', 'OCEAN_CATALOG');
  const D = Object.fromEntries(Object.entries(SOURCES).map(([k, [file, name]]) => [k, view(root, file, name)]));
  const warnings = [];

  /* Morceaux d’un groupe de spots, dans l’ordre du catalogue. */
  const neutral = spots => {
    const climate = {}, aSpots = {}, aCountries = {}, wSpots = {}, taxa = {};
    for (const { id } of spots) {
      if (D.climate.spots[id] !== undefined) climate[id] = D.climate.spots[id];
      const a = D.access.spots[id];
      if (a !== undefined) { aSpots[id] = a; if (a && a.cc && D.access.countries[a.cc] !== undefined) aCountries[a.cc] = D.access.countries[a.cc]; }
      const w = D.wild.spots[id];
      if (w !== undefined) { wSpots[id] = w; for (const row of (w && w.sp) || []) if (D.wild.taxa[row[0]] !== undefined) taxa[row[0]] = D.wild.taxa[row[0]]; }
    }
    return { climate: { spots: climate }, access: { countries: aCountries, spots: aSpots }, wild: { taxa, spots: wSpots } };
  };
  /* Carnet : les repères du pays du catalogue et de celui que la fiche de carnet corrige (champ c du français). */
  const guide = (spots, lang) => {
    const countries = {}, out = {};
    for (const s of spots) {
      if (D[lang].spots[s.id] !== undefined) out[s.id] = D[lang].spots[s.id];
      for (const name of [D.fr.spots[s.id] && D.fr.spots[s.id].c, s.country]) if (name && D[lang].countries[name] !== undefined) countries[name] = D[lang].countries[name];
    }
    return { countries, spots: out };
  };
  const order = new Map(catalog.map((s, i) => [s.id, i]));
  const parts = spots => {
    const list = [...spots].sort((a, b) => order.get(a.id) - order.get(b.id));
    return { '': neutral(list), ...Object.fromEntries(LANGS.map(l => [l, guide(list, l)])) };
  };
  const heaviest = spots => Math.max(...Object.entries(parts(spots)).map(([k, d]) => bytes(lotFile('x' + (k && '.' + k), d))));
  /* Poids d’un spot dans son lot (ses propres relevés), pour couper un pays en deux moitiés de poids voisin. */
  const weight = s => bytes(dump(neutral([s]))) + bytes(dump(guide([s], 'fr')));
  const num = v => (Number.isFinite(v) ? v : 0);
  function split(spots) {
    if (spots.length < 2 || heaviest(spots) <= PLAFOND) return [spots];
    const lat = spots.map(s => num(s.coords && s.coords.lat)), lon = spots.map(s => num(s.coords && s.coords.lon));
    const span = v => Math.max(...v) - Math.min(...v), mid = (Math.max(...lat) + Math.min(...lat)) / 2;
    const axis = span(lon) * Math.cos(mid * Math.PI / 180) >= span(lat) ? 'lon' : 'lat';
    const sorted = [...spots].sort((a, b) => num(a.coords && a.coords[axis]) - num(b.coords && b.coords[axis]) || (a.id < b.id ? -1 : 1));
    const w = sorted.map(weight), half = w.reduce((a, b) => a + b, 0) / 2;
    let cut = 1, acc = 0;
    for (let i = 0; i < sorted.length; i++) { acc += w[i]; if (acc >= half) { cut = i + 1; break; } }
    cut = Math.min(Math.max(cut, 1), sorted.length - 1);
    return [...split(sorted.slice(0, cut)), ...split(sorted.slice(cut))];
  }

  /* Pays du catalogue, dans l’ordre du catalogue. */
  const byCountry = new Map();
  for (const s of catalog) {
    const c = typeof s.country === 'string' ? s.country.trim() : '';
    if (!c || c !== s.country) { warnings.push(`${s.id} : pas de pays dans le catalogue, il restera servi par les fichiers complets`); continue; }
    if (!byCountry.has(c)) byCountry.set(c, []);
    byCountry.get(c).push(s);
  }
  /* Nom d’un lot : le code ISO du pays (relevé dans les données d’accès) s’il est unique, sinon le nom du pays en minuscules. */
  const codeOf = spots => { const set = new Set(spots.map(s => D.access.spots[s.id] && D.access.spots[s.id].cc).filter(Boolean)); return set.size === 1 ? [...set][0].toLowerCase() : ''; };
  const names = new Set(), files = {}, lots = [];
  const index = { meta: { climate: D.climate.meta, access: D.access.meta, wild: D.wild.meta }, edition: D.fr.edition, pays: {}, spots: {}, v: {} };
  for (const [country, spots] of byCountry) {
    let base = codeOf(spots);
    if (!/^[a-z]{2}$/.test(base) || names.has(base)) base = slug(country);
    if (!base || names.has(base)) throw Error(`Nom de lot introuvable ou en double pour le pays « ${country} »`);
    names.add(base);
    const groups = split(spots);
    groups.forEach((group, i) => {
      const name = groups.length > 1 ? `${base}-${i + 1}` : base, p = parts(group), mine = {};
      for (const [k, d] of Object.entries(p)) mine[`${name}${k && '.' + k}.js`] = lotFile(name + (k && '.' + k), d);
      const h = crypto.createHash('sha256');
      for (const [f, body] of Object.entries(mine)) { h.update(f); h.update(body); files[`${DIR}/${f}`] = body; }
      index.v[name] = h.digest('hex').slice(0, 8);
      const ids = [...group].sort((a, b) => order.get(a.id) - order.get(b.id)).map(s => s.id);
      if (groups.length > 1) index.spots[name] = ids.join(' '); else index.pays[country] = name;
      lots.push({ name, country, ids, sizes: Object.fromEntries(Object.entries(mine).map(([f, body]) => [f, bytes(body)])) });
    });
  }
  /* Un identifiant contenant une espace casserait la liste du sommaire. */
  for (const s of catalog) if (/\s/.test(s.id)) throw Error(`Identifiant de spot avec une espace : « ${s.id} »`);
  const sommaire = `${HEAD}window.OCEAN_SPOT_LOTS_INDEX=${dump(index)};\n`;
  files[`${DIR}/index.js`] = sommaire;
  if (bytes(sommaire) > SOMMAIRE_MAX) throw Error(`Le sommaire des lots pèse ${bytes(sommaire)} octets (plafond ${SOMMAIRE_MAX}) : revoir sa forme avant de publier`);
  for (const l of lots) for (const [f, size] of Object.entries(l.sizes)) if (size > PLAFOND) warnings.push(`${f} : ${size} octets, au-dessus du plafond (un seul spot ne se recoupe pas)`);
  return { files, index, lots, warnings, indexHash: sha(sommaire).slice(0, 12) };
}

/* Écart entre le disque et ce qui devrait y être : fichiers manquants, différents ou en trop. */
function drift(root = ROOT, wanted = plan(root)) {
  const out = [], dir = path.join(root, DIR);
  for (const [f, body] of Object.entries(wanted.files)) {
    const file = path.join(root, f);
    if (!fs.existsSync(file)) out.push(`manquant : ${f}`);
    else if (fs.readFileSync(file, 'utf8') !== body) out.push(`différent : ${f}`);
  }
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!wanted.files[`${DIR}/${f}`]) out.push(`en trop : ${DIR}/${f}`);
  const loader = fs.readFileSync(path.join(root, 'spot-data.js'), 'utf8');
  if (!loader.includes(`${DIR}/index.js?v=${wanted.indexHash}`)) out.push(`empreinte du sommaire absente de spot-data.js (attendue : ${wanted.indexHash})`);
  return out;
}

function main() {
  const wanted = plan();
  for (const w of wanted.warnings) console.warn('Attention :', w);
  if (process.argv.includes('--check')) {
    const d = drift(ROOT, wanted);
    if (d.length) { console.error(`Lots périmés (${d.length}) :\n  ${d.slice(0, 20).join('\n  ')}${d.length > 20 ? '\n  …' : ''}\nRelancer : node scripts/build-spot-shards.cjs`); process.exit(1); }
    console.log('Lots à jour.');
    return;
  }
  /* Empreinte du sommaire dans le chargeur (comme les autres générateurs pour leurs fichiers) : vérifiée avant d’écrire. */
  const loader = path.join(ROOT, 'spot-data.js'), code = fs.readFileSync(loader, 'utf8');
  if (!/assets\/data\/lots\/index\.js\?v=[0-9a-f]+/.test(code)) throw Error('spot-data.js : adresse du sommaire des lots introuvable (assets/data/lots/index.js?v=…)');
  const dir = path.join(ROOT, DIR);
  fs.mkdirSync(dir, { recursive: true });
  let written = 0, removed = 0;
  for (const [f, body] of Object.entries(wanted.files)) {
    const file = path.join(ROOT, f);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === body) continue;
    fs.writeFileSync(file, body); written++;
  }
  for (const f of fs.readdirSync(dir)) if (!wanted.files[`${DIR}/${f}`]) { fs.rmSync(path.join(dir, f)); removed++; }
  const next = code.replace(/assets\/data\/lots\/index\.js\?v=[0-9a-f]+/, `${DIR}/index.js?v=${wanted.indexHash}`);
  if (next !== code) fs.writeFileSync(loader, next);
  const all = wanted.lots.flatMap(l => Object.entries(l.sizes)), big = all.reduce((a, b) => (b[1] > a[1] ? b : a));
  const total = Object.values(wanted.files).reduce((n, body) => n + bytes(body), 0);
  console.log(`${wanted.lots.length} lots, ${Object.keys(wanted.files).length} fichiers, ${(total / 1024).toFixed(0)} Ko au total · plus gros : ${big[0]} (${(big[1] / 1024).toFixed(0)} Ko) · sommaire ${(bytes(wanted.files[`${DIR}/index.js`]) / 1024).toFixed(1)} Ko, v=${wanted.indexHash} · ${written} écrits, ${removed} retirés`);
  console.log('Lancer ensuite : python3 scripts/version-assets.py');
}

module.exports = { plan, drift, view, dump, DIR, PLAFOND, SOMMAIRE_MAX, SOURCES, LANGS };
if (require.main === module) main();
