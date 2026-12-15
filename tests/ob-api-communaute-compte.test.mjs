/* Worker ob-api : étape 2 (TRIBU-CONTRAT.md) côté compte et connecteur.
   Effacement du compte (aucune ligne avec l'identifiant ne reste), export, migration 0004 absente,
   exclusion EXPLICITE du connecteur MCP (aucune table de l'étape 2 lue, aucun secret ne fuit), page de modération.
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from '../server/ob-api/src/index.js';
import { serverDir } from './ob-api-helpers.mjs';
import { jpegAvecExif } from './retours-fixtures.mjs';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { envOuvert, membre, retour, vieillirRetours, nid, compter, subDe, envoyer, fakeR2, SPOT, SPOT2, OWNER } from './communaute-helpers.mjs';

const TABLES_ETAPE2 = ['questions_spots', 'reponses_questions', 'reponse_mercis', 'pepites', 'pepite_photos', 'pepite_mercis', 'pepite_tribus',
  'secret_demandes', 'alertes_locales', 'signalements_contenus', 'gardiens_spots', 'tribus', 'tribu_membres', 'tribu_invitations',
  'tribu_spots', 'tribu_votes', 'tribu_dispos', 'tribu_sac', 'tribu_exclus', 'tribu_fermetures'];
const [SLAT, SLON] = POSITIONS[SPOT];
const VRAI = { lat: Math.round((SLAT + 0.011) * 1e5) / 1e5, lon: Math.round((SLON + 0.007) * 1e5) / 1e5 };
const secret = (extra = {}) => ({ id: nid('g'), spot: SPOT, type: 'secret', ambiance: 'sauvage', activite: 'surf', niveauMin: 'intermediaire',
  texte: 'Pic caché derrière la dune.', position: VRAI, visibilite: 'public', tribus: [], signe: true, photo: { type: 'image/jpeg', octets: 300 }, ...extra });
const decider = (owner, action, cible, motif) => owner.call('POST', '/api/v1/moderation', { action, cible, ...(motif ? { motif } : {}) });
/** Colonnes qui portent un identifiant de compte, par table. */
const COLONNES_COMPTE = { questions_spots: ['user_id'], reponses_questions: ['user_id'], reponse_mercis: ['user_id'], pepites: ['user_id'],
  pepite_photos: ['user_id'], pepite_mercis: ['user_id'], secret_demandes: ['user_id'], alertes_locales: ['user_id'],
  signalements_contenus: ['auteur'], gardiens_spots: ['user_id'], tribu_membres: ['user_id'], tribu_votes: ['user_id'], tribu_dispos: ['user_id'],
  tribu_spots: ['ajoute_par'], tribu_sac: ['ajoute_par', 'pris_par'], tribu_invitations: ['cree_par'], tribu_exclus: ['user_id'], tribu_fermetures: ['user_id'] };

/** Lea remplit toutes les tables de l'étape 2 ; Tom interagit avec elle. */
async function remplir(w, env) {
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  // 3 retours chacun (droit de demander un secret), sur les deux spots (droit de répondre).
  for (const [d, sl, st] of [['2026-12-07', SPOT, SPOT2], ['2026-12-06', SPOT, SPOT2], ['2026-12-05', SPOT2, SPOT]]) { await retour(lea, sl, d); await retour(tom, st, d); }
  vieillirRetours(env);
  // Questions et réponses GELÉES dans les deux sens (GENS-CONTRAT.md § 2.1 et § 7 : routes /questions* retirées, tables gardées
  // vides jusqu'au ménage) : posées en base, pour vérifier que l'export et la suppression du compte les couvrent toujours.
  const lsub = await subDe('lea@example.com'), tsub = await subDe('tom@example.com'), T = Date.now();
  const ins = (sql, ...a) => env.DB.raw.prepare(sql).run(...a);
  const q = nid('q'), qt = nid('q'), a = nid('a'), at = nid('a');
  const question = "INSERT INTO questions_spots (id, spot_id, user_id, texte, texte_norme, signe, etat, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, 0, 'visible', ?, ?)";
  ins(question, q, SPOT, lsub, 'Le parking est-il payant ?', 'le parking est il payant', T, T);
  ins(question, qt, SPOT2, tsub, 'Des douches sur place ?', 'des douches sur place', T, T);
  const reponse = "INSERT INTO reponses_questions (id, question_id, user_id, texte, signe, etat, cree_le, maj_le) VALUES (?, ?, ?, ?, 0, 'visible', ?, ?)";
  ins(reponse, a, qt, lsub, 'Oui, près du poste de secours.', T, T);
  ins(reponse, at, q, tsub, 'Gratuit avant 9 h.', T, T);
  ins('INSERT INTO reponse_mercis (reponse_id, user_id, cree_le) VALUES (?, ?, ?)', at, lsub, T);
  ins('INSERT INTO reponse_mercis (reponse_id, user_id, cree_le) VALUES (?, ?, ?)', a, tsub, T);
  ins("INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, cree_le) VALUES ('question', ?, ?, 1, 'faux', ?)", qt, lsub, T);
  // Secret avec photo, accès accordé à Tom, merci, alerte locale.
  const s = secret();
  const r = await lea.call('POST', '/api/v1/pepites', s);
  assert.equal((await envoyer(w, env, lea, r.data.photo.envoi, jpegAvecExif())).status, 200);
  await decider(owner, 'valider_pepite', s.id);
  const dm = (await tom.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: s.id })).data.id;
  await lea.call('POST', '/api/v1/pepites/demandes/decider', { demande: dm, accepter: true });
  await tom.call('POST', '/api/v1/pepites/merci', { pepite: s.id });
  const st = secret({ spot: SPOT2, position: { lat: POSITIONS[SPOT2][0] + 0.01, lon: POSITIONS[SPOT2][1] }, texte: 'Gauche derrière les rochers.' });
  const rt = await tom.call('POST', '/api/v1/pepites', st);
  await envoyer(w, env, tom, rt.data.photo.envoi, jpegAvecExif());
  await decider(owner, 'valider_pepite', st.id);
  await lea.call('POST', '/api/v1/pepites/demandes', { id: nid('d'), secret: st.id });
  await lea.call('POST', '/api/v1/pepites/merci', { pepite: st.id });
  await lea.call('POST', '/api/v1/pepites/local', { spot: SPOT2 });
  // Gardien : 5 « Merci » sur sa pépite signée.
  for (let i = 0; i < 4; i++) await (await membre(w, env, `fan${i}@example.com`)).call('POST', '/api/v1/pepites/merci', { pepite: s.id });
  // Tribu créée par Lea, Tom dedans ; et une tribu dont Lea est seule.
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal entre potes', surnom: 'Léa' })).data.tribu.id;
  const inv = await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, places: 2 });
  await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton: inv.data.lien.split('#i=')[1], surnom: 'Tom' });
  await lea.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT });
  await lea.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 });
  await tom.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 });
  await lea.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [{ debut: '2027-04-08', fin: '2027-04-20' }] });
  const sac = await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'wax' });
  await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'prendre', id: sac.data.sac[0].id });
  await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'creme' });
  const pt = secret({ visibilite: 'tribu', tribus: [t], texte: 'Spot réservé à la tribu.' });
  const rpt = await lea.call('POST', '/api/v1/pepites', pt);
  assert.equal(rpt.status, 201, JSON.stringify(rpt.data));
  await envoyer(w, env, lea, rpt.data.photo.envoi, jpegAvecExif());
  // Tribu où Lea est seule : posée en base (la limite d'écritures par minute du Guard suit l'heure réelle).
  const tSeule = nid('t');
  env.DB.raw.prepare("INSERT INTO tribus (id, nom, cree_le, maj_le) VALUES (?, 'Solo', 1, 1)").run(tSeule);
  env.DB.raw.prepare("INSERT INTO tribu_membres (tribu_id, user_id, role, surnom, rejoint_le) VALUES (?, ?, 'createur', 'Léa', 1)").run(tSeule, await subDe('lea@example.com'));
  await lea.call('POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'faux' });
  // Lea exclue d'une tribu (tribu_exclus) et ancienne membre d'une tribu fermée par la modération (tribu_fermetures) :
  // posés en base (les parcours complets sont dans ob-api-tribus.test.mjs).
  const tAutre = nid('t');
  env.DB.raw.prepare("INSERT INTO tribus (id, nom, cree_le, maj_le) VALUES (?, 'Autre', 1, 1)").run(tAutre);
  env.DB.raw.prepare('INSERT INTO tribu_exclus (tribu_id, user_id, le) VALUES (?, ?, 1)').run(tAutre, lsub);
  env.DB.raw.prepare('INSERT INTO tribu_fermetures (tribu_id, user_id, le) VALUES (?, ?, ?)').run(nid('t'), lsub, Date.now());
  // Badge vérifié posé à la main : le journal garde le pseudo (jamais l'identifiant) jusqu'à l'effacement du compte.
  assert.equal((await decider(owner, 'verifier', 'Lea_surf')).status, 200);
  return { owner, lea, tom, q, qt, a, at, s, st, t, tSeule };
}

test('suppression du compte : aucune ligne de l’étape 2 ne garde l’identifiant ; tribu transmise, tribu seule effacée ; photos effacées', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const x = await remplir(w, env);
  const sub = await subDe('lea@example.com');
  assert.equal(compter(env, 'gardiens_spots', 'user_id = ?', sub), 1);
  for (const tb of TABLES_ETAPE2) assert.ok(compter(env, tb) > 0, `table ${tb} remplie par le banc d’essai`);
  // Export : tout ce qui est à Lea, sans identifiant de compte ni données des autres membres de la tribu.
  const exp = (await x.lea.call('GET', '/api/v1/account/export')).data.communaute;
  assert.equal(exp.questions.length, 1); assert.equal(exp.reponses.length, 1); assert.equal(exp.pepites.length, 2);
  assert.equal(exp.pepites[0].position.lat, VRAI.lat, 'sa propre position exacte, à elle');
  assert.equal(exp.demandesEnvoyees.length, 1); assert.equal(exp.demandesRecues.length, 1); assert.equal(exp.alertesLocales.length, 1);
  assert.equal(exp.tribus.length, 2); assert.ok(exp.mercisDonnes.length >= 2);
  const brut = JSON.stringify(exp);
  assert.ok(!brut.includes(sub) && !brut.includes(await subDe('tom@example.com')) && !brut.includes('Tom_kite'));
  assert.ok(!brut.includes('"Tom"') && !brut.includes('creme'), 'rien des autres membres de la tribu');
  assert.equal(r2.m.size, 3);
  // Effacer.
  assert.equal((await x.lea.call('DELETE', '/api/v1/account')).status, 200);
  for (const [tb, cols] of Object.entries(COLONNES_COMPTE))
    for (const c of cols) assert.equal(compter(env, tb, `${c} = ?`, sub), 0, `${tb}.${c}`);
  // Ce qui dépendait de ses contenus part aussi ; ce qui est aux autres reste.
  assert.equal(compter(env, 'reponses_questions', 'question_id = ?', x.q), 0, 'la réponse de Tom à sa question part avec elle');
  assert.equal(compter(env, 'questions_spots', 'id = ?', x.qt), 1);
  assert.equal(compter(env, 'secret_demandes', 'pepite_id = ?', x.s.id), 0);
  assert.equal(compter(env, 'pepites', 'id = ?', x.st.id), 1);
  assert.equal(compter(env, 'tribus', 'id = ?', x.tSeule), 0, 'tribu restée seule : effacée');
  const tom = (await x.tom.call('GET', `/api/v1/tribus/une?id=${x.t}`)).data.tribu;
  assert.deepEqual([tom.role, tom.membres.length, tom.spots.length, tom.dispos.length], ['createur', 1, 0, 0], 'rôle transmis ; le spot qu’elle avait ajouté, ses votes et ses dispos effacés');
  assert.equal(compter(env, 'tribu_votes', 'tribu_id = ?', x.t), 0);
  assert.deepEqual(tom.sac.map((o) => o.cle), ['creme']);
  assert.equal(r2.m.size, 1, 'sa photo effacée de R2, celle de Tom reste');
  assert.equal(compter(env, 'photos_a_effacer'), 0);
  assert.equal((await x.tom.call('GET', `/api/v1/pepites?spot=${SPOT}`)).data.gardien, null, 'le titre de Gardien est recalculé');
  const journal = JSON.stringify(env.DB.raw.prepare('SELECT * FROM journal_moderation').all());
  assert.ok(!journal.includes(sub));
  assert.ok(!journal.toLowerCase().includes('lea_surf'), 'le pseudo du badge « vérifié » part avec le compte');
  // Son « Je suis du coin » sur SPOT2 reste ouvert, SANS auteur, jusqu'à l'examen : les secrets du spot restent cachés.
  assert.equal(compter(env, 'alertes_locales', "user_id IS NULL AND cible_type = 'spot' AND cible_id = ? AND ouvert = 1", SPOT2), 1);
  assert.deepEqual((await x.owner.call('GET', `/api/v1/pepites?spot=${SPOT2}`)).data.secrets, []);
  assert.ok((await x.owner.call('GET', '/api/v1/moderation')).data.locaux.some((l) => l.cible === SPOT2), 'toujours dans la file du fondateur');
});

test('migration 0004 absente : services fermés (lectures vides, écritures 503) ; profil, retours et suppression du compte marchent', async () => {
  const w = createWorker(), env = await envOuvert();
  for (const t of ['tribu_exclus', 'tribu_fermetures', 'tribu_sac', 'tribu_dispos', 'tribu_votes', 'tribu_spots', 'tribu_invitations', 'pepite_tribus', 'tribu_membres', 'tribus', 'gardiens_spots',
    'signalements_contenus', 'alertes_locales', 'secret_demandes', 'pepite_mercis', 'pepite_photos', 'pepites', 'reponse_mercis'])
    env.DB.raw.exec(`DROP TABLE ${t}`);
  // 0004 refait aussi questions_spots / reponses_questions : on remet les tables de la 0003 telles qu'elles étaient.
  env.DB.raw.exec('DROP TABLE reponses_questions; DROP TABLE questions_spots;');
  env.DB.raw.exec(`CREATE TABLE questions_spots (id TEXT PRIMARY KEY, spot_id TEXT NOT NULL, user_id TEXT NOT NULL, retour_id TEXT, texte TEXT NOT NULL, etat TEXT NOT NULL DEFAULT 'attente', cree_le INTEGER NOT NULL);
    CREATE TABLE reponses_questions (id TEXT PRIMARY KEY, question_id TEXT NOT NULL, user_id TEXT NOT NULL, texte TEXT NOT NULL, etat TEXT NOT NULL DEFAULT 'attente', cree_le INTEGER NOT NULL);`);
  const lea = await membre(w, env, 'lea@example.com');
  await retour(lea);
  // Les routes /questions* sont retirées (GENS-CONTRAT.md § 7) : 404, avec ou sans la migration.
  assert.equal((await lea.call('GET', `/api/v1/questions?spot=${SPOT}`)).status, 404);
  assert.equal((await lea.call('POST', '/api/v1/questions', { id: nid('q'), spot: SPOT, texte: 'Parking ?' })).status, 404);
  assert.deepEqual((await lea.call('GET', `/api/v1/pepites?spot=${SPOT}`)).data.secrets, []);
  assert.equal((await lea.call('POST', '/api/v1/pepites', secret())).status, 503);
  assert.equal((await lea.call('GET', `/api/v1/pepites/position?id=${nid('g')}`)).status, 404);
  assert.deepEqual((await lea.call('GET', '/api/v1/tribus')).data, { ouvert: false, tribus: [], fermees: [] });
  assert.equal((await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Essai', surnom: 'Léa' })).status, 503);
  assert.equal((await lea.call('GET', `/api/v1/retours?spot=${SPOT}`)).data.synthese.retours, 1);
  assert.equal((await lea.call('GET', '/api/v1/account/export')).data.communaute, null);
  const owner = await membre(w, env, OWNER);
  assert.equal((await owner.call('GET', '/api/v1/moderation')).status, 200);
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'retours'), 0);
  await w.scheduled({}, env);
});

test('connecteur MCP : exclusion EXPLICITE de l’étape 2 (source lue) et aucun appel ne laisse fuir une pépite, un secret, une question ou une tribu', async () => {
  const src = readFileSync(join(serverDir, 'src', 'mcp.js'), 'utf8');
  for (const t of [...TABLES_ETAPE2, 'pepite_', 'tribu_', 'secret_demandes']) assert.ok(!src.includes(t), `mcp.js cite ${t}`);
  for (const f of ['pepites.js', 'tribus.js', 'questions.js', 'communaute', 'pepites-zone', 'tribus-lien']) assert.ok(!src.includes(f), `mcp.js importe ${f}`);
  const w = createWorker(), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2, MCP_OUVERT: '1' });
  await remplir(w, env);
  const post = async (method, params) => {
    const res = await w.fetch(new Request('http://localhost:8787/api/v1/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'cf-connecting-ip': '192.0.2.200' } }), env);
    return res.text();
  };
  const sorties = [await post('tools/list', {})];
  for (const [name, args] of [['search_spots', { country: 'France' }], ['get_spot', { spot: SPOT }], ['spot_reports', { spot: SPOT }], ['spot_reports', { spot: SPOT2 }]])
    sorties.push(await post('tools/call', { name, arguments: args }));
  const brut = sorties.join('\n');
  assert.match(brut, /Ocean Buddy/);
  for (const x of ['Pic caché', 'Gauche derrière', 'parking est-il payant', 'Gratuit avant 9 h', 'Portugal entre potes', 'Lea_surf', 'Tom_kite', 'gardien', 'pepite', 'secret', 'tribu', String(VRAI.lat), String(VRAI.lon)])
    assert.ok(!brut.toLowerCase().includes(x.toLowerCase()), `fuite dans le connecteur : ${x}`);
});

test('page de modération : sections de l’étape 2, textes posés par textContent (jamais innerHTML), lien de carte construit côté page', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const page = await owner.call('GET', '/api/v1/moderation/page');
  const html = typeof page.data === 'string' ? page.data : await page.res.clone().text().catch(() => '');
  const src = readFileSync(join(serverDir, 'src', 'retours-moderation-page.js'), 'utf8');
  for (const id of ['id="pepites"', 'id="locaux"', 'id="questions"', 'id="reponses"', 'id="sigcontenus"', 'id="pseudo"', 'id="verifier"', 'id="nonverifie"'])
    assert.ok(src.includes(id), id);
  const script = (await import('../server/ob-api/src/retours-moderation-page.js')).pageModeration();
  const js = (await script.text()).split(/<script nonce="[0-9a-f]+">/)[1].split('</script>')[0];
  assert.ok(!js.includes('innerHTML') && !js.includes('insertAdjacentHTML') && !js.includes('document.write'));
  new Function(js); // le script de la page se lit sans erreur de syntaxe
  assert.ok(src.includes('https://www.openstreetmap.org/?mlat='));
  for (const a of ['valider_pepite', 'refuser_pepite', 'garder_discret', 'lever_discret', 'classer_local', 'publier_question', 'refuser_question', 'publier_reponse', 'refuser_reponse', 'verifier', 'retirer_verifie'])
    assert.ok(src.includes(`"${a}"`), a);
  assert.ok(page.status === 200 || page.status === 404, 'page servie au fondateur (ou route absente)');
  void html;
});
