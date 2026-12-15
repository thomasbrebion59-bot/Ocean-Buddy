/* Accueil v2 (interface v2, 20 novembre 2026) puis accueil v17 (3 décembre 2026) : home-feed.js (bloc « Accueil v2 »),
   home-layout-model.js, ui-accueil.css et les ajouts de ui-v2.css.
   - accueil v17 : en haut un vrai lieu en plein cadre (cinq destinations du mois, au geste seulement), puis « Mes spots »
     compact, « Pour toi aujourd’hui » sur une ligne, « Où partir en <mois> » avec le mois qu’on touche, « Les pays à
     découvrir », « Ton voyage » (billet ou carte de Poulpy) et le carnet du mois (saison de vent, mot du jour, Avent) ;
   - structure : le haut (date, salut, pastille, recherche) puis « Mes spots », « Bon aujourd’hui », « En <mois> »,
     « Cultures » ; ce qui est retiré de l’accueil ne s’y affiche plus, mais son code reste ;
   - démarrage : l’étape « feed » toujours signalée, rien d’ajouté ni de déplacé après le montage, hauteurs réservées ;
   - vie : entrée une seule fois, transform et opacity seulement, aucune boucle, rien en mouvement réduit ;
   - Noël : les crochets de noel.css sont gardés, rien n’y est imité ; l’Avent du 1er au 24 décembre seulement ;
   - textes : aucun texte en dur hors de la chaîne de traduction ;
   - passe d’amélioration du 23 novembre : fond crème, noms entiers, salut et pastille sur une ligne, illustrations,
     rangée du mois tenue dans sa colonne, vie après l’entrée (défilement, retour, conditions rafraîchies). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../home-layout-model.js');
const { load } = require('./src-extract.cjs');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const feed = read('home-feed.js'), css = read('ui-accueil.css'), ui = read('ui-v2.css'), html = read('index.html');
const v2 = feed.slice(feed.indexOf('/* ================= Accueil v2'), feed.indexOf('/* ================= Fin de l’accueil v2'));
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const fn = name => { const i = v2.indexOf('function ' + name + '('); assert.ok(i >= 0, 'fonction ' + name); const j = v2.indexOf('\n  }\n', i); return v2.slice(i, j + 4); };
/* Taille d’une image WebP (en-tête VP8, VP8L ou VP8X), sans dépendance. */
function webp(file) {
  const b = fs.readFileSync(path.join(root, file));
  assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', file + ' : WebP');
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
  return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
}

/* ---------- Modèle pur ---------- */
test('ordre de la v2 : deux colonnes, quatre rubriques et l’Avent ; lues l’une après l’autre sur téléphone', () => {
  assert.deepEqual(L.V2, [['mesSpots', 'bon'], ['avent', 'mois', 'cultures']]);
  assert.deepEqual(L.V2.flat(), ['mesSpots', 'bon', 'avent', 'mois', 'cultures']);
  /* L’ancien fil reste décrit (code gardé). */
  assert.ok(L.ORDER.includes('pourtoi') && L.FOLDED.includes('planete'));
});

test('accueil v17 : rubriques, rotation du jour, saison, billet, saison de vent, carnet (modèle pur)', () => {
  /* Lot B (14 déc. 2026) : le carnet du mois est parti dans Découverte ; la porte vers cet onglet ferme l’accueil. */
  assert.deepEqual(L.V17, [['mesSpots', 'bon', 'mois', 'types', 'pays'], ['voyage', 'porte']]);
  assert.deepEqual(L.V17.flat(), ['mesSpots', 'bon', 'mois', 'types', 'pays', 'voyage', 'porte'], 'téléphone : cet ordre, à la suite');
  assert.deepEqual(L.rotate(['a', 'b', 'c', 'd', 'e'], 3), ['d', 'e', 'a', 'b', 'c'], 'la destination du jour en premier');
  assert.deepEqual(L.rotate(['a', 'b', 'c', 'd', 'e'], 31), ['b', 'c', 'd', 'e', 'a']);
  assert.deepEqual(L.rotate([], 3), []);
  assert.deepEqual(L.rotate(null, 3), []);
  for (const [m, k] of [[11, 'hiver'], [0, 'hiver'], [1, 'hiver'], [2, 'printemps'], [4, 'printemps'], [5, 'ete'], [7, 'ete'], [8, 'automne'], [10, 'automne']]) assert.equal(L.seasonOf(m), k, 'mois ' + m);
  assert.equal(L.ticket(null), null, 'sans voyage : la carte de Poulpy');
  assert.deepEqual(L.ticket({ trip: { id: 't' }, when: { state: 'upcoming', days: 42 } }), { state: 'upcoming', big: 42 });
  assert.deepEqual(L.ticket({ trip: { id: 't' }, when: { state: 'ongoing', days: 3 } }), { state: 'ongoing', big: 3 });
  assert.deepEqual(L.ticket({ trip: { id: 't' }, when: { state: 'undated', days: null } }), { state: 'undated', big: null });
  assert.equal(L.ticket({ trip: { id: 't' }, when: { state: 'past', days: null } }), null);
  assert.deepEqual(L.windyMonths([60, 55, 49, 10, null, 0, 0, 0, 0, 0, 51, 50]), [0, 1, 10, 11], 'un jour sur deux au moins');
  assert.deepEqual(L.carnet({ vent: true, mot: true, avent: true }), ['vent', 'mot', 'avent']);
  assert.deepEqual(L.carnet({ vent: false, mot: true, avent: false }), ['mot'], 'hors décembre : pas d’Avent');
  assert.deepEqual(L.carnet({ vent: true, mot: false, avent: false }), ['vent']);
});

test('salut : « Bonjour » le jour, « Bonsoir » le soir ; l’après-midi a son salut hors du français', () => {
  for (const h of [5, 9, 12, 15, 17]) assert.equal(L.hello(h, 'fr'), 'Bonjour', h + ' h');
  for (const h of [18, 21, 23, 0, 4]) assert.equal(L.hello(h, 'fr'), 'Bonsoir', h + ' h');
  assert.equal(L.hello(9, 'en'), 'Bonjour');
  assert.equal(L.hello(15, 'en'), 'Bon après-midi', '« Good morning » à 15 h serait faux');
  assert.equal(L.hello(15, 'es'), 'Bon après-midi');
  assert.equal(L.hello(20, 'es'), 'Bonsoir');
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  for (const k of ['Bonjour', 'Bon après-midi', 'Bonsoir']) assert.ok(en[k] && es[k], k);
});

test('« Mes spots » : les favoris, sinon les derniers spots vus, trois lignes au plus', () => {
  const known = id => id !== 'parti';
  assert.deepEqual(L.mine(), { kind: 'none', ids: [], total: 0 });
  assert.deepEqual(L.mine({ favs: new Set(['a', 'b']), recent: [{ id: 'z', ts: 3 }], known }), { kind: 'favs', ids: ['a', 'b'], total: 2 }, 'des favoris : eux seuls');
  assert.deepEqual(L.mine({ favs: [], recent: [{ id: 'x' }, { id: 'parti' }, 'y', { id: 'x' }, { id: 'w' }, { id: 'v' }], known }), { kind: 'recent', ids: ['x', 'y', 'w'], total: 3 }, 'sinon les trois derniers vus encore au catalogue');
  /* Plus de trois favoris : ceux regardés le plus récemment, dans l’ordre où ils ont été ajoutés. */
  const m = L.mine({ favs: ['a', 'b', 'c', 'd', 'e'], recent: [{ id: 'e' }, { id: 'q' }, { id: 'b' }], known });
  assert.deepEqual(m, { kind: 'favs', ids: ['a', 'b', 'e'], total: 5 });
  assert.deepEqual(L.mine({ favs: ['a', 'parti', 'b'], known }).ids, ['a', 'b'], 'un favori sorti du catalogue ne compte pas');
  assert.equal(L.mine({ favs: ['a', 'b', 'c', 'd'], n: 2 }).ids.length, 2);
});

test('« Bon aujourd’hui » : les créneaux d’abord, puis ce dont on ne sait rien dire, « pas aujourd’hui » en dernier', () => {
  const c = (id, country, verdict, day) => ({ id, country, e: verdict === undefined ? null : { now: {}, verdict, day: day || 'today' } });
  assert.deepEqual(L.good([c('n1', 'A', 'non'), c('p1', 'B', 'possible'), c('b1', 'C', 'bon'), c('u1', 'D', null), c('b2', 'E', 'bon')]), ['b1', 'b2', 'p1']);
  assert.deepEqual(L.good([c('bt', 'A', 'bon', 'tomorrow'), c('b', 'B', 'bon'), c('p', 'C', 'possible')]), ['b', 'bt', 'p'], 'aujourd’hui avant demain');
  assert.deepEqual(L.good([c('n1', 'A', 'non'), c('u1', 'B', null), c('n2', 'C', 'non'), c('u2', 'D')]), ['u1', 'u2', 'n1'], '« non » seulement pour compléter');
  /* Un spot par pays tant qu’il y a le choix dans la même classe ; un créneau du même pays passe avant un spot sans verdict. */
  assert.deepEqual(L.good([c('f1', 'France', 'bon'), c('f2', 'France', 'bon'), c('p', 'Portugal', 'bon'), c('e', 'Espagne', 'bon')]), ['f1', 'p', 'e']);
  assert.deepEqual(L.good([c('f1', 'France', 'bon'), c('f2', 'France', 'possible'), c('x', 'Chili', null)]), ['f1', 'f2', 'x']);
  assert.deepEqual(L.good([c('a', 'A', 'bon')], { n: 3 }), ['a']);
  assert.deepEqual(L.good([c('a', 'A', 'bon'), c('b', 'B', 'bon')], { n: 1 }), ['a']);
  /* Sans donnée du moment (now null), un verdict ne compte pas. */
  assert.deepEqual(L.good([{ id: 'vide', country: 'A', e: { now: null, verdict: 'bon' } }, c('p', 'B', 'possible')], { n: 1 }), ['p']);
  assert.equal(L.goodProven([{ now: {}, verdict: 'non' }, { now: {}, verdict: null }, null]), false);
  assert.equal(L.goodProven([{ now: {}, verdict: 'possible' }]), true);
  assert.equal(L.goodProven([{ now: null, verdict: 'bon' }]), false);
});

/* ---------- Structure ---------- */
test('haut (accueil v17) : un vrai lieu en plein cadre ; la date, le salut, le compte à rebours, la pastille et la recherche dessus ; aucun défilement automatique', () => {
  assert.match(feed, /function hero\(\)\{\n    if\(V2\)return topV2\(\);/);
  const top = fn('topV2');
  const at = s => { const i = top.indexOf(s); assert.ok(i >= 0, s); return i; };
  /* Jury n° 5 : l’en-tête d’abord dans l’ordre du clavier, puis les photos. */
  assert.ok(at('data-hf-search') < at('data-ac-slides'));
  assert.ok(at('data-ac-date') < at('data-ac-hi') && at('data-ac-hi') < at('data-ac-me') && at('data-ac-me') < at('data-hf-search'));
  assert.match(top, /class="hf-top ac-top ac-hero/, 'le haut garde .hf-top (contrôle du démarrage : premier bloc visible à la levée)');
  assert.match(top, /aria-label="Où veux-tu aller \?"/);
  assert.doesNotMatch(top, /quickRow\(\)|acts\(\)|heroBox\(\)/);
  /* Cinq destinations du mois (assets/data/home-mois.js), celle du jour d’abord ; points (téléphone) et liste (ordinateur). */
  assert.match(fn('heroSlides'), /monthOf\(now\.getMonth\(\)\)\?\.hero/);
  assert.match(top, /class="ac-dot\$\{i\?'':' on'\}" data-ac-pick="\$\{i\}"/);
  assert.match(fn('heroList'), /data-ac-pick="\$\{i\}"/);
  /* Une photo : la saison (règles existantes), le nom, le pays (sa page), l’eau du mois (normales), « Découvrir le spot ». */
  const slide = fn('heroSlide');
  assert.match(slide, /seasonText\(h\.season,m\)/);
  assert.match(slide, /data-cult-open="\$\{esc\(s\.country\)\}" data-cult-from="home"/);
  assert.match(slide, /seaCap=`Eau en \$\{monthName\(m\)\}`/);
  assert.match(slide, /<button type="button" class="ac-go" data-hf-open="\$\{esc\(s\.id\)\}">Découvrir le spot<\/button>/);
  assert.match(slide, /credit=by\?`Photo : \$\{who\}`/, 'la photo est créditée (auteur et licence)');
  /* Auteur écrit en wikicode sur Commons (Phu Quoc) : le nom seul dans le crédit. */
  const au = load('home-feed.js', ['authorText']);
  assert.equal(au.authorText('[//commons.wikimedia.org/wiki/User:Trantuonglam Trantuonglam]'), 'Trantuonglam');
  assert.equal(au.authorText('SV Zanshin'), 'SV Zanshin');
  /* Photo du téléphone : le recadrage portrait en haute définition (assets/hero/, 1320 et 880 px), sur ordinateur la photo
     de la fiche ; la première tout de suite, les autres une à la fois (la suivante seulement). */
  assert.match(slide, /<picture><source media="\$\{HERO_MQ\}" \$\{i\?'data-srcset':'srcset'\}="\$\{esc\(heroSet\(s\.id\)\)\}" sizes="100vw">/);
  assert.match(v2, /const HERO_MQ='\(max-width:599px\)';/);
  assert.match(v2, /const heroSet=id=>`assets\/hero\/\$\{id\}-880\.jpg 880w, assets\/hero\/\$\{id\}\.jpg 1320w`;/);
  assert.match(fn('heroLoad'), /source\[data-srcset\]/);
  assert.match(v2, /function heroLater\(\)\{heroLoad\(heroAt\+1\);\}/);
  assert.match(fn('bindHeroV17'), /const i=heroIndex\(track\);syncHeroPick\(i\);heroLoad\(i\);heroLoad\(i\+1\);/);
  /* Cœur : son nom suit l’état (« Retirer des favoris : … » une fois ajouté), clé du dictionnaire avec {0}. */
  assert.match(slide, /data-fav-name="\$\{esc\(name\)\}" aria-label="\$\{esc\(favLabel\(fav,name\)\)\}"/);
  const fl = load('home-feed.js', ['favLabel', 'favName']);
  assert.equal(fl.favLabel(true, 'Raja Ampat'), 'Retirer des favoris : Raja Ampat');
  assert.equal(fl.favLabel(false, 'Raja Ampat'), 'Ajouter aux favoris : Raja Ampat');
  const attrs = { 'aria-label': 'Ajouter aux favoris : Raja Ampat' }, btn = { dataset: { favName: 'Raja Ampat' }, getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } };
  fl.favName(btn, true); assert.equal(attrs['aria-label'], 'Retirer des favoris : Raja Ampat');
  assert.match(feed, /fav\.classList\.toggle\('on',on\);favName\(fav,on\);/);
  assert.match(feed, /function syncHeroFavs\(\)\{[^\n]*favName\(b,on\);/);
  for (const f of ['en', 'es']) {
    const t = JSON.parse(read(`locales/translations/${f}.json`));
    for (const k of ['Ajouter aux favoris : {0}', 'Retirer des favoris : {0}']) assert.ok(t[k] && !/ :/.test(t[k]), f + ' : ' + k);
  }
  /* Cibles de 44 px : points et lien du pays. */
  assert.match(css, /\.ocean-v2 \.ac-dot\{display:grid;place-items:center;width:44px;height:44px;/);
  assert.match(css, /\.ocean-v2 \.ac-slide-country\{[^}]*min-height:44px;/);
  /* Au geste seulement : un défilement suivi, aucune minuterie. */
  assert.doesNotMatch(fn('bindHeroV17') + fn('pickHero'), /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(css, /\.ocean-v2 \.ac-slide\{[^}]*scroll-snap-align:start;scroll-snap-stop:always/);
  /* Saison : la période qui contient ce mois, sans tiret. */
  const c = load('home-feed.js', ['seasonText'], { monthName: (m, st) => (st === 'short' ? ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m] : 'décembre'), lang: () => 'fr' });
  assert.equal(c.seasonText([9, 10, 11, 0, 1, 2, 3], 11), 'En saison d’oct. à avr.');
  assert.equal(c.seasonText([11, 0, 1, 2, 6, 7], 11), 'En saison de déc. à mars');
  assert.equal(c.seasonText([11], 11), 'En saison en décembre');
  assert.equal(c.seasonText([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 11), 'En saison toute l’année');
  assert.equal(c.seasonText([5, 6], 11), '', 'hors saison : rien');
  /* Salut : la règle du modèle, le prénom comme avant. */
  assert.match(fn('helloText'), /Layout\?\.hello\?Layout\.hello\(new Date\(\)\.getHours\(\),lang\(\)\)/);
  assert.match(fn('helloText'), /userName!=='Explorateur'/);
  /* La pastille ouvre le choix existant (« Mon sport et mon niveau » des Réglages). */
  assert.match(feed, /if\(e\.target\.closest\('\[data-ac-me\]'\)\)\{if\(typeof openSettings==='function'\)openSettings\('sport'\);return;\}/);
  /* La recherche existante. */
  assert.match(feed, /if\(search\)\{document\.querySelector\('\.mobile-search'\)\?\.click\(\);return;\}/);
  assert.match(css, /\.ocean-v2 #home\.hf-on>\.as-large\{display:none\}/, 'le grand titre de la coque ne double pas le salut');
  /* Barre d’état claire sur la photo (app iOS), tant que la page n’a pas défilé, et seulement quand la photo passe sous
     elle (959 px et moins) : sur iPad en paysage, la photo est une carte sous l’en-tête crème. Rotation suivie. */
  assert.match(read('app-shell.js'), /const homePhoto=body\.dataset\.screen==='home'&&!body\.classList\.contains\('is-scrolled'\)&&\(!heroMQ\|\|heroMQ\.matches\)&&!!document\.querySelector\('#home \.ac-hero:not\(\.is-empty\)'\);/);
  assert.match(read('app-shell.js'), /const heroMQ=window\.matchMedia\?matchMedia\('\(max-width:959px\)'\):null;/);
  assert.match(read('app-shell.js'), /heroMQ\?\.addEventListener\?\.\('change',statusbar\)/);
});

test('rubriques (accueil v17) : Mes spots, Pour toi, Où partir en <mois>, Les pays à découvrir, Ton voyage, la porte vers Découverte', () => {
  assert.match(feed, /function render\(\)\{\n    if\(V2\)return renderV2\(\);/);
  const r = fn('renderV2');
  for (const k of ['B.mesSpots=mineSection()', 'B.bon=goodSection(used)', 'B.mois=monthSection(pool,used)', 'B.types=typesSection(seen)', 'B.pays=paysSection()', 'B.voyage=tripSection()', 'B.porte=doorSection()']) assert.ok(r.includes(k), k);
  /* Lot B : le carnet du mois n’est plus rendu sur l’accueil (il vit dans Découverte) ; son code reste, ses cartes servent là-bas. */
  assert.doesNotMatch(r, /B\.carnet|carnetSection\(/);
  assert.ok(feed.includes('function carnetSection('), 'code gardé : carnetSection');
  assert.match(fn('doorSection'), /<section class="ac-sec ac-porte" data-hf="porte" aria-labelledby="acPorteT">/);
  assert.match(fn('doorSection'), /<h2 class="ui-title" id="acPorteT">Découverte<\/h2><p>Chaque jour : un pays, trois histoires, un mot à deviner\.<\/p>/);
  assert.match(fn('doorSection'), /assets\/ui\/tour-du-monde\.webp/);
  assert.match(feed, /if\(e\.target\.closest\('\[data-ac-porte\]'\)\)\{go\('decouverte'\);return;\}/, 'la porte ouvre l’onglet Découverte');
  assert.match(r, /Layout\?\.V17/);
  assert.match(r, /heroSlides\(\)\.forEach\(x=>used\.add\(x\.s\.id\)\)/, 'les destinations du haut ne reviennent pas plus bas');
  /* Retiré de l’accueil : aucun de ces blocs n’est rendu par la v2… */
  assert.doesNotMatch(r, /noelSection|forYouSection|planCard|surfCard|worldCard|plusSection|culturesSection|rail\(|moods\(|heroBox/);
  /* …mais leur code reste. */
  for (const f of ['heroBox', 'forYouSection', 'noelSection', 'plusSection', 'worldCard', 'planCard', 'surfCard', 'moods', 'quickRow']) assert.ok(feed.includes('function ' + f + '('), 'code gardé : ' + f);
  /* Les blocs des autres scripts (Ton espace, immersion, nouveautés, Poulpy) : places réservées cachées. */
  assert.match(r, /<div class="ac-off" hidden>\$\{Object\.keys\(OWNED\)\.map\(slot\)\.join\(''\)\}<\/div>/);
  assert.match(css, /\.ocean-v2 #home \.ac-off\{display:none!important\}/);
  assert.match(css, /\.ocean-v2 #home\.hf-on>\.mm-band\{display:none\}/);
  assert.doesNotMatch(html, /class="hf-ambient"/);
  /* Titres de 1 à 4 mots. */
  assert.match(fn('mineSection'), /<h2 class="ui-title" id="acMineT">Mes spots<\/h2><span class="ac-fresh" data-ac-fresh role="button" tabindex="0" aria-label="Rafraîchir les conditions" hidden>[^`]*<\/span><button type="button" class="ui-link" data-ac-edit>Modifier<\/button>/);
  assert.match(fn('goodInner'), /<b id="acGoodT" data-ac-good-title>\$\{goodTitle\(picks,map,!ready\)\}<\/b>/);
  assert.match(fn('monthSection'), /<span id="acMonthL">Où partir en<\/span> <span class="ac-month-pick"><span id="acMonthN" aria-hidden="true" data-ac-month-name/);
  /* Nom accessible : « Où partir en décembre », une fois (ni les douze mois de la liste, ni le mois répété). */
  assert.match(fn('monthSection'), /<section class="ac-sec ac-month" data-hf="mois" aria-labelledby="acMonthL acMonthN">/);
  assert.match(fn('monthSection'), /<h2 class="ui-title" id="acMonthT" aria-labelledby="acMonthL acMonthN">/);
  assert.match(fn('monthSection'), /data-hf-more="mois">Tout voir<\/button>/);
  assert.match(fn('paysSection'), /<h2 class="ui-title" id="acPaysT">Les pays à découvrir<\/h2>/);
  assert.match(fn('tripSection'), /<h2 class="ui-title" id="acTripT">Ton voyage<\/h2>/);
  assert.match(fn('carnetSection'), /<h2 class="ui-title" id="acCarnetT">Le carnet du mois<\/h2>/);
  /* Trois spots au plus dans Mes spots et dans Pour toi. */
  assert.match(fn('mineData'), /known,n:3\}/);
  assert.match(fn('goodInner'), /goodN=Math\.min\(3,cands\.length\)/);
  /* Trois rangées de photos : le mois, les envies (catégories de spots, 13 décembre 2026) et les pays. Les cartes du
     mois : même classement qu’avant. */
  assert.equal((v2.match(/class="ui-row/g) || []).length, 3);
  assert.match(fn('monthPicks'), /const warm=lite&&Layout\?\.monthWarm\?Layout\.monthWarm\(ordered,\{sea:s=>val\(s,'sea',m\),sport:curSport\(\)\}\):ordered;/);
  assert.match(fn('monthPicks'), /pick\(warm,\{n:8,perCountry:1,used:new Set\(monthUsed\)\}\)/);
  const old = feed.slice(feed.indexOf('function render(){'));
  const score = /const score=s=>\{const ms=seasons\[s\.id\];return [^\n]+\};/;
  assert.equal(fn('monthPicks').match(score)[0], old.match(score)[0], 'même classement que l’ancienne rangée du mois');
  /* « Tout voir » : Explorer filtré sur la saison du mois (comportement existant), caché pour un autre mois. */
  assert.match(feed, /const more=e\.target\.closest\('\[data-hf-more\]'\);\n    if\(more\)\{[\s\S]{0,200}currentFilter='season'/);
  assert.match(fn('setMonth'), /more\.hidden=m!==new Date\(\)\.getMonth\(\)/);
});

test('« Où partir en <mois> » : le mois se touche (liste native) ; titre, compte, rangée et pays du mois changent sur place', () => {
  const m = fn('monthSection');
  assert.match(m, /<select data-ac-month aria-label="Choisis un mois"/);
  assert.match(fn('monthOptions'), /Array\.from\(\{length:12\}/);
  assert.match(feed, /home\.addEventListener\('change',e=>\{const sel=e\.target\.closest\?\.\('\[data-ac-month\]'\);if\(sel\)setMonth\(\+sel\.value\);\}\);/);
  const sm = fn('setMonth');
  for (const k of ['name.textContent=monthName(m)', 'sub.textContent=monthCount(m)', 'row.innerHTML=monthPicks(m)', 'fillPays(m)']) assert.ok(sm.includes(k), k);
  assert.doesNotMatch(sm, /feed\.innerHTML|insertAdjacent|appendChild/);
  /* Le compte vient du catalogue et des saisons, pour le mois choisi. */
  assert.match(fn('monthCount'), /`\$\{ins\.length\} spots en saison dans \$\{new Set\(ins\.map\(s=>s\.country\)\)\.size\} pays`/);
  /* Le titre tient sur une ligne avec le mois le plus long ; la liste native est posée sur le mois, invisible. */
  assert.match(css, /\.ocean-v2 #home \.ac-month \.ui-title\{font-size:clamp\(20px,5\.9vw,25px\);white-space:nowrap\}/);
  assert.match(css, /\.ocean-v2 \.ac-month-pick>select\{position:absolute;[^}]*opacity:0;font-size:16px/);
});

test('« Les pays à découvrir », « Ton voyage » et le carnet : données du build, mêmes hauteurs, rien d’inventé', () => {
  /* Pays du mois : assets/data/home-mois.js (pas d’attente de cultures.fr.json) ; un toucher ouvre la page du pays. */
  const pc = fn('paysCard');
  assert.match(pc, /data-cult-open="\$\{esc\(r\.c\)\}" data-cult-from="home"/);
  assert.match(pc, /`\$\{r\.n\} spots en saison`/);
  assert.match(fn('paysAll'), /data-ac-pays-all/);
  assert.match(feed, /if\(e\.target\.closest\('\[data-ac-pays-all\]'\)\)\{go\('pays'\);return;\}/);
  /* Billet ou carte de Poulpy : même hauteur, remplacés sur place au retour. */
  assert.match(fn('tripBody'), /return ticketHTML\(next\)\|\|poulpyCard\(\);/);
  assert.match(fn('syncTrip'), /box\.innerHTML=ticketHTML\(next\)\|\|poulpyCard\(\);/);
  assert.match(css, /\.ocean-v2 \.ac-trip-box\{height:156px\}/);
  assert.match(css, /\.ocean-v2 \.ac-ticket\{[^}]*height:156px/);
  assert.match(css, /\.ocean-v2 \.ac-poulpy\{[^}]*height:156px/);
  assert.match(fn('askPoulpy'), /window\.chatSend\(q,\{act:\{intent:'where',month:m\}\}\)/);
  assert.match(fn('poulpyCard'), /assets\/ui\/voyage-vide-960\.webp/);
  /* Saison de vent : normales NASA POWER (part des jours de vent fort), une par jour. */
  const w = fn('windCard');
  assert.match(w, /monthOf\(m\)\?\.vent/);
  assert.match(w, /Normales NASA POWER 2010 à 2024/);
  assert.match(w, /des jours de \$\{mn\} avec du vent fort/);
  /* Carnet : trois cartes au plus ; mot du jour et Avent côte à côte, à la même hauteur. */
  assert.match(fn('carnetSection'), /Layout\?\.carnet\?Layout\.carnet\(/);
  assert.match(css, /\.ocean-v2 \.ac-cult\.is-mini\{box-sizing:border-box;height:250px/);
  assert.match(css, /\.ocean-v2 \.ac-avent-mini\{[^}]*height:250px/);
  /* Plus de bande vide : l’Avent montre ses 24 cases (ouvertes, du jour, à venir) ; le mot du jour fermé montre sa
     question en entier. */
  assert.match(fn('adventMini'), /<span class="ac-avent-days" aria-hidden="true">\$\{days\.map\(c=>`<i class="is-\$\{c\.state\}\$\{opened\[c\.day\]\?' is-open':''\}" data-ac-avent-day="\$\{c\.day\}"><\/i>`\)\.join\(''\)\}<\/span>/);
  assert.match(fn('openDoor'), /\[data-ac-avent-day="\$\{day\}"\]/);
  assert.match(css, /\.ocean-v2 \.ac-avent-days\{display:grid;grid-template-columns:repeat\(8,minmax\(0,1fr\)\)/);
  assert.match(css, /\.ocean-v2 \.ac-cult\.is-mini \.ac-quiz\[data-ac-quiz=closed\] \.cult-quiz-body:not\(\.is-done,\.is-wait\) \.cult-quiz-q\{position:static;[^}]*-webkit-line-clamp:5/);
  /* Billet : « 29 °C » ne se coupe jamais (espace insécable) ; à 320 px en espagnol, « Agua a » passe au-dessus du
     chiffre plutôt que de déborder sur le talon. */
  assert.match(fn('ticketHTML'), /`Eau \$\{`\$\{num\(tp\.n\)\}\\u00a0\$\{tp\.u\}`\}`/);
  assert.match(css, /\.ocean-v2 \.ac-ticket-sea\{[^}]*max-width:100%;text-wrap:balance;/);
});

/* Revue du 3 décembre : « Où partir en décembre » proposait Le Havre à 10 °C, et en juillet des lacs et le Danemark à 16 °C. */
test('« Où partir en <mois> » : de l’eau chaude pour le sport « tous » (20 °C, 18 si le mois en manque), jamais un lac ; les spots froids restent pour le surf, le kite et la planche', () => {
  const json = f => JSON.parse(read(f));
  const cat = json('data/catalog.json'), seasons = json('data/seasons.json'), climate = json('data/climate.json').spots;
  const sea = m => s => { const t = climate[s.id]?.sea; return t && t[m] != null ? t[m] : null; };
  for (const m of [11, 6, 0, 3]) {
    const ins = cat.filter(s => seasons[s.id]?.includes(m));
    const warm = L.monthWarm(ins, { sea: sea(m), sport: 'all' });
    assert.ok(new Set(warm.map(s => s.country)).size >= 8, 'mois ' + (m + 1) + ' : de quoi remplir la rangée');
    for (const s of warm) assert.ok(sea(m)(s) >= 20, `${s.id} (mois ${m + 1}) : eau ${sea(m)(s)}`);
    assert.ok(!warm.some(s => s.id === 'lehavre'), 'Le Havre');
    if (m === 6) for (const id of ['bourget', 'bled', 'hvidesande']) assert.ok(!warm.some(s => s.id === id), id);
    /* Plongée ou snorkeling : même règle. Surf, kite et planche : tous les spots en saison. */
    assert.ok(L.monthWarm(ins, { sea: sea(m), sport: 'snorkeling' }).every(s => sea(m)(s) >= 18));
    for (const sp of ['surf', 'kitesurf', 'windsurf']) assert.equal(L.monthWarm(ins, { sea: sea(m), sport: sp }).length, ins.length, sp);
  }
  /* Mois qui en manque : 18 °C ; sans eau connue (lac) : jamais. */
  const few = [{ id: 'a', country: 'A' }, { id: 'b', country: 'B' }, { id: 'c', country: 'C' }];
  const t = { a: 21, b: 19, c: null };
  assert.deepEqual(L.monthWarm(few, { sea: s => t[s.id], need: 3 }).map(s => s.id), ['a', 'b']);
  assert.deepEqual(L.monthWarm(few, { sea: s => t[s.id], need: 1 }).map(s => s.id), ['a']);
});

test('lignes de spot : photo, nom, points de danger, conditions, verdict ; toucher ouvre la fiche avec le vol de la photo', () => {
  const row = fn('spotRow');
  assert.match(row, /class="ui-spot \$\{cls\}"\$\{rise\(i\)\} data-spot="\$\{esc\(s\.id\)\}" role="button" tabindex="0"/);
  assert.match(row, /\$\{p\?`<span class="ui-ph"><img src="\$\{esc\(p\.thumb\)\}"\$\{sharp\(p,'114px'\)\} alt="" decoding="async"/, 'vraie photo du spot, vignette et srcset de l’app');
  assert.match(row, /:noPhoto\(s\)\}/, 'sans vraie photo : l’illustration de l’activité, jamais une fausse photo du spot');
  assert.match(row, /\$\{rowName\(s\)\}\$\{dotsHTML\(g\)\}/);
  assert.match(row, /window\.dangerGauge\?\.\(s\)\?\.n\?\?null/, 'danger : la jauge de la fiche');
  assert.match(row, /\$\{liveHTML\(s\.id\)\}/);
  /* Points de danger : jamais cachés quand le danger est connu. */
  const c = load('home-feed.js', ['dotsHTML'], {});
  assert.equal(c.dotsHTML(null), '');
  assert.equal(c.dotsHTML(3), '<span class="ui-dots" role="img" aria-label="Danger 3 sur 4"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></span>');
  assert.equal((c.dotsHTML(1).match(/class="on"/g) || []).length, 1);
  assert.equal((c.dotsHTML(4).match(/class="on"/g) || []).length, 4);
  /* Conditions et verdict : OceanVerdict, à une place réservée. */
  assert.match(fn('liveHTML'), /<div class="ui-live\$\{Verdict\.hasVerdict\(id\)\?'':' is-solo'\}" data-ac-live="\$\{esc\(id\)\}">\$\{Verdict\.pending\(id\)\}<\/div>/);
  assert.match(fn('paintLive'), /const h=Verdict\.html\(e\);/);
  assert.match(fn('loadLive'), /Verdict\.forSpots\(ids,force\?\{force:true\}:undefined\)\.then\(/);
  /* Le vol de la photo : motion.js suit les cartes [data-spot] qui portent une image, puis openSpot ; rien à lui ajouter. */
  assert.match(read('motion.js'), /const CARD='\[data-spot\],\[data-spot-id\],\[data-cult-spot\],\.field-nearby-card';/);
  assert.match(feed, /const card=e\.target\.closest\('\.hf-card\[data-spot\],\.hf-fy\[data-spot\],\.ui-spot\[data-spot\],\.ac-card\[data-spot\],\.ac-mini\[data-spot\],\.ac-wind\[data-spot\],\.ac-slide\[data-spot\]'\);\n    if\(card&&typeof openSpot==='function'\)\{openSpot\(card\.dataset\.spot\);\}/);
  assert.match(feed, /e\.target\.matches\('\.hf-card,\.hf-fy,\.ui-spot\[data-spot\],\.ac-mini\[data-spot\]'\)/, 'Entrée et Espace ouvrent aussi la ligne');
  /* La photo empruntée par le vol laisse le texte à sa place : cadre .ui-ph. */
  assert.match(ui, /\.ocean-v2 \.ui-spot>\.ui-ph\{display:block;position:relative;overflow:hidden\}/);
});

test('« Mes spots » compact : seulement avec des favoris ou des spots vus ; conditions et verdict sans points de danger', () => {
  const sec = fn('mineSection');
  assert.match(sec, /<section class="ac-sec ac-mine" data-hf="mesSpots" aria-labelledby="acMineT"\$\{m\.spots\.length\?'':' hidden'\}>/, 'sans spot : la rubrique est posée cachée, à sa place');
  assert.match(fn('mineBody'), /if\(!m\.spots\.length\)return '';/);
  assert.match(fn('syncMine'), /const sec=box\.closest\('\[data-hf="mesSpots"\]'\);if\(sec\)sec\.hidden=!ids\.length;/);
  const card = fn('mineCard');
  assert.match(card, /\$\{liveHTML\(s\.id\)\}/, 'conditions et verdict à la place réservée');
  assert.doesNotMatch(card, /dotsHTML/, 'pas de points de danger sur le premier écran');
  assert.match(card, /data-ac-wind/);
  /* Deux chiffres : la houle et l’eau, ou le vent et l’eau pour un sport de vent ; la pastille du verdict seule. */
  assert.match(css, /\.ocean-v2 \.ac-mini:not\(\[data-ac-wind\]\) \.ui-cond:not\(\.ui-clim\)>span:first-child:not\(:last-child\),\.ocean-v2 \.ac-mini\[data-ac-wind\] \.ui-cond:not\(\.ui-clim\)>span:nth-child\(2\):not\(:last-child\)\{display:none\}/);
  /* Sans relevé, la ligne de moyenne (ui-clim : le chiffre de l'eau puis « eau, moyenne en <mois> ») garde son chiffre :
     la règle qui masque un relevé sur trois ne la touche pas (3 décembre 2026 : « eau, moyenne en décembre » restait seul). */
  assert.doesNotMatch(css, /\.ac-mini[^{]*\.ui-cond>span:first-child/);
  assert.match(css, /\.ocean-v2 \.ac-mini\{[^}]*height:98px/);
  assert.match(feed, /if\(e\.target\.closest\('\[data-ac-edit\]'\)\)\{if\(typeof openFavorites==='function'\)openFavorites\(\);return;\}/);
  /* « Pour toi » sur une ligne ; un toucher déplie les trois lignes juste dessous. */
  assert.match(fn('goodInner'), /<div class="ac-fy-list" id="acFyList" data-ac-fy-list hidden>/);
  assert.match(fn('toggleFy'), /const open=list\.hidden;list\.hidden=!open;b\.setAttribute\('aria-expanded',String\(open\)\);/);
});

test('« Bon aujourd’hui » : mêmes données que « Pour toi aujourd’hui », en saison, jamais au-dessus du niveau ; titre honnête', () => {
  const c = fn('goodCands');
  assert.match(c, /Rank\.forYou\(SPOTS,rankCtx\(\),\{n:10,perCountry:2,used\}\)/);
  assert.match(c, /SpotFitModel\.fit\(s\.level,window\.dangerGauge\?\.\(s\)\?\.n\?\?null,curLevel\(\)\)\.kind!=='above'/);
  assert.match(c, /const season=list\.filter\(p=>p\.why\.inSeason\);/);
  assert.match(fn('goodPicks'), /Layout\.good\(c,\{n:goodN,perCountry:1\}\)/);
  /* Un seul titre (0.11) : il ne change plus selon les données, la pastille de chaque ligne dit le reste. */
  assert.match(fn('goodTitle'), /return GOOD_TITLE/);
  assert.match(read('home-feed.js'), /const GOOD_TITLE='Pour toi aujourd’hui';/);
  assert.doesNotMatch(read('home-feed.js'), /goodFallback/);
  /* Une seule demande groupée pour les lignes de l’accueil : au plus 3 + 10 spots. */
  assert.match(fn('loadLive'), /ids=\[\.\.\.new Set\(mineIds\.concat\(goodIds\)\)\]/);
});

test('mot du jour : une carte, le jeu de cultures.js à hauteur fixe, et « Tour du monde » vers le carnet (grande carte)', () => {
  const c = fn('wordCard');
  assert.match(c, /view\?\.quizHTML\?\.\(\)/);
  assert.match(c, /<div class="cult-quiz-body is-wait" data-cult-quiz-body aria-busy="true">/, 'place du jeu, remplie sur place par cultures.js (fillHome)');
  assert.match(c, /data-cult-quiz-meta/);
  assert.match(c, /<button type="button" class="ui-btn ac-guess" data-ac-guess>Deviner le pays<\/button>/);
  /* Lot A2 : la même carte sert à Découverte, sans sa ligne « Tour du monde » (l’écran a son bloc de tampons). */
  assert.match(c, /\$\{mini\|\|!tour\?'':`<button type="button" class="ac-tour" data-cult-index><img class="ac-tour-pic" src="assets\/ui\/tampon-vague\.webp" alt="" width="230" height="230" loading="lazy" decoding="async"><span>Tour du monde<\/span>\$\{CHEVRON\}<\/button>`\}/);
  assert.match(read('cultures-boot.js'), /if\(t\.hasAttribute\('data-cult-index'\)\)\{ensure\(\)\.then\(v=>v\.openIndex\(t\)\)/, 'data-cult-index ouvre le carnet de tampons');
  assert.equal((c.match(/class="ui-card/g) || []).length, 1, 'une seule carte');
  assert.doesNotMatch(c, /cult-rail|cardHTML|homePicks/, 'plus de rangée de pays sur l’accueil');
  /* cultures.js garde le jeu : remplissage, réponse et mesure (fitDone). */
  const view = read('cultures.js');
  /* Lot A2 : chaque jeu en attente (accueil, Découverte) est rempli sur place, puis mesuré. */
  assert.match(view, /for\(const body of bodies\)if\(body\.classList\.contains\('is-wait'\)\)\{const t=document\.createElement\('div'\);t\.innerHTML=quizHTML\(\);if\(t\.firstElementChild\)body\.replaceWith\(t\.firstElementChild\);\}\n\s*\/\*[^*]*\*\/\n\s*if\(bodies\.length\)fitDone\(\);/);
  /* Hauteur fixe pour les quatre états. */
  const rule = /\.ocean-v2 \.ac-cult \.ac-quiz\{[^}]*\}/.exec(css)[0];
  assert.match(rule, /height:128px/);
  assert.match(css, /\.ocean-v2 \.ac-quiz-main\{[^}]*grid-template-rows:18px 28px 62px;row-gap:6px;align-content:center;min-width:0;height:128px\}/, 'trois rangées fixes : le libellé et le mot ne bougent pas d’un état à l’autre');
  assert.match(css, /\.ocean-v2 \.ac-cult \.cult-quiz-body\{display:contents\}/);
  for (const st of ['wait', 'closed', 'open', 'done']) assert.ok(v2.includes(`'${st}'`), 'état ' + st);
  /* Une seule colonne : le message et le résultat partagent la troisième rangée sans en ouvrir une deuxième (sans cette
     règle, la première colonne se réduisait à rien dans l’état « résultat »). */
  assert.match(css, /\.ocean-v2 \.ac-quiz-main>\*,\.ocean-v2 \.ac-cult \.cult-quiz-body>\*\{grid-column:1\}/);
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-quiz=open\] \.cult-quiz-choices\{[^}]*height:54px/);
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-quiz=done\] \.cult-quiz-done\{[^}]*height:44px/);
  /* Photo du pays : une vraie photo de spot, posée en fondu dans son cadre, avec le résultat seulement. */
  assert.match(fn('syncQuizPic'), /SPOTS\.filter\(s=>s\.country===c&&!s\.custom\)\.map\(s=>\(\{s,p:photo\(s\)\}\)\)\.filter\(x=>x\.p\)/);
  assert.match(css, /\.ocean-v2 \.ac-quiz-pic\{[^}]*width:104px;height:104px/);
});

/* ---------- Démarrage et fluidité ---------- */
test('démarrage : l’étape « feed » est toujours signalée ; un seul montage, rien d’ajouté ni de déplacé ensuite', () => {
  assert.match(feed, /function ready\(\)\{const g=\+\+gen;Boot\?\.wait\('feed'\);return settle\(\)\.then\(\(\)=>\{if\(g===gen\)Boot\?\.done\('feed'\);\}\);\}/);
  assert.match(feed, /\}\)\.catch\(e=>\{setTimeout\(\(\)=>\{throw e;\}\);Boot\?\.done\('feed'\);\}\);/, 'même en cas d’erreur');
  assert.match(html, /B\.wait\('shell'\);B\.wait\('feed'\);/);
  /* Photo d’ambiance : plus rien n’est préchargé par le script de démarrage. */
  const boot = [...html.slice(0, html.indexOf('</head>')).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('OceanBoot'));
  /* Accueil v17 : la photo du jour est préchargée (tests/home-ambient-lcp.test.js). */
  assert.match(boot, /\/\*\/ambient\*\/,N=new Date\(\),L=A\[N\.getMonth\(\)\]\|\|\[\];/);
  /* Accueil prêt : la photo du haut, les vignettes de « Mes spots » et les polices, avec le même plafond. */
  assert.match(feed, /const imgs=V2\?\[home\.querySelector\('\[data-ac-hero\] \.ac-slide-img'\),\.\.\.home\.querySelectorAll\('\.hf-feed \[data-ac-mine\] img'\)\]\.filter\(Boolean\)\.slice\(0,4\):\[home\.querySelector\('\.hf-slide img'\)\];/);
  assert.match(feed, /return Promise\.race\(\[Promise\.all\(jobs\),wait\(1500\)\]\);/);
  /* Après le montage, la v2 ne fait que remplacer le contenu de places réservées : aucune insertion, aucun retrait. */
  assert.doesNotMatch(noComments(v2), /insertAdjacent|\.after\(|\.before\(|\.prepend\(|\.append\(|\.appendChild\(|\.remove\(\)|replaceWith|scrollIntoView|scrollTo\(|scrollTop/);
  /* Niveau changé : la rubrique « Bon aujourd’hui » est remplie à sa place (elle existe toujours, cachée sans candidat). */
  assert.match(fn('goodSection'), /<section class="ac-sec ac-good hf-foryou" data-hf="bon" aria-labelledby="acGoodT"\$\{inner\?'':' hidden'\}>/);
  assert.match(fn('relevelV2'), /sec\.innerHTML=inner;sec\.hidden=!inner;/);
  for (const f of ['fillGood', 'paintLive', 'syncMine', 'lateV2', 'syncTop', 'relevelV2', 'setMonth', 'fillPays', 'syncTrip', 'openDoor', 'pickHero']) assert.doesNotMatch(fn(f), /feed\.innerHTML|\.hf-feed'\)\.innerHTML/, f + ' ne refait pas le fil');
  /* Données arrivées après la levée : seules les pastilles des cartes du mois changent. */
  assert.match(feed, /if\(!Boot\|\|!Boot\.lifted\)\{mount\(\);ready\(\);return;\}\n    if\(V2\)\{\n      lateV2\(\);/);
});

test('aucun saut : places réservées pour les conditions, les lignes, les pastilles et les photos', () => {
  assert.match(ui, /\.ocean-v2 \.ui-live\{display:grid;gap:6px;align-content:center;min-width:0;min-height:50px\}/);
  assert.match(ui, /\.ocean-v2 \.ui-live \.ui-cond\{flex-wrap:nowrap;min-height:18px;overflow:hidden\}/);
  assert.match(ui, /\.ocean-v2 \.ui-live \.ui-verdict\{flex-wrap:nowrap;min-height:26px;overflow:hidden\}/);
  /* Le verdict trop long se réduit, il ne passe jamais à la ligne. */
  const c = load('home-feed.js', ['fitLive'], {});
  const verdict = w => { const v = { dataset: {}, clientWidth: 200, removeAttribute(k) { if (k === 'data-fit') delete this.dataset.fit; } }; Object.defineProperty(v, 'scrollWidth', { get: () => w[+v.dataset.fit || 0] }); return v; };
  const run = w => { const v = verdict(w); c.fitLive({ querySelector: () => v }); return v.dataset.fit; };
  assert.equal(run([180, 180, 180]), undefined);
  assert.equal(run([260, 195, 195]), '1');
  assert.equal(run([300, 240, 190]), '2');
  /* Lignes de « Bon aujourd’hui » : réservées au montage (même hauteur qu’une ligne), remplies à l’arrivée. */
  assert.match(fn('goodInner'), /Array\.from\(\{length:goodN\},waitRow\)\.join\(''\)/);
  assert.match(v2, /const waitRow=\(\)=>`<div class="ui-spot is-wait" aria-hidden="true"><span class="ui-ph"><\/span>/);
  /* Cartes du mois : proportion fixe, pastilles à hauteur fixe (l’eau du mois peut arriver après). */
  assert.match(css, /\.ocean-v2 \.ac-card\{[^}]*aspect-ratio:3\/4\.1/);
  assert.match(css, /\.ocean-v2 \.ac-card-chips\{display:flex;height:28px;min-width:0\}/);
  /* Accueil v17 : la photo du haut à hauteur fixe (elle ne dépend que de la hauteur de l’écran), les cartes des pays,
     du voyage et du carnet aussi. */
  assert.match(css, /\.ocean-v2 #home \.ac-hero\{--ac-hero-h:600px;position:relative;isolation:isolate;overflow:hidden;height:var\(--ac-hero-h\)/);
  assert.match(css, /\.ocean-v2 #home \.ac-hero\{--ac-hero-h:clamp\(500px,68svh,660px\)\}/);
  assert.match(css, /\.ocean-v2 \.ac-pays\{[^}]*height:236px/);
  assert.match(css, /\.ocean-v2 \.ac-fy\{[^}]*min-height:76px/);
  assert.match(css, /\.ocean-v2 \.ac-top \.hf-noel-top\{[^}]*height:20px/);
  /* Chiffres : la largeur finale est gardée pendant qu’ils montent, calés à gauche. */
  assert.match(ui, /\.ocean-v2 \.ui-cond \.ui-n\{display:inline-block;text-align:start\}/);
  /* Images : paresseuses et décodées hors du fil principal sous le premier écran ; srcset de l’app. */
  /* Netteté : la largeur utile d’une photo paysage recadrée dans une carte verticale (sa hauteur commande), jamais moins. */
  /* Revue du 14 déc. : le crédit de la photo en infobulle (creditT), sans changer la place réservée. Jury n° 5 : l’infobulle
     est sur la carte, plus sur l’image (le nom lu de la carte commençait par le crédit). */
  assert.match(fn('monthCard'), /aria-label="[^"]*"\$\{creditT\(s\.id\)\}>\s*<img src="\$\{esc\(p\.thumb\)\}"\$\{sharp\(p,'380px'\)\} alt="" loading="lazy" decoding="async">/);
  assert.match(fn('spotRow'), /decoding="async"\$\{eager\?'':' loading="lazy"'\}/);
});

/* ---------- Vie et mouvement réduit ---------- */
function keyframes(src) {
  const out = {};
  for (const m of src.matchAll(/@keyframes\s+([\w-]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) out[m[1]] = [...m[2].matchAll(/\{([^{}]*)\}/g)].flatMap(x => x[1].split(';').map(d => d.split(':')[0].trim()).filter(Boolean));
  return out;
}
test('vie : entrée une seule fois, en fondu et glissé décalés ; transform et opacity seulement ; aucune boucle', () => {
  for (const [file, src, names] of [['ui-accueil.css', css, ['ac-in', 'ac-fade']], ['ui-v2.css', ui, ['ui-arrive', 'ui-pop']]]) {
    const kf = keyframes(noComments(src));
    for (const n of names) { assert.ok(kf[n], file + ' : @keyframes ' + n); for (const p of kf[n]) assert.ok(p === 'opacity' || p === 'transform', `${n} : ${p}`); }
    assert.doesNotMatch(noComments(src), /infinite|will-change/, file + ' : aucune boucle permanente, aucun calque forcé');
    /* Une seule exception, voulue par le fondateur (3 déc. 2026) : le zoom lent de la photo du haut, une fois, à la levée. */
    for (const m of noComments(src).matchAll(/animation:([^;}]*?)(\d*\.?\d+)s/g)) assert.ok(+m[2] <= 0.5 || /^ac-hero-zoom $/.test(m[1]), file + ' : animation de 500 ms au plus (' + m[0] + ')');
    for (const m of noComments(src).matchAll(/transition:([^;}]*)/g)) assert.match(m[1], /^(transform|opacity|none)\b/, file + ' : transition de transform ou d’opacity seulement (' + m[1] + ')');
  }
  /* Entrée décalée de 35 ms par rang, jouée à la levée du rideau (classe ac-go), retirée ensuite. */
  /* Lot A2 : la même entrée sert à l’écran Découverte. */
  assert.match(css, /\.ocean-v2 :is\(#home,#decouverte\)\.ac-go \.ac-in\{animation:ac-in \.44s [^;]+ backwards;animation-delay:calc\(var\(--s,0\) \* 70ms \+ var\(--i,0\) \* 35ms\)\}/);
  const enter = fn('enterV2');
  assert.match(enter, /if\(entered\)return;entered=true;/, 'une seule fois');
  assert.match(enter, /home\.classList\.add\('ac-go'\);setTimeout\(\(\)=>home\.classList\.remove\('ac-go'\),1400\)/);
  assert.match(feed, /Boot\?\.after\(\(\)=>\{lastTouch=Date\.now\(\);watchPlanet\(\);if\(V2&&built\)enterV2\(\);/, 'à la levée du rideau, jamais avant');
  /* Le zoom lent de la photo du haut : une fois, à la levée, transform seulement, retiré ensuite ; rien en mouvement réduit. */
  assert.match(enter, /const pic=!calm&&\$\('\[data-ac-hero\] \.ac-slide-img',home\);\n\s*if\(pic\)\{pic\.classList\.add\('ac-zoom-once'\);setTimeout\(\(\)=>pic\.classList\.remove\('ac-zoom-once'\),7400\);\}/);
  assert.deepEqual(keyframes(noComments(css))['ac-hero-zoom'], ['transform']);
  assert.equal((noComments(css).match(/animation:ac-hero-zoom /g) || []).length, 1);
  /* Chiffres qui montent et pastilles en douceur, à l’arrivée des conditions. */
  assert.match(fn('showLive'), /el\.classList\.add\('ui-arrive'\);\n?\s*Verdict\.animate\(el\);/);
  assert.match(ui, /\.ocean-v2 \.ui-arrive \.ui-verdict>b\{animation:ui-pop \.32s/);
  /* Aucune minuterie répétée ni boucle d’images dans la v2 de l’accueil. */
  assert.doesNotMatch(noComments(v2), /setInterval|requestAnimationFrame/);
});

test('mouvement réduit : ni entrée, ni chiffres qui montent, ni fondu (réglage du téléphone et réglage de l’app)', () => {
  const enter = fn('enterV2');
  assert.match(enter, /const calm=matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\|\|body\(\)\.classList\.contains\('reduce-motion'\);\n\s*if\(!calm\)\{home\.classList\.add\('ac-go'\)/);
  const media = src => [...noComments(src).matchAll(/@media \(prefers-reduced-motion:reduce\)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m => m[1]).join('\n');
  const klass = src => noComments(src).split('\n').filter(l => l.includes('.reduce-motion')).join('\n');
  for (const part of [media(css), klass(css)]) {
    for (const sel of [':is(#home,#decouverte).ac-go .ac-in', '#home .ac-row-in', '.ac-quiz .cult-quiz-choices', '.ac-quiz .cult-quiz-done']) assert.ok(part.includes(sel), 'ui-accueil.css : ' + sel);
    assert.match(part, /animation:none/);
    assert.match(part, /\.ac-quiz-pic>img[^{]*\{transition:none\}/);
  }
  for (const part of [media(ui), klass(ui)]) {
    assert.ok(part.includes('.ui-arrive'), 'ui-v2.css : .ui-arrive');
    assert.match(part, /\.ui-arrive \.ui-verdict>b\{animation:none\}/);
  }
  /* Filet général de l’app (design.css) : toute animation est coupée dans les deux cas. */
  assert.match(read('design.css'), /animation:none!important/);
});

/* ---------- Noël ---------- */
test('Noël : les crochets de noel.css sont gardés, rien n’y est imité ; l’Avent du 1er au 24 décembre seulement', () => {
  /* Bandeau : mêmes éléments (.hf-noel-top, .hf-noel-garland, .hf-noel-title), posés sous le salut. */
  assert.match(feed, /<div class="hf-noel-top"><span class="hf-noel-garland" aria-hidden="true"><\/span><p class="hf-noel-title">/);
  assert.match(feed, /const head=V2&&\$\('\.ac-head',top\);if\(head\)head\.after\(t\.firstElementChild\);else top\.prepend\(t\.firstElementChild\);/);
  /* Titres de section : .as-sec et h2 (flocons et houx de noel.css), .hf-avent, .cult-home, .hf-foryou. */
  const noel = read('noel.css');
  for (const hook of ['#home .as-sec::before', '#home .hf-avent .as-sec h2::after', '#home .cult-home>.as-sec h2::after', '.hf-noel-garland']) assert.ok(noel.includes(hook), 'noel.css : ' + hook);
  for (const f of ['mineSection', 'monthSection', 'paysSection', 'tripSection', 'carnetSection']) assert.match(fn(f), /<div class="as-sec ui-head[^"]*"[^>]*><h2 class="ui-title"/, f);
  /* Le carnet du mois porte le houx (cult-home, et hf-avent en décembre). */
  assert.match(fn('carnetSection'), /<section class="ac-sec ac-carnet cult-home\$\{avent\?' hf-avent':''\}"/);
  /* Sur la photo du haut : le compte à rebours seul, sans guirlande (le décor ne passe jamais sur un lieu). */
  assert.match(css, /\.ocean-v2 \.ac-top \.hf-noel-garland\{display:none\}/);
  assert.match(fn('goodSection'), /<section class="ac-sec ac-good hf-foryou"/);
  /* Marge au-dessus des titres : 30 px, la place des flocons (23 px) et du houx (25 px). */
  assert.match(css, /\.ocean-v2 \.ac-sec\{margin:calc\(var\(--ui-gap\) \+ 4px\) 0 0\}/);
  assert.match(ui, /--ui-gap:26px/);
  /* Rien du décor n’est refait ici : ni image de Noël, ni règle sous html.ob-noel. */
  assert.doesNotMatch(noComments(css) + noComments(ui.slice(ui.indexOf('Ajouts du 20 novembre'))), /ob-noel|assets\/noel|--noel-/);
  /* Avent : une carte compacte, seulement quand le calendrier est ouvert (adventDays : du 1er au 24 décembre). */
  const a = fn('adventMini');
  assert.match(a, /const days=NM\.adventDays\(noel\.date\);if\(!days\)return '';/);
  assert.doesNotMatch(a, /adventSoon/);
  assert.match(a, /<div class="ui-card ac-avent-mini ac-in"/);
  assert.match(fn('openDoor'), /NM\.adventPick\(day,y,aventPool\(\),opened\)/, 'même tirage qu’avant, jamais deux fois le même spot');
  /* Les spots au soleil (saison et eau d’au moins 24 °C) : calculés au toucher ; la carte ne dépend que de la date. */
  assert.match(fn('aventPool'), /NM\.sunnySpots\(aventAll,\{seasons,sea:\(s,mm\)=>val\(s,'sea',mm\),scores,month:NM\.railMonth\(noel\.date\)\}\)/);
  assert.match(a, /if\(!noel\.on\|\|!NM\)return '';/);
  const NM = require('../noel-model.js');
  assert.equal(NM.adventDays(new Date(2026, 10, 30, 12)), null, '30 novembre : pas de carte');
  assert.equal(NM.adventDays(new Date(2026, 11, 1, 12)).length, 24, '1er décembre : la carte');
  assert.equal(NM.adventDays(new Date(2026, 11, 25, 12)), null);
});

/* ---------- Ordinateur ---------- */
test('ordinateur (960 px et plus) : la photo en grande carte avec la liste des destinations, puis la grille de 12 colonnes', () => {
  const desk = [...noComments(css).matchAll(/@media\(min-width:960px\)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m => m[1]).join('\n');
  /* Lot B (14 déc. 2026) : une grille de 12 colonnes (écart de 24 px) remplace les deux colonnes qui s’attendaient. */
  assert.match(desk, /\.ocean-v2 #home \.hf-feed\{display:grid;grid-template-columns:repeat\(12,minmax\(0,1fr\)\);gap:0 24px;align-items:stretch;max-width:none!important/);
  assert.match(desk, /\.ocean-v2 #home\{max-width:1440px;/, 'contenu de 1440 px au plus, centré');
  assert.match(desk, /\.ocean-v2 #home \.ac-hero\{--ac-hero-h:clamp\(440px,calc\(100dvh - 324px\),640px\);max-width:none!important;margin:0!important/);
  assert.match(desk, /\.ocean-v2 \.ac-hero-list\{position:absolute;/);
  assert.match(desk, /\.ocean-v2 \.ac-dots\{display:none\}/);
  assert.match(fn('renderV2'), /cols\.map\(c=>`<div class="ac-col">\$\{c\.map\(k=>B\[k\]\|\|''\)\.join\(''\)\}<\/div>`\)/);
});

test('tablette (700 à 959 px) : une colonne de 640 px au centre', () => {
  const tab = [...noComments(css).matchAll(/@media\(min-width:700px\) and \(max-width:959px\)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m => m[1]).join('\n');
  assert.ok(tab, 'règle tablette présente');
  assert.match(tab, /\.ocean-v2 #home \.hf-feed>\.ac-col\{max-width:640px;margin-left:auto;margin-right:auto\}/);
});

/* ---------- Textes ---------- */
test('textes : chaque texte de la v2 est une clé du dictionnaire, traduite en anglais et en espagnol', () => {
  const fr = new Set(JSON.parse(read('locales/source/fr.json'))), en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  const keys = ['Mes spots', 'Modifier', 'Tout voir', 'En saison', 'Pour toi aujourd’hui', 'Mot du jour', 'Deviner le pays', 'Tour du monde',
    'Où veux-tu aller ?', 'Calendrier de l’Avent', 'Mon sport', 'Modifier mon sport et mon niveau', 'Danger {0} sur 4', 'Trouve ton spot', 'Bonjour', 'Bonsoir', 'Bon après-midi',
    'Découvrir le spot', 'Eau en {0}', 'En saison de {0} à {1}', 'En saison d’{0} à {1}', 'En saison en {0}', 'En saison toute l’année', 'Photo : {0}', 'Ce mois-ci', 'Destinations du mois',
    'Où partir en', 'Choisis un mois', '{0} spots en saison dans {1} pays', 'Les pays à découvrir', 'Le plus de spots en saison en {0}', '{0} spots en saison', 'Les {0} pays', 'Par continent, avec leurs spots',
    'Ton voyage', 'Voyages', 'Du {0} au {1}', 'Départ le {0}', 'Eau {0}', 'jours', 'Jour', 'À dater', 'Où pars-tu cet hiver ?', 'Où pars-tu ce printemps ?', 'Où pars-tu cet été ?', 'Où pars-tu cet automne ?',
    'Poulpy te montre les spots en saison ce mois-ci.', 'Demander à Poulpy', 'Où partir {0} ?', 'Le carnet du mois', 'Saison de vent', 'des jours de {0} avec du vent fort', 'des jours d’{0} avec du vent fort',
    'Normales NASA POWER 2010 à 2024', 'Ouvrir la case', 'Jour {0} sur 24', 'Découverte', 'Chaque jour : un pays, trois histoires, un mot à deviner.', 'Voir la découverte du jour'];
  for (const k of keys) {
    assert.ok(fr.has(k), 'source FR : ' + k);
    assert.ok(typeof en[k] === 'string' && en[k].trim(), 'EN : ' + k);
    assert.ok(typeof es[k] === 'string' && es[k].trim(), 'ES : ' + k);
  }
  /* Aucun texte en dur hors de la chaîne : tout texte français écrit entre deux balises ou dans un attribut lu
     (aria-label, title) du bloc v2 est une clé extraite. */
  const code = noComments(v2);
  const shown = [...code.matchAll(/>([^<>`]*[A-Za-zÀ-ÿ][^<>`]*)</g)].map(m => m[1].trim())
    .concat([...code.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1].trim()))
    .filter(s => s && !/^\$\{[^{}]*\}$/.test(s) && /[A-Za-zÀ-ÿ]{2}/.test(s.replace(/\$\{[^{}]*\}/g, '')));
  assert.ok(shown.length >= 12, 'le relevé trouve les textes (' + shown.length + ')');
  let seen = 0;
  for (const s of shown) {
    let n = 0; const key = s.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, () => '{' + (n++) + '}');
    if (/[;=()'|&\[\]]|\$\{/.test(key)) continue;   // du code entre un « > » et un « < » (comparaisons), pas un texte affiché
    seen++;
    assert.ok(fr.has(key) || fr.has(s) || /^\{\d\}(, \{\d\})?$/.test(key), 'texte hors dictionnaire : « ' + s + ' » (' + key + ')');
  }
  assert.ok(seen >= 10, 'textes affichés relevés : ' + seen);
  /* Assemblages écrits dans la langue avant d’être posés (un assemblage n’est pas une clé) : marqués data-no-i18n. */
  for (const a of ['data-ac-date data-no-i18n', 'data-ac-hi data-no-i18n', 'data-ac-me-tx data-no-i18n']) assert.ok(v2.includes(a), a);
  assert.match(fn('meText'), /tr\(String\(sportLabel\(sp\)\)\.replace\(\/\\s\*\\\(\.\*\\\)\/,''\)\)/);
  /* Ni flèche ni tiret décoratif, ni mention d’IA. */
  assert.doesNotMatch(code, /[→←↗»«]\s*<|—|–|\bIA\b|intelligence artificielle/);
});

test('lisibilité : aucun texte sous 12 px dans les feuilles de la v2', () => {
  for (const [file, src, least] of [['ui-accueil.css', css, 12], ['ui-v2.css', ui, 4]]) {
    /* Tailles écrites en px dans font / font-size, et jetons de corps de ui-v2.css (--ui-note, --ui-label…). */
    const sizes = [...noComments(src).matchAll(/font(?:-size)?:([^;}]*)/g)].flatMap(m => [...m[1].matchAll(/(\d*\.?\d+)px/g)].slice(0, 1).map(x => +x[1]))
      .concat([...noComments(src).matchAll(/--ui-(?:num|num-s|unit|title|label|text|note):(\d*\.?\d+)px/g)].map(m => +m[1]));
    assert.ok(sizes.length >= least, file + ' : ' + sizes.length + ' tailles lues');
    assert.ok(Math.min(...sizes) >= 12, file + ' : ' + Math.min(...sizes) + ' px');
  }
});

test('feuilles : ui-accueil.css chargée après ui-v2.css et avant fiche.css ; couleurs du thème seulement', () => {
  const at = f => html.indexOf(`href="${f}`);
  assert.ok(at('ui-v2.css') > 0 && at('ui-v2.css') < at('ui-accueil.css') && at('ui-accueil.css') < at('fiche.css'));
  assert.ok(at('cultures.css') < at('ui-accueil.css') && at('fiches-organisation.css') < at('ui-accueil.css'), 'les règles de la carte Cultures passent après celles du jeu');
  assert.ok(css.startsWith('/* @creme-tokens */'));
  assert.doesNotMatch(noComments(css), /#[0-9a-fA-F]{3,8}\b(?![^{]*\{)|rgba?\(|hsla?\(/);
});

/* ================= Passe d’amélioration du 23 novembre 2026 (PASSE-FABLE-23-NOV.md, partie « Accueil ») ================= */
test('fond du thème : le fond sans sport sur l’accueil quel que soit le sport, des cartes claires, la couleur du sport sur ce qui se touche', () => {
  /* La page : --t-page revient au fond du thème (--t-cream) sur l’accueil (jeton déclaré, donc en fondu), avec un repli
     sans :has(). Barre et voile : ceux du thème sans sport (--t-home-*, activity-theme.css ; soleil sur crème avec
     ?teinte=0). */
  const warm = '--t-bar:var\\(--t-home-bar\\);--t-wash:var\\(--t-home-wash\\)';
  assert.match(css, new RegExp('html\\[data-act\\]:has\\(body\\.ocean-v2\\[data-screen=home\\]\\)\\{--t-page:var\\(--t-cream\\);' + warm + '\\}'));
  assert.match(css, new RegExp('html\\[data-act\\] body\\.ocean-v2\\[data-screen=home\\]\\{--t-page:var\\(--t-cream\\);--as-page:var\\(--t-cream\\);' + warm + '\\}'));
  /* Sur ordinateur, le voile et les vagues de la couche d’ambiance lisent --t-wash : chauds eux aussi sur l’accueil. */
  assert.match(read('activity-theme.css'), /\.aa-wash\{[^}]*var\(--t-wash\)/);
  /* Les barres (titre en haut, onglets en bas) lisent --t-bar : elles suivent la page. */
  assert.match(read('app-shell.css'), /\.ocean-v2 \.app-chrome\{background:var\(--t-bar\)\}/);
  assert.match(read('activity-theme.css'), /@property --t-bar\{syntax:'<color>'/);
  const theme = read('activity-theme.css');
  assert.match(theme, /@property --t-page\{syntax:'<color>'/);
  assert.match(theme, /html\[data-act\] body,html\[data-act\]\{background:var\(--t-page\)\}/, 'le fond de la page lit ce jeton');
  /* Les cartes : blanc cassé et filet commun, plus de teinte du sport ; le jeton --ui-wash n’est pas redéfini ici
     (l’écran « nav » en change la recette dans ui-v2.css : les deux branches fusionnent sans se contredire). */
  assert.match(css, /\.ocean-v2 #home :is\(\.ui-spots,\.ui-card\)\{background:var\(--t-card\);box-shadow:inset 0 0 0 1px var\(--ui-hair\)\}/);
  assert.doesNotMatch(noComments(css), /--ui-wash\s*:/);
  /* La pastille du haut, sur la photo (accueil v17) : un verre sombre, le texte clair. */
  assert.match(css, /\.ocean-v2 \.ac-me,\.ocean-v2 \.ac-search\{[^}]*background:color-mix\(in srgb,var\(--t-scrim\) 38%,transparent\)/);
  /* Aucune couleur du sport retirée de ce qui se touche. */
  assert.match(ui, /\.ocean-v2 \.ui-link\{[^}]*color:var\(--t-main\)/);
  assert.match(ui, /\.ocean-v2 \.ui-btn\{[^}]*background:var\(--t-main\)/);
});

test('noms entiers : la précision passe à la ligne, jamais « … » au milieu d’un nom ; toutes les lignes ont la même hauteur', () => {
  assert.match(css, /\.ocean-v2 #home \.ui-spot-name>span:not\(\.ui-dots\)\{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;/);
  assert.match(css, /\.ocean-v2 #home \.ui-spot-name small\{[^}]*white-space:nowrap\}/, 'la précision ne se coupe pas : elle passe entière à la ligne');
  assert.match(fn('rowName'), /\$\{esc\(p\.main\)\}\$\{p\.sub\?` <small>\$\{esc\(p\.sub\)\}<\/small>`:''\}/, 'le nom puis la précision, séparés par une espace où la ligne peut se couper');
  /* Hauteur commune : la place de deux lignes de nom, des conditions et du verdict, à chaque largeur. */
  const px = (re, src = css) => { const m = re.exec(src); assert.ok(m, String(re)); return +m[1]; };
  const live = px(/\.ocean-v2 \.ui-live\{[^}]*min-height:(\d+)px/, ui), liveBig = px(/\.ocean-v2 #home \.ui-live\{min-height:(\d+)px\}/);
  const gap = px(/\.ocean-v2 #home \.ui-spot>div\{gap:(\d+)px\}/);
  const small = px(/\.ocean-v2 #home \.ui-spot-name\{align-items:flex-start;line-height:(\d+)px\}/), big = px(/\.ocean-v2 #home \.ui-spot-name\{font-size:17px;line-height:(\d+)px\}/);
  const row = px(/\.ocean-v2 #home \.ui-spot\{grid-template-columns:80px minmax\(0,1fr\);column-gap:13px;min-height:(\d+)px\}/);
  const rowBig = px(/\.ocean-v2 #home \.ui-spot\{grid-template-columns:96px minmax\(0,1fr\);column-gap:16px;min-height:(\d+)px\}/);
  const pad = 20;   // .ui-spot : padding de 10 px en haut et en bas (ui-v2.css)
  assert.match(ui, /\.ocean-v2 \.ui-spot\{[^}]*padding:10px 0/);
  assert.ok(2 * small + gap + live + pad <= row, `téléphone étroit : ${2 * small + gap + live + pad} px dans ${row} px`);
  assert.ok(2 * big + gap + liveBig + pad <= rowBig, `grand téléphone : ${2 * big + gap + liveBig + pad} px dans ${rowBig} px`);
  /* La ligne en attente de « Bon aujourd’hui » est une .ui-spot : même hauteur, rien ne bouge à l’arrivée d’un nom long. */
  assert.match(v2, /const waitRow=\(\)=>`<div class="ui-spot is-wait"/);
});

test('salut et pastille sur une ligne dans toutes les langues : pastille sur deux lignes, salut plus petit, sport seul, pictogramme seul', () => {
  /* La pastille en deux parties : le sport, puis le niveau. */
  assert.match(v2, /const meHTML=\(\)=>\{const \[a,b\]=meText\(\);return `<span class="ac-me-a">\$\{esc\(a\)\}<\/span>\$\{b\?`<span class="ac-me-sep">, <\/span><span class="ac-me-b">\$\{esc\(b\)\}<\/span>`:''\}`;\};/);
  assert.match(fn('syncTop'), /fitTop\(\);/);
  assert.match(feed, /document\.fonts\?\.ready\?\.then\(fitTop\);document\.fonts\?\.addEventListener\?\.\('loadingdone',fitTop\);[^\n]*window\.addEventListener\('resize',\(\)=>\{const row=\$\('\[data-ac-hello\]',home\);if\(row&&row\.clientWidth!==fitW\)fitTop\(\);\},\{passive:true\}\);/, 'remesuré quand les polices sont là et quand la largeur change');
  /* fitTop : tant que la pastille est sous le salut, l’ajustement suivant ; sinon rien. Largeurs simulées par palier. */
  const run = (need, width) => {
    const attrs = {};
    const hi = { offsetTop: 10, offsetHeight: 40 };
    const fit = () => +(attrs['data-ac-fit'] || 0);
    const me = { get offsetTop() { return need[fit()] > width ? 58 : 8; } };
    const rowEl = { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; } };
    const c = load('home-feed.js', ['fitTop'], { FITS: 5, home: {}, $: sel => (sel === '[data-ac-hello]' ? rowEl : sel === '[data-ac-hi]' ? hi : me) });
    c.fitTop();
    return attrs['data-ac-fit'];
  };
  assert.equal(run([300, 250, 220, 200, 180, 150], 343), undefined, '« Bonjour » : rien à ajuster');
  assert.equal(run([410, 364, 331, 330, 300, 250], 343), '2', '« Buenas noches » à 375 px : pastille sur deux lignes et salut un peu plus petit');
  assert.equal(run([410, 340, 331, 330, 300, 250], 343), '1');
  assert.equal(run([600, 560, 500, 480, 420, 340], 343), '5', 'en dernier, le pictogramme seul');
  assert.equal(run([700, 660, 600, 580, 520, 440], 343), undefined, 'rien ne tient (long prénom) : la pastille reste dessous, entière');
  /* Les paliers, côté style. Le texte retiré de l’écran reste lu (pas de display:none). */
  assert.match(css, /\.ocean-v2 \.ac-hello:is\(\[data-ac-fit="1"\],\[data-ac-fit="2"\]\) \.ac-me-tx\{display:grid;/);
  assert.match(css, /\.ocean-v2 \.ac-hello:is\(\[data-ac-fit="2"\],\[data-ac-fit="4"\],\[data-ac-fit="5"\]\) \.ac-hi\{font-size:23px\}/);
  const hidden = /\.ocean-v2 \.ac-hello\[data-ac-fit="5"\] \.ac-me-tx\{([^}]*)\}/.exec(css)[1];
  assert.match(hidden, /position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset\(50%\)/);
  assert.doesNotMatch(hidden, /display:none/);
  assert.match(css, /\.ocean-v2 \.ac-hello\[data-ac-fit="5"\] \.ac-me\{width:44px;/, 'le pictogramme seul garde une cible de 44 px');
});

test('illustrations : la carte sans favori, une par activité pour les spots sans photo, le tour du monde ; dans assets/ui/, en WebP', () => {
  /* Une illustration par activité du catalogue (SPORTS d’app.js), carrée, au moins 288 px (96 px à ×3). */
  const app = read('app.js'), list = app.slice(app.indexOf('const SPORTS=['), app.indexOf('];', app.indexOf('const SPORTS=[')));
  const ids = [...list.matchAll(/\{id:'([a-z]+)',label:'[^']+',emoji:/g)].map(m => m[1]);
  assert.equal(ids.length, 9, 'activités lues dans app.js');
  const set = /const ILLUS=new Set\(\[([^\]]+)\]\);/.exec(v2)[1].split(',').map(x => x.replace(/'/g, ''));
  assert.deepEqual(set.slice().sort(), ids.slice().sort(), 'chaque activité a son illustration');
  for (const id of ids) {
    const d = webp(`assets/ui/sports/${id}.webp`);
    assert.ok(d.w >= 288 && Math.abs(d.w - d.h) <= 1, `${id} : ${d.w} × ${d.h}`);
    assert.ok(fs.statSync(path.join(root, `assets/ui/sports/${id}.webp`)).size < 90 * 1024, id + ' : moins de 90 Ko');
  }
  assert.deepEqual(webp('assets/ui/tour-du-monde.webp'), { w: 600, h: 600 });
  /* Ligne sans vraie photo : l’illustration de l’activité jugée (le sport choisi si le spot le propose), posée en fond
     du cadre. Ce n’est pas une <img> : le vol de la photo vers la fiche (motion.js) ne l’emprunte pas. */
  const np = fn('noPhoto');
  assert.match(np, /const sp=curSport\(\),a=sp!=='all'&&has\(s,sp\)\?sp:\(s\.sports\|\|\[\]\)\.find\(x=>sportLabel\(x\)\)\|\|'all';/);
  assert.match(np, /if\(ILLUS\.has\(a\)\)return `<span class="ui-ph is-illus" style="--il:url\('assets\/ui\/sports\/\$\{a\}\.webp'\)"><\/span>`;/);
  assert.match(np, /return `<span class="ui-ph is-none" style="--ic:url\('assets\/pictos\/sports\/\$\{esc\(a\)\}-mono\.webp'\)"><\/span>`;/, 'activité sans dessin : son pictogramme');
  assert.doesNotMatch(np, /<img/);
  assert.match(css, /\.ocean-v2 #home \.ui-ph\.is-illus\{background:var\(--il\) center\/cover no-repeat\}/);
  /* Les vraies photos restent la règle : l’illustration ne sert que sans photo (photo() écarte déjà les images générées). */
  assert.match(fn('spotRow'), /\$\{p\?`<span class="ui-ph"><img src="\$\{esc\(p\.thumb\)\}"/);
  assert.match(feed, /if\(!p\|\|p\.ai\|\|!p\.src\)return null;/);
  /* Mot du jour : l’illustration tient le cadre tant que la réponse n’est pas donnée ; la vraie photo du pays arrive
     par-dessus avec le résultat (elle ne souffle plus la réponse), chargée dès que les réponses sont ouvertes. */
  const pic = fn('syncQuizPic');
  assert.match(pic, /if\(state!=='open'&&state!=='done'\)\{img\.classList\.remove\('is-on'\);return;\}/);
  assert.match(pic, /const show=\(\)=>\{if\(box\.dataset\.acQuiz==='done'\)img\.classList\.add\('is-on'\);\};/);
  assert.match(pic, /if\(!best\)\{img\.removeAttribute\('src'\);return;\}/, 'pays sans photo : l’illustration reste');
  assert.match(fn('syncQuiz'), /syncQuizPic\(box,next\);/);
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-quiz=open\] \.ac-quiz-pic,/, 'le cadre ne cède la place qu’aux trois réponses');
  assert.doesNotMatch(css, /\[data-ac-quiz=done\]\) \.ac-quiz-pic/);
  const d = webp('assets/ui/tampon-vague.webp');
  assert.ok(d.w >= 156 && d.w === d.h, `tampon de la ligne « Tour du monde » : ${d.w} × ${d.h}`);
  const c = fn('wordCard');
  assert.match(c, /<span class="ac-quiz-pic" aria-hidden="true"><img class="ac-quiz-art" src="assets\/ui\/tour-du-monde\.webp" alt="" width="600" height="600" loading="lazy" decoding="async"><img data-ac-quiz-img alt="" decoding="async"><\/span>/);
  assert.match(css, /\.ocean-v2 \.ac-quiz-pic>img\.is-on,\.ocean-v2 \.ac-quiz-pic>\.ac-quiz-art\{opacity:1;transform:none\}/);
  /* Aucune mention d’IA, aucun texte dans les attributs alt. */
  assert.doesNotMatch(c + np + fn('mineBody'), /alt="[^"]+"/);
});

test('heure du relevé à côté de « Mes spots » : la vraie heure des conditions affichées, rien sans relevé', () => {
  const f = fn('syncFresh');
  assert.match(f, /const ents=map\?mineIds\.map\(id=>map\.get\(id\)\)\.filter\(e=>e&&e\.now&&e\.at>0\):\[\];\n    const ats=ents\.map\(e=>e\.at\);/, 'les relevés de « Mes spots » qui ont des chiffres');
  assert.match(f, /if\(!ats\.length\)\{el\.hidden=true;freshAt=0;return;\}/, 'sans relevé : rien, aucune heure inventée');
  assert.match(f, /const at=Math\.min\(\.\.\.ats\)/, 'le plus ancien des relevés affichés');
  /* Relecture du 26 nov. : la phrase entière (« Relevé à 7 h 50 », « Relevé hier à … », « Relevé le … à … »). */
  assert.match(f, /el\.title=freshSentence\(at\);/);
  assert.match(fn('loadLive'), /syncFresh\(map\);/);
  /* « 14 h 05 » en français, l’heure de la langue ailleurs. */
  const c = load('home-feed.js', ['freshText'], { lang: () => 'fr', fmt: (k, make) => make(), Intl });
  assert.equal(c.freshText(new Date(2026, 10, 23, 14, 5).getTime()), '14 h 05');
  assert.equal(c.freshText(new Date(2026, 10, 23, 9, 30).getTime()), '9 h 30');
  const en = load('home-feed.js', ['freshText'], { lang: () => 'en', fmt: (k, make) => make(), Intl });
  assert.match(en.freshText(new Date(2026, 10, 23, 14, 5).getTime()), /^2:05\sPM$/);
  const dict = { fr: new Set(JSON.parse(read('locales/source/fr.json'))), en: JSON.parse(read('locales/translations/en.json')), es: JSON.parse(read('locales/translations/es.json')) };
  assert.ok(dict.fr.has('Relevé à {0}') && dict.en['Relevé à {0}'] && dict.es['Relevé à {0}']);
});

test('tablette et ordinateur : la rangée du mois tient dans sa colonne, avec un fondu qui part au bout', () => {
  const tab = [...noComments(css).matchAll(/@media\(min-width:700px\) and \(max-width:959px\)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m => m[1]).join('\n');
  assert.match(tab, /\.ocean-v2 #home \.ac-row\{margin:0;padding:0;scroll-padding-inline:0;grid-auto-columns:calc\(\(100% - 36px\) \/ 4\.42\);gap:9px\}/, 'plus de marge négative : la rangée ne sort plus de la colonne de 640 px');
  assert.match(noComments(css), /@media\(min-width:700px\)\{\s*\.ocean-v2 #home \.ac-row:not\(\.is-end\)\{-webkit-mask-image:linear-gradient\(90deg,black calc\(100% - 56px\),transparent\);mask-image:linear-gradient\(90deg,black calc\(100% - 56px\),transparent\)\}\s*\}/);
  assert.match(fn('watchRow'), /row\.classList\.toggle\('is-end',row\.scrollLeft\+row\.clientWidth>=row\.scrollWidth-8\)/);
  assert.match(fn('watchRow'), /home\.querySelectorAll\('\.hf-feed \.ac-row'\)\.forEach/, 'les deux rangées (le mois, les pays)');
  assert.match(fn('watchRow'), /row\.addEventListener\('scroll',end,\{passive:true\}\);end\(\);/);
  assert.match(v2, /function bindV2\(\)\{watchQuiz\(\);watchRow\(\);bindPull\(\);bindHeroV17\(\);loadLive\(\);\}/);
});

test('vie après l’entrée : blocs révélés au défilement, signe de vie au retour, chiffres qui repartent de leur valeur d’avant', () => {
  /* Au défilement : seuls les blocs hors écran attendent, et seulement si l’observateur existe ; mouvement réduit : rien. */
  const see = fn('watchSee');
  assert.match(see, /if\(!wrap\|\|typeof IntersectionObserver!=='function'\)return;/);
  assert.match(see, /filter\(el=>\{const r=el\.getBoundingClientRect\(\);return r\.height>0&&\(r\.top>=low\|\|r\.left>=wide\);\}\)/);
  assert.match(see, /el\.classList\.remove\('ac-wait'\);el\.classList\.add\('ac-see'\);\n\s*setTimeout\(\(\)=>el\.classList\.remove\('ac-see'\),1200\);/, 'la classe part : rien ne se rejoue');
  assert.match(see, /seeIO\.unobserve\(el\)/, 'une seule fois par bloc');
  assert.match(fn('enterV2'), /if\(!calm\)watchSee\(\);/);
  /* Revue du 14 déc. : le bloc attend pâli (0,45), jamais invisible : un observateur en retard ne laisse plus de trou. */
  assert.match(css, /\.ocean-v2 #home \.ac-wait\{opacity:\.45\}/);
  /* Au retour : une fois par retour, classes posées puis retirées. */
  const wake = fn('wakeV2');
  assert.match(wake, /if\(!entered\|\|calmV2\(\)\|\|!onScreen\(\)\)return;/);
  assert.match(wake, /if\(t-wokeAt<1500\)return;wokeAt=t;/);
  assert.match(wake, /setTimeout\(\(\)=>rows\.forEach\(el=>el\.classList\.remove\('ac-wake'\)\),1400\);/);
  assert.match(feed, /function refreshV2\(\)\{if\(!V2\|\|!built\)return;syncTop\(\);syncHeroFavs\(\);syncMine\(\);syncTrip\(\);loadLive\(\);wakeV2\(\);\}/);
  assert.match(feed, /window\.addEventListener\('ocean:navigate',e=>\{if\(e\.detail==='home'\)refreshV2\(\);\}\);/);
  assert.match(feed, /document\.addEventListener\('visibilitychange',\(\)=>\{if\(!document\.hidden&&homeShown\(\)\)refreshV2\(\);\}\);/);
  assert.match(fn('showLive'), /setTimeout\(\(\)=>el\.classList\.remove\('ui-arrive'\),900\);/, 'l’arrivée ne se rejoue pas toute seule quand l’accueil réapparaît');
  assert.match(fn('beat'), /if\(!el\|\|calmV2\(\)\)return;/);
  assert.match(fn('beat'), /setTimeout\(\(\)=>el\.classList\.remove\('is-beat'\),1200\);/);
  /* Conditions rafraîchies : le chiffre repart de sa valeur d’avant quand les mêmes relevés sont là des deux côtés. */
  const paint = fn('paintLive');
  assert.match(paint, /const was=el\.hasAttribute\('data-ac-ok'\)\?\[\.\.\.el\.querySelectorAll\('\.ui-n\[data-ui-n\]'\)\]\.map\(n=>n\.dataset\.uiN\):null;/);
  assert.match(paint, /if\(was&&was\.length===now\.length&&!el\.querySelector\('\.ui-cond \.is-none'\)\)now\.forEach\(\(n,i\)=>\{n\.dataset\.uiFrom=was\[i\];\}\);/);
  /* Jeu du jour : l’animation d’un état se joue une fois (marque retirée), jamais sous le rideau ni en mouvement réduit. */
  const mv = fn('moveQuiz');
  /* Lot A2 : le jeu vit aussi dans Découverte ; « à l’écran » se juge sur l’écran qui contient la carte (boxShown). */
  assert.match(mv, /if\(calmV2\(\)\|\|!boxShown\(box\)\)\{box\.removeAttribute\('data-ac-move'\);return;\}/);
  assert.match(feed, /const boxShown=box=>\(!Boot\|\|Boot\.lifted\)&&!document\.hidden&&body\(\)\.dataset\.screen===\(box\.closest\('\.screen'\)\?\.id\|\|'home'\);/);
  assert.match(mv, /box\.dataset\.acFrom=from\|\|'';box\.dataset\.acMove=state;moveT=setTimeout\(\(\)=>box\.removeAttribute\('data-ac-move'\),1000\);/);
  /* Le texte change de colonne quand le cadre part ou revient : il glisse depuis sa place d’avant (aucun saut). Au
     résultat, toute la colonne glisse et le compteur de tampons, calé à droite, reçoit le mouvement inverse. */
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-move=done\]\[data-ac-from=open\] \.ac-quiz-main\{--ac-dx:calc\(-1 \* var\(--ac-pic\)\);animation:ac-slide /);
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-move=done\]\[data-ac-from=open\] \.cult-quiz-meta\{--ac-dx:var\(--ac-pic\);animation:ac-slide /);
  assert.match(css, /\.ocean-v2 \.ac-quiz\[data-ac-move=open\]\[data-ac-from=closed\] :is\(\.cult-quiz-head>\.ui-label,\.cult-quiz-word\)\{--ac-dx:var\(--ac-pic\);animation:ac-slide /);
  /* --ac-pic : la largeur du cadre et de sa gouttière, aux deux tailles. */
  assert.match(css, /\.ocean-v2 \.ac-quiz\{--ac-pic:118px\}/);
  assert.match(css, /\.ocean-v2 \.ac-cult \.ac-quiz\{[^}]*grid-template-columns:104px minmax\(0,1fr\);column-gap:14px/);
  assert.match(css, /\.ocean-v2 \.ac-cult \.ac-quiz\{--ac-pic:104px;grid-template-columns:92px minmax\(0,1fr\);column-gap:12px\}/);
  for (const st of ['closed', 'open', 'done']) assert.ok(css.includes(`.ac-quiz[data-ac-move=${st}]`), 'animation de l’état ' + st);
  /* Tout cela : opacity et transform seulement, 500 ms au plus, aucune boucle (test « vie » plus haut), et coupé en
     mouvement réduit par les deux réglages. */
  const kf = keyframes(noComments(css));
  /* Au retour, la pastille bat sans disparaître : pas d’opacité dans ac-pulse. */
  assert.deepEqual(kf['ac-pulse'], ['transform']);
  for (const n of ['ac-see', 'ac-zoom', 'ac-pop', 'ac-word', 'ac-beat', 'ac-slide', 'ac-pulse']) { assert.ok(kf[n], '@keyframes ' + n); for (const p of kf[n]) assert.ok(p === 'opacity' || p === 'transform', `${n} : ${p}`); }
  const media = [...noComments(css).matchAll(/@media \(prefers-reduced-motion:reduce\)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m => m[1]).join('\n');
  const klass = noComments(css).split('\n').filter(l => l.includes('.reduce-motion')).join('\n');
  for (const part of [media, klass]) {
    for (const sel of ['#home .ac-see', '#home .ac-wake .ui-verdict :is(b,.ui-ic)', '.ac-fresh.is-beat>i::after', '.ac-quiz[data-ac-move] :is(.ac-quiz-main,.ui-label,.cult-quiz-meta,.cult-quiz-word,.ac-guess,.cult-choice,.cult-quiz-go)', '#home.ac-go :is(.ui-ph,.ac-card,.ac-empty)>img']) assert.ok(part.includes(sel), 'mouvement réduit : ' + sel);
    assert.match(part, /#home \.ac-wait\{opacity:1\}/, 'un bloc en attente reste visible');
  }
  /* Toujours aucune minuterie répétée ni boucle d’images dans la v2. */
  assert.doesNotMatch(noComments(v2), /setInterval|requestAnimationFrame/);
});


test('accueil, ordinateur : grille de 12 colonnes, bandes pleine largeur, plus aucune colonne qui attend l’autre (lot B, 14 déc.)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'ui-accueil.css'), 'utf8');
  const bloc = css.slice(css.indexOf('Ordinateur : la grille de l\'accueil'));
  assert.match(bloc, /@media\(min-width:960px\)\{/);
  assert.match(bloc, /\.hf-feed>\.ac-col\{display:contents\}/, 'les deux colonnes du document se fondent dans la grille');
  /* « Pour toi » avant « Mes spots » (par grid-row seulement), le mois et le voyage côte à côte, puis les bandes pleine largeur. */
  for (const [k, v] of [['ac-good', '1\\/-1;grid-row:1'], ['ac-mine', '1\\/-1;grid-row:2'], ['ac-month', '1\\/span 8;grid-row:3'], ['ac-trip', '9\\/span 4;grid-row:3'], ['ac-types', '1\\/-1;grid-row:5'], ['ac-pays-sec', '1\\/-1;grid-row:6'], ['ac-porte', '1\\/-1;grid-row:7']])
    assert.match(bloc, new RegExp('#home \\.' + k + '\\{grid-column:' + v + '\\}'), k);
  /* Une rubrique cachée ne laisse aucun écart : pas d’écart de rangée, 32 px au-dessus de chaque rubrique visible. */
  assert.match(bloc, /gap:0 24px/);
  assert.match(bloc, /\.hf-feed \.ac-sec\{min-width:0;margin:32px 0 0\}/);
  /* Sous 1280 px : le mois sur toute la largeur, le voyage en bandeau de 128 px dessous. */
  assert.match(bloc, /@media\(min-width:960px\) and \(max-width:1279px\)\{\s*\.ocean-v2 #home \.ac-month\{grid-column:1\/-1\}\s*\.ocean-v2 #home \.ac-trip\{grid-column:1\/-1;grid-row:4\}/);
  assert.match(bloc, /\.ac-types-row\{grid-auto-columns:max\(152px,/, 'jamais de carte trop étroite pour son titre');
  /* Ton voyage à la hauteur du mois, illustration entière (contain, jamais recadrée). */
  assert.match(bloc, /\.ocean-v2 #home \.ac-trip-box\{flex:1;display:flex;/);
  assert.match(bloc, /\.ocean-v2 #home \.ac-poulpy>img\{[^}]*object-fit:contain\}/);
  /* L'ordre du document ne bouge pas : c'est lui que lisent le téléphone et le lecteur d'écran. */
  const L = require('../home-layout-model.js');
  assert.deepEqual(L.V17.flat(), ['mesSpots', 'bon', 'mois', 'types', 'pays', 'voyage', 'porte']);
  /* « Pour toi » ouvert en grand écran : deux cartes sous 1100 px, trois au-delà, réécrit sur place au franchissement. */
  const feed = fs.readFileSync(path.join(__dirname, '..', 'home-feed.js'), 'utf8');
  assert.match(feed, /const goodWide=\(\)=>!matchMedia\('\(min-width:960px\)'\)\.matches\?0:matchMedia\('\(min-width:1100px\)'\)\.matches\?3:2;/);
  assert.match(feed, /for\(const q of \['\(min-width:960px\)','\(min-width:1100px\)'\]\)\{try\{matchMedia\(q\)\.addEventListener\('change',regood\);\}catch\(_\)\{\}\}/);
});
