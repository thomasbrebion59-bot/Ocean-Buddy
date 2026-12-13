/* Noms de pays du catalogue : tous traduits en anglais et en espagnol (13 décembre 2026).
   Sept pays au nom à trait d’union (« Royaume-Uni », « Pays-Bas »…) étaient écartés par le filtre de l’extraction
   (un seul mot à trait d’union ressemble à un identifiant) : la liste d’Explorer et les fiches les écrivaient en
   français pour tout le monde. Ils sont maintenant forcés dans scripts/i18n-extract.cjs (KEEP_KEYS). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const countries = [...new Set(json('data/catalog.json').map(s => s.country).filter(Boolean))];

test('chaque pays du catalogue a une traduction anglaise et espagnole', () => {
  const en = json('locales/translations/en.json'), es = json('locales/translations/es.json');
  assert.ok(countries.length >= 100, 'pays : ' + countries.length);
  assert.deepEqual(countries.filter(c => !en[c]), [], 'anglais');
  assert.deepEqual(countries.filter(c => !es[c]), [], 'espagnol');
});

test('les pays à trait d’union ne restent pas en français', () => {
  const en = json('locales/translations/en.json'), es = json('locales/translations/es.json');
  const hyphen = countries.filter(c => /^[^\s,]+-[^\s,]+$/.test(c));
  assert.ok(hyphen.includes('Royaume-Uni') && hyphen.includes('Pays-Bas'));
  for (const c of hyphen) {
    /* « Guinée-Bissau » s’écrit pareil ailleurs : seule une traduction absente est une erreur, pas une traduction identique. */
    assert.ok(en[c] && es[c], c);
  }
  assert.equal(en['Royaume-Uni'], 'United Kingdom');
  assert.equal(es['Royaume-Uni'], 'Reino Unido');
  assert.equal(en['Pays-Bas'], 'Netherlands');
  /* Compilés dans les dictionnaires servis à l’app. */
  for (const l of ['en', 'es']) assert.ok(fs.readFileSync(path.join(root, 'locales', l + '.js'), 'utf8').includes('Royaume-Uni'), l);
});
