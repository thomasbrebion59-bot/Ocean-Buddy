/* Lot 0b (DIRECTION.md § 6.1 et § 6.4, critère 4) : Poulpy réagit à au moins cinq gestes SANS AUCUN CLIP (repli CSS sur
   l'image validée), une réaction à la fois au plus toutes les 4 s, rien avec « réduire les animations », et il n'apparaît
   jamais en double (bouton flottant unique, pilule sans Poulpy quand le bouton est là, bouton caché pendant la discussion). */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { read, fnSource } = require('./src-extract.cjs');

function el(tag, opts = {}) {
  const classes = new Set(opts.classes || []);
  const e = {
    tagName: tag.toUpperCase(), isConnected: true, offsetWidth: 10, children: [], style: {}, attrs: {},
    classList: { add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)), contains: c => classes.has(c), toggle: (c, on) => (on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c) },
    _classes: classes, ajouts: [],
    getBoundingClientRect: () => (opts.visible === false ? { width: 0, height: 0, top: 0, bottom: 0, left: 0 } : { width: 60, height: 60, top: 600, bottom: 660, left: 300 }),
    querySelector: s => (s === 'img' ? e.children.find(c => c.tagName === 'IMG') || null : null),
    querySelectorAll: () => [], setAttribute(k, v) { e.attrs[k] = v; }, getAttribute: k => e.attrs[k], appendChild(c) { e.children.push(c); return c; }, remove() { e.isConnected = false; },
    set innerHTML(v) { e._html = v; }, get innerHTML() { return e._html || ''; }
  };
  const add = e.classList.add;
  e.classList.add = (...c) => { e.ajouts.push(...c); add(...c); };
  return e;
}

function monde({ fab = true, reduit = false, coeur = false } = {}) {
  const ecouteurs = {}, taches = [], toasts = [];
  let t = 0;
  const fabImg = el('img');
  const fabEl = el('button', { classes: ['tab-poulpy'], visible: fab }); fabEl.children.push(fabImg);
  const coeurEl = el('button', { visible: coeur });
  const body = el('body', { classes: reduit ? ['reduce-motion'] : [] });
  const crees = [];
  const D = {
    body,
    addEventListener: (n, f) => (ecouteurs[n] = ecouteurs[n] || []).push(f),
    querySelector: s => (s === '.tab-poulpy' ? fabEl : /ob-barre-fiche/.test(s) && coeur ? coeurEl : null),
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: tag => { const x = el(tag); crees.push(x); if (tag === 'span') { x.querySelector = s => (s === 'img' ? x._img || (x._img = el('img')) : null); } return x; }
  };
  const W = {
    document: D, innerHeight: 844,
    getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1' }),
    matchMedia: () => ({ matches: false }),
    setTimeout: (f, ms) => { taches.push({ f, ms }); return taches.length; },
    requestAnimationFrame: f => f(),
    OBKit: { maintenant: () => t, toast: o => toasts.push(o) },
    obT: k => k,
    SPOTS: [{ id: 'nazare', nom: 'Nazaré' }, { id: 'calme', nom: 'Plage calme' }],
    dangerGauge: s => ({ n: s.id === 'nazare' ? 4 : 1 })
  };
  const ctx = vm.createContext({ window: W, console, Set, Object, Math, Date, isFinite, parseFloat, String, Number });
  vm.runInContext(fnSource(read('poulpy.js'), 'poulpyReactions') + ';this.R=poulpyReactions(window);', ctx);
  const R = ctx.R; R.brancher();
  const emettre = (n, detail) => (ecouteurs[n] || []).forEach(f => f({ detail }));
  const vider0 = () => { for (let i = 0; i < taches.length; i++) if (taches[i].ms >= 0 && taches[i].ms <= 400) { const f = taches[i].f; taches[i].ms = -1; f(); } };
  return { R, W, emettre, vider0, fabImg, toasts, crees, avancer: ms => { t += ms; } };
}

const GESTES = [
  ['ocean:fav', { id: 'x', favori: true }, 'content'],
  ['ocean:tampon', { id: 'x', pays: 'PT', nouveauPays: true }, 'content'],
  ['ocean:lecon-finie', { id: 'securite' }, 'content'],
  ['ocean:retour-envoye', {}, 'salut'],
  ['ocean:recherche-vide', {}, 'reflechit'],
  ['ocean:fiche', { id: 'nazare' }, 'inquiet']
];

test('au moins cinq gestes font réagir Poulpy, sans aucun clip (repli CSS sur le bouton flottant)', () => {
  const w = monde({ fab: true });
  let n = 0;
  for (const [ev, detail, nom] of GESTES) {
    w.avancer(5000);
    w.emettre(ev, detail);
    w.vider0();
    if (w.fabImg.ajouts.includes('ob-reagit--' + nom)) n++;
    w.fabImg.ajouts.length = 0;
  }
  assert.ok(n >= 5, 'réactions vues : ' + n);
  /* voyage : le premier voyage de la session réagit (app.js envoie le nombre d'avant), une étape ajoutée aussi,
     une suppression jamais. */
  w.avancer(5000); w.emettre('ocean:voyage', { nombre: 1, avant: 0, etape: false }); assert.ok(w.fabImg.ajouts.includes('ob-reagit--content'), 'premier voyage');
  w.fabImg.ajouts.length = 0;
  w.avancer(5000); w.emettre('ocean:voyage', { nombre: 1, avant: 1, etape: true }); assert.ok(w.fabImg.ajouts.includes('ob-reagit--content'), 'étape ajoutée');
  w.fabImg.ajouts.length = 0;
  w.avancer(5000); w.emettre('ocean:voyage', { nombre: 0, avant: 1, etape: false }); assert.equal(w.fabImg.ajouts.length, 0, 'suppression : rien');
  w.avancer(5000); w.emettre('ocean:voyage', { nombre: 2 }); assert.ok(w.fabImg.ajouts.includes('ob-reagit--content'), 'sans « avant » : comparé au dernier relevé');
  /* Forme du moteur M2 (trips.js) : « cree » réagit ; « supprime », « archive » et une frappe sans étape gagnée, jamais. */
  w.fabImg.ajouts.length = 0;
  w.avancer(5000); w.emettre('ocean:voyage', { raison: 'cree', id: 't9', nombre: 3 }); assert.ok(w.fabImg.ajouts.includes('ob-reagit--content'), 'voyage créé (M2)');
  for (const raison of ['supprime', 'archive', 'modifie']) { w.fabImg.ajouts.length = 0; w.avancer(5000); w.emettre('ocean:voyage', { raison, id: 't9', nombre: 2 }); assert.equal(w.fabImg.ajouts.length, 0, raison + ' : rien'); }
  const src = read('poulpy.js');
  assert.doesNotMatch(src, /['"`]assets\/poulpy\/anim\//, 'aucun clip demandé');
  assert.doesNotMatch(src, /<video|\.webm|\.mp4/, 'aucun clip vidéo');
  for (const nom of ['content', 'inquiet', 'salut', 'reflechit']) assert.match(read('poulpy-adulte.css'), new RegExp('\\.ob-reagit--' + nom + '\\{animation:'), 'repli CSS ' + nom);
});

test('une réaction à la fois : pas plus d’une toutes les 4 s, pas de file', () => {
  const w = monde();
  w.avancer(5000);
  assert.ok(w.R.react('content'));
  assert.equal(w.R.react('salut'), null, 'trop tôt');
  w.avancer(3999); assert.equal(w.R.react('salut'), null);
  w.avancer(2); assert.ok(w.R.react('salut'));
  assert.equal(w.R.react('inconnu'), null);
});

test('une fiche à danger 3 ou 4 : inquiet une seule fois par fiche ; une fiche calme : rien', () => {
  const w = monde();
  w.avancer(5000); w.emettre('ocean:fiche', { id: 'calme' }); w.vider0();
  assert.equal(w.fabImg.ajouts.length, 0);
  w.emettre('ocean:fiche', { id: 'nazare' }); w.vider0();
  assert.ok(w.fabImg.ajouts.includes('ob-reagit--inquiet'));
  w.fabImg.ajouts.length = 0; w.avancer(5000);
  w.emettre('ocean:fiche', { id: 'nazare' }); w.vider0();
  assert.equal(w.fabImg.ajouts.length, 0, 'déjà vue');
});

test('sans bouton flottant : mini-Poulpy depuis le cœur de la barre de fiche, sinon un toast à médaillon Poulpy', () => {
  const a = monde({ fab: false, coeur: true });
  a.avancer(5000);
  assert.equal(a.R.react('content').ancre, 'coeur');
  assert.ok(a.crees.some(x => x._html && x._html.includes('voyageur-160.webp')), 'mini-Poulpy de 40 px');
  const b = monde({ fab: false });
  b.avancer(5000);
  assert.equal(b.R.react('content', { texte: 'Enregistré' }).ancre, 'toast');
  assert.deepEqual(JSON.parse(JSON.stringify(b.toasts)), [{ texte: 'Enregistré', poulpy: 'content' }]);
  b.avancer(5000);
  assert.equal(b.R.react('salut').ancre, 'aucune', 'sans texte, pas de toast vide');
});

test('« réduire les animations » : aucun mouvement de Poulpy', () => {
  const w = monde({ reduit: true });
  w.avancer(5000);
  assert.equal(w.R.react('content').ancre, 'aucune');
  assert.equal(w.fabImg.ajouts.length, 0);
});

test('aucun double Poulpy', () => {
  const html = read('index.html');
  assert.equal((html.match(/class="tab-poulpy[^"]*"/g) || []).length, 1, 'un seul bouton flottant');
  assert.match(html, /id="poulpyFab"[^>]*\bhidden\b/, 'l’ancien bouton reste caché');
  assert.doesNotMatch(html.slice(html.indexOf('class="tab-poulpy'), html.indexOf('</button>', html.indexOf('class="tab-poulpy'))), /<i><\/i>|pastille|ob-poulpy__dot/, 'plus de pastille verte');
  const kit = read('ob-kit.js');
  assert.match(kit, /ob-horsligne--sans-poulpy', !seul/, 'la pilule n’a pas de Poulpy quand le bouton flottant est visible');
  assert.match(read('app-shell.css'), /html\.ob-chat-ouvert \.tab-poulpy\{opacity:0/, 'bouton caché pendant la discussion');
  assert.match(read('app-shell.css'), /\[data-screen=detail\][^{]*\.tab-poulpy/, 'caché sur la fiche (la barre basse a son mini-Poulpy)');
  const r = fnSource(read('poulpy.js'), 'poulpyReactions');
  assert.match(r, /present\(\); if \(p\) return \{ type: 'element'/, 'un Poulpy déjà à l’écran réagit lui-même');
  assert.match(r, /ob-poulpy-fab--cache/, 'le bouton se cache quand un Poulpy d’écran est visible');
});

test('Voyages : l\'illustration vide et « Le conseil de Poulpy » cachent le bouton flottant (jamais deux Poulpy, § 6.1)', () => {
  const p = fs.readFileSync(require('node:path').join(__dirname, '..', 'poulpy.js'), 'utf8');
  const sel = p.match(/const PRESENT = '([^']+)'/);
  assert.ok(sel, 'sélecteur PRESENT de poulpy.js');
  for (const s of ['[data-ob-poulpy-present]', '.tv-empty-art img', '.trip-tip img']) assert.ok(sel[1].split(',').includes(s), s);
  assert.match(p, /querySelectorAll\(PRESENT\)/); assert.match(p, /n\.matches\(PRESENT\)/);
  const trips = fs.readFileSync(require('node:path').join(__dirname, '..', 'trips.js'), 'utf8');
  assert.match(trips, /K\.vide\(\{scene:'vide-voyages'/, 'trips.js : état vide du kit (son Poulpy porte data-ob-poulpy-present)');
  assert.match(trips, /<div class="trip-tip"><img /, 'trips.js : image du conseil de Poulpy');
});
