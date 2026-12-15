/* Worker ob-api : le contenu des gens (server/ob-api/GENS-CONTRAT.md, lot a, première moitié : les contenus).
   Chaque test porte le numéro du § 9 qu'il couvre. Les membres, pseudos, établissements et textes ci-dessous sont des
   exemples qui n'existent QUE dans ce test. La partie « personnes » (âge, blocage réciproque, signaler une personne, bannis,
   contestation, alertes, export et suppression) a ses propres tests. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../server/ob-api/src/index.js';
import LIEUX from '../server/ob-api/src/lieux-index.js';
import { construireLieux, texteModule, PAYS_ISO } from '../server/ob-api/scripts/build-lieux.mjs';
import { serverDir } from './ob-api-helpers.mjs';
import { envOuvert, membre, nid, compter, clock, device, subDe, SPOT, SPOT2, SPOTS6, OWNER, DAY } from './communaute-helpers.mjs';

const ouvert = (extra = {}) => envOuvert({ APPORTS_OUVERTS: '1', GENS_CONTENUS_OUVERTS: '1', ...extra });
const decider = (owner, action, cible, extra = {}) => owner.call('POST', '/api/v1/moderation', { action, cible, ...extra });
const lire = (d, q) => d.call('GET', `/api/v1/apports?${q}`);
const poster = (d, corps) => d.call('POST', '/api/v1/apports', { id: nid('c'), ...corps });
const TOUT = { vecu: true, faits: true, personne: true, promotion: true };
// L'horloge des tests part du 8 décembre 2026 : « vécu » en novembre 2026.
const BON_PLAN = { type: 'bon_plan', spot: SPOT, sujet: 'manger', origine: 'jy_etais', vise: 'aucun', langue: 'fr', texte: 'Petite cantine derrière la plage, poisson grillé du jour à midi.' };
const PIEGE = { type: 'piege', pays: 'PT', sujet: 'transport', origine: 'jy_etais', vise: 'aucun', vecu: '2026-11', langue: 'fr',
  texte: 'Les taxis de la gare demandent le double après minuit : fixez le prix avant de monter.' };
const COUTUME = { type: 'coutume', zone: 'pt-ericeira', sujet: 'politesse', origine: 'local', langue: 'fr', texte: 'On salue en entrant dans une petite boutique, même sans rien acheter.' };
const RECIT = { type: 'recit', pays: 'PT', origine: 'jy_etais', vecu: '2026-10', langue: 'fr',
  texte: 'Trois semaines de van le long de la côte, des sessions au lever du jour et des soupes de poisson le soir au village.' };
const L1 = 'l_loueurdetest000001', L2 = 'l_pointdeautest00002';
const ETABLISSEMENTS = { [L1]: { categorie: 'loueur', spot: SPOT }, [L2]: { categorie: 'point_eau', spot: SPOT } };
const CLES_INTERDITES = ['user_id', 'email', 'lat', 'lon', 'distance', 'note', 'moyenne', 'score', 'rang', 'etoiles'];
/** Toutes les clés d'une réponse, à toute profondeur. */
function cles(v, out = new Set()) {
  if (Array.isArray(v)) for (const x of v) cles(x, out);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); cles(x, out); }
  return out;
}
/** Publie et renvoie l'id ; controle facultatif. */
async function publie(owner, id, controle) {
  const r = await decider(owner, 'publier_apport', id, controle ? { controle } : {});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return id;
}
async function cree(d, corps) {
  const r = await poster(d, corps);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

test('§ 9 test 1 : la migration 0009 sur une base 0001 à 0008 remplie garde apports, mercis, signalements et exposés', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const fichiers = readdirSync(`${serverDir}/migrations`).sort();
  assert.ok(fichiers.includes('0009_gens_contrat.sql'));
  for (const f of fichiers.filter((x) => x < '0009')) db.exec(readFileSync(`${serverDir}/migrations/${f}`, 'utf8'));
  const t = Date.UTC(2026, 11, 1);
  for (const u of ['u-lea', 'u-tom']) {
    db.prepare('INSERT INTO accounts (user_id, created_at) VALUES (?, ?)').run(u, t);
    db.prepare("INSERT INTO profils_publics (user_id, regles_version, age_confirme_le, cree_le, maj_le) VALUES (?, '2026-12', ?, ?, ?)").run(u, t, t, t);
  }
  const A = 'c_0000000000000000aa', B = 'c_0000000000000000bb';
  db.prepare("INSERT INTO apports_spots (id, spot_id, user_id, type, rubrique, nature, origine, texte, texte_norme, signe, etat, cree_le, maj_le, verifie_le) VALUES (?, ?, 'u-lea', 'info', 'parking', 'ajout', 'jy_etais', 'Parking gratuit avant 9 h.', 'parking gratuit avant 9 h', 1, 'visible', ?, ?, ?)").run(A, SPOT, t, t, t);
  db.prepare("INSERT INTO apports_spots (id, spot_id, user_id, type, texte, texte_norme, etat, cree_le, maj_le) VALUES (?, ?, 'u-lea', 'commentaire', 'Beau spot au lever du jour.', 'beau spot au lever du jour', 'attente', ?, ?)").run(B, SPOT, t, t);
  db.prepare("INSERT INTO apport_mercis (apport_id, user_id, cree_le) VALUES (?, 'u-tom', ?)").run(A, t);
  db.prepare("INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, ouvert, cree_le) VALUES ('apport', ?, 'u-tom', 1, 'faux', 1, ?)").run(A, t);
  db.prepare("INSERT INTO signalements_suivi (id, user_id, cible_type, cible_id, motif, recu_le) VALUES ('s_000000000000000001', 'u-tom', 'apport', ?, 'faux', ?)").run(A, t);
  db.prepare("INSERT INTO decisions_motifs (id, user_id, cible_type, cible_id, decision, automatique, expose, cree_le) VALUES ('m_000000000000000001', 'u-lea', 'apport', ?, 'refus', 'aucune', '{}', ?)").run(B, t);
  db.prepare("INSERT INTO journal_moderation (cible, action, le) VALUES (?, 'publier_apport', ?)").run(A, t);
  const avant = (tb) => db.prepare(`SELECT COUNT(*) n FROM ${tb}`).get().n;
  const n0 = Object.fromEntries(['apports_spots', 'apport_mercis', 'signalements_contenus', 'signalements_suivi', 'decisions_motifs', 'journal_moderation', 'profils_publics'].map((x) => [x, avant(x)]));
  db.exec(readFileSync(`${serverDir}/migrations/0009_gens_contrat.sql`, 'utf8'));
  for (const [tb, n] of Object.entries(n0)) assert.equal(avant(tb), n, tb);
  assert.equal(avant('apport_mercis'), 1, 'les « Merci » ont survécu à la reconstruction');
  assert.deepEqual({ ...db.prepare('SELECT apport_id, user_id FROM apport_mercis').get() }, { apport_id: A, user_id: 'u-tom' });
  assert.deepEqual({ ...db.prepare('SELECT spot_id, type, etat, signe, langue, pays FROM apports_spots WHERE id = ?').get(A) }, { spot_id: SPOT, type: 'info', etat: 'visible', signe: 1, langue: null, pays: null });
  // La table s'appelle toujours apports_spots ; la clé étrangère des mercis la vise ; aucune table _v2 ne reste.
  const noms = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((x) => x.name);
  assert.ok(noms.includes('apports_spots') && noms.includes('apport_mercis') && noms.includes('comptes_bannis'));
  assert.ok(!noms.some((x) => /_v\d$/.test(x)), noms.join(','));
  assert.match(db.prepare("SELECT sql FROM sqlite_master WHERE name = 'apport_mercis'").get().sql, /REFERENCES "?apports_spots"?\(id\)/);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  // Effacer l'apport efface encore ses « Merci » (cascade gardée).
  // Listes fermées posées une fois : établissement « fermé ou faux », « discret », exposé « bannissement ».
  const sig = db.prepare('INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, cree_le) VALUES (?, ?, ?, 1, ?, ?)');
  sig.run('etablissement', 'l_0000000000000000aa', 'u-tom', 'ferme_ou_faux', t);
  sig.run('apport', B, 'u-tom', 'discret', t);
  db.prepare("INSERT INTO decisions_motifs (id, user_id, cible_type, decision, automatique, expose, cree_le) VALUES ('m_000000000000000002', 'u-lea', 'personne', 'bannissement', 'aucune', '{}', ?)").run(t);
  db.prepare("INSERT INTO journal_moderation (cible, action, le) VALUES (?, 'droit_de_reponse', ?)").run(A, t);
  db.prepare("INSERT INTO comptes_bannis (empreinte, cree_le, expire_le) VALUES ('0123456789abcdef0123', ?, ?)").run(t, t + 1095 * DAY);
  // Refus : établissement sans le préfixe l_, ou de 17 caractères ; deux rattachements.
  const ins = db.prepare("INSERT INTO apports_spots (id, etablissement_id, user_id, type, sujet, vise, origine, langue, sans_lien_le, texte, texte_norme, cree_le, maj_le) VALUES (?, ?, 'u-lea', 'bon_plan', 'louer', 'aucun', 'jy_etais', 'fr', 1, 'Un bon plan de test.', 'x', 1, 1)");
  assert.throws(() => ins.run('c_0000000000000000c1', 'x_00000000000000000'));
  assert.throws(() => ins.run('c_0000000000000000c2', 'l_000000000000000'), '17 caractères');
  ins.run('c_0000000000000000c3', 'l_0000000000000000'); // 18 caractères : accepté
  assert.throws(() => db.prepare("INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, cree_le) VALUES ('apport', ?, 'u-lea', 1, 'ferme_ou_faux', 1)").run(A));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  db.prepare('DELETE FROM apports_spots WHERE id = ?').run(A);
  assert.equal(avant('apport_mercis'), 0);
  // Index « qui me bloque » posé.
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'blocages_cle'").get());
  // Colonnes d'âge et de relation du profil.
  const colonnes = db.prepare('PRAGMA table_info(profils_publics)').all().map((c) => c.name);
  for (const c of ['majeur_confirme_le', 'mineur_declare_le', 'relation_suspendue_le', 'signalements_infondes', 'banni_le']) assert.ok(colonnes.includes(c), c);
  // Relancée par erreur : échoue dès la première instruction.
  assert.throws(() => db.exec(readFileSync(`${serverDir}/migrations/0009_gens_contrat.sql`, 'utf8')));
});

test('§ 9 test 2 : chaque type nouveau naît « attente », invisible, visible après publier_apport ; retirer efface', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), anon = device(w, env, { ip: '203.0.113.60' });
  const cas = [[BON_PLAN, `spot=${SPOT}`, 'normale'], [PIEGE, 'pays=PT', 'normale'], [COUTUME, 'zone=pt-ericeira', 'normale'], [RECIT, 'pays=PT', 'normale']];
  for (const [corps, q, relecture] of cas) {
    const r = await poster(lea, corps);
    assert.deepEqual([r.status, r.data.etat, r.data.relecture], [201, 'attente', relecture], corps.type);
    assert.deepEqual((await lire(anon, q)).data.apports, [], `${corps.type} invisible avant relecture`);
    await publie(owner, r.data.id);
    const vu = (await lire(anon, `${q}&type=${corps.type}`)).data.apports;
    assert.deepEqual(vu.map((x) => [x.id, x.type, x.langue]), [[r.data.id, corps.type, 'fr']]);
    assert.equal((await lea.call('POST', '/api/v1/apports/retirer', { id: r.data.id })).status, 200);
    assert.equal(compter(env, 'apports_spots', 'id = ?', r.data.id), 0);
  }
  // Questions et réponses : lot d, encore fermées.
  assert.deepEqual((await poster(lea, { type: 'question', spot: SPOT, langue: 'fr', texte: 'Le parking est-il payant en juillet ?' })).data, { error: 'type_ferme' });
});

test('§ 9 test 3 : rattachement exactement un des quatre, lieux inconnus, types par lieu, pays avec ou sans ses zones, total', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const anon = device(w, env, { ip: '203.0.113.61' });
  const { spot, ...sansLieu } = BON_PLAN;
  void spot;
  for (const corps of [sansLieu, { ...BON_PLAN, pays: 'PT' }, { ...sansLieu, pays: 'PT', zone: 'pt-ericeira' }])
    assert.deepEqual((await poster(lea, corps)).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(lea, { ...sansLieu, pays: 'XX' })).data, { error: 'lieu_inconnu' });
  assert.deepEqual((await poster(lea, { ...sansLieu, zone: 'pt-nullepart' })).data, { error: 'lieu_inconnu' });
  assert.deepEqual((await poster(lea, { ...sansLieu, pays: 'pt' })).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(lea, { type: 'info', pays: 'PT', rubrique: 'acces', nature: 'ajout', origine: 'jy_etais', langue: 'fr', texte: 'Le chemin part du phare.' })).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(lea, { type: 'commentaire', zone: 'pt-ericeira', langue: 'fr', texte: 'Très beau coin.' })).data, { error: 'champ_invalide' });
  const { zone, ...coutumeSansLieu } = COUTUME;
  void zone;
  assert.deepEqual((await poster(lea, { ...coutumeSansLieu, spot: SPOT })).data, { error: 'champ_invalide' });
  // Pays et zones : sans inclure, le pays seul ; avec inclure=zones, ses zones aussi, chacune avec son lieu ; jamais les spots.
  const p = await publie(owner, (await cree(lea, PIEGE)).id);
  const z = await publie(owner, (await cree(tom, COUTUME)).id);
  const s = await publie(owner, (await cree(tom, { ...PIEGE, pays: undefined, spot: SPOT, texte: 'Le parking du port est surveillé par des faux gardiens qui demandent cinq euros.' })).id);
  const ailleurs = await publie(owner, (await cree(tom, { ...COUTUME, zone: undefined, pays: 'FR', texte: 'On fait la bise pour se dire bonjour, deux fois en général.' })).id);
  void ailleurs;
  const seul = (await lire(anon, 'pays=PT')).data;
  assert.deepEqual([seul.lieu, seul.spot, seul.ouvert, seul.apports.map((x) => x.id)], [{ type: 'pays', id: 'PT' }, null, true, [p]]);
  assert.deepEqual(seul.total, { bon_plan: 0, piege: 1, coutume: 0, recit: 0 });
  const tout = (await lire(anon, 'pays=PT&inclure=zones')).data;
  assert.deepEqual(tout.apports.map((x) => [x.id, x.lieu]), [[z, { type: 'zone', id: 'pt-ericeira' }], [p, { type: 'pays', id: 'PT' }]]);
  assert.deepEqual(tout.total, { bon_plan: 0, piege: 1, coutume: 1, recit: 0 });
  // total suit ce que couvre la requête, sans le filtre de type ni de langue.
  assert.deepEqual((await lire(anon, 'pays=PT&inclure=zones&type=coutume')).data.total, tout.total);
  assert.deepEqual((await lire(anon, 'zone=pt-ericeira')).data.apports.map((x) => x.id), [z]);
  assert.deepEqual((await lire(anon, `spot=${SPOT}`)).data.apports.map((x) => x.id), [s]);
  assert.deepEqual((await lire(anon, `spot=${SPOT}`)).data.total, { info: 0, commentaire: 0, bon_plan: 0, piege: 1, recit: 0 });
  for (const q of ['pays=PT&inclure=etablissements', `spot=${SPOT}&inclure=zones`, 'zone=pt-ericeira&inclure=zones', `pays=PT&spot=${SPOT}`, 'pays=PT&langue=xx', 'pays=PT&type=note', ''])
    assert.equal((await lire(anon, q)).status, 400, q);
  assert.deepEqual([(await lire(anon, 'pays=XX')).status, (await lire(anon, 'pays=XX')).data.error], [400, 'lieu_inconnu']);
  assert.equal((await lire(anon, 'spot=pas-un-spot')).status, 404);
});

test('§ 9 test 4 : langue obligatoire dans une liste fermée ; langue non filtrée signalée au fondateur ; récit de 1 000 caractères thaïs', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  for (const langue of [undefined, 'xx', 'FR', 'fra', 42]) assert.deepEqual((await poster(lea, { ...BON_PLAN, langue })).data, { error: 'champ_invalide' }, String(langue));
  const thai = 'ก'.repeat(1000);
  const r = await poster(lea, { ...RECIT, langue: 'th', texte: thai });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  // 1 001 caractères : refusé (422 texte_refuse, comme tout texte trop long des apports, APPORTS-CONTRAT.md).
  const trop = await poster(lea, { ...RECIT, langue: 'th', texte: `${thai}ก` });
  assert.equal(trop.status, 422);
  assert.equal(trop.data.error, 'texte_refuse');
  // Deux textes thaïs différents ne passent pas pour le même (la normalisation latine les viderait).
  assert.equal((await poster(lea, { ...RECIT, pays: 'TH', langue: 'th', texte: 'ข'.repeat(60) })).status, 201);
  const file = (await owner.call('GET', '/api/v1/moderation')).data.apports;
  assert.ok(file.find((x) => x.id === r.data.id).etiquettes.includes('langue_non_filtree'));
  assert.ok(!file.find((x) => x.langue === 'fr')?.etiquettes.includes('langue_non_filtree'));
  // Le corps est lu jusqu'à 8 192 octets.
  const gros = await lea.call('POST', '/api/v1/apports', JSON.stringify({ id: nid('c'), ...RECIT, texte: 'x'.repeat(9000) }));
  assert.equal(gros.status, 413);
});

test('§ 9 test 5 : relecture renforcée (commerce, sujet commercial, accusation), contrôle exigé, droit de réponse', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), anon = device(w, env, { ip: '203.0.113.62' });
  const a = await cree(lea, { ...PIEGE, vise: 'commerce', lien: false, sujet: 'louer', texte: 'Le loueur de planches près du port a facturé deux jours au lieu d’un.' });
  const b = await cree(lea, { ...PIEGE, sujet: 'louer', texte: 'La location de planches au bord de la plage coûte le double le week-end.' });
  const e = await cree(lea, { ...PIEGE, texte: 'Le changeur du marché est un escroc, il rend mal la monnaie aux voyageurs.' });
  const n = await cree(lea, { ...PIEGE, texte: 'Les bus de nuit ne passent plus après une heure : prévoyez un retour à pied.' });
  assert.deepEqual([a.relecture, b.relecture, e.relecture, n.relecture], ['renforcee', 'renforcee', 'renforcee', 'normale']);
  const file = (await owner.call('GET', '/api/v1/moderation')).data.apports;
  assert.deepEqual(file.slice(0, 3).map((x) => x.relecture), ['renforcee', 'renforcee', 'renforcee'], 'relecture renforcée en tête de file');
  assert.ok(file.find((x) => x.id === e.id).etiquettes.includes('accusation'));
  assert.ok(file.find((x) => x.id === a.id).etiquettes.includes('commerce'));
  assert.deepEqual(file.find((x) => x.id === a.id).controles, ['vecu', 'faits', 'personne', 'promotion']);
  for (const controle of [undefined, {}, { ...TOUT, personne: false }, { vecu: true, faits: true, personne: true }, 'oui'])
    assert.deepEqual((await decider(owner, 'publier_apport', a.id, { controle })).data, { error: 'controle_requis' }, JSON.stringify(controle));
  await publie(owner, a.id, TOUT);
  assert.deepEqual(JSON.parse(env.DB.raw.prepare('SELECT controle FROM apports_spots WHERE id = ?').get(a.id).controle), TOUT);
  assert.ok(env.DB.raw.prepare('SELECT controle_le FROM apports_spots WHERE id = ?').get(a.id).controle_le > 0);
  await publie(owner, n.id); // relecture normale : aucune case
  // Droit de réponse (LCEN) : établissement ou personne ; 10 à 500 caractères filtrés ; une seule, remplaçable.
  const rep = (cible, extra) => decider(owner, 'droit_de_reponse', cible, extra);
  assert.equal((await rep(a.id, { qui: 'commerce', texte: 'Nous remboursons toujours sur présentation du reçu.' })).status, 400);
  assert.equal((await rep(a.id, { qui: 'etablissement', texte: 'Court.' })).status, 422);
  assert.deepEqual((await rep(b.id, { qui: 'personne', texte: 'Le texte me concerne et il est inexact.' })).data, { error: 'statut_bloque' });
  assert.equal((await rep(a.id, { qui: 'etablissement', texte: 'Nous remboursons toujours sur présentation du reçu.' })).status, 200);
  assert.equal((await rep(n.id, { qui: 'personne', texte: 'Je suis le chauffeur : le dernier bus part à deux heures.' })).status, 200);
  assert.equal((await rep(n.id, { qui: 'personne', texte: 'Je conduis ce bus : le dernier départ est à deux heures.' })).status, 200);
  const vus = (await lire(anon, 'pays=PT')).data.apports;
  assert.deepEqual(vus.find((x) => x.id === a.id).reponseConcernee, { qui: 'etablissement', texte: 'Nous remboursons toujours sur présentation du reçu.', le: '2026-12' });
  assert.deepEqual(vus.find((x) => x.id === n.id).reponseConcernee, { qui: 'personne', texte: 'Je conduis ce bus : le dernier départ est à deux heures.', le: '2026-12' });
  assert.equal(compter(env, 'journal_moderation', "action = 'droit_de_reponse'"), 3);
});

test('§ 9 test 6 : GENS_CONTENUS_OUVERTS = "0" → 403 type_ferme pour les nouveaux types, info marche encore', async () => {
  const c = clock(), w = createWorker({ now: c.now });
  for (const valeur of [undefined, '0', 'oui', '1 ']) {
    const env = await ouvert({ GENS_CONTENUS_OUVERTS: valeur });
    const lea = await membre(w, env, 'lea@example.com');
    for (const corps of [BON_PLAN, PIEGE, COUTUME, RECIT]) assert.deepEqual((await poster(lea, corps)).data, { error: 'type_ferme' }, `${valeur} ${corps.type}`);
    assert.equal((await poster(lea, { type: 'info', spot: SPOT, rubrique: 'parking', nature: 'ajout', origine: 'jy_etais', langue: 'fr', texte: 'Le parking est gratuit avant 9 h.' })).status, 201);
    const etat = (await lea.call('GET', '/api/v1/apports/etat')).data;
    assert.deepEqual(etat.types, ['info', 'commentaire']);
    // Lecture : les types fermés ne sont jamais rendus ; un pays n'a rien à lire.
    assert.deepEqual((await lire(lea, 'pays=PT')).data, { lieu: { type: 'pays', id: 'PT' }, spot: null, ouvert: false, total: {}, apports: [], suite: null });
    assert.equal(compter(env, 'apports_spots', "type <> 'info'"), 0);
  }
  // Apports fermés : 503 avant tout, même pour les nouveaux types.
  const env = await envOuvert({ GENS_CONTENUS_OUVERTS: '1' });
  assert.deepEqual((await poster(await membre(w, env, 'tom@example.com'), BON_PLAN)).data, { error: 'apports_fermes' });
  const etat = (await device(w, await ouvert()).call('GET', '/api/v1/apports/etat')).data;
  assert.deepEqual(etat.types, ['info', 'commentaire', 'bon_plan', 'piege', 'coutume', 'recit']);
  assert.deepEqual(etat.sujets.coutume, ['politesse', 'tenue', 'religion', 'pourboire', 'langue', 'fete', 'autre']);
  assert.equal(etat.langues.length, 30);
  assert.equal(etat.etablissements, false);
});

test('§ 9 test 7 (partie contenus) et test 21 : aucune clé interdite ; dates au mois quand le pseudo est rendu ; jamais trié par « Merci »', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const anon = device(w, env, { ip: '203.0.113.63' });
  const ids = [];
  for (const [i, texte] of ['Une boulangerie ouvre à six heures près du port, pain encore chaud.', 'Un marché le samedi matin sur la place, fruits du coin pas chers.',
    'La fontaine du parc donne une eau potable fraîche toute la journée.'].entries()) {
    ids.push(await publie(owner, (await cree(lea, { ...BON_PLAN, signe: i === 0, texte })).id));
    c.t += 60_000; // publiés l'un après l'autre, dans la durée de la session
  }
  // 5 « Merci » sur le plus ancien : l'ordre reste le plus récemment publié d'abord.
  for (let i = 0; i < 5; i++) assert.equal((await (await membre(w, env, `merci${i}@example.com`)).call('POST', '/api/v1/apports/merci', { apport: ids[0] })).status, 200);
  const vu = (await lire(anon, `spot=${SPOT}`)).data;
  assert.deepEqual(vu.apports.map((x) => [x.id, x.mercis]), [[ids[2], 0], [ids[1], 0], [ids[0], 5]]);
  // Contenu signé (pseudo rendu) : dates au mois ; non signé : au jour.
  const signe = vu.apports.find((x) => x.id === ids[0]);
  assert.deepEqual([signe.auteur.pseudo, signe.date, signe.verifieLe], ['Lea_surf', '2026-12', '2026-12']);
  const anonyme = vu.apports.find((x) => x.id === ids[1]);
  assert.equal(anonyme.auteur.pseudo, null);
  assert.match(anonyme.verifieLe, /^\d{4}-\d{2}-\d{2}$/);
  // Aucune clé interdite dans les réponses des routes /apports lues par un autre que l'auteur.
  const tom = await membre(w, env, 'tom@example.com');
  const reponses = [vu, (await lire(tom, `spot=${SPOT}`)).data, (await lire(anon, 'pays=PT&inclure=zones')).data, (await anon.call('GET', '/api/v1/apports/etat')).data,
    (await tom.call('POST', '/api/v1/apports/merci', { apport: ids[1] })).data, (await tom.call('POST', '/api/v1/apports/signaler', { apport: ids[1], motif: 'faux' })).data];
  for (const r of reponses) for (const k of CLES_INTERDITES) assert.ok(!cles(r).has(k), `${k} dans ${JSON.stringify(r).slice(0, 120)}`);
  assert.ok(!JSON.stringify(reponses).includes(await subDe('lea@example.com')));
});

test('§ 9 test 13 : wrangler.toml livre les interrupteurs du § 8.1 à "0" ; src/mcp.js ne nomme ni table nouvelle, ni établissement', () => {
  const toml = readFileSync(new URL('../server/ob-api/wrangler.toml', import.meta.url), 'utf8');
  for (const nom of ['APPORTS_OUVERTS', 'GENS_CONTENUS_OUVERTS', 'QUESTIONS_OUVERTES', 'PROFIL_ENRICHI_OUVERT', 'QUI_Y_VA_OUVERT', 'CONTACTS_OUVERTS',
    'ETABLISSEMENTS_OUVERTS', 'PEPITES_OUVERTES', 'CONTACTS_TEXTE_LIBRE'])
    assert.match(toml, new RegExp(`^${nom} = "0"$`, 'm'), nom);
  const mcp = readFileSync(new URL('../server/ob-api/src/mcp.js', import.meta.url), 'utf8');
  for (const motCle of ['apports_spots', 'apport_mercis', 'comptes_bannis', 'etablissement']) assert.ok(!mcp.includes(motCle), motCle);
  assert.ok(!/["'`]l_/.test(mcp), 'aucun identifiant l_');
});

test('§ 9 test 14 (partie contenus) : base vide → toutes les lectures du lot rendent des listes vides', async () => {
  const c = clock(), w = createWorker({ now: c.now, etablissements: ETABLISSEMENTS }), env = await ouvert({ ETABLISSEMENTS_OUVERTS: '1' });
  const anon = device(w, env, { ip: '203.0.113.64' }), lea = await membre(w, env, 'lea@example.com');
  for (const q of [`spot=${SPOT}`, `spot=${SPOT}&inclure=etablissements`, 'pays=PT', 'pays=PT&inclure=zones', 'zone=pt-ericeira', `etablissement=${L1}`]) {
    const r = (await lire(anon, q)).data;
    assert.deepEqual([r.ouvert, r.apports, r.suite], [true, [], null], q);
    assert.ok(Object.values(r.total).every((x) => x === 0), q);
  }
  assert.deepEqual((await lea.call('GET', '/api/v1/apports/miens')).data.apports, []);
  assert.equal(compter(env, 'apports_spots'), 0);
});

test('§ 9 test 15 : 5 « Merci » sur un apport signé visible comptent pour le Gardien du spot', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const signe = await publie(owner, (await cree(lea, { ...BON_PLAN, signe: true })).id);
  const anonyme = await publie(owner, (await cree(lea, { ...BON_PLAN, texte: 'Le glacier de la place fait des sorbets maison au fruit de la passion.' })).id);
  const fans = [];
  for (let i = 0; i < 5; i++) fans.push(await membre(w, env, `fan${i}@example.com`));
  // Un contenu non signé ne compte jamais.
  for (const f of fans) await f.call('POST', '/api/v1/apports/merci', { apport: anonyme });
  assert.equal(compter(env, 'gardiens_spots', 'spot_id = ?', SPOT), 0);
  for (const f of fans.slice(0, 4)) await f.call('POST', '/api/v1/apports/merci', { apport: signe });
  assert.equal(compter(env, 'gardiens_spots', 'spot_id = ?', SPOT), 0, '4 « Merci » ne suffisent pas');
  await fans[4].call('POST', '/api/v1/apports/merci', { apport: signe });
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT user_id, mercis FROM gardiens_spots WHERE spot_id = ?').get(SPOT) }, { user_id: await subDe('lea@example.com'), mercis: 5 });
  assert.deepEqual((await lea.call('GET', '/api/v1/profil?pseudo=Lea_surf')).data.gardien, [SPOT]);
  // Masqué par le fondateur : le titre tombe.
  assert.equal((await decider(owner, 'masquer', signe, { motif: 'faux' })).status, 200);
  assert.equal(compter(env, 'gardiens_spots', 'spot_id = ?', SPOT), 0);
});

test('§ 9 test 17 : « Ce coin devrait rester discret » — signaleurs fiables, plafonds, remplacement par un vrai motif', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert({ APPORTS_FILE_MAX: '10' });
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), ana = await membre(w, env, 'ana@example.com');
  const fiables = [];
  for (let i = 0; i < 6; i++) fiables.push(await membre(w, env, `fiable${i}@example.com`));
  // Huit jours plus tard : ces comptes ont 7 jours et plus (« fiables ») ; les sessions ont expiré.
  c.t += 8 * DAY;
  for (const d of [owner, lea, ana, ...fiables]) await d.login(d.email);
  const neufs = [await membre(w, env, 'neuf1@example.com'), await membre(w, env, 'neuf2@example.com')];
  const anon = device(w, env, { ip: '203.0.113.65' });
  const bp = await publie(owner, (await cree(lea, BON_PLAN)).id);
  const discret = (d, id = bp) => d.call('POST', '/api/v1/apports/signaler', { apport: id, motif: 'discret' });
  const visible = async (id = bp) => (await lire(anon, `spot=${SPOT}`)).data.apports.some((x) => x.id === id);
  // Un signalement « discret » ne change rien ; deux comptes de 2 jours non plus ; trois « discret » ne masquent pas.
  assert.equal((await discret(fiables[0])).status, 202);
  assert.ok(await visible());
  for (const d of neufs) assert.equal((await discret(d)).status, 202);
  assert.ok(await visible(), 'comptes neufs : aucun effet');
  assert.equal(compter(env, 'signalements_contenus', "cible_id = ? AND motif = 'discret' AND ouvert = 1", bp), 3);
  // 2ᵉ signaleur fiable : retour en attente, motif « discret », étiquette dans la file, « En relecture » pour l'auteur, sans exposé.
  assert.equal((await discret(fiables[1])).status, 202);
  assert.ok(!(await visible()));
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, motif FROM apports_spots WHERE id = ?').get(bp) }, { etat: 'attente', motif: 'discret' });
  const f = (await owner.call('GET', '/api/v1/moderation')).data.apports.find((x) => x.id === bp);
  assert.ok(f.etiquettes.includes('discret'));
  assert.deepEqual((await lea.call('GET', '/api/v1/apports/miens')).data.apports.map((x) => [x.id, x.etat, x.motif]), [[bp, 'attente', 'discret']]);
  assert.deepEqual((await lea.call('GET', '/api/v1/decisions')).data, { decisions: [], nonLues: 0 });
  assert.equal(compter(env, 'journal_moderation', "cible = ? AND action = 'auto_discret'", bp), 1);
  // Plafonds : 9 contenus en attente + le bon plan « discret » : l'auteur peut encore proposer, et la file (10) ne le compte pas.
  const sub = await subDe('lea@example.com');
  const ins = env.DB.raw.prepare("INSERT INTO apports_spots (id, spot_id, user_id, type, langue, texte, texte_norme, etat, cree_le, maj_le) VALUES (?, ?, ?, 'commentaire', 'fr', ?, ?, 'attente', ?, ?)");
  for (let i = 0; i < 9; i++) ins.run(nid('c'), SPOTS6[i % 6], sub, `Commentaire en attente numéro ${i}.`, `commentaire en attente numero ${i}`, c.t, c.t);
  const dixieme = await poster(lea, { ...BON_PLAN, spot: SPOT2, texte: 'Un café ouvre tôt sur le front de mer, avec une terrasse au soleil.' });
  assert.equal(dixieme.status, 201, JSON.stringify(dixieme.data));
  assert.deepEqual((await poster(lea, { ...BON_PLAN, spot: SPOT2, texte: 'Un onzième contenu en attente pour le même compte, cette fois.' })).data, { error: 'apports_en_attente' });
  // La file (10) est pleine des contenus de Léa, le bon plan « discret » mis à part : on la vide pour la suite.
  assert.deepEqual((await poster(ana, { ...BON_PLAN, spot: SPOT2, texte: 'La file est pleine : ce bon plan attend une place libre.' })).data, { error: 'file_pleine' });
  env.DB.raw.prepare("DELETE FROM apports_spots WHERE user_id = ? AND type = 'commentaire'").run(sub);
  // Publier clôt les « discret » ouverts ; ceux qui ont signalé ne peuvent pas le refaire ; un 3ᵉ signaleur fiable seul ne suffit pas.
  await publie(owner, bp);
  assert.equal(compter(env, 'signalements_contenus', "cible_id = ? AND motif = 'discret' AND ouvert = 1", bp), 0);
  assert.equal((await fiables[0].call('GET', '/api/v1/signalements')).data.signalements[0].decision, 'maintenu');
  for (const d of [fiables[0], fiables[1], fiables[2]]) await discret(d);
  assert.ok(await visible(), 'les deux premiers ne comptent plus : un seul nouveau signaleur fiable');
  // 4ᵉ « discret » du jour d'un même compte : 429 (fiables[2] en a fait 1 ; trois autres contenus).
  const autres = [];
  for (let i = 0; i < 3; i++) autres.push(await publie(owner, (await cree(ana, { ...BON_PLAN, spot: SPOTS6[i + 2], texte: `Un bon plan d’Ana numéro ${i}, une crêperie au bout du quai.` })).id));
  assert.equal((await discret(fiables[2], autres[0])).status, 202);
  assert.equal((await discret(fiables[2], autres[1])).status, 202);
  assert.equal((await discret(fiables[2], autres[2])).status, 429);
  // « discret » sur une coutume : 400.
  const cou = await publie(owner, (await cree(ana, COUTUME)).id);
  assert.deepEqual((await discret(fiables[3], cou)).data, { error: 'champ_invalide' });
  // Refus « lieu fragile » avec retouche : pas une faute ; aucun compteur de l'auteur ni des signaleurs ne bouge.
  await discret(fiables[3], autres[0]);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, motif FROM apports_spots WHERE id = ?').get(autres[0]) }, { etat: 'attente', motif: 'discret' });
  assert.equal((await decider(owner, 'refuser_apport', autres[0], { motif: 'local', retouche: true })).status, 400);
  assert.equal((await decider(owner, 'masquer', autres[1], { motif: 'lieu_fragile' })).status, 400);
  assert.equal((await decider(owner, 'refuser_apport', autres[0], { motif: 'lieu_fragile', retouche: true })).status, 200);
  const d = (await ana.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.deepEqual([d.cible.type, d.decision, d.motif], ['apport', 'refus', 'lieu_fragile']);
  assert.match(d.expose.decision.portee, /pas une faute/);
  assert.match(d.expose.faits, /pas une faute.*Retire le détail qui situe le coin/);
  assert.equal(compter(env, 'profils_publics', 'signalements_infondes > 0 OR restreint_le IS NOT NULL'), 0);
  assert.equal(compter(env, 'decisions_motifs', 'user_id = ?', await subDe('ana@example.com')), 1);
  // Un signalement par compte : « discret » puis « danger » → la ligne porte « danger » et compte pour le masquage.
  const x = autres[2]; // aucun « discret » enregistré (le 4ᵉ du jour a été refusé avant)
  await discret(fiables[4], x);
  assert.equal((await fiables[4].call('POST', '/api/v1/apports/signaler', { apport: x, motif: 'danger' })).status, 202);
  assert.equal(env.DB.raw.prepare("SELECT motif FROM signalements_contenus WHERE cible_id = ? AND auteur = ?").get(x, await subDe('fiable4@example.com')).motif, 'danger');
  assert.equal((await fiables[4].call('GET', '/api/v1/signalements')).data.signalements.find((s) => s.cible.id === x).motif, 'danger');
  // « danger » puis « discret » → la ligne garde « danger ».
  assert.equal((await fiables[5].call('POST', '/api/v1/apports/signaler', { apport: x, motif: 'danger' })).status, 202);
  await discret(fiables[5], x);
  assert.equal(env.DB.raw.prepare("SELECT motif FROM signalements_contenus WHERE cible_id = ? AND auteur = ?").get(x, await subDe('fiable5@example.com')).motif, 'danger');
  // Un 3ᵉ compte « danger » : les trois vrais motifs masquent.
  assert.equal((await neufs[0].call('POST', '/api/v1/apports/signaler', { apport: x, motif: 'faux' })).status, 202);
  assert.equal(env.DB.raw.prepare('SELECT etat FROM apports_spots WHERE id = ?').get(x).etat, 'masque');
});

test('§ 9 test 18 : case « aucun lien » — lien_requis, autopromotion, sans_lien_le, lien à tort', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  const vise = { ...BON_PLAN, vise: 'commerce', texte: 'Le loueur au bout de la plage prête une combinaison avec la planche.' };
  assert.deepEqual((await poster(lea, vise)).data, { error: 'lien_requis' });
  assert.deepEqual((await poster(lea, { ...vise, lien: true })).data, { error: 'autopromotion' });
  assert.deepEqual((await poster(lea, { ...vise, lien: 'non' })).data, { error: 'champ_invalide' });
  const r = await poster(lea, { ...vise, lien: false });
  assert.deepEqual([r.status, r.data.relecture], [201, 'commerce']);
  assert.equal(env.DB.raw.prepare('SELECT sans_lien_le FROM apports_spots WHERE id = ?').get(r.data.id).sans_lien_le, c.t);
  for (const corps of [{ ...BON_PLAN, lien: false }, { ...COUTUME, lien: false }, { ...PIEGE, lien: false }])
    assert.deepEqual((await poster(lea, corps)).data, { error: 'champ_invalide' }, corps.type);
  assert.deepEqual((await poster(lea, { ...PIEGE, vise: 'commerce' })).data, { error: 'lien_requis' });
  assert.equal(compter(env, 'apports_spots', 'sans_lien_le IS NULL AND vise = ?', 'commerce'), 0);
});

test('§ 9 test 19 : établissement — fermé : lieu_inconnu et ouvert:false ; ouvert : rattachement, CHECK « un des quatre », lecture, droit de réponse', async () => {
  const c = clock(), w = createWorker({ now: c.now, etablissements: ETABLISSEMENTS });
  const ferme = await ouvert();
  const lea0 = await membre(w, ferme, 'lea@example.com');
  assert.deepEqual((await poster(lea0, { ...BON_PLAN, spot: undefined, etablissement: L1, lien: false })).data, { error: 'lieu_inconnu' });
  assert.deepEqual((await poster(lea0, { ...COUTUME, zone: undefined, etablissement: L1, lien: false })).data, { error: 'lieu_inconnu' }, 'fermé : lieu_inconnu d’abord');
  assert.deepEqual((await lire(lea0, `etablissement=${L1}`)).data, { lieu: { type: 'etablissement', id: L1 }, spot: null, ouvert: false, total: {}, apports: [], suite: null });
  assert.equal((await ferme.GUARD, 1), 1);
  const env = await ouvert({ ETABLISSEMENTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), anon = device(w, env, { ip: '203.0.113.66' });
  const surEtab = (corps) => ({ ...corps, spot: undefined, pays: undefined, zone: undefined, etablissement: L2 });
  assert.deepEqual((await poster(lea, surEtab(BON_PLAN))).data, { error: 'lien_requis' }, 'tout contenu sur un établissement exige lien:false');
  const bp = await poster(lea, { ...surEtab(BON_PLAN), lien: false });
  assert.deepEqual([bp.status, bp.data.relecture], [201, 'normale'], 'point d’eau : pas un commerce');
  assert.deepEqual((await poster(lea, { ...surEtab(COUTUME), lien: false })).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(lea, { ...surEtab(RECIT), lien: false })).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(lea, { ...surEtab(BON_PLAN), etablissement: 'l_inconnu0000000000', lien: false })).data, { error: 'lieu_inconnu' });
  const id = await publie(owner, bp.data.id);
  // Le CHECK « exactement un des quatre » refuse en SQL deux rattachements, ou aucun.
  const sub = await subDe('lea@example.com');
  const sql = "INSERT INTO apports_spots (id, spot_id, etablissement_id, user_id, type, sujet, vise, origine, langue, sans_lien_le, texte, texte_norme, cree_le, maj_le) VALUES (?, ?, ?, ?, 'bon_plan', 'manger', 'aucun', 'jy_etais', 'fr', 1, 'Un texte de test assez long.', 'x', 1, 1)";
  assert.throws(() => env.DB.raw.prepare(sql).run(nid('c'), SPOT, L1, sub));
  assert.throws(() => env.DB.raw.prepare(sql).run(nid('c'), null, null, sub));
  // Lecture : par l'établissement, ou par son spot avec inclure=etablissements ; aucun champ d'OpenStreetMap.
  assert.deepEqual((await lire(anon, `etablissement=${L2}`)).data.apports.map((x) => [x.id, x.lieu]), [[id, { type: 'etablissement', id: L2 }]]);
  assert.deepEqual((await lire(anon, `spot=${SPOT}`)).data.apports, [], 'sans inclure, la fiche ne lit que le spot');
  const fiche = (await lire(anon, `spot=${SPOT}&inclure=etablissements`)).data;
  assert.deepEqual(fiche.apports.map((x) => [x.id, x.lieu]), [[id, { type: 'etablissement', id: L2 }]]);
  for (const k of ['nom', 'name', 'position', 'horaires', 'telephone', 'categorie', 'addr', ...CLES_INTERDITES]) assert.ok(!cles(fiche).has(k), k);
  // Droit de réponse de l'établissement : son l_… posé par le serveur depuis le contenu.
  assert.equal((await decider(owner, 'droit_de_reponse', id, { qui: 'etablissement', texte: 'La fontaine est fermée en hiver pour travaux.', etablissement: 'l_autre000000000000' })).status, 200);
  assert.deepEqual((await lire(anon, `etablissement=${L2}`)).data.apports[0].reponseConcernee, { qui: 'etablissement', texte: 'La fontaine est fermée en hiver pour travaux.', le: '2026-12', etablissement: L2 });
  // Spot fermé : l'établissement refuse comme son spot.
  assert.equal((await decider(owner, 'fermer_spot', SPOT)).status, 200);
  assert.deepEqual((await poster(lea, { ...surEtab(BON_PLAN), lien: false, texte: 'Une douche froide gratuite à côté du poste de secours.' })).data, { error: 'spot_ferme' });
});

test('§ 9 test 20 : commerce — piège sur un loueur forcé « commerce », relecture renforcée ; bon plan qui vise un commerce', async () => {
  const c = clock(), w = createWorker({ now: c.now, etablissements: ETABLISSEMENTS }), env = await ouvert({ ETABLISSEMENTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), anon = device(w, env, { ip: '203.0.113.67' });
  const p = await poster(lea, { ...PIEGE, pays: undefined, etablissement: L1, vise: 'aucun', lien: false, sujet: 'arnaque', texte: 'On m’a facturé deux jours de location au lieu d’un seul.' });
  assert.deepEqual([p.status, p.data.relecture], [201, 'renforcee']);
  assert.equal(env.DB.raw.prepare('SELECT vise FROM apports_spots WHERE id = ?').get(p.data.id).vise, 'commerce');
  assert.deepEqual((await decider(owner, 'publier_apport', p.data.id, { controle: { vecu: true, faits: true, personne: true } })).data, { error: 'controle_requis' });
  await publie(owner, p.data.id, TOUT);
  const b = await poster(lea, { ...BON_PLAN, vise: 'commerce', lien: false, texte: 'Le loueur au bout de la plage prête une combinaison avec la planche.' });
  assert.deepEqual([b.status, b.data.relecture], [201, 'commerce']);
  assert.deepEqual((await decider(owner, 'publier_apport', b.data.id)).data, { error: 'controle_requis' });
  assert.deepEqual((await lire(anon, `spot=${SPOT}`)).data.apports, []);
  await publie(owner, b.data.id, { promotion: true });
  assert.deepEqual((await lire(anon, `spot=${SPOT}`)).data.apports.map((x) => [x.id, x.vise]), [[b.data.id, 'commerce']]);
  // Un bon plan rattaché à un loueur passe aussi en relecture « commerce », même avec vise:aucun.
  const l = await poster(lea, { ...BON_PLAN, spot: undefined, etablissement: L1, lien: false, texte: 'Ils réparent les ailerons cassés en une heure, sans rendez-vous.' });
  assert.equal(l.data.relecture, 'commerce');
});

test('§ 9 test 23 : lieux — le script échoue sans code ou hors métropole ; vraies données : outre-mer séparé de FR ; fichier à jour', async () => {
  const cat = [{ id: 'spot-a', country: 'France', coords: { lat: 43.5, lon: -1.5 } }, { id: 'spot-b', country: 'Portugal', coords: { lat: 38.9, lon: -9.4 } }];
  const zones = { 'pt-test': { country: 'PT' } };
  assert.deepEqual(construireLieux(cat, zones).pays.map((p) => p.iso), ['FR', 'PT']);
  assert.throws(() => construireLieux([...cat, { id: 'spot-c', country: 'Atlantide', coords: { lat: 0, lon: 0 } }], zones), /sans code ISO : Atlantide/);
  assert.throws(() => construireLieux([...cat, { id: 'spot-d', country: 'France', coords: { lat: -21.1, lon: 55.5 } }], zones), /hors de la métropole/);
  assert.throws(() => construireLieux(cat, { 'es-test': { country: 'ES' } }), /absent du catalogue/);
  // Le fichier produit correspond aux données (relancer node server/ob-api/scripts/build-lieux.mjs après un changement).
  const racine = new URL('../', import.meta.url);
  const vrai = construireLieux(JSON.parse(readFileSync(new URL('data/catalog.json', racine), 'utf8')),
    JSON.parse(readFileSync(new URL('data/culture-zones.json', racine), 'utf8')).zones);
  assert.equal(readFileSync(new URL('server/ob-api/src/lieux-index.js', racine), 'utf8'), texteModule(vrai));
  const isos = LIEUX.pays.map((p) => p.iso);
  for (const iso of ['RE', 'GP', 'MQ', 'PF', 'NC', 'YT', 'FR']) assert.ok(isos.includes(iso), iso);
  assert.equal(PAYS_ISO.Guyane, 'GF');
  assert.equal(LIEUX.zones.find((z) => z.id === 're-ermitage').pays, 'RE');
  // GET /apports/etat rend la table à l'app.
  const env = await ouvert();
  const etat = (await device(createWorker(), env).call('GET', '/api/v1/apports/etat')).data;
  assert.deepEqual(etat.lieux.pays.find((p) => p.iso === 'PT'), { iso: 'PT', nom: 'Portugal' });
  assert.deepEqual(etat.lieux.zones.find((z) => z.id === 'pt-ericeira'), { id: 'pt-ericeira', pays: 'PT' });
  assert.equal(etat.lieux.pays.length, 118);
});
