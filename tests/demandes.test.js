/* Chef d’orchestre des sollicitations (demandes.js) : jamais dans les 7 premiers jours ni avant 4 jours d’usage,
   une demande par jour au plus, question rapide une seule fois, « Pas maintenant » définitif, note App Store au plus
   tous les 120 jours et jamais le jour d’un avis, sans lien avec la note donnée dans l’avis. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const D = require('../demandes.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function store() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; }
function clock(y, mo, d, h = 10) { let t = new Date(y, mo - 1, d, h).getTime(); return { now: () => t, days(n) { t += n * 86400000; }, hours(n) { t += n * 3600000; } }; }

test('rien dans les 7 premiers jours, quel que soit l’usage', () => {
  const s = store(), c = clock(2026, 12, 2), d = D.create({ storage: s, now: c.now });
  d.jourDUsage();
  for (let i = 0; i < 6; i++) { c.days(1); d.jourDUsage(); assert.equal(d.peutDemander('question'), false, 'jour ' + (i + 1)); assert.equal(d.peutDemander('note'), false); }
  c.days(1); d.jourDUsage();
  assert.equal(d.peutDemander('question'), true, 'jour 7, 8 jours d’usage');
  assert.equal(d.etat().debut, '2026-12-02');
});

test('question rapide : seulement après 4 jours d’usage différents (plusieurs ouvertures le même jour comptent pour un)', () => {
  const s = store(), c = clock(2026, 12, 2), d = D.create({ storage: s, now: c.now });
  d.jourDUsage(); c.hours(2); d.jourDUsage(); c.hours(2); d.jourDUsage();
  assert.equal(d.etat().jours, 1);
  c.days(10); d.jourDUsage(); c.days(1); d.jourDUsage();
  assert.equal(d.etat().jours, 3); assert.equal(d.peutDemander('question'), false, '3 jours d’usage');
  c.days(1); d.jourDUsage();
  assert.equal(d.peutDemander('question'), true);
});

test('une seule question dans la vie de l’app ; « Pas maintenant » vaut pour toujours', () => {
  const s = store(), c = clock(2026, 12, 1), d = D.create({ storage: s, now: c.now });
  for (let i = 0; i < 10; i++) { d.jourDUsage(); c.days(1); }
  assert.equal(d.peutDemander('question'), true);
  d.noter('question');
  assert.equal(d.etat().question, 'montree');
  d.questionRepondue('refusee');
  for (let i = 0; i < 400; i += 30) { c.days(30); d.jourDUsage(); assert.equal(d.peutDemander('question'), false); }
  const s2 = store(), d2 = D.create({ storage: s2, now: c.now });
  s2.setItem(D.KEY, JSON.stringify({ debut: '2020-01-01', jours: 50, question: 'envoyee' }));
  assert.equal(d2.peutDemander('question'), false, 'déjà répondue');
});

test('une demande par jour au plus, toutes sortes confondues (fenêtre Nouveautés comprise)', () => {
  const s = store(), c = clock(2026, 12, 1), d = D.create({ storage: s, now: c.now });
  for (let i = 0; i < 10; i++) { d.jourDUsage(); c.days(1); }
  d.noter('nouveautes');
  assert.equal(d.peutDemander('question'), false); assert.equal(d.peutDemander('note'), false);
  c.days(1);
  assert.equal(d.peutDemander('question'), true); assert.equal(d.peutDemander('note'), true);
  d.noter('note');
  assert.equal(d.peutDemander('question'), false, 'pas de question le jour de la note');
});

test('note App Store : au plus tous les 120 jours ; jamais le jour où un avis vient d’être envoyé', () => {
  const s = store(), c = clock(2026, 12, 1), d = D.create({ storage: s, now: c.now });
  for (let i = 0; i < 10; i++) { d.jourDUsage(); c.days(1); }
  assert.equal(d.peutDemander('note'), true);
  d.noter('note');
  c.days(119); assert.equal(d.peutDemander('note'), false);
  c.days(1); assert.equal(d.peutDemander('note'), true);
  d.avisEnvoye();
  assert.equal(d.peutDemander('note'), false, 'jour de l’avis');
  c.days(1); assert.equal(d.peutDemander('note'), true);
});

test('la note App Store ne dépend jamais de la note donnée dans l’avis (aucune donnée de l’avis n’est lue)', () => {
  const src = read('demandes.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(src, /OceanAvisModel|payload|\.genre|choix|texte/, 'demandes.js ne lit rien de l’avis');
  assert.match(read('avis.js'), /window\.OceanDemandes\?\.avisEnvoye\?\.\(\)/);
  assert.doesNotMatch(read('avis.js'), /avisEnvoye\?\.\([^)]/, 'avisEnvoye() ne reçoit aucune donnée');
  assert.match(read('avis.js'), /window\.OceanNoteApp\?\.avisEnvoye\?\.\(\)/, 'la part native est prévenue, sans la note');
  /* Ni lien de note dans la feuille d’avis ni dans le Merci. */
  assert.doesNotMatch(read('avis.js'), /data-ob-link="review"|write-review/);
});

test('état illisible ou horloge reculée : prudence, rien n’est demandé', () => {
  const s = store(), c = clock(2026, 12, 10), d = D.create({ storage: s, now: c.now });
  s.setItem(D.KEY, '{pas du json');
  assert.equal(d.peutDemander('note'), false, 'pas de date de départ');
  d.jourDUsage();
  assert.equal(d.etat().debut, '2026-12-10');
  c.days(-30); assert.equal(d.peutDemander('note'), false);
  assert.equal(D.daysBetween('2026-03-28', '2026-03-30'), 2, 'changement d’heure ignoré');
});

test('dans l’app : la question attend un retour de fiche vers Explorer, sans fenêtre ouverte ; clé effacée par privacy.js', () => {
  const src = read('demandes.js');
  assert.match(src, /if \(to !== 'spots' \|\| from !== 'detail'\) return;/);
  assert.match(src, /if \(!A \|\| !A\.peutEnvoyer \|\| !A\.peutEnvoyer\(\) \|\| busy\(\) \|\| !D\.peutDemander\('question'\)\) return;\s*(?:\/\*[\s\S]*?\*\/\s*)?if \(root\.navigator && root\.navigator\.onLine === false\) return;\s*D\.noter\('question'\);\s*A\.question\(\);/);
  assert.match(src, /}, 2000\);/);
  assert.match(read('privacy.js'), /'ob_demandes_v1','ob_note_app_v1'\]\.includes\(key\)/);
  assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\//g, ''), /fetch\(|XMLHttpRequest|sendBeacon/, 'aucun envoi réseau');
  /* Ordre des scripts : demandes.js avant avis.js, app-shell.js (fenêtre Nouveautés) après. */
  const html = read('index.html'), at = f => html.indexOf(`<script src="${f}`);
  assert.ok(at('avis-model.js') < at('avis.js') && at('demandes.js') < at('app-shell.js') && at('nouveautes.js') < at('community.js'));
});

test('question reportée après un envoi qui n’a pas pu réussir : pas le même jour, de nouveau le lendemain ; « Pas maintenant » reste définitif', () => {
  const s = store(), c = clock(2026, 12, 1), d = D.create({ storage: s, now: c.now });
  for (let i = 0; i < 10; i++) { d.jourDUsage(); c.days(1); }
  assert.equal(d.peutDemander('question'), true);
  d.noter('question');
  d.questionReportee();
  assert.equal(d.etat().question, null, 'la question n’est ni refusée ni répondue');
  assert.equal(d.peutDemander('question'), false, 'même jour : une demande par jour au plus');
  assert.equal(d.peutDemander('note'), false);
  c.days(1);
  assert.equal(d.peutDemander('question'), true, 'le lendemain, elle peut revenir');
  /* Une réponse envoyée ou un refus ne sont jamais défaits par questionReportee. */
  d.noter('question'); d.questionRepondue('refusee'); d.questionReportee();
  assert.equal(d.etat().question, 'refusee');
  for (let i = 0; i < 5; i++) { c.days(30); assert.equal(d.peutDemander('question'), false); }
  const s2 = store(), d2 = D.create({ storage: s2, now: c.now });
  s2.setItem(D.KEY, JSON.stringify({ debut: '2020-01-01', jours: 50, question: 'envoyee' }));
  d2.questionReportee();
  assert.equal(d2.etat().question, 'envoyee');
});

/* demandes.js dans un faux navigateur : retour d’une fiche vers Explorer, minuterie de 2 s exécutée à la main. */
function appDemandes({ onLine }) {
  const m = new Map([[D.KEY, JSON.stringify({ debut: '2020-01-01', jours: 10 })]]);
  const listeners = {}, timers = [], asked = [];
  const document = {
    hidden: false, body: { dataset: { screen: 'detail' } },
    documentElement: { classList: { contains: () => false } },
    getElementById: () => null, querySelector: () => null, addEventListener() {}
  };
  const window = {
    document, navigator: { onLine },
    localStorage: { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) },
    addEventListener: (t, f) => { listeners[t] = f; },
    OceanAvis: { peutEnvoyer: () => true, question: () => { asked.push(1); return true; } }
  };
  const ctx = { window, document, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, getComputedStyle: () => ({ display: 'none' }), Date, JSON, Number, String, Array };
  vm.createContext(ctx); vm.runInContext(read('demandes.js'), ctx);
  return {
    back() { document.body.dataset.screen = 'spots'; listeners['ocean:navigate']({ detail: 'detail' }); listeners['ocean:navigate']({ detail: 'spots' }); timers.splice(0).forEach(f => f()); },
    asked, etat: () => window.OceanDemandes.etat()
  };
}
test('hors connexion, la question rapide n’est ni posée ni comptée ; en ligne, elle l’est', () => {
  const off = appDemandes({ onLine: false });
  off.back();
  assert.equal(off.asked.length, 0, 'pas de question hors connexion');
  assert.equal(off.etat().question, null);
  assert.equal(off.etat().derniere, null, 'aucune demande comptée ce jour-là');
  const on = appDemandes({ onLine: true });
  on.back();
  assert.equal(on.asked.length, 1);
  assert.equal(on.etat().question, 'montree');
});

test('avis.js : un échec d’envoi de la question la reporte, seul un vrai « Pas maintenant » la refuse', () => {
  const js = read('avis.js');
  assert.match(js, /if\(draft&&draft\.question&&!draft\.done&&!quick\)\{\s*if\(draft\.echec\)window\.OceanDemandes\?\.questionReportee\?\.\(\);\s*else window\.OceanDemandes\?\.questionRepondue\?\.\('refusee'\);/);
  assert.match(js, /onFail:out=>\{if\(draft&&draft\.question\)draft\.echec=out;\}/);
  assert.match(js, /alertBox\(form,out\);\s*onFail\?\.\(out\);/);
});
