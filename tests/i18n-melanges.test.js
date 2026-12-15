const test = require('node:test'), assert = require('node:assert/strict');
const { read, i18nContext } = require('./src-extract.cjs');
/* 13 déc. 2026 : relevé de tous les écrans en anglais et en espagnol. Le moteur (i18n.js) fabriquait des phrases à moitié
   traduites (« des vagues plus puissantes and plus espacées », « Water glaciale »), laissait une espace devant le point
   (« Wind of 6 km/h . ») et perdait la ponctuation des textes traduits par morceaux (« 5–15 June Punta Roca »).
   Règle : une phrase est traduite en entier, ou laissée telle quelle. */
const C = { en: i18nContext('en', {}), es: i18nContext('es', {}) };
const T = (lang, s) => C[lang].obT(s);
const R = (lang, s) => C[lang].OB_I18N.rich(s);

test('langues : une valeur vide n’abandonne plus son espace dans la traduction', () => {
  assert.equal(T('en', '6 km/h'), '6 km/h', 'plus d’espace finale');
  assert.equal(T('en', 'Vent de 6 km/h.'), 'Wind of 6 km/h.');
  assert.equal(T('es', 'Vent de 6 km/h.'), 'Viento de 6 km/h.');
  assert.equal(T('en', 'Vent (km/h)'), 'Wind (km/h)');
  assert.equal(T('en', 'jusqu’à 12 km/h aujourd’hui'), 'up to 12 km/h today');
  assert.equal(T('en', '12 km/h NE'), '12 km/h NE', 'la valeur présente garde son espace');
});

test('langues : un mot de liaison ne se glisse plus dans une phrase restée en français', () => {
  /* Phrases inventées, absentes du dictionnaire : elles doivent sortir intactes. */
  for (const s of ['Des rouleaux réguliers et un fond tranquille partout.', 'Eau limpide comme jamais.', 'eau limpide comme jamais']) {
    assert.equal(T('en', s), s, s);
    assert.equal(T('es', s), s, s);
  }
  /* Les libellés assemblés, eux, se traduisent toujours. */
  assert.equal(T('en', 'Surf et Plongée'), 'Surf and Diving');
  assert.equal(T('es', 'Surf et Plongée'), 'Surf y Buceo');
  assert.equal(T('en', 'surf et snorkeling'), 'surf and snorkelling', 'mots en minuscules connus du dictionnaire');
  assert.equal(T('en', 'Bali et Lombok'), 'Bali and Lombok', 'noms propres');
  assert.equal(T('en', 'Eau 24 °C'), 'Water 24 °C');
  assert.equal(T('en', 'Vis La Côte des Basques'), 'Experience La Côte des Basques', 'nom propre avec particule');
  assert.equal(T('en', 'Explorer Bali'), 'Explore Bali', 'mot de tête devant un nom propre');
  assert.equal(T('en', 'Plongée possible'), 'Diving possible', 'mot identique dans les deux langues');
});

test('langues : une phrase du catalogue connue est traduite en entier', () => {
  assert.equal(T('en', 'Vagues puissantes et parfois dangereuses : les débutants doivent s’abstenir.'), 'Powerful and sometimes dangerous waves: beginners should stay out.');
  assert.equal(T('en', 'Eau glaciale.'), 'Freezing water.');
  assert.equal(T('es', 'Eau glaciale.'), 'Agua helada.');
});

test('langues : phrase à gras, un gabarit général ne prend plus une valeur qui mêle balise et texte', () => {
  const mixed = '<b>Période de la houle : environ 13 s aujourd’hui (valeur du modèle, au large).</b> Longue : des vagues plus puissantes et plus espacées, même à hauteur égale.';
  assert.equal(R('en', mixed), undefined, 'chaque morceau sera traduit seul');
  assert.equal(R('es', mixed), undefined);
  /* Les morceaux ont bien leur traduction. */
  assert.equal(T('en', 'Période de la houle : environ 13 s aujourd’hui (valeur du modèle, au large).'), 'Swell period: about 13 s today (model value, offshore).');
  assert.equal(T('en', 'Longue : des vagues plus puissantes et plus espacées, même à hauteur égale.'), 'Long: more powerful, more widely spaced waves, even at the same height.');
  /* Des éléments entiers restent des valeurs valables. */
  assert.equal(R('en', '<b>3</b> et <b>4</b>'), '<b>3</b> and <b>4</b>');
  assert.equal(R('en', '<b>Plongée : très bon</b>'), '<b>Diving: very good</b>');
  assert.equal(R('es', '<b>Plongée : très bon</b>'), '<b>Buceo: muy bueno</b>');
});

test('langues : texte traduit par morceaux, la ponctuation suit et la suite se traduit', () => {
  assert.equal(T('en', '5–15 juin, Punta Roca, La Libertad, Salvador'), '5–15 June, Punta Roca, La Libertad, El Salvador');
  assert.equal(T('es', '8–18 août, Teahupo\'o, Tahiti, Polynésie française'), '8–18 de agosto, Teahupo\'o, Tahití, Polinesia Francesa');
  assert.equal(T('en', 'The Peak : pic principal.'), 'The Peak: main peak.', 'point gardé, espace française retirée');
  assert.equal(T('es', 'Racetracks : section rapide à marée basse.'), 'Racetracks: sección rápida con marea baja.');
  assert.equal(T('en', 'La faune change avec la saison, l\'heure et la météo. Observe sans toucher ni nourrir. Photos : Wikimedia Commons.'),
    'Wildlife changes with the season, time of day and weather. Observe without touching or feeding. Photos: Wikimedia Commons.');
});

test('langues : les phrases assemblées dans la fiche ont chacune leur élément', () => {
  const app = read('app.js'), sd = read('spot-data.js');
  assert.match(app, /'<span>La faune change avec la saison, l\\'heure et la météo\. Observe sans toucher ni nourrir\.<\/span> '\s*\+ '<span>Photos : Wikimedia Commons\.<\/span><\/p>'/);
  assert.match(sd, /const COACH_NOTE = ' \(texte du carnet Ocean Buddy, non vérifié\)';/);
  assert.match(sd, /: `<li>\$\{coachText\(ln\)\}<\/li>`;/);
  const fr = JSON.parse(read('locales/source/fr.json'));
  assert.ok(fr.includes('(texte du carnet Ocean Buddy, non vérifié)'), 'la mention a sa traduction');
});

/* 15 déc. 2026 : une même ligne de source (« Fiche Ocean Buddy · mois · d’après … ») était traduite de quatre façons, et de
   nouvelles phrases anglaises suivaient l’orthographe américaine. L’app parle l’anglais britannique. */
test('traductions : « Fiche Ocean Buddy » a un seul nom par langue ; anglais britannique (snorkelling, catalogue, -ise)', () => {
  const tr = l => JSON.parse(read('locales/translations/' + l + '.json'));
  const en = tr('en'), es = tr('es'), fiches = Object.keys(en).filter(k => k.startsWith('Fiche Ocean Buddy · '));
  assert.ok(fiches.length > 200, fiches.length + ' lignes de source');
  for (const k of fiches) {
    assert.match(en[k], /^Ocean Buddy spot page · /, k);
    assert.match(es[k], /^Ficha de Ocean Buddy · /, k);
  }
  for (const [k, v] of Object.entries(en))
    assert.doesNotMatch(v, /\bsnorkel(?:ing|er|ers)\b|\bcatalogs?\b|\bcriticiz/, k.slice(0, 60) + ' → ' + v.slice(0, 80));
});
