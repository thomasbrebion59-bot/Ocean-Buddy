/* Worker ob-api : le contenu des gens et la sécurité de la personne (server/ob-api/GENS-CONTRAT.md, lot a, tests 1 à 27).
   Chaque test porte le numéro du § 9 qu'il couvre. Les membres, pseudos, établissements et textes ci-dessous sont des
   exemples qui n'existent QUE dans ce test. Seule adresse réelle : l'adresse de contact, utilisée comme boîte Gmail de test
   (bannis, test 16) et comme destinataire des alertes (doublure d'envoi, rien ne part). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../server/ob-api/src/index.js';
import LIEUX from '../server/ob-api/src/lieux-index.js';
import { construireLieux, texteModule, PAYS_ISO } from '../server/ob-api/scripts/build-lieux.mjs';
import { serverDir } from './ob-api-helpers.mjs';
import { envOuvert, membre, retour, nid, compter, clock, device, subDe, SPOT, SPOT2, SPOTS6, OWNER, DAY } from './communaute-helpers.mjs';
import { SQL_QUI_ME_BLOQUE } from '../server/ob-api/src/retours.js';
import { ZONES_LARGES } from '../server/ob-api/scripts/build-lieux.mjs';

// Questions et réponses (lot d, § 7) : vérifiées dans ob-api-gens-questions.test.mjs ; fermées ici sauf mention.
const ouvert = (extra = {}) => envOuvert({ APPORTS_OUVERTS: '1', GENS_CONTENUS_OUVERTS: '1', QUESTIONS_OUVERTES: '0', ...extra });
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
  // Questions et réponses : leur interrupteur (QUESTIONS_OUVERTES) est fermé ici → 403 type_ferme.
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
  assert.deepEqual(etat.sujets.coutume, ['politesse', 'tenue', 'religion', 'pourboire', 'langue', 'fete', 'regles_eau', 'autre']);
  assert.equal(etat.langues.length, 30);
  assert.equal(etat.etablissements, false);
});

test('§ 9 test 7 (partie contenus) et test 21 : aucune clé interdite ; dates au mois pour tous les contenus ; jamais trié par « Merci »', async () => {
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
  assert.deepEqual(vu.apports.map((x) => x.id), [ids[2], ids[1], ids[0]]);
  // Dates au mois pour tous, signés ou non (G4 : un voisin daté au jour situerait le jour d'un contenu signé).
  const signe = vu.apports.find((x) => x.id === ids[0]);
  assert.deepEqual([signe.auteur.pseudo, signe.date, signe.verifieLe], ['Lea_surf', '2026-12', '2026-12']);
  const anonyme = vu.apports.find((x) => x.id === ids[1]);
  assert.deepEqual([anonyme.auteur.pseudo, anonyme.date, anonyme.verifieLe], [null, '2026-12', '2026-12']);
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
  // Ni le profil enrichi (lot b : colonnes, module, visibilité), ni un nombre de « Merci ».
  for (const motCle of ['apports_spots', 'apport_mercis', 'comptes_bannis', 'etablissement', 'pays_faits', 'visibilite', 'profil-enrichi', 'mercis'])
    assert.ok(!mcp.includes(motCle), motCle);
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
  // Passeport rendu public par Lea (nouveau profil privé par défaut, § 4.2).
  await lea.call('PUT', '/api/v1/profil/moi', { visibilite: { passeport: 'tous' } });
  // Chez les autres, vrai ou faux (G4 : jamais la liste de ses spots) ; la liste dans GET /profil/moi.
  assert.equal((await lea.call('GET', '/api/v1/profil?pseudo=Lea_surf')).data.gardien, true);
  assert.deepEqual((await lea.call('GET', '/api/v1/profil/moi')).data.gardien, [SPOT]);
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
  // Petit catalogue de test : sans libellés larges (ceux du vrai catalogue visent des zones absentes ici).
  assert.deepEqual(construireLieux(cat, zones, PAYS_ISO, {}).pays.map((p) => p.iso), ['FR', 'PT']);
  assert.throws(() => construireLieux([...cat, { id: 'spot-c', country: 'Atlantide', coords: { lat: 0, lon: 0 } }], zones, PAYS_ISO, {}), /sans code ISO : Atlantide/);
  assert.throws(() => construireLieux([...cat, { id: 'spot-d', country: 'France', coords: { lat: -21.1, lon: 55.5 } }], zones, PAYS_ISO, {}), /hors de la métropole/);
  assert.throws(() => construireLieux(cat, { 'es-test': { country: 'ES' } }, PAYS_ISO, {}), /absent du catalogue/);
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
  assert.deepEqual(etat.lieux.zones.find((z) => z.id === 'pt-ericeira'), { id: 'pt-ericeira', pays: 'PT', nomLarge: 'Région de Lisbonne' });
  assert.equal(etat.lieux.pays.length, 118);
});

// ---------------------------------------------------------------------------------------------------------------------
// Seconde moitié du lot (a) : les personnes (§ 3 : âge, blocage réciproque, signaler une personne, recours, export,
// suppression différée, bannis).
const CONTACT = 'oceanbuddy.contact@gmail.com';
// G9 : clés interdites (nom exact, sans tenir compte des majuscules, à toute profondeur).
const CLES_G9 = ['genre', 'sexe', 'age', 'photo', 'avatar', 'distance', 'disponible', 'dispo', 'maintenant', 'enligne'];
const signalerP = (d, corps) => d.call('POST', '/api/v1/personnes/signaler', corps);
const ILLEGAL = { motif: 'illegal', explication: 'Cette personne publie des menaces de violence envers un autre membre.', bonneFoi: true };
const SECOURS = 'En danger, appelle tout de suite les secours du pays (numéros dans l’app, bouton Urgence). Ocean Buddy n’est pas un service d’urgence.';
const U_EMPREINTE = /u_[0-9a-f]{20}/;
const moderation = async (owner) => (await owner.call('GET', '/api/v1/moderation')).data;
const nuit = (w, env) => w.scheduled({ cron: '17 3 * * *' }, env);
const profilDe = (env, email) => subDe(email).then((sub) => env.DB.raw.prepare('SELECT * FROM profils_publics WHERE user_id = ?').get(sub));
/** Huit jours plus tard : les comptes ont 7 jours et plus (signaleurs « fiables ») ; nouvelle session pour chacun. */
async function vieillir(c, ...ds) {
  c.t += 8 * DAY;
  for (const d of ds) await d.login(d.email);
}
/** Doublure de la liaison d'e-mails de Cloudflare : garde les messages, n'envoie rien. */
function boiteMail() {
  const envoyes = [];
  return { envoyes, send: async (m) => { envoyes.push(m); } };
}

test('§ 9 test 7 (partie personnes) : G4 et G9 — profil public sans spots, retours signés au mois, aucune clé interdite', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const anon = device(w, env, { ip: '203.0.113.71' });
  const r = await retour(lea, SPOT, '2026-12-07', { signe: true });
  // Retour signé lu par les autres : date au mois (G4).
  const vu = (await anon.call('GET', `/api/v1/retours?spot=${SPOT}`)).data;
  const signe = [...vu.recents, ...vu.recents24h].find((x) => x.id === r);
  assert.deepEqual([signe.auteur.pseudo, signe.date], ['Lea_surf', '2026-12']);
  // Profil public : aucune liste de spots, aucun identifiant ni position.
  const profil = (await anon.call('GET', '/api/v1/profil?pseudo=Lea_surf')).data;
  assert.equal(profil.pseudo, 'Lea_surf');
  assert.ok(!('spots' in profil));
  const autres = [vu, profil, (await tom.call('GET', '/api/v1/profil?pseudo=Lea_surf')).data,
    (await signalerP(tom, { pseudo: 'Lea_surf', motif: 'harcelement', precision: 'Messages insistants.' })).data,
    (await tom.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' })).data];
  for (const x of autres) for (const k of ['user_id', 'email', 'lat', 'lon', 'distance']) assert.ok(!cles(x).has(k), `${k} dans ${JSON.stringify(x).slice(0, 120)}`);
  assert.ok(!JSON.stringify(autres).includes(await subDe('lea@example.com')));
  // G9 : profil (le sien et celui des autres), réponses du lot et clés ajoutées à l'export.
  const exp = (await lea.call('GET', '/api/v1/account/export')).data.communaute;
  const g9 = [(await lea.call('PUT', '/api/v1/profil/moi', { age18: true })).data, (await lea.call('GET', '/api/v1/profil/moi')).data, profil, ...autres.slice(3),
    ...['reponseAge', 'profilEnrichi', 'signalementsFaits', 'contestations', 'blocagesFaits'].map((k) => { assert.ok(k in exp, k); return exp[k]; })];
  for (const x of g9) for (const k of cles(x)) assert.ok(!CLES_G9.includes(k.toLowerCase()), `${k} (G9)`);
  // GET /profil/moi : les seuils viennent du serveur, ses spots seulement pour elle.
  const moi = (await lea.call('GET', '/api/v1/profil/moi')).data;
  assert.deepEqual([moi.majeur, moi.ageMin, moi.ageRelation, moi.relationSuspendue], [true, 15, 18, false]);
  assert.deepEqual(moi.profil.spots, [{ id: SPOT, n: 1, dernier: '2026-12' }]);
});

test('§ 9 test 8 : âge — signature des 18 ans et plus, « non » verrouillé 12 mois, lever_age, tribus, règles 2027-01', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), anon = device(w, env, { ip: '203.0.113.72' });
  // 16 ans : profil créé (15 ans et plus), jamais de « oui » à la question des 18 ans.
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: null });
  const id = await publie(owner, (await cree(jeune, { ...BON_PLAN, signe: true })).id);
  assert.equal((await lire(anon, `spot=${SPOT}`)).data.apports.find((x) => x.id === id).auteur.pseudo, null);
  assert.equal(env.DB.raw.prepare('SELECT signe FROM apports_spots WHERE id = ?').get(id).signe, 0, 'enregistré non signé');
  const r = await retour(jeune, SPOT, '2026-12-07', { signe: true });
  assert.equal(env.DB.raw.prepare('SELECT signe FROM retours WHERE id = ?').get(r).signe, 0);
  assert.equal((await anon.call('GET', '/api/v1/profil?pseudo=Jeune_surf')).status, 404);
  assert.deepEqual((await jeune.call('POST', '/api/v1/tribus', {})).data, { error: 'age_18_requis' });
  // Majeure qui répond « non » : majeur:false, profil 404 pour les autres, ses contenus ne sont plus signés (calculé à la lecture).
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const sien = await publie(owner, (await cree(lea, { ...BON_PLAN, signe: true, texte: 'Le café du port sert un petit déjeuner copieux dès six heures.' })).id);
  assert.equal((await lire(anon, `spot=${SPOT}`)).data.apports.find((x) => x.id === sien).auteur.pseudo, 'Lea_surf');
  const non = await lea.call('PUT', '/api/v1/profil/moi', { age18: false });
  assert.deepEqual([non.status, non.data.majeur, non.data.age18], [200, false, false]);
  assert.equal((await anon.call('GET', '/api/v1/profil?pseudo=Lea_surf')).status, 404);
  assert.equal((await lire(anon, `spot=${SPOT}`)).data.apports.find((x) => x.id === sien).auteur.pseudo, null);
  const p = await profilDe(env, 'lea@example.com');
  assert.deepEqual([p.majeur_confirme_le, typeof p.mineur_declare_le], [null, 'number'], 'deux dates seulement, jamais l’âge');
  // Le lendemain : « oui » verrouillé (409) ; le fondateur lève la réponse, avec un exposé.
  c.t += DAY;
  await lea.login(lea.email); await owner.login(owner.email);
  assert.deepEqual((await lea.call('PUT', '/api/v1/profil/moi', { age18: true })).data, { error: 'age_verrouille' });
  assert.equal((await decider(owner, 'lever_age', 'Lea_surf')).status, 200);
  const d = (await lea.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.deepEqual([d.decision, d.cible.type], ['age_leve', 'personne']);
  assert.ok(d.expose.faits.length > 10);
  assert.equal((await lea.call('PUT', '/api/v1/profil/moi', { age18: true })).status, 200);
  assert.equal((await anon.call('GET', '/api/v1/profil?pseudo=Lea_surf')).status, 200);
  // Règles 2027-01 : la question d'âge fait partie de l'acceptation ; non acceptées → 403 regles_requises.
  const env2 = await ouvert({ RETOURS_REGLES_VERSION: '2027-01' });
  const ana = await membre(w, env2, 'ana@example.com', { profil: false });
  assert.deepEqual((await ana.call('PUT', '/api/v1/profil/moi', { regles: '2027-01', age15: true })).data, { error: 'age_requis' });
  assert.equal((await ana.call('PUT', '/api/v1/profil/moi', { regles: '2027-01', age15: true, age18: true, pseudo: 'Ana_essai' })).status, 200);
  // Un profil d'avant (règles 2026-12, jamais répondu) : écritures refusées jusqu'à la nouvelle acceptation, réponse comprise.
  env2.DB.raw.prepare("UPDATE profils_publics SET regles_version = '2026-12', majeur_confirme_le = NULL WHERE user_id = ?").run(await subDe('ana@example.com'));
  assert.deepEqual((await poster(ana, BON_PLAN)).data, { error: 'regles_requises' });
  assert.deepEqual((await ana.call('PUT', '/api/v1/profil/moi', { regles: '2027-01' })).data, { error: 'age_requis' });
  assert.equal((await ana.call('PUT', '/api/v1/profil/moi', { regles: '2027-01', age18: false })).status, 200);
  assert.equal((await poster(ana, { ...BON_PLAN, signe: true })).status, 201, '15 ans et plus : publier non signé reste possible');
});

test('§ 9 test 9 : blocage réciproque — contenus signés et profils dans les deux sens, débloquer, masque anonyme, index blocages_cle', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), anon = device(w, env, { ip: '203.0.113.73' });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const deLea = await publie(owner, (await cree(lea, { ...BON_PLAN, signe: true })).id);
  const anonLea = await publie(owner, (await cree(lea, { ...BON_PLAN, texte: 'Le marché couvert vend des fruits du coin le dimanche matin.' })).id);
  const deTom = await publie(owner, (await cree(tom, { ...BON_PLAN, signe: true, texte: 'La location de vélos près de la gare est la moins chère du coin.' })).id);
  const ids = async (d) => (await lire(d, `spot=${SPOT}`)).data.apports.map((x) => x.id).sort();
  const profil = async (d, pseudo) => (await d.call('GET', `/api/v1/profil?pseudo=${pseudo}`)).status;
  // Léa bloque Tom par son pseudo : clé « bloc|<sub> », réciproque.
  const b = await lea.call('POST', '/api/v1/blocages', { pseudo: 'Tom_kite' });
  assert.equal(b.status, 200);
  const [cle] = b.data.auteurs;
  assert.deepEqual(await ids(lea), [deLea, anonLea].sort(), 'Léa ne voit plus les contenus signés de Tom');
  assert.deepEqual(await ids(tom), [anonLea, deTom].sort(), 'Tom, connecté, ne voit plus ceux de Léa');
  assert.deepEqual(await ids(anon), [deLea, anonLea, deTom].sort(), 'sans compte : publics');
  assert.deepEqual([await profil(lea, 'Tom_kite'), await profil(tom, 'Lea_surf'), await profil(anon, 'Lea_surf')], [404, 404, 200]);
  // Débloquer rétablit tout.
  assert.equal((await lea.call('POST', '/api/v1/blocages', { auteur: cle, masque: false })).status, 200);
  assert.deepEqual(await ids(tom), [deLea, anonLea, deTom].sort());
  assert.deepEqual([await profil(lea, 'Tom_kite'), await profil(tom, 'Lea_surf')], [200, 200]);
  // Un masque « bloc-anon » (contenu non signé) ne bloque pas la personne.
  assert.equal((await tom.call('POST', '/api/v1/blocages', { apport: anonLea })).status, 200);
  assert.deepEqual(await ids(tom), [deLea, deTom].sort());
  assert.deepEqual(await ids(lea), [deLea, anonLea, deTom].sort());
  assert.deepEqual([await profil(lea, 'Tom_kite'), await profil(tom, 'Lea_surf')], [200, 200]);
  // Bloquer un pseudo inconnu ou mineur : 404 ; « qui me bloque » lu par l'index blocages_cle.
  await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: null });
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Jeune_surf' })).status, 404);
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Personne_ici' })).status, 404);
  const plan = env.DB.raw.prepare(`EXPLAIN QUERY PLAN ${SQL_QUI_ME_BLOQUE}`).all('x'.repeat(20)).map((x) => x.detail).join(' ');
  assert.match(plan, /blocages_cle/);
});

test('§ 9 test 10 : signaler une personne — accusé, cible stable, mesures des signaleurs fiables, plafond « mineur », alerte sans texte', async () => {
  const mail = boiteMail();
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert({ AVIS_MAIL: mail, AVIS_DESTINATAIRE: CONTACT, AVIS_EXPEDITEUR: CONTACT });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), max = await membre(w, env, 'max@example.com', { pseudo: 'Max_vague' });
  const zoe = await membre(w, env, 'zoe@example.com', { pseudo: 'Zoe_ride' });
  const fiables = [];
  for (let i = 0; i < 4; i++) fiables.push(await membre(w, env, `fiable${i}@example.com`));
  await vieillir(c, lea, max, zoe, ...fiables);
  const neuf = await membre(w, env, 'neuf@example.com');
  env.DB.raw.prepare('UPDATE accounts SET created_at = ? WHERE user_id = ?').run(c.t - 2 * DAY, await subDe('neuf@example.com'));
  const anon = device(w, env, { ip: '203.0.113.74' });
  const suspendu = async (email) => !!(await profilDe(env, email)).relation_suspendue_le;
  assert.equal((await signalerP(anon, { pseudo: 'Lea_surf', motif: 'harcelement' })).status, 401, 'sans compte');
  // Accusé de réception ; la personne visée est « u_ » + empreinte, stable quand le pseudo change.
  const r1 = await signalerP(fiables[0], { pseudo: 'Lea_surf', motif: 'harcelement', precision: 'Messages insistants après un refus.' });
  assert.equal(r1.status, 202);
  assert.match(r1.data.accuse.id, /^s_/);
  assert.deepEqual([r1.data.ok, r1.data.delaiTraitement, r1.data.accuse.cible], [true, '48 h', { type: 'personne' }], 'l’empreinte u_ n’est jamais rendue');
  // § 3.3 : les secours du pays, jamais « le 112 » seul (ce n'est pas le numéro officiel partout).
  assert.ok(r1.data.accuse.texte.includes(SECOURS), r1.data.accuse.texte);
  assert.doesNotMatch(r1.data.accuse.texte, /112/);
  assert.equal((await lea.call('PUT', '/api/v1/profil/moi', { pseudo: 'Lea_vague' })).status, 200);
  assert.equal((await signalerP(fiables[1], { pseudo: 'Lea_vague', motif: 'insulte' })).status, 202);
  const cibles = env.DB.raw.prepare("SELECT DISTINCT cible_id FROM signalements_contenus WHERE cible_type = 'personne'").all().map((x) => x.cible_id);
  assert.equal(cibles.length, 1);
  assert.match(cibles[0], /^u_[0-9a-f]{20}$/);
  assert.equal(await suspendu('lea@example.com'), false, 'deux signaleurs fiables : pas encore');
  // 3 signaleurs fiables différents, quel que soit le motif : mise en relation suspendue, exposé « automatique ».
  assert.equal((await signalerP(fiables[2], { pseudo: 'Lea_vague', motif: 'faux_profil' })).status, 202);
  assert.equal(await suspendu('lea@example.com'), true);
  const d = (await lea.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.deepEqual([d.decision, d.automatique, d.cible.type], ['suspension_relation', 'decision', 'personne']);
  assert.equal((await anon.call('GET', '/api/v1/profil?pseudo=Lea_vague')).status, 404);
  assert.equal(mail.envoyes.length, 0, 'aucune alerte pour ces motifs');
  // « mineur » d'un signaleur fiable : suspension tout de suite, exposé automatique, alerte sans texte, sans pseudo, sans identifiant.
  assert.equal((await signalerP(fiables[3], { pseudo: 'Max_vague', motif: 'mineur', precision: 'Dit avoir quinze ans dans son récit.' })).status, 202);
  assert.equal(await suspendu('max@example.com'), true);
  assert.equal((await max.call('GET', '/api/v1/decisions')).data.decisions[0].automatique, 'decision');
  assert.equal(mail.envoyes.length, 1);
  const m = JSON.stringify(mail.envoyes[0]);
  assert.match(m, /signalement urgent/);
  for (const interdit of ['Max_vague', 'quinze', 'u_', 's_', await subDe('max@example.com')]) assert.ok(!m.includes(interdit), interdit);
  // Deuxième « mineur » du jour du même compte : 429. Depuis un compte de 2 jours : enregistré, aucune mesure (l'alerte part).
  assert.deepEqual((await signalerP(fiables[3], { pseudo: 'Zoe_ride', motif: 'mineur' })).status, 429);
  assert.equal((await signalerP(neuf, { pseudo: 'Zoe_ride', motif: 'mineur' })).status, 202);
  assert.equal(await suspendu('zoe@example.com'), false);
  assert.equal(mail.envoyes.length, 2);
  // On ne se signale pas soi-même ; un pseudo inconnu : 404.
  assert.equal((await signalerP(zoe, { pseudo: 'Zoe_ride', motif: 'autre' })).status, 400);
  assert.equal((await signalerP(zoe, { pseudo: 'Inconnu_ici', motif: 'autre' })).status, 404);
});

test('§ 9 test 11 : POST /decisions/contester — une fois, dans les 6 mois, puis 409 ; la contestation entre dans la file', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com');
  assert.equal((await decider(owner, 'suspendre_relation', 'Lea_surf', { motif: 'harcelement', faits: 'Plusieurs messages insistants après un refus.' })).status, 200);
  const d = (await lea.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.equal(d.decision, 'suspension_relation');
  const contester = (u, corps) => u.call('POST', '/api/v1/decisions/contester', corps);
  const TEXTE = 'Je ne connais pas la personne qui a écrit ces messages, ce n’est pas moi.';
  assert.equal((await contester(tom, { id: d.id, texte: TEXTE })).status, 404, 'seulement une décision qui me vise');
  assert.equal((await contester(lea, { id: d.id, texte: 'Court' })).status, 400);
  const ok = await contester(lea, { id: d.id, texte: TEXTE });
  assert.equal(ok.status, 200);
  assert.deepEqual((await contester(lea, { id: d.id, texte: TEXTE })).data, { error: 'deja_conteste' });
  const file = await moderation(owner);
  assert.deepEqual(file.contestations.map((x) => [x.decision, x.code, x.texte]), [[d.id, 'suspension_relation', TEXTE]]);
  assert.ok(!JSON.stringify(file.contestations).includes(await subDe('lea@example.com')));
  // La nouvelle décision du fondateur sur cette personne clôt la contestation : elle sort de la file et du compte « à modérer ».
  c.t += 60_000;
  await owner.login(owner.email);
  assert.equal((await decider(owner, 'retablir_relation', 'Lea_surf')).status, 200);
  const apres = await moderation(owner);
  assert.deepEqual(apres.contestations, []);
  assert.equal(apres.aModerer, file.aModerer - 1);
  // Plus de 6 mois après la décision : 409.
  const d2 = (await lea.call('GET', '/api/v1/decisions')).data.decisions.find((x) => x.decision === 'retablissement_relation');
  env.DB.raw.prepare('UPDATE decisions_motifs SET cree_le = ? WHERE id = ?').run(c.t - 7 * 30 * DAY, d2.id);
  assert.deepEqual((await contester(lea, { id: d2.id, texte: TEXTE })).data, { error: 'recours_clos' });
});

test('§ 9 test 12 : export et suppression — clés du contrat, jamais ce qui vise la personne ; compte signalé : suppression différée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com');
  assert.equal((await signalerP(tom, { pseudo: 'Lea_surf', motif: 'harcelement', precision: 'Messages insistants.' })).status, 202);
  assert.equal((await tom.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' })).status, 200);
  // Décision prise sur le dossier (u_…) : l'empreinte reste au serveur, ni la personne visée ni le signaleur ne la lisent.
  const dossierLea = env.DB.raw.prepare("SELECT cible_id FROM signalements_contenus WHERE cible_type = 'personne'").get().cible_id;
  assert.equal((await decider(owner, 'suspendre_relation', dossierLea, { motif: 'harcelement', faits: 'Messages insistants signalés.' })).status, 200);
  assert.doesNotMatch(JSON.stringify((await lea.call('GET', '/api/v1/decisions')).data), U_EMPREINTE);
  const dec = (await lea.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.equal((await lea.call('POST', '/api/v1/decisions/contester', { id: dec.id, texte: 'Ce n’est pas moi qui ai écrit ces messages.' })).status, 200);
  const deLea = (await lea.call('GET', '/api/v1/account/export')).data.communaute;
  assert.equal(deLea.reponseAge.reponse, 'oui');
  assert.match(deLea.reponseAge.le, /^\d{4}-\d{2}-\d{2}T/);
  // profilEnrichi : rien de déclaré, aucun consentement (lot b, migration 0010).
  assert.deepEqual([deLea.profilEnrichi, deLea.signalementsFaits, deLea.blocagesFaits], [{ paysFaits: [], interets: [], langues: [], visibilite: {} }, [], []]);
  assert.deepEqual(deLea.contestations.map((x) => [x.decision, x.code]), [[dec.id, 'suspension_relation']]);
  const toutLea = JSON.stringify((await lea.call('GET', '/api/v1/account/export')).data);
  assert.ok(!toutLea.includes('Messages insistants.') && !/u_[0-9a-f]{20}/.test(toutLea), 'jamais les signalements qui la visent');
  const deTom = (await tom.call('GET', '/api/v1/account/export')).data;
  assert.deepEqual(deTom.communaute.signalementsFaits.map((x) => [x.cible.type, x.motif, x.precision]), [['personne', 'harcelement', 'Messages insistants.']]);
  assert.equal(deTom.communaute.blocagesFaits.length, 1);
  assert.ok(!JSON.stringify(deTom).includes('Lea_surf'), 'ni le pseudo vu ni la personne visée');
  assert.doesNotMatch(JSON.stringify(deTom), U_EMPREINTE, 'ni l’empreinte de la personne signalée (elle relierait deux pseudos)');
  assert.doesNotMatch(JSON.stringify((await tom.call('GET', '/api/v1/signalements')).data), U_EMPREINTE);
  // Suppression d'un compte signalé : différée jusqu'à la fin du scellé (12 mois après le dernier signalement).
  await lea.login(lea.email); // connexion récente exigée
  const sup = await lea.call('DELETE', '/api/v1/account');
  assert.equal(sup.status, 200);
  assert.deepEqual([sup.data.ok, sup.data.differe], [true, '2027-12']);
  assert.deepEqual((await lea.login(lea.email)).data, { error: 'compte_ferme' }, 'plus de connexion');
  assert.equal(await profilDe(env, 'lea@example.com'), undefined, 'plus rien de visible');
  await membre(w, env, 'autre@example.com', { pseudo: 'Lea_surf' }); // pseudo libéré
  const dossier = (await moderation(owner)).personnes[0];
  assert.deepEqual([dossier.compteFerme, dossier.signalements[0].pseudoVu, dossier.signalements[0].precision], [true, 'Lea_surf', 'Messages insistants.']);
  assert.ok(compter(env, 'journal_moderation', "action = 'consulter_scelle'") >= 1, 'chaque consultation du scellé est journalisée');
  // Après le scellé (dossier clos, 12 mois passés), la tâche de nuit efface le compte et le dossier.
  const sub = await subDe('lea@example.com');
  await nuit(w, env);
  assert.equal(compter(env, 'accounts', 'user_id = ?', sub), 1);
  env.DB.raw.prepare('UPDATE signalements_contenus SET ouvert = 0 WHERE vise_user_id = ?').run(sub);
  c.t += 366 * DAY;
  await nuit(w, env);
  assert.equal(compter(env, 'accounts', 'user_id = ?', sub), 0);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'personne'"), 0);
});

test('§ 9 test 13 (partie personnes) : wrangler.toml — règles 2027-01, alertes et délai de traitement ; aucune ouverture', () => {
  const toml = readFileSync(new URL('../server/ob-api/wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /^RETOURS_REGLES_VERSION = "2027-01"$/m);
  assert.match(toml, /^ALERTES_BUDGET_JOUR = "10"$/m);
  assert.match(toml, /^DELAI_TRAITEMENT = "48 h"$/m);
  for (const nom of ['CONTACTS_TEXTE_LIBRE', 'ETABLISSEMENTS_OUVERTS', 'QUI_Y_VA_OUVERT', 'CONTACTS_OUVERTS', 'PROFIL_ENRICHI_OUVERT']) assert.match(toml, new RegExp(`^${nom} = "0"$`, 'm'), nom);
  const mcp = readFileSync(new URL('../server/ob-api/src/mcp.js', import.meta.url), 'utf8');
  for (const motCle of ['comptes_bannis', 'personnes', 'majeur_confirme_le', 'pseudo_vu', 'vise_user_id']) assert.ok(!mcp.includes(motCle), motCle);
});

test('§ 9 test 14 (partie personnes) : G1 — base vide : dossiers, contestations, décisions, signalements et exports vides', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const file = await moderation(owner);
  assert.deepEqual([file.personnes, file.contestations], [[], []]);
  assert.deepEqual((await lea.call('GET', '/api/v1/decisions')).data.decisions, []);
  assert.deepEqual((await lea.call('GET', '/api/v1/signalements')).data.signalements, []);
  const e = (await lea.call('GET', '/api/v1/account/export')).data.communaute;
  assert.deepEqual([e.signalementsFaits, e.contestations, e.blocagesFaits, e.profilEnrichi], [[], [], [], { paysFaits: [], interets: [], langues: [], visibilite: {} }]);
  for (const t of ['comptes_bannis', 'signalements_contenus', 'decisions_motifs', 'blocages']) assert.equal(compter(env, t), 0, t);
});

test('§ 9 test 16 : bannis — exposé, écritures refusées, empreinte de la boîte normalisée, nouveau compte refusé, 3 ans, levée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  // Boîte Gmail de test : l'adresse de contact elle-même (aucune autre adresse réelle dans les tests).
  const b1 = await membre(w, env, CONTACT, { pseudo: 'Banni_essai' }), b2 = await membre(w, env, 'b2@example.com', { pseudo: 'Banni_deux' });
  for (const p of ['Banni_essai', 'Banni_deux']) assert.equal((await signalerP(tom, { pseudo: p, motif: 'harcelement' })).status, 202);
  // Un contenu et un retour de Tom, que la boîte bannie tentera de signaler plus bas.
  const apportTom = await publie(owner, (await cree(tom, BON_PLAN)).id);
  const retourTom = await retour(tom, SPOT, '2026-12-07');
  const cibleDe = async (email) => env.DB.raw.prepare("SELECT cible_id FROM signalements_contenus WHERE cible_type = 'personne' AND vise_user_id = ?").get(await subDe(email)).cible_id;
  assert.deepEqual((await decider(owner, 'bannir', await cibleDe(CONTACT), { motif: 'harcelement' })).data, { error: 'faits_requis' });
  for (const e of [CONTACT, 'b2@example.com'])
    assert.equal((await decider(owner, 'bannir', await cibleDe(e), { motif: 'harcelement', faits: 'Menaces répétées envers plusieurs membres.' })).status, 200);
  assert.equal((await b1.call('GET', '/api/v1/decisions')).data.decisions[0].decision, 'bannissement');
  assert.equal(compter(env, 'comptes_bannis'), 0, 'le serveur ne voit l’e-mail que dans le jeton de la personne');
  // Prochaine écriture : 403 compte_restreint, et l'empreinte est écrite.
  assert.deepEqual((await poster(b2, BON_PLAN)).data, { error: 'compte_restreint' });
  assert.equal(compter(env, 'comptes_bannis'), 1);
  // La suppression du compte écrit l'empreinte (au plus tard).
  await b1.login(CONTACT);
  assert.equal((await b1.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'comptes_bannis'), 2);
  // La même boîte écrite autrement : 403 compte_banni à la première écriture, et aucune ligne de compte.
  let ip = 90;
  // (Le Worker met l'e-mail en minuscules avant le fournisseur d'identité : chaque variante ajoute donc aussi des points, une partie
  // « +… » ou l'autre domaine de Gmail, pour être une autre identité.)
  for (const e of ['Ocean.Buddy.Contact@Gmail.com', 'oceanbuddy.contact+voyage@gmail.com', 'OceanBuddyContact@GoogleMail.com']) {
    const d = device(w, env, { ip: `203.0.113.${ip++}` });
    assert.equal((await d.login(e)).status, 200, 'se connecter reste possible');
    assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true, age18: true })).data, { error: 'compte_banni' }, e);
    assert.deepEqual((await signalerP(d, { pseudo: 'Tom_kite', motif: 'harcelement' })).data, { error: 'compte_banni' }, e);
    // Signaler un contenu connecté passe aussi par ensureAccount : refusé, et rien n'est compté dans les signalements qui masquent.
    assert.deepEqual((await d.call('POST', '/api/v1/apports/signaler', { apport: apportTom, motif: 'faux' })).data, { error: 'compte_banni' }, e);
    assert.deepEqual((await d.call('POST', '/api/v1/retours/signaler', { retour: retourTom, motif: 'faux' })).data, { error: 'compte_banni' }, e);
    assert.equal(compter(env, 'accounts', 'user_id = ?', await subDe(e.toLowerCase())), 0, e);
  }
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'") + compter(env, 'retour_signalements'), 0);
  await membre(w, env, 'autre@example.com'); // un autre e-mail passe
  // Ni user_id ni e-mail en clair dans comptes_bannis.
  assert.deepEqual(env.DB.raw.prepare('PRAGMA table_info(comptes_bannis)').all().map((x) => x.name), ['empreinte', 'decision_id', 'cree_le', 'expire_le']);
  for (const r of env.DB.raw.prepare('SELECT * FROM comptes_bannis').all()) assert.ok(!JSON.stringify(r).includes('@') && /^[0-9a-f]{20}$/.test(r.empreinte));
  // Levée par l'e-mail (la personne a écrit) : l'empreinte part, le compte qui existe encore est rétabli, rien dans le journal.
  assert.equal((await decider(owner, 'lever_bannissement', undefined, { email: 'B2@example.com' })).status, 200);
  assert.equal(compter(env, 'comptes_bannis'), 1);
  assert.equal((await profilDe(env, 'b2@example.com')).banni_le, null);
  assert.ok((await b2.call('GET', '/api/v1/decisions')).data.decisions.some((x) => x.decision === 'levee_bannissement'));
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM journal_moderation').all()).includes('@'));
  // La tâche de nuit efface l'empreinte après 3 ans, pas avant.
  c.t += 3 * 365 * DAY - DAY;
  await nuit(w, env);
  assert.equal(compter(env, 'comptes_bannis'), 1);
  c.t += 2 * DAY;
  await nuit(w, env);
  assert.equal(compter(env, 'comptes_bannis'), 0);
});

test('§ 9 test 22 : article 16 sur POST /personnes/signaler — compte, explication, bonne foi ; pseudo vu pour le fondateur seul', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com');
  const anon = device(w, env, { ip: '203.0.113.75' });
  const P = { pseudo: 'Lea_surf' };
  assert.equal((await signalerP(anon, { ...P, ...ILLEGAL })).status, 401);
  assert.deepEqual((await signalerP(tom, { ...P, motif: 'illegal', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await signalerP(tom, { ...P, ...ILLEGAL, explication: 'x'.repeat(1001) })).data, { error: 'explication_trop_longue' });
  assert.deepEqual((await signalerP(tom, { ...P, ...ILLEGAL, bonneFoi: undefined })).data, { error: 'bonne_foi_requise' });
  const ok = await signalerP(tom, { ...P, ...ILLEGAL });
  assert.equal(ok.status, 202);
  assert.match(ok.data.accuse.id, /^s_/);
  assert.match(env.DB.raw.prepare("SELECT cible_id FROM signalements_contenus WHERE cible_type = 'personne'").get().cible_id, /^u_[0-9a-f]{20}$/);
  const lu = async () => (await moderation(owner)).personnes[0].signalements[0];
  assert.deepEqual(await lu(), { ...(await lu()), motif: 'illegal', explication: ILLEGAL.explication, bonneFoi: true, pseudoVu: 'Lea_surf' });
  assert.notEqual((await tom.call('GET', '/api/v1/moderation')).status, 200, 'le fondateur seul');
  // Après un changement de pseudo, le fondateur lit toujours le pseudo vu.
  assert.equal((await lea.call('PUT', '/api/v1/profil/moi', { pseudo: 'Lea_vague' })).status, 200);
  assert.equal((await lu()).pseudoVu, 'Lea_surf');
  for (const d of [tom, lea]) {
    const e = JSON.stringify((await d.call('GET', '/api/v1/account/export')).data);
    assert.ok(!/pseudo_?vu/i.test(e) && !e.includes('Lea_surf'), 'ni pseudo_vu, ni le pseudo vu, dans aucun export');
  }
});

test('§ 9 test 24 : pas de compteur de « Merci » — monMerci seulement ; aide:true pour l’auteur ; le Gardien compte toujours', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), anon = device(w, env, { ip: '203.0.113.76' });
  const a = await publie(owner, (await cree(lea, { ...BON_PLAN, signe: true })).id);
  const b = await publie(owner, (await cree(lea, { ...COUTUME })).id);
  const fans = [];
  for (let i = 0; i < 5; i++) fans.push(await membre(w, env, `fan${i}@example.com`));
  for (const f of fans) assert.deepEqual((await f.call('POST', '/api/v1/apports/merci', { apport: a })).data, { ok: true, merci: true });
  const sansNombre = (x) => [...cles(x)].filter((k) => /merci/i.test(k) && k !== 'monMerci' && k !== 'merci');
  const lectures = [(await lire(anon, `spot=${SPOT}`)).data, (await lire(fans[0], `spot=${SPOT}`)).data, (await lire(anon, 'pays=PT&inclure=zones')).data,
    (await lire(anon, 'zone=pt-ericeira')).data];
  for (const x of lectures) assert.deepEqual(sansNombre(x), [], JSON.stringify(x).slice(0, 120));
  const vu = async (d) => (await lire(d, `spot=${SPOT}`)).data.apports.find((x) => x.id === a).monMerci;
  assert.deepEqual([await vu(fans[0]), await vu(anon)], [true, false]);
  await fans[0].call('POST', '/api/v1/apports/merci', { apport: a, merci: false });
  assert.equal(await vu(fans[0]), false);
  await fans[0].call('POST', '/api/v1/apports/merci', { apport: a });
  // L'auteur lit « a aidé » (vrai ou faux), jamais un nombre.
  const miens = (await lea.call('GET', '/api/v1/apports/miens')).data.apports;
  assert.deepEqual(miens.map((x) => [x.id, x.aide]).sort(), [[a, true], [b, false]].sort());
  assert.deepEqual(sansNombre(miens), []);
  // Le nombre reste en base pour le Gardien du spot (test 15).
  assert.equal(env.DB.raw.prepare('SELECT mercis FROM gardiens_spots WHERE spot_id = ?').get(SPOT).mercis, 5);
});

test('§ 9 test 25 : libellé large des zones — le script échoue sur un nom de spot ; GET /apports/etat rend nomLarge', async () => {
  const cat = [{ id: 'spot-h', name: 'Hossegor', country: 'France', coords: { lat: 43.66, lon: -1.44 } },
    { id: 'spot-u', name: 'Uluwatu — Bali', country: 'Indonésie', coords: { lat: -8.8, lon: 115.1 } }];
  const zones = { 'fr-test': { country: 'FR' }, 'id-test': { country: 'ID' } };
  assert.throws(() => construireLieux(cat, zones, PAYS_ISO, { 'fr-test': 'Plages d’Hossegor' }), /contient le nom d'un spot du catalogue/);
  assert.throws(() => construireLieux(cat, zones, PAYS_ISO, { 'fr-test': 'HOSSEGOR et environs' }), /contient le nom d'un spot/);
  // « Bali » précise le lieu d'« Uluwatu » : ce n'est pas un nom de spot ; une zone sans libellé n'en a pas.
  const ok = construireLieux(cat, zones, PAYS_ISO, { 'fr-test': 'Sud des Landes', 'id-test': 'Sud de Bali' });
  assert.deepEqual(ok.zones, [{ id: 'fr-test', pays: 'FR', nomLarge: 'Sud des Landes' }, { id: 'id-test', pays: 'ID', nomLarge: 'Sud de Bali' }]);
  assert.deepEqual(construireLieux(cat, zones, PAYS_ISO, {}).zones, [{ id: 'fr-test', pays: 'FR' }, { id: 'id-test', pays: 'ID' }]);
  assert.throws(() => construireLieux(cat, zones, PAYS_ISO, { 'xx-absente': 'Nulle part' }), /zone inconnue/);
  // Vraies données : la table est vérifiée par le script (test 23) ; l'app lit nomLarge dans GET /apports/etat.
  const etat = (await device(createWorker(), await ouvert()).call('GET', '/api/v1/apports/etat')).data;
  assert.equal(etat.lieux.zones.find((z) => z.id === 'fr-landes-hossegor').nomLarge, 'Sud des Landes');
  assert.equal(etat.lieux.zones.filter((z) => z.nomLarge).length, Object.keys(ZONES_LARGES).length);
  assert.ok(!('nomLarge' in etat.lieux.zones.find((z) => z.id === 'bz-belize-blue-hole')), 'sans libellé juste : pas de nomLarge');
});

test('§ 9 test 26 : maintenir_decision — la contestation est close par un exposé « décision maintenue », sans rien changer d’autre', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const FAITS = 'Trois membres décrivent les mêmes messages insistants ; ta contestation n’apporte pas de fait nouveau.';
  const contester = (corps) => lea.call('POST', '/api/v1/decisions/contester', corps);
  const TEXTE = 'Je ne connais pas la personne qui a écrit ces messages, ce n’est pas moi.';
  // Une décision sur la personne (suspension) et une sur un contenu (apport refusé), toutes deux contestées.
  assert.equal((await decider(owner, 'suspendre_relation', 'Lea_surf', { motif: 'harcelement', faits: 'Plusieurs messages insistants après un refus.' })).status, 200);
  const apport = (await cree(lea, BON_PLAN)).id;
  assert.equal((await decider(owner, 'refuser_apport', apport, { motif: 'hors_lieu' })).status, 200);
  const decs = (await lea.call('GET', '/api/v1/decisions')).data.decisions;
  const susp = decs.find((x) => x.decision === 'suspension_relation'), refus = decs.find((x) => x.decision === 'refus');
  // Pas encore contestée : rien à maintenir.
  assert.deepEqual((await decider(owner, 'maintenir_decision', susp.id, { faits: FAITS })).data, { error: 'statut_bloque' });
  for (const d of [susp, refus]) assert.equal((await contester({ id: d.id, texte: TEXTE })).status, 200);
  const avant = await moderation(owner);
  assert.equal(avant.contestations.length, 2);
  c.t += 60_000;
  await owner.login(owner.email); await lea.login(lea.email);
  // Cible mal formée, inconnue, faits absents.
  assert.deepEqual((await decider(owner, 'maintenir_decision', 'Lea_surf', { faits: FAITS })).data, { error: 'champ_invalide' });
  assert.deepEqual((await decider(owner, 'maintenir_decision', nid('m'), { faits: FAITS })).data, { error: 'introuvable' });
  assert.deepEqual((await decider(owner, 'maintenir_decision', susp.id)).data, { error: 'faits_requis' });
  const profilAvant = await profilDe(env, 'lea@example.com');
  assert.equal((await decider(owner, 'maintenir_decision', susp.id, { faits: FAITS })).status, 200);
  // La contestation sort de la file et du compte « à modérer » ; l'autre reste.
  const apres = await moderation(owner);
  assert.deepEqual(apres.contestations.map((x) => x.decision), [refus.id]);
  assert.equal(apres.aModerer, avant.aModerer - 1);
  // L'exposé « décision maintenue », envoyé comme les autres : même cible, décision d'origine, faits, règle d'origine.
  const m = (await lea.call('GET', '/api/v1/decisions')).data;
  const dm = m.decisions[0];
  assert.deepEqual([dm.decision, dm.cible.type, dm.motif, dm.lu, m.nonLues > 0], ['decision_maintenue', 'personne', 'harcelement', false, true]);
  assert.equal(dm.expose.decision.origine, 'suspension_relation');
  assert.match(dm.expose.decision.texte, /maintient/);
  assert.equal(dm.expose.faits, FAITS);
  assert.equal(dm.expose.regle.code, susp.expose.regle.code);
  assert.deepEqual([dm.expose.recours.juge, dm.expose.recours.delaiMois], [true, null]);
  for (const k of ['user_id', 'email']) assert.ok(!cles(m).has(k), k);
  // Rien d'autre ne change : la mise en relation reste suspendue.
  assert.equal((await profilDe(env, 'lea@example.com')).relation_suspendue_le, profilAvant.relation_suspendue_le);
  // Déjà tranchée : 409 ; la réponse ne se reconteste pas par la route ; la décision d'origine non plus.
  assert.deepEqual((await decider(owner, 'maintenir_decision', susp.id, { faits: FAITS })).data, { error: 'statut_bloque' });
  assert.deepEqual((await contester({ id: dm.id, texte: TEXTE })).data, { error: 'recours_clos' });
  assert.deepEqual((await contester({ id: susp.id, texte: TEXTE })).data, { error: 'deja_conteste' });
  // Contenu : la décision maintenue vise le même apport, la contestation sort de la file.
  assert.equal((await decider(owner, 'maintenir_decision', refus.id, { faits: 'Le texte parle d’un autre lieu que ce spot.' })).status, 200);
  assert.deepEqual((await moderation(owner)).contestations, []);
  const dc = (await lea.call('GET', '/api/v1/decisions')).data.decisions.find((x) => x.decision === 'decision_maintenue' && x.cible.type === 'apport');
  assert.deepEqual([dc.cible.id, dc.expose.decision.origine, dc.expose.regle.code], [apport, 'refus', 'hors_lieu']);
  // Journal : l'exposé contesté et son code, jamais un compte.
  const j = env.DB.raw.prepare("SELECT cible, motif FROM journal_moderation WHERE action = 'maintenir_decision' ORDER BY id").all().map((x) => [x.cible, x.motif]);
  assert.deepEqual(j, [[susp.id, 'suspension_relation'], [refus.id, 'refus']]);
});

test('§ 9 test 27 : G4 — le jour d’un retour signé ne se déduit ni de son rang ni d’aucun champ ; questions gelées et apports aussi', async () => {
  // Deux mondes identiques, sauf le JOUR du retour signé de Léa (2 ou 6 décembre), placé entre des retours anonymes et les
  // retours de Max, qui connaît le jour des siens. Tout ce qu'un autre lit doit être identique dans les deux mondes.
  const ID = (p, k) => `${p}_g4test${String(k).padStart(10, '0')}`;
  async function monde(jourLea) {
    const c = clock(), w = createWorker({ now: c.now }), env = await ouvert({ QUESTIONS_OUVERTES: '1' });
    const owner = await membre(w, env, OWNER, { ip: '198.51.100.201' });
    const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf', ip: '198.51.100.202' });
    const max = await membre(w, env, 'max@example.com', { pseudo: 'Max_vague', ip: '198.51.100.203' });
    const anon = device(w, env, { ip: '203.0.113.90' });
    const autres = [];
    for (let i = 0; i < 4; i++) autres.push(await membre(w, env, `anonyme${i}@example.com`, { ip: `198.51.100.${210 + i}` }));
    // Anonymes les 1, 3, 5, 7 ; Max (connaît ses jours) les 2, 4, 6 ; Léa signe, avec une alerte qu'elle est seule à citer.
    for (const [i, d] of autres.entries()) await retour(d, SPOT, `2026-12-0${2 * i + 1}`, { id: ID('r', i) });
    for (const [i, j] of [2, 4, 6].entries()) await retour(max, SPOT, `2026-12-0${j}`, { id: ID('r', 10 + i) });
    await retour(lea, SPOT, jourLea, { id: ID('r', 20), signe: true, alertes: ['meduses'] });
    // Questions (modèle commun des apports, § 7) : une signée de Léa, écrite le jour choisi, entre des questions anonymes datées.
    const q = [[lea, true], [autres[0], false], [autres[1], false]];
    for (const [i, [d, signe]] of q.entries()) {
      const r = await d.call('POST', '/api/v1/apports', { id: ID('c', 10 + i), type: 'question', spot: SPOT2, langue: 'fr', texte: `Question numéro ${i + 1} : le parking est-il payant ?`, signe });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      await publie(owner, ID('c', 10 + i));
    }
    const ms = (j) => Date.parse(`${j}T10:00:00Z`);
    for (const [k, j] of [[10, jourLea], [11, '2026-12-01'], [12, '2026-12-07']]) env.DB.raw.prepare('UPDATE apports_spots SET cree_le = ? WHERE id = ?').run(ms(j), ID('c', k));
    // Apports : un bon plan signé de Léa écrit le jour choisi, entre deux anonymes ; publiés dans le même ordre.
    for (const [i, [d, signe]] of [[autres[0], false], [lea, true], [autres[1], false]].entries()) {
      assert.equal((await d.call('POST', '/api/v1/apports', { ...BON_PLAN, id: ID('c', i), signe, texte: `${BON_PLAN.texte} Version ${i + 1}.` })).status, 201);
      await publie(owner, ID('c', i));
    }
    env.DB.raw.prepare('UPDATE apports_spots SET cree_le = ? WHERE id = ?').run(ms(jourLea), ID('c', 1));
    // Tout ce que lisent un visiteur sans compte et Max : la page entière, puis page par page (curseur).
    const lu = async (d) => {
      const tout = (await d.call('GET', `/api/v1/retours?spot=${SPOT}&n=20`)).data;
      const pages = [];
      let apres = null;
      do {
        const p = (await d.call('GET', `/api/v1/retours?spot=${SPOT}&n=2${apres ? `&apres=${apres}` : ''}`)).data;
        pages.push(p.recents.map((x) => x.id));
        apres = p.suite;
      } while (apres);
      return { tout, pages, questions: (await lire(d, `spot=${SPOT2}&type=question`)).data,
        apports: (await lire(d, `spot=${SPOT}`)).data, profil: (await d.call('GET', '/api/v1/profil?pseudo=Lea_surf')).data };
    };
    return { anon: await lu(anon), max: await lu(max) };
  }
  const tot = await monde('2026-12-02'), tard = await monde('2026-12-06');
  assert.deepEqual(tot, tard, 'le jour du retour signé changerait une réponse');
  // Et ce qui est rendu : dates au mois partout, le retour signé avec son pseudo, l'alerte qu'elle seule cite datée au mois.
  const vu = tot.anon.tout;
  assert.equal(vu.recents.length, 8);
  assert.ok(vu.recents.every((x) => /^\d{4}-\d{2}$/.test(x.date)), JSON.stringify(vu.recents.map((x) => x.date)));
  assert.deepEqual(vu.recents.filter((x) => x.auteur.pseudo).map((x) => [x.id, x.auteur.pseudo, x.date]), [[ID('r', 20), 'Lea_surf', '2026-12']]);
  assert.deepEqual(vu.synthese.alertes.find((a) => a.id === 'meduses'), { id: 'meduses', n: 1, dernier: '2026-12' });
  // Rangés au mois puis par identifiant : jamais par jour de séance.
  assert.deepEqual(vu.recents.map((x) => x.id), [...vu.recents.map((x) => x.id)].sort().reverse());
  // La carte des 24 h et « recents24h » ne comptent pas le retour signé (il dirait qu'il vient d'être écrit).
  assert.ok(!vu.recents24h.some((x) => x.id === ID('r', 20)));
  assert.equal(vu.synthese.jour.n, 7);
  assert.equal(tot.anon.questions.apports.length, 3);
  assert.ok(tot.anon.questions.apports.every((x) => /^\d{4}-\d{2}$/.test(x.date) && /^\d{4}-\d{2}$/.test(x.verifieLe)));
  assert.ok(tot.anon.apports.apports.every((x) => /^\d{4}-\d{2}$/.test(x.date) && /^\d{4}-\d{2}$/.test(x.verifieLe)));
});

// ---------------------------------------------------------------------------------------------------------------------
// Relecture indépendante du lot (a) : chaque défaut retenu a son test, qui échouait avant la correction.

test('relecture : lever_bannissement ne lève que le bannissement, pas une suspension « mineur » ni une restriction antérieures', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), max = await membre(w, env, 'max@example.com', { pseudo: 'Max_vague' });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  // Avant le bannissement : Max a déjà une mise en relation suspendue (« mineur ») et un compte restreint.
  assert.equal((await decider(owner, 'suspendre_relation', 'Max_vague', { motif: 'mineur', faits: 'Semble avoir quinze ans d’après ses récits.' })).status, 200);
  env.DB.raw.prepare('UPDATE profils_publics SET restreint_le = ? WHERE user_id = ?').run(c.t - DAY, await subDe('max@example.com'));
  const avant = await profilDe(env, 'max@example.com');
  c.t += 60_000;
  await owner.login(owner.email);
  const BAN = { motif: 'harcelement', faits: 'Menaces répétées envers plusieurs membres.' };
  for (const p of ['Max_vague', 'Lea_surf']) assert.equal((await decider(owner, 'bannir', p, BAN)).status, 200);
  for (const [d, email] of [[max, 'max@example.com'], [lea, 'lea@example.com']]) {
    const dec = (await d.call('GET', '/api/v1/decisions')).data.decisions.find((x) => x.decision === 'bannissement');
    assert.equal((await decider(owner, 'lever_bannissement', undefined, { decision: dec.id })).status, 200, email);
  }
  const m = await profilDe(env, 'max@example.com');
  assert.deepEqual([m.banni_le, m.relation_suspendue_le, m.restreint_le], [null, avant.relation_suspendue_le, avant.restreint_le]);
  // Sans mesure antérieure : tout ce que le bannissement avait posé est levé.
  const l = await profilDe(env, 'lea@example.com');
  assert.deepEqual([l.banni_le, l.relation_suspendue_le, l.restreint_le], [null, null, null]);
});

test('relecture : G4 — un retour signé n’est jamais rendu dans les 24 h ; le curseur daté « AAAA-MM-JJ.r_… » est refusé', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const anon = device(w, env, { ip: '203.0.113.81' });
  const signe = await retour(lea, SPOT, '2026-12-08', { signe: true, moment: 'matin' });
  const anonyme = await retour(tom, SPOT, '2026-12-08', { moment: 'soir' });
  const vu = (await anon.call('GET', `/api/v1/retours?spot=${SPOT}`)).data;
  // « Publié depuis moins de 24 h » daterait la séance au jour : le retour signé reste dans « recents », au mois.
  assert.deepEqual(vu.recents24h.map((x) => x.id), [anonyme]);
  assert.ok(vu.recents24h.every((x) => x.auteur.pseudo === null));
  assert.deepEqual(vu.recents.filter((x) => x.id === signe).map((x) => [x.auteur.pseudo, x.date]), [['Lea_surf', '2026-12']]);
  // L'ancienne forme datée du curseur permettait de retrouver le jour d'un retour signé en balayant les jours.
  for (const apres of [`2026-12-08.${signe}`, `2026-12-09.${nid('r')}`]) assert.equal((await anon.call('GET', `/api/v1/retours?spot=${SPOT}&apres=${apres}`)).status, 400, apres);
  assert.equal((await anon.call('GET', `/api/v1/retours?spot=${SPOT}&apres=${anonyme}`)).status, 200);
});

test('relecture : l’empreinte d’un banni est écrite avant le contrôle des règles, et par PUT /profil/moi', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER);
  const b1 = await membre(w, env, 'b1@example.com', { pseudo: 'Banni_un' }), b2 = await membre(w, env, 'b2@example.com', { pseudo: 'Banni_deux' });
  const BAN = { motif: 'harcelement', faits: 'Menaces répétées envers plusieurs membres.' };
  for (const p of ['Banni_un', 'Banni_deux']) assert.equal((await decider(owner, 'bannir', p, BAN)).status, 200);
  // Nouvelles règles (2027-01) : tous les profils doivent les accepter ; un banni qui ne l'a pas fait est quand même marqué.
  env.RETOURS_REGLES_VERSION = '2027-01';
  assert.deepEqual((await poster(b1, BON_PLAN)).data, { error: 'regles_requises' });
  assert.equal(compter(env, 'comptes_bannis'), 1);
  await b2.call('PUT', '/api/v1/profil/moi', { regles: '2027-01', age18: true });
  assert.equal(compter(env, 'comptes_bannis'), 2);
});

test('relecture : G5 — le Gardien du spot n’est pas montré entre deux personnes qui se bloquent', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' });
  const anon = device(w, env, { ip: '203.0.113.82' });
  const r = await retour(lea, SPOT, '2026-12-07', { signe: true });
  for (let i = 0; i < 5; i++) assert.equal((await (await membre(w, env, `merci${i}@example.com`)).call('POST', '/api/v1/retours/merci', { retour: r })).status, 200);
  const gardien = async (d) => (await d.call('GET', `/api/v1/retours?spot=${SPOT}`)).data.synthese?.gardien?.pseudo ?? null;
  assert.deepEqual([await gardien(anon), await gardien(tom)], ['Lea_surf', 'Lea_surf']);
  // Léa bloque Tom : Tom ne lit plus son pseudo de Gardienne ; Ana bloque Léa : Ana non plus. Sans compte : public.
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Tom_kite' })).status, 200);
  assert.equal((await ana.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' })).status, 200);
  assert.deepEqual([await gardien(tom), await gardien(ana), await gardien(lea), await gardien(anon)], [null, null, 'Lea_surf', 'Lea_surf']);
});

test('relecture : questions (modèle commun, § 7) — pseudo seulement à 18 ans confirmés, dates au mois pour toutes', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert({ QUESTIONS_OUVERTES: '1' });
  const owner = await membre(w, env, OWNER), anon = device(w, env, { ip: '203.0.113.83' });
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: null });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const poser = async (d, spot, texte) => {
    const r = await poster(d, { type: 'question', spot, langue: 'fr', texte, signe: true });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.id;
  };
  // Réponse signée : sa preuve est un retour signé, publié avant la question (GENS-CONTRAT.md § 7).
  await retour(tom, SPOT2, undefined, { signe: true });
  c.t += 60_000;
  const qj = await poser(jeune, SPOT, 'Le parking est-il payant en juillet ?');
  const ql = await poser(lea, SPOT2, 'Des douches sur place en hiver ?');
  for (const q of [qj, ql]) await publie(owner, q);
  const a = await poster(tom, { type: 'reponse', question: ql, origine: 'jy_etais', langue: 'fr', texte: 'Oui, deux douches froides près du parking.', signe: true });
  assert.equal(a.status, 201, JSON.stringify(a.data));
  await publie(owner, a.data.id);
  const lireQ = async (spot) => (await lire(anon, `spot=${spot}&type=question`)).data.apports[0];
  const deJeune = await lireQ(SPOT);
  assert.deepEqual([deJeune.auteur.pseudo, deJeune.date], [null, '2026-12'], 'moins de 18 ans confirmés : jamais signé ; au mois, comme tous (G4)');
  const deLea = await lireQ(SPOT2);
  assert.deepEqual([deLea.auteur.pseudo, deLea.date, deLea.reponses], ['Lea_surf', '2026-12', 1]);
  const une = (await anon.call('GET', `/api/v1/apports/question?id=${ql}`)).data;
  assert.deepEqual([une.reponses[0].auteur.pseudo, une.reponses[0].date, une.reponses[0].preuve], ['Tom_kite', '2026-12', 'recit']);
});

test('relecture : signaleur_abusif ne compte que les signalements « mineur » et « rencontre » jugés infondés (§ 3.3)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), tom = await membre(w, env, 'tom@example.com');
  await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }); await membre(w, env, 'max@example.com', { pseudo: 'Max_vague' });
  const infondes = async () => (await profilDe(env, 'tom@example.com')).signalements_infondes;
  const s1 = (await signalerP(tom, { pseudo: 'Lea_surf', motif: 'harcelement' })).data.accuse.id;
  assert.equal((await decider(owner, 'signaleur_abusif', s1)).status, 200);
  assert.equal(await infondes(), 0, 'un autre motif jugé infondé est classé sans compter');
  const s2 = (await signalerP(tom, { pseudo: 'Max_vague', motif: 'mineur' })).data.accuse.id;
  assert.equal((await decider(owner, 'signaleur_abusif', s2)).status, 200);
  assert.equal(await infondes(), 1);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'personne' AND ouvert = 1"), 0, 'les deux sont classés');
});

test('§ 2.2 : la coutume « Règles à l’eau » (sujet regles_eau) est acceptée sur une zone, puis lisible une fois publiée', async () => {
  const w = createWorker(), env = await ouvert();
  const tom = await membre(w, env, 'tom@example.com'), owner = await membre(w, env, OWNER);
  const r = await poster(tom, { ...COUTUME, sujet: 'regles_eau', texte: 'Au pic, la priorité va à celui qui est le plus près du déferlement : on attend son tour.' });
  assert.equal(r.status, 201);
  assert.equal((await decider(owner, 'publier_apport', r.data.id)).status, 200);
  const lu = (await lire(tom, 'zone=pt-ericeira&type=coutume')).data.apports;
  assert.ok(lu.some((a) => a.id === r.data.id && a.sujet === 'regles_eau'));
  // Un sujet hors de la liste reste refusé.
  assert.equal((await poster(tom, { ...COUTUME, sujet: 'regles_de_l_eau' })).status, 400);
});
