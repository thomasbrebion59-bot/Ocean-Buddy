/* Source partout, socle du lot 0a (DIRECTION.md § 4.14, critère « chaque chiffre dit d'où il vient ») : tout chiffre
   (.ob-chiffre), toute bande de houle animée (.ob-houle[data-vivante]) et tout verdict (.ob-pastille--verdict) vit dans un
   bloc [data-ob-bloc] qui porte une ligne .ob-source visible (fournisseur et heure, « normale de … » ou « Valeur
   indicative »). Les lots suivants ajoutent ici leurs écrans. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { chargerKit, arbre, tous, a, texteDe, chromePath, domChrome, urlFichier } = require('./ob-kit-outils.cjs');

const MAINTENANT = Date.UTC(2026, 11, 8, 8);
const K = chargerKit({ maintenant: MAINTENANT });
const SRC = { fournisseur: 'Open-Meteo', date: MAINTENANT - 15 * 60e3 };
const VISES = e => a(e, 'ob-chiffre') || (a(e, 'ob-houle') && 'data-vivante' in e.attrs) || a(e, 'ob-pastille--verdict');

function orphelins(racine) {
  const fautes = [];
  for (const el of tous(racine, VISES)) {
    let b = el.parent;
    while (b && !('data-ob-bloc' in b.attrs)) b = b.parent;
    if (!b) { fautes.push(el.classes.join(' ') + ' : hors de tout [data-ob-bloc]'); continue; }
    const src = tous(b, e => a(e, 'ob-source') && !('hidden' in e.attrs));
    if (!src.length || !src.some(s => texteDe(s).trim())) fautes.push(el.classes.join(' ') + ' : bloc sans .ob-source');
  }
  return fautes;
}

test('rendus du kit : chaque chiffre, houle animée et verdict a sa source dans son bloc, même sans source fournie', () => {
  const h = [
    K.chiffres({ items: [{ libelle: 'Houle', valeur: 1.4, unite: 'm' }, { libelle: 'Eau', valeur: 22, unite: '°C' }], source: SRC }),
    K.chiffres({ items: [{ libelle: 'Vent', valeur: 12, unite: 'nds' }] }),
    K.chiffres({ items: [{ libelle: 'Eau', valeur: 27, unite: '°C' }], source: { mois: 11 }, indicatif: true }),
    K.pastille({ genre: 'verdict', verdict: 'bon', source: SRC }), K.pastille({ genre: 'verdict', verdict: 'possible' }),
    K.hero({ titre: 'Uluwatu', images: ['a.webp'], faits: [{ libelle: 'Houle', valeur: 0.8, unite: 'm' }], source: SRC, houle: { periode: 14, hauteur: 0.8 } }),
    K.hero({ titre: 'Sans source', faits: [{ libelle: 'Houle', valeur: 0.8, unite: 'm' }], houle: { periode: 14, hauteur: 0.8, source: SRC } }),
    '<div data-ob-bloc>' + K.houle({ periode: 9, hauteur: 1.2, source: SRC }) + K.source(SRC) + '</div>'
  ].join('');
  const r = arbre(h);
  assert.ok(tous(r, VISES).length >= 8, 'éléments relevés : ' + tous(r, VISES).length);
  assert.deepEqual(orphelins(r), []);
});

test('une houle sans source reste immobile (pas de data-vivante) : on n’anime pas une donnée qu’on ne peut pas sourcer', () => {
  assert.doesNotMatch(K.houle({ periode: 9, hauteur: 1.2 }), /data-vivante/);
  assert.doesNotMatch(K.hero({ titre: 'x', houle: { periode: 9, hauteur: 1.2 } }), /data-vivante/);
});

test('le lecteur repère bien un chiffre orphelin (contrôle du test lui-même)', () => {
  assert.equal(orphelins(arbre('<div><span class="ob-chiffre">3</span></div>')).length, 1);
  assert.equal(orphelins(arbre('<div data-ob-bloc><span class="ob-chiffre">3</span></div>')).length, 1);
  assert.equal(orphelins(arbre('<div data-ob-bloc><span class="ob-chiffre">3</span><p class="ob-source">Open-Meteo · 8 h</p></div>')).length, 0);
});

test('Chrome : planche du kit, aucun chiffre, houle animée ni verdict sans source', { skip: !chromePath() && 'Chrome absent' }, () => {
  const dom = domChrome(urlFichier('docs/maquettes/kit.html') + '?fige=1', { largeur: 500, hauteur: 900, budget: 9000 });
  assert.ok(dom, 'planche non rendue');
  const r = arbre(dom.replace(/[\s\S]*<body[^>]*>/, '').replace(/<\/body>[\s\S]*/, ''));
  assert.ok(tous(r, VISES).length >= 10);
  assert.deepEqual(orphelins(r), []);
});
