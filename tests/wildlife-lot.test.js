/* Faune « Observé ici » : forme de data/wildlife.json et mode « par lot » de scripts/build-wildlife.py
   (--only … --out | --merge [--replace]). Les essais du script tournent dans un dépôt temporaire, avec un cache
   fabriqué : le dépôt réel n’est jamais modifié et aucun service n’est appelé. Notice : docs/faune-nouveaux-spots.md. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REAL = path.resolve(__dirname, '..');
const HEAD = '/* Généré depuis data/wildlife.json par scripts/build-wildlife.py. Ne pas modifier à la main. */\nwindow.OCEAN_WILDLIFE=';
const py = spawnSync('python3', ['--version'], { encoding: 'utf8' });
const HAS_PY = !py.error && py.status === 0;
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

/* ---- Le fichier du dépôt ---- */
test('data/wildlife.json garde la forme écrite par le script, et sa vue lui est identique', () => {
  const text = fs.readFileSync(path.join(REAL, 'data/wildlife.json'), 'utf8');
  assert.ok(!/[\n\r\t]/.test(text) && text.startsWith('{"meta":{') && text.endsWith('}}}'), 'forme compacte, sur une seule ligne');
  if (HAS_PY) { /* JSON.stringify trierait les identifiants d’espèces : la forme exacte se contrôle avec Python, comme la fusion */
    const code = "import json,sys;t=open(sys.argv[1],encoding='utf8').read();sys.exit(0 if json.dumps(json.loads(t),ensure_ascii=False,separators=(',',':'))==t else 1)";
    assert.equal(spawnSync('python3', ['-I', '-c', code, path.join(REAL, 'data/wildlife.json')]).status, 0, 'forme écrite par le script : la fusion par lot la demande');
  }
  const view = fs.readFileSync(path.join(REAL, 'assets/data/spot-wildlife.js'), 'utf8');
  assert.equal(view, HEAD + text + ';\n', 'assets/data/spot-wildlife.js doit être régénéré avec data/wildlife.json');
  const v = (fs.readFileSync(path.join(REAL, 'spot-data.js'), 'utf8').match(/assets\/data\/spot-wildlife\.js\?v=([0-9a-f]+)/) || [])[1];
  assert.equal(v, sha(view), 'empreinte ?v= de spot-data.js');
});

test('chaque fiche de faune renvoie à un spot du catalogue et à des espèces décrites', () => {
  const W = require('../data/wildlife.json');
  const cat = new Map(require('../data/catalog.json').map(s => [s.id, s]));
  for (const [id, rec] of Object.entries(W.spots)) {
    assert.ok(cat.has(id), `${id} : absent du catalogue`);
    assert.ok(rec.r === 12 || rec.r === 30, `${id} : rayon ${rec.r}`);
    assert.ok(rec.sp.length >= 3 && rec.sp.length <= 18, `${id} : ${rec.sp.length} espèces`);
    assert.ok(rec.n >= rec.sp.length, `${id} : total inférieur à la liste`);
    let prev = Infinity;
    for (const row of rec.sp) {
      assert.ok(W.taxa[row[0]], `${id} : espèce ${row[0]} non décrite`);
      assert.ok(Number.isInteger(row[1]) && row[1] >= 1 && row[1] <= prev, `${id} : comptes décroissants`);
      prev = row[1];
      if (row.length > 2) {
        assert.equal(row[2].length, 12, `${id} : douze mois`);
        assert.ok(row[2].reduce((a, b) => a + b, 0) >= 6, `${id} : relevés par mois sous 6 observations`);
      }
    }
    if ('o' in rec) assert.equal(cat.get(id).waterType, 'sea', `${id} : compte OBIS hors mer`);
  }
  for (const [tid, t] of Object.entries(W.taxa)) {
    assert.ok(t.s, `${tid} : nom scientifique`);
    if (t.i) assert.ok(['CR', 'EN', 'VU', 'NT'].includes(t.i), `${tid} : statut ${t.i}`);
    if (t.p) {
      assert.match(t.p[0], /^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\//, `${tid} : photo`);
      /* crédit vide : photo CC0 (« no rights reserved », retiré par clean_credit) */
      if (t.p[1]) assert.match(t.p[1], /\((CC BY|CC BY-SA)\)/, `${tid} : licence libre attendue (${t.p[1]})`);
    }
  }
});

/* ---- Le mode par lot, sur un dépôt temporaire ---- */
const spot = (id, waterType = 'sea') => ({ id, coords: { lat: 1, lon: 2 }, waterType, country: 'Pays' });
const OLD = {
  meta: { edition: '2026-10', sources: { inat: 'iNaturalist, observations de niveau recherche', obis: 'OBIS', worms: 'WoRMS' } },
  taxa: { 11: { s: 'Aaa unus', fr: 'Ancien nom', p: ['https://inaturalist-open-data.s3.amazonaws.com/photos/11/medium.jpg', '(c) Une, (CC BY)'] }, 12: { s: 'Bbb duo' }, 13: { s: 'Ccc tres' } },
  spots: { vieux: { r: 12, n: 30, sp: [[11, 9], [12, 5], [13, 4]], o: 77 }, autre: { r: 30, n: 3, sp: [[13, 8], [12, 2], [11, 1]] } },
};
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-wildlife-lot-'));
  const w = (rel, data) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data)); };
  w('data/catalog.json', [spot('vieux'), spot('autre'), spot('neuf'), spot('pauvre'), spot('lac', 'lake'), spot('sanscache')]);
  w('data/wildlife.json', OLD);
  w('assets/data/spot-wildlife.js', HEAD + JSON.stringify(OLD) + ';\n');
  w('spot-data.js', "const u='assets/data/spot-wildlife.js?v=000000000000';\n");
  for (const f of ['build-wildlife.py', 'lot_outils.py']) { fs.mkdirSync(path.join(root, 'scripts'), { recursive: true }); fs.copyFileSync(path.join(REAL, 'scripts', f), path.join(root, 'scripts', f)); }
  const photo = n => ({ u: `https://inaturalist-open-data.s3.amazonaws.com/photos/${n}/medium.jpg`, a: `(c) Auteur ${n}, some rights reserved (CC BY-SA), uploaded by Auteur ${n}` });
  w('cache/inat/taxa_en.json', {
    11: { sci: 'Aaa unus', en: 'One', photo: photo(11) }, 4: { sci: 'Ddd quattuor', en: 'Four', iucn: 'VU', photo: photo(4) },
    5: { sci: 'Eee quinque', iucn: 'LC', photo: null }, 6: { sci: 'Fff terrestris', en: 'Land crab', photo: photo(6) }, 7: { sci: 'Ggg dulcis', en: 'Pond fish' },
    8: { sci: 'Hhh genus', en: 'A genus' }, 9: null,
  });
  w('cache/inat/worms.json', { 'Aaa unus': [1, 0, 0, 0], 'Ddd quattuor': [1, 1, 0, 0], 'Eee quinque': null, 'Fff terrestris': [0, 0, 0, 1], 'Ggg dulcis': [0, 0, 1, 0] });
  w('cache/inat/hist.json', { 'neuf:4': [1, 0, 0, 2, 0, 0, 3, 0, 0, 0, 0, 1], 'neuf:11': [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
  const row = (id, c, fr, rank = 'species') => Object.assign({ id, c, rank }, fr ? { fr } : {});
  w('cache/inat/sc_neuf.json', { r: 12, total: 41, res: [row(4, 12, 'Quatre'), row(8, 11, null, 'genus'), row(6, 10, 'Crabe de terre'), row(11, 9, 'Nouveau nom'), row(9, 8), row(7, 7, 'Poisson d’étang'), row(5, 6)] });
  w('cache/inat/sc_pauvre.json', { r: 30, total: 2, res: [row(4, 2, 'Quatre'), row(11, 1)] });
  w('cache/inat/sc_lac.json', { r: 30, total: 9, res: [row(7, 5, 'Poisson d’étang'), row(4, 4, 'Quatre'), row(5, 3), row(11, 2)] });
  w('cache/inat/sc_vieux.json', { r: 12, total: 33, res: [row(4, 20, 'Quatre'), row(11, 10, 'Nouveau nom'), row(5, 5)] });
  w('cache/obis/neuf.json', { species: 432 });
  w('cache/obis/pauvre.json', { species: 5 });
  w('cache/obis/vieux.json', { species: 80 });
  return root;
}
const run = (root, ...args) => spawnSync('python3', ['-I', path.join(root, 'scripts/build-wildlife.py'), path.join(root, 'cache'), ...args], { encoding: 'utf8' });
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const SKIP = { skip: HAS_PY ? false : 'python3 absent' };
/* Ordre des espèces dans le TEXTE (un objet JavaScript trierait ces identifiants numériques). */
const taxaOrder = text => [...text.slice(text.indexOf('"taxa":{'), text.lastIndexOf('},"spots":{')).matchAll(/"(\d+)":\{/g)].map(m => m[1]);

test('--out calcule le lot à part : bon milieu, espèces seulement, rien d’écrit dans le dépôt', SKIP, () => {
  const root = repo(), out = path.join(root, 'lot.json');
  const r = run(root, '--only', 'neuf,pauvre,lac', '--out', out);
  assert.equal(r.status, 0, r.stderr);
  const lot = JSON.parse(read(root, 'lot.json'));
  assert.deepEqual(Object.keys(lot.spots), ['neuf', 'lac'], 'moins de trois espèces : pas de fiche');
  assert.match(r.stdout, /Moins de 3 espèces observées[^\n]*pauvre/);
  /* neuf (mer) : le genre, l’espèce terrestre, l’espèce d’eau douce et l’espèce inconnue du cache sont écartés */
  assert.deepEqual(lot.spots.neuf, { r: 12, n: 41, sp: [[4, 12, [1, 0, 0, 2, 0, 0, 3, 0, 0, 0, 0, 1]], [11, 9], [5, 6]], o: 432 }, 'relevés par mois gardés à partir de 6 observations');
  /* lac : l’espèce d’eau douce passe, la seule marine (11) est écartée ; pas de compte OBIS */
  assert.deepEqual(lot.spots.lac, { r: 30, n: 9, sp: [[7, 5], [4, 4], [5, 3]] });
  assert.deepEqual(lot.taxa[4], { s: 'Ddd quattuor', fr: 'Quatre', en: 'Four', i: 'VU', p: ['https://inaturalist-open-data.s3.amazonaws.com/photos/4/medium.jpg', '(c) Auteur 4 (CC BY-SA)'] });
  assert.deepEqual(lot.taxa[5], { s: 'Eee quinque' }, 'ni statut « LC » ni photo absente');
  assert.equal(read(root, 'data/wildlife.json'), JSON.stringify(OLD));
  assert.match(read(root, 'spot-data.js'), /v=000000000000/);
});

test('--merge ajoute à la fin sans changer un octet des fiches et des espèces déjà là', SKIP, () => {
  const root = repo(), before = JSON.stringify(OLD);
  const r = run(root, '--only', 'vieux,neuf,pauvre', '--merge');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /laissés tels quels : vieux/);
  const text = read(root, 'data/wildlife.json'), W = JSON.parse(text);
  assert.ok(text.startsWith(before.slice(0, before.lastIndexOf('},"spots":{'))), 'le début du fichier (espèces existantes) est repris tel quel');
  assert.deepEqual(Object.keys(W.spots), ['vieux', 'autre', 'neuf']);
  assert.deepEqual(taxaOrder(text), ['11', '12', '13', '4', '5'], 'les nouvelles espèces à la suite, dans l’ordre du texte');
  assert.ok(text.includes(',"neuf":' + JSON.stringify(W.spots.neuf) + '}}'), 'la nouvelle fiche à la fin');
  assert.deepEqual(W.spots.vieux, OLD.spots.vieux);
  assert.deepEqual(W.spots.autre, OLD.spots.autre);
  assert.deepEqual(W.taxa[11], OLD.taxa[11], 'une espèce déjà décrite garde son nom et sa photo');
  assert.deepEqual(W.meta, OLD.meta);
  const view = read(root, 'assets/data/spot-wildlife.js');
  assert.equal(view, HEAD + text + ';\n');
  assert.ok(read(root, 'spot-data.js').includes('assets/data/spot-wildlife.js?v=' + sha(view)));
  /* relancer ne change rien */
  const again = run(root, '--only', 'vieux,neuf,pauvre', '--merge');
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Rien à ajouter/);
  assert.equal(read(root, 'data/wildlife.json'), text);
});

test('--merge refuse un cache incomplet et un fichier d’une autre forme : rien n’est écrit', SKIP, () => {
  const root = repo(), before = read(root, 'data/wildlife.json');
  const r = run(root, '--only', 'neuf,sanscache', '--merge');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /sanscache : pas de relevé iNaturalist dans le cache/);
  assert.equal(read(root, 'data/wildlife.json'), before);
  fs.rmSync(path.join(root, 'cache/obis/neuf.json'));
  const o = run(root, '--only', 'neuf', '--merge');
  assert.notEqual(o.status, 0);
  assert.match(o.stderr, /neuf : pas de compte OBIS dans le cache/);
  fs.writeFileSync(path.join(root, 'data/wildlife.json'), JSON.stringify(OLD, null, 1));
  const f = run(root, '--only', 'lac', '--merge');
  assert.notEqual(f.status, 0);
  assert.match(f.stderr, /fusion refusée/);
  assert.equal(read(root, 'data/wildlife.json'), JSON.stringify(OLD, null, 1));
  /* les options du lot sans liste, ou sans destination, sont refusées */
  assert.notEqual(run(root, '--merge').status, 0);
  assert.notEqual(run(root, '--only', 'lac').status, 0);
  assert.notEqual(run(root, '--only', 'lac', '--merge', '--out', path.join(root, 'x.json')).status, 0);
});

test('--replace recalcule les seuls spots de la liste, jamais une espèce déjà décrite', SKIP, () => {
  const root = repo();
  const r = run(root, '--only', 'vieux', '--merge', '--replace');
  assert.equal(r.status, 0, r.stderr);
  const W = JSON.parse(read(root, 'data/wildlife.json'));
  assert.deepEqual(Object.keys(W.spots), ['vieux', 'autre'], 'la fiche remplacée garde sa place');
  assert.deepEqual(W.spots.vieux, { r: 12, n: 33, sp: [[4, 20], [11, 10], [5, 5]], o: 80 });
  assert.deepEqual(W.spots.autre, OLD.spots.autre);
  assert.deepEqual(W.taxa[11], OLD.taxa[11]);
  assert.deepEqual(taxaOrder(read(root, 'data/wildlife.json')), ['11', '12', '13', '4', '5']);
});
