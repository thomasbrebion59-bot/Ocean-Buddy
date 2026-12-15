/* Worker ob-api : questions et réponses à ceux qui y étaient, sur le modèle commun des apports
   (server/ob-api/GENS-CONTRAT.md § 7, lot d, tests 1 à 8 du § 9, plus les garde-fous communs).
   Chaque test porte le numéro du § 9 qu'il couvre. Les membres, pseudos, établissements et textes ci-dessous sont des
   exemples qui n'existent QUE dans ce test (adresses en @example.com). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import { envOuvert, membre, retour, nid, compter, clock, device, subDe, SPOT, OWNER, DAY } from './communaute-helpers.mjs';

// Questions ouvertes (QUESTIONS_OUVERTES = "1", dans envOuvert) sur les apports ouverts ; profil enrichi ouvert (preuve par
// déclaration). Les autres types des gens restent fermés : ce lot n'en dépend pas.
const ouvert = (extra = {}) => envOuvert({ APPORTS_OUVERTS: '1', PROFIL_ENRICHI_OUVERT: '1', ...extra });
const decider = (owner, action, cible, extra = {}) => owner.call('POST', '/api/v1/moderation', { action, cible, ...extra });
const poster = (d, corps) => d.call('POST', '/api/v1/apports', { id: nid('c'), ...corps });
const lireQuestion = (d, id) => d.call('GET', `/api/v1/apports/question?id=${id}`);
const QUESTION = { type: 'question', langue: 'fr', texte: 'Le parking est-il payant en juillet ?' };
const REPONSE = { type: 'reponse', origine: 'jy_etais', langue: 'fr', texte: 'Oui, de 9 h à 19 h. Le parking du bout est gratuit.' };
const repondre = (d, question, extra = {}) => poster(d, { ...REPONSE, question, ...extra });
// Lieux réels du catalogue : Ericeira (Portugal, zone pt-ericeira), Baleal (Portugal, hors de cette zone), SPOT (Nouvelle-Zélande).
const ERICEIRA = 'ericeira', BALEAL = 'baleal', ZONE = 'pt-ericeira';
const L1 = 'l_loueurdetest000001';
const ETABLISSEMENTS = { [L1]: { categorie: 'loueur', spot: ERICEIRA } };

async function publie(owner, id) {
  const r = await decider(owner, 'publier_apport', id);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return id;
}
/** Pose une question (lieu donné) et la publie ; renvoie son id. */
async function question(d, owner, lieu, extra = {}) {
  const r = await poster(d, { ...QUESTION, ...lieu, ...extra });
  assert.deepEqual([r.status, r.data.etat, r.data.relecture], [201, 'attente', 'normale'], JSON.stringify(r.data));
  return publie(owner, r.data.id);
}
/** Toutes les clés d'une réponse, à toute profondeur. */
function cles(v, out = new Set()) {
  if (Array.isArray(v)) for (const x of v) cles(x, out);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); cles(x, out); }
  return out;
}
/** Avance l'horloge et reconnecte les appareils (jetons périmés). */
async function avancer(c, ms, ...ds) {
  c.t += ms;
  for (const d of ds) assert.equal((await d.login(d.email)).status, 200);
}
const ecrirePays = async (d, paysFaits) => {
  const r = await d.call('PUT', '/api/v1/profil/moi', { paysFaits });
  assert.equal(r.status, 200, JSON.stringify(r.data));
};
/** Question insérée en base (déjà relue), pour les listes longues : la limite de 3 questions par jour suit l'heure réelle. */
async function questionEnBase(env, email, lieu, { id = nid('c'), cree, verifie, etat = 'visible', close = null, texte, signe = false } = {}) {
  const cols = { spot_id: null, pays: null, zone: null, etablissement_id: null, ...lieu };
  env.DB.raw.prepare(`INSERT INTO apports_spots (id, spot_id, pays, zone, etablissement_id, user_id, type, langue, texte, texte_norme, etat, close_le,
      cree_le, maj_le, verifie_le, signe) VALUES (?, ?, ?, ?, ?, ?, 'question', 'fr', ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, cols.spot_id, cols.pays, cols.zone, cols.etablissement_id, await subDe(email), texte ?? `Question ${id} : faut-il réserver ?`, id, etat, close,
      cree, cree, etat === 'visible' ? (verifie ?? cree) : null, signe ? 1 : 0);
  return id;
}

test('§ 9 test 1 : question sur un spot, un pays, une zone — « attente », puis visible ; clore par l’auteur → close:true', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const anon = device(w, env, { ip: '203.0.113.70' });
  // Formes refusées : origine (une question n'en a pas), sujet, vise, vécu, réponse à une question, texte trop court ou trop long.
  for (const extra of [{ origine: 'jy_etais' }, { sujet: 'manger' }, { vise: 'aucun' }, { vecu: '2026-11' }, { question: nid('c') }, { lien: false }])
    assert.deepEqual((await poster(lea, { ...QUESTION, pays: 'PT', ...extra })).data, { error: 'champ_invalide' }, JSON.stringify(extra));
  for (const texte of ['Payant ?', 'x'.repeat(201)])
    assert.deepEqual((await poster(lea, { ...QUESTION, pays: 'PT', texte })).data, { error: 'texte_refuse', raison: 'longueur' });
  const lieux = [[{ spot: ERICEIRA }, `spot=${ERICEIRA}`, 'Le parking du pic est-il payant en juillet ?'],
    [{ pays: 'PT' }, 'pays=PT', 'Les trains acceptent-ils les planches de surf ?'], [{ zone: ZONE }, `zone=${ZONE}`, 'Où louer une combinaison pour la semaine ?']];
  const ids = [];
  for (const [lieu, q, texte] of lieux) {
    const r = await poster(lea, { ...QUESTION, ...lieu, texte });
    assert.deepEqual([r.status, r.data.etat, r.data.relecture], [201, 'attente', 'normale']);
    // Invisible avant la relecture, dans la liste comme seule.
    assert.deepEqual((await anon.call('GET', `/api/v1/apports?${q}&type=question`)).data.apports, []);
    assert.equal((await lireQuestion(anon, r.data.id)).status, 404);
    await publie(owner, r.data.id);
    const vu = (await anon.call('GET', `/api/v1/apports?${q}&type=question`)).data;
    assert.deepEqual(vu.apports.map((x) => [x.id, x.type, x.close, x.reponses]), [[r.data.id, 'question', false, 0]], q);
    assert.equal(vu.total.question, 1);
    assert.match(vu.apports[0].date, /^\d{4}-\d{2}$/);
    ids.push(r.data.id);
  }
  // Lire une question : la question et ses réponses (aucune), sans compte.
  const une = await lireQuestion(anon, ids[1]);
  assert.equal(une.status, 200);
  assert.equal(une.res.headers.get('cache-control'), 'public, max-age=60');
  assert.deepEqual([une.data.ouvert, une.data.question.id, une.data.question.close, une.data.reponses], [true, ids[1], false, []]);
  assert.deepEqual(une.data.question.lieu, { type: 'pays', id: 'PT' });
  // 4ᵉ question du jour → 429 (3 par jour et par compte).
  assert.equal((await poster(lea, { ...QUESTION, zone: ZONE, texte: 'Faut-il des chaussons pour les rochers ?' })).status, 429);
  // Clore : seulement l'auteur ; un autre → 404 ; un id mal formé → 400.
  assert.deepEqual((await tom.call('POST', '/api/v1/apports/clore', { id: ids[1] })).data, { error: 'introuvable' });
  assert.equal((await lea.call('POST', '/api/v1/apports/clore', { id: 'q_court' })).status, 400);
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/clore', { id: ids[1] })).data, { ok: true });
  assert.equal((await lireQuestion(anon, ids[1])).data.question.close, true);
  assert.deepEqual((await anon.call('GET', '/api/v1/apports?pays=PT&type=question')).data.apports.map((x) => x.close), [true]);
  // Seul un contenu de type question se clôt.
  const autre = await questionEnBase(env, 'lea@example.com', { pays: 'PT' }, { cree: c.t });
  env.DB.raw.prepare("UPDATE apports_spots SET type = 'commentaire', pays = NULL, spot_id = ? WHERE id = ?").run(ERICEIRA, autre);
  assert.equal((await lea.call('POST', '/api/v1/apports/clore', { id: autre })).status, 404);
  // Après 30 jours, une question est close d'elle-même.
  await avancer(c, 31 * DAY, tom);
  assert.deepEqual((await anon.call('GET', `/api/v1/apports?spot=${ERICEIRA}&type=question`)).data.apports.map((x) => x.close), [true]);
  // Le type « question » suit son interrupteur : QUESTIONS_OUVERTES autre que "1" → 403 type_ferme, rien de lisible.
  env.QUESTIONS_OUVERTES = '0';
  assert.deepEqual((await poster(tom, { ...QUESTION, pays: 'PT' })).data, { error: 'type_ferme' });
  assert.deepEqual((await anon.call('GET', '/api/v1/apports?pays=PT&type=question')).data.apports, []);
  assert.deepEqual((await lireQuestion(anon, ids[1])).data, { ouvert: false, question: null, reponses: [] });
  assert.ok(!(await anon.call('GET', '/api/v1/apports/etat')).data.types.includes('question'));
});

test('§ 9 test 2 : répondre — récit publié (badge recit) ou déclaration (pays ajouté avant la question) ; sinon 403 ; origine lu → 400', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com'), bob = await membre(w, env, 'bob@example.com');
  const zoe = await membre(w, env, 'zoe@example.com'), max = await membre(w, env, 'max@example.com'), rose = await membre(w, env, 'rose@example.com');
  const kai = await membre(w, env, 'kai@example.com'), vieux = await membre(w, env, 'vieux@example.com');
  const jeune = await membre(w, env, 'jeune@example.com', { age18: null });
  // Avant la question : Ana et Zoé déclarent le Portugal ; Rose y a écrit un récit publié ; Tom, la personne de 15 à 17 ans
  // et Max ont un retour à Baleal (Portugal), Kai à Ericeira (zone pt-ericeira). Un retour publié après la question ne prouve
  // rien (test « relecture » plus bas).
  await ecrirePays(ana, ['PT']); await ecrirePays(zoe, ['PT', 'MA']);
  for (const d of [tom, jeune, max]) await retour(d, BALEAL);
  await retour(kai, ERICEIRA);
  const recit = await poster(rose, { type: 'recit', pays: 'PT', origine: 'jy_etais', vecu: '2026-10', langue: 'fr',
    texte: 'Trois semaines de van le long de la côte, des sessions au lever du jour et des soupes de poisson le soir au village.' });
  assert.equal(recit.status, 403, 'récit : type des gens, fermé ici'); // GENS_CONTENUS_OUVERTS = "0"
  env.GENS_CONTENUS_OUVERTS = '1';
  await publie(owner, (await poster(rose, { type: 'recit', pays: 'PT', origine: 'jy_etais', vecu: '2026-10', langue: 'fr',
    texte: 'Trois semaines de van le long de la côte, des sessions au lever du jour et des soupes de poisson le soir au village.' })).data.id);
  env.GENS_CONTENUS_OUVERTS = '0';
  await avancer(c, 3_600_000, owner, lea, tom, ana, bob, zoe, max, rose, kai, vieux, jeune);
  const qPays = await question(lea, owner, { pays: 'PT' });
  // Après la question : Bob déclare le Portugal (trop tard pour cette question).
  await avancer(c, 3_600_000, owner, lea, tom, ana, bob, zoe, max, rose, kai, vieux, jeune);
  await ecrirePays(bob, ['PT']);
  // Origine : obligatoire, « lu » refusée (on répond parce qu'on y est allé).
  assert.deepEqual((await repondre(ana, qPays, { origine: 'lu' })).data, { error: 'champ_invalide' });
  assert.deepEqual((await repondre(ana, qPays, { origine: undefined })).data, { error: 'champ_invalide' });
  assert.deepEqual((await poster(ana, { ...REPONSE, question: qPays, pays: 'PT' })).data, { error: 'champ_invalide' }, 'une réponse suit sa question : aucun lieu');
  assert.deepEqual((await repondre(ana, 'q_court')).data, { error: 'champ_invalide' });
  // 1. Récit publié : un retour visible sur un spot du pays (24 mois au plus) ; un récit publié au même lieu.
  const t = await repondre(tom, qPays);
  assert.deepEqual([t.status, t.data.etat, t.data.preuve], [201, 'attente', 'recit']);
  assert.deepEqual((await repondre(rose, qPays)).data.preuve, 'recit');
  assert.deepEqual((await repondre(jeune, qPays)).data.preuve, 'recit', '15 à 17 ans : le récit publié suffit');
  // 2. Déclaration : 18 ans et plus, profil enrichi ouvert, origine jy_etais|local|pro, pays ajouté AVANT la question.
  const a = await repondre(ana, qPays, { origine: 'local' });
  assert.deepEqual([a.status, a.data.preuve], [201, 'declaration']);
  assert.deepEqual((await repondre(bob, qPays)).data, { error: 'pas_y_etre_alle' }, 'pays ajouté après la question');
  // Un retour de plus de 24 mois ne prouve rien.
  env.DB.raw.prepare(`INSERT INTO retours (id, user_id, spot_id, date_session, activite, niveau, choix, note, ressenti, cree_le)
    VALUES ('r_vieuxportugal00000', ?, ?, '2024-11-01', 'surf', 'expert', '{}', 3, 'cordes', 1)`).run(await subDe('vieux@example.com'), BALEAL);
  assert.deepEqual((await repondre(vieux, qPays)).data, { error: 'pas_y_etre_alle' });
  // Profil enrichi fermé : seule la preuve par récit compte.
  env.PROFIL_ENRICHI_OUVERT = '0';
  const z = await repondre(zoe, qPays);
  assert.deepEqual([z.status, z.data], [403, { error: 'pas_y_etre_alle' }]);
  assert.deepEqual((await repondre(max, qPays)).data.preuve, 'recit');
  env.PROFIL_ENRICHI_OUVERT = '1';
  // Les badges se lisent sur chaque réponse publiée.
  const ids = { [t.data.id]: 'recit', [a.data.id]: 'declaration' };
  for (const id of Object.keys(ids)) await publie(owner, id);
  const lu = (await lireQuestion(device(w, env, { ip: '203.0.113.71' }), qPays)).data;
  assert.deepEqual(Object.fromEntries(lu.reponses.map((x) => [x.id, x.preuve])), ids);
  assert.ok(lu.reponses.every((x) => x.type === 'reponse' && x.question === qPays));
  // Zone : un retour sur un spot de la zone ; un spot du même pays hors de la zone ne compte pas.
  const qZone = await question(lea, owner, { zone: ZONE }, { texte: 'Les vagues sont-elles bonnes en août ?' });
  assert.deepEqual((await repondre(tom, qZone)).data, { error: 'pas_y_etre_alle' }, 'Baleal est au Portugal, pas dans la zone');
  assert.equal((await repondre(kai, qZone)).data.preuve, 'recit');
  // Spot : un retour sur CE spot ; un autre spot du pays ne compte pas, la déclaration du pays du spot oui.
  const qSpot = await question(lea, owner, { spot: ERICEIRA }, { texte: 'Où se garer près du pic le matin ?' });
  assert.deepEqual((await repondre(max, qSpot)).data, { error: 'pas_y_etre_alle' });
  assert.equal((await repondre(kai, qSpot)).data.preuve, 'recit');
  assert.equal((await repondre(zoe, qSpot)).data.preuve, 'declaration');
});

test('§ 9 test 3 : propre question → 403 ; deuxième réponse → 409 ; 21ᵉ → 409 ; question close (30 jours ou par l’auteur) → 409', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  // Répondre : 2 par minute et par compte, comptées avant de lire la question ; chaque compte ci-dessous essaie 2 fois au plus.
  const bob = await membre(w, env, 'bob@example.com'), zoe = await membre(w, env, 'zoe@example.com'), kai = await membre(w, env, 'kai@example.com');
  for (const d of [lea, tom, ana, bob, zoe]) await retour(d, BALEAL);
  c.t += 60_000; // un retour ne prouve rien qu'envoyé avant la question
  const q = await question(lea, owner, { pays: 'PT' });
  assert.deepEqual((await repondre(lea, q)).data, { error: 'propre_question' });
  assert.equal((await repondre(lea, q)).status, 403);
  const r = await repondre(tom, q);
  assert.equal(r.status, 201);
  // Renvoi du même id : 200, même forme ; une autre réponse de la même personne : 409.
  const again = await tom.call('POST', '/api/v1/apports', { ...REPONSE, id: r.data.id, question: q });
  assert.deepEqual([again.status, again.data], [200, r.data]);
  assert.deepEqual((await repondre(tom, q, { texte: 'Et le dimanche aussi, gratuit.' })).data, { error: 'deja_repondu' });
  // Une question en attente, refusée ou inconnue : 404.
  assert.deepEqual((await repondre(ana, nid('c'))).data, { error: 'introuvable' });
  const enAttente = await questionEnBase(env, 'lea@example.com', { pays: 'PT' }, { cree: c.t, etat: 'attente' });
  assert.deepEqual((await repondre(ana, enAttente)).data, { error: 'introuvable' });
  // 20 réponses au plus (en attente ou publiées) : la 21ᵉ → 409 reponses_completes.
  const plein = await question(lea, owner, { pays: 'PT' }, { texte: 'Le marché du dimanche vaut-il le détour ?' });
  for (let i = 0; i < 20; i++) {
    const sub = `u-plein-${i}`;
    env.DB.raw.prepare('INSERT INTO accounts (user_id, created_at) VALUES (?, ?)').run(sub, c.t);
    env.DB.raw.prepare(`INSERT INTO apports_spots (id, pays, user_id, type, origine, langue, question_id, texte, texte_norme, etat, cree_le, maj_le)
      VALUES (?, 'PT', ?, 'reponse', 'jy_etais', 'fr', ?, 'Oui, il vaut le détour.', 'oui il vaut le detour', 'attente', ?, ?)`).run(nid('c'), sub, plein, c.t, c.t);
  }
  assert.deepEqual((await repondre(bob, plein)).data, { error: 'reponses_completes' });
  // Close par l'auteur → 409 question_close.
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/clore', { id: q })).data, { ok: true });
  assert.deepEqual((await repondre(zoe, q)).data, { error: 'question_close' });
  // Close après 30 jours → 409 question_close (une question publiée récemment reste ouverte jusque-là).
  await retour(kai, ERICEIRA);
  const q2 = await question(lea, owner, { zone: ZONE }, { texte: 'La houle rentre-t-elle en septembre ?' });
  await avancer(c, 31 * DAY, kai);
  assert.deepEqual((await repondre(kai, q2)).data, { error: 'question_close' });
});

test('§ 9 test 4 : GET /apports/miens — « nouvelles » augmente à la publication d’une réponse, revient à 0 après lecture', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  for (const d of [tom, ana]) await retour(d, BALEAL);
  c.t += 60_000; // un retour ne prouve rien qu'envoyé avant la question
  const q = await question(lea, owner, { pays: 'PT' });
  const mienne = async () => (await lea.call('GET', '/api/v1/apports/miens')).data.apports.find((x) => x.id === q);
  const avant = await mienne();
  assert.deepEqual([avant.type, avant.close, avant.reponses, avant.lieu], ['question', false, { visibles: 0, nouvelles: 0 }, { type: 'pays', id: 'PT' }]);
  const rt = (await repondre(tom, q)).data.id;
  assert.deepEqual((await mienne()).reponses, { visibles: 0, nouvelles: 0 }, 'en attente : rien de nouveau');
  c.t += 60_000;
  await publie(owner, rt);
  assert.deepEqual((await mienne()).reponses, { visibles: 1, nouvelles: 1 });
  assert.deepEqual((await mienne()).reponses, { visibles: 1, nouvelles: 0 }, 'lue : revient à 0');
  c.t += 60_000;
  const ra = (await repondre(ana, q)).data.id;
  c.t += 60_000;
  await publie(owner, ra);
  assert.deepEqual((await mienne()).reponses, { visibles: 2, nouvelles: 1 });
  assert.deepEqual((await mienne()).reponses, { visibles: 2, nouvelles: 0 });
  // La personne qui répond lit sa réponse, sa question et sa preuve ; jamais un nombre de « Merci ».
  const sienne = (await tom.call('GET', '/api/v1/apports/miens')).data.apports.find((x) => x.id === rt);
  assert.deepEqual([sienne.type, sienne.question, sienne.preuve, sienne.etat, sienne.aide], ['reponse', q, 'recit', 'visible', false]);
  assert.ok(!('reponses' in sienne) && !('mercis' in sienne));
  // Clore se lit aussi dans « miens ».
  await lea.call('POST', '/api/v1/apports/clore', { id: q });
  assert.equal((await mienne()).close, true);
});

test('§ 9 test 5 : GET /apports/a-repondre — seulement là où j’ai une preuve, ni les miennes, ni celles d’une personne bloquée ; 10 au plus, 30 lectures par jour', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' }), lea = await membre(w, env, 'lea@example.com');
  const bob = await membre(w, env, 'bob@example.com', { pseudo: 'Bob_ride' }), zoe = await membre(w, env, 'zoe@example.com', { pseudo: 'Zoe_wave' });
  const ana = await membre(w, env, 'ana@example.com'), anon = device(w, env, { ip: '203.0.113.72' });
  assert.equal((await anon.call('GET', '/api/v1/apports/a-repondre')).status, 401);
  assert.deepEqual((await tom.call('GET', '/api/v1/apports/a-repondre')).data, { ouvert: true, questions: [] }, 'aucune preuve, aucune question');
  await retour(tom, ERICEIRA);
  // Tom bloque Bob ; Zoé bloque Tom.
  assert.equal((await tom.call('POST', '/api/v1/blocages', { pseudo: 'Bob_ride' })).status, 200);
  assert.equal((await zoe.call('POST', '/api/v1/blocages', { pseudo: 'Tom_kite' })).status, 200);
  await ecrirePays(ana, ['PT']); // déclaration posée maintenant (c.t)
  const t0 = c.t, H = 3_600_000;
  const L = 'lea@example.com';
  const attendues = [
    await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 + H }),
    await questionEnBase(env, L, { zone: ZONE }, { cree: t0 + 2 * H }),
    await questionEnBase(env, L, { spot_id: ERICEIRA }, { cree: t0 + 3 * H }),
  ].reverse(); // le plus récemment publié d'abord
  const exclues = {
    autreSpot: await questionEnBase(env, L, { spot_id: BALEAL }, { cree: t0 + 4 * H }),
    autrePays: await questionEnBase(env, L, { spot_id: SPOT }, { cree: t0 + 4 * H }),
    mienne: await questionEnBase(env, 'tom@example.com', { pays: 'PT' }, { cree: t0 + 4 * H }),
    // Questions SIGNÉES : une question non signée n'est cachée que par « Masquer ce mot » (§ 3.2, test « relecture » plus bas).
    bloque: await questionEnBase(env, 'bob@example.com', { pays: 'PT' }, { cree: t0 + 4 * H, signe: true }),
    bloqueur: await questionEnBase(env, 'zoe@example.com', { pays: 'PT' }, { cree: t0 + 4 * H, signe: true }),
    close: await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 + 4 * H, close: t0 + 5 * H }),
    vieille: await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 - 31 * DAY, verifie: t0 - 30 * DAY }),
    attente: await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 + 4 * H, etat: 'attente' }),
    repondue: await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 + 4 * H }),
  };
  env.DB.raw.prepare(`INSERT INTO apports_spots (id, pays, user_id, type, origine, langue, question_id, texte, texte_norme, etat, cree_le, maj_le)
    VALUES (?, 'PT', ?, 'reponse', 'jy_etais', 'fr', ?, 'Oui, gratuit avant 9 h.', 'oui gratuit avant 9 h', 'attente', ?, ?)`).run(nid('c'), await subDe('tom@example.com'), exclues.repondue, t0, t0);
  c.t = t0 + 6 * H;
  for (const d of [tom, ana, lea]) await d.login(d.email);
  const lu = (await tom.call('GET', '/api/v1/apports/a-repondre'));
  assert.equal(lu.res.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(lu.data.questions.map((x) => x.id), attendues, JSON.stringify(exclues));
  assert.ok(lu.data.questions.every((x) => x.type === 'question' && x.close === false && x.preuve === 'recit' && /^\d{4}-\d{2}$/.test(x.date)));
  for (const k of ['user_id', 'email', 'mercis']) assert.ok(!cles(lu.data).has(k), k);
  // Déclaration (Ana, Portugal déclaré à t0) : les questions sur le Portugal posées après t0, pas celles d'avant.
  const avantDecl = await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 - H });
  const vuAna = (await ana.call('GET', '/api/v1/apports/a-repondre')).data.questions;
  assert.ok(!vuAna.some((x) => x.id === avantDecl));
  assert.deepEqual(vuAna.filter((x) => attendues.includes(x.id)).map((x) => [x.id, x.preuve]), attendues.map((id) => [id, 'declaration']));
  // Dix au plus.
  for (let i = 0; i < 10; i++) await questionEnBase(env, L, { pays: 'PT' }, { cree: t0 + 5 * H + i });
  assert.equal((await tom.call('GET', '/api/v1/apports/a-repondre')).data.questions.length, 10);
  // 30 lectures par jour : Tom en a fait 3.
  for (let i = 3; i < 30; i++) assert.equal((await tom.call('GET', '/api/v1/apports/a-repondre')).status, 200);
  assert.equal((await tom.call('GET', '/api/v1/apports/a-repondre')).status, 429);
  // Service fermé : rien à lire.
  env.QUESTIONS_OUVERTES = '0';
  assert.deepEqual((await lea.call('GET', '/api/v1/apports/a-repondre')).data, { ouvert: false, questions: [] });
});

test('§ 9 test 6 : les anciennes routes /questions répondent 404 ; src/questions.js est gardé, non branché', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  await retour(lea);
  const routes = [['GET', '/api/v1/questions/etat'], ['GET', `/api/v1/questions?spot=${SPOT}`], ['GET', '/api/v1/questions/miennes'],
    ['POST', '/api/v1/questions'], ['POST', '/api/v1/questions/clore'], ['POST', '/api/v1/questions/retirer'], ['POST', '/api/v1/questions/repondre'],
    ['POST', '/api/v1/questions/reponses/retirer'], ['POST', '/api/v1/questions/merci'], ['POST', '/api/v1/questions/signaler']];
  for (const [m, p] of routes) {
    const r = await lea.call(m, p, m === 'POST' ? { id: nid('q'), spot: SPOT, texte: 'Le parking est-il payant ?' } : undefined);
    assert.deepEqual([r.status, r.data], [404, { error: 'not_found' }], `${m} ${p}`);
  }
  assert.equal(compter(env, 'questions_spots'), 0, 'tables gelées : rien n’y est écrit');
  const src = new URL('../server/ob-api/src/', import.meta.url);
  assert.ok(existsSync(new URL('questions.js', src)), 'fichier gardé jusqu’à l’accord de Thomas');
  assert.ok(!/routesQuestions/.test(readFileSync(new URL('index.js', src), 'utf8')), 'aucune route /questions branchée');
});

test('§ 9 test 7 : ordre — trois réponses publiées à des jours différents, 5 « Merci » sur la plus ancienne → la plus récemment publiée d’abord', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const gens = [];
  for (const n of ['a', 'b', 'c']) { const d = await membre(w, env, `${n}@example.com`, { pseudo: `Rep_${n}xx` }); await retour(d, BALEAL, undefined, { signe: true }); gens.push(d); }
  c.t += 60_000; // un retour ne prouve rien qu'envoyé avant la question
  const q = await question(lea, owner, { pays: 'PT' });
  const reps = [];
  for (const [i, d] of gens.entries()) {
    const r = await repondre(d, q, { texte: `Réponse ${i + 1} : le parking du bout est gratuit.`, signe: i === 0 });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    reps.push(r.data.id);
  }
  // Publiées un jour après l'autre : la première, la plus ancienne.
  for (const id of reps) { await publie(owner, id); await avancer(c, DAY, owner, lea, ...gens); }
  const fans = [];
  for (let i = 0; i < 5; i++) {
    const f = await membre(w, env, `fan${i}@example.com`);
    assert.deepEqual((await f.call('POST', '/api/v1/apports/merci', { apport: reps[0] })).data, { ok: true, merci: true });
    fans.push(f);
  }
  assert.deepEqual((await gens[0].call('POST', '/api/v1/apports/merci', { apport: reps[0] })).data, { error: 'propre_apport' });
  for (const d of [device(w, env, { ip: '203.0.113.73' }), fans[0], lea]) {
    const lu = (await lireQuestion(d, q)).data;
    assert.deepEqual(lu.reponses.map((x) => x.id), [...reps].reverse(), 'jamais par « Merci »');
    // Aucun nombre de « Merci » : seulement l'état du bouton de la personne qui lit.
    const k = cles(lu);
    for (const x of ['mercis', 'merci', 'total', 'aide', 'note', 'score', 'rang']) assert.ok(!k.has(x), x);
    assert.equal(lu.question.reponses, 3);
    assert.ok(lu.reponses.every((x) => /^\d{4}-\d{2}$/.test(x.date) && /^\d{4}-\d{2}$/.test(x.verifieLe)), 'dates au mois (G4)');
  }
  assert.deepEqual((await lireQuestion(fans[0], q)).data.reponses.map((x) => x.monMerci), [false, false, true]);
  // Signée par une personne de 18 ans et plus : pseudo ; les autres : null.
  assert.deepEqual((await lireQuestion(lea, q)).data.reponses.map((x) => x.auteur.pseudo), [null, null, 'Rep_axx']);
});

test('§ 9 test 8 : établissement (interrupteur ouvert dans le banc) — sans lien → 400 lien_requis ; preuve par récit sur le spot de l’établissement', async () => {
  const c = clock(), w = createWorker({ now: c.now, etablissements: ETABLISSEMENTS });
  // Interrupteur fermé : un établissement est un lieu inconnu.
  const ferme = await ouvert();
  const l0 = await membre(w, ferme, 'lea@example.com');
  assert.deepEqual((await poster(l0, { ...QUESTION, etablissement: L1, lien: false })).data, { error: 'lieu_inconnu' });
  const env = await ouvert({ ETABLISSEMENTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com'), zoe = await membre(w, env, 'zoe@example.com');
  await ecrirePays(zoe, ['PT']);
  await retour(tom, ERICEIRA);
  await retour(ana, BALEAL);
  c.t += 60_000;
  assert.deepEqual((await poster(lea, { ...QUESTION, etablissement: L1 })).data, { error: 'lien_requis' });
  assert.deepEqual((await poster(lea, { ...QUESTION, etablissement: L1, lien: true })).data, { error: 'autopromotion' });
  const r = await poster(lea, { ...QUESTION, etablissement: L1, lien: false, texte: 'Ils louent des combinaisons pour enfants ?' });
  assert.deepEqual([r.status, r.data.relecture], [201, 'normale']);
  const q = await publie(owner, r.data.id);
  // La question se lit avec son établissement (aucun champ d'OpenStreetMap), et avec les contenus du spot sur demande.
  const vu = (await lea.call('GET', `/api/v1/apports?etablissement=${L1}&type=question`)).data.apports;
  assert.deepEqual(vu.map((x) => [x.id, x.lieu]), [[q, { type: 'etablissement', id: L1 }]]);
  assert.deepEqual((await lea.call('GET', `/api/v1/apports?spot=${ERICEIRA}&inclure=etablissements&type=question`)).data.apports.map((x) => x.id), [q]);
  // Preuve par récit : un retour sur le spot de l'établissement ; un autre spot du pays ne compte pas.
  assert.deepEqual((await repondre(tom, q)).data, { error: 'lien_requis' }, 'une réponse suit sa question : case « aucun lien »');
  assert.deepEqual((await repondre(tom, q, { lien: true })).data, { error: 'autopromotion' });
  const t = await repondre(tom, q, { lien: false });
  assert.deepEqual([t.status, t.data.preuve], [201, 'recit']);
  assert.deepEqual((await repondre(ana, q, { lien: false })).data, { error: 'pas_y_etre_alle' });
  // Déclaration : le pays du spot de l'établissement.
  assert.equal((await repondre(zoe, q, { lien: false })).data.preuve, 'declaration');
  assert.ok(compter(env, 'apports_spots', "type = 'reponse' AND etablissement_id = ? AND sans_lien_le IS NOT NULL", L1) === 2);
  // Interrupteur refermé : la question n'est plus lisible, on ne peut plus y répondre.
  env.ETABLISSEMENTS_OUVERTS = '0';
  assert.equal((await lireQuestion(lea, q)).status, 404);
  assert.deepEqual((await repondre(ana, q, { lien: false })).data, { error: 'introuvable' });
});

test('garde-fous communs : blocage, signalement (dont « discret »), export, suppression du compte, jamais de contact', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' }), ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' });
  const kai = await membre(w, env, 'kai@example.com');
  for (const d of [ana, kai]) await retour(d, BALEAL);
  await retour(tom, BALEAL, undefined, { signe: true });
  c.t += 60_000; // un retour ne prouve rien qu'envoyé avant la question
  const q = await question(lea, owner, { pays: 'PT' }, { signe: true });
  // Léa bloque Ana : Ana ne peut pas répondre à sa question (404, comme si elle n'existait pas) ni la lire.
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Ana_ride' })).status, 200);
  assert.deepEqual((await repondre(ana, q)).data, { error: 'introuvable' });
  assert.equal((await lireQuestion(ana, q)).status, 404);
  const r = (await repondre(tom, q, { signe: true })).data.id;
  await publie(owner, r);
  // Aucun moyen de contact, aucun identifiant de compte dans la lecture publique.
  const lu = await lireQuestion(device(w, env, { ip: '203.0.113.74' }), q);
  const k = cles(lu.data);
  for (const x of ['user_id', 'email', 'contact', 'contacts', 'instagram', 'telegram', 'moyen', 'lat', 'lon', 'distance']) assert.ok(!k.has(x), x);
  assert.deepEqual(lu.data.reponses[0].auteur.pseudo, 'Tom_kite');
  const brut = JSON.stringify(lu.data);
  for (const e of ['lea@example.com', 'tom@example.com']) assert.ok(!brut.includes(e) && !brut.includes(await subDe(e)));
  // Signaler une réponse : accusé ; « discret » admis sur une réponse publiée.
  const s = await ana.call('POST', '/api/v1/apports/signaler', { apport: r, motif: 'discret' });
  assert.equal(s.status, 202);
  // Export : la question de Léa, la réponse de Tom avec sa question et sa preuve.
  const exLea = (await lea.call('GET', '/api/v1/account/export')).data.communaute.apports.apports;
  assert.deepEqual(exLea.map((x) => [x.id, x.type]), [[q, 'question']]);
  const exTom = (await tom.call('GET', '/api/v1/account/export')).data.communaute.apports.apports;
  assert.deepEqual(exTom.map((x) => [x.id, x.type, x.question, x.preuve]), [[r, 'reponse', q, 'recit']]);
  // La file du fondateur montre la question à laquelle répond une réponse, et sa preuve.
  const r2 = (await repondre(tom, await question(lea, owner, { zone: ZONE }, { texte: 'Les vagues tiennent-elles à marée haute ?' }))).data;
  assert.equal(r2.error, 'pas_y_etre_alle');
  const q3 = await question(lea, owner, { spot: BALEAL }, { texte: 'Le parking du bout est-il gratuit ?' });
  const enFile = (await repondre(kai, q3)).data.id;
  const file = (await owner.call('GET', '/api/v1/moderation')).data.apports.find((x) => x.id === enFile);
  assert.deepEqual([file.type, file.question, file.preuve], ['reponse', q3, 'recit']);
  // Retirer sa question efface les réponses des autres, leurs « Merci » et leurs signalements.
  await (await membre(w, env, 'fan@example.com')).call('POST', '/api/v1/apports/merci', { apport: r });
  assert.equal((await lea.call('POST', '/api/v1/apports/retirer', { id: q })).status, 200);
  assert.equal(compter(env, 'apports_spots', 'question_id = ?', q), 0);
  assert.equal(compter(env, 'apport_mercis', 'apport_id = ?', r), 0);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport' AND cible_id = ?", r), 0);
  // Suppression du compte : ses questions partent avec les réponses qui y étaient faites.
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'apports_spots', 'question_id = ?', q3), 0);
  assert.equal(compter(env, 'apports_spots', 'user_id = ?', await subDe('lea@example.com')), 0);
  // Hors du connecteur des agents.
  assert.ok(!/apports?_spots|question_id/.test(readFileSync(new URL('../server/ob-api/src/mcp.js', import.meta.url), 'utf8')));
});

// ---------------------------------------------------------------------------------------------------------------------
// Relecture adverse du lot (d) : chaque défaut retenu a son test, qui échouait avant la correction.

test('relecture : blocage — une question NON signée répond comme sans blocage (rien ne la relie à la personne bloquée)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' });
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' }), zoe = await membre(w, env, 'zoe@example.com', { pseudo: 'Zoe_wave' });
  await retour(tom, BALEAL);
  await avancer(c, 3_600_000, owner, lea, ana, tom, zoe);
  const qLea = await question(lea, owner, { pays: 'PT' });
  const qAna = await question(ana, owner, { pays: 'PT' }, { texte: 'Les trains acceptent-ils les planches de surf ?' });
  // Tom et Zoé bloquent Léa ; Léa bloque Tom (les deux sens).
  for (const d of [tom, zoe]) assert.equal((await d.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' })).status, 200);
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Tom_kite' })).status, 200);
  // Les deux questions anonymes restent lisibles…
  for (const d of [tom, zoe]) {
    assert.deepEqual(new Set((await d.call('GET', '/api/v1/apports?pays=PT&type=question')).data.apports.map((x) => x.id)), new Set([qLea, qAna]));
    assert.equal((await lireQuestion(d, qLea)).status, 200);
  }
  // … et « à répondre » les montre toutes deux, comme la liste publique.
  assert.deepEqual(new Set((await tom.call('GET', '/api/v1/apports/a-repondre')).data.questions.map((x) => x.id)), new Set([qLea, qAna]));
  // Sans preuve : la même erreur sur les deux (jamais 404 sur celle de Léa).
  for (const q of [qLea, qAna]) assert.deepEqual((await repondre(zoe, q)).data, { error: 'pas_y_etre_alle' });
  // Avec preuve : la réponse est acceptée.
  assert.equal((await repondre(tom, qLea)).status, 201);
});

test('relecture : blocage — question signée close ou sur un spot fermé : 404 pour la personne bloquée, jamais 409 ni 403', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' });
  await retour(ana, ERICEIRA);
  await avancer(c, 3_600_000, owner, lea, ana);
  const qPays = await question(lea, owner, { pays: 'PT' }, { signe: true });
  const qSpot = await question(lea, owner, { spot: ERICEIRA }, { signe: true, texte: 'Où se garer près du pic le matin ?' });
  assert.equal((await lea.call('POST', '/api/v1/blocages', { pseudo: 'Ana_ride' })).status, 200);
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/clore', { id: qPays })).data, { ok: true });
  assert.deepEqual((await repondre(ana, qPays)).data, { error: 'introuvable' });
  assert.equal((await decider(owner, 'fermer_spot', ERICEIRA)).status, 200);
  assert.deepEqual((await repondre(ana, qSpot)).data, { error: 'introuvable' });
});

test('relecture : un retour publié APRÈS la question ne prouve rien (il n’est pas relu et son auteur le date)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const bob = await membre(w, env, 'bob@example.com'), jeune = await membre(w, env, 'jeune@example.com', { age18: null });
  const q = await question(lea, owner, { pays: 'PT' });
  await avancer(c, 5 * DAY, owner, lea, bob, jeune);
  for (const d of [bob, jeune]) await retour(d, BALEAL, '2026-12-10');
  for (const d of [bob, jeune]) assert.deepEqual((await repondre(d, q)).data, { error: 'pas_y_etre_alle' });
  assert.deepEqual((await bob.call('GET', '/api/v1/apports/a-repondre')).data.questions, []);
  // Une question posée après le retour : le retour compte.
  c.t += 60_000;
  const q2 = await question(lea, owner, { pays: 'PT' }, { texte: 'Les trains acceptent-ils les planches de surf ?' });
  assert.deepEqual((await bob.call('GET', '/api/v1/apports/a-repondre')).data.questions.map((x) => [x.id, x.preuve]), [[q2, 'recit']]);
  assert.equal((await repondre(bob, q2)).data.preuve, 'recit');
});

test('relecture : réponse signée — sa preuve « récit » ne vient que d’un contenu signé (jamais d’un retour anonyme)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' }), ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' });
  const kai = await membre(w, env, 'kai@example.com', { pseudo: 'Kai_surf' });
  // Tom et Ana : un retour NON signé à Ericeira (Ana a aussi déclaré le Portugal) ; Kai : un retour signé.
  for (const d of [tom, ana]) await retour(d, ERICEIRA);
  await retour(kai, ERICEIRA, undefined, { signe: true });
  await ecrirePays(ana, ['PT']);
  await avancer(c, 3_600_000, owner, lea, tom, ana, kai);
  const q = await question(lea, owner, { spot: ERICEIRA });
  assert.deepEqual((await repondre(tom, q, { signe: true })).data, { error: 'signer_impossible' });
  const t = await repondre(tom, q);
  assert.deepEqual([t.status, t.data.preuve], [201, 'recit']);
  const a = await repondre(ana, q, { signe: true });
  assert.deepEqual([a.status, a.data.preuve], [201, 'declaration'], 'la déclaration ne relie aucun contenu anonyme');
  const k = await repondre(kai, q, { signe: true });
  assert.deepEqual([k.status, k.data.preuve], [201, 'recit']);
  for (const id of [t.data.id, a.data.id, k.data.id]) await publie(owner, id);
  const lu = (await lireQuestion(device(w, env, { ip: '203.0.113.75' }), q)).data.reponses;
  assert.deepEqual(new Set(lu.map((x) => `${x.auteur.pseudo}:${x.preuve}`)), new Set(['null:recit', 'Ana_ride:declaration', 'Kai_surf:recit']));
});

test('relecture : une réponse par personne et 20 au plus, même pour deux envois simultanés', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com'), bob = await membre(w, env, 'bob@example.com');
  for (const d of [tom, ana, bob]) await retour(d, BALEAL);
  c.t += 60_000;
  const q = await question(lea, owner, { pays: 'PT' });
  const deux = await Promise.all([repondre(tom, q), repondre(tom, q, { texte: 'Et gratuit le dimanche, toute la journée.' })]);
  assert.deepEqual(deux.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(deux.find((r) => r.status === 409).data, { error: 'deja_repondu' });
  assert.equal(compter(env, 'apports_spots', 'question_id = ? AND user_id = ?', q, await subDe('tom@example.com')), 1);
  // 19 réponses déjà là : deux personnes en même temps, une seule passe.
  const plein = await question(lea, owner, { pays: 'PT' }, { texte: 'Le marché du dimanche vaut-il le détour ?' });
  for (let i = 0; i < 19; i++) {
    const sub = `u-presque-${i}`;
    env.DB.raw.prepare('INSERT INTO accounts (user_id, created_at) VALUES (?, ?)').run(sub, c.t);
    env.DB.raw.prepare(`INSERT INTO apports_spots (id, pays, user_id, type, origine, langue, question_id, texte, texte_norme, etat, cree_le, maj_le)
      VALUES (?, 'PT', ?, 'reponse', 'jy_etais', 'fr', ?, 'Oui, il vaut le détour.', 'oui il vaut le detour', 'attente', ?, ?)`).run(nid('c'), sub, plein, c.t, c.t);
  }
  const duo = await Promise.all([repondre(ana, plein), repondre(bob, plein)]);
  assert.deepEqual(duo.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(duo.find((r) => r.status === 409).data, { error: 'reponses_completes' });
  assert.equal(compter(env, 'apports_spots', "question_id = ? AND etat IN ('attente','visible')", plein), 20);
});

test('relecture : la déclaration demande 18 ans et une mise en relation non suspendue', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_ride' }), jeune = await membre(w, env, 'jeune@example.com', { age18: null });
  await ecrirePays(ana, ['PT']);
  // Un pays posé en base sur un profil sans « 18 ans et plus » ne vaut rien.
  env.DB.raw.prepare('UPDATE profils_publics SET pays_faits = ? WHERE user_id = ?').run(JSON.stringify({ PT: c.t - DAY }), await subDe('jeune@example.com'));
  await avancer(c, 3_600_000, owner, lea, ana, jeune);
  const q = await question(lea, owner, { pays: 'PT' });
  assert.deepEqual((await repondre(jeune, q)).data, { error: 'pas_y_etre_alle' });
  assert.equal((await decider(owner, 'suspendre_relation', 'Ana_ride', { motif: 'mineur', faits: 'Semble avoir quinze ans d’après ses récits.' })).status, 200);
  assert.deepEqual((await repondre(ana, q)).data, { error: 'pas_y_etre_alle' });
  assert.equal((await decider(owner, 'retablir_relation', 'Ana_ride')).status, 200);
  assert.equal((await repondre(ana, q)).data.preuve, 'declaration');
});

test('relecture : spot fermé — question illisible (404), réponse 403 spot_ferme, absente de « à répondre »', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  await retour(tom, ERICEIRA);
  c.t += 60_000;
  const q = await question(lea, owner, { spot: ERICEIRA });
  assert.deepEqual((await tom.call('GET', '/api/v1/apports/a-repondre')).data.questions.map((x) => x.id), [q]);
  assert.equal((await decider(owner, 'fermer_spot', ERICEIRA)).status, 200);
  assert.equal((await lireQuestion(device(w, env, { ip: '203.0.113.76' }), q)).status, 404);
  assert.deepEqual((await repondre(tom, q)).data, { error: 'spot_ferme' });
  assert.deepEqual((await tom.call('GET', '/api/v1/apports/a-repondre')).data.questions, []);
});

test('relecture : répondre — 2 par minute et 10 par jour par compte ; budget REPONSES_BUDGET_JOUR → 503', async (t) => {
  // Le Guard suit l'heure réelle : on la simule ici (Date seulement).
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  await retour(tom, BALEAL);
  const qs = [];
  for (let i = 0; i < 12; i++) qs.push(await questionEnBase(env, 'lea@example.com', { pays: 'PT' }, { cree: c.t + 60_000 + i }));
  c.t += 120_000;
  await tom.login(tom.email);
  assert.equal((await repondre(tom, qs[0])).status, 201);
  assert.equal((await repondre(tom, qs[1])).status, 201);
  assert.deepEqual((await repondre(tom, qs[2])).data, { error: 'rate_limited' }, '3ᵉ dans la minute');
  for (let i = 2; i < 10; i++) {
    if (i % 2 === 0) t.mock.timers.tick(61_000);
    const r = await repondre(tom, qs[i]);
    assert.equal(r.status, 201, `${i} ${JSON.stringify(r.data)}`);
  }
  t.mock.timers.tick(61_000);
  assert.deepEqual((await repondre(tom, qs[10])).data, { error: 'rate_limited' }, '11ᵉ du jour');
  // Budget du service : REPONSES_BUDGET_JOUR = "1" → la 2ᵉ réponse du jour (d'un autre compte) → 503 apports_pleins.
  const env2 = await ouvert({ REPONSES_BUDGET_JOUR: '1' });
  const o2 = await membre(w, env2, OWNER), l2 = await membre(w, env2, 'lea@example.com');
  const ana = await membre(w, env2, 'ana@example.com'), bob = await membre(w, env2, 'bob@example.com');
  for (const d of [ana, bob]) await retour(d, BALEAL);
  c.t += 60_000;
  const q = await question(l2, o2, { pays: 'PT' });
  assert.equal((await repondre(ana, q)).status, 201);
  assert.deepEqual((await repondre(bob, q)).data, { error: 'apports_pleins' });
});
