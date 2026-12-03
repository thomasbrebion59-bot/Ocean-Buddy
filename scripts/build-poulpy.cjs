#!/usr/bin/env node
/*
 * Lexique de Poulpy : le nom de chaque pays du catalogue en français, en anglais et en espagnol, pour que le guide
 * comprenne « Spain », « España » et « Espagne » quelle que soit la langue de l'app ; et le nom de la langue du merci
 * de chaque pays (« grec », « Greek », « griego »), pour « comment on dit merci en grec ? ».
 * Source : le champ « name » de assets/data/cultures.<fr|en|es>.json (écrits par scripts/build-cultures.cjs).
 * Sortie : assets/data/poulpy-lexique.js, chargé à la première ouverture de la discussion (poulpy-assistant.js).
 *
 *   node scripts/build-poulpy.cjs           écrit le fichier
 *   node scripts/build-poulpy.cjs --check   vérifie qu'il est à jour (code de sortie 1 sinon)
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'assets/data/poulpy-lexique.js');
const read = lang => JSON.parse(fs.readFileSync(path.join(root, 'assets/data/cultures.' + lang + '.json'), 'utf8')).countries;

function build() {
  const fr = read('fr'), en = read('en'), es = read('es'), countries = {};
  for (const key of Object.keys(fr).sort((a, b) => a.localeCompare(b, 'fr'))) {
    const names = [en[key] && en[key].name, es[key] && es[key].name];
    if (names.some(n => typeof n !== 'string' || !n.trim())) throw Error('Nom de pays manquant : ' + key);
    countries[key] = names;
  }
  /* Langue du merci de chaque pays (champ thanks.lang), dans les trois langues : « grec », « Greek », « griego ».
     Poulpy s'en sert pour comprendre « comment on dit merci en grec ? ». Une langue partagée désigne son pays d'origine
     s'il est au catalogue (HOME), sinon la liste des pays : Poulpy demande alors lequel. */
  const HOME = ['Espagne', 'Allemagne', 'Portugal', 'France', 'Royaume-Uni', 'Grèce', 'Chine'];
  const byLang = {};
  for (const data of [fr, en, es]) for (const key of Object.keys(fr)) {
    const name = data[key] && data[key].thanks && data[key].thanks.lang;
    if (typeof name !== 'string' || !name.trim()) continue;
    const k = name.replace(/\s*\(.*$/, '').trim().toLowerCase();
    if (!byLang[k]) byLang[k] = [];
    if (!byLang[k].includes(key)) byLang[k].push(key);
  }
  const langs = {};
  for (const k of Object.keys(byLang).sort((a, b) => a.localeCompare(b, 'fr'))) {
    const list = byLang[k].slice().sort((a, b) => a.localeCompare(b, 'fr')), home = list.filter(c => HOME.includes(c));
    langs[k] = list.length === 1 ? list[0] : home.length === 1 ? home[0] : list;
  }
  return '/* Généré par scripts/build-poulpy.cjs depuis assets/data/cultures.<langue>.json : ne pas modifier à la main. */\n' +
    'window.POULPY_LEXIQUE=' + JSON.stringify({ countries, langs }) + ';\n';
}

if (require.main === module) {
  const body = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (cur !== body) { console.error('assets/data/poulpy-lexique.js n’est pas à jour : relance node scripts/build-poulpy.cjs'); process.exit(1); }
    console.log('Lexique de Poulpy à jour.');
  } else {
    fs.writeFileSync(out, body);
    console.log('Lexique de Poulpy : ' + (body.match(/":\[/g) || []).length + ' pays → assets/data/poulpy-lexique.js');
  }
}
module.exports = { build };
