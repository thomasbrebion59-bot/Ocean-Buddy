/* Catégories de spots (« Envies du moment », 13 décembre 2026) : une seule définition (spot-collections.js), lue par
   l’accueil (tuiles) et par Explorer (filtre de la liste et de la planète). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require(path.join(root, 'spot-collections.js'));
const catalog = JSON.parse(read('data/catalog.json'));
const ctx = { lat: s => (s.coords || {}).lat ?? 0, danger: () => 0 };

test('six catégories, chacune avec un titre, un libellé court, un pictogramme et une photo qui existent', () => {
  assert.deepEqual(M.LIST.map(c => c.id), ['lagons', 'legendes', 'plongees', 'nord', 'debut', 'iles']);
  const ids = new Set(catalog.map(s => s.id));
  for (const c of M.LIST) {
    assert.ok(c.title && c.short && c.sub, c.id);
    assert.ok(c.short.length <= 9, `${c.id} : libellé court trop long pour la tuile d’Explorer`);
    assert.ok(fs.existsSync(path.join(root, c.picto)), c.picto);
    assert.ok(ids.has(c.cover), `${c.id} : photo de couverture ${c.cover} absente du catalogue`);
    assert.equal(typeof c.test, 'function');
  }
});

test('chaque catégorie garde au moins vingt spots du catalogue, et jamais tout le catalogue', () => {
  for (const c of M.LIST) {
    const n = M.count(c.id, catalog, ctx);
    assert.ok(n >= 20, `${c.id} : ${n} spots`);
    assert.ok(n < catalog.length / 2, `${c.id} : ${n} spots, la catégorie ne trie plus rien`);
  }
});

test('la photo de couverture d’une catégorie est un spot de cette catégorie', () => {
  for (const c of M.LIST) {
    const s = catalog.find(x => x.id === c.cover);
    assert.equal(c.test(s, ctx), true, `${c.id} : ${c.cover}`);
  }
});

test('règles : un lagon se nage, une légende se surfe, une plongée a quelque chose à voir', () => {
  const s = (o) => ({ name: 'Essai', desc: '', anecdote: '', sports: [], level: 'intermediaire', world: 'eu', ...o });
  assert.equal(M.match('lagons', s({ sports: ['snorkeling'], desc: 'Un lagon turquoise.' }), ctx), true);
  assert.equal(M.match('lagons', s({ sports: ['surf'], desc: 'Un lagon turquoise.' }), ctx), false);
  assert.equal(M.match('legendes', s({ sports: ['surf'], level: 'expert' }), ctx), true);
  assert.equal(M.match('legendes', s({ sports: ['plongee'], level: 'expert' }), ctx), false);
  assert.equal(M.match('plongees', s({ sports: ['plongee'], desc: 'Une épave et des tortues.' }), ctx), true);
  assert.equal(M.match('plongees', s({ sports: ['plongee'], desc: 'Du sable.' }), ctx), false);
  assert.equal(M.match('nord', s({}), { lat: () => 60 }), true);
  assert.equal(M.match('nord', s({}), { lat: () => 43 }), false);
  assert.equal(M.match('nord', s({}), { lat: () => -46 }), true);
  assert.equal(M.match('iles', s({ world: 'oc', desc: 'Un atoll perdu.' }), ctx), true);
  assert.equal(M.match('iles', s({ world: 'eu', desc: 'Une île proche.' }), ctx), false);
});

test('pour débuter : jamais un spot à trois points de danger ou plus', () => {
  const s = { name: 'Essai', sports: ['baignade'], level: 'debutant', world: 'eu' };
  assert.equal(M.match('debut', s, { danger: () => 2 }), true);
  assert.equal(M.match('debut', s, { danger: () => 3 }), false);
  assert.equal(M.match('debut', { ...s, level: 'expert' }, { danger: () => 1 }), false);
});

test('un identifiant inconnu ne filtre rien (jamais une liste vide par erreur)', () => {
  assert.equal(M.byId('inconnu'), null);
  assert.equal(M.match('inconnu', catalog[0], ctx), true);
  assert.equal(M.count('inconnu', catalog, ctx), catalog.length);
});

test('Explorer : la catégorie est un filtre de la fonction centrale, avec sa tuile à retirer', () => {
  const app = read('app.js'), list = read('explore-list.js'), map = read('ocean-map.js');
  assert.match(app, /coll=value\('collection',OC\?OC\.id:null\)/);
  assert.match(app, /&&\(!coll\|\|!OC\|\|OC\.test\(coll,s\)\)/);
  assert.match(list, /data-exl="collection"/);
  assert.match(list, /b\.dataset\.exl === 'collection'\) \{ window\.OceanCollections\?\.set\(null\); return; \}/);
  /* « Effacer les filtres » et la remise à zéro de la planète retirent aussi la catégorie. */
  assert.match(list, /window\.OceanCollections\?\.clear\(\);/);
  assert.match(map, /window\.OceanCollections\?\.clear\(\);/);
  /* La fenêtre des filtres propose les mêmes catégories, une seule à la fois. */
  assert.match(list, /data-exl-coll="\$\{esc\(c\.id\)\}" aria-pressed="\$\{c\.id === cur\}"/);
  assert.match(list, /window\.OceanCollections\?\.set\(cl\.dataset\.exlColl \|\| null\)/);
  /* Une liste vide à cause d’une catégorie propose « Effacer les filtres ». */
  assert.match(list, /const filtered = !!\([^;]*A\.collection\(\)[^;]*\);/);
});

test('accueil : la rubrique vient après « Où partir », avant les pays, et n’affiche que des catégories fournies', () => {
  const feed = read('home-feed.js'), html = read('index.html');
  const L = require(path.join(root, 'home-layout-model.js'));
  const flat = L.V17.flat();
  assert.equal(flat.indexOf('types'), flat.indexOf('mois') + 1);
  assert.equal(flat.indexOf('pays'), flat.indexOf('types') + 1);
  assert.match(feed, /B\.types=typesSection\(seen\);/);
  assert.match(feed, /if\(n<3\)return '';/, 'une catégorie de moins de trois spots n’est pas montrée');
  assert.match(feed, /if\(tiles\.length<3\)return '';/, 'moins de trois tuiles : pas de rubrique');
  assert.match(feed, /window\.OceanCollections\?\.open\(ty\.dataset\.acType\)/);
  /* Le module est chargé avant Explorer, l’app et l’accueil. */
  const at = f => html.indexOf(`<script src="${f}`);
  assert.ok(at('spot-collections.js') > 0);
  for (const f of ['explore-list.js', 'app.js', 'home-feed.js']) assert.ok(at('spot-collections.js') < at(f), f);
});

test('aucun classement : ni « meilleur », ni « top » dans les textes des catégories', () => {
  for (const c of M.LIST) assert.doesNotMatch(`${c.title} ${c.short} ${c.sub}`, /meilleur|\btop\b|n°\s*1|classement/i, c.id);
});

test('les libellés courts sont traduits en anglais et en espagnol', () => {
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  for (const c of M.LIST) for (const k of [c.title, c.short]) { assert.ok(en[k], `en : ${k}`); assert.ok(es[k], `es : ${k}`); }
});

/* Recherche d’Explorer : un mot d’ambiance propose la catégorie (13 déc. 2026). */
test('catégories : la recherche propose la catégorie, en français, en anglais et en espagnol', () => {
  const S = M.suggest;
  assert.equal(S('lagon'), 'lagons'); assert.equal(S('Lagons'), 'lagons'); assert.equal(S('lag'), 'lagons');
  assert.equal(S('lagoon'), 'lagons'); assert.equal(S('laguna'), 'lagons');
  assert.equal(S('plongée'), 'plongees', 'accents ignorés'); assert.equal(S('dive'), 'plongees'); assert.equal(S('buceo'), 'plongees');
  assert.equal(S('île'), 'iles'); assert.equal(S('île maurice'), 'iles', 'premier mot seulement'); assert.equal(S('islas'), 'iles'); assert.equal(S('island'), 'iles');
  assert.equal(S('débutant'), 'debut'); assert.equal(S('beginner'), 'debut'); assert.equal(S('principiante'), 'debut');
  assert.equal(S('froid'), 'nord'); assert.equal(S('cold'), 'nord'); assert.equal(S('frío'), 'nord');
  assert.equal(S('légende'), 'legendes'); assert.equal(S('legend'), 'legendes'); assert.equal(S('leyenda'), 'legendes');
});

test('catégories : la recherche d’un lieu ne propose rien', () => {
  for (const q of ['', 'la', 'Lagos', 'Coolangatta', 'north shore', 'bali', 'hossegor', 'Islande', 'Legian', 'divers lieux'.slice(0, 2)]) assert.equal(M.suggest(q), null, q);
  /* Chaque catégorie a ses mots-clés, sans accent ni majuscule (la saisie est normalisée de la même façon). */
  for (const c of M.LIST) {
    assert.ok(Array.isArray(c.keys) && c.keys.length >= 5, c.id);
    for (const k of c.keys) assert.equal(k, M.plain(k), `${c.id} : ${k}`);
  }
  /* Un mot-clé ne désigne qu’une catégorie. */
  const all = M.LIST.flatMap(c => c.keys);
  assert.equal(new Set(all).size, all.length);
});

test('catégories : la suggestion est posée sous le champ de recherche d’Explorer', () => {
  const js = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'explore-list.js'), 'utf8');
  assert.match(js, /<button type="button" class="exl-sugg" data-exl="sugg" hidden><\/button>/);
  assert.match(js, /const send = v => \{\s*paintSugg\(v\);/, 'mise à jour à chaque saisie');
  assert.match(js, /function paintHead\(n\) \{\s*paintSugg\(input \? input\.value : ''\);/, 'et à chaque repeinte de l’en-tête');
  assert.match(js, /id !== OC\.id \?/, 'rien si la catégorie est déjà choisie');
  assert.match(js, /if \(!c \|\| !n\) \{ sugg\.hidden = true;/, 'rien si la catégorie est vide pour le sport en cours');
  assert.match(js, /window\.OceanCollections\?\.open\(id\);/);
});

/* Revue du 14 déc. : sur l’accueil, « L’été au frais » n’est proposé que de mai à septembre, et une envie ne reprend pas
   la photo d’un spot déjà montré plus haut (Blue Corner servait deux fois). On exécute les vraies fonctions. */
test('accueil, « Envies du moment » : envie de saison, jamais la même photo deux fois', () => {
  const vm = require('node:vm');
  const feed = read('home-feed.js');
  const grab = (start, end) => feed.slice(feed.indexOf(start), feed.indexOf(end, feed.indexOf(start)));
  const src = grab('  const typeInSeason=', '\n') + '\n' + grab('  function typeTile(c,i,seen){', '\n  /* « L’été au frais »');
  const spots = { plongees: [{ id: 'bluecorner' }, { id: 'yap' }, { id: 'tubbataha' }] };
  const ctx = { window: { OceanCollections: { spots: id => spots[id] || [] } }, photo: s => ({ thumb: s.id + '.webp' }), sharp: () => '', rise: () => '', esc: String, TYPE_SIZES: '', creditT: () => '', creditS: () => '' };
  vm.createContext(ctx); vm.runInContext(src + '\nthis.typeTile=typeTile;this.typeInSeason=typeInSeason;', ctx);
  assert.equal(ctx.typeInSeason({ id: 'nord' }, 11), false, 'pas en décembre');
  assert.equal(ctx.typeInSeason({ id: 'nord' }, 6), true, 'en juillet');
  assert.equal(ctx.typeInSeason({ id: 'plongees' }, 11), true);
  const seen = new Set(['bluecorner']);
  const html = ctx.typeTile({ id: 'plongees', cover: 'bluecorner', title: 'Plongées', picto: 'p.webp' }, 0, seen);
  assert.match(html, /src="yap\.webp"/, 'autre photo que celle déjà montrée');
  assert.ok(seen.has('yap'), 'notée à son tour');
  /* Sans doublon possible : la couverture choisie à la main. */
  assert.match(ctx.typeTile({ id: 'plongees', cover: 'bluecorner', title: 'P', picto: 'p' }, 0, new Set()), /src="bluecorner\.webp"/);
});
