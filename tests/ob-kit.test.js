/* Kit de composants (DIRECTION.md § 4, lot 0a). Chaque rendu est pur (HTML en chaîne) et passe par quatre états :
   complet, chargement, erreur, vide. Aucun ne laisse fuir « undefined », « NaN » ni « [object » ; le kit ne touche pas au
   DOM au chargement (aucun écran ne change après la levée du rideau, AGENTS.md) ; ses mots existent en trois langues. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, chargerKit, arbre, tous, a, texteDe } = require('./ob-kit-outils.cjs');

const MAINTENANT = new Date(2026, 11, 8, 9, 0).getTime();
const K = chargerKit({ maintenant: MAINTENANT });
const SRC = { fournisseur: 'Open-Meteo', date: MAINTENANT - 20 * 60e3 };
const CLIMAT = { mois: 11 };
const FUITE = /undefined|NaN|\[object|null\b|function\s*\(/;

/* Les quatre états de chaque composant, plus des données de mauvaise qualité (types croisés, NaN, objets). */
const CAS = {
  hero: [
    { taille: 'fiche', images: ['assets/spots/uluwatu-cover.webp'], lieu: 'Uluwatu', sport: 'surf', retour: true, kicker: 'Bali', titre: 'Uluwatu', phrase: 'La gauche mythique.',
      faits: [{ picto: 'chiffres/houle', libelle: 'Houle', valeur: 0.8, unite: 'm' }, { libelle: 'Danger', jauge: 3 }], source: SRC, houle: { periode: 14, hauteur: 0.8 },
      actions: [{ glyphe: 'partage', label: 'Partager' }], credit: 'Photo : Uluwatu' },
    { chargement: true, dom: '#335566' }, { erreur: true, sport: 'plongee', titre: 'Raja Ampat' }, {},
    { taille: 'plein', titre: { x: 1 }, phrase: NaN, kicker: null, faits: 'n’importe', houle: { periode: 'abc', hauteur: undefined }, images: [null, undefined, ''] }
  ],
  carteImg: [
    { format: 'portrait', titre: 'Uluwatu', kicker: 'Indonésie', phrase: 'Gauche puissante.', images: ['a.webp'], lieu: 'Uluwatu', id: 'uluwatu', favori: true,
      donnee: { picto: 'chiffres/eau', texte: 'Eau', valeur: 27, unite: '°C', source: CLIMAT } },
    { chargement: true, format: 'paysage' }, { erreur: true, sport: 'surf' }, {},
    { format: 'cine', titre: ['x'], donnee: { valeur: NaN }, images: [{}], scene: true }
  ],
  rangee: [
    { titre: 'Bons en *décembre*', toutVoir: {}, source: CLIMAT, cartes: [{ titre: 'Uluwatu', images: ['a.webp'], lieu: 'Uluwatu' }, '<div>html déjà rendu</div>'] },
    { titre: 'Près de toi', chargement: true }, { titre: 'Près de toi', erreur: true }, {}, { cartes: [null, undefined, {}] }
  ],
  chiffres: [
    { items: [{ picto: 'chiffres/houle', libelle: 'Houle', valeur: 1.4, unite: 'm' }, { libelle: 'Eau', valeur: '22,5', unite: '°C' }], source: SRC, indicatif: true },
    { chargement: true }, { erreur: true, saison: 'novembre à mars' }, {}, { items: [{ valeur: NaN }, { valeur: {} }, null], source: {} }
  ],
  pastille: [
    { genre: 'filtre', texte: 'Surf', picto: 'sports/surf', actif: true }, { chargement: true }, { genre: 'verdict', verdict: 'bon', erreur: true }, {},
    { genre: 'verdict', verdict: 'possible', source: SRC }, { genre: 'donnee', valeur: 24, unite: '°C', source: CLIMAT }, { genre: 'retirable', texte: 'Indonésie' },
    { genre: 'surPhoto', texte: 'Décembre' }, { genre: 'donnee', valeur: NaN }, { genre: 'verdict', verdict: 'n’importe' }
  ],
  btn: [
    { genre: 'lecture', texte: 'Vis-le avant', sous: '6 chapitres', photos: ['a.webp', 'b.webp', 'c.webp'], progression: 0.4 }, { chargement: true, texte: 'Envoyer' },
    { genre: 'principal', texte: 'Envoyer', etat: 'desactive', raison: 'Ajoute une phrase.' }, {}, { genre: 'secondaire', texte: 'Envoi', etat: 'occupe' },
    { genre: 'rond', glyphe: 'menu', label: 'Plus d’options' }, { genre: 'rond', picto: 'actions/coeur' }, { genre: 'lecture', photos: [null, NaN], progression: NaN }
  ],
  vide: [{ scene: 'vide-voyages', titre: 'Où veux-tu aller *un jour* ?', phrase: 'Enregistre un spot.', action: { texte: 'Explorer' } }, { chargement: true }, { erreur: true }, {}, { titre: 'x', scene: 'inconnue' }],
  erreur: [{ phrase: 'On n’a pas pu charger ça.' }, { chargement: true }, { genre: 'conditions', saison: 'avril à octobre' }, {}, { genre: 'conditions', saison: NaN }]
};

for (const [nom, cas] of Object.entries(CAS)) {
  test(`${nom} : complet, chargement, erreur, vide (et données de travers) sans « undefined », « NaN » ni « [object »`, () => {
    for (const d of cas) {
      const h = K[nom](d);
      assert.equal(typeof h, 'string', nom);
      assert.doesNotMatch(h.replace(/data-replis="[^"]*"/g, ''), FUITE, `${nom}(${JSON.stringify(d)}) → ${h.slice(0, 300)}`);
      /* HTML bien formé : chaque balise ouverte est fermée (le lecteur retombe à la racine). */
      const balises = [...h.matchAll(/<(\/?)([a-z][\w-]*)((?:[^>"]|"[^"]*")*)>/g)];
      const ouvertes = balises.filter(m => !m[1] && !/^(img|br|input)$/.test(m[2]) && !/\/\s*$/.test(m[3])).length, fermees = balises.filter(m => m[1]).length;
      assert.equal(ouvertes, fermees, `${nom} : balises non fermées`);
    }
  });
}

test('médaillon, houle, jauge, chiffre, source, mention, squelette : rien ne fuit non plus', () => {
  const sorties = [
    K.medal('chiffres/houle'), K.medal('n-existe/pas'), K.medal(null, { photo: 'x.webp' }), K.medal(null, { photo: NaN }), K.medal('faits/oursin', { chargement: true, taille: 'xl' }),
    K.medalLib('sports/surf', { libelle: 'Surf', action: true, rang: 'x' }), K.houle({ periode: 9, hauteur: 1.2, source: SRC }), K.houle({ periode: NaN }), K.houle(),
    K.jauge(3), K.jauge(NaN), K.jauge('2'), K.chiffre({ valeur: 3 }), K.chiffre(null), K.source(SRC), K.source(null), K.source({ mois: 42 }),
    K.mention(), K.mention({ credit: 'Photo : X' }), K.mention({ credit: {} }), K.mention({ membre: 'Léa, 3 déc.' }), K.squel('inconnu'), K.squel('medals-6'), K.carteFin()
  ];
  for (const h of sorties) assert.doesNotMatch(h, FUITE, h);
});

test('titre : texte échappé, un seul groupe en italique, astérisques restantes retirées', () => {
  assert.equal(K.titre('Où l’océan *t’emmène*-t-il ?'), 'Où l’océan <em>t’emmène</em>-t-il ?');
  assert.equal(K.titre('<b>*a*</b> et *b*'), '&lt;b&gt;<em>a</em>&lt;/b&gt; et b');
  assert.equal(K.titre(''), ''); assert.equal(K.titre(null), ''); assert.equal(K.titre({}), '');
  /* Hors français : la chaîne balisée entière est traduite d'un bloc (clé de fr.json), puis le <em> est posé. */
  const en = chargerKit({ lang: 'en', obT: s => ({ 'Où l’océan *t’emmène*-t-il ?': 'Where will the ocean *take you*?' })[s] || s });
  assert.equal(en.titre('Où l’océan *t’emmène*-t-il ?'), 'Where will the ocean <em>take you</em>?');
});

test('source : relevé de moins de 3 h, prévision plus ancienne, normale du mois (élision), anglais et espagnol', () => {
  assert.equal(K.texteSource({ fournisseur: 'Open-Meteo', date: new Date(2026, 11, 8, 8, 40).getTime() }), 'Open-Meteo · 8 h 40');
  assert.equal(K.texteSource({ fournisseur: 'Open-Meteo', date: new Date(2026, 11, 8, 8, 0).getTime() }), 'Open-Meteo · 8 h');
  assert.match(K.texteSource({ fournisseur: 'Open-Meteo', date: new Date(2026, 11, 7, 15, 38).getTime() }), /^Prévision du 7 déc\.?, 15 h 38$/);
  assert.equal(K.texteSource({ mois: 11 }), 'normale de décembre');
  assert.equal(K.texteSource({ mois: 3 }), 'normale d’avril');
  assert.equal(K.texteSource({ mois: 7 }), 'normale d’août');
  assert.equal(K.texteSource({ mois: 11 }, true), 'normale');
  assert.equal(chargerKit({ lang: 'en' }).texteSource({ mois: 11 }), 'December average');
  assert.equal(chargerKit({ lang: 'es' }).texteSource({ mois: 11 }), 'normal de diciembre');
  /* Pas de source : le kit ne l'invente pas, il dit « Valeur indicative ». */
  assert.match(K.source(null), /Valeur indicative/);
});

test('houle : animée seulement avec période, hauteur ET source ; période bornée à 5 à 18 s, hauteur 0,4 + 0,4 x mètres (plafond 1,6)', () => {
  const vit = d => /data-vivante/.test(K.houle(d));
  assert.ok(vit({ periode: 10, hauteur: 1, source: SRC }));
  assert.ok(!vit({ periode: 10, hauteur: 1 }), 'sans source : immobile');
  assert.ok(!vit({ periode: NaN, hauteur: 1, source: SRC }));
  assert.ok(!vit({}));
  assert.match(K.houle({ periode: 30, hauteur: 9, source: SRC }), /--houle-periode:18s;--houle-hauteur:1\.6"/);
  assert.match(K.houle({ periode: 2, hauteur: 0.5, source: SRC }), /--houle-periode:5s;--houle-hauteur:0\.6"/);
  assert.match(K.houle({}), /aria-hidden="true"/);
});

test('jauge : toujours « n sur 4 » écrit et lu « Danger n sur 4 » ; rien hors de 0 à 4', () => {
  assert.match(K.jauge(3), /aria-label="Danger 3 sur 4"/);
  assert.match(K.jauge(3), />3 sur 4</);
  assert.equal((K.jauge(3).match(/ob-jauge__seg--plein/g) || []).length, 3);
  assert.equal(K.jauge(7), ''); assert.equal(K.jauge(-1), ''); assert.equal(K.jauge(undefined), '');
});

test('chiffres : erreur = « Conditions indisponibles pour l’instant » et la saison habituelle ; vide = rien ; jamais « 0 » inventé', () => {
  const e = K.chiffres({ erreur: true, saison: 'novembre à mars' });
  assert.match(e, /Conditions indisponibles pour l’instant/);
  assert.match(e, /Saison habituelle : novembre à mars/);
  assert.doesNotMatch(e, /ob-erreur__poulpy/, 'une donnée de conditions en erreur n’affiche pas la carte d’erreur');
  assert.equal(K.chiffres({ items: [] }), '');
  assert.equal(K.chiffres({ items: [{ valeur: null }, { valeur: NaN }] }), '');
  assert.match(K.chiffres({ items: [{ valeur: 0, unite: 'm' }], source: SRC }), />0<small/, 'un vrai zéro mesuré reste affiché');
});

test('état vide : jamais « 0 », jamais d’encadré pointillé ; sans titre ni phrase, la section disparaît', () => {
  const v = K.vide({ scene: 'rien-trouve', titre: 'Rien par *ici*', phrase: 'Essaie un autre mot.', action: { texte: 'Effacer' } });
  assert.match(v, /ob-vide__poulpy/); assert.match(v, /assets\/poulpy\/(adulte|poses)\//, 'Poulpy : seulement les dessins validés ou leurs poses (assets/poulpy/poses)');
  assert.doesNotMatch(texteDe(arbre(v)), /\b0\b/);
  assert.equal(K.vide({}), '');
  assert.doesNotMatch(read('ob-kit.css'), /dashed|dotted/);
});

test('cartes : un seul arrêt de lecture d’écran par carte (titre, pays, donnée, origine) ; cœur 44 px nommé', () => {
  const h = K.carteImg(CAS.carteImg[0]);
  assert.match(h, /aria-label="Uluwatu, Indonésie, Eau 27 °C, normale de décembre"/);
  assert.match(h, /aria-label="Retirer Uluwatu de tes spots"/);
  assert.match(h, /aria-pressed="true"/);
  /* Carte étroite : l'origine est courte (« normale ») et la source complète est sous l'en-tête de la rangée. */
  assert.match(h, /ob-source--inline">normale</);
  const r = arbre(K.rangee(CAS.rangee[0]));
  const liste = tous(r, e => a(e, 'ob-rangee__liste'))[0];
  assert.equal(liste.attrs.role, 'list');
  assert.ok(liste.attrs['aria-describedby'], 'la source de la rangée est reliée par aria-describedby');
  assert.ok(tous(r, e => e.attrs.id === liste.attrs['aria-describedby'] && a(e, 'ob-source')).length === 1);
});

test('images : la première image d’un héros est prioritaire ; chaîne de repli dans la même boîte, finissant par la scène peinte du sport', () => {
  const h = arbre(K.hero({ images: ['a.webp', 'b.webp'], sport: 'plongee', titre: 'x' }));
  const img = tous(h, e => a(e, 'ob-hero__img'))[0];
  assert.equal(img.attrs.loading, 'eager'); assert.equal(img.attrs.fetchpriority, 'high');
  assert.equal(img.attrs['data-replis'], 'b.webp|assets/ui/sports/plongee.webp');
  const c = tous(arbre(K.carteImg({ images: ['a.webp'], sport: 'surf' })), e => a(e, 'ob-carte-img__img'))[0];
  assert.equal(c.attrs.loading, 'lazy');
  assert.equal(c.attrs['data-replis'], 'assets/ui/sports/surf.webp');
  /* Sans image : la scène peinte du sport, jamais du noir. */
  assert.match(K.hero({ sport: 'kitesurf' }), /src="assets\/ui\/sports\/kitesurf\.webp"/);
});

test('mots du kit : mêmes clés en français, anglais et espagnol, jamais « IA »', () => {
  const fr = chargerKit(), en = chargerKit({ lang: 'en' }), es = chargerKit({ lang: 'es' }), de = chargerKit({ lang: 'de' });
  for (const k of ['retour', 'fermer', 'reessayer', 'erreur', 'conditionsKo', 'scene', 'toutVoir', 'voirTous', 'bon', 'possible', 'pasAujourdhui', 'indicatif', 'chargement', 'credit', 'photoMembre']) {
    const v = [fr.mot(k), en.mot(k), es.mot(k)];
    v.forEach(x => { assert.ok(x && typeof x === 'string', k); assert.doesNotMatch(x, /\bIA\b|\bAI\b/); });
    if (k !== 'possible') assert.notEqual(v[0], v[1], k + ' : anglais identique au français'); /* « Possible » s'écrit pareil */
    assert.equal(de.mot(k), v[1], 'langue sans mots du kit : anglais');
  }
  assert.equal(en.mot('surQuatre', [3]), '3 of 4'); assert.equal(es.mot('danger', [2]), 'Peligro 2 de 4');
});

test('au chargement, le kit n’insère, ne retire ni ne déplace rien : il écoute seulement (erreurs d’image, crédit) et mesure la base du texte', () => {
  const appels = [];
  const piege = new Proxy({}, { get: (t, k) => (...x) => { appels.push(String(k)); return null; } });
  const doc = { documentElement: { classList: { toggle: (c, v) => appels.push('toggle:' + c + ':' + v) } }, addEventListener: (t) => appels.push('ecoute:' + t),
    body: piege, createElement: () => { appels.push('createElement'); return piege; }, querySelector: () => { appels.push('querySelector'); return null; }, getElementById: () => null };
  chargerKit({ document: doc, getComputedStyle: () => ({ fontSize: '24px' }) });
  assert.deepEqual(appels.sort(), ['ecoute:click', 'ecoute:error', 'toggle:ob-grand-texte:true']);
  const n = []; chargerKit({ document: { ...doc, documentElement: { classList: { toggle: (c, v) => n.push(v) } } }, getComputedStyle: () => ({ fontSize: '16px' }) });
  assert.deepEqual(n, [false], '16 px : pas de texte agrandi');
});

test('index.html : ob-kit.css et ob-kit.js chargés dans la tête, le script après toutes les feuilles, sans attribut async', () => {
  const html = read('index.html'), tete = html.slice(0, html.indexOf('</head>'));
  assert.match(tete, /<link rel="stylesheet" href="ob-kit\.css(\?v=[0-9a-f]+)?">/);
  assert.match(tete, /<script src="ob-kit\.js(\?v=[0-9a-f]+)?"><\/script>/);
  assert.ok(tete.indexOf('ob-type.css') < tete.indexOf('ob-kit.css'), 'ob-kit.css après ob-type.css');
  const dernier = [...tete.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].pop().index;
  assert.ok(tete.indexOf('<script src="ob-kit.js') > dernier, 'ob-kit.js après la dernière feuille (mesure de la base du texte)');
  assert.ok(tete.indexOf('i18n.js') < tete.indexOf('ob-kit.js'), 'i18n.js reste le premier script');
});

test('liste blanche : ob-kit.css et ob-kit.js en font partie (rem, glyphes fermés, contenu visible sans animation)', () => {
  const liste = JSON.parse(read('tests/typo-rem.liste.json')).fichiers;
  for (const f of ['ob-type.css', 'ob-kit.css', 'ob-kit.js']) assert.ok(liste.includes(f), f);
  assert.match(read('ob-kit.css'), /^\/\* @creme-tokens \*\//);
});

test('fiche § 4 : chaque composant du kit est exposé par window.OBKit', () => {
  for (const f of ['titre', 'picto', 'glyphe', 'medal', 'medalLib', 'houle', 'hero', 'carteImg', 'carteFin', 'rangee', 'pastille', 'btn', 'squel', 'vide', 'erreur', 'etat',
    'jauge', 'chiffre', 'chiffres', 'source', 'texteSource', 'mention', 'feuille', 'toast', 'vivant', 'mesureHero']) assert.equal(typeof K[f], 'function', f);
});

/* Relectures du lot 0a : réglages du § 11, valeurs du § 4.7, budget des boucles du § 5.5. */
test('§ 11 : « réduire la transparence » passe le voile de fond des feuilles de 45 à 70 %', () => {
  const css = read('ob-kit.css').replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert.match(css, /\.ob-feuille-voile\{[^}]*color-mix\(in srgb,var\(--ob-voile\) 45%,transparent\)/, 'voile à 45 % par défaut');
  assert.match(css, /@media \(prefers-reduced-transparency:reduce\)\{\s*\.ob-feuille-voile\{background:color-mix\(in srgb,var\(--ob-voile\) 70%,transparent\)\}/);
  assert.match(read('activity-theme.css'), /@media \(prefers-reduced-transparency:reduce\)\{:root\{--ob-verre:var\(--ob-nuit-2\)\}\}/, 'le verre devient opaque');
});

test('§ 4.7 : bouton pressé = scale(.97) et assombri de 6 %', () => {
  const css = read('ob-kit.css');
  assert.match(css, /\.ob-btn:active:not\(:disabled\)::after\{opacity:\.06\}/);
  assert.doesNotMatch(css, /\.ob-btn:active[^{]*::after\{opacity:\.08\}/);
});

test('§ 5.5 : OBKit.vivant coupe les boucles quand l’app passe en arrière-plan, respiration de Poulpy comprise', () => {
  const ecoute = {}, els = [];
  const el = () => { const n = { classes: new Set() }; n.classList = { toggle: (c, on) => on ? n.classes.add(c) : n.classes.delete(c) }; els.push(n); return n; };
  const kb = el(), poulpy = el();
  const doc = { hidden: false, querySelectorAll: () => els, addEventListener: (t, f) => { ecoute[t] = f; } };
  let rappel;
  const K2 = chargerKit({ document: doc, fenetre: { IntersectionObserver: function (f) { rappel = f; this.observe = () => {}; } } });
  K2.vivant(doc);
  assert.equal(typeof rappel, 'function', 'observateur posé');
  rappel([{ target: kb, isIntersecting: true }, { target: poulpy, isIntersecting: true }]);
  assert.ok(kb.classes.has('ob-vu') && poulpy.classes.has('ob-vu'), 'à l’écran : boucles en marche (Poulpy compris)');
  assert.equal(typeof ecoute.visibilitychange, 'function', 'écoute visibilitychange');
  doc.hidden = true; ecoute.visibilitychange();
  assert.ok(!kb.classes.has('ob-vu') && !poulpy.classes.has('ob-vu'), 'arrière-plan : tout s’arrête');
  doc.hidden = false; ecoute.visibilitychange();
  assert.ok(kb.classes.has('ob-vu'), 'retour au premier plan : reprise');
  const css = read('ob-kit.css');
  assert.match(css, /\.ob-vide__poulpy\{[^}]*animation:ob-kit-respire 4s ease-in-out infinite paused/, 'Poulpy ne respire pas avant d’être vu');
  assert.match(css, /\.ob-vide__poulpy\.ob-vu\{animation-play-state:running\}/);
});
