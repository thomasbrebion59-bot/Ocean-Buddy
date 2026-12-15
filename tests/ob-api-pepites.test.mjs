/* Worker ob-api : B. Pépites et spots secrets (server/ob-api/TRIBU-CONTRAT.md § B).
   Les membres, pseudos, lieux et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from '../server/ob-api/src/index.js';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { construirePositions, texteModule } from '../server/ob-api/scripts/build-spot-positions.mjs';
import { distanceM } from '../server/ob-api/src/pepites-zone.js';
import { serverDir } from './ob-api-helpers.mjs';
import { jpegAvecExif } from './retours-fixtures.mjs';
import { envOuvert, membre, retour, vieillirRetours, nid, compter, subDe, clock, devEnv, device, envoyer, fakeR2, SPOT, SPOT2, OWNER, DAY } from './communaute-helpers.mjs';

const [SLAT, SLON] = POSITIONS[SPOT];
const VRAI = { lat: Math.round((SLAT + 0.012) * 1e5) / 1e5, lon: Math.round((SLON + 0.008) * 1e5) / 1e5 };
function corps(extra = {}) {
  return { id: nid('g'), spot: SPOT, type: 'secret', ambiance: 'sauvage', activite: 'surf', niveauMin: 'intermediaire', danger: 'courant_fort',
    texte: 'Pic de sable derrière la dune, meilleur à marée montante.', position: VRAI, visibilite: 'public', tribus: [], signe: false,
    photo: { type: 'image/jpeg', octets: 300 }, ...extra };
}
const pepite = (extra = {}) => corps({ type: 'pepite', categorie: 'manger', ambiance: undefined, activite: undefined, niveauMin: undefined, danger: undefined,
  texte: 'Crêpes au comptoir, ouvert tôt.', ...extra });
const lire = (d, spot = SPOT) => d.call('GET', `/api/v1/pepites?spot=${spot}`);
const position = (d, id) => d.call('GET', `/api/v1/pepites/position?id=${id}`);
const decider = (owner, action, cible, motif) => owner.call('POST', '/api/v1/moderation', { action, cible, ...(motif ? { motif } : {}) });
/** Déposer + envoyer la photo (+ valider si owner donné). */
async function deposer(w, env, d, b, owner) {
  const r = await d.call('POST', '/api/v1/pepites', b);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const e = await envoyer(w, env, d, r.data.photo.envoi, jpegAvecExif());
  assert.equal(e.status, 200, JSON.stringify(e.data));
  if (owner) assert.equal((await decider(owner, 'valider_pepite', b.id)).status, 200);
  return r.data;
}

test('fermé par défaut : PEPITES_OUVERTES="0", ou sans RETOURS_OUVERTS="1", ou sans la liaison R2 ; wrangler.toml livre tout à "0"', async () => {
  const toml = readFileSync(join(serverDir, 'wrangler.toml'), 'utf8');
  for (const k of ['QUESTIONS_OUVERTES', 'PEPITES_OUVERTES', 'TRIBUS_OUVERTES']) assert.match(toml, new RegExp(`^${k} = "0"$`, 'm'));
  assert.match(toml, /^QUESTIONS_RELECTURE = "1"$/m);
  assert.match(toml, /^PEPITES_FILE_MAX = "200"$/m);
  assert.doesNotMatch(toml, /^TRIBUS_LIEN_CLE\s*=/m, 'aucun secret dans le fichier');
  const essai = readFileSync(join(serverDir, 'wrangler.essai.toml'), 'utf8');
  for (const k of ['QUESTIONS_OUVERTES', 'PEPITES_OUVERTES', 'TRIBUS_OUVERTES']) assert.match(essai, new RegExp(`^${k} = "0"$`, 'm'));
  const w = createWorker();
  for (const extra of [{ PEPITES_OUVERTES: undefined }, { PEPITES_OUVERTES: '0' }, { PEPITES_OUVERTES: 'yes' }, { RETOURS_OUVERTS: '0' }, { RETOURS_PHOTOS: undefined }]) {
    const env = await envOuvert(extra);
    const d = await membre(w, env, 'lea@example.com', { profil: env.RETOURS_OUVERTS === '1' });
    assert.deepEqual((await lire(d)).data, { spot: SPOT, ouvert: false, pepites: [], secrets: [], gardien: null });
    assert.equal((await d.call('GET', '/api/v1/pepites/etat')).data.ouvert, false);
    const p = await d.call('POST', '/api/v1/pepites', corps());
    assert.deepEqual([p.status, p.data.error], [503, 'pepites_fermees']);
    assert.equal(compter(env, 'pepites'), 0);
  }
});

test('déposer : profil exigé, validation stricte, 30 km au plus, photo réservée dans le même appel, renvoi sans doublon', async () => {
  const w = createWorker(), env = await envOuvert();
  const sans = await membre(w, env, 'sans@example.com', { profil: false });
  assert.deepEqual((await sans.call('POST', '/api/v1/pepites', corps())).data, { error: 'profil_requis' });
  const lea = await membre(w, env, 'lea@example.com');
  const mauvais = [
    [{ type: 'autre' }, 400, 'champ_invalide'], [{ ambiance: 'fete' }, 400, 'champ_invalide'], [{ niveauMin: 'pro' }, 400, 'champ_invalide'],
    [{ categorie: 'manger' }, 400, 'champ_invalide'], [{ danger: 'requins' }, 400, 'champ_invalide'], [{ visibilite: 'amis' }, 400, 'champ_invalide'],
    [{ visibilite: 'tribu', tribus: [] }, 400, 'champ_invalide'], [{ position: { lat: 'x', lon: 1 } }, 400, 'champ_invalide'],
    [{ position: { lat: SLAT + 0.5, lon: SLON } }, 400, 'trop_loin'], [{ spot: 'spot-inexistant' }, 400, 'spot_inconnu'],
    [{ photo: { type: 'image/gif', octets: 10 } }, 415, 'photo_type'], [{ photo: { type: 'image/jpeg', octets: 9_000_000 } }, 413, 'photo_trop_lourde'],
    [{ signe: true }, 400, 'pseudo_requis'], [{ visibilite: 'tribu', tribus: ['t_0000000000000000aa'] }, 400, 'tribu_inconnue'],
  ];
  for (const [m, status, code] of mauvais) {
    const r = await lea.call('POST', '/api/v1/pepites', corps(m));
    assert.deepEqual([r.status, r.data.error], [status, code], JSON.stringify(m));
  }
  for (const [texte, raison] of [['x'.repeat(91), 'longueur'], ['Rendez-vous sur monspot.fr', 'lien'], ['43.6721, -1.4432 au bout', 'coordonnees'], ['', 'longueur']])
    assert.deepEqual((await lea.call('POST', '/api/v1/pepites', corps({ texte }))).data, { error: 'texte_refuse', raison }, texte);
  assert.equal(compter(env, 'pepites'), 0);
  const b = corps();
  const r = await lea.call('POST', '/api/v1/pepites', b);
  assert.equal(r.status, 201);
  assert.equal(r.data.statut, 'en_attente');
  assert.match(r.data.photo.envoi, /^\/api\/v1\/pepites\/photo\?id=p_/);
  const z = r.data.zone;
  assert.ok(z.rayon >= 3000 && z.rayon <= 5000);
  assert.ok(distanceM(VRAI.lat, VRAI.lon, z.lat, z.lon) < z.rayon, 'le vrai point est dans le cercle');
  assert.ok(distanceM(VRAI.lat, VRAI.lon, z.lat, z.lon) > 1, 'jamais au centre');
  assert.notDeepEqual([z.lat, z.lon], [VRAI.lat, VRAI.lon]);
  const again = await lea.call('POST', '/api/v1/pepites', b);
  assert.equal(again.status, 200); assert.deepEqual(again.data.zone, z, 'zone figée : la même à chaque fois');
  assert.equal(compter(env, 'pepites'), 1);
  const marco = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await marco.call('POST', '/api/v1/pepites', b)).data, { error: 'deja_publie' });
  // Une pépite (lieu autour du spot) n'a pas de zone, seulement une distance.
  const p = await lea.call('POST', '/api/v1/pepites', pepite());
  assert.equal(p.data.zone, null);
  assert.equal(env.DB.raw.prepare('SELECT distance_km FROM pepites WHERE id = ?').get(p.data.id).distance_km, Math.max(1, Math.round(distanceM(VRAI.lat, VRAI.lon, SLAT, SLON) / 1000)));
});

test('photo : type réel vérifié, métadonnées et GPS retirés avant stockage ; envoi expiré ; invisible avant validation', async () => {
  const c = clock(), w = createWorker({ now: c.now }), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const lea = await membre(w, env, 'lea@example.com'), marco = await membre(w, env, 'marco@example.com');
  const b = corps();
  const r = await lea.call('POST', '/api/v1/pepites', b);
  assert.equal((await envoyer(w, env, marco, r.data.photo.envoi, jpegAvecExif())).status, 404, 'seulement l’auteur');
  assert.equal((await envoyer(w, env, lea, r.data.photo.envoi, jpegAvecExif(), 'image/png')).status, 415);
  assert.equal((await envoyer(w, env, lea, r.data.photo.envoi, new TextEncoder().encode('pas une image'))).status, 415);
  assert.deepEqual((await envoyer(w, env, lea, r.data.photo.envoi, jpegAvecExif())).data, { photo: r.data.photo.id, etat: 'attente' });
  const [stocke] = [...r2.m.values()];
  const texte = new TextDecoder('latin1').decode(stocke.bytes);
  assert.ok(!texte.includes('GPS') && !texte.includes('Exif') && !texte.includes('iPhone') && !texte.includes('commentaire'), 'aucune métadonnée');
  assert.equal((await envoyer(w, env, lea, r.data.photo.envoi, jpegAvecExif())).status, 409, 'un seul envoi');
  assert.equal((await device(w, env).call('GET', r.data.photo.envoi)).status, 404, 'photo non validée : invisible');
  assert.equal((await lea.call('GET', r.data.photo.envoi)).status, 404, 'même pour l’auteur avant validation');
  const b2 = corps({ texte: 'Un autre coin tranquille au nord.' });
  const r2b = await lea.call('POST', '/api/v1/pepites', b2);
  c.t += 2 * 3_600_000;
  await lea.login('lea@example.com');
  assert.deepEqual((await envoyer(w, env, lea, r2b.data.photo.envoi, jpegAvecExif())).data, { error: 'envoi_expire' });
});

test('position exacte : JAMAIS dans les listes ; 404 identique pour « n’existe pas » et « pas le droit » ; auteur, et fondateur pendant la relecture seulement', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), marco = await membre(w, env, 'marco@example.com');
  const s = corps({ signe: true });
  await deposer(w, env, lea, s);
  const p = pepite();
  await deposer(w, env, lea, p);
  // Avant validation : rien de public.
  assert.deepEqual((await lire(marco)).data.secrets, []);
  const file = (await owner.call('GET', '/api/v1/moderation')).data;
  const fp = file.pepites.find((x) => x.id === s.id);
  assert.deepEqual(fp.position, VRAI, 'le fondateur voit la position exacte pour la relecture');
  assert.ok(fp.photo.url);
  assert.equal((await owner.call('GET', fp.photo.url)).status, 200, 'le fondateur voit la photo en attente');
  assert.equal((await position(owner, s.id)).status, 200, 'le fondateur a la position pendant la relecture');
  await decider(owner, 'valider_pepite', s.id);
  await decider(owner, 'valider_pepite', p.id);
  const anon = device(w, env, { origin: null, ip: '203.0.113.90' });
  const l = await lire(anon);
  assert.equal(l.res.headers.get('cache-control'), 'public, max-age=60');
  assert.equal(l.data.secrets.length, 1); assert.equal(l.data.pepites.length, 1);
  const sec = l.data.secrets[0];
  assert.deepEqual(Object.keys(sec).sort(), ['acces', 'activite', 'ambiance', 'auteur', 'danger', 'id', 'mercis', 'mienne', 'monMerci', 'niveauMin', 'peutDemander', 'photo', 'pourquoi', 'region', 'texte', 'tribu', 'zone'].sort());
  assert.deepEqual([sec.acces, sec.peutDemander, sec.pourquoi], ['aucun', false, 'compte']);
  assert.equal(sec.region, POSITIONS[SPOT][2]);
  assert.deepEqual(Object.keys(l.data.pepites[0]).sort(), ['auteur', 'categorie', 'distanceKm', 'id', 'mercis', 'mienne', 'monMerci', 'photo', 'texte', 'tribu'].sort());
  const brut = JSON.stringify(l.data);
  for (const x of [String(VRAI.lat), String(VRAI.lon), '"lat":' + VRAI.lat]) assert.ok(!brut.includes(x), `position exacte dans la liste : ${x}`);
  assert.ok(!brut.includes('user_id') && !brut.includes(await subDe('lea@example.com')) && !brut.includes('lea@example.com'));
  // La photo validée est publique, sans métadonnées.
  const ph = await anon.call('GET', sec.photo.url);
  // Photo d'un secret : jamais dans un cache partagé (« Je suis du coin » doit la couper aussitôt) ; d'une pépite : 60 s.
  assert.equal(ph.status, 200); assert.equal(ph.res.headers.get('cache-control'), 'private, no-store');
  assert.equal((await anon.call('GET', l.data.pepites[0].photo.url)).res.headers.get('cache-control'), 'public, max-age=60');
  // Position : auteur oui ; anonyme, autre membre, id inconnu : la même réponse 404.
  const a = await position(lea, s.id);
  assert.deepEqual(a.data, { id: s.id, lat: VRAI.lat, lon: VRAI.lon }); assert.equal(a.res.headers.get('cache-control'), 'private, no-store');
  const refus = [await position(anon, s.id), await position(marco, s.id), await position(marco, nid('g')), await position(marco, 'n_importe'), await position(marco, p.id)];
  for (const r of refus) assert.deepEqual([r.status, r.data], [404, { error: 'introuvable' }]);
  assert.equal((await position(owner, s.id)).status, 404, 'relecture finie : le fondateur ne l’a plus (contrat § B.3)');
  await marco.call('POST', '/api/v1/pepites/signaler', { pepite: s.id, motif: 'faux' });
  assert.equal((await position(owner, s.id)).status, 200, 'signalée : de nouveau dans la file, le fondateur la revoit');
  // La zone ne change jamais d'une lecture à l'autre.
  assert.deepEqual((await lire(marco)).data.secrets[0].zone, sec.zone);
});

test('demander à l’auteur : pseudo, 3 retours publiés et non signalés, niveau compatible ; l’auteur SEUL décide ; accès retirable', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const s = corps({ niveauMin: 'expert' });
  await deposer(w, env, lea, s, owner);
  const demande = (d, extra = {}) => d.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: s.id, ...extra });
  const tom = await membre(w, env, 'tom@example.com');
  assert.deepEqual((await demande(tom)).data, { error: 'pseudo_requis' });
  assert.equal((await lire(tom)).data.secrets[0].pourquoi, 'pseudo');
  await tom.call('PUT', '/api/v1/profil/moi', { pseudo: 'Tom_kite' });
  assert.deepEqual((await demande(tom)).data, { error: 'demande_retours' });
  assert.equal((await lire(tom)).data.secrets[0].pourquoi, 'retours');
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) await retour(tom, SPOT2, date);
  // Retours publiés à l'instant : ils ne comptent pas encore (7 jours), sinon un compte neuf remplirait la condition en 3 appels.
  assert.deepEqual((await demande(tom)).data, { error: 'demande_retours' });
  assert.equal((await lire(tom)).data.secrets[0].pourquoi, 'retours');
  vieillirRetours(env);
  assert.equal((await lire(tom)).data.secrets[0].peutDemander, true);
  // Débutant : ne demande pas un secret « expert ».
  const deb = await membre(w, env, 'deb@example.com', { pseudo: 'Debutant1', niveau: 'debutant' });
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) await retour(deb, SPOT2, date);
  vieillirRetours(env);
  assert.deepEqual((await demande(deb)).data, { error: 'demande_niveau' });
  assert.equal((await lire(deb)).data.secrets[0].pourquoi, 'niveau');
  assert.deepEqual((await demande(lea)).data, { error: 'propre_secret' });
  const d = await demande(tom);
  assert.deepEqual([d.status, d.data.etat], [201, 'attente']);
  assert.deepEqual((await demande(tom)).data, { error: 'demande_existe' });
  assert.equal((await lire(tom)).data.secrets[0].acces, 'demande');
  // Aucun texte libre ; l'auteur voit pseudo, niveau, retours, mois d'inscription, badge vérifié.
  const recues = (await lea.call('GET', '/api/v1/pepites/demandes')).data.recues;
  assert.deepEqual(recues[0].demandeur, { pseudo: 'Tom_kite', niveau: 'intermediaire', retours: 3, membreDepuis: '2026-12', verifie: false });
  assert.ok(!JSON.stringify(recues).includes('tom@example.com'));
  // Personne d'autre ne décide : ni un autre membre, ni le fondateur.
  for (const x of [tom, owner, deb]) assert.equal((await x.call('POST', '/api/v1/pepites/demandes/decider', { demande: d.data.id, accepter: true })).status, 404);
  assert.equal((await position(tom, s.id)).status, 404);
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: d.data.id, accepter: true })).data, { id: d.data.id, etat: 'acceptee' });
  assert.equal((await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: d.data.id, accepter: false })).status, 409);
  assert.equal((await lire(tom)).data.secrets[0].acces, 'accepte');
  assert.deepEqual((await position(tom, s.id)).data, { id: s.id, lat: VRAI.lat, lon: VRAI.lon });
  assert.equal((await lea.call('GET', '/api/v1/pepites/miennes')).data.pepites[0].acces, 1);
  // L'auteur retire l'accès : tout de suite, et pas de nouvelle demande avant 90 jours.
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites/acces/retirer', { demande: d.data.id })).data, { ok: true });
  assert.equal((await position(tom, s.id)).status, 404);
  assert.deepEqual((await demande(tom)).data, { error: 'demande_refusee_recente' });
  assert.deepEqual((await tom.call('GET', '/api/v1/pepites/demandes')).data.envoyees[0].etat, 'refusee');
  // Un retour signalé ne compte plus.
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_dive' });
  const ids = [];
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) ids.push(await retour(ana, SPOT2, date));
  vieillirRetours(env);
  await tom.call('POST', '/api/v1/retours/signaler', { retour: ids[0], motif: 'faux' });
  assert.deepEqual((await demande(ana)).data, { error: 'demande_retours' });
});

test('« Je suis du coin » : un appui rend la pépite discrète et suspend les accès ; sur un spot, masque ses secrets jusqu’à l’examen', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const local = await membre(w, env, 'local@example.com');
  const s = corps();
  await deposer(w, env, lea, s, owner);
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) await retour(tom, SPOT2, date);
  vieillirRetours(env);
  const d = (await tom.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: s.id })).data.id;
  await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: d, accepter: true });
  assert.equal((await position(tom, s.id)).status, 200);
  const sansProfil = await membre(w, env, 'sp@example.com', { profil: false });
  assert.deepEqual((await sansProfil.call('POST', '/api/v1/pepites/local', { pepite: s.id })).data, { error: 'profil_requis' });
  assert.equal((await local.call('POST', '/api/v1/pepites/local', { pepite: s.id })).status, 202);
  assert.deepEqual((await lire(tom)).data.secrets, [], 'sort de toutes les listes');
  assert.equal((await position(tom, s.id)).status, 404, 'accès suspendu jusqu’à l’examen');
  const mienne = (await lea.call('GET', '/api/v1/pepites/miennes')).data.pepites[0];
  assert.deepEqual([mienne.statut, mienne.motif], ['discrete', 'local']);
  assert.equal((await position(lea, s.id)).status, 200, 'l’auteur garde sa position');
  const f = (await owner.call('GET', '/api/v1/moderation')).data;
  assert.ok(f.pepites.some((x) => x.id === s.id && x.statut === 'discrete'));
  assert.ok(f.locaux.some((x) => x.cible === s.id && x.cibleType === 'pepite' && x.spot === SPOT));
  await decider(owner, 'lever_discret', s.id);
  assert.equal((await position(tom, s.id)).status, 200);
  // Sur la fiche du spot : les secrets sont masqués aussitôt, rien ne change dans le catalogue.
  assert.equal((await local.call('POST', '/api/v1/pepites/local', { spot: SPOT })).status, 202);
  assert.deepEqual((await lire(tom)).data.secrets, []);
  assert.equal((await position(tom, s.id)).status, 404);
  assert.equal((await lire(lea)).data.secrets.length, 1, 'l’auteur voit toujours le sien');
  // Le fondateur garde le spot discret : les secrets deviennent « Moi seul », accès retirés.
  await decider(owner, 'garder_discret', SPOT);
  assert.equal((await lea.call('GET', '/api/v1/pepites/miennes')).data.pepites[0].visibilite, 'moi');
  assert.equal((await position(tom, s.id)).status, 404);
  // 5 alertes par jour et par compte au plus.
  const st = [];
  for (let i = 0; i < 5; i++) st.push((await local.call('POST', '/api/v1/pepites/local', { spot: SPOT2 })).status);
  assert.deepEqual(st, [202, 202, 202, 429, 429]);
});

test('visibilité « Ma tribu » et « Moi seul » : pas pour le public ; plus visible = retour en relecture, moins visible = immédiat', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const t = nid('t');
  assert.equal((await lea.call('POST', '/api/v1/tribus', { id: t, nom: 'Portugal entre potes', surnom: 'Léa' })).status, 201);
  const inv = await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, jours: 3, places: 2 });
  const jeton = inv.data.lien.split('#i=')[1];
  assert.equal((await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Tom' })).status, 200);
  const s = corps({ visibilite: 'tribu', tribus: [t] });
  await deposer(w, env, lea, s, owner);
  assert.deepEqual((await lire(ana)).data.secrets, [], 'pas pour le public');
  assert.deepEqual((await lire(device(w, env, { ip: '203.0.113.91' }))).data.secrets, []);
  const vu = (await lire(tom)).data.secrets[0];
  assert.deepEqual([vu.acces, vu.tribu], ['tribu', true]);
  assert.deepEqual((await position(tom, s.id)).data, { id: s.id, lat: VRAI.lat, lon: VRAI.lon }, 'tribu choisie : position exacte');
  assert.equal((await position(ana, s.id)).status, 404);
  assert.deepEqual((await tom.call('GET', `/api/v1/tribus/une?id=${t}`)).data.tribu.pepites, [s.id]);
  // Plus visible : en relecture. Moins visible : immédiat.
  const plus = await lea.call('POST', '/api/v1/pepites/visibilite', { id: s.id, visibilite: 'public', tribus: [t] });
  assert.deepEqual(plus.data, { id: s.id, visibilite: 'public', statut: 'en_attente' });
  assert.deepEqual((await lire(tom)).data.secrets, []);
  await decider(owner, 'valider_pepite', s.id);
  assert.equal((await lire(ana)).data.secrets.length, 1);
  const moins = await lea.call('POST', '/api/v1/pepites/visibilite', { id: s.id, visibilite: 'moi' });
  assert.deepEqual(moins.data, { id: s.id, visibilite: 'moi', statut: 'publiee' });
  assert.deepEqual((await lire(ana)).data.secrets, []); assert.deepEqual((await lire(tom)).data.secrets, []);
  assert.equal((await position(tom, s.id)).status, 404);
  assert.equal((await tom.call('POST', '/api/v1/pepites/visibilite', { id: s.id, visibilite: 'public' })).status, 404, 'seulement l’auteur');
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites/visibilite', { id: s.id, visibilite: 'tribu', tribus: ['t_0000000000000000zz'] })).data, { error: 'tribu_inconnue' });
});

test('merci, signalements (3 comptes masquent), Gardien du spot (5 « Merci » sur du SIGNÉ seulement), retirer', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), anon2 = await membre(w, env, 'anonyme@example.com');
  const p = pepite({ signe: true });
  await deposer(w, env, lea, p, owner);
  const q = pepite({ texte: 'Douches froides près du poste.', categorie: 'se_changer', signe: false });
  await deposer(w, env, anon2, q, owner);
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites/merci', { pepite: p.id })).data, { error: 'propre_pepite' });
  const fans = [];
  for (let i = 0; i < 5; i++) fans.push(await membre(w, env, `fan${i}@example.com`));
  for (const f of fans) {
    assert.equal((await f.call('POST', '/api/v1/pepites/merci', { pepite: p.id })).data.ok, true);
    await f.call('POST', '/api/v1/pepites/merci', { pepite: q.id });
  }
  const l = (await lire(fans[0])).data;
  // Le Gardien est rendu sans le nombre de « Merci » (GENS-CONTRAT.md § 2.5) ; le nombre reste en base.
  assert.deepEqual(l.gardien, { pseudo: 'Lea_surf' }, 'Gardien : contenu signé, 5 « Merci »');
  assert.equal(env.DB.raw.prepare('SELECT mercis FROM gardiens_spots WHERE spot_id = ?').get(SPOT).mercis, 5);
  assert.equal(l.pepites.find((x) => x.id === p.id).monMerci, true);
  assert.deepEqual((await fans[0].call('GET', `/api/v1/retours?spot=${SPOT}`)).data.synthese.gardien, { pseudo: 'Lea_surf' });
  // Passeport rendu public par Lea (nouveau profil privé par défaut, GENS-CONTRAT.md § 4.2).
  await lea.call('PUT', '/api/v1/profil/moi', { visibilite: { passeport: 'tous' } });
  assert.equal((await fans[0].call('GET', '/api/v1/profil?pseudo=Lea_surf')).data.gardien, true, 'vrai ou faux, jamais la liste de ses spots (GENS-CONTRAT.md G4)');
  await fans[0].call('POST', '/api/v1/pepites/merci', { pepite: p.id, merci: false });
  assert.equal((await lire(fans[0])).data.gardien, null, 'sous 5 « Merci », personne n’a le titre (la pépite non signée ne compte pas)');
  // 3 signalements de comptes différents : masquée.
  for (const f of fans.slice(0, 3)) assert.equal((await f.call('POST', '/api/v1/pepites/signaler', { pepite: q.id, motif: 'faux' })).status, 202);
  assert.ok(!(await lire(lea)).data.pepites.some((x) => x.id === q.id));
  assert.equal((await anon2.call('GET', '/api/v1/pepites/miennes')).data.pepites[0].statut, 'masquee');
  // Retirer : effacée pour de vrai, photo comprise (R2).
  assert.equal(r2.m.size, 2);
  assert.equal((await fans[0].call('POST', '/api/v1/pepites/retirer', { id: p.id })).status, 404);
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites/retirer', { id: p.id })).data, { ok: true });
  assert.equal(compter(env, 'pepites', 'id = ?', p.id), 0); assert.equal(compter(env, 'pepite_mercis', 'pepite_id = ?', p.id), 0);
  assert.equal(r2.m.size, 1); assert.equal(compter(env, 'photos_a_effacer'), 0);
});

test('modération : refus avec motif (zone sensible), photo effacée ; file plafonnée (503 file_pleine) ; budget du jour ; badge vérifié', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2, PEPITES_FILE_MAX: '2', PEPITES_BUDGET_JOUR: '3' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Ecole_surf' });
  const s = corps();
  await deposer(w, env, lea, s);
  assert.equal((await decider(owner, 'refuser_pepite', s.id, 'pas_un_motif')).status, 400);
  assert.equal((await decider(owner, 'refuser_pepite', s.id, 'zone_sensible')).status, 200);
  const m = (await lea.call('GET', '/api/v1/pepites/miennes')).data.pepites[0];
  assert.deepEqual([m.statut, m.motif, m.photo.etat], ['refusee', 'zone_sensible', 'refusee']);
  assert.equal(r2.m.size, 0, 'photo refusée effacée de R2');
  // File plafonnée à 2.
  assert.equal((await lea.call('POST', '/api/v1/pepites', pepite())).status, 201);
  assert.equal((await lea.call('POST', '/api/v1/pepites', pepite({ texte: 'Atelier de réparation de planches.', categorie: 'reparer' }))).status, 201);
  assert.deepEqual((await lea.call('POST', '/api/v1/pepites', pepite({ texte: 'Coucher de soleil depuis la digue.', categorie: 'coucher_soleil' }))).data, { error: 'file_pleine' });
  // Budget du jour : 3 dépôts pour tout le service.
  env.DB.raw.exec("UPDATE pepites SET statut = 'refusee'");
  const tom = await membre(w, env, 'tom@example.com');
  assert.deepEqual((await tom.call('POST', '/api/v1/pepites', pepite({ texte: 'Glaces artisanales au port.' }))).data, { error: 'pepites_pleines' });
  // Badge vérifié, posé à la main par pseudo ; visible sur le passeport.
  assert.equal((await lea.call('POST', '/api/v1/moderation', { action: 'verifier', cible: 'Ecole_surf' })).status, 404, 'fondateur seulement');
  assert.equal((await decider(owner, 'verifier', 'Ecole_surf')).status, 200);
  assert.equal((await tom.call('GET', '/api/v1/profil?pseudo=Ecole_surf')).data.verifie, true);
  assert.equal((await decider(owner, 'retirer_verifie', 'ecole_surf')).status, 200);
  assert.equal((await tom.call('GET', '/api/v1/profil?pseudo=Ecole_surf')).data.verifie, false);
  assert.equal((await decider(owner, 'verifier', 'Inconnu_x')).status, 404);
  const journal = JSON.stringify(env.DB.raw.prepare('SELECT * FROM journal_moderation').all());
  assert.ok(!journal.includes(await subDe('lea@example.com')), 'jamais d’identifiant de compte dans le journal');
});

test('tâche de nuit : relecture sans décision après 30 jours refusée, place de photo inutilisée effacée avec sa pépite, demandes expirées', async () => {
  const c = clock(), w = createWorker({ now: c.now }), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const vide = pepite({ texte: 'Jamais envoyée, la photo.' });
  assert.equal((await lea.call('POST', '/api/v1/pepites', vide)).status, 201);
  const attente = corps();
  await deposer(w, env, lea, attente);
  const s = corps({ texte: 'Gauche rapide derrière les rochers.' });
  await deposer(w, env, lea, s, owner);
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) await retour(tom, SPOT2, date);
  vieillirRetours(env);
  assert.equal((await tom.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: s.id })).status, 201);
  c.t += 2 * 3_600_000;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'pepites', 'id = ?', vide.id), 0, 'place inutilisée après 1 h : effacée avec sa pépite');
  c.t += 31 * DAY;
  await w.scheduled({}, env);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT statut, motif FROM pepites WHERE id = ?').get(attente.id) }, { statut: 'refusee', motif: 'delai' });
  assert.equal(env.DB.raw.prepare('SELECT etat FROM secret_demandes').get().etat, 'expiree');
  assert.equal(r2.m.size, 1, 'photo refusée par délai effacée de R2');
});

test('liste des positions du serveur : identique au catalogue (relancer build-spot-positions.mjs sinon)', () => {
  const catalogue = JSON.parse(readFileSync(join(serverDir, '..', '..', 'data', 'catalog.json'), 'utf8'));
  const attendu = construirePositions(catalogue);
  assert.deepEqual(POSITIONS, attendu);
  assert.equal(readFileSync(join(serverDir, 'src', 'spots-positions.js'), 'utf8'), texteModule(attendu));
  assert.equal(POSITIONS.hossegor?.[2], 'Hossegor');
});
