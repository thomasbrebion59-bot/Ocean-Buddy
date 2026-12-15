/* Worker ob-api : A. Questions à ceux qui y étaient (ancien modèle, server/ob-api/TRIBU-CONTRAT.md § A).
   Depuis le lot (d) de GENS-CONTRAT.md (§ 7), les questions et les réponses vivent sur le modèle commun des apports
   (src/apports.js, vérifié dans ob-api-gens-questions.test.mjs). Ce fichier prouve le § 9 test 6 : les anciennes routes
   /questions* répondent 404 ; src/questions.js reste, non branché ; ses tables (questions_spots, reponses_questions,
   reponse_mercis) sont gelées mais encore couvertes par la modération, la tâche de nuit, l'export et la suppression du compte.
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import { envOuvert, membre, retour, nid, compter, subDe, clock, devEnv, device, SPOT, OWNER, DAY } from './communaute-helpers.mjs';

const ROUTES = [['GET', '/api/v1/questions/etat'], ['GET', `/api/v1/questions?spot=${SPOT}`], ['GET', '/api/v1/questions/miennes'],
  ['POST', '/api/v1/questions'], ['POST', '/api/v1/questions/clore'], ['POST', '/api/v1/questions/retirer'], ['POST', '/api/v1/questions/repondre'],
  ['POST', '/api/v1/questions/reponses/retirer'], ['POST', '/api/v1/questions/merci'], ['POST', '/api/v1/questions/signaler']];
const decider = (owner, action, cible, motif) => owner.call('POST', '/api/v1/moderation', { action, cible, ...(motif ? { motif } : {}) });

// Une ligne gelée posée en base (aucune route ne peut plus en créer).
function gelee(env, table, cols) {
  const k = Object.keys(cols);
  env.DB.raw.prepare(`INSERT INTO ${table} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
}

test('§ 9 test 6 (GENS-CONTRAT.md) : toutes les anciennes routes /questions* répondent 404, service ouvert ou fermé, avec ou sans compte', async () => {
  const w = createWorker();
  for (const extra of [{}, { QUESTIONS_OUVERTES: '0' }]) {
    const env = await envOuvert(extra);
    const lea = await membre(w, env, 'lea@example.com');
    await retour(lea);
    const anon = device(w, env, { ip: '203.0.113.60' });
    for (const d of [lea, anon]) {
      for (const [m, p] of ROUTES) {
        const r = await d.call(m, p, m === 'POST' ? { id: nid('q'), spot: SPOT, question: nid('q'), cible: nid('q'), reponse: nid('a'), texte: 'Le parking est-il payant ?' } : undefined);
        assert.deepEqual([r.status, r.data], [404, { error: 'not_found' }], `${m} ${p}`);
      }
    }
    assert.equal(compter(env, 'questions_spots'), 0);
    assert.equal(compter(env, 'reponses_questions'), 0);
  }
  // Sans aucun interrupteur (réglages livrés) : 404 aussi.
  const env = devEnv({});
  const d = device(w, env, { ip: '203.0.113.61' });
  assert.equal((await d.call('GET', `/api/v1/questions?spot=${SPOT}`)).status, 404);
});

test('src/questions.js gardé tel quel, non branché ; aucune route /questions dans le Worker ni dans le connecteur des agents', () => {
  const src = (f) => readFileSync(new URL(`../server/ob-api/src/${f}`, import.meta.url), 'utf8');
  assert.ok(existsSync(new URL('../server/ob-api/src/questions.js', import.meta.url)), 'fichier gardé jusqu’à l’accord de Thomas');
  assert.match(src('questions.js'), /export function routesQuestions/);
  assert.ok(!/routesQuestions/.test(src('index.js')), 'index.js ne branche plus les routes /questions');
  assert.ok(!/questions_spots|reponses_questions/.test(src('mcp.js')), 'jamais dans le connecteur des agents');
});

test('tables gelées : la modération, la tâche de nuit, l’export et la suppression du compte les couvrent encore', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const lsub = await subDe('lea@example.com'), tsub = await subDe('tom@example.com');
  const q = nid('q'), vieille = nid('q'), a = nid('a');
  gelee(env, 'questions_spots', { id: q, spot_id: SPOT, user_id: lsub, texte: 'Le parking est-il payant ?', texte_norme: 'le parking est il payant', signe: 0, etat: 'visible', cree_le: c.t, maj_le: c.t });
  gelee(env, 'questions_spots', { id: vieille, spot_id: SPOT, user_id: lsub, texte: 'Des douches sur place ?', texte_norme: 'des douches sur place', signe: 0, etat: 'attente', cree_le: c.t, maj_le: c.t });
  gelee(env, 'reponses_questions', { id: a, question_id: q, user_id: tsub, texte: 'Gratuit avant 9 h.', signe: 0, etat: 'visible', cree_le: c.t, maj_le: c.t });
  gelee(env, 'reponse_mercis', { reponse_id: a, user_id: lsub, cree_le: c.t });
  // Thomas décide encore sur une question gelée (masquer), la file reste lisible.
  assert.equal((await decider(owner, 'masquer', q, 'faux')).status, 200);
  assert.equal((await owner.call('GET', '/api/v1/moderation')).status, 200);
  // Tâche de nuit : une question gelée restée en attente plus de 7 jours est refusée.
  c.t += 8 * DAY;
  await w.scheduled({}, env);
  assert.equal(env.DB.raw.prepare('SELECT etat FROM questions_spots WHERE id = ?').get(vieille).etat, 'refuse');
  // Export : les lignes gelées de chacun.
  await lea.login('lea@example.com'); await tom.login('tom@example.com');
  const ex = (await tom.call('GET', '/api/v1/account/export')).data;
  assert.ok(JSON.stringify(ex).includes(a), 'la réponse gelée de Tom est dans son export');
  // Suppression du compte : ses questions gelées partent, avec les réponses des autres.
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'questions_spots', 'user_id = ?', lsub), 0);
  assert.equal(compter(env, 'reponses_questions'), 0);
  assert.equal(compter(env, 'reponse_mercis'), 0);
});
