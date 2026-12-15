/* Worker ob-api : E. « Proposer un spot » (server/ob-api/PROPOSITIONS-CONTRAT.md).
   Les membres, noms de spots et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { envOuvert, membre, nid, compter, clock, devEnv, device, subDe, OWNER, DAY } from './communaute-helpers.mjs';

const ouvert = (extra = {}) => envOuvert({ PROPOSITIONS_OUVERTES: '1', ...extra });
// Loin de tout spot du catalogue : dans l'Atlas marocain (plus de 3 km de chaque spot, vérifié plus bas).
const LOIN = { lat: 31.123456, lon: -7.987654 };
const BASE = { nom: 'Plage des Essais', pays: 'Maroc', lieu: 'Région de Souss-Massa', activites: ['surf', 'bodyboard'], niveau: 'debutant',
  origine: 'jy_etais', description: 'Une petite baie abritée, des vagues douces à marée montante, un parking en terre.' };
const proposer = (d, extra = {}) => d.call('POST', '/api/v1/propositions', { id: nid('n'), ...BASE, ...extra });
const decider = (owner, action, cible, extra = {}) => owner.call('POST', '/api/v1/moderation', { action, cible, ...extra });
const miennes = async (d) => (await d.call('GET', '/api/v1/propositions/miennes')).data;

test('fermé par défaut : sans PROPOSITIONS_OUVERTES="1" (ou sans RETOURS_OUVERTS="1"), écritures 503, rien à lire', async () => {
  const w = createWorker();
  for (const extra of [{}, { PROPOSITIONS_OUVERTES: '0' }, { PROPOSITIONS_OUVERTES: 'oui' }, { PROPOSITIONS_OUVERTES: 'true' }, { PROPOSITIONS_OUVERTES: '1', RETOURS_OUVERTS: '0' }]) {
    const env = devEnv({ RETOURS_OUVERTS: '1', ...extra });
    const d = await membre(w, env, 'lea@example.com', { profil: env.RETOURS_OUVERTS === '1' });
    assert.equal((await d.call('GET', '/api/v1/propositions/etat')).data.ouvert, false);
    const p = await proposer(d);
    assert.deepEqual([p.status, p.data.error], [503, 'propositions_fermees'], JSON.stringify(extra));
    assert.equal(compter(env, 'propositions_spots'), 0);
  }
  const etat = (await device(w, await ouvert()).call('GET', '/api/v1/propositions/etat')).data;
  assert.deepEqual(etat, { ouvert: true, relecture: true, publique: false, ageMin: 15, nomMax: 80, paysMax: 60, lieuMax: 80, descriptionMin: 10, descriptionMax: 500,
    activites: ['surf', 'bodyboard', 'windsurf', 'kitesurf', 'plongee', 'snorkeling', 'baignade', 'kayak', 'paddle'], niveaux: ['debutant', 'intermediaire', 'expert'],
    origines: ['jy_etais', 'local', 'pro', 'lu'], decimales: 3, rayonProcheKm: 3, parJour: 3, enAttenteMax: 10 });
  // Les activités sont exactement celles du catalogue.
  const cat = readFileSync(new URL('../scripts/build-ai-catalog.cjs', import.meta.url), 'utf8').match(/allowedSports=new Set\(\[([^\]]+)\]\)/)[1];
  assert.deepEqual(JSON.parse(`[${cat.replace(/'/g, '"')}]`).sort(), [...etat.activites].sort());
  for (const f of ['wrangler.toml', 'wrangler.essai.toml'])
    assert.match(readFileSync(new URL(`../server/ob-api/${f}`, import.meta.url), 'utf8'), /^PROPOSITIONS_OUVERTES = "0"$/m, f);
  // Aucune lecture publique : ni liste, ni recherche.
  const anon = device(w, await ouvert(), { ip: '203.0.113.60' });
  for (const p of ['/api/v1/propositions', '/api/v1/propositions?pays=Maroc', '/api/v1/propositions/liste']) assert.equal((await anon.call('GET', p)).status, 404, p);
});

test('proposer : compte et profil exigés ; champs fermés ; position arrondie à 3 décimales ; renvoi sans doublon', async () => {
  const w = createWorker(), env = await ouvert();
  const anon = device(w, env, { ip: '203.0.113.61' });
  assert.equal((await proposer(anon)).status, 401);
  assert.deepEqual((await proposer(await membre(w, env, 'sans@example.com', { profil: false }))).data, { error: 'profil_requis' });
  const lea = await membre(w, env, 'lea@example.com');
  const corps = { id: nid('n'), ...BASE, position: LOIN, activites: ['bodyboard', 'surf'] };
  const r = await lea.call('POST', '/api/v1/propositions', corps);
  assert.deepEqual([r.status, r.data], [201, { id: corps.id, etat: 'attente', proche: null }]);
  const again = await lea.call('POST', '/api/v1/propositions', corps);
  assert.deepEqual([again.status, again.data], [200, { id: corps.id, etat: 'attente' }]);
  // Jamais une position plus précise que le millième de degré ; activités rangées dans l'ordre du contrat.
  const row = env.DB.raw.prepare('SELECT lat, lon, activites, etat FROM propositions_spots WHERE id = ?').get(corps.id);
  assert.deepEqual({ ...row }, { lat: 31.123, lon: -7.988, activites: '["surf","bodyboard"]', etat: 'attente' });
  assert.throws(() => env.DB.raw.prepare('UPDATE propositions_spots SET lat = 31.1234 WHERE id = ?').run(corps.id), /CHECK/);
  assert.throws(() => env.DB.raw.prepare('UPDATE propositions_spots SET lon = NULL WHERE id = ?').run(corps.id), /CHECK/);
  // Un autre compte ne reprend pas cet identifiant.
  const marco = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await marco.call('POST', '/api/v1/propositions', corps)).data, { error: 'deja_publie' });
  // Champs fermés.
  for (const m of [{ id: 'n_court' }, { id: nid('c') }, { activites: [] }, { activites: ['surf', 'surf'] }, { activites: ['ski'] }, { activites: 'surf' },
    { niveau: 'pro' }, { origine: null }, { origine: 'internet' }, { position: { lat: 91, lon: 0 } }, { position: { lat: 10, lon: -181 } },
    { position: { lat: '31', lon: 7 } }, { position: { lat: 31 } }, { position: [31, 7] }, { position: { lat: NaN, lon: 1 } }, { confirme: 'oui' }])
    assert.equal((await proposer(marco, m)).data.error, 'champ_invalide', JSON.stringify(m));
  // Textes : même filtre que les apports, avec le champ en cause.
  for (const [m, raison, champ] of [[{ nom: 'x' }, 'longueur', 'nom'], [{ nom: 'y'.repeat(81) }, 'longueur', 'nom'], [{ nom: undefined }, 'longueur', 'nom'],
    [{ pays: 'M' }, 'longueur', 'pays'], [{ lieu: 'z'.repeat(81) }, 'longueur', 'lieu'], [{ description: 'Trop court' .slice(0, 9) }, 'longueur', 'description'],
    [{ description: 'x'.repeat(501) }, 'longueur', 'description'], [{ description: 'Les horaires sont sur surfmaroc.com, regarde.' }, 'lien', 'description'],
    [{ description: 'Appelle le 06 12 34 56 78 pour la location.' }, 'telephone', 'description'], [{ description: 'Écris à guide@example.com pour y aller.' }, 'email', 'description'],
    [{ nom: 'Spot de @karim_surf' }, 'pseudo', 'nom'], [{ description: 'Le point exact : 31.1234, -7.9876, derrière la dune.' }, 'coordonnees', 'description']])
    assert.deepEqual((await proposer(marco, m)).data, { error: 'texte_refuse', raison, champ }, JSON.stringify(m));
  // Lieu et niveau facultatifs ; un lieu vide vaut « pas de lieu ».
  const sans = await proposer(marco, { nom: 'Crique du Phare', lieu: '  ', niveau: null });
  assert.equal(sans.status, 201, JSON.stringify(sans.data));
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT lieu, niveau, lat FROM propositions_spots WHERE id = ?').get(sans.data.id) }, { lieu: null, niveau: null, lat: null });
  assert.equal(compter(env, 'propositions_spots'), 2);
  assert.equal(compter(env, 'propositions_spots', "etat <> 'attente'"), 0);
});

test('doublon du même auteur (même nom normalisé, même pays) ; un autre membre peut proposer le même spot', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  assert.equal((await proposer(lea)).status, 201);
  assert.deepEqual((await proposer(lea, { nom: '  plage DES essais ', pays: 'maroc', description: 'Une autre description, avec assez de mots.' })).data, { error: 'deja_propose' });
  assert.equal((await proposer(lea, { pays: 'Mauritanie' })).status, 201);
  assert.equal((await proposer(tom)).status, 201);
  // Écriture que la normalisation viderait : comparée telle quelle, sans se confondre avec un autre nom.
  assert.equal((await proposer(tom, { nom: 'شاطئ الاختبار' })).status, 201);
  assert.equal((await proposer(tom, { nom: 'شاطئ آخر' })).status, 201);
  assert.deepEqual((await proposer(tom, { nom: 'شاطئ آخر' })).data, { error: 'deja_propose' });
});

test('proche d’un spot du catalogue : rien d’enregistré avant la confirmation, puis enregistré avec le rappel', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  // Contrôle du point « loin » : plus de 3 km de tout spot.
  const { distanceM } = await import('../server/ob-api/src/pepites-zone.js');
  assert.ok(Object.values(POSITIONS).every(([la, lo]) => distanceM(LOIN.lat, LOIN.lon, la, lo) > 3000));
  const [id, [la, lo, nom]] = Object.entries(POSITIONS).find(([, p]) => p[0] > 20 && p[0] < 40);
  const pres = { lat: la + 0.01, lon: lo }; // environ 1,1 km
  const corps = { id: nid('n'), ...BASE, nom: 'Mon spot à côté', position: pres };
  const r1 = await lea.call('POST', '/api/v1/propositions', corps);
  assert.deepEqual([r1.status, r1.data], [200, { enregistre: false, proche: { id, nom } }]);
  assert.equal(compter(env, 'propositions_spots'), 0);
  const r2 = await lea.call('POST', '/api/v1/propositions', { ...corps, confirme: true });
  assert.deepEqual([r2.status, r2.data], [201, { id: corps.id, etat: 'attente', proche: { id, nom } }]);
  // Même nom qu'un spot du catalogue, sans position : le même rappel.
  const r3 = await proposer(lea, { nom: nom.toUpperCase() });
  assert.deepEqual([r3.status, r3.data.proche?.id], [200, id]);
  // À plus de 3 km : enregistré directement.
  assert.equal((await proposer(lea, { nom: 'Loin de tout', position: LOIN })).status, 201);
});

test('limites : 3 par jour, 10 en attente par compte, file plafonnée (comptes restreints exclus), plafond du service', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  for (let i = 0; i < 3; i++) assert.equal((await proposer(lea, { nom: `Spot numéro ${i}` })).status, 201);
  assert.equal((await proposer(lea, { nom: 'Spot numéro 4' })).status, 429);
  // Dix en attente pour un même compte (posées directement en base, le compteur du jour étant en temps réel).
  const tom = await membre(w, env, 'tom@example.com'), sub = await subDe('tom@example.com');
  const ins = env.DB.raw.prepare(`INSERT INTO propositions_spots (id, user_id, nom, nom_norme, pays, pays_norme, activites, origine, description, etat, cree_le, maj_le)
    VALUES (?, ?, ?, ?, 'Maroc', 'maroc', '["surf"]', 'lu', 'Une description assez longue.', 'attente', 1, 1)`);
  for (let i = 0; i < 10; i++) ins.run(nid('n'), sub, `Attente ${i}`, `attente ${i}`);
  assert.deepEqual((await proposer(tom)).data, { error: 'propositions_en_attente' });
  // File pleine : 503 plutôt qu'une file qu'une seule personne ne peut pas relire ; un compte restreint n'y compte plus.
  const env2 = await ouvert({ PROPOSITIONS_FILE_MAX: '1' });
  const owner = await membre(w, env2, OWNER), abus = await membre(w, env2, 'abus@example.com');
  assert.equal((await proposer(abus)).status, 201);
  const b = await membre(w, env2, 'b@example.com');
  assert.deepEqual([(await proposer(b)).status, (await proposer(b)).data], [503, { error: 'file_pleine' }]);
  env2.DB.raw.prepare('UPDATE profils_publics SET restreint_le = 1 WHERE user_id = ?').run(await subDe('abus@example.com'));
  assert.equal((await proposer(b)).status, 201);
  const file = (await owner.call('GET', '/api/v1/moderation')).data.propositions;
  assert.deepEqual(file.map((x) => x.restreint), [false, true]);
  // Plafond du jour pour tout le service.
  const env3 = await ouvert({ PROPOSITIONS_BUDGET_JOUR: '1' });
  assert.equal((await proposer(await membre(w, env3, 'a@example.com'))).status, 201);
  assert.deepEqual((await proposer(await membre(w, env3, 'c@example.com'))).data, { error: 'propositions_pleines' });
});

test('mes propositions, retirer : seulement les siennes ; jamais d’identifiant de compte', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const a = (await proposer(lea, { position: LOIN })).data.id;
  const b = (await proposer(tom, { nom: 'Spot de Tom' })).data.id;
  const m = await miennes(lea);
  assert.equal(m.ouvert, true);
  assert.deepEqual(m.propositions.map((x) => x.id), [a]);
  assert.deepEqual(m.propositions[0], { id: a, nom: BASE.nom, pays: 'Maroc', lieu: BASE.lieu, position: { lat: 31.123, lon: -7.988 }, activites: ['surf', 'bodyboard'],
    niveau: 'debutant', origine: 'jy_etais', description: BASE.description, etat: 'attente', motif: null, creeLe: m.propositions[0].creeLe, decideLe: null });
  assert.match(m.propositions[0].creeLe, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(!JSON.stringify(m).includes(await subDe('lea@example.com')));
  assert.equal((await device(w, env, { ip: '203.0.113.62' }).call('GET', '/api/v1/propositions/miennes')).status, 401);
  // Retirer celle d'un autre : 404, comme si elle n'existait pas ; la sienne : retirée, plus relue.
  assert.deepEqual((await tom.call('POST', '/api/v1/propositions/retirer', { id: a })).data, { error: 'introuvable' });
  assert.equal((await tom.call('POST', '/api/v1/propositions/retirer', { id: 'n_x' })).status, 400);
  assert.equal((await device(w, env, { ip: '203.0.113.63' }).call('POST', '/api/v1/propositions/retirer', { id: a })).status, 401);
  assert.deepEqual((await lea.call('POST', '/api/v1/propositions/retirer', { id: a })).data, { ok: true, etat: 'retiree' });
  assert.deepEqual((await lea.call('POST', '/api/v1/propositions/retirer', { id: a })).data, { ok: true, etat: 'retiree' });
  assert.equal((await miennes(lea)).propositions[0].etat, 'retiree');
  assert.equal((await miennes(tom)).propositions[0].etat, 'attente');
  const owner = await membre(w, env, OWNER);
  assert.deepEqual((await owner.call('GET', '/api/v1/moderation')).data.propositions.map((x) => x.id), [b]);
  assert.deepEqual((await decider(owner, 'retenir_proposition', a)).data, { error: 'statut_bloque' });
});

test('relecture : retenir et refuser (motif obligatoire, liste courte), le fondateur seul ; l’auteur voit l’état et le motif', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const a = (await proposer(lea, { position: LOIN })).data.id;
  const b = (await proposer(lea, { nom: 'Crique interdite', description: 'Une crique dans une réserve naturelle, accès par le domaine privé.' })).data.id;
  const file = (await owner.call('GET', '/api/v1/moderation')).data;
  assert.deepEqual(file.propositions.map((x) => [x.id, x.nom, x.pays, x.position, x.activites, x.restreint, x.proche]),
    [[a, BASE.nom, 'Maroc', { lat: 31.123, lon: -7.988 }, ['surf', 'bodyboard'], false, null], [b, 'Crique interdite', 'Maroc', null, ['surf', 'bodyboard'], false, null]]);
  assert.ok(file.aModerer >= 2);
  const brut = JSON.stringify(file.propositions);
  assert.ok(!brut.includes('user_id') && !brut.includes(await subDe('lea@example.com')));
  // Un autre compte ne décide rien.
  assert.equal((await decider(lea, 'retenir_proposition', a)).status, 404);
  assert.equal((await decider(owner, 'retenir_proposition', nid('c'))).status, 400);
  assert.equal((await decider(owner, 'retenir_proposition', nid('n'))).status, 404);
  assert.equal((await decider(owner, 'retenir_proposition', a, { motif: 'autre' })).status, 400);
  assert.deepEqual((await decider(owner, 'refuser_proposition', b)).data, { error: 'motif_requis' });
  assert.deepEqual((await decider(owner, 'refuser_proposition', b, { motif: 'faux' })).data, { error: 'champ_invalide' });
  assert.deepEqual((await decider(owner, 'retenir_proposition', a)).data, { ok: true });
  assert.deepEqual((await decider(owner, 'refuser_proposition', b, { motif: 'lieu_interdit' })).data, { ok: true });
  const m = (await miennes(lea)).propositions;
  assert.deepEqual(m.map((x) => [x.id, x.etat, x.motif, /^\d{4}-\d{2}-\d{2}$/.test(x.decideLe)]), [[b, 'refusee', 'lieu_interdit', true], [a, 'retenue', null, true]]);
  assert.deepEqual((await owner.call('GET', '/api/v1/moderation')).data.propositions, []);
  assert.equal(compter(env, 'journal_moderation', "action IN ('retenir_proposition','refuser_proposition')"), 2);
  // Toujours rien de public : une proposition retenue n'apparaît nulle part sans compte.
  assert.equal((await device(w, env, { ip: '203.0.113.64' }).call('GET', '/api/v1/propositions')).status, 404);
  // Un refus doit dire pourquoi (contrainte de la base).
  assert.throws(() => env.DB.raw.prepare("UPDATE propositions_spots SET etat = 'refusee', motif = NULL WHERE id = ?").run(a), /CHECK/);
});

test('décision et retrait en même temps : une proposition retirée entre la lecture et l’écriture reste retirée (409)', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  for (const [action, extra] of [['retenir_proposition', {}], ['refuser_proposition', { motif: 'imprecis' }]]) {
    const id = (await proposer(lea, { nom: 'Spot ' + action })).data.id;
    // Le retrait arrive juste après la lecture de l'état par la décision.
    const prepare = env.DB.prepare;
    env.DB.prepare = (sql) => {
      const st = prepare(sql);
      if (!sql.startsWith('SELECT etat FROM propositions_spots WHERE id = ?1')) return st;
      return { ...st, bind: (...a) => { const b = st.bind(...a); return { ...b, first: async () => { const r = await b.first(); env.DB.raw.prepare("UPDATE propositions_spots SET etat = 'retiree' WHERE id = ?").run(id); return r; } }; } };
    };
    const r = await decider(owner, action, id, extra);
    env.DB.prepare = prepare;
    assert.deepEqual([r.status, r.data], [409, { error: 'statut_bloque' }], action);
    assert.equal(env.DB.raw.prepare('SELECT etat FROM propositions_spots WHERE id = ?').get(id).etat, 'retiree');
    assert.equal(compter(env, 'journal_moderation', 'cible = ?', id), 0, 'rien au journal');
  }
});

test('retirer : une proposition refusée ne se retire pas et son effacement n’est pas repoussé', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const id = (await proposer(lea)).data.id;
  assert.deepEqual((await decider(owner, 'refuser_proposition', id, { motif: 'hors_sujet' })).data, { ok: true });
  const avant = env.DB.raw.prepare('SELECT etat, maj_le FROM propositions_spots WHERE id = ?').get(id);
  c.t += 60_000;
  const r = await lea.call('POST', '/api/v1/propositions/retirer', { id });
  assert.deepEqual([r.status, r.data], [409, { error: 'statut_bloque' }]);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, maj_le FROM propositions_spots WHERE id = ?').get(id) }, { ...avant });
  // Une proposition retenue, elle, se retire.
  const b = (await proposer(lea, { nom: 'Autre spot' })).data.id;
  assert.deepEqual((await decider(owner, 'retenir_proposition', b)).data, { ok: true });
  assert.deepEqual((await lea.call('POST', '/api/v1/propositions/retirer', { id: b })).data, { ok: true, etat: 'retiree' });
});

test('relecture : restreindre l’auteur d’une proposition abusive (retrouvé par le serveur, jamais montré), puis lever', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const a = (await proposer(lea)).data.id;
  // Un membre ne restreint personne ; une autre action partagée sur une proposition est refusée ; faits exigés.
  assert.equal((await decider(lea, 'restreindre', a, { motif: 'pub', faits: 'Propositions publicitaires en série.' })).status, 404);
  assert.deepEqual((await decider(owner, 'masquer', a, { motif: 'pub' })).data, { error: 'champ_invalide' });
  assert.equal((await decider(owner, 'restreindre', nid('n'), { motif: 'pub', faits: 'Propositions publicitaires en série.' })).status, 404);
  assert.equal((await decider(owner, 'restreindre', a, { motif: 'autre' })).status, 400);
  const r = await decider(owner, 'restreindre', a, { motif: 'pub', faits: 'Propositions publicitaires en série.' });
  assert.deepEqual([r.status, r.data], [200, { ok: true }]);
  const sub = await subDe('lea@example.com');
  assert.ok(env.DB.raw.prepare('SELECT restreint_le FROM profils_publics WHERE user_id = ?').get(sub).restreint_le);
  assert.equal(env.DB.raw.prepare('SELECT restreint_le FROM profils_publics WHERE user_id = ?').get(await subDe('tom@example.com')).restreint_le, null);
  assert.equal(compter(env, 'journal_moderation', "cible = ? AND action = 'restreindre'", a), 1);
  // La file le dit, sans jamais l'identifiant ; l'auteur ne propose plus.
  const file = (await owner.call('GET', '/api/v1/moderation')).data.propositions;
  assert.equal(file.find((x) => x.id === a).restreint, true);
  assert.ok(!JSON.stringify(file).includes(sub));
  assert.deepEqual((await proposer(lea, { nom: 'Encore un spot' })).data, { error: 'compte_restreint' });
  assert.equal((await proposer(tom, { nom: 'Spot de Tom' })).status, 201);
  assert.deepEqual((await decider(owner, 'lever', a)).data, { ok: true });
  assert.equal(env.DB.raw.prepare('SELECT restreint_le FROM profils_publics WHERE user_id = ?').get(sub).restreint_le, null);
  const page = readFileSync(new URL('../server/ob-api/src/retours-moderation-page.js', import.meta.url), 'utf8');
  assert.match(page, /agir\("restreindre",x\.id,m\.value,f\)/);
  assert.match(page, /agir\("lever",x\.id,null,f\)/);
});

test('/propositions/retenues : le fondateur seul, JSON simple, aucune donnée sur l’auteur', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const a = (await proposer(lea, { position: LOIN })).data.id;
  const b = (await proposer(lea, { nom: 'Pas retenue' })).data.id;
  assert.equal((await decider(owner, 'retenir_proposition', a)).status, 200);
  assert.equal((await lea.call('GET', '/api/v1/propositions/retenues')).status, 404);
  assert.equal((await device(w, env, { ip: '203.0.113.65' }).call('GET', '/api/v1/propositions/retenues')).status, 401);
  const r = (await owner.call('GET', '/api/v1/propositions/retenues')).data;
  assert.deepEqual(r.propositions.map((x) => x.id), [a]);
  assert.deepEqual(Object.keys(r.propositions[0]).sort(), ['activites', 'description', 'id', 'lieu', 'niveau', 'nom', 'origine', 'pays', 'position', 'proche', 'retenueLe']);
  const brut = JSON.stringify(r);
  for (const x of ['Lea_surf', 'lea@example.com', await subDe('lea@example.com'), 'user_id', 'auteur', 'pseudo']) assert.ok(!brut.includes(x), x);
  assert.ok(!brut.includes(b));
});

test('export et suppression du compte ; la nuit refuse sans réponse après 60 jours et purge après 12 mois', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const a = (await proposer(lea, { position: LOIN })).data.id;
  const garde = (await proposer(tom, { nom: 'Retenue de Tom' })).data.id;
  const oubli = (await proposer(tom, { nom: 'Oubliée de Tom' })).data.id;
  const retiree = (await proposer(tom, { nom: 'Retirée de Tom' })).data.id;
  assert.equal((await decider(owner, 'retenir_proposition', garde)).status, 200);
  assert.equal((await tom.call('POST', '/api/v1/propositions/retirer', { id: retiree })).status, 200);
  const exp = (await lea.call('GET', '/api/v1/account/export')).data.communaute.propositions;
  assert.deepEqual(exp.map((x) => [x.id, x.etat, x.position]), [[a, 'attente', { lat: 31.123, lon: -7.988 }]]);
  assert.match(exp[0].creeLe, /^\d{4}-\d{2}-\d{2}T/);
  // Suppression du compte : ses propositions partent avec lui, celles des autres restent.
  const del = await lea.call('DELETE', '/api/v1/account');
  assert.equal(del.status, 200, JSON.stringify(del.data));
  assert.equal(compter(env, 'propositions_spots', 'id = ?', a), 0);
  assert.equal(compter(env, 'propositions_spots'), 3);
  // Nuit : 59 jours, rien ; 61 jours, refusée « sans_reponse ».
  c.t += 59 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'propositions_spots', "etat = 'attente'"), 1);
  c.t += 2 * DAY;
  await w.scheduled({}, env);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, motif FROM propositions_spots WHERE id = ?').get(oubli) }, { etat: 'refusee', motif: 'sans_reponse' });
  await tom.login('tom@example.com'); // les sessions ont expiré avec le saut d'horloge
  assert.deepEqual((await miennes(tom)).propositions.find((x) => x.id === oubli).motif, 'sans_reponse');
  // 12 mois plus tard : refusées et retirées effacées ; la retenue reste.
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.deepEqual(env.DB.raw.prepare('SELECT id, etat FROM propositions_spots').all().map((x) => [x.id, x.etat]), [[garde, 'retenue']]);
});

test('sans la migration 0008 : service fermé, le reste du serveur marche, la suppression du compte aussi', async () => {
  const w = createWorker(), env = await ouvert({ APPORTS_OUVERTS: '1' });
  env.DB.raw.exec('DROP TABLE propositions_spots');
  const lea = await membre(w, env, 'lea@example.com');
  assert.equal((await lea.call('GET', '/api/v1/propositions/etat')).data.ouvert, false);
  assert.equal((await proposer(lea)).status, 503);
  assert.deepEqual(await miennes(lea), { ouvert: false, propositions: [] });
  assert.equal((await lea.call('POST', '/api/v1/propositions/retirer', { id: nid('n') })).status, 503);
  assert.equal((await lea.call('POST', '/api/v1/apports', { id: nid('c'), spot: Object.keys(POSITIONS)[0], type: 'commentaire', langue: 'fr', texte: 'Un commentaire qui passe toujours.' })).status, 201); // langue : GENS-CONTRAT.md § 2.2
  assert.equal((await lea.call('GET', '/api/v1/account/export')).data.communaute.propositions, null);
  await w.scheduled({}, env); // la nuit ne casse pas
  const owner = await membre(w, env, OWNER);
  const file = (await owner.call('GET', '/api/v1/moderation')).data;
  assert.deepEqual([file.propositions, file.apports.length], [[], 1]);
  assert.equal((await decider(owner, 'retenir_proposition', nid('n'))).status, 404);
  assert.equal((await owner.call('GET', '/api/v1/propositions/retenues')).status, 404);
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
});

test('hors du connecteur des agents ; page du fondateur sans HTML venu d’un membre ; jamais publiée par une seule insertion', () => {
  const src = (f) => readFileSync(new URL(`../server/ob-api/src/${f}`, import.meta.url), 'utf8');
  assert.ok(!/propositions?_spots|propositions/.test(src('mcp.js')), 'src/mcp.js ne lit jamais les propositions');
  const p = src('propositions.js');
  assert.equal((p.match(/INSERT INTO propositions_spots/g) ?? []).length, 1);
  assert.match(p, /'attente', \?14, \?14\)/);
  assert.ok(!/\bIA\b|intelligence artificielle/.test(p));
  assert.ok(!/catalog\.json['"]|writeFile|data\/catalog/.test(p.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'jamais d’écriture dans le catalogue');
  const page = src('retours-moderation-page.js').replace(/^\/\/.*$/gm, '');
  assert.match(page, /liste\("propositions"/);
  assert.match(page, /agir\("retenir_proposition",x\.id\)/);
  assert.match(page, /agir\("refuser_proposition",x\.id,mp\.value\)/);
  assert.ok(!/innerHTML/.test(page), 'la page n’écrit jamais de HTML à partir des données');
});
