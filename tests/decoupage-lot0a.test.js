/* Lot 0a, découpage pour le travail en parallèle (DIRECTION.md § 9.1) :
   - fiche-app.js et onboarding.js, sortis d'app.js sans changer le comportement ni l'ordre d'appel : mêmes noms globaux,
     rien d'exécuté à leur chargement, écoutes de la fiche posées par app.js à leur place d'origine ;
   - événements ocean:fav, ocean:fiche, ocean:voyage, ocean:tampon et window.OceanApp (favs, toggleFav, openSpot) ;
   - index.html : un bloc <!-- lot:X début --> … <!-- lot:X fin --> autour de chaque écran, balises des fichiers des lots
     suivants posées vides (aucun code exécuté) ;
   - ui-nav.css découpée en ui-tabbar.css et ui-profil.css, ui-listes.css en ui-listes.css (Explorer) et ui-voyages.css. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { read, fnSource, root } = require('./src-extract.cjs');

const html = read('index.html'), app = read('app.js'), fiche = read('fiche-app.js'), onb = read('onboarding.js');
const sansCommentaires = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const declare = (src, n) => new RegExp('(?:^|\\n)(?:async\\s+)?function\\s+' + n + '\\s*\\(').test(src);
const scripts = [...html.matchAll(/<script src="([^"?]+)(?:\?v=[0-9a-f]+)?"><\/script>/g)].map(m => m[1]);
const feuilles = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)(?:\?v=[0-9a-f]+)?">/g)].map(m => m[1]);

const FICHE = ['detailShowPage', 'detailOpenPage', 'showDetailCat', 'detailTabOf', 'detailPage', 'openSpot', 'setHeroPhoto', 'setDetailSport',
  'renderDetailSports', 'renderDetailFacts', 'renderSpotSource', 'renderFaune', 'renderPreserve', 'bioCard', 'carnetTag', 'ficheAppEcoutes'];
const ONB = ['onbNext', 'showStep', 'pickSport', 'pickLevel', 'finishOnb', 'rememberChoice', 'renderSportGuide', 'hideOnb', 'syncOnbOpen',
  'openActivityGate', 'renderMyChoice', 'chooseMySport', 'chooseMyLevel', 'levelLabel', 'openSettings', 'closeSettings', 'saveName',
  'toggleReduceMotion', 'resetProgress'];

test('fonctions sorties : déclarées une seule fois, dans leur nouveau fichier, plus dans app.js', () => {
  const tous = fs.readdirSync(root).filter(f => f.endsWith('.js')).map(f => [f, read(f)]);
  for (const [noms, fichier] of [[FICHE, 'fiche-app.js'], [ONB, 'onboarding.js']]) for (const n of noms) {
    const ou = tous.filter(([, s]) => declare(s, n)).map(([f]) => f);
    assert.deepEqual(ou, [fichier], n + ' : ' + ou.join(', '));
  }
  /* L'état de l'onboarding reste déclaré dans app.js, qui l'enregistre (saveState) : une seule déclaration. */
  assert.match(app, /\nlet onbStep=0,chosenLevel=null,chosenSport=null,quickGate=false,onbDone=false;\n/);
  assert.ok(!/\blet onbStep|chosenLevel=null,/.test(onb));
  /* Les appels d'index.html (onclick) visent toujours des fonctions globales qui existent. */
  const appelees = new Set([...html.matchAll(/onclick="([A-Za-z_$][\w$]*)\(/g)].map(m => m[1]));
  for (const n of ['onbNext', 'pickLevel', 'finishOnb', 'openSettings', 'closeSettings', 'saveName']) assert.ok(appelees.has(n), 'onclick ' + n);
  const declarees = new Set(tous.flatMap(([, s]) => [...s.matchAll(/(?:^|\n)(?:async\s+)?function\s+([\w$]+)\s*\(/g)].map(m => m[1])));
  for (const n of appelees) if (!['go', 'event', 'if'].includes(n)) assert.ok(declarees.has(n) || new RegExp('window\\.' + n + '\\s*=').test(tous.map(([, s]) => s).join('\n')), 'onclick « ' + n + ' » sans fonction');
});

test('chargement : onboarding.js puis fiche-app.js, juste avant app.js, en scripts classiques (mêmes noms globaux)', () => {
  const i = scripts.indexOf('app.js');
  assert.deepEqual(scripts.slice(i - 3, i + 1), ['explore-list.js', 'onboarding.js', 'fiche-app.js', 'app.js']);
  assert.match(html, /<script src="onboarding\.js\?v=[0-9a-f]{12}"><\/script>\n<script src="fiche-app\.js\?v=[0-9a-f]{12}"><\/script>\n<script src="app\.js\?v=/);
  for (const s of [fiche, onb]) { assert.doesNotMatch(s, /^\s*['"]use strict['"]/m); assert.doesNotMatch(s, /^\s*(?:import|export)\s/m); }
});

/* Un document qui note tout accès : charger le fichier ne doit rien lire ni écrire dans la page, ni lire l'état d'app.js. */
function chargerSeul(src) {
  const acces = [];
  const piege = nom => new Proxy(function () {}, { get(_, k) { acces.push(nom + '.' + String(k)); return piege(nom + '.' + String(k)); }, apply() { acces.push(nom + '()'); return piege(nom + '()'); } });
  const ctx = vm.createContext({ document: piege('document'), window: piege('window'), localStorage: piege('localStorage'), console });
  vm.runInContext(src, ctx);
  return { ctx, acces };
}

test('au chargement, fiche-app.js et onboarding.js ne posent que des déclarations : aucun accès à la page ni à l’état d’app.js', () => {
  for (const [f, src] of [['fiche-app.js', fiche], ['onboarding.js', onb]]) {
    const { ctx, acces } = chargerSeul(src);
    assert.deepEqual(acces, [], f + ' touche ' + acces.join(', '));
    for (const n of f === 'fiche-app.js' ? FICHE : ONB) assert.equal(typeof ctx[n], 'function', f + ' : ' + n);
  }
  /* Tables de données de la fiche, toujours globales (lues par vis-le-avant-model.js, i18n-extract.cjs, tests). */
  const { ctx } = chargerSeul(fiche);
  for (const n of ['BIOZONE', 'SPOT_ZONE', 'BIOPIC', 'PRESERVE', 'detailSport']) assert.ok(n in ctx, n);
});

test('écoutes de la fiche : posées par app.js à leur place d’origine, une seule fois, dans le même ordre', () => {
  /* À la place du bloc FAUNE & FLORE : après SPORT_VERB, avant showHomeCat (aucune autre instruction d'app.js entre les deux
     blocs sortis, donc l'ordre des écoutes et des appels est celui d'avant). */
  const appel = app.indexOf("if(typeof ficheAppEcoutes==='function')ficheAppEcoutes();");
  assert.ok(appel > app.indexOf('var SPORT_VERB=') && appel < app.indexOf('function showHomeCat('));
  assert.equal(app.split('ficheAppEcoutes()').length - 1, 1);
  assert.match(fnSource(fiche, 'ficheAppEcoutes'), /if\(ficheAppEcoutes\.fait\)return;ficheAppEcoutes\.fait=true;\n  ficheEcouterGestes\(\);ficheEcouterFaune\(\);ficheEcouterEchap\(\);ficheEcouterPages\(\);/);
  /* Une écoute réelle : appelée deux fois, ficheAppEcoutes n'ajoute rien la seconde fois. */
  const poses = [];
  const cible = { addEventListener: (t) => poses.push(t) };
  const ctx = vm.createContext({ document: Object.assign({ getElementById: () => cible }, cible), window: cible, console });
  vm.runInContext(['ficheEcouterGestes', 'ficheEcouterFaune', 'ficheEcouterEchap', 'ficheEcouterPages', 'ficheAppEcoutes'].map(n => fnSource(fiche, n)).join('\n'), ctx);
  ctx.ficheAppEcoutes(); const n = poses.length; ctx.ficheAppEcoutes();
  assert.equal(poses.length, n);
  assert.deepEqual(poses, ['click', 'click', 'keydown', 'keydown', 'ocean:navigate', 'scroll', 'ocean:navigate', 'ocean:hero-now']);
});

/* Contexte vm avec l'émetteur d'événements d'app.js : on y lit ce qui est annoncé. */
function avecEvenements(extra = {}) {
  const annonces = [];
  const ctx = vm.createContext(Object.assign({
    console, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; this.bubbles = !!(o && o.bubbles); } },
    document: { dispatchEvent: e => annonces.push(e), getElementById: () => null },
  }, extra));
  ctx.annonces = annonces;
  vm.runInContext(fnSource(app, 'obAnnonce'), ctx);
  return ctx;
}

test('ocean:fav : le cœur annonce l’identifiant et le nouvel état, sur document avec propagation', () => {
  const ctx = avecEvenements({ favs: new Set(), currentSpot: null, saveState() {}, toast() {}, renderSpots() {}, renderMap() {}, setTimeout: f => f(), currentFilter: 'all' });
  vm.runInContext(fnSource(app, 'toggleFav'), ctx);
  ctx.toggleFav('uluwatu'); ctx.toggleFav('uluwatu');
  assert.deepEqual(ctx.annonces.map(e => [e.type, e.bubbles, JSON.stringify(e.detail)]),
    [['ocean:fav', true, '{"id":"uluwatu","favori":true}'], ['ocean:fav', true, '{"id":"uluwatu","favori":false}']]);
  /* Favori archivé retiré depuis le Profil : annoncé aussi. */
  assert.match(fnSource(app, 'renderArchivedFavorites'), /favs\.delete\(gone\);saveState\(\);renderProfile\(\);toast\('Favori archivé retiré'\);obAnnonce\('fav',\{id:gone,favori:false\}\);/);
});

test('ocean:fiche : annoncé à l’ouverture d’une fiche, après go(\'detail\')', () => {
  assert.match(fnSource(fiche, 'openSpot'), /  go\('detail'\);\n  \/\*[^*]*\*\/\n  obAnnonce\('fiche',\{id:id\}\);\n\}$/);
});

test('ocean:tampon : une session notée pose son tampon ; nouveauPays seulement pour un premier spot du pays', () => {
  const SPOTS = [{ id: 'uluwatu', name: 'Uluwatu', country: 'Indonésie' }, { id: 'canggu', name: 'Canggu', country: 'Indonésie' }, { id: 'hossegor', name: 'Hossegor', country: 'France' }];
  const ctx = avecEvenements({ SPOTS, sessions: [], currentSpot: 'uluwatu', activeSport: null, spotSports: () => ['surf'], window: {},
    renderSessions() {}, saveState() {}, addXP() {}, renderChallenges() {}, checkBadges() {}, go() {} });
  vm.runInContext(fnSource(app, 'logSession'), ctx);
  ctx.logSession(); ctx.currentSpot = 'canggu'; ctx.logSession(); ctx.currentSpot = 'hossegor'; ctx.logSession(); ctx.currentSpot = 'inconnu'; ctx.logSession();
  assert.deepEqual(ctx.annonces.map(e => e.type + ' ' + JSON.stringify(e.detail)), [
    'ocean:tampon {"id":"uluwatu","pays":"Indonésie","nouveauPays":true}',
    'ocean:tampon {"id":"canggu","pays":"Indonésie","nouveauPays":false}',
    'ocean:tampon {"id":"hossegor","pays":"France","nouveauPays":true}']);
  assert.equal(ctx.sessions.length, 3);
});

test('ocean:voyage : annoncé une seule fois, par trips.js (contrat moteur M2) ; le relais d’app.js est retiré', () => {
  /* Avant le moteur M2, le profil comparait la liste et annonçait {nombre, avant, etape}. trips.js annonce désormais
     {raison, id, nombre} après chaque enregistrement réussi : un second émetteur doublerait l'événement. */
  assert.doesNotMatch(app, /function annoncerVoyages\b/);
  assert.doesNotMatch(app, /obAnnonce\('voyage'/);
  assert.doesNotMatch(fnSource(app, 'renderProfile'), /annoncerVoyages/);
  const trips = fs.readFileSync(path.join(root, 'trips.js'), 'utf8');
  assert.equal(trips.split("new CustomEvent('ocean:voyage'").length - 1, 1);
  /* Poulpy lit la forme du moteur : « cree », ou une étape gagnée par le voyage modifié. */
  assert.match(fs.readFileSync(path.join(root, 'poulpy.js'), 'utf8'), /d\.raison === 'cree' \|\| \(d\.raison === 'modifie'/);
});

test('window.OceanApp : favs(), toggleFav(id), openSpot(id), figé ; identifiants invalides sans effet', () => {
  const debut = app.indexOf('window.OceanApp=Object.freeze({'), fin = app.indexOf('\n});', debut) + 4;
  assert.ok(debut > 0 && debut < app.indexOf('/* ================= INIT'));
  const ouverts = [], bascules = [];
  const favs = new Set(['hossegor']);
  const ctx = vm.createContext({ window: {}, favs, SPOTS: [{ id: 'uluwatu' }, { id: 'hossegor' }],
    toggleFav: id => { bascules.push(id); if (favs.has(id)) favs.delete(id); else favs.add(id); }, openSpot: id => ouverts.push(id) });
  vm.runInContext(app.slice(debut, fin), ctx);
  const A = ctx.window.OceanApp;
  assert.ok(Object.isFrozen(A));
  const copie = A.favs(); copie.push('x');
  assert.equal(JSON.stringify(A.favs()), '["hossegor"]');
  assert.equal(A.toggleFav('uluwatu'), true); assert.equal(A.toggleFav('uluwatu'), false);
  assert.equal(A.toggleFav(''), null); assert.equal(A.toggleFav(42), null);
  assert.deepEqual(bascules, ['uluwatu', 'uluwatu']);
  assert.equal(A.openSpot('uluwatu'), true); assert.equal(A.openSpot('nulle-part'), false); assert.equal(A.openSpot(null), false);
  assert.deepEqual(ouverts, ['uluwatu']);
});

test('index.html : un bloc par écran, bien formé, avec le bon lot (§ 9.1)', () => {
  const marques = [...html.matchAll(/<!-- lot:([A-Za-z0-9]+) (début|fin) -->/g)];
  const pile = [], blocs = [];
  for (const m of marques) {
    if (m[2] === 'début') { assert.equal(pile.length, 0, 'bloc ouvert dans un autre : ' + m[0]); pile.push(m); }
    else { const d = pile.pop(); assert.ok(d && d[1] === m[1], 'fin sans début : ' + m[0]); blocs.push({ lot: m[1], a: d.index, b: m.index }); }
  }
  assert.equal(pile.length, 0);
  const lotDe = sel => { const i = html.indexOf(sel); assert.ok(i > 0, sel); const b = blocs.find(x => x.a < i && i < x.b); return b && b.lot; };
  const attendu = { 'id="onb"': 'H', 'id="home"': 'A', 'id="spots"': 'B', 'id="pays"': 'B', 'id="detail"': 'D', 'id="challenges"': 'H',
    'id="community"': 'H', 'id="profile"': 'H', 'id="surf"': 'H', 'id="tribu"': 'F', 'id="trips"': 'G', 'id="obOnglets"': '0b',
    'id="poulpyFab"': '0b', 'id="chatSheet"': '0b', 'id="quizModal"': 'H', 'id="settingsModal"': 'H' };
  for (const [sel, lot] of Object.entries(attendu)) assert.equal(lotDe(sel), lot, sel);
  /* Chaque écran (.screen) est dans un bloc ; la place de la recherche plein cadre (lot B) est réservée dans le bloc B. */
  for (const m of html.matchAll(/<section class="screen[^"]*" id="([a-z]+)"/g)) assert.ok(lotDe('id="' + m[1] + '"'), m[1] + ' hors bloc');
  assert.equal(lotDe('Recherche plein cadre #search'), 'B');
  /* La tête et la liste des scripts restent hors des blocs (intégrateur). */
  assert.ok(blocs.every(b => b.a > html.indexOf('<body') && b.b < html.indexOf('<script src="photo-catalog.js')));
});

const VIDES = {
  'wish-model.js': ['G', 'trips.js'], 'cache-trip.js': ['G', 'trips.js'], 'carnet.js': ['G', 'trips.js'],
  'voyages-ecran.js': ['G', 'trips.js'], 'lecons-progression.js': ['F', 'lecons-model.js'], 'raconter-local.js': ['F', 'lecons-model.js'],
  'raconter.js': ['F', 'lecons-model.js'], 'share-card.js': ['I', 'deep-link.js'], 'search-model.js': ['B', 'navigation.js'], 'search.js': ['B', 'navigation.js'],
  'fiche-parcours.js': ['D', 'spot-voyage.js'], 'home-sections.js': ['A', 'home-layout-model.js'], 'home-semaine.js': ['A', 'home-layout-model.js'],
  'reglages.js': ['H', 'ui-nav.js'], 'hors-ligne.js': ['H', 'ui-nav.js'], 'export-donnees.js': ['H', 'ui-nav.js'],
};

test('fichiers des lots suivants : posés et chargés à leur place, vides de code (aucun coût au démarrage hormis leur lecture)', () => {
  for (const [f, [lot, apres]] of Object.entries(VIDES)) {
    assert.ok(scripts.includes(f), f + ' absent d’index.html');
    assert.ok(scripts.indexOf(f) > scripts.indexOf(apres), f + ' après ' + apres);
    const src = read(f);
    assert.equal(sansCommentaires(src).trim(), '', f + ' contient du code');
    assert.match(src, new RegExp('^/\\* Lot ' + lot + ' : '), f);
  }
  /* cache-spot.js est rempli par le lot 0b (DIRECTION.md § 7.11) : toujours chargé après trips.js, et rien avant ocean:home-ready. */
  assert.ok(scripts.indexOf('cache-spot.js') > scripts.indexOf('trips.js'));
  assert.match(read('cache-spot.js'), /^\/\* Lot 0b : /);
  /* Les accueils : home-sections.js et home-semaine.js avant home-feed.js, seul propriétaire de #home. */
  for (const f of ['home-sections.js', 'home-semaine.js']) assert.ok(scripts.indexOf(f) < scripts.indexOf('home-feed.js'));
  for (const f of ['search.css']) {
    assert.ok(feuilles.includes(f), f);
    assert.equal(sansCommentaires(read(f)).trim(), '', f + ' contient des règles');
    assert.ok(read(f).startsWith('/* @creme-tokens */'));
  }
  /* onboarding.css est rempli par le lot H (décor peint en couches, « Passer ») : toujours à sa place, jetons seulement. */
  assert.ok(feuilles.includes('onboarding.css'));
  assert.ok(read('onboarding.css').startsWith('/* @creme-tokens */'));
  /* Tous les fichiers chargés existent. */
  for (const f of [...scripts, ...feuilles]) assert.ok(fs.existsSync(path.join(root, f)), f);
});

test('ui-nav.css et ui-listes.css découpées : quatre feuilles dans l’ordre d’avant, même cascade', () => {
  assert.ok(!fs.existsSync(path.join(root, 'ui-nav.css')));
  assert.ok(!feuilles.includes('ui-nav.css'));
  const i = feuilles.indexOf('ui-tabbar.css');
  assert.deepEqual(feuilles.slice(i, i + 6), ['ui-tabbar.css', 'ui-profil.css', 'onboarding.css', 'ui-listes.css', 'ui-voyages.css', 'search.css']);
  assert.equal(feuilles[i - 1], 'ui-accueil.css');
  assert.equal(feuilles[i + 6], 'poulpy-adulte.css');
  for (const f of ['ui-tabbar.css', 'ui-profil.css', 'ui-listes.css', 'ui-voyages.css']) assert.ok(read(f).startsWith('/* @creme-tokens */'), f);
  const tab = read('ui-tabbar.css'), prof = read('ui-profil.css'), liste = read('ui-listes.css'), voy = read('ui-voyages.css');
  assert.match(tab, /1\. Barre d’onglets/); assert.doesNotMatch(tab, /\.pv-(?:spot|tile|pass|seg)\b/);
  assert.match(prof, /2\. Profil court/); assert.match(prof, /3\. Écrans rattachés au Profil/); assert.doesNotMatch(prof, /\.nav>button/);
  assert.doesNotMatch(sansCommentaires(liste), /\.tv-|#trips|\.trip-/, 'Voyages hors de ui-listes.css');
  /* Seule exception : la pastille de sport des idées de voyage reprend la marque d'Explorer. */
  assert.deepEqual([...sansCommentaires(voy).matchAll(/[^}\n]*\.exl-[^{]*\{/g)].map(m => m[0]), ['.ocean-v2 .tv-idea-sport .exl-mark{']);
  /* La règle « Pays » qui fermait ui-nav.css ouvre ui-listes.css : même place dans la cascade. */
  assert.ok(sansCommentaires(liste).trim().startsWith('@media(max-width:959px){body.has-app-back #pays .pays-top{padding-top:54px}}'));
});

test('index.html : aucun script ni feuille chargé deux fois (doublons de fusion)', () => {
  const deux = l => l.filter((f, i) => l.indexOf(f) !== i);
  assert.deepEqual(deux(scripts), [], 'scripts en double');
  assert.deepEqual(deux(feuilles), [], 'feuilles en double');
});

test('Tribu : aucun picto demandé à un chemin absent (OBKit.picto, sinon repli) ; carte : échecs de tuiles avant « load » écoutés', () => {
  const tribu = read('tribu-screen.js');
  assert.doesNotMatch(tribu, /'assets\/pictos\/tribu\//, 'pas de chemin en dur vers des pictos non livrés');
  assert.match(tribu, /OBKit\.picto\('tribu\/' \+ r\.id\)/);
  for (const m of tribu.matchAll(/repli: '([^']+)'/g)) assert.ok(fs.existsSync(path.join(root, m[1])), m[1]);
  const carte = read('ocean-map.js');
  assert.ok(carte.indexOf("m.on('error',()=>{})") > -1 && carte.indexOf("m.on('error',()=>{})") < carte.indexOf("m.once('load'"), 'écouteur d’erreur posé avant l’attente de « load »');
});
