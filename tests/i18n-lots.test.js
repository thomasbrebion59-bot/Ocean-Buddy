/* Chaînes des lots (DIRECTION.md § 9.1, « Langues ») : format calé sur scripts/i18n-build.cjs, contrôle « toute chaîne
   française d'un lot a ses deux traductions » et « un titre balisé garde un seul groupe *…* », fusion dans les
   dictionnaires compilés. Les essais de compilation tournent sur une copie minimale dans un dossier temporaire. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const L = require('../scripts/i18n-lots.cjs');
const ROOT = path.join(__dirname, '..');

function copie(lots) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-i18n-lots-'));
  fs.mkdirSync(path.join(d, 'scripts'));
  fs.mkdirSync(path.join(d, 'locales', 'source'), { recursive: true });
  fs.mkdirSync(path.join(d, 'locales', 'translations'), { recursive: true });
  for (const f of ['i18n-build.cjs', 'i18n-lots.cjs']) fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(d, 'scripts', f));
  fs.writeFileSync(path.join(d, 'i18n.js'), 'var V=/*VERSIONS*/{}/*/VERSIONS*/;\n');
  const w = (rel, v) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), JSON.stringify(v)); };
  w('locales/source/fr.json', ['Bonjour', 'Voyages']);
  w('locales/translations/en.json', { Bonjour: 'Hello', Voyages: 'Trips' });
  w('locales/translations/es.json', { Bonjour: 'Hola', Voyages: 'Viajes' });
  for (const [lot, { fr, en, es }] of Object.entries(lots)) {
    w(`locales/source/lot-${lot}.json`, fr);
    if (en) w(`locales/translations/lot-${lot}/en.json`, en);
    if (es) w(`locales/translations/lot-${lot}/es.json`, es);
  }
  return d;
}
const build = d => spawnSync(process.execPath, [path.join(d, 'scripts', 'i18n-build.cjs')], { encoding: 'utf8' });
const dico = (d, l) => { const ctx = {}; new Function('window', fs.readFileSync(path.join(d, 'locales', l + '.js'), 'utf8'))(ctx); return ctx.OB_I18N_DICT; };

const LOT_OK = {
  fr: ['Ceux qui *y étaient*', 'Garder un souvenir'],
  en: { 'Ceux qui *y étaient*': 'Those who *were there*', 'Garder un souvenir': 'Keep a memory' },
  es: { 'Ceux qui *y étaient*': 'Los que *estuvieron allí*', 'Garder un souvenir': 'Guardar un recuerdo' },
};

test('dépôt : les chaînes des lots présentes respectent les règles (aucune erreur), fr.json reste en tête des sources', () => {
  const f = L.fusionner(ROOT);
  assert.deepEqual(f.erreurs, []);
  const fr = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales/source/fr.json'), 'utf8'));
  assert.deepEqual(f.source.slice(0, fr.length), fr);
  for (const { lot } of f.lots) assert.match(lot, /^[A-Za-z0-9]+$/);
});

test('format : un lot complet est fusionné et compilé ; ses fichiers ne sont pas réécrits', () => {
  const d = copie({ F: LOT_OK });
  const avant = fs.readFileSync(path.join(d, 'locales/source/lot-F.json'), 'utf8');
  const r = build(d);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(dico(d, 'en')['Garder un souvenir'], 'Keep a memory');
  assert.equal(dico(d, 'es')['Ceux qui *y étaient*'], 'Los que *estuvieron allí*');
  assert.equal(dico(d, 'en').Bonjour, 'Hello');
  assert.match(fs.readFileSync(path.join(d, 'i18n.js'), 'utf8'), /\/\*VERSIONS\*\/\{"en":"[0-9a-f]{10}","es":"[0-9a-f]{10}"\}/);
  assert.equal(fs.readFileSync(path.join(d, 'locales/source/lot-F.json'), 'utf8'), avant);
  /* Les traductions d'un lot sont dans un sous-dossier : aucune « langue » lot-F n'est compilée. */
  assert.ok(!fs.existsSync(path.join(d, 'locales', 'lot-F.js')));
  fs.rmSync(d, { recursive: true, force: true });
});

test('contrôle : une chaîne française sans ses deux traductions arrête la compilation, rien n’est écrit', () => {
  const d = copie({ G: { fr: ['Nouveau voyage', 'Mes envies'], en: { 'Nouveau voyage': 'New trip', 'Mes envies': 'My wishes' }, es: { 'Nouveau voyage': 'Nuevo viaje' } } });
  const r = build(d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /lot G \(es\) : traduction absente pour « Mes envies »/);
  assert.ok(!fs.existsSync(path.join(d, 'locales', 'en.js')), 'rien n’est compilé');
  fs.rmSync(d, { recursive: true, force: true });
  const sansFichier = L.verifier([{ lot: 'H', fichier: 'locales/source/lot-H.json', fr: ['Passer'], trad: { en: { Passer: 'Skip' }, es: {} } }]);
  assert.deepEqual(sansFichier, ['lot H (es) : traduction absente pour « Passer »']);
});

test('contrôle : un titre balisé garde un seul groupe *…* dans les trois langues', () => {
  const e = L.verifier([{ lot: 'A', fichier: 'x', fr: ['Où veux-tu aller *un jour* ?', 'Deux *groupes* ici *non*'],
    trad: { en: { 'Où veux-tu aller *un jour* ?': 'Where do you want to go *someday*?', 'Deux *groupes* ici *non*': 'Two *groups* here' },
      es: { 'Où veux-tu aller *un jour* ?': '¿Adónde quieres ir algún día?', 'Deux *groupes* ici *non*': 'Dos *grupos* aquí' } } }]);
  assert.ok(e.includes('lot A (es) : le titre balisé « ¿Adónde quieres ir algún día? » doit garder un seul groupe *…*'), e.join('\n'));
  assert.ok(e.includes('lot A (fr) : le titre balisé « Deux *groupes* ici *non* » doit garder un seul groupe *…*'), e.join('\n'));
  assert.equal(e.length, 2, e.join('\n'));
});

test('contrôle : doublon, traduction orpheline, deux traductions pour une même chaîne', () => {
  const lot = (n, fr, en, es) => ({ lot: n, fichier: 'f', fr, trad: { en, es } });
  const e = L.verifier([
    lot('B', ['Recherche', 'Recherche'], { Recherche: 'Search', Vieux: 'Old' }, { Recherche: 'Búsqueda' }),
    lot('D', ['Recherche'], { Recherche: 'Lookup' }, { Recherche: 'Búsqueda' }),
    lot('H', ['Bonjour'], { Bonjour: 'Hi' }, { Bonjour: 'Hola' }),
  ], { en: { Bonjour: 'Hello' }, es: { Bonjour: 'Hola' } });
  assert.ok(e.includes('lot B : chaîne en double dans f'));
  assert.ok(e.includes('lot B (en) : traduction orpheline « Vieux »'));
  assert.ok(e.includes('lots B et D (en) : deux traductions pour « Recherche »'));
  assert.ok(e.includes('lot H (en) : « Bonjour » a déjà une autre traduction dans translations/en.json'));
  assert.ok(!e.some(x => /\(es\)/.test(x)), 'l’espagnol concorde partout');
});

test('contrôle : un fichier de lot mal formé est signalé, jamais ignoré', () => {
  assert.deepEqual(L.verifier([{ lot: 'Z', fichier: 'locales/source/lot-Z.json', fr: { a: 1 }, trad: { en: {}, es: {} } }]),
    ['lot Z : locales/source/lot-Z.json doit être un tableau de chaînes non vides']);
  assert.ok(L.verifier([{ lot: 'Z', fichier: 'f', fr: ['A'], trad: { en: ['A'], es: { A: 'A' } } }]).some(x => x.includes('lot-Z/en.json doit être un objet')));
});

test('extraction : i18n-extract.cjs laisse les chaînes d’un lot dans le fichier de leur lot', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/i18n-extract.cjs'), 'utf8');
  assert.match(src, /\/\^lot-\[A-Za-z0-9\]\+\\\.json\$\//);
  assert.match(src, /for \(const k of LOT_KEYS\) found\.delete\(k\);/);
  const b = fs.readFileSync(path.join(ROOT, 'scripts/i18n-build.cjs'), 'utf8');
  assert.match(b, /require\('\.\/i18n-lots\.cjs'\)\.fusionner\(root\)/);
  assert.match(b, /process\.exit\(1\)/);
  /* Le contrôle seul se lance aussi à la main. */
  assert.match(execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n-lots.cjs')], { encoding: 'utf8' }), /toutes traduites en en et es/);
});
