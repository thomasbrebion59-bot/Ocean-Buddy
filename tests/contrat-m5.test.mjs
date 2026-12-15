/* Contrat moteur M5 (docs/interface/CONTRAT-MOTEUR.md) : pépites publiques par LISTE DE SPOTS (GET /pepites?spots=),
   « Merci » reçus et Gardien dans GET /profil/moi, badge « Membre fondateur » ; modèles purs pepites-model.js et
   community-model.js. Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createWorker } from '../server/ob-api/src/index.js';
import SPOTS from '../server/ob-api/src/spots-retours.js';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { jpegAvecExif } from './retours-fixtures.mjs';
import { envOuvert, membre, nid, envoyer, retour, SPOT, SPOT2, OWNER } from './communaute-helpers.mjs';

const require = createRequire(import.meta.url);
const P = require('../pepites-model.js');
const C = require('../community-model.js');

const pres = (spot) => { const [a, b] = POSITIONS[spot]; return { lat: Math.round((a + 0.01) * 1e5) / 1e5, lon: Math.round((b + 0.008) * 1e5) / 1e5 }; };
const pepite = (spot = SPOT, extra = {}) => ({ id: nid('g'), spot, type: 'pepite', categorie: 'manger', texte: 'Crêpes au comptoir, ouvert tôt.',
  position: pres(spot), visibilite: 'public', tribus: [], signe: false, photo: { type: 'image/jpeg', octets: 300 }, ...extra });
const secret = (spot = SPOT, extra = {}) => ({ id: nid('g'), spot, type: 'secret', ambiance: 'sauvage', activite: 'surf', niveauMin: 'intermediaire',
  texte: 'Pic de sable derrière la dune.', position: pres(spot), visibilite: 'public', tribus: [], signe: false, photo: { type: 'image/jpeg', octets: 300 }, ...extra });
async function deposer(w, env, d, b, owner) {
  const r = await d.call('POST', '/api/v1/pepites', b);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal((await envoyer(w, env, d, r.data.photo.envoi, jpegAvecExif())).status, 200);
  if (owner) assert.equal((await owner.call('POST', '/api/v1/moderation', { action: 'valider_pepite', cible: b.id })).status, 200);
  return b.id;
}
const lireSpots = (d, liste) => d.call('GET', `/api/v1/pepites?spots=${liste}`);
const HORS = Object.keys(SPOTS).find((k) => !POSITIONS[k]) ?? null;

test('serveur : GET /pepites?spots= fermé par défaut (mêmes interrupteurs), 200 vide avec ouvert:false', async () => {
  const w = createWorker();
  for (const extra of [{ PEPITES_OUVERTES: '0' }, { PEPITES_OUVERTES: undefined }, { RETOURS_OUVERTS: '0' }, { RETOURS_PHOTOS: undefined }]) {
    const env = await envOuvert(extra);
    const d = await membre(w, env, 'lea@example.com', { profil: env.RETOURS_OUVERTS === '1' });
    const r = await lireSpots(d, `${SPOT},${SPOT2}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.data, { spots: [SPOT, SPOT2], ouvert: false, pepites: [], gardiens: {} });
  }
});

test('serveur : validation de la liste (1 à 10 spots, format strict, pas avec ?spot=)', async () => {
  const w = createWorker(), env = await envOuvert();
  const d = await membre(w, env, 'lea@example.com');
  const onze = Array.from({ length: 11 }, (_, i) => `spot-${i}`).join(',');
  for (const q of ['', 'A,b', `${SPOT},,${SPOT2}`, onze, `${SPOT},../x`]) {
    const r = await lireSpots(d, q);
    assert.deepEqual([r.status, r.data.error], [400, 'champ_invalide'], q);
  }
  assert.equal((await d.call('GET', `/api/v1/pepites?spot=${SPOT}&spots=${SPOT2}`)).status, 400);
  // Doublons retirés ; spot inconnu : simplement absent, sans erreur.
  const r = await lireSpots(d, `${SPOT},${SPOT},spot-qui-n-existe-pas`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.data, { spots: [SPOT, 'spot-qui-n-existe-pas'], ouvert: true, pepites: [], gardiens: {} });
});

test('serveur : seulement les pépites publiques publiées, avec photo validée ; jamais secret, « Moi seul », position ni zone', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const marco = await membre(w, env, 'marco@example.com');
  const a = await deposer(w, env, lea, pepite(SPOT, { signe: true }), owner);
  const b = await deposer(w, env, lea, pepite(SPOT2, { texte: 'Douches froides près du poste.', categorie: 'se_changer' }), owner);
  const sec = await deposer(w, env, lea, secret(SPOT), owner);
  const moi = await deposer(w, env, lea, pepite(SPOT, { texte: 'Atelier de réparation au port.', categorie: 'reparer', visibilite: 'moi' }), owner);
  const attente = await deposer(w, env, lea, pepite(SPOT, { texte: 'Coin à l’abri derrière la digue.', categorie: 'abri_vent' })); // non validée
  const anonyme = (await lireSpots(marco, `${SPOT},${SPOT2}`)).data;
  assert.equal(anonyme.ouvert, true);
  const ids = anonyme.pepites.map((p) => p.id).sort();
  assert.deepEqual(ids, [a, b].sort());
  for (const x of [sec, moi, attente]) assert.ok(!ids.includes(x));
  const brut = JSON.stringify(anonyme);
  for (const interdit of ['"lat"', '"lon"', '"position"', '"zone"', '"secrets"', 'user_id']) assert.ok(!brut.includes(interdit), interdit);
  const pa = anonyme.pepites.find((p) => p.id === a);
  assert.deepEqual(Object.keys(pa).sort(), ['auteur', 'categorie', 'distanceKm', 'id', 'mercis', 'mienne', 'monMerci', 'photo', 'spot', 'texte']);
  assert.equal(pa.spot, SPOT);
  assert.equal(pa.auteur.pseudo, 'Lea_surf');
  assert.match(pa.photo.url, /^\/api\/v1\/pepites\/photo\?id=p_/);
  assert.equal(anonyme.pepites.find((p) => p.id === b).auteur.pseudo, null, 'non signée : pas de pseudo');
  // L'auteur lit sa pépite comme « mienne » ; un spot fermé par la modération disparaît de la liste.
  assert.equal((await lireSpots(lea, SPOT)).data.pepites.find((p) => p.id === a).mienne, true);
  env.DB.raw.prepare('INSERT INTO spots_sans_retours (spot_id, cree_le) VALUES (?, ?)').run(SPOT2, Date.now());
  assert.deepEqual((await lireSpots(marco, `${SPOT},${SPOT2}`)).data.pepites.map((p) => p.id), [a]);
  // Masquer cet auteur : sa pépite part de la liste du lecteur.
  assert.equal((await marco.call('POST', '/api/v1/blocages', { pepite: a })).status, 200);
  assert.deepEqual((await lireSpots(marco, SPOT)).data.pepites, []);
});

test('serveur : Gardien par spot dans la liste, « Merci » reçus et Gardien dans GET /profil/moi, badge fondateur', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const p = await deposer(w, env, lea, pepite(SPOT, { signe: true }), owner);
  const r = await retour(lea, SPOT, '2026-12-07', { signe: true });
  let moi = (await lea.call('GET', '/api/v1/profil/moi')).data;
  assert.equal(moi.mercisRecus, 0);
  assert.deepEqual(moi.gardien, []);
  assert.equal(moi.profil.fondateur, true, 'avant l’ouverture publique : membre fondateur');
  const fans = [];
  for (let i = 0; i < 4; i++) fans.push(await membre(w, env, `fan${i}@example.com`));
  for (const f of fans) assert.equal((await f.call('POST', '/api/v1/pepites/merci', { pepite: p })).data.ok, true);
  const merciRetour = await fans[0].call('POST', '/api/v1/retours/merci', { retour: r });
  assert.equal(merciRetour.status, 200, JSON.stringify(merciRetour.data));
  const l = (await lireSpots(fans[0], `${SPOT},${SPOT2}`)).data;
  // Le Gardien est rendu sans le nombre de « Merci » (GENS-CONTRAT.md § 2.5, lot b) : il reste en base.
  assert.deepEqual(l.gardiens, { [SPOT]: { pseudo: 'Lea_surf' } });
  assert.equal(env.DB.raw.prepare('SELECT mercis FROM gardiens_spots WHERE spot_id = ?').get(SPOT).mercis, 5);
  moi = (await lea.call('GET', '/api/v1/profil/moi')).data;
  assert.equal(moi.mercisRecus, 5, '4 sur la pépite + 1 sur le retour');
  assert.deepEqual(moi.gardien, [SPOT]);
  // Pépites fermées : les « Merci » des pépites ne comptent plus, le reste du profil marche.
  env.PEPITES_OUVERTES = '0';
  moi = (await lea.call('GET', '/api/v1/profil/moi')).data;
  assert.equal(moi.mercisRecus, 1, 'pépites fermées : seul le « Merci » du retour compte');
  assert.deepEqual((await lireSpots(fans[0], SPOT)).data, { spots: [SPOT], ouvert: false, pepites: [], gardiens: {} });
});

test('serveur : GET /profil/moi sans retours ouverts n’a ni mercisRecus ni gardien', async () => {
  const w = createWorker(), env = await envOuvert({ RETOURS_OUVERTS: '0', TRIBUS_OUVERTES: '1' });
  const d = await membre(w, env, 'lea@example.com', { profil: false });
  const r = await d.call('GET', '/api/v1/profil/moi');
  assert.equal(r.status, 200);
  assert.equal(r.data.ouvert, false);
  assert.equal(r.data.mercisRecus, undefined);
  assert.equal(r.data.gardien, undefined);
});

/* ---------- modèles purs ---------- */
const H = 'a'.repeat(20);
const pep = (id, spot, extra = {}) => ({ id, spot, categorie: 'manger', texte: 'Crêpes au comptoir, ouvert tôt.', distanceKm: 2,
  photo: { id: 'p_' + id.slice(2), url: '/api/v1/pepites/photo?id=p_' + id.slice(2) }, auteur: { h: H, pseudo: 'Lea_surf', verifie: false }, mercis: 3, ...extra });
const G1 = 'g_' + '1'.repeat(16), G2 = 'g_' + '2'.repeat(16), G3 = 'g_' + '3'.repeat(16), G4 = 'g_' + '4'.repeat(16);

test('modèle : cheminSpots borne à 10 spots valides sans doublon', () => {
  assert.equal(P.SPOTS_MAX, 10);
  assert.equal(P.cheminSpots(['hossegor', 'hossegor', 'Bad Id', 'uluwatu']), '/api/v1/pepites?spots=hossegor,uluwatu');
  assert.equal(P.cheminSpots(Array.from({ length: 15 }, (_, i) => 'spot' + i)).split(',').length, 10);
  for (const x of [null, undefined, [], 'hossegor', [null, 3, {}], {}]) assert.equal(P.cheminSpots(x), null);
});

test('modèle : lireListeSpots fermé par défaut, filtre champ par champ, jamais de position', () => {
  for (const d of [null, undefined, {}, [], 'x', { ouvert: 'true' }, { ouvert: 1, pepites: [pep(G1, 'hossegor')] }, { ouvert: true }])
    assert.deepEqual(P.lireListeSpots(d, d && d.spots), { ouvert: false });
  assert.deepEqual(P.lireListeSpots({ ouvert: true, spots: [] }, []), { ouvert: false }, 'aucune demande : rien');
  const data = { ouvert: true, spots: ['hossegor', 'uluwatu'],
    pepites: [
      pep(G1, 'hossegor', { lat: 43.6, lon: -1.4, position: { lat: 1, lon: 2 }, zone: { lat: 1, lon: 2, rayon: 4000 } }),
      pep(G2, 'autre-spot'), // pas demandé
      pep(G3, 'uluwatu', { tribu: true }), // jamais une pépite de tribu ici
      { ...pep(G4, 'uluwatu'), type: 'secret' },
      pep(G1, 'hossegor'), // doublon
      null, 'x', pep('g_bad', 'hossegor'),
    ],
    gardiens: { hossegor: { pseudo: 'Lea_surf', mercis: 7 }, uluwatu: { pseudo: 'Lea_surf', mercis: 2 }, autre: { pseudo: 'Marco', mercis: 9 }, __proto__: null } };
  const l = P.lireListeSpots(data, ['hossegor', 'uluwatu']);
  assert.equal(l.ouvert, true);
  assert.deepEqual(l.spots, ['hossegor', 'uluwatu']);
  assert.deepEqual(l.pepites.map((p) => p.id), [G1]);
  const s = JSON.stringify(l);
  for (const interdit of ['"lat"', '"lon"', '"position"', '"zone"']) assert.ok(!s.includes(interdit), interdit);
  assert.equal(l.pepites[0].spot, 'hossegor');
  assert.deepEqual(l.gardiens, { hossegor: { pseudo: 'Lea_surf', mercis: 7 } }, 'sous 5 « Merci » ou hors demande : pas de Gardien');
  assert.doesNotThrow(() => P.lireListeSpots({ ouvert: true, spots: ['hossegor'], pepites: 'x', gardiens: [1] }));
  assert.deepEqual(P.lireListeSpots({ ouvert: true, spots: ['hossegor'], pepites: 'x', gardiens: [1] }).pepites, []);
});

test('modèle : vueSpots ferme, vide (rien à montrer), plein borné par spot et au total, masques', () => {
  for (const x of [null, undefined, {}, { ouvert: false }]) assert.deepEqual(P.vueSpots(x), { etat: 'ferme' });
  assert.deepEqual(P.vueSpots({ ouvert: true, spots: ['hossegor'], pepites: [], gardiens: {} }), { etat: 'vide' });
  const ids = Array.from({ length: 9 }, (_, i) => 'g_' + String(i).repeat(16));
  const lect = P.lireListeSpots({ ouvert: true, spots: ['hossegor', 'uluwatu'],
    pepites: [...ids.slice(0, 5).map((id) => pep(id, 'hossegor')), ...ids.slice(5).map((id) => pep(id, 'uluwatu', { auteur: { h: 'b'.repeat(20), pseudo: null } }))],
    gardiens: { uluwatu: { pseudo: 'Lea_surf', mercis: 5 } } });
  const v = P.vueSpots(lect, { traduire: (s) => (s === 'Pépites du coin' ? 'Local gems' : s) });
  assert.equal(v.etat, 'plein');
  assert.equal(v.titre, 'Local gems');
  assert.equal(v.pepites.length, 6);
  assert.equal(v.pepites.filter((p) => p.spot === 'hossegor').length, 3);
  assert.equal(v.pepites[0].distance, '2 km');
  assert.equal(v.pepites.find((p) => p.spot === 'uluwatu').auteurNom, 'Un membre');
  assert.deepEqual(v.gardiens, { uluwatu: { titre: 'Gardien du spot', pseudo: 'Lea_surf', mercis: 5 } });
  assert.equal(P.vueSpots(lect, { max: 2, parSpot: 1 }).pepites.length, 2);
  const m = P.vueSpots(lect, { masques: [H] });
  assert.ok(m.pepites.every((p) => p.spot === 'uluwatu'));
  assert.doesNotThrow(() => P.vueSpots({ ouvert: true, pepites: 'x', gardiens: 'y' }));
  assert.deepEqual(P.vueSpots({ ouvert: true, pepites: 'x', gardiens: 'y' }), { etat: 'vide' });
});

test('modèle : reconnaissance (fondateur, « Merci » reçus, Gardien) fermée par défaut, jamais « 0 »', () => {
  for (const d of [null, undefined, {}, { ouvert: false, profil: { fondateur: true } }, { ouvert: true }, { ouvert: true, profil: null }, 'x'])
    assert.deepEqual(C.lireReconnaissance(d), { ouvert: false });
  for (const x of [null, undefined, {}, { ouvert: false }]) assert.deepEqual(C.vueReconnaissance(x), { etat: 'ferme' });
  const rien = C.lireReconnaissance({ ouvert: true, profil: { fondateur: false }, mercisRecus: 0, gardien: [] });
  assert.deepEqual(rien, { ouvert: true, fondateur: false, mercisRecus: 0, gardien: [] });
  assert.deepEqual(C.vueReconnaissance(rien), { etat: 'vide' });
  const inconnu = C.lireReconnaissance({ ouvert: true, profil: { fondateur: false }, mercisRecus: -3, gardien: 'x' });
  assert.equal(inconnu.mercisRecus, null);
  assert.deepEqual(inconnu.gardien, []);
  const plein = C.lireReconnaissance({ ouvert: true, profil: { fondateur: true }, mercisRecus: 12, gardien: ['hossegor', 'hossegor', 'Bad Id', 'uluwatu'] });
  const v = C.vueReconnaissance(plein);
  assert.deepEqual(v, { etat: 'plein', fondateur: { libelle: 'Membre fondateur' }, mercis: { n: 12, texte: '12 « Merci » reçus' },
    gardien: { titre: 'Gardien du spot', spots: ['hossegor', 'uluwatu'] } });
  assert.equal(C.vueReconnaissance({ ...plein, mercisRecus: 1 }).mercis.texte, '1 « Merci » reçu');
  assert.equal(C.vueReconnaissance({ ...plein, mercisRecus: 0 }).mercis, null);
  const en = C.vueReconnaissance(plein, { traduire: (s) => ({ '{0} « Merci » reçus': '{0} “Thanks” received' })[s] });
  assert.equal(en.mercis.texte, '12 “Thanks” received');
  for (const s of Object.values(C.RECONNAISSANCE)) assert.ok(C.textes().includes(s));
});
