/* Photos grand écran (15 déc. 2026) : la branche commune ajoute photo.hd = {src, width, height} (assets/spots/hd/ : 2560 px
   pour les photos d’ouverture de l’accueil, Hvide Sande et Anse Chastanet ; 1920 px pour les couvertures des pays). Sur le
   site, la version hd est un candidat de plus du srcset, à sa largeur réelle, avec un sizes juste : le navigateur ne la
   prend que si l’écran la demande. Jamais dans l’app native : le dossier n’est pas dans le paquet (build-mobile.cjs) ni
   dans ses mises à jour directes (app-update/, fait depuis mobile/www), et spot-photos.js ne la propose pas. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const pc = read('photo-catalog.js');
const PH = JSON.parse(pc.slice(pc.indexOf('window.SPOT_PHOTOS = ') + 21).split(';\nwindow.')[0].trim().replace(/;$/, ''));

test('paquet de l’app : assets/spots/hd n’est jamais copié (donc jamais dans app-update/)', () => {
  const { keepAsset } = require('../scripts/build-mobile.cjs');
  const hd = path.join(root, 'assets', 'spots', 'hd');
  assert.equal(keepAsset(hd), false, 'le dossier');
  for (const f of fs.readdirSync(hd)) assert.equal(keepAsset(path.join(hd, f)), false, f);
  assert.ok(fs.readdirSync(hd).length >= 100, 'les photos hd de la branche commune sont là');
  /* Le reste des photos et des dossiers voisins est toujours copié ; les sources de la marque restent exclues. */
  for (const f of ['assets/spots', 'assets/spots/saona.webp', 'assets/spots/thumbs/saona.webp', 'assets/hero/saona.jpg', 'assets/spots/hdx.webp'])
    assert.equal(keepAsset(path.join(root, f)), true, f);
  assert.equal(keepAsset(path.join(root, 'assets/brand/poulpy-app-icon-source.png')), false);
  /* app-update/ ne lit que mobile/www (publish-app-update.cjs) : aucune autre source de fichiers. */
  const pub = read('scripts/publish-app-update.cjs');
  assert.match(pub, /www=path\.join\(root,'mobile\/www'\)/);
  assert.match(pub, /\}\}\)\(www\);/);
  for (const m of fs.readdirSync(path.join(root, 'app-update/manifests')))
    assert.doesNotMatch(read('app-update/manifests/' + m), /assets\/spots\/hd\//, m);
});

test('spot-photos.js : la version hd s’ajoute au srcset sur le site, à sa largeur réelle, jamais dans l’app native', () => {
  const p = { src: 'assets/spots/saona.webp', thumb: 'assets/spots/thumbs/saona.webp', width: 1280, height: 960, hd: { src: 'assets/spots/hd/saona.webp', width: 2560, height: 1920 } };
  const web = require('../spot-photos.js')({}, {}), app = web;
  const withDoc = (native, f) => {
    const saved = globalThis.document;
    globalThis.document = { documentElement: { classList: { contains: k => native && k === 'native-app' } } };
    try { return f(); } finally { globalThis.document = saved; }
  };
  withDoc(false, () => {
    assert.equal(web.sharp(p, '380px'), ' srcset="assets/spots/thumbs/saona.webp 640w,assets/spots/saona.webp 1280w,assets/spots/hd/saona.webp 2560w" sizes="380px"');
    assert.equal(web.big(p, '100vw'), ' srcset="assets/spots/saona.webp 1280w,assets/spots/hd/saona.webp 2560w" sizes="100vw"');
    /* Sans hd, ou hd pas plus large que la photo : rien de changé. */
    const { hd, ...plain } = p;
    assert.equal(web.sharp(plain, '380px'), ' srcset="assets/spots/thumbs/saona.webp 640w,assets/spots/saona.webp 1280w" sizes="380px"');
    assert.equal(web.big(plain, '100vw'), '');
    assert.equal(web.big({ ...p, hd: { src: 'x.webp', width: 1280 } }, '100vw'), '');
  });
  withDoc(true, () => {
    assert.doesNotMatch(app.sharp(p, '380px'), /hd\//, 'app native : pas de hd dans le srcset');
    assert.equal(app.big(p, '100vw'), '');
    assert.equal(app.hd(p), null);
  });
});

test('les photos hd existent, sont plus larges que la photo, et couvrent les 20 photos d’ouverture de l’accueil', () => {
  const html = read('index.html');
  const ambient = JSON.parse(html.match(/\/\*ambient\*\/(.*?)\/\*\/ambient\*\//)[1].replace(/'/g, '"'));
  for (const [id, p] of Object.entries(PH)) {
    if (!p.hd) continue;
    assert.match(p.hd.src, /^assets\/spots\/hd\/[\w-]+\.webp$/, id);
    assert.ok(fs.existsSync(path.join(root, p.hd.src)), p.hd.src);
    assert.ok(p.hd.width >= 1920 && p.hd.width > (p.width || 0), id);
  }
  const ids = new Set(ambient.flat().map(x => x[0]));
  assert.equal(ids.size, 20);
  for (const list of ambient) for (const [id, src, w, hd, hw] of list) {
    const p = PH[id];
    assert.equal(src, p.src, id);
    assert.deepEqual([w, hd, hw], [Math.max(641, p.width), p.hd.src, p.hd.width], id + ' : préchargement = photo-catalog');
  }
  for (const id of ['hvidesande', 'ansechastanet']) assert.ok(PH[id].hd, id);
});

test('écrans branchés : ouverture de l’accueil, cartes et page d’un pays, pays du jour de Découverte', () => {
  const feed = read('home-feed.js'), cult = read('cultures.js'), dc = read('decouverte.js'), html = read('index.html');
  /* Accueil : même sizes que le préchargement (sinon deux téléchargements). */
  const sizes = eval(feed.match(/const HERO_SIZES=(\[[^\]]+\]\.join\(' '\));/)[1]);
  assert.equal(sizes, '(min-width:1732px) 1440px, (min-width:1280px) calc(100vw - 292px), (min-width:960px) calc(100vw - 246px), 100vw');
  assert.ok(html.includes(`l.setAttribute('imagesizes',${feed.match(/const HERO_SIZES=(\[[^\]]+\]\.join\(' '\));/)[1]})`), 'même sizes dans index.html');
  assert.match(feed, /<img class="ac-slide-img"\$\{heroBig\(p,i\)\} /);
  assert.match(feed, /querySelectorAll\('source\[data-srcset\],img\[data-srcset\]'\)/, 'photos suivantes : srcset posé avant src');
  /* photo() garde hd (et la hauteur pour le recadrage) partout. */
  for (const f of [feed, cult, dc]) assert.match(f, /return \{src:p\.src,thumb:p\.thumb\|\|p\.src,w:p\.width\|\|0,(h:p\.height\|\|0,)?hd:p\.hd\|\|null\};/);
  assert.match(cult, /<img class="cult-hero-img"\$\{window\.OceanPhotos\?\.big\?\.\(cv\.p,'100vw'\)\|\|''\}/);
  assert.match(cult, /sharp\?\.\(cv\.p,tileSizes\(cv\.p\)\)/);
  assert.match(cult, /sharp\?\.\(cv\.p,bigSizes\(cv\.p\)\)/);
  assert.match(dc, /sharp\(cv\.p,wide\(\)\?cultSizes\(cv\.p\):'100vw'\)/);
  /* Aucun fragment technique dans les textes à traduire. */
  const fr = read('locales/source/fr.json');
  assert.doesNotMatch(fr, /min-width:1280px|calc\(100vw - 292px\)/);
});
