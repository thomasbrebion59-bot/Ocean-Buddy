/* Origine des photos des fiches (lot du 14 décembre 2026).
   Jusqu'ici toutes venaient de Wikimedia Commons. Quand Commons n'a aucune image du lieu même, une photo de Flickr sous
   licence libre peut servir : la fiche le dit (`photo.provider`), le crédit affiché nomme le bon site, et le script de
   téléchargement relit la licence sur la page de la photo avant de la prendre. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const all = JSON.parse(read('data/catalog.json'));
const real = all.filter(s => s.photo && !s.photo.ai);
const FLICKR = real.filter(s => s.photo.provider === 'Flickr');
/* « Attribution » : libellé que Commons donne à une licence d'attribution simple (une fiche ancienne). */
const FREE = /^(CC BY(-SA)? \d\.\d( [a-z]{2})?|CC0|Public domain|Attribution)$/;
const FLICKR_FREE = { 'CC BY 2.0': 'licenses/by/2.0', 'CC BY-SA 2.0': 'licenses/by-sa/2.0', 'CC BY 4.0': 'licenses/by/4.0', 'CC BY-SA 4.0': 'licenses/by-sa/4.0', CC0: 'publicdomain/zero/1.0', 'Public domain': 'publicdomain/mark/1.0' };

test('chaque photo vient de Wikimedia Commons ou de Flickr, avec son auteur et une licence libre', () => {
  assert.ok(real.length >= 772);
  for (const s of real) {
    const p = s.photo;
    assert.ok(p.author && p.author.trim(), s.id + ' : auteur');
    assert.match(p.license, FREE, s.id + ' : licence');
    assert.doesNotMatch(p.license, /NC|ND/, s.id + ' : licence non libre');
    if (p.provider === undefined) {
      assert.ok(p.source.startsWith('https://commons.wikimedia.org/wiki/File:'), s.id + ' : ' + p.source);
      continue;
    }
    assert.equal(p.provider, 'Flickr', s.id + ' : origine inconnue');
    const page = /^https:\/\/www\.flickr\.com\/photos\/[^/]+\/(\d+)$/.exec(p.source);
    assert.ok(page, s.id + ' : adresse de la page Flickr');
    assert.ok(p.download.startsWith('https://live.staticflickr.com/') && p.download.includes('/' + page[1] + '_'), s.id + ' : le fichier est celui de la page');
    assert.ok(FLICKR_FREE[p.license], s.id + ' : licence Flickr libre');
    assert.equal(p.licenseUrl, 'https://creativecommons.org/' + FLICKR_FREE[p.license] + '/', s.id + ' : adresse de la licence');
    assert.ok(p.width >= 1000 && p.height >= 500, s.id + ' : taille');
    assert.ok(s.photoContext, s.id + ' : une photo Flickr dit ce qu’elle montre');
  }
});

test('le crédit affiché nomme le site d’où vient la photo', () => {
  const app = read('app.js');
  assert.match(app, /return photo\?photo\.author\+', '\+photo\.license\+', '\+\(photo\.provider\|\|'Wikimedia Commons'\):'';/);
  /* le champ voyage jusqu'au navigateur : catalogue des photos (photo-catalog.js) et liste des sources */
  assert.match(read('scripts/build_photo_catalog.py'), /fields = \[[^\]]*'provider'/);
  const sources = JSON.parse(read('assets/spots/sources.json'));
  const served = read('photo-catalog.js');
  for (const s of FLICKR) {
    assert.equal(sources[s.id].provider, 'Flickr', s.id);
    assert.ok(served.includes(JSON.stringify(s.photo.source) + ',"author":' + JSON.stringify(s.photo.author)), s.id + ' : auteur servi');
  }
  if (FLICKR.length) assert.ok((served.match(/"provider":"Flickr"/g) || []).length >= FLICKR.length);
  /* les mentions générales de l'app et de Poulpy citent les deux sites */
  assert.match(read('index.html'), /Photos : Wikimedia Commons, Flickr et Unsplash\./);
  assert.match(read('poulpy-knowledge.js'), /Les photos viennent de Wikimedia Commons, de Flickr et d’Unsplash/);
});

test('le téléchargement d’une photo Flickr relit la licence sur sa page', t => {
  const code = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('f', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
page = lambda lic: ('<a href="https://creativecommons.org/%s/deed.en" class="x" rel="license noopener">x</a> "license": "https://creativecommons.org/%s/",' % (lic, lic)).encode()
photo = {'source': 'https://www.flickr.com/photos/1234@N00/987654321', 'download': 'https://live.staticflickr.com/65535/987654321_abcdef_h.jpg', 'license': 'CC BY 2.0'}
c = {}
m.get = lambda url: page('licenses/by/2.0'); c['bonne'] = m.flickr_problem(photo)
m.get = lambda url: page('licenses/by-nc/2.0'); c['non libre'] = m.flickr_problem(photo)
m.get = lambda url: page('licenses/by-sa/2.0'); c['changee'] = m.flickr_problem(photo)
m.get = lambda url: b'<html>All rights reserved</html>'; c['reservee'] = m.flickr_problem(photo)
m.get = lambda url: None; c['absente'] = m.flickr_problem(photo)
m.get = lambda url: page('licenses/by/2.0')
c['autre fichier'] = m.flickr_problem({**photo, 'download': 'https://live.staticflickr.com/65535/111_abc_h.jpg'})
c['autre site'] = m.flickr_problem({**photo, 'source': 'https://example.org/photos/1/987654321'})
print(json.dumps(c))
`;
  const run = spawnSync('python3', ['-B', '-c', code, path.join(root, 'scripts/fetch-spot-photos.py')], { encoding: 'utf8' });
  if (run.error || /No module named 'PIL'/.test(run.stderr)) return t.skip('python3 ou Pillow absent');
  assert.equal(run.status, 0, run.stderr);
  const c = JSON.parse(run.stdout);
  assert.equal(c.bonne, null);
  assert.match(c['non libre'], /non libre/);
  assert.match(c.changee, /CC BY-SA 2\.0 \/ fiche CC BY 2\.0/);
  assert.match(c.reservee, /illisible/);
  assert.match(c.absente, /introuvable/);
  assert.match(c['autre fichier'], /pas celui de cette page/);
  assert.match(c['autre site'], /inattendue/);
});
