/* Onglet « Pays » (3 déc. 2026, étape 1 de l’accueil v17) : cinquième onglet entre Explorer et Voyages, sur le site et dans
   la barre native iOS (même liste, symbole globe.europe.africa), écran posé dans index.html avant la levée du rideau,
   galerie des pays (cultures.js, renderPays) rangée par nombre de spots, filtre « En saison » d’après data/seasons.json,
   photos choisies par éclat sans trop de ciel, aide de Poulpy qui mène à l’onglet, textes traduits en anglais et en espagnol. */
const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, i18nContext, appSource } = require('./src-extract.cjs');
const M = require('../cultures-model.js');
const G = require('../native-glass-model.js');

const html = read('index.html'), shell = read('app-shell.js'), app = appSource(), design = read('design.js'), nav = read('navigation.js');
const cultures = read('cultures.js'), boot = read('cultures-boot.js'), css = read('cultures.css');
const json = f => JSON.parse(read(f));

test('Pays (8 déc. 2026) : plus d’onglet ; il s’ouvre depuis Explorer, écran présent avant la levée du rideau', () => {
  const at = html.indexOf('<nav class="nav'), bar = html.slice(at, html.indexOf('</nav>', at));
  assert.deepEqual([...bar.matchAll(/data-s="(\w+)"/g)].map(m => m[1]), ['home', 'spots', 'tribu', 'trips', 'profile', 'community']);
  assert.doesNotMatch(bar, /n-pays/);
  /* Explorer garde son sélecteur Planète · Liste · Pays (explore-list.js), qui ouvre l'écran Pays. */
  /* L’écran aussi est dans la page dès le départ (go('pays') le trouve), avec sa place réservée. */
  const mainAt = html.indexOf('<main class="screen-wrap"'), main = html.slice(mainAt, html.indexOf('</main>', mainAt));
  assert.match(main, /<section class="screen" id="pays" aria-labelledby="paysTitle">/);
  assert.match(main, /<div class="pays-body" id="paysBody" aria-busy="true"><div class="pays-wait" aria-hidden="true">/);
  assert.match(main, /<h1 id="paysTitle" tabindex="-1" translate="no" data-no-i18n>Pays<\/h1>/);
  assert.deepEqual([...main.matchAll(/data-pays-f="(\w+)"/g)].map(m => m[1]), ['all', 'season', 'eu', 'af', 'as', 'oc', 'na', 'sa']);
  /* Aucun script ne crée ni ne déplace ce bouton après coup : seule la coque (sous le rideau) range la barre. */
  for (const f of ['home-feed.js', 'cultures.js', 'cultures-boot.js', 'ui-nav.js', 'motion.js', 'native-glass.js'])
    assert.doesNotMatch(read(f), /data-s="pays"|data-s=\\"pays\\"/, f);
  assert.match(shell, /\['home','spots','tribu','trips','profile'\]\.forEach\(id=>\{const b=\$\(`:scope>button\[data-s="\$\{id\}"\]`,nav\);if\(b\)nav\.append\(b\);\}\);/);
  assert.match(shell, /window\.OceanBoot\?\.done\('shell'\);/, 'la coque est une étape du rideau');
});

test('nom de l’onglet écrit dans chaque langue, hors traduction (le dictionnaire dirait « Country »)', () => {
  assert.match(app, /const PAYS_LABEL=\{fr:'Pays',en:'Countries',es:'Países'\};/);
  const OB = { lang: 'es' }, ctx = vm.createContext({ window: { OB_I18N: OB }, OB_I18N: OB, document: { documentElement: { lang: 'es' } } });
  vm.runInContext(app.match(/const PAYS_LABEL=[^;]+;/)[0] + app.match(/function paysLabel\(\)\{[^\n]+\}/)[0] + ';this.paysLabel=paysLabel;', ctx);
  assert.equal(ctx.paysLabel(), 'Países');
  OB.lang = 'en'; assert.equal(ctx.paysLabel(), 'Countries');
  OB.lang = 'fr'; assert.equal(ctx.paysLabel(), 'Pays');
  assert.match(shell, /if\(t\.own\)\{b\.setAttribute\('translate','no'\);b\.setAttribute\('data-no-i18n',''\);\}/);
  assert.match(shell, /\{const h=\$\('#paysTitle'\);if\(h&&TABS\.pays\)h\.textContent=TABS\.pays\.label;\}/);
  assert.match(design, /const PAYS = typeof paysLabel === 'function' \? paysLabel\(\) : 'Pays';/);
  assert.match(design, /pays:'M20\.6 12a8\.6 8\.6 0 1 1-17\.2 0/, 'menu latéral : un globe');
  assert.match(nav, /if\(scr==='pays'&&typeof paysLabel==='function'\)\{mobileTitle\.setAttribute\('data-no-i18n',''\);mobileTitle\.setAttribute\('translate','no'\);mobileTitle\.textContent=paysLabel\(\);\}/);
});

test('navigation : Pays est une page d’Explorer (bouton Retour, onglet Explorer actif) ; Tribu est un écran racine', () => {
  const order = vm.runInNewContext('(' + app.match(/const SCREEN_ORDER=(\{[^}]+\});/)[1] + ')');
  assert.ok(order.spots < order.pays && order.pays < order.trips && order.tribu < order.trips && order.trips < order.profile, JSON.stringify(order));
  assert.match(app, /const TAB_ROOT=\{home:1,spots:1,tribu:1,trips:1,community:1,profile:1\};/);
  assert.match(app, /const TAB_PARENT=\{surf:'profile',challenges:'profile',pays:'spots'\};/);
  assert.match(nav, /const screens=\['home','spots','pays','tribu',/);
  assert.match(nav, /const isRoot=\['home','tribu','challenges','community','profile','surf'\]\.includes\(scr\)/);
  assert.match(nav, /pays:'les pays'/);
});

test('barre native iOS : SYMBOLS.pays = globe.europe.africa, sans version App Store', () => {
  assert.deepEqual(G.SYMBOLS.pays, ['globe.europe.africa', 'globe.europe.africa.fill']);
  /* Tribu (8 déc. 2026) : trois silhouettes, toujours sans version App Store (le natif lit la liste envoyée). */
  assert.deepEqual(G.SYMBOLS.tribu, ['person.3', 'person.3.fill']);
  assert.deepEqual(G.items(['home', 'spots', 'tribu', 'trips', 'profile'].map(id => ({ id, label: id }))).map(t => t.id), ['home', 'spots', 'tribu', 'trips', 'profile']);
  const ids = G.items(['home', 'spots', 'pays', 'trips', 'profile'].map(id => ({ id, label: id }))).map(t => t.id);
  assert.deepEqual(ids, ['home', 'spots', 'pays', 'trips', 'profile']);
  /* OceanGlass.swift lit une liste quelconque d’onglets envoyée par le web (aucun identifiant figé côté natif). */
  const swift = read('ios/App/App/OceanGlass.swift');
  assert.match(swift, /call\.getArray\("items", JSObject\.self\)/);
  assert.doesNotMatch(swift, /"spots"|"trips"|"profile"/);
});

test('tri des pays : du plus grand nombre de spots au plus petit, puis par nom dans la langue affichée', () => {
  const spots = [
    { id: 'a1', country: 'Allemagne' }, { id: 'f1', country: 'France' }, { id: 'f2', country: 'France' }, { id: 'f3', country: 'France' },
    { id: 'b1', country: 'Brésil' }, { id: 'b2', country: 'Brésil' }, { id: 'x', country: 'France', custom: true }, { id: 'e1', country: 'Espagne' }, { id: 'e2', country: 'Espagne' }];
  const rows = M.paysRows({ names: ['Allemagne', 'Brésil', 'Espagne', 'France', 'Malte'], spots, seasons: { b1: [11], e2: [0, 11], f1: [6] }, month: 11,
    worldOf: c => ({ Brésil: 'sa' }[c] || 'eu'), label: c => c, lang: 'fr' });
  assert.deepEqual(rows.map(r => `${r.country}:${r.n}:${r.season}:${r.world}`), ['France:3:0:eu', 'Brésil:2:1:sa', 'Espagne:2:1:eu', 'Allemagne:1:0:eu', 'Malte:0:0:eu']);
  /* Le nom affiché départage (anglais : « Germany » avant « Spain ») ; un spot privé ne compte pas. */
  const en = M.paysRows({ names: ['Espagne', 'Allemagne'], spots: [{ id: 1, country: 'Espagne' }, { id: 2, country: 'Allemagne' }], label: c => ({ Espagne: 'Spain', Allemagne: 'Germany' }[c]), lang: 'en' });
  assert.deepEqual(en.map(r => r.country), ['Allemagne', 'Espagne']);
  /* Données réelles : la France (98 spots) d’abord, jamais l’Allemagne ; 118 pays, 774 spots. */
  const cult = json('assets/data/cultures.fr.json').countries, cat = json('data/catalog.json');
  const real = M.paysRows({ names: Object.keys(cult), spots: cat, seasons: json('data/seasons.json'), month: 11, worldOf: c => (cult[c].w === 'fr' ? 'eu' : cult[c].w), label: c => cult[c].name, lang: 'fr' });
  assert.equal(real[0].country, 'France'); assert.equal(real[0].n, cat.filter(s => s.country === 'France' && !s.custom).length);
  for (let i = 1; i < real.length; i++) assert.ok(real[i - 1].n >= real[i].n, real[i].country);
  assert.equal(real.length, Object.keys(cult).length);
  assert.equal(real.reduce((a, r) => a + r.n, 0), cat.filter(s => s.country && !s.custom && cult[s.country]).length);
  assert.ok(real.filter(r => r.world === 'eu')[0].country === 'France');
});

test('filtre « En saison » : seulement les pays qui ont un spot en saison ce mois-ci (data/seasons.json), rien d’inventé', () => {
  const rows = M.paysRows({ names: ['Brésil', 'France', 'Japon'], spots: [{ id: 'b', country: 'Brésil' }, { id: 'f', country: 'France' }, { id: 'j', country: 'Japon' }, { id: 'b2', country: 'Brésil' }],
    seasons: { b: [11, 0], b2: [11], f: [6, 7], j: 'n’importe quoi' }, month: 11, worldOf: c => ({ Brésil: 'sa', Japon: 'as' }[c] || 'eu') });
  const by = Object.fromEntries(rows.map(r => [r.country, r]));
  assert.deepEqual([by['Brésil'].season, by.France.season, by.Japon.season], [2, 0, 0]);
  assert.equal(M.paysShown(by['Brésil'], 'season', 'bresil', ''), true);
  assert.equal(M.paysShown(by.France, 'season', 'france', ''), false);
  assert.equal(M.paysShown(by.France, 'eu', 'france', ''), true);
  assert.equal(M.paysShown(by.Japon, 'eu', 'japon', ''), false);
  assert.equal(M.paysShown(by.Japon, 'all', 'japon', ''), true);
  /* Sans saison connue (fichier absent) : aucun pays en saison. */
  assert.ok(M.paysRows({ names: ['Brésil'], spots: [{ id: 'b', country: 'Brésil' }], seasons: null, month: 11 }).every(r => r.season === 0));
  /* « En saison en <mois> » : les pays au plus grand nombre de spots en saison d’abord. */
  const real = M.paysRows({ names: Object.keys(json('assets/data/cultures.fr.json').countries), spots: json('data/catalog.json'), seasons: json('data/seasons.json'), month: 11 });
  const season = M.paysSeason(real);
  assert.ok(season.length > 10 && season.every(r => r.season > 0));
  for (let i = 1; i < season.length; i++) assert.ok(season[i - 1].season >= season[i].season);
  /* L’écran : le filtre et le mois courant de l’appareil, le filtre caché sans données de saison. */
  assert.match(cultures, /const month=new Date\(\)\.getMonth\(\)/);
  assert.match(cultures, /const chip=root\?\.querySelector\('\[data-pays-f="season"\]'\);if\(chip\)chip\.hidden=!seas;/);
});

test('recherche : début d’un mot du nom, sans accents ni majuscules', () => {
  const r = { world: 'as', season: 0 };
  assert.equal(M.paysShown(r, 'all', M.norm('Indonésie Indonesia'), 'indo'), true);
  assert.equal(M.paysShown(r, 'all', M.norm('Chine China'), 'in'), false, '« in » ne trouve pas Chine');
  assert.equal(M.paysShown(r, 'all', M.norm('Équateur Ecuador'), 'équ'), true);
  assert.equal(M.paysShown(r, 'all', M.norm('Nouvelle-Zélande New Zealand'), 'zel'), true);
  assert.equal(M.paysShown(r, 'all', M.norm('Inde India'), ''), true);
});

test('photos des pays : éclat, haute définition et pas trop de ciel (Danemark et Espagne ne montrent plus que du ciel)', () => {
  assert.equal(M.coverKey(100, 1600, 0), 106);
  assert.equal(M.coverKey(100, 800, M.SKY_FREE), 100, 'jusqu’à un quart de ciel, aucun retrait');
  assert.ok(M.coverKey(100, 1600, 65) < M.coverKey(76, 1600, 0), 'une photo surtout faite de ciel passe derrière');
  assert.equal(M.coverKey(undefined, 0, undefined), 55);
  /* Même choix que cultures.js (coverOf) sur les vraies données. */
  const ctx = { window: {} }; vm.runInNewContext(read('photo-catalog.js'), ctx);
  const P = ctx.window.SPOT_PHOTOS, cat = json('data/catalog.json'), scores = json('data/photo-scores.json'), sky = json('assets/data/photo-sky.json');
  const cover = c => {
    let best = null;
    for (const s of cat.filter(x => x.country === c && !x.custom)) {
      const p = P[s.id] || s.photo; if (!p || p.ai || !p.src) continue;
      const k = M.coverKey(scores[s.id], p.width, sky[s.id]);
      if (!best || k > best.k || (k === best.k && s.id < best.id)) best = { id: s.id, k };
    }
    return best && best.id;
  };
  assert.ok(sky.hvidesande > 40 && sky.corralejo > 40, 'Hvide Sande et Corralejo : surtout du ciel');
  assert.notEqual(cover('Danemark'), 'hvidesande');
  assert.notEqual(cover('Espagne'), 'corralejo');
  assert.ok((sky[cover('Danemark')] || 0) <= M.SKY_FREE && (sky[cover('Espagne')] || 0) <= M.SKY_FREE);
  /* La règle est bien celle de l’écran : cartes verticales avec le ciel, grandes cartes en paysage sans retrait. */
  assert.match(cultures, /const k=M\.coverKey\(window\.OCEAN_PHOTO_SCORES\?\.\[x\.s\.id\],x\.p\.w,tall\?sky\?\.\[x\.s\.id\]:0\);/);
  assert.match(cultures, /const cv=coverOf\(inS,false\)\|\|coverOf\(spotsOf\(c\),false\)/);
  assert.match(cultures, /window\.OceanPhotos\?\.sharp\?\.\(cv\.p,tileSizes\(\)\)/, 'pleine définition sur écran dense');
  /* Le fichier est dans assets/ : pris par le site, l’app et Cloudflare. */
  assert.match(cultures, /fetch\('assets\/data\/photo-sky\.json'\)/);
  assert.match(read('scripts/build-photo-sky.py'), /assets\/data\/photo-sky\.json/);
});

test('écran : construit après la levée du rideau, à l’ouverture de l’onglet ; toucher un pays ouvre sa page', () => {
  assert.match(boot, /addEventListener\('ocean:navigate',e=>\{if\(e\.detail==='pays'\)showPays\(\);\}\);/);
  assert.match(boot, /if\(window\.OceanBoot&&OceanBoot\.after\)OceanBoot\.after\(run\);else run\(\);/);
  assert.match(boot, /const run=\(\)=>ensure\(\)\.then\(v=>v\.renderPays\(host\)\)/);
  assert.match(cultures, /class="pays-card[^"]*" data-cult-open="\$\{esc\(c\)\}" data-cult-from="pays"/);
  assert.match(cultures, /class="pays-big" data-cult-open="\$\{esc\(c\)\}" data-cult-from="pays"/);
  assert.match(cultures, /syncQuizStamp\(\);syncMeta\(\);renderPassport\(\);syncBanner\(\);syncCountries\(\);syncPays\(\);/, 'tampon gagné : la carte et le compteur suivent');
  assert.match(cultures, /api\._view=\{[^}]*renderPays/);
  /* La vue Pays d’Explorer reste, mais n’est plus le chemin principal. */
  assert.match(app, /if\(v==='countries'&&window\.OceanCultures\)OceanCultures\.ensure\(\)\.then\(x=>x\.renderCountries\(cv\)\)/);
});

test('mise en page : marges de 16 px, rangée qui défile jusqu’au bord, mouvement d’appui seulement, coupé en mouvement réduit', () => {
  const block = css.slice(css.indexOf('/* ---------- Onglet « Pays »'));
  assert.match(block, /\.pays-rail\{[^}]*margin:0 calc\(-1 \* var\(--as-gutter,16px\)\);padding:2px var\(--as-gutter,16px\) 12px/);
  assert.match(block, /\.pays-chips\{[^}]*margin:0 calc\(-1 \* var\(--as-gutter,16px\)\);padding:0 var\(--as-gutter,16px\) 2px/);
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{:is\(\.pays-big,\.pays-card\)\{transition:none\}/);
  assert.match(block, /\.reduce-motion :is\(\.pays-big,\.pays-card\):active\{transform:none\}/);
  assert.doesNotMatch(block, /animation|rotate\(/, 'aucune animation d’entrée, tampon droit');
  for (const m of block.matchAll(/transition:([^;}]+)/g)) { assert.match(m[1], /^(none|transform )/, m[1]); assert.doesNotMatch(m[1], /\b(all|width|height|top|left|margin|padding)\b/, m[1]); }
  /* Libellés de la barre entiers sur un téléphone étroit (cinq onglets). */
  /* Lot 0b : barre peinte, libellés à 12 px (DIRECTION.md § 4.3) ; seul l’espacement se resserre. */
  assert.match(read('ui-tabbar.css'), /@media\(max-width:400px\)\{\.ocean-v2 #obOnglets>button\[data-s\]\{letter-spacing:-\.2px\}\}/);
});

test('aide de Poulpy : « où sont les pays ? » mène au nouvel onglet', () => {
  const K = require('../poulpy-knowledge.js'), topic = K.help.find(t => t.id === 'pays');
  assert.deepEqual(topic.action, { label: 'Voir les pays', do: 'countries' });
  assert.match(topic.text[0], /onglet, Pays/);
  assert.doesNotMatch(topic.text[0], /Explorer/);
  assert.match(read('poulpy-assistant.js'), /else if \(a\.do === 'countries'\) go\('pays'\);/);
  assert.doesNotMatch(read('poulpy-assistant.js'), /data-exl-view="countries"/);
});

test('textes : traduits à la main en anglais et en espagnol, sans tiret long, point médian, flèche ni émoji', () => {
  const T = (l, s) => i18nContext(l, {}).obT(s);
  assert.equal(T('en', '118 pays, 774 spots'), '118 countries, 774 spots');
  assert.equal(T('es', '118 pays, 774 spots'), '118 países, 774 spots');
  assert.equal(T('en', '13 spots en saison'), '13 spots in season');
  assert.equal(T('es', '1 spot en saison'), '1 spot en temporada');
  assert.equal(T('en', 'En saison en December'), 'In season in December');
  assert.equal(T('en', 'Retour vers les pays'), 'Back to countries');
  assert.equal(T('es', 'Retour vers les pays'), 'Volver hacia los países');
  assert.equal(T('en', 'Mes tampons : 2/118'), 'My stamps: 2/118');
  assert.equal(T('es', 'Pays tamponné'), 'País sellado');
  assert.equal(T('en', 'Filtrer les pays'), 'Filter countries');
  assert.equal(T('es', '13 en saison'), '13 en temporada');
  const keys = ['{0} pays, {1} spots', '{0} spots en saison', '1 spot en saison', '{0} en saison', 'Aucun pays en saison ce mois-ci.', 'Filtrer les pays', 'les pays', 'Mes tampons : {0}', 'Pays tamponné',
    require('../poulpy-knowledge.js').help.find(t => t.id === 'pays').text[0]];
  const src = json('locales/source/fr.json');
  for (const l of ['en', 'es']) {
    const d = json(`locales/translations/${l}.json`);
    for (const k of keys) {
      assert.ok(src.includes(k), 'clé extraite : ' + k);
      assert.ok(typeof d[k] === 'string' && d[k].trim() && d[k] !== k || /^\{0\} spots/.test(k), `${l} : ${k}`);
      for (const v of [k, d[k]]) assert.doesNotMatch(v, /[—·→←↗↘]|\p{Extended_Pictographic}/u, v);
    }
  }
});

/* Revue du 3 décembre : l’onglet et l’accueil ne disaient pas la même chose. La rangée du haut de l’onglet plaçait la
   France 3e en décembre (eau d’hiver) quand « Les pays à découvrir » de l’accueil l’écarte (eau sous 20 °C), et le filtre
   « En saison » gardait l’Europe en tête. */
test('« À découvrir en <mois> » : même règle que l’accueil (trois spots en saison, eau moyenne d’au moins 20 °C) ; filtre « En saison » rangé par spots en saison', () => {
  const cult = json('assets/data/cultures.fr.json').countries, cat = json('data/catalog.json'), climate = json('data/climate.json').spots;
  const sea = (s, m) => { const t = climate[s.id]?.sea; return t && t[m] != null ? t[m] : null; };
  const rows = M.paysRows({ names: Object.keys(cult), spots: cat, seasons: json('data/seasons.json'), month: 11, sea, label: c => cult[c].name, lang: 'fr' });
  const warm = M.paysWarm(rows);
  assert.ok(warm.length >= 8);
  assert.ok(!warm.some(r => r.country === 'France'), 'pas la France en décembre');
  for (const r of warm) assert.ok(r.season >= 3 && r.warm >= 20, r.country);
  for (let i = 1; i < warm.length; i++) assert.ok(warm[i - 1].season >= warm[i].season);
  /* Les mêmes pays, dans le même ordre, que ceux de l’accueil (assets/data/home-mois.js, au build). */
  const ctx = { window: {} }; vm.runInNewContext(read('assets/data/home-mois.js'), ctx);
  const home = JSON.parse(JSON.stringify(ctx.window.OB_HOME_MOIS.months[11].pays.map(r => r.c)));
  assert.deepEqual(warm.slice(0, 2).map(r => r.country), home.slice(0, 2));
  for (const c of home) assert.ok(warm.some(r => r.country === c), c + ' aussi dans l’onglet');
  /* Sans eau connue : aucun pays (l’écran garde alors « En saison en <mois> »). */
  assert.deepEqual(M.paysWarm(M.paysRows({ names: ['Brésil'], spots: [{ id: 'a', country: 'Brésil' }, { id: 'b', country: 'Brésil' }, { id: 'c', country: 'Brésil' }], seasons: { a: [11], b: [11], c: [11] }, month: 11 })), []);
  /* L’écran : titre, normales d’eau chargées à la demande, tri au toucher du filtre seulement. */
  assert.match(cultures, /const title=warm\.length\?`À découvrir en \$\{monthLong\(pMonth\)\}`:`En saison en \$\{monthLong\(pMonth\)\}`;/);
  assert.match(cultures, /window\.OceanSpotData\.load\('lite'\)/);
  assert.match(cultures, /pHost\.classList\.toggle\('is-season-mode',pFilter==='season'\);\n    paysSort\(\);/);
  assert.match(cultures, /function paysSort\(\)\{\n    const mode=pFilter==='season'\?'season':'all';if\(!pHost\|\|mode===pOrder\)return;pOrder=mode;/);
  for (const f of ['en', 'es']) assert.ok(json(`locales/translations/${f}.json`)['À découvrir en {0}'], f);
});

test('noms des pays en anglais et en espagnol : Dominica et El Salvador (plus « Dominique » ni « Salvador »)', () => {
  const en = json('assets/data/cultures.en.json').countries, es = json('assets/data/cultures.es.json').countries;
  assert.equal(en.Dominique.name, 'Dominica'); assert.equal(es.Dominique.name, 'Dominica');
  assert.equal(en.Salvador.name, 'El Salvador'); assert.equal(es.Salvador.name, 'El Salvador');
});

/* Revue du 3 décembre : sur oceanbuddy.app (Cloudflare), data/ n’était pas publié ; la page HTML revenait à la place du JSON. */
test('site public : data/seasons.json et data/photo-scores.json publiés, et seulement eux', () => {
  const b = read('scripts/build-static.cjs');
  assert.match(b, /for\(const f of \['seasons\.json','photo-scores\.json'\]\)fs\.copyFileSync\(path\.join\(root,'data',f\),path\.join\(dest,'data',f\)\);/);
  assert.doesNotMatch(b, /cpSync\(path\.join\(root,'data'\)/, 'jamais tout le dossier data/ (sources, scripts)');
});
