/* Écran « Parle-nous » (community.js), fenêtre Nouveautés (app-shell.js, nouveautes.js), Profil et Réglages
   (index.html), feuille d’avis (avis.js) : plan « Avis et communauté », phases 0 et 1 côté app. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const html = read('index.html'), shell = read('app-shell.js');

/* community.js dans un DOM minimal : un hôte #communityContent, une fiche #dPages, le catalogue. */
function parleNous({ ios = false, native = false } = {}) {
  const host = { innerHTML: '', querySelector: () => null };
  const pages = { children: [], append(el) { this.children.push(el); } };
  const els = { '#communityContent': host, '#dPages': pages };
  const calls = { fetch: 0, listeners: {} };
  const document = {
    documentElement: { lang: 'fr' },
    querySelector: s => s === '#spotFeedback' ? pages.children.find(c => c.id === 'spotFeedback') || null : els[s] || null,
    createElement: () => ({ id: '', className: '', innerHTML: '', style: {}, dataset: {}, get firstChild() { return this.innerHTML ? {} : null; } }),
    addEventListener: (t, f) => { calls.listeners['doc:' + t] = f; }
  };
  const window = {
    OceanSocial: { apply() {}, mailto: () => 'mailto:oceanbuddy.contact@gmail.com' },
    OceanNouveautes: require('../nouveautes.js'),
    OceanMobile: native ? { native: true } : undefined,
    Capacitor: ios ? { getPlatform: () => 'ios' } : undefined,
    addEventListener: (t, f) => { calls.listeners['win:' + t] = f; }
  };
  const ctx = { window, document, SPOTS: [{ id: 'hossegor', name: 'Hossegor — La Gravière' }, { id: 'custom-crique-1', name: 'Crique', custom: true }],
    fetch: () => { calls.fetch++; return Promise.reject(Error('réseau interdit')); }, Date, console };
  vm.createContext(ctx); vm.runInContext(read('community.js'), ctx);
  return { window, host, pages, calls };
}

test('Parle-nous : affiché sans aucun appel réseau, avec ses blocs dans l’ordre', () => {
  const p = parleNous();
  assert.equal(p.calls.fetch, 0);
  const h = p.host.innerHTML, at = s => { const i = h.indexOf(s); assert.ok(i >= 0, s); return i; };
  const order = ['<h1 tabindex="-1">Parle-nous</h1>', '<p>Nouveautés et avis</p>', 'Ocean Buddy grandit avec toi', 'Thomas, créateur d’Ocean Buddy', 'Quoi de neuf',
    'data-avis-open="commu">Donne ton avis', 'data-ob-link="message"', 'Par e-mail', 'La commu sur Instagram', 'data-ob-link="instagram"', 'Confidentialité'].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(h, /Je lis chaque message, et c’est avec eux que je choisis les prochaines nouveautés\./, 'carte d’ouverture signée Thomas');
  assert.equal((h.match(/<li>/g) || []).length, 3, 'les 3 dernières nouveautés');
  assert.match(h, /data-pn-news aria-expanded="false">Tout voir</);
  assert.equal(typeof p.window.OceanCommunity.render, 'function');
  for (const k of ['render', 'mountSpot', 'refresh', 'checkService']) assert.equal(typeof p.window.OceanCommunity[k], 'function', k);
  assert.doesNotMatch(noComments(read('community.js')), /fetch\(|supabase|OCEAN_COMMUNITY_CONFIG|localStorage/i);
});

test('note App Store : dans l’app iPhone seulement, jamais sur le site', () => {
  assert.doesNotMatch(parleNous().host.innerHTML, /App Store|data-ob-link="review"/);
  assert.doesNotMatch(parleNous({ ios: true }).host.innerHTML, /data-ob-link="review"/, 'site ouvert dans Safari sur iPhone');
  const app = parleNous({ ios: true, native: true }).host.innerHTML;
  assert.match(app, /Une note sur l’App Store/);
  assert.match(app, /Ta note aide d’autres voyageurs à trouver l’app\./);
  assert.match(app, /data-ob-link="review">[\s\S]*Noter sur l’App Store/);
});

test('page « Le coin » : une ligne pour signaler une info, jamais sur un spot personnel', () => {
  const p = parleNous();
  p.window.OceanCommunity.mountSpot('hossegor');
  const box = p.pages.children[0];
  assert.equal(box.id, 'spotFeedback');
  assert.match(box.innerHTML, /Une info fausse ou qui manque sur ce spot \? <button type="button" class="pn-spot-btn" data-avis-open="spot" data-avis-spot="hossegor">Dis-le-nous\.<\/button>/);
  p.window.OceanCommunity.mountSpot('custom-crique-1');
  assert.equal(box.style.display, 'none'); assert.equal(box.innerHTML, '');
  /* fiche.css ne montre #spotFeedback que dans la page « Le coin ». */
  assert.match(read('fiche.css'), /#detail:not\(\[data-page="infos"\]\) #dPages>#spotFeedback\{display:none!important\}/);
});

test('Profil : Réglages, Donne ton avis, Parle-nous, Aide (plan § 5.1 : la ligne Instagram de la phase 0 devient Parle-nous)', () => {
  const list = html.slice(html.indexOf('<div class="pv-list">'), html.indexOf('</div>', html.indexOf('<div class="pv-list">')));
  assert.deepEqual([...list.matchAll(/id="(pv\w+)"/g)].map(m => m[1]), ['pvSettings', 'pvAvis', 'pvParle', 'pvHelp']);
  assert.match(list, /id="pvAvis" data-avis-open="profil">/);
  assert.match(list, /id="pvParle" onclick="go\('community'\)">[\s\S]*?<b data-i18n>Parle-nous<\/b>/);
  assert.doesNotMatch(list, /data-ob-link="instagram"|pvInsta/, 'Instagram reste dans Parle-nous et les Réglages');
  assert.doesNotMatch(read('avis.css'), /pv-row-t/);
});

test('Réglages, « À propos » : Instagram, Donner mon avis, et « Noter sur l’App Store » caché hors de l’app iPhone', () => {
  const about = html.slice(html.indexOf('id="setGrpAbout"'), html.indexOf('</section>', html.indexOf('id="setGrpAbout"')));
  assert.ok(about.indexOf('Confidentialité') < about.indexOf('class="set-links"'), 'après « Confidentialité, Assistance »');
  assert.match(about, /<a data-ob-link="instagram"[^>]*>Instagram<small data-ob-handle/);
  assert.match(about, /<button type="button" data-avis-open="reglages">Donner mon avis<\/button>/);
  assert.match(about, /<a id="setRate" data-ob-link="review"[^>]*hidden>Noter sur l’App Store<\/a>/);
  assert.match(read('avis.js'), /if\(rate&&native\(\)&&window\.Capacitor\?\.getPlatform\?\.\(\)==='ios'\)rate\.hidden=false;/);
});

test('libellés : « Parle-nous » remplace « Communauté » et « Social » ; sur téléphone, écran rattaché au Profil', () => {
  assert.match(html, /<button class="n-community" data-s="community" onclick="go\('community'\)">Parle-nous<\/button>/);
  assert.match(html, /<section class="screen" id="community" aria-label="Parle-nous">/);
  assert.match(read('design.js'), /community:'Parle-nous',profile:'Profil',trips/);
  assert.doesNotMatch(read('design.js'), /'Social'|community:'Communauté'/);
  assert.match(read('navigation.js'), /community:'Parle-nous'/);
  assert.doesNotMatch(read('navigation.js'), /'Communauté'|'la communauté'/);
  assert.doesNotMatch(noComments(shell.slice(shell.indexOf('const LARGE={'), shell.indexOf('function largeTitles()'))), /community/, 'en-tête propre, sans sur-titre en capitales');
  assert.match(read('ui-nav.js'), /if\(phoneSub&&phoneSub\.matches\)SUB\.community=1;else delete SUB\.community;/);
  assert.match(read('app.js'), /function tabOf\(s\)\{return TAB_PARENT\[s\]\|\|\(s==='community'&&typeof window\.matchMedia==='function'&&window\.matchMedia\(COMMUNITY_PHONE\)\.matches\?'profile':s\);\}/);
});

/* ---------- Fenêtre Nouveautés ---------- */
test('Nouveautés : une fois pour qui avait 1.3, jamais pour une nouvelle installation, rien sur le réseau', () => {
  const N = require('../nouveautes.js');
  assert.equal(N.VERSION, '1.6');
  assert.deepEqual(N.fenetre().map(n => n.titre), ['Des fiches en pages', 'Le guide des 118 pays', 'Des saisons plus justes']);
  for (const n of N.liste()) { assert.match(n.date, /^2026-\d{2}-\d{2}$/); assert.ok(n.titre && n.ligne); }
  assert.deepEqual([...N.liste()].map(n => n.date), [...N.liste()].map(n => n.date).sort().reverse(), 'la plus récente d’abord');
  const fn = shell.slice(shell.indexOf("const NEWS_KEY='oceanbuddy_news_seen'"), shell.indexOf('/* Barre d’état de l’app iOS'));
  assert.match(fn, /NEWS_V=window\.OceanNouveautes\?\.VERSION\|\|'1\.6'/);
  assert.match(fn, /if\(typeof returning!=='undefined'&&!returning&&store\.get\(NEWS_KEY,''\)!==NEWS_V\)store\.set\(NEWS_KEY,NEWS_V\);/, 'nouvelle installation : marquée vue d’office');
  assert.match(fn, /if\(!force&&store\.get\(NEWS_KEY,''\)===NEWS_V\)return;/, 'une seule fois par version');
  assert.match(fn, /window\.OceanDemandes\?\.noter\?\.\('nouveautes'\)/, 'compte comme la demande du jour');
  assert.match(fn, /<button type="button" class="as-news-avis">Donner mon avis<\/button>/);
  assert.match(fn, /window\.OceanAvis\?\.open\?\.\(\{ecran:'nouveautes'\}\)/);
  assert.match(fn, /<p class="as-news-insta">Les nouveautés arrivent aussi sur Instagram : <a data-ob-link="instagram"/);
  assert.ok(fn.indexOf('as-news-insta') > fn.indexOf('as-news-later'), 'Instagram tout en bas');
  assert.doesNotMatch(fn, /review|App Store|write-review/, 'jamais de bouton de note dans une fenêtre qui s’ouvre seule');
  assert.doesNotMatch(fn, /fetch\(|XMLHttpRequest/);
  /* Toujours lancée après la levée du rideau. */
  assert.match(shell, /if\(window\.OceanBoot\)OceanBoot\.after\(\(\)=>setTimeout\(\(\)=>news\(false\),1200\)\);/);
  /* Le retour du téléphone ferme d’abord la feuille d’avis. */
  assert.match(shell, /if\(window\.OceanAvis\?\.isOpen\?\.\(\)\)\{window\.OceanAvis\.close\(\);return true;\}/);
});

/* ---------- Feuille d’avis : où elle peut partir ---------- */
function avisEnv({ host = 'oceanbuddy.app', protocol = 'https:', search = '', mobile } = {}) {
  const session = new Map();
  const ctx = {
    window: { OceanAvisModel: require('../avis-model.js'), OceanSocial: require('../social-links.js'), OceanMobile: mobile },
    document: { addEventListener() {}, getElementById: () => null, body: { classList: { contains: () => false } } },
    location: { hostname: host, protocol, search },
    sessionStorage: { getItem: k => session.get(k) ?? null, setItem: (k, v) => session.set(k, v) },
    console
  };
  vm.createContext(ctx); vm.runInContext(read('avis.js'), ctx);
  return ctx.window.OceanAvis;
}
test('formulaire seulement là où le Worker l’accepte : oceanbuddy.app, l’app (postAvis), l’essai local ; sinon e-mail et Instagram', () => {
  assert.equal(avisEnv().peutEnvoyer(), true);
  assert.equal(avisEnv({ host: 'ocean-buddy.pages.dev' }).peutEnvoyer(), false);
  assert.equal(avisEnv({ host: 'thomasbrebion59-bot.github.io' }).peutEnvoyer(), false);
  assert.equal(avisEnv({ host: 'oceanbuddy.app', protocol: 'http:' }).peutEnvoyer(), false);
  assert.equal(avisEnv({ host: '127.0.0.1', protocol: 'http:' }).peutEnvoyer(), false);
  assert.equal(avisEnv({ host: '127.0.0.1', protocol: 'http:', search: '?avis=essai' }).peutEnvoyer(), true);
  assert.equal(avisEnv({ host: 'localhost', protocol: 'capacitor:', mobile: { native: true, postAvis: async () => ({ status: 202 }) } }).peutEnvoyer(), true);
  assert.equal(avisEnv({ host: 'localhost', protocol: 'capacitor:', mobile: { native: true } }).peutEnvoyer(), false, 'ancien native.js sans postAvis');
});

test('feuille d’avis : en-tête X-OB-CSRF sur le site, champ piège, attente de 2 s, erreurs visibles avec l’adresse de repli', () => {
  const js = read('avis.js');
  assert.match(js, /headers:\{'Content-Type':'application\/json','X-OB-CSRF':'1'\}/);
  assert.match(js, /fetch\('\/api\/v1\/avis',opts\)/, 'même origine');
  assert.match(js, /<div class="avis-pot" aria-hidden="true"><label>Site web<input name="site" type="text" tabindex="-1" autocomplete="off"><\/label><\/div>/);
  assert.match(js, /if\(spent<2100\)await new Promise\(r=>setTimeout\(r,2100-spent\)\);/);
  assert.match(js, /reseau:'Pas de réseau\. Ton message reste ici : renvoie-le quand tu as du réseau\.'/);
  assert.match(js, /trop_vite:'Tu nous as déjà écrit plusieurs fois\. Réessaie dans un moment\.'/);
  assert.match(js, /echec:'Le message n’est pas parti\. Réessaie plus tard ou écris-nous par e-mail :'/);
  assert.match(js, /const mail=kind==='reseau'\?'':`<a class="avis-mail" href="\$\{esc\(S\.mailto/);
  assert.match(js, /Il sert seulement à te répondre\. Si tu as moins de 15 ans, laisse l’e-mail vide\./);
  assert.match(js, /Avec ton message partent la version de l’app, ta langue et l’écran d’où tu écris\./);
  assert.match(js, /<p>Ton message est bien arrivé\. Je le lis, promis\.<\/p>\s*\$\{withEmail\?'<p>Je te réponds par e-mail dans la semaine\.<\/p>':''\}\s*<p class="avis-sign">Thomas<\/p>\s*<a class="avis-btn" data-ob-link="instagram">Suis-nous sur Instagram<\/a>/);
  assert.doesNotMatch(noComments(js), /localStorage|indexedDB/, 'aucune file d’attente ni stockage du texte');
  assert.doesNotMatch(js, /type="checkbox"/, 'pas de case d’âge');
  /* CSS : jetons seulement, fichier lié dans la page. */
  assert.ok(read('avis.css').startsWith('/* @creme-tokens */'));
  assert.match(html, /<link rel="stylesheet" href="avis\.css(\?v=\w+)?">\n<link rel="stylesheet" href="fiche\.css/);
});

/* ---------- Feuille d’avis : clavier ---------- */
/* avis.js dans un DOM factice : on garde le HTML de chaque feuille ouverte (formulaire, question rapide). */
function sheets() {
  const html = [];
  const stub = () => ({ value: '', textContent: '', dataset: {}, style: {}, hidden: false, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener() {}, setAttribute() {}, getAttribute: () => null, toggleAttribute() {}, focus() {}, remove() {}, append() {},
    querySelector: () => stub(), querySelectorAll: () => [], closest: () => null, scrollIntoView() {} });
  const document = {
    addEventListener() {}, getElementById: () => null, activeElement: null,
    body: { classList: { contains: () => false }, append() {} },
    createElement: () => { const el = stub(); Object.defineProperty(el, 'innerHTML', { set(v) { html.push(v); }, get() { return ''; } }); return el; }
  };
  const ctx = {
    window: { OceanAvisModel: require('../avis-model.js'), OceanSocial: require('../social-links.js') },
    document, location: { hostname: 'oceanbuddy.app', protocol: 'https:', search: '' },
    crypto: { getRandomValues: a => a.fill(7) }, requestAnimationFrame: f => f(), setTimeout: () => 0, matchMedia: () => ({ matches: false }), console
  };
  ctx.window.matchMedia = ctx.matchMedia;
  vm.createContext(ctx); vm.runInContext(read('avis.js'), ctx);
  return { A: ctx.window.OceanAvis, html };
}
const groups = h => [...h.matchAll(/role="radiogroup"[^>]*>([\s\S]*?)<\/div>/g)].map(m => m[1]);
test('clavier : dans chaque groupe de choix, une option et une seule est atteinte par Tab (la cochée, sinon la première)', () => {
  const { A, html } = sheets();
  A.open({ ecran: 'profil' });
  A.question();
  assert.equal(html.length, 2);
  const all = html.flatMap(groups);
  assert.equal(all.length, 3, 'vagues, puces, réponses de la question');
  for (const g of all) {
    const radios = [...g.matchAll(/<button type="button" role="radio"[^>]*>/g)].map(m => m[0]);
    assert.ok(radios.length >= 5);
    assert.equal(radios.filter(r => /tabindex="0"/.test(r)).length, 1, 'une seule option tabulable');
    assert.match(radios[0], /tabindex="0"/, 'rien de coché : la première');
  }
  /* La question rapide informe comme le formulaire : ce qui part, et le lien Confidentialité. */
  assert.match(html[1], /<p class="avis-fine">Avec ton message partent la version de l’app, ta langue et l’écran d’où tu écris\. <a href="privacy\.html" target="_blank" rel="noopener">Confidentialité<\/a><\/p>\s*<div class="avis-alert" hidden><\/div>\s*<button type="submit" class="avis-send">Envoyer<\/button>/);
  /* Le piège à Tab ne compte pas les options sorties de l’ordre de tabulation. */
  assert.match(read('avis.js'), /\$\$\('button:not\(\[disabled\]\):not\(\[tabindex="-1"\]\),a\[href\]/);
});
