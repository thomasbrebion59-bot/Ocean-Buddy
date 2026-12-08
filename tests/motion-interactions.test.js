/* Motion des interactions (23 novembre 2026) : retour au toucher par une règle commune, sens des transitions entre
   les pages, petites touches à l’arrivée d’un écran. Mouvement réduit respecté, rien avant la levée du rideau, aucun
   calque animé qui retienne un toucher, enveloppes posées une seule fois.
   Seconde passe du même jour (« la motion des interactions manque ») : appui franc joué par motion.js, onde au point
   de contact, glissé directionnel entre onglets, pages poussées, feuilles en ressort, petites récompenses ; jetons de
   courbe communs, durées entre 120 et 380 ms, aucune boucle, aucune mesure de mise en page au toucher. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const motionCss = read('motion.css'), motionJs = read('motion.js'), design = read('design.css'), app = read('app.js');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

/* ---------- Retour au toucher ---------- */
test('retour au toucher : une règle commune couvre boutons, liens en forme de bouton, replis et interrupteurs', () => {
  const css = noComments(motionCss);
  const rule = css.match(/:where\(\.ocean-v2,[^)]*\) :where\(([^)]*)\):where\(:not\(([^)]*)\)\):active\{([^}]*)\}/);
  assert.ok(rule, 'règle commune présente');
  for (const sel of ['button', '[role=button]', 'summary', 'a[href]', 'label.set-toggle']) assert.ok(rule[1].split(',').includes(sel), sel + ' couvert');
  assert.match(rule[3], /scale:\.96/, 'enfoncement franc (0,96)');
  assert.match(rule[3], /transition-duration:var\(--ob-t-press\)/, 'appui court');
  assert.doesNotMatch(rule[3], /delay/, 'aucun délai');
  assert.doesNotMatch(rule[1], /input|textarea|select/, 'jamais un champ de saisie');
  assert.match(rule[2], /\[disabled\]/, 'un bouton désactivé ne répond pas');
  assert.match(css, /--ob-t-press:\.09s;--ob-t-release:\.32s/, 'durées partagées (appui à 90 ms, DIRECTION.md § 5.1)');
  assert.match(design, /button,a\{transition:[^}]*scale var\(--ob-t-release,\.34s\) var\(--ob-snap,ease\)\}/, 'relâché souple des boutons et des liens');
  assert.match(css, /label\.set-toggle\{transition:scale var\(--ob-t-release\) var\(--ob-spring\)\}/, 'relâché souple des interrupteurs');
});

test('retour au toucher : les enfoncements restent entre 0,92 et 0,985 et ne passent que par transform ou scale', () => {
  const css = noComments(motionCss);
  for (const m of css.matchAll(/([^{}]+):active\{([^}]*)\}/g)) {
    for (const d of m[2].split(';').filter(Boolean)) {
      const [prop, value] = d.split(':').map(x => x.trim());
      assert.ok(['scale', 'transform', 'transition-duration', 'transition-timing-function'].includes(prop), m[1].trim() + ' : ' + prop);
      const k = /^scale$/.test(prop) ? +value : /scale\(([\d.]+)\)/.test(value) ? +RegExp.$1 : null;
      if (k != null) assert.ok(k >= .92 && k <= .985, m[1].trim() + ' : échelle ' + k);
    }
  }
});

test('retour au toucher : l’iPhone applique :active grâce à un écouteur de toucher passif, sans délai au clic', () => {
  assert.match(motionJs, /document\.addEventListener\('touchstart',function\(\)\{\},\{passive:true\}\);/);
  assert.doesNotMatch(noComments(motionJs), /preventDefault\(/, 'motion.js ne retient aucun événement');
  assert.doesNotMatch(noComments(motionJs), /addEventListener\('click',[^)]*setTimeout/, 'aucun clic différé');
});

test('mouvement réduit : l’enfoncement ne s’anime plus (scale et transform sortent des transitions)', () => {
  for (const css of [design.slice(design.indexOf('@media(prefers-reduced-motion:reduce){')), design.slice(design.indexOf('.reduce-motion *,'))]) {
    const props = css.match(/transition-property:([^!;]+)!important/)[1].split(',');
    for (const p of ['scale', 'transform', 'translate']) assert.ok(!props.includes(p), p + ' ne transite plus');
  }
});

/* ---------- Transitions entre les pages : go() réel, DOM minimal ---------- */
function navigationEnv({ reduce = false, from = 'home' } = {}) {
  const section = app.slice(app.indexOf('function resetScreenLive('), app.indexOf('function countUp('));
  const elements = {}; let timeout = null; const anims = [];
  const make = (id, classes = []) => { const set = new Set(classes); const el = { id, style: {}, classList: { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)), contains: c => set.has(c) }, contains: () => false, focus() {}, get active() { return set.has('active'); } };
    el.animate = (kf, opts) => { const a = { id, frames: kf, opts, cancel() {} }; anims.push(a); return a; }; return el; };
  for (const id of ['home', 'spots', 'trips', 'detail', 'profile', 'surf', 'challenges']) elements[id] = make(id, id === from ? ['active'] : []);
  const wrap = make('screenWrap'); wrap.scrollTop = 0; wrap.querySelectorAll = () => Object.values(elements).filter(x => x.active); elements.screenWrap = wrap;
  const context = { window: { OceanNavigation: { begin() {}, settled() {}, restoreScroll: () => null }, dispatchEvent() {} },
    document: { body: { dataset: {}, classList: { contains: c => reduce && c === 'reduce-motion' } }, getElementById: id => elements[id], querySelector: () => elements[from], querySelectorAll: () => [] },
    CustomEvent: class {}, getComputedStyle: () => ({ paddingTop: '8px', paddingLeft: '16px', paddingRight: '16px', maxWidth: '1240px' }),
    setTimeout: fn => { timeout = fn; return 1; }, clearTimeout: () => { timeout = null; }, requestAnimationFrame: () => 0, HEADBUB: {}, vibrate() {}, bubbles() {}, animateCounts() {}, renderProfile() {} };
  vm.runInNewContext(app.slice(app.indexOf('const SCREEN_ORDER='), app.indexOf('function resetScreenLive(')) + section + ';this.navigate=go;', context);
  return { elements, anims, go: context.navigate, end() { timeout?.(); } };
}
const slideOf = (e, id) => { const a = e.anims.find(x => x.id === id && 'transform' in x.frames[0]); return a ? a.frames.map(f => +/translate3d\((-?[\d.]+)(?:px)?,/.exec(f.transform)[1]) : null; };

test('transitions : d’un onglet à l’autre, glissé court dans le sens de la barre, avec fondu, 280 ms au plus', () => {
  /* Ordre de la barre : Accueil, Explorer, Voyages, Profil. +1 : l’onglet visé est à droite, son écran entre par la droite. */
  for (const [from, to, dir] of [['home', 'profile', 1], ['home', 'trips', 1], ['profile', 'trips', -1], ['trips', 'home', -1], ['profile', 'home', -1]]) {
    const e = navigationEnv({ from }); e.go(to);
    const inn = slideOf(e, to), out = slideOf(e, from);
    assert.ok(inn && Math.sign(inn[0]) === dir && inn[1] === 0, from + ' vers ' + to + ' : l’écran entre du bon côté (' + inn + ')');
    assert.ok(out && out[0] === 0 && Math.sign(out[1]) === -dir, from + ' vers ' + to + ' : l’ancien part de l’autre côté (' + out + ')');
    assert.ok(Math.abs(inn[0]) >= 30 && Math.abs(inn[0]) <= 64 && Math.abs(out[1]) >= 16 && Math.abs(out[1]) <= 40, 'glissé court, visible');
    assert.ok(e.anims.every(a => a.frames.every(f => Object.keys(f).every(k => k === 'transform' || k === 'opacity'))), 'transform et opacity seulement');
    assert.ok(e.anims.every(a => a.frames.every(f => !/scale/.test(f.transform || ''))), 'entre onglets, aucun écran ne recule');
    assert.ok(e.anims.filter(a => 'opacity' in a.frames[0]).length === 2, 'fondu des deux écrans');
    assert.ok(e.anims.every(a => a.opts.duration >= 120 && a.opts.duration <= 280), 'entre 120 et 280 ms');
    assert.equal(e.elements[from].active, true, 'l’ancien écran reste dessous pendant le passage (jamais d’écran vide)');
    e.end(); assert.equal(e.elements[from].active, false); assert.equal(e.elements[to].active, true);
  }
  /* Explorer : ses calques sont fixes, il ne reçoit jamais de transform ; c’est l’autre écran qui donne le sens. */
  const go = navigationEnv({ from: 'home' }); go.go('spots');
  assert.equal(slideOf(go, 'spots'), null); assert.ok(slideOf(go, 'home')[1] < 0, 'l’accueil part vers la gauche');
  const back = navigationEnv({ from: 'spots' }); back.go('home');
  assert.equal(slideOf(back, 'spots'), null); assert.ok(slideOf(back, 'home')[0] < 0, 'l’accueil revient par la gauche');
});

test('transitions : une fiche est poussée par la droite et repart vers la droite, l’écran d’avant recule un peu', () => {
  for (const from of ['home', 'profile', 'trips']) {
    const open = navigationEnv({ from }); open.go('detail');
    const inn = slideOf(open, 'detail'); assert.ok(inn && inn[0] >= 80 && inn[1] === 0, from + ' vers la fiche : elle entre par la droite, franchement');
    assert.ok(slideOf(open, from)[1] < 0, 'l’écran quitté glisse un peu vers la gauche');
    const under = open.anims.find(a => a.id === from && 'transform' in a.frames[0]);
    assert.match(under.frames[1].transform, /scale\(0?\.9\d+\)$/, 'et il recule (échelle un peu sous 1)');
    assert.match(under.frames[0].transform, /scale\(1\)$/);
    assert.match(open.elements[from].style.transformOrigin, /^50% \d+px$/, 'autour du milieu de ce qu’on regardait (aucune mesure : hauteur connue de motion.js)');
    assert.ok(!/scale/.test(open.anims.find(a => a.id === 'detail' && 'transform' in a.frames[0]).frames[0].transform), 'la fiche, elle, ne change pas d’échelle');
    const back = navigationEnv({ from: 'detail' }); back.go(from);
    const ret = slideOf(back, from); assert.ok(ret && ret[0] < 0 && ret[1] === 0, 'retour vers ' + from + ' : l’écran retrouvé revient par la gauche');
    assert.match(back.anims.find(a => a.id === from && 'transform' in a.frames[0]).frames[0].transform, /scale\(0?\.9\d+\)$/, 'en se rapprochant : le chemin inverse');
    assert.ok(slideOf(back, 'detail')[1] >= 80, 'la fiche repart vers la droite');
    for (const e of [open, back]) {
      assert.ok(e.anims.every(a => a.frames.every(f => Object.keys(f).every(k => k === 'transform' || k === 'opacity'))), 'transform et opacity seulement');
      assert.ok(e.anims.every(a => a.opts.duration >= 120 && a.opts.duration <= 380), 'entre 120 et 380 ms');
      e.end();
      for (const el of Object.values(e.elements)) assert.ok(!el.style.transformOrigin, 'origine rendue en fin de passage');
    }
  }
});

test('transitions : Jeu et Défis s’ouvrent en avant depuis le Profil et reviennent en arrière', () => {
  for (const page of ['surf', 'challenges']) {
    const open = navigationEnv({ from: 'profile' }); open.go(page);
    assert.ok(slideOf(open, page)[0] > 0, page + ' entre par la droite');
    const back = navigationEnv({ from: page }); back.go('profile');
    assert.ok(slideOf(back, 'profile')[0] < 0, 'le Profil revient par la gauche');
  }
});

test('transitions : en mouvement réduit, fondu de 160 ms sans aucun déplacement, même vers une fiche', () => {
  const e = navigationEnv({ reduce: true, from: 'profile' }); e.go('detail');
  assert.ok(e.anims.length >= 2);
  assert.ok(e.anims.every(a => a.frames.every(f => Object.keys(f).every(k => k === 'opacity')) && a.opts.duration <= 160));
});

/* ---------- Petites touches : motion.js réel, DOM minimal ---------- */
function motionEnv({ booting = false, reduce = false } = {}) {
  const anims = []; const rootClasses = new Set(booting ? ['ob-booting'] : []); const bodyClasses = new Set(reduce ? ['reduce-motion'] : []);
  const cl = set => ({ add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)), contains: c => set.has(c) });
  const node = (tag, kids = []) => ({ tagName: tag, children: kids, hidden: false, style: {}, animate(kf, opts) { const a = { el: this, frames: kf, opts }; anims.push(a); return a; }, querySelector: () => null });
  const icons = { home: node('SPAN'), profile: node('SPAN') };
  const tabs = { home: { querySelector: () => icons.home }, profile: { querySelector: () => icons.profile } };
  const blocksOf = { challenges: [node('HEADER'), node('DIV'), node('ASIDE'), node('DIV'), node('DIV'), node('DETAILS'), node('DIV')], surf: [node('HEADER'), node('DIV', [node('SECTION'), node('SECTION'), node('SECTION')])] };
  const screens = Object.fromEntries(Object.entries(blocksOf).map(([id, kids]) => [id, node('SECTION', kids)]));
  const body = { dataset: { screen: 'home' }, classList: cl(bodyClasses), append() {} };
  let tab = 'home', calls = 0;
  const document = { documentElement: { classList: cl(rootClasses) }, body, addEventListener() {}, getElementById: id => screens[id] || null,
    querySelector: sel => /\.nav>button\[data-s\]\.active/.test(sel) ? tabs[tab] : null, querySelectorAll: () => [] };
  const window = { addEventListener() {}, matchMedia: () => ({ matches: false }), go(s) { calls++; body.dataset.screen = s; tab = { surf: 'profile', challenges: 'profile' }[s] || s; return 'ok'; } };
  const context = { window, document, Element: function () {}, CSS: { supports: () => false, escape: s => s }, performance: { now: () => 0 }, innerWidth: 1280, innerHeight: 900,
    requestAnimationFrame: () => 0, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, getComputedStyle: () => ({}) };
  context.Element.prototype.animate = function () {};
  vm.runInNewContext(motionJs, context);
  return { window, anims, icons, screens, rootClasses, calls: () => calls };
}

test('petites touches : l’icône de l’onglet choisi fait un petit saut, une fois, quand l’onglet change', () => {
  const e = motionEnv();
  assert.equal(e.window.go('profile'), 'ok', 'la fonction précédente est toujours appelée');
  const hop = e.anims.filter(a => a.el === e.icons.profile);
  assert.equal(hop.length, 1, 'un saut');
  assert.ok(hop[0].opts.duration <= 400 && !hop[0].opts.iterations, 'court, jamais en boucle');
  assert.ok(hop[0].frames.every(f => Object.keys(f).every(k => k === 'transform' || k === 'offset')), 'transform seulement');
  e.anims.length = 0; e.window.go('surf');
  assert.equal(e.anims.filter(a => a.el === e.icons.profile).length, 0, 'Jeu garde l’onglet Profil : pas de nouveau saut');
});

/* Entrée d’un bloc (arrive) : trois images, la première décalée de 14 px (jamais d’opacité : § 5.4). */
const arriving = a => Array.isArray(a.frames) && a.frames.length === 3 && a.frames[0].transform === 'translate3d(0,14px,0)' && a.frames[0].offset === 0;
test('petites touches : à la première arrivée sur Défis ou Jeu, les blocs entrent l’un après l’autre, une seule fois', () => {
  const e = motionEnv();
  e.window.go('challenges');
  const first = e.anims.filter(a => e.screens.challenges.children.includes(a.el));
  assert.equal(first.length, 7, 'les blocs de l’écran');
  /* DIRECTION.md § 5.4 : ni délai ni « fill:'backwards' » ; l’attente du rang est la première image tenue jusqu’à
     son décalage (i × 26 ms). Aucune image ne touche l’opacité : le bloc est visible pendant l’attente, et même si
     l’horloge des animations n’avance pas (relecture du lot 0a). */
  first.forEach((a, i) => {
    assert.ok(!a.opts.delay && !a.opts.fill, 'aucun délai, aucun état gardé');
    assert.equal(a.opts.duration, 280 + i * 26, 'décalage court tenu dans l’animation');
    assert.ok(Math.abs(a.frames[1].offset * a.opts.duration - i * 26) < 0.01, 'première image tenue jusqu’au rang');
    assert.ok(a.opts.duration <= 600 && !a.opts.iterations, 'bref, sans boucle');
    assert.ok(a.frames.every(f => Object.keys(f).every(k => k === 'transform' || k === 'offset' || k === 'easing')), 'transform seulement, jamais d’opacité');
    assert.equal(a.frames.at(-1).transform, 'translate3d(0,0,0)', 'finit au repos');
  });
  e.window.go('home'); e.anims.length = 0; e.window.go('challenges');
  assert.equal(e.anims.filter(a => e.screens.challenges.children.includes(a.el)).length, 0, 'pas de seconde entrée');
  e.window.go('surf');
  const surf = e.anims.filter(arriving).map(a => a.el.tagName);
  assert.deepEqual(surf, ['HEADER', 'SECTION', 'SECTION', 'SECTION'], 'un conteneur unique laisse entrer ses cartes');
  assert.match(motionJs, /const ARRIVE=\{challenges:1,surf:1,community:1\}/, 'les écrans qui ont déjà leur entrée ne sont pas doublés');
});

test('mouvement réduit : ni saut d’icône ni entrée des blocs', () => {
  const e = motionEnv({ reduce: true });
  e.window.go('profile'); e.window.go('challenges');
  assert.equal(e.anims.length, 0);
});

test('rien avant la levée du rideau : aucune animation tant que html.ob-booting est posé, l’entrée reste à jouer', () => {
  const e = motionEnv({ booting: true });
  e.window.go('profile'); e.window.go('challenges');
  assert.equal(e.anims.length, 0, 'rien ne bouge sous le rideau');
  e.rootClasses.delete('ob-booting'); e.window.go('home'); e.anims.length = 0; e.window.go('challenges');
  assert.equal(e.anims.filter(arriving).length, 7, 'la première arrivée visible est animée');
  assert.match(motionJs, /function blocked\(\)\{\s*return root\.classList\.contains\('ob-booting'\)/);
  for (const fn of ['hopTab', 'arrive']) {
    const body = motionJs.slice(motionJs.indexOf('function ' + fn + '('), motionJs.indexOf('\n  }', motionJs.indexOf('function ' + fn + '(')));
    assert.match(body, /reduced\(\)\|\|blocked\(\)/, fn + ' consulte le mouvement réduit et le rideau');
  }
  assert.doesNotMatch(noComments(motionCss), /ob-booting[^{]*\{[^}]*animation:(?!none)/, 'aucune animation CSS sous le rideau');
});

test('enveloppes : posées une seule fois, sans remplacer une fonction enveloppée ensuite par un autre module', () => {
  const e = motionEnv();
  const mine = e.window.go; let outer = 0;
  e.window.go = function (s) { outer++; return mine.apply(this, arguments); };
  /* Rappels de wrapAll (load, setTimeout) : ils ne doivent plus toucher à window.go. */
  const src = motionJs;
  assert.match(src, /if\(typeof original!=='function'\|\|original\.__motion\|\|wrappedOnce\.go\)return;/);
  assert.match(src, /if\(typeof original!=='function'\|\|original\.__motion\|\|wrappedOnce\.openSpot\)return;/);
  assert.match(src, /if\(typeof original!=='function'\|\|original\.__motion\|\|wrappedOnce\[name\]\)return;/);
  const before = e.calls(); e.window.go('profile');
  assert.equal(outer, 1); assert.equal(e.calls(), before + 1, 'la fonction d’origine est appelée une fois');
});

test('aucun calque animé ne retient un toucher', () => {
  const css = noComments(motionCss);
  for (const layer of ['.ob-zoom', '.ob-tab-ink', '.ob-ink-box', '.ob-ink', '.ob-burst', '.ob-ghost-back']) assert.match(css, new RegExp(layer.replace('.', '\\.') + '\\{[^}]*pointer-events:none'), layer);
  assert.match(css, /dialog\.trip-dialog\.ob-ghost\[open\]\{[^}]*pointer-events:none/, 'copie du formulaire qui se ferme');
  assert.doesNotMatch(noComments(motionJs), /document\.createElement\('div'\)[^;]*;(?![^\n]*ob-zoom)/, 'un seul calque créé par le script : celui du vol, traversé par les touchers');
});

/* Simulateur, 23 nov. : le reflet en boucle des boutons .cta (ctaSweep, base.css) tournait encore sur « J'ai surfé ici »
   dans la fiche, où ce reflet est masqué, y compris en mouvement réduit. Il est coupé. */
test('fiche : aucun reflet en boucle sous le bouton « J’ai surfé ici »', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'fiche.css'), 'utf8');
  assert.match(css, /#dLogBtn::after\{content:none!important;display:none!important;animation:none!important\}/);
});
