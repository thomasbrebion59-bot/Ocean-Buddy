/* « Ils y étaient » : fonctions pures du serveur (filtre des conseils et des pseudos, synthèse et règles de sécurité,
   nettoyage des photos, liste des spots). Les exemples de textes ci-dessous n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { filtrerConseil, verifierPseudo, normaliser, minimiseLeDanger } from '../server/ob-api/src/retours-filtre.js';
import { syntheseSpot, ligneSecurite, resumeJour, plusCite, POINTS, ALERTES, CHOIX, NOTE_MIN } from '../server/ob-api/src/retours-synthese.js';
import { nettoyerImage, typeReel } from '../server/ob-api/src/retours-images.js';
import { construireSpots, texteModule } from '../server/ob-api/scripts/build-spot-ids.mjs';
import { serverDir } from './ob-api-helpers.mjs';
import { bytes, txt, jpegAvecExif, pngAvecTexte, webpAvecExif } from './retours-fixtures.mjs';

test('conseil : texte utile accepté et mis en attente sans étiquette, vide = absent', () => {
  const r = filtrerConseil('  Le parking du nord est gratuit avant 9 h.  ');
  assert.deepEqual([r.ok, r.texte, r.etiquettes], [true, 'Le parking du nord est gratuit avant 9 h.', []]);
  assert.deepEqual(filtrerConseil(''), { ok: true, texte: null });
  assert.deepEqual(filtrerConseil(undefined), { ok: true, texte: null });
  assert.equal(filtrerConseil('Combi 4/3 en novembre, eau à 14 °C').ok, true);
  assert.equal(filtrerConseil('Mérous au pied du tombant, reste au-dessus de 25 m.').ok, true);
});

test('conseil : refus immédiat (lien, e-mail, téléphone, @pseudo, coordonnées, mot grossier, longueur)', () => {
  const cas = {
    lien: ['va sur surfshop.com', 'https://x.fr', 'www . monsite . fr', 'surfcamp[.]com'],
    email: ['écris à lea@exemple.fr', 'lea [at] exemple . com'],
    telephone: ['appelle le 06 12 34 56 78', '+33 6 12 34 56 78', '0612345678'],
    pseudo: ['demande à @lea_surf', '(@marco.dive)'],
    coordonnees: ['43.6612, -1.4423', '43,6612 ; -1,4423', '43° 39\' N'],
    mot: ['C0nnaaard !!', 'fuuuck this', 'quelle s a l o p e', 'puta madre'],
    longueur: ['ok', 'x'.repeat(141)],
  };
  for (const [raison, textes] of Object.entries(cas)) for (const t of textes) assert.deepEqual(filtrerConseil(t), { ok: false, raison }, t);
  assert.deepEqual(filtrerConseil(42), { ok: false, raison: 'format' });
  // Pas de faux positif sur des mots courants de la mer.
  for (const t of ['jellyfish bite here', 'Retard du bus le dimanche', 'Le Niger n’a pas de mer', 'technique du canard sous la vague'])
    assert.equal(filtrerConseil(t).ok, true, t);
});

test('conseil : mots qui minimisent le danger -> étiquette « prudence » (FR, EN, ES, PT) ; pub -> « pub »', () => {
  for (const t of ['Spot facile pour tous', 'Sans danger le matin', 'Super safe', 'Tranquille à marée haute', 'Idéal pour débuter',
    'Easy wave', 'Perfect for beginners', 'Sin peligro', 'Muy tranquilo', 'Sem perigo'])
    assert.ok(filtrerConseil(t).etiquettes.includes('prudence'), t);
  for (const t of ['-20 % chez Bob', 'Code promo SURF10', 'Réduction à l’école du coin']) assert.ok(filtrerConseil(t).etiquettes.includes('pub'), t);
  assert.equal(minimiseLeDanger('Courant fort à marée descendante'), false);
});

test('normalisation : accents, chiffres déguisés, lettres doublées', () => {
  assert.equal(normaliser('C0NNAAARD'), 'conard');
  assert.equal(normaliser('Éte À Hossegor'), 'ete a hosegor');
  assert.equal(normaliser('4/3 à 9 h'), '4 3 a 9 h');
});

test('pseudo : forme, mots grossiers, noms réservés', () => {
  assert.deepEqual(verifierPseudo('Lea_surf'), { ok: true, pseudo: 'Lea_surf', cle: 'lea_surf' });
  assert.equal(verifierPseudo('Marco.dive').ok, true);
  for (const p of ['ab', 'a'.repeat(21), 'léa', 'lea surf', '_lea', '0612345678', null, 12]) assert.equal(verifierPseudo(p).ok, false, String(p));
  for (const p of ['Poulpy42', 'OceanBuddy', 'admin', 'Le_Moderateur', 'support_ob']) assert.deepEqual(verifierPseudo(p), { ok: false, raison: 'reserve' }, p);
  for (const p of ['c0nnard', 'fuck_it', 'sa.lope']) assert.deepEqual(verifierPseudo(p), { ok: false, raison: 'mot' }, p);
});

const NOW = Date.UTC(2026, 11, 8, 12);
const DAY = 86_400_000;
const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
function row(i, extra = {}) {
  return { user_id: `u${i}`, date_session: jour(NOW - i * DAY), niveau: 'intermediaire', note: 4, ressenti: 'cordes',
    choix: JSON.stringify({ taille: 'epaule', foule: 'monde', combi: '4/3' }), points: '["vagues_propres"]', alertes: '[]', cree_le: NOW - i * DAY - 1000, ...extra };
}

test('synthèse : pas de moyenne sous 5 retours, moyenne arrondie au dixième ensuite', () => {
  const quatre = [1, 2, 3, 4].map((i) => row(i));
  assert.equal(syntheseSpot(quatre, { now: NOW }).note, null);
  assert.equal(syntheseSpot(quatre, { now: NOW }).noteMin, NOTE_MIN);
  const cinq = [...quatre, row(5, { note: 5 })];
  const s = syntheseSpot(cinq, { now: NOW });
  assert.equal(s.note, 4.2); assert.equal(s.retours, 5); assert.equal(s.auteurs, 5); assert.equal(s.fenetre, '12m');
  assert.equal(s.foule.monde, 5); assert.equal(s.taille.epaule, 5);
  assert.deepEqual(s.points, [{ id: 'vagues_propres', n: 5 }]);
  assert.deepEqual(s.ressenti.intermediaire, { cordes: 5, limite: 0, trop: 0 });
});

test('synthèse : un spot sans retour donne des zéros (l’app affiche « Sois le premier à raconter »), jamais d’erreur', () => {
  const s = syntheseSpot([], { now: NOW });
  assert.equal(s.retours, 0); assert.equal(s.note, null); assert.equal(s.combi, null); assert.equal(s.jour, null); assert.equal(s.securite, null);
  assert.deepEqual(s.alertes, []); assert.deepEqual(s.points, []);
});

test('sécurité : à égalité, la valeur la plus prudente gagne (plus de vagues, plus de monde, combi plus épaisse)', () => {
  assert.equal(plusCite({ genou: 2, tete: 2 }, CHOIX.taille).valeur, 'tete');
  assert.equal(plusCite({ personne: 1, bonde: 1 }, CHOIX.foule).valeur, 'bonde');
  assert.equal(plusCite({ shorty: 3, '5/4': 3 }, CHOIX.combi).valeur, '5/4');
  assert.equal(plusCite({ chaude: 1, froide: 1 }, CHOIX.eau).valeur, 'froide');
});

test('sécurité : aucune pastille rassurante, alertes toujours avant les points forts, rien qui touche niveau/jauge/verdict', () => {
  for (const p of POINTS) assert.ok(!/facile|easy|danger|safe|calme|debut|tranquil/.test(p), p);
  const s = syntheseSpot([row(1, { alertes: '["courant_fort"]' })], { now: NOW });
  const cles = Object.keys(s);
  assert.ok(cles.indexOf('alertes') < cles.indexOf('points'));
  for (const interdit of ['niveau', 'level', 'danger', 'verdict', 'rang', 'classement', 'facile']) assert.ok(!cles.includes(interdit), interdit);
  assert.ok(ALERTES.includes('courant_fort'));
});

test('sécurité : une alerte citée 2 fois en 30 jours remonte UNE ligne « non vérifiée » ; 1 fois ou trop ancienne : rien', () => {
  assert.equal(ligneSecurite([row(1, { alertes: '["meduses"]' })], { now: NOW }), null);
  assert.equal(ligneSecurite([row(40, { alertes: '["meduses"]' }), row(41, { alertes: '["meduses"]' })], { now: NOW }), null);
  assert.deepEqual(ligneSecurite([row(1, { alertes: '["meduses","courant_fort"]' }), row(2, { alertes: '["meduses"]' }), row(3, { alertes: '["courant_fort"]' }), row(4, { alertes: '["courant_fort"]' })], { now: NOW }),
    { alerte: 'courant_fort', n: 3, jours: 30, verifie: false });
  // « Parking payant » n'est pas une alerte de sécurité dans l'eau.
  assert.equal(ligneSecurite([row(1, { alertes: '["parking_payant"]' }), row(2, { alertes: '["parking_payant"]' })], { now: NOW }), null);
});

test('carte « 24 h » : absente sans retour frais, sinon nombre, taille et foule les plus citées', () => {
  assert.equal(resumeJour([row(2)], { now: NOW }), null);
  const j = resumeJour([row(0, { cree_le: NOW - 3600_000, alertes: '["courant_fort"]' }), row(0, { cree_le: NOW - 7200_000, choix: '{"taille":"tete","foule":"bonde"}' })], { now: NOW });
  assert.deepEqual(j, { n: 2, taille: 'tete', foule: 'bonde', alerte: 'courant_fort' });
});

test('synthèse : combinaison du mois dès 5 retours de ce mois, sinon sur l’année', () => {
  const s = syntheseSpot([1, 2, 3].map((i) => row(i)), { now: NOW });
  assert.deepEqual(s.combi, { mois: 12, valeur: '4/3', n: 3, base: 'annee' });
  const s2 = syntheseSpot([1, 2, 3, 4, 5].map((i) => row(i)), { now: NOW });
  assert.equal(s2.combi.base, 'mois');
});

// ---------- photos ----------
const contient = (b, s) => Buffer.from(b).includes(Buffer.from(s));

test('photos : type réel vérifié par les octets, jamais par le nom ou l’en-tête seul', () => {
  assert.equal(typeReel(jpegAvecExif()), 'image/jpeg');
  assert.equal(typeReel(pngAvecTexte()), 'image/png');
  assert.equal(typeReel(webpAvecExif()), 'image/webp');
  assert.equal(typeReel(bytes(txt('<svg onload=alert(1)>'))), null);
  assert.deepEqual(nettoyerImage(pngAvecTexte(), 'image/jpeg'), { ok: false, raison: 'type' });
  assert.deepEqual(nettoyerImage(bytes(txt('GIF89a......')), 'image/jpeg'), { ok: false, raison: 'type' });
  assert.deepEqual(nettoyerImage(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]), 'image/jpeg'), { ok: false, raison: 'image' });
});

test('photos : métadonnées retirées (EXIF, position GPS, commentaires, XMP) avant tout stockage', () => {
  const j = nettoyerImage(jpegAvecExif(), 'image/jpeg');
  assert.ok(j.ok); assert.ok(!contient(j.octets, 'GPS')); assert.ok(!contient(j.octets, 'Exif')); assert.ok(!contient(j.octets, 'commentaire'));
  assert.ok(contient(j.octets, 'JFIF')); assert.deepEqual([...j.octets.subarray(-2)], [0xff, 0xd9]);
  const p = nettoyerImage(pngAvecTexte(), 'image/png');
  assert.ok(p.ok); assert.ok(!contient(p.octets, 'Lea')); assert.ok(!contient(p.octets, 'GPS')); assert.ok(contient(p.octets, 'IDAT'));
  const w = nettoyerImage(webpAvecExif(), 'image/webp');
  assert.ok(w.ok); assert.ok(!contient(w.octets, 'GPS')); assert.ok(!contient(w.octets, 'XMP'));
  const taille = w.octets[4] | (w.octets[5] << 8) | (w.octets[6] << 16) | (w.octets[7] << 24);
  assert.equal(taille, w.octets.length - 8);
  assert.equal(w.octets[20] & 0x0c, 0); // drapeaux EXIF et XMP de VP8X remis à zéro
});

test('liste des spots du serveur : identique au catalogue (relancer build-spot-ids.mjs sinon), danger inconnu = 4', async () => {
  const catalogue = JSON.parse(readFileSync(join(serverDir, '..', '..', 'data', 'catalog.json'), 'utf8'));
  assert.equal(readFileSync(join(serverDir, 'src', 'spots-retours.js'), 'utf8'), texteModule(construireSpots(catalogue)));
  assert.deepEqual(construireSpots([{ id: 'x-spot' }, { id: 'Mauvais id!', danger: 1 }]), { 'x-spot': 4 });
});
