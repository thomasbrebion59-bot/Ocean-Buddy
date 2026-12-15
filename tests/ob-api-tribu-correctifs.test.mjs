/* Worker ob-api : correctifs de l'étape 2 après les relectures adverses du 8 déc. 2026 (TRIBU-CONTRAT.md, migration 0005).
   Chaque test reproduit un défaut relevé, puis vérifie la correction. Les membres, pseudos et textes ci-dessous sont des
   exemples qui n'existent QUE dans ce test. Les modèles de l'app lisent ici de VRAIES réponses du serveur. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createWorker } from '../server/ob-api/src/index.js';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { jpegAvecExif } from './retours-fixtures.mjs';
import { envOuvert, membre, retour, vieillirRetours, nid, compter, clock, envoyer, fakeR2, SPOT, SPOT2, SPOTS6, OWNER, DAY, ORIGIN } from './communaute-helpers.mjs';

const require = createRequire(import.meta.url);
// questions-model.js (app) lit encore les anciennes routes /questions*, retirées au lot (d) de GENS-CONTRAT.md : l'app doit
// passer sur /apports (type « question »). Ce test lit donc les questions par /apports, sans le modèle de l'app.
const P = require('../pepites-model.js'), T = require('../tribu-voyage-model.js');

const [SLAT, SLON] = POSITIONS[SPOT];
const VRAI = { lat: Math.round((SLAT + 0.012) * 1e5) / 1e5, lon: Math.round((SLON + 0.008) * 1e5) / 1e5 };
const secret = (extra = {}) => ({ id: nid('g'), spot: SPOT, type: 'secret', ambiance: 'sauvage', activite: 'surf', niveauMin: 'intermediaire', danger: null,
  texte: 'Pic de sable derrière la dune, à marée montante.', position: VRAI, visibilite: 'public', tribus: [], signe: false,
  photo: { type: 'image/jpeg', octets: 300 }, ...extra });
const lire = (d, spot = SPOT) => d.call('GET', `/api/v1/pepites?spot=${spot}`);
const position = (d, id) => d.call('GET', `/api/v1/pepites/position?id=${id}`);
const decider = (owner, action, cible, motif) => owner.call('POST', '/api/v1/moderation', { action, cible, ...(motif ? { motif } : {}) });
const visibilite = (d, id, v, tribus) => d.call('POST', '/api/v1/pepites/visibilite', { id, visibilite: v, ...(tribus ? { tribus } : {}) });
async function deposer(w, env, d, b, owner) {
  const r = await d.call('POST', '/api/v1/pepites', b);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal((await envoyer(w, env, d, r.data.photo.envoi, jpegAvecExif())).status, 200);
  if (owner) assert.equal((await decider(owner, 'valider_pepite', b.id)).status, 200);
  return r.data;
}
/** Tom a 3 retours de plus de 7 jours, demande le secret, Lea accepte. */
async function accesAccepte(env, lea, tom, id) {
  for (const date of ['2026-12-07', '2026-12-06', '2026-12-05']) await retour(tom, SPOT2, date);
  vieillirRetours(env);
  const dm = await tom.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: id });
  assert.equal(dm.status, 201, JSON.stringify(dm.data));
  assert.equal((await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: dm.data.id, accepter: true })).status, 200);
  assert.equal((await position(tom, id)).status, 200);
  return dm.data.id;
}

test('« Moi seul » ou « Ma tribu » : les accès accordés sont retirés tout de suite, la position exacte n’est plus servie', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const s = secret();
  await deposer(w, env, lea, s, owner);
  const dm = await accesAccepte(env, lea, tom, s.id);
  // Défaut reproduit (R2 / cas A) : avant la correction, GET /position répondait 200 avec lat/lon après « Moi seul ».
  assert.deepEqual((await visibilite(lea, s.id, 'moi')).data, { id: s.id, visibilite: 'moi', statut: 'publiee' });
  assert.deepEqual((await lire(tom)).data.secrets, []);
  assert.deepEqual([(await position(tom, s.id)).status, (await position(tom, s.id)).data], [404, { error: 'introuvable' }]);
  assert.equal((await tom.call('GET', '/api/v1/pepites/demandes')).data.envoyees.find((d) => d.id === dm).etat, 'retiree');
  assert.equal((await lea.call('GET', '/api/v1/pepites/miennes')).data.pepites[0].acces, 0);
  // Repasser en public : relecture, puis toujours rien pour Tom sans nouvelle demande acceptée.
  assert.equal((await visibilite(lea, s.id, 'public')).data.statut, 'en_attente');
  await decider(owner, 'valider_pepite', s.id);
  assert.equal((await position(tom, s.id)).status, 404);
  // « Ma tribu » : un membre accepté HORS de la tribu perd l'emplacement.
  const s2 = secret({ texte: 'Gauche cachée derrière les rochers.', position: { lat: VRAI.lat + 0.005, lon: VRAI.lon } });
  await deposer(w, env, lea, s2, owner);
  const dm2 = (await tom.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: s2.id })).data.id;
  await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: dm2, accepter: true });
  assert.equal((await position(tom, s2.id)).status, 200);
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Entre nous', surnom: 'Léa' })).data.tribu.id;
  assert.equal((await visibilite(lea, s2.id, 'tribu', [t])).status, 200);
  assert.equal((await position(tom, s2.id)).status, 404);
  assert.equal((await position(lea, s2.id)).status, 200, 'l’auteur garde toujours sa position');
});

test('tribu : un membre arrivé APRÈS le partage n’a pas l’emplacement tant que l’auteur ne le partage pas à nouveau', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal entre potes', surnom: 'Léa' })).data.tribu.id;
  const jeton = (await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, places: 3 })).data.lien.split('#i=')[1];
  c.t += 1000;
  assert.equal((await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Tom' })).status, 200);
  c.t += 1000;
  const s = secret({ visibilite: 'tribu', tribus: [t] });
  await deposer(w, env, lea, s, owner);
  assert.equal((await position(tom, s.id)).status, 200, 'présent au partage : il a l’emplacement');
  c.t += 1000;
  assert.equal((await ana.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Ana' })).status, 200);
  // Cas E de la relecture : le nouveau venu ne reçoit pas l'emplacement sans que l'auteur l'ait voulu.
  assert.equal((await position(ana, s.id)).status, 404);
  assert.equal((await lire(ana)).data.secrets[0].acces, 'aucun', 'il voit la vignette (zone floue) comme membre, sans le lieu');
  c.t += 1000;
  assert.deepEqual((await visibilite(lea, s.id, 'tribu', [t])).data.statut, 'publiee', 'partager à nouveau avec la même tribu : pas de relecture');
  assert.equal((await position(ana, s.id)).status, 200);
  assert.equal((await lire(ana)).data.secrets[0].acces, 'tribu');
});

test('nuit : une pépite rendue plus visible après 40 jours a 30 jours de relecture à partir de là (photo gardée)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const s = secret({ visibilite: 'moi' });
  await deposer(w, env, lea, s, owner);
  c.t += 40 * DAY;
  assert.equal((await lea.login('lea@example.com')).status, 200, 'session renouvelée 40 jours plus tard');
  // Défaut reproduit (R4) : avant la correction, la nuit suivante refusait la pépite (« delai ») et effaçait sa photo.
  assert.equal((await visibilite(lea, s.id, 'public')).data.statut, 'en_attente');
  await w.scheduled({}, env);
  let g = env.DB.raw.prepare('SELECT statut, motif FROM pepites WHERE id = ?').get(s.id);
  assert.deepEqual({ ...g }, { statut: 'en_attente', motif: null });
  assert.equal(r2.m.size, 1, 'la photo reste');
  c.t += 31 * DAY;
  await w.scheduled({}, env);
  g = env.DB.raw.prepare('SELECT statut, motif FROM pepites WHERE id = ?').get(s.id);
  assert.deepEqual({ ...g }, { statut: 'refusee', motif: 'delai' }, '30 jours sans décision après l’entrée en relecture : refusée');
});

test('« Je suis du coin » : budget global par jour (des comptes jetables ne cachent pas les secrets de tous les spots)', async () => {
  const w = createWorker(), env = await envOuvert({ LOCAUX_BUDGET_JOUR: '2' });
  const st = [];
  for (let i = 0; i < 3; i++) {
    const d = await membre(w, env, `local${i}@example.com`);
    const r = await d.call('POST', '/api/v1/pepites/local', { spot: SPOTS6[i] });
    st.push([r.status, r.data.error ?? null]);
  }
  assert.deepEqual(st, [[202, null], [202, null], [503, 'pepites_pleines']]);
  assert.equal(compter(env, 'alertes_locales'), 2);
});

test('masquer un auteur : seulement un contenu qu’on voit (404 sinon) ; contenus anonymes : une clé par contenu, rien ne les relie', async () => {
  const w = createWorker(), env = await envOuvert({ APPORTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), ana = await membre(w, env, 'ana@example.com'), b = await membre(w, env, 'bob@example.com');
  // Questions sur le modèle commun des apports (GENS-CONTRAT.md § 7) ; non signées.
  const q = async (d, spot, texte) => {
    const r = await d.call('POST', '/api/v1/apports', { id: nid('c'), type: 'question', spot, langue: 'fr', texte });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.id;
  };
  const q1 = await q(lea, SPOT, 'Le parking est-il payant en juillet ?'), q2 = await q(lea, SPOT2, 'Des douches près de la plage ?');
  const q3 = await q(ana, SPOT, 'Faut-il des chaussons pour les rochers ?');
  // En attente de relecture : personne d'autre ne le voit, donc 404 (avant : 200, la différence trahissait son existence).
  assert.equal((await b.call('POST', '/api/v1/blocages', { apport: q1 })).status, 404);
  for (const id of [q1, q2, q3]) await decider(owner, 'publier_apport', id);
  // Défaut reproduit (R3 / cas D) : avant, masquer q1 puis q2 laissait UNE clé (même auteur), puis 2 après q3.
  const n = [];
  for (const id of [q1, q2, q3]) n.push((await b.call('POST', '/api/v1/blocages', { apport: id })).data.auteurs.length);
  assert.deepEqual(n, [1, 2, 3], 'une clé par contenu anonyme : aucun appariement possible');
  // Pépite « Moi seul » d'un autre : invisible, donc 404.
  const s = secret({ visibilite: 'moi' });
  await deposer(w, env, lea, s, owner);
  assert.equal((await b.call('POST', '/api/v1/blocages', { pepite: s.id })).status, 404);
  assert.equal((await visibilite(lea, s.id, 'public')).status, 200);
  await decider(owner, 'valider_pepite', s.id);
  assert.equal((await b.call('POST', '/api/v1/blocages', { pepite: s.id })).status, 200);
  assert.deepEqual((await lire(b)).data.secrets, [], 'masqué pour lui');
  assert.equal((await lire(ana)).data.secrets.length, 1, 'visible pour les autres');
});

test('questions : le curseur « apres » doit être une question visible de CE spot (sinon il situerait une question cachée)', async () => {
  // Modèle commun des apports (GENS-CONTRAT.md § 7) : même règle de curseur que pour tout apport.
  const w = createWorker(), env = await envOuvert({ APPORTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), ana = await membre(w, env, 'ana@example.com');
  const poser = async (d, spot, texte) => (await d.call('POST', '/api/v1/apports', { id: nid('c'), type: 'question', spot, langue: 'fr', texte })).data.id;
  const a = await poser(lea, SPOT, 'Le parking est-il payant en juillet ?');
  await decider(owner, 'publier_apport', a);
  const ailleurs = await poser(ana, SPOT2, 'Des douches près de la plage ?');
  await decider(owner, 'publier_apport', ailleurs);
  const cachee = await poser(ana, SPOT, 'Faut-il des chaussons pour les rochers ?');
  const l = (apres) => lea.call('GET', `/api/v1/apports?spot=${SPOT}&type=question&apres=${apres}`);
  assert.deepEqual((await l(ailleurs)).data.apports, [], 'question d’un autre spot : page vide');
  assert.deepEqual((await l(cachee)).data.apports, [], 'question en attente : page vide');
  assert.equal((await lea.call('GET', `/api/v1/apports?spot=${SPOT}&type=question`)).data.apports.length, 1);
});

test('photo envoyée par morceaux, sans content-length : coupée dès 2 Mio dépassés (jamais lue en entier)', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com');
  const r = await lea.call('POST', '/api/v1/pepites', secret());
  let envoyes = 0;
  const flux = new ReadableStream({
    pull(ctrl) {
      if (envoyes >= 4 * 1024 * 1024) { ctrl.close(); return; }
      envoyes += 256 * 1024;
      ctrl.enqueue(new Uint8Array(256 * 1024));
    },
  });
  const res = await w.fetch(new Request('http://localhost:8787' + r.data.photo.envoi, { method: 'PUT', body: flux, duplex: 'half',
    headers: { origin: ORIGIN, 'x-ob-csrf': '1', 'content-type': 'image/jpeg', cookie: Object.entries(lea.jar).map(([k, v]) => `${k}=${v}`).join('; ') } }), env);
  assert.equal(res.status, 413);
  assert.ok(envoyes < 4 * 1024 * 1024, `lecture arrêtée en route (${envoyes} octets tirés)`);
});

test('les modèles de l’app lisent les VRAIES réponses du serveur : demandes (état), spot fermé, sac (clé, auteur), tribu fermée', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const s = secret();
  await deposer(w, env, lea, s, owner);
  // Liste : position exacte absente, zone sur la grille, acces lu.
  const l = P.lireListe((await lire(tom)).data, SPOT);
  assert.equal(l.ouvert, true); assert.equal(l.ferme, false); assert.equal(l.secrets.length, 1);
  assert.ok(!JSON.stringify(l).includes(String(VRAI.lat)));
  await accesAccepte(env, lea, tom, s.id);
  // Demandes reçues : l'état « acceptee » est gardé (avant : perdu, l'interface proposait Accepter → 409).
  const d = P.lireDemandes((await lea.call('GET', '/api/v1/pepites/demandes')).data);
  assert.deepEqual(d.recues.map((x) => [x.etat, x.aDecider, x.accesOuvert]), [['acceptee', false, true]]);
  assert.equal(P.lirePosition((await position(tom, s.id)).data, s.id).lat, VRAI.lat);
  assert.equal(P.lireMiennes((await lea.call('GET', '/api/v1/pepites/miennes')).data).pepites[0].acces, 1);
  // Photo : même plafond que le serveur.
  assert.equal(P.lireEtat((await lea.call('GET', '/api/v1/pepites/etat')).data).photoMaxOctets, P.PHOTO_MAX_OCTETS);
  // Spot fermé par la modération : « spot_ferme », jamais « Ajoute une pépite ».
  assert.equal((await decider(owner, 'fermer_spot', SPOT2, 'autre')).status, 200);
  assert.equal(P.vueSpot(P.lireListe((await lire(tom, SPOT2)).data, SPOT2)).etat, 'spot_ferme');
  // Questions : l'ancienne route est retirée (404) ; sur /apports, un spot fermé se lit « ferme: true » (l'app doit y passer).
  assert.equal((await tom.call('GET', `/api/v1/questions?spot=${SPOT2}`)).status, 404);
  // Tribu : une clé du sac que le serveur accepte n'est plus perdue ; ajoutePar dit qui peut retirer.
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal entre potes', surnom: 'Léa' })).data.tribu.id;
  const jeton = (await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t })).data.lien.split('#i=')[1];
  assert.equal((await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Tom' })).status, 200);
  assert.equal((await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'combi-3-2' })).status, 200);
  const vueTom = T.lireTribu((await tom.call('GET', `/api/v1/tribus/une?id=${t}`)).data);
  assert.deepEqual(vueTom.sac.map((o) => o.cle), ['combi-3-2']);
  assert.deepEqual(T.objetsSac(vueTom).map((o) => o.peutRetirer), [false], 'Tom n’a pas ajouté l’objet : pas de bouton (serveur : 403)');
  assert.deepEqual(T.objetsSac(T.lireTribu((await lea.call('GET', `/api/v1/tribus/une?id=${t}`)).data)).map((o) => o.peutRetirer), [true]);
  // Invitation sans « places » : le serveur prend les places libres.
  const inv = T.corpsInvitation({ tribu: t });
  assert.equal((await lea.call('POST', '/api/v1/tribus/invitations', inv.corps)).status, 201);
  // Tribu fermée par la modération.
  await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'insulte' });
  await decider(owner, 'masquer', t, 'insulte');
  const liste = T.lireListe((await tom.call('GET', '/api/v1/tribus')).data);
  assert.deepEqual(T.vueListe(liste).fermees, [{ id: t, message: 'Cette tribu a été fermée par la modération.' }]);
  const une = await tom.call('GET', `/api/v1/tribus/une?id=${t}`);
  assert.equal(T.issue(une.status, une.data).message, 'Cette tribu a été fermée par la modération.');
});
