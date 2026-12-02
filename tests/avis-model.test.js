/* Modèle de l’avis (avis-model.js) : contrat du POST /api/v1/avis, validation, contexte en liste fermée,
   même identifiant pour un nouvel essai, issues des réponses du serveur. */
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../avis-model.js');

const ctx = { v: '1.5.0', p: 'ios', l: 'fr', e: 'commu', s: null };

test('listes fermées : les mêmes que le contrat serveur', () => {
  assert.deepEqual(M.GENRES, ['idee', 'bug', 'coeur', 'spot_manquant', 'spot_souci', 'autre']);
  assert.deepEqual(M.CHOIX, ['spots', 'previsions', 'pratique', 'voyages', 'autre']);
  assert.deepEqual(M.LANGS, ['fr', 'en', 'es']);
  assert.ok(M.ECRANS.includes('commu') && M.ECRANS.includes('spot') && M.ECRANS.includes('question'));
});

test('identifiant : « a_ » + 20 caractères [a-z0-9], créé sur l’appareil', () => {
  const id = M.newId(n => Uint8Array.from({ length: n }, (_, i) => i * 37));
  assert.match(id, /^a_[a-z0-9]{20}$/);
  assert.ok(M.isId(id));
  for (const bad of ['a_short', 'b_abcdefghijklmnop', 'a_ABCDEFGHIJKLMNOPQR', 'a_' + 'x'.repeat(33)]) assert.equal(M.isId(bad), false, bad);
});

test('corps complet : exactement les champs du contrat, rien d’autre', () => {
  const r = M.build({ id: 'a_abcdefghij0123456789', note: 4, genre: 'idee', texte: '  J’aimerais être prévenu.  ', email: ' lea@exemple.fr ', t: 21000.4, site: '' }, ctx);
  assert.equal(r.ok, true);
  assert.deepEqual(r.payload, { id: 'a_abcdefghij0123456789', note: 4, genre: 'idee', texte: 'J’aimerais être prévenu.', email: 'lea@exemple.fr', choix: null,
    contexte: { v: '1.5.0', p: 'ios', l: 'fr', e: 'commu', s: null }, t: 21000, site: '' });
  assert.ok(Buffer.byteLength(JSON.stringify(r.payload)) <= M.CORPS_MAX);
});

test('même identifiant pour un nouvel essai ; un identifiant invalide est remplacé', () => {
  const a = M.build({ id: 'a_abcdefghij0123456789', texte: 'Bonjour à toi' }, ctx), b = M.build({ id: 'a_abcdefghij0123456789', texte: 'Bonjour à toi' }, ctx);
  assert.equal(a.payload.id, b.payload.id);
  assert.match(M.build({ id: 'pas-un-id', texte: 'Bonjour' }, ctx).payload.id, /^a_[a-z0-9]{20}$/);
});

test('il faut un texte OU un choix ; texte de 3 à 1000 caractères', () => {
  assert.equal(M.build({ texte: '' }, ctx).errors.texte, 'vide');
  assert.equal(M.build({ texte: '  ok ' }, ctx).errors.texte, 'court');
  assert.equal(M.build({ texte: 'abc' }, ctx).ok, true);
  assert.equal(M.build({ texte: 'x'.repeat(1000) }, ctx).ok, true);
  assert.equal(M.build({ texte: 'x'.repeat(1001) }, ctx).errors.texte, 'long');
  const q = M.build({ choix: 'previsions' }, { ...ctx, e: 'question' });
  assert.equal(q.ok, true); assert.equal(q.payload.texte, null); assert.equal(q.payload.choix, 'previsions');
  assert.equal(M.build({ choix: 'inconnu' }, ctx).errors.texte, 'vide', 'choix hors liste : ignoré');
});

test('caractères de contrôle retirés, retours à la ligne gardés', () => {
  const r = M.build({ texte: 'Ligne 1\r\nLigne\u0000 2\u0007 ' }, ctx);
  assert.equal(r.payload.texte, 'Ligne 1\nLigne 2');
});

test('e-mail facultatif, forme stricte (aucun espace, retour à la ligne ni caractère de contrôle)', () => {
  assert.equal(M.build({ texte: 'Bonjour', email: '' }, ctx).payload.email, null);
  for (const ok of ['lea@exemple.fr', 'a.b+c@sous.domaine.co', "o'neil@mail.ie"]) assert.equal(M.isEmail(ok), true, ok);
  for (const bad of ['lea@exemple', 'lea exemple@x.fr', 'lea@x.fr\nBcc: a@b.c', 'lea@@x.fr', '@x.fr', 'lea@x..fr', '.lea@x.fr', 'a@' + 'b'.repeat(250) + '.fr'])
    assert.equal(M.isEmail(bad), false, JSON.stringify(bad));
  const r = M.build({ texte: 'Bonjour', email: 'lea@exemple' }, ctx);
  assert.equal(r.ok, false); assert.equal(r.errors.email, 'forme');
});

test('note facultative de 1 à 5, type en liste fermée', () => {
  assert.equal(M.build({ texte: 'Bonjour', note: 0 }, ctx).payload.note, null);
  assert.equal(M.build({ texte: 'Bonjour', note: 6 }, ctx).payload.note, null);
  assert.equal(M.build({ texte: 'Bonjour', note: '5' }, ctx).payload.note, null);
  assert.equal(M.build({ texte: 'Bonjour', note: 5 }, ctx).payload.note, 5);
  assert.equal(M.build({ texte: 'Bonjour', genre: 'spam' }, ctx).payload.genre, null);
  assert.equal(M.build({ texte: 'Bonjour', genre: 'spot_souci' }, ctx).payload.genre, 'spot_souci');
});

test('contexte en liste fermée : version, plateforme, langue, écran, spot du catalogue seulement', () => {
  assert.deepEqual(M.contexte({ v: '1.5.0', p: 'ios', l: 'es', e: 'spot', s: 'hossegor' }), { v: '1.5.0', p: 'ios', l: 'es', e: 'spot', s: 'hossegor' });
  assert.deepEqual(M.contexte({ v: '<script>', p: 'android', l: 'de', e: 'admin', s: 'Hossegor!' }), { v: M.WEB_VERSION, p: 'web', l: 'fr', e: 'commu', s: null });
  assert.equal(M.contexte({ s: 'custom-ma-crique-123' }).s, null, 'un spot personnel ne part jamais');
  assert.equal(M.contexte({ s: 'x'.repeat(65) }).s, null);
  assert.match(M.WEB_VERSION, /^\d+\.\d+\.\d+$/);
});

test('champ piège et chronomètre transmis tels quels (le serveur décide)', () => {
  const r = M.build({ texte: 'Bonjour', site: 'http://spam.example', t: 800 }, ctx);
  assert.equal(r.payload.site, 'http://spam.example'); assert.equal(r.payload.t, 800);
  assert.equal(M.build({ texte: 'Bonjour', t: -5 }, ctx).payload.t, 0);
});

test('réponses : 202 accepté ; 429 trop vite ; pas de réseau ; 400, 413, 503 et le reste : échec visible', () => {
  assert.equal(M.outcome(202), 'ok'); assert.equal(M.outcome(200), 'ok');
  assert.equal(M.outcome(429), 'trop_vite');
  assert.equal(M.outcome(0), 'reseau');
  for (const s of [400, 403, 404, 413, 500, 503]) assert.equal(M.outcome(s), 'echec', String(s));
});
