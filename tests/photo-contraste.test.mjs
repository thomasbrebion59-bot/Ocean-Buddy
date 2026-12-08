/* Texte posé sur photo (DIRECTION.md § 2.3 et § 9.4, lot 0a). Pour chaque gabarit du kit (héros plein, fiche, bandeau,
   compact ; cartes portrait, mini, paysage, ciné, large), la planche docs/maquettes/kit.html?contraste=1 lit la boîte
   réelle de chaque texte, rendue dans un cadre de 390 puis de 430 px. Sous chaque texte (trois lignes, cinq colonnes),
   elle compose l'image (blanc pur, puis le pixel de l'image livrée), les voiles qui couvrent ce point (dégradés lus
   dans le style calculé) et les fonds des ancêtres (verre, bouton), puis garde le pire rapport. Exigé : 4,5:1, ou 3:1
   pour un texte de 24 px ou plus. Le text-shadow n'entre pas dans le calcul : il ne compte pas.
   La story (§ 7.5) n'a pas encore de gabarit dans le kit : elle s'ajoutera ici avec le lot qui la construit.
   Sans Chrome, les tests qui le demandent sont passés, pas échoués. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromePath, domChrome, urlFichier } = require('./ob-kit-outils.cjs');

const GABARITS = ['ob-hero--plein', 'ob-hero--fiche', 'ob-hero--bandeau', 'ob-hero--compact',
  'ob-carte-img--portrait', 'ob-carte-img--mini', 'ob-carte-img--paysage', 'ob-carte-img--cine', 'ob-carte-img--large'];

function mesure(params) {
  const dom = domChrome(urlFichier('docs/maquettes/kit.html') + '?fige=1&contraste=1' + params, { largeur: 500, hauteur: 900, budget: 14000 });
  if (!dom) return null;
  const m = /<pre id="ob-contraste"[^>]*>([\s\S]*?)<\/pre>/.exec(dom);
  if (!m || !m[1].trim()) return null;
  return JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
}

for (const [largeur, mode] of [[390, 'jour'], [430, 'jour'], [390, 'nuit']]) {
  test(`Chrome : texte sur photo lisible à ${largeur} px (${mode}), sur blanc et sur les images livrées`, { skip: !chromePath() && 'Chrome absent' }, () => {
    const r = mesure(`&cadre=${largeur}&mode=${mode}`);
    assert.ok(r, 'mesure de contraste introuvable dans la planche');
    assert.equal(r.largeur, largeur, 'rendu dans un cadre de la bonne largeur');
    const vus = new Set(r.textes.map(t => t.gabarit));
    for (const g of GABARITS) assert.ok(vus.has(g), 'gabarit mesuré : ' + g);
    assert.ok(r.textes.length >= 50, 'textes mesurés : ' + r.textes.length);
    assert.ok(r.pixelsLus > 200, 'pixels des images livrées lus : ' + r.pixelsLus);
    const fautes = r.textes.filter(t => !(t.rapport >= t.seuil))
      .map(t => `${t.gabarit} « ${t.texte} » (${t.classe}, ${t.taille} px) : ${t.rapport}:1 sur ${t.base}, seuil ${t.seuil}`);
    assert.deepEqual(fautes, []);
  });
}

test('le calcul retrouve les rapports de la table du § 2.3 (sable et soleil sur le plateau à 80 %, mention sur le verre)', { skip: !chromePath() && 'Chrome absent' }, () => {
  const r = mesure('&cadre=390');
  assert.ok(r);
  const sur = (cls, base = 'blanc') => r.textes.filter(t => t.classe.includes(cls) && t.base === base).map(t => t.rapport);
  /* Le pire point d'un texte au plateau, sur blanc : 9,2:1 (sable) et 6,4:1 (soleil). Mention sur verre à 66 % : 5,5:1. */
  assert.ok(sur('ob-hero__phrase').some(k => Math.abs(k - 9.2) < 0.1), 'sable sur plateau : ' + sur('ob-hero__phrase'));
  assert.ok(sur('ob-hero__kicker').some(k => Math.abs(k - 6.4) < 0.1), 'soleil sur plateau : ' + sur('ob-hero__kicker'));
  assert.ok(sur('ob-mention').some(k => Math.abs(k - 5.5) < 0.1), 'mention sur verre : ' + sur('ob-mention'));
});
