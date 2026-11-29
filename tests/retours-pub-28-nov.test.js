/* Retours de la session pub du 28 nov. (fiche Gili Trawangan, commit a6c948e3) : photo de Gili Meno à la place de
   Gili Trawangan, destination du « Nouveau voyage » restée en français, guillemets français dans le rail en anglais,
   « max / min du jour » des cartes de mois rendu par « today's » en anglais. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { i18nContext } = require('./src-extract.cjs');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('Gili Trawangan : la photo du catalogue montre Gili Trawangan, plus la photo de Gili Meno', () => {
  const gilit = JSON.parse(read('data/catalog.json')).find(s => s.id === 'gilit');
  assert.equal(gilit.photo.file, 'Turquoise water (16356426203).jpg');
  assert.equal(gilit.photo.license, 'CC BY 2.0');
  assert.match(gilit.photo.author, /Jorge Láscar/);
  for (const f of ['data/catalog.json', 'assets/spots/sources.json', 'photo-catalog.js', 'catalog-runtime.js', 'photos.html'])
    assert.ok(!read(f).includes('Brigantine'), `${f} cite encore la photo de Gili Meno`);
});

test('Nouveau voyage depuis un spot : la destination proposée passe par le traducteur', () => {
  assert.match(read('trips.js'), /destination:said\(idea\?\.destination\)\|\|\(spotId\?said\(spot\(spotId\)\?\.loc\):''\)/);
  for (const [lang, want] of [['en', 'Lombok, Indonesia'], ['es', 'Lombok, Indonesia']])
    assert.equal(i18nContext(lang, {}).OB_I18N.t('Lombok, Indonésie'), want);
});

test('Le mot du coin prend les guillemets de la langue de l’app', () => {
  const src = read('spot-guide.js');
  assert.ok(!src.includes('«&nbsp;${esc(hello)}&nbsp;»'), 'guillemets français codés en dur (rail)');
  assert.ok(!src.includes('« ${esc(c.hello[0])} »'), 'guillemets français codés en dur (comparaison)');
  const def = src.match(/const quoted=(s=>\{[^\n]*\});/);
  assert.ok(def, 'aide quoted introuvable');
  const make = lg => new Function('LG', 'esc', `return ${def[1]}`)(() => lg, s => String(s));
  assert.equal(make('en')('Selamat pagi'), '“Selamat pagi”');
  assert.equal(make('es')('Selamat pagi'), '«Selamat pagi»');
  assert.equal(make('fr')('Selamat pagi'), '«&nbsp;Selamat pagi&nbsp;»');
  assert.equal((src.match(/quoted\(/g) || []).length, 2, 'le rail et la comparaison utilisent tous deux quoted()');
});

test('Cartes de mois : « max / min du jour » est une valeur quotidienne type, pas celle d’aujourd’hui', () => {
  const en = i18nContext('en', {}).OB_I18N.t('max / min du jour'), es = i18nContext('es', {}).OB_I18N.t('max / min du jour');
  assert.equal(en, 'daily max / min');
  assert.equal(es, 'máx. / mín. diarias');
  assert.doesNotMatch(en, /today/i);
});

test('Carte et planète : l’étiquette dessinée d’un spot est son nom court traduit (« Mnemba Atoll », pas « Atoll de Mnemba »)', () => {
  const vm = require('node:vm');
  for (const [lang, want] of [['en', 'Mnemba Atoll'], ['es', 'Atolón de Mnemba'], ['fr', 'Atoll de Mnemba']]) {
    const ctx = i18nContext(lang, {});
    const win = { obT: s => ctx.OB_I18N.t(s) };
    vm.runInNewContext(read('spot-name.js'), { window: win });
    assert.equal(win.SpotName.label('Atoll de Mnemba'), want);
    assert.equal(win.SpotName.label('Hossegor — La Gravière'), 'Hossegor');
  }
  const map = read('ocean-map.js');
  /* Le fichier doit rester compilable : un nom déjà pris (labelName existe pour la couche des pays) casse toute la carte. */
  for (const f of ['ocean-map.js', 'cultures.js', 'spot-name.js']) assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), f);
  for (const hit of ['name:spotLabel(s),act:', 'n:spotLabel(s),k:', 'marker.textContent=spotLabel(s)', 'n:spotLabel(s)}', '${esc(spotLabel(focus))}'])
    assert.ok(map.includes(hit), `carte : ${hit}`);
  assert.match(read('cultures.js'), /const shortName=s=>window\.SpotName\?\.label\?SpotName\.label\(s\.name\)/);
});
