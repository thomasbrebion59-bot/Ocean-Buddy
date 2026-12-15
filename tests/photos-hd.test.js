/* Photos grand écran (porté de la refonte grand écran, 15 déc. 2026) : photo.hd = {src, width, height} (assets/spots/hd/ :
   2560 px pour les photos d’ouverture de l’accueil, 1920 px pour les couvertures des pays). Sur le site, la version hd est
   un candidat de plus du srcset des grandes photos (ouverture de l’accueil et son préchargement, héros de la fiche, page
   d’un pays, galerie), à sa largeur réelle, avec un sizes mesuré : le navigateur ne la prend que si l’écran la demande.
   Jamais dans l’app native : le dossier n’est pas dans le paquet (build-mobile.cjs) ni dans ses mises à jour directes
   (app-update/, fait depuis mobile/www), et spot-photos.js ne la propose pas. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const pc = read('photo-catalog.js');
const PH = JSON.parse(pc.slice(pc.indexOf('window.SPOT_PHOTOS = ') + 21).split(';\nwindow.')[0].trim().replace(/;$/, ''));
const sizesOf = (src, name) => eval(src.match(new RegExp('const ' + name + '=(\\[[^\\]]+\\]\\.join\\(\' \'\\));'))[1]);

test('paquet de l’app : les photos de spots que rien n’appelle restent sur le site, pas dans l’app', () => {
  const { keepAsset } = require('../scripts/build-mobile.cjs');
  const spots = path.join(root, 'assets', 'spots');
  /* Les huit relevées par la revue du 15 décembre (remplacées par une autre photo ou une autre couverture), et six plus
     anciennes. Toutes existent encore dans le dépôt : exclues du paquet, jamais supprimées. */
  const orphelines = ['anchorpoint.jpg', 'hossegor.jpg', 'lacanau.jpg', 'capbreton-cover.webp', 'latorche-cover.webp', 'lehavre-cover.webp',
    'sauveterre-cover.webp', 'tarifa-cover.webp', 'nazare.jpg', 'trestles.jpg', 'maldives.jpg', 'oceanbeachsf.webp', 'pipeline.jpg', 'maldives-underwater-01-thumb.webp',
    /* Couverture de Cable Beach remplacée par le lot photos du 15 décembre au soir (crédit corrigé). */
    'cablebeach-cover.webp'];
  for (const f of orphelines) {
    assert.ok(fs.existsSync(path.join(spots, f)), f + ' existe');
    assert.equal(keepAsset(path.join(spots, f)), false, f);
  }
  /* Toute photo du catalogue (photo, vignette, galerie) part dans l’app. */
  const all = Object.values(PH).flatMap(p => [p.src, p.thumb, ...(p.gallery || []).flatMap(g => [g.src, g.thumb])]).filter(s => typeof s === 'string' && s.startsWith('assets/spots/'));
  assert.ok(all.length > 900, all.length + ' photos');
  for (const s of all) assert.equal(keepAsset(path.join(root, s)), true, s);
  /* Aucun chemin de photo fabriqué par morceaux : la liste des photos appelées est complète. */
  for (const f of fs.readdirSync(root).filter(f => /\.(js|html)$/.test(f)))
    assert.doesNotMatch(read(f), /assets\/spots\/[\w./-]*(?:\$\{|['"`]\s*\+)/, f);
  /* Bilan : ce que l’app laisse de côté hors hd/, des images seulement. */
  const skipped = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'hd') walk(p); } else if (!keepAsset(p)) skipped.push(path.relative(spots, p)); } })(spots);
  assert.deepEqual(skipped.sort(), orphelines.map(f => f.split('/').join(path.sep)).sort());
});

test('paquet de l’app : assets/spots/hd n’est jamais copié (donc jamais dans app-update/)', () => {
  const { keepAsset } = require('../scripts/build-mobile.cjs');
  const hd = path.join(root, 'assets', 'spots', 'hd');
  assert.equal(keepAsset(hd), false, 'le dossier');
  for (const f of fs.readdirSync(hd)) assert.equal(keepAsset(path.join(hd, f)), false, f);
  assert.ok(fs.readdirSync(hd).length >= 100, 'les photos hd sont là');
  /* Le reste des photos et des dossiers voisins est toujours copié ; les sources de la marque restent exclues. */
  for (const f of ['assets/spots', 'assets/spots/saona.webp', 'assets/spots/thumbs/saona.webp', 'assets/hero/saona.jpg', 'assets/spots/hdx', 'assets/spots/sources.json'])
    assert.equal(keepAsset(path.join(root, f)), true, f);
  assert.equal(keepAsset(path.join(root, 'assets/brand/poulpy-app-icon-source.png')), false);
  /* app-update/ ne lit que mobile/www (publish-app-update.cjs) : aucune autre source de fichiers. */
  const pub = read('scripts/publish-app-update.cjs');
  assert.match(pub, /www=path\.join\(root,'mobile\/www'\)/);
  assert.match(pub, /\}\}\)\(www\);/);
  for (const m of fs.readdirSync(path.join(root, 'app-update/manifests')))
    assert.doesNotMatch(read('app-update/manifests/' + m), /assets\/spots\/hd\//, m);
});

test('spot-photos.js : la version hd s’ajoute aux grandes photos sur le site, à sa largeur réelle, jamais dans l’app native', () => {
  const p = { src: 'assets/spots/saona.webp', thumb: 'assets/spots/thumbs/saona.webp', width: 1280, height: 960, hd: { src: 'assets/spots/hd/saona.webp', width: 2560, height: 1920 } };
  const api = require('../spot-photos.js')({}, {});
  const withDoc = (native, f) => {
    const saved = globalThis.document;
    globalThis.document = { documentElement: { classList: { contains: k => native && k === 'native-app' } } };
    try { return f(); } finally { globalThis.document = saved; }
  };
  withDoc(false, () => {
    assert.equal(api.big(p, '100vw'), ' srcset="assets/spots/saona.webp 1280w,assets/spots/hd/saona.webp 2560w" sizes="100vw"');
    assert.deepEqual(api.hd(p), p.hd);
    /* Les vignettes des cartes ne changent pas (petites photos : jamais la version hd). */
    assert.equal(api.sharp(p, '380px'), ' srcset="assets/spots/thumbs/saona.webp 640w,assets/spots/saona.webp 1280w" sizes="380px"');
    /* Sans hd, ou hd pas plus large que la photo : rien de changé. */
    const { hd, ...plain } = p;
    assert.equal(api.big(plain, '100vw'), '');
    assert.equal(api.big({ ...p, hd: { src: 'x.webp', width: 1280 } }, '100vw'), '');
  });
  withDoc(true, () => {
    assert.equal(api.big(p, '100vw'), '', 'app native : pas de hd dans le srcset');
    assert.equal(api.hd(p), null);
  });
});

test('les photos hd existent, sont plus larges que la photo, et couvrent les photos d’ouverture de l’accueil', () => {
  const html = read('index.html');
  const ambient = JSON.parse(html.match(/\/\*ambient\*\/(.*?)\/\*\/ambient\*\//)[1].replace(/'/g, '"'));
  for (const [id, p] of Object.entries(PH)) {
    if (!p.hd) continue;
    assert.match(p.hd.src, /^assets\/spots\/hd\/[\w-]+\.webp$/, id);
    assert.ok(fs.existsSync(path.join(root, p.hd.src)), p.hd.src);
    assert.ok(p.hd.width >= 1920 && p.hd.width > (p.width || 0), id);
  }
  for (const list of ambient) for (const [id, src, w, hd, hw] of list) {
    const p = PH[id];
    assert.equal(src, p.src, id);
    assert.deepEqual([w, hd, hw], [Math.max(641, p.width), p.hd.src, p.hd.width], id + ' : préchargement = photo-catalog');
  }
});

test('écrans branchés : ouverture de l’accueil et son préchargement, héros de la fiche, page d’un pays, galerie', () => {
  const feed = read('home-feed.js'), cult = read('cultures.js'), gal = read('spot-gallery.js'), html = read('index.html');
  /* Accueil : largeurs mesurées le 15 déc. 2026 ; même sizes que le préchargement (sinon deux téléchargements). */
  assert.equal(sizesOf(feed, 'HERO_SIZES'), '(min-width:1460px) 1168px, (min-width:1200px) calc(100vw - 292px), (min-width:960px) calc(100vw - 246px), 100vw');
  assert.ok(html.includes(`l.setAttribute('imagesizes',${feed.match(/const HERO_SIZES=(\[[^\]]+\]\.join\(' '\));/)[1]})`), 'même sizes dans index.html');
  assert.match(html, /else if\(P\[3\]&&!d\.classList\.contains\('native-app'\)\)\{l\.setAttribute\('imagesrcset',P\[1\]\+' '\+P\[2\]\+'w, '\+P\[3\]\+' '\+P\[4\]\+'w'\);/);
  assert.match(feed, /<img class="ac-slide-img"\$\{heroBig\(p,i\)\} /);
  assert.match(feed, /querySelectorAll\('source\[data-srcset\],img\[data-srcset\]'\)/, 'photos suivantes : srcset posé avant src');
  for (const f of [feed, cult]) assert.match(f, /return \{src:p\.src,thumb:p\.thumb\|\|p\.src,w:p\.width\|\|0,hd:p\.hd\|\|null\};/);
  /* Fiche : la colonne de la fiche (1240 px au plus). */
  assert.equal(sizesOf(gal, 'HERO_SIZES'), '(min-width:1532px) 1240px, (min-width:1200px) calc(100vw - 292px), (min-width:960px) calc(100vw - 246px), 100vw');
  assert.match(gal, /photo\.src=first\.src;\}heroHD\(photo,first\);/);
  assert.match(gal, /<img class="gallery-scene"\$\{window\.OceanPhotos\?\.big\?\.\(p,'100vw'\)\|\|''\}/);
  assert.match(cult, /<img class="cult-hero-img"\$\{window\.OceanPhotos\?\.big\?\.\(cv\.p,'100vw'\)\|\|''\}/);
  /* Aucun fragment technique dans les textes à traduire. */
  const fr = read('locales/source/fr.json');
  assert.doesNotMatch(fr, /min-width:1200px|calc\(100vw - 292px\)/);
});

test('accueil : crédit de la saison de vent toujours visible, héros du téléphone lisible sur une photo claire', () => {
  const feed = read('home-feed.js'), css = read('ui-accueil.css');
  assert.match(feed, /<span class="ac-wind-ph"><img [^`]*\$\{windCredit\(s\.id\)\}<\/span>/);
  const credit = css.match(/\.ocean-v2 \.ac-wind-ph>\.ph-credit\{[^}]*\}/)[0];
  assert.match(credit, /display:block;/);
  assert.match(credit, /font:500 13px\/1\.3 var\(--body\)/);
  assert.doesNotMatch(css, /:hover[^{]*\.ph-credit/, 'jamais seulement au survol');
  const i = css.indexOf('Héros du téléphone et de la tablette');
  assert.ok(i > 0);
  const bloc = css.slice(i, css.indexOf('}\n}\n', i) + 4);
  assert.match(bloc, /@media\(max-width:959px\)\{/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide::after\{content:"";[^}]*z-index:-1;pointer-events:none;/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide-sea>small\{[^}]*background:color-mix\(in srgb,var\(--t-scrim\) 50%,transparent\)/);
  assert.match(bloc, /\.ocean-v2 \.ac-slide-acts small\{[^}]*background:color-mix\(in srgb,var\(--t-scrim\) 50%,transparent\)/);
});
