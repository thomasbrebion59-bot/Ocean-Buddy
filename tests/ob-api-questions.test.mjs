/* Worker ob-api : A. Questions à ceux qui y étaient (server/ob-api/TRIBU-CONTRAT.md § A).
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../server/ob-api/src/index.js';
import { envOuvert, membre, retour, nid, compter, subDe, clock, devEnv, device, SPOT, SPOT2, SPOTS6, OWNER, DAY } from './communaute-helpers.mjs';

const lire = (d, spot = SPOT, q = '') => d.call('GET', `/api/v1/questions?spot=${spot}${q}`);
const poser = (d, extra = {}) => d.call('POST', '/api/v1/questions', { id: nid('q'), spot: SPOT, texte: 'Le parking est-il payant en juillet ?', ...extra });
const repondre = (d, question, extra = {}) => d.call('POST', '/api/v1/questions/repondre', { id: nid('a'), question, texte: 'Oui, de 9 h à 19 h. Le parking du bout est gratuit.', ...extra });
const decider = (owner, action, cible, motif) => owner.call('POST', '/api/v1/moderation', { action, cible, ...(motif ? { motif } : {}) });

test('fermé par défaut : sans QUESTIONS_OUVERTES="1" (ou sans RETOURS_OUVERTS="1"), lecture vide et écritures 503', async () => {
  const w = createWorker();
  for (const extra of [{}, { QUESTIONS_OUVERTES: '0' }, { QUESTIONS_OUVERTES: 'oui' }, { QUESTIONS_OUVERTES: 'true' }, { QUESTIONS_OUVERTES: '1', RETOURS_OUVERTS: '0' }]) {
    const env = devEnv({ RETOURS_OUVERTS: '1', ...extra });
    const d = await membre(w, env, 'lea@example.com', { profil: env.RETOURS_OUVERTS === '1' });
    assert.deepEqual((await lire(d)).data, { spot: SPOT, ouvert: false, questions: [], suite: null });
    assert.equal((await d.call('GET', '/api/v1/questions/etat')).data.ouvert, false);
    const p = await poser(d);
    assert.deepEqual([p.status, p.data.error], [503, 'questions_fermees']);
    assert.equal((await d.call('POST', '/api/v1/questions/repondre', { id: nid('a'), question: nid('q'), texte: 'abc' })).status, 503);
    assert.equal((await d.call('POST', '/api/v1/questions/signaler', { cible: nid('q'), motif: 'faux' })).status, 503);
    assert.equal(compter(env, 'questions_spots'), 0);
  }
  const etat = (await device(w, await envOuvert()).call('GET', '/api/v1/questions/etat')).data;
  assert.deepEqual(etat, { ouvert: true, relecture: true, ageMin: 15, questionMax: 140, reponseMax: 280, reponsesParQuestion: 20 });
});

test('poser : compte, profil (règles + 15 ans et plus) exigés ; relecture par défaut ; renvoi sans doublon ; 1 ouverte par spot', async () => {
  const w = createWorker(), env = await envOuvert();
  const anon = device(w, env, { ip: '203.0.113.40' });
  assert.equal((await poser(anon)).status, 401);
  const sansProfil = await membre(w, env, 'sans@example.com', { profil: false });
  assert.deepEqual((await poser(sansProfil)).data, { error: 'profil_requis' });
  const lea = await membre(w, env, 'lea@example.com');
  assert.deepEqual((await poser(lea, { signe: true })).data, { error: 'pseudo_requis' });
  const b = { id: nid('q'), spot: SPOT, texte: 'Le parking est-il payant en juillet ?' };
  const r = await lea.call('POST', '/api/v1/questions', b);
  assert.deepEqual([r.status, r.data], [201, { id: b.id, etat: 'attente' }]);
  const again = await lea.call('POST', '/api/v1/questions', b);
  assert.deepEqual([again.status, again.data], [200, { id: b.id, etat: 'attente' }]);
  assert.deepEqual((await poser(lea, { texte: 'Une autre question sur ce spot ?' })).data, { error: 'question_ouverte' });
  // Rien de visible avant le fondateur.
  assert.deepEqual((await lire(anon)).data.questions, []);
  const marco = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await marco.call('POST', '/api/v1/questions', b)).data, { error: 'deja_publie' });
  // Validation et filtre.
  for (const [m, code] of [[{ spot: 'pas-un-spot' }, 'spot_inconnu'], [{ spot: 'A B' }, 'champ_invalide'], [{ id: 'q_court' }, 'champ_invalide'], [{ signe: 'oui' }, 'champ_invalide']])
    assert.equal((await poser(marco, m)).data.error, code, JSON.stringify(m));
  for (const [texte, raison] of [['Va sur surfshop.com', 'lien'], ['ab', 'longueur'], ['x'.repeat(141), 'longueur'], ['Appelle le 06 12 34 56 78', 'telephone'], ['Demande à @lea_surf', 'pseudo'], ['', 'longueur']])
    assert.deepEqual((await poser(marco, { spot: SPOT2, texte })).data, { error: 'texte_refuse', raison }, texte);
  assert.equal((await poser(marco, { texte: 'Le parking est-il payant en juillet ?' })).status, 201);
  assert.deepEqual((await poser(marco, { spot: SPOT2, texte: 'Le parking est-il payant en juillet !' })).data, { error: 'texte_refuse', raison: 'doublon' });
});

test('répondre : seulement celui qui y était (retour visible sur ce spot dans les 24 mois), jamais à sa question, une fois', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' }), ana = await membre(w, env, 'ana@example.com');
  const q = (await poser(lea)).data.id;
  assert.deepEqual((await repondre(tom, q)).data, { error: 'introuvable' }, 'question pas encore validée');
  await decider(owner, 'publier_question', q);
  const pas = await repondre(tom, q);
  assert.deepEqual([pas.status, pas.data], [403, { error: 'pas_de_retour' }]);
  await retour(tom, SPOT2);
  assert.deepEqual((await repondre(tom, q)).data, { error: 'pas_de_retour' }, 'un retour sur un AUTRE spot ne compte pas');
  await retour(tom, SPOT);
  await retour(lea, SPOT);
  assert.deepEqual((await repondre(lea, q)).data, { error: 'propre_question' });
  const a = await repondre(tom, q, { signe: true });
  assert.equal(a.status, 201); assert.equal(a.data.etat, 'attente');
  assert.deepEqual((await repondre(tom, q)).data, { error: 'deja_repondu' });
  await decider(owner, 'publier_reponse', a.data.id);
  // Lecture publique : « Y était », sans date du retour ni lien vers lui, sans identifiant de compte.
  const anon = device(w, env, { origin: null, ip: '203.0.113.41' });
  const r = await lire(anon);
  assert.equal(r.res.headers.get('cache-control'), 'public, max-age=60');
  const [qq] = r.data.questions;
  assert.deepEqual(Object.keys(qq).sort(), ['auteur', 'close', 'date', 'id', 'mienne', 'reponses', 'texte']);
  assert.equal(qq.auteur.pseudo, null); assert.match(qq.auteur.h, /^[0-9a-f]{20}$/);
  assert.deepEqual(Object.keys(qq.reponses[0]).sort(), ['auteur', 'date', 'id', 'mienne', 'monMerci', 'texte']);
  assert.deepEqual(qq.reponses[0].auteur, { h: qq.reponses[0].auteur.h, pseudo: 'Tom_kite', yEtait: true, verifie: false });
  // Réponse signée : date au mois (GENS-CONTRAT.md G4), jamais au jour avec un pseudo.
  assert.match(qq.reponses[0].date, /^\d{4}-\d{2}$/);
  const brut = JSON.stringify(r.data);
  for (const e of ['lea@example.com', 'tom@example.com']) { assert.ok(!brut.includes(e)); assert.ok(!brut.includes(await subDe(e))); }
  assert.ok(!brut.includes('user_id') && !brut.includes('r_'), 'ni compte ni retour');
  // « mienne » seulement pour la personne qui lit.
  assert.equal((await lire(lea)).data.questions[0].mienne, true);
  assert.equal((await lire(lea)).res.headers.get('cache-control'), 'private, no-store');
  assert.equal((await lire(ana)).data.questions[0].mienne, false);
  // Le retour doit avoir moins de 24 mois.
  const vieux = await membre(w, env, 'vieux@example.com');
  env.DB.raw.prepare(`INSERT INTO retours (id, user_id, spot_id, date_session, activite, niveau, choix, note, ressenti, cree_le) VALUES ('r_vieux0000000000000', ?, ?, '2024-11-01', 'surf', 'expert', '{}', 3, 'cordes', 1)`).run(await subDe('vieux@example.com'), SPOT);
  assert.deepEqual((await repondre(vieux, q)).data, { error: 'pas_de_retour' });
  // Question close après 30 jours : plus de réponses, lecture toujours possible.
  await retour(ana, SPOT);
  c.t += 31 * DAY;
  await ana.login('ana@example.com');
  assert.deepEqual((await repondre(ana, q)).data, { error: 'question_close' });
  assert.equal((await lire(anon)).data.questions[0].close, true);
});

test('merci : jamais de nombre ni de classement par « Merci » (GENS-CONTRAT.md G7, § 4.3), jamais sur sa réponse ; 20 réponses au plus ; fermer et retirer', async () => {
  const w = createWorker(), env = await envOuvert({ QUESTIONS_RELECTURE: '0' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com');
  const q = (await poser(lea)).data.id;
  await decider(owner, 'publier_question', q);
  const reps = [];
  for (const n of ['a', 'b', 'c']) {
    const d = await membre(w, env, `${n}@example.com`);
    await retour(d);
    const a = await repondre(d, q, { texte: `Réponse ${n} sur le parking` });
    await decider(owner, 'publier_reponse', a.data.id);
    reps.push({ d, id: a.data.id });
  }
  assert.deepEqual((await reps[0].d.call('POST', '/api/v1/questions/merci', { reponse: reps[0].id })).data, { error: 'propre_reponse' });
  // Ordre au mois puis par identifiant (G4), jamais par « Merci » (G7) : 2 « Merci » sur la première ne la font pas monter.
  const ordre = (await lire(lea)).data.questions[0].reponses.map((x) => x.id);
  assert.deepEqual(ordre, reps.map((x) => x.id).sort().reverse());
  const basse = ordre.at(-1), haute = reps.find((x) => x.id !== basse);
  assert.deepEqual((await lea.call('POST', '/api/v1/questions/merci', { reponse: basse })).data, { ok: true, merci: true });
  assert.deepEqual((await haute.d.call('POST', '/api/v1/questions/merci', { reponse: basse })).data, { ok: true, merci: true });
  const lu = (await lire(lea)).data.questions[0].reponses;
  assert.deepEqual(lu.map((x) => x.id), ordre);
  assert.ok(lu.every((x) => !('mercis' in x)), 'aucun nombre de « Merci »');
  assert.equal(lu.at(-1).monMerci, true); assert.equal(lu[0].monMerci, false);
  assert.ok(!JSON.stringify(lu).includes('a@example.com'));
  assert.deepEqual((await lea.call('POST', '/api/v1/questions/merci', { reponse: basse, merci: false })).data, { ok: true, merci: false });
  // 20 réponses au plus par question.
  env.DB.raw.exec('PRAGMA foreign_keys = OFF');
  for (let i = 0; i < 17; i++) env.DB.raw.prepare("INSERT INTO reponses_questions (id, question_id, user_id, texte, etat, cree_le, maj_le) VALUES (?, ?, ?, 'Réponse de remplissage', 'visible', 1, 1)").run(nid('a'), q, `faux-${i}`);
  env.DB.raw.exec('PRAGMA foreign_keys = ON');
  const z = await membre(w, env, 'z@example.com'); await retour(z);
  assert.deepEqual((await repondre(z, q)).data, { error: 'reponses_completes' });
  // Fermer, puis retirer : effacée pour de vrai, réponses et « Merci » compris.
  assert.equal((await z.call('POST', '/api/v1/questions/clore', { id: q })).status, 404, 'seulement la sienne');
  assert.deepEqual((await lea.call('POST', '/api/v1/questions/clore', { id: q })).data, { ok: true });
  assert.equal((await lire(lea)).data.questions[0].close, true);
  assert.deepEqual((await lea.call('POST', '/api/v1/questions/retirer', { id: q })).data, { ok: true });
  assert.equal(compter(env, 'questions_spots'), 0); assert.equal(compter(env, 'reponses_questions'), 0); assert.equal(compter(env, 'reponse_mercis'), 0);
});

test('relecture "0" : les 3 premiers textes approuvés d’un compte passent quand même par le fondateur', async () => {
  const w = createWorker(), env = await envOuvert({ QUESTIONS_RELECTURE: '0' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const etats = [];
  for (const spot of SPOTS6.slice(0, 3)) {
    const r = await poser(lea, { spot, texte: `Question sur ${spot} : parking payant ?` });
    etats.push(r.data.etat);
    await decider(owner, 'publier_question', r.data.id);
  }
  // 4e texte (une réponse) : le compte a 3 textes approuvés, il passe sans attendre.
  const q = (await poser(tom, { spot: SPOTS6[3] })).data.id;
  assert.equal((await tom.call('GET', '/api/v1/questions/miennes')).data.questions[0].etat, 'attente', 'premier texte de tom : relu');
  await decider(owner, 'publier_question', q);
  await retour(lea, SPOTS6[3]);
  etats.push((await repondre(lea, q)).data.etat);
  assert.deepEqual(etats, ['attente', 'attente', 'attente', 'visible']);
  // Toute autre valeur que "0" garde la relecture.
  const env2 = await envOuvert({ QUESTIONS_RELECTURE: 'non' });
  assert.equal((await device(w, env2).call('GET', '/api/v1/questions/etat')).data.relecture, true);
});

test('anti-abus : 3 signalements de comptes masquent, sans compte jamais ; 3 questions par jour ; budget global ; compte restreint', async () => {
  const w = createWorker(), env = await envOuvert({ QUESTIONS_BUDGET_JOUR: '4' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com');
  const q = (await poser(lea)).data.id;
  await decider(owner, 'publier_question', q);
  const anon = device(w, env, { ip: '203.0.113.60' });
  for (let i = 0; i < 3; i++) assert.equal((await device(w, env, { ip: `203.0.113.${70 + i}` }).call('POST', '/api/v1/questions/signaler', { cible: q, motif: 'insulte' })).status, 202);
  assert.equal((await lire(anon)).data.questions.length, 1, 'les signalements sans compte ne masquent jamais seuls');
  assert.deepEqual((await lea.call('POST', '/api/v1/questions/signaler', { cible: q, motif: 'faux' })).data, { error: 'propre_question' });
  assert.equal((await anon.call('POST', '/api/v1/questions/signaler', { cible: q, motif: 'local' })).status, 400, 'motif hors liste');
  for (const e of ['s1@example.com', 's2@example.com', 's3@example.com']) {
    const d = await membre(w, env, e);
    assert.equal((await d.call('POST', '/api/v1/questions/signaler', { cible: q, motif: 'insulte', precision: 'texte blessant' })).status, 202);
  }
  assert.equal((await lire(anon)).data.questions.length, 0, 'masquée après 3 comptes');
  const mienne = (await lea.call('GET', '/api/v1/questions/miennes')).data.questions[0];
  assert.deepEqual([mienne.etat, mienne.motif], ['masque', 'signalements']);
  // Limite par membre : 3 questions par jour.
  const tom = await membre(w, env, 'tom@example.com');
  const s = [];
  for (const spot of SPOTS6.slice(0, 4)) s.push((await poser(tom, { spot, texte: `Parking à ${spot} ?` })).status);
  assert.deepEqual(s, [201, 201, 201, 429]);
  // Budget global du jour (4) : 1 (lea) + 3 (tom) déjà pris.
  const ana = await membre(w, env, 'ana@example.com');
  assert.deepEqual((await poser(ana)).data, { error: 'questions_pleines' });
  // Compte restreint par le fondateur.
  assert.deepEqual((await decider(owner, 'restreindre', q)).data, { error: 'faits_requis' }, 'faits obligatoires (DSA art. 17)');
  await owner.call('POST', '/api/v1/moderation', { action: 'restreindre', cible: q, motif: 'pub', faits: 'Dix questions publicitaires en deux jours.' });
  assert.deepEqual((await poser(lea, { spot: SPOT2, texte: 'Encore une question ?' })).data, { error: 'compte_restreint' });
});

test('masquer un auteur : ses questions et ses réponses disparaissent pour la personne qui l’a masqué, pas pour les autres', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const q = (await poser(lea)).data.id;
  await decider(owner, 'publier_question', q);
  await retour(tom);
  const a = (await repondre(tom, q)).data.id;
  await decider(owner, 'publier_reponse', a);
  assert.equal((await ana.call('POST', '/api/v1/blocages', { reponse: a })).status, 200);
  assert.deepEqual((await lire(ana)).data.questions[0].reponses, []);
  assert.equal((await lire(lea)).data.questions[0].reponses.length, 1);
  assert.equal((await ana.call('POST', '/api/v1/blocages', { question: q })).status, 200);
  assert.deepEqual((await lire(ana)).data.questions, []);
  assert.equal((await ana.call('POST', '/api/v1/blocages', { question: 'q_mauvais' })).status, 400);
});

test('miennes : motif visible par l’auteur (DSA art. 17), nouvelles réponses ; tâche de nuit : délai de 7 jours, effacement à 12 mois', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com');
  const q1 = (await poser(lea)).data.id;
  const q2 = (await poser(lea, { spot: SPOT2, texte: 'Y a-t-il des douches ?' })).data.id;
  await decider(owner, 'refuser_question', q1, 'hors_sujet');
  const m = (await lea.call('GET', '/api/v1/questions/miennes')).data;
  assert.equal(m.ouvert, true);
  assert.deepEqual(m.questions.map((x) => [x.id, x.etat, x.motif]).sort(), [[q1, 'refuse', 'hors_sujet'], [q2, 'attente', null]].sort());
  c.t += 8 * DAY;
  await w.scheduled({}, env);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, motif FROM questions_spots WHERE id = ?').get(q2) }, { etat: 'refuse', motif: 'delai' });
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'questions_spots'), 0);
});
