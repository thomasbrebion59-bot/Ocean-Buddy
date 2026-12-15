/* Worker ob-api : règlement européen sur les services numériques (DSA) côté serveur, migration 0006, src/motifs.js.
   - art. 17 : exposé des motifs de chaque décision (récit, conseil, question, réponse, pépite, tribu, restriction, gardien) ;
   - art. 16 : accusé de réception d'un signalement fait avec un compte, puis décision ; motif « illegal » (explication + bonne foi) ;
   - purges : demandes d'accès aux secrets 30 jours après expiration, identity_deletions après 20 échecs (alerte à Thomas).
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createWorker } from '../server/ob-api/src/index.js';
import { construireExpose, tablesMotifs } from '../server/ob-api/src/motifs.js';
import { jpegAvecExif } from './retours-fixtures.mjs';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import SPOTS from '../server/ob-api/src/spots-retours.js';
import { envOuvert, membre, retour, vieillirRetours, nid, compter, subDe, clock, devEnv, device, envoyer, fakeR2, SPOT, SPOT2, OWNER, DAY } from './communaute-helpers.mjs';

const decider = (owner, action, cible, extra = {}) => owner.call('POST', '/api/v1/moderation', { action, cible, ...extra });
const decisions = async (d) => (await d.call('GET', '/api/v1/decisions')).data;
const suivis = async (d) => (await d.call('GET', '/api/v1/signalements')).data.signalements;
const ILLEGAL = { motif: 'illegal', explication: 'Ce récit donne le code d’accès d’une propriété privée fermée au public.', bonneFoi: true };
const CINQ = ['decision', 'faits', 'automatisation', 'regle', 'recours'];
// Les routes /questions* sont retirées (GENS-CONTRAT.md § 7, lot d) ; leurs tables gelées gardent leur modération, leur tâche
// de nuit et leurs exposés : une question gelée est posée directement en base pour les vérifier.
async function questionGelee(env, email, { spot = SPOT, etat = 'attente', cree = Date.UTC(2026, 11, 8, 9) } = {}) {
  const id = nid('q');
  env.DB.raw.prepare(`INSERT INTO questions_spots (id, spot_id, user_id, texte, texte_norme, signe, etat, cree_le, maj_le)
    VALUES (?, ?, ?, 'Le parking est-il payant en juillet ?', 'le parking est il payant en juillet', 0, ?, ?, ?)`).run(id, spot, await subDe(email), etat, cree, cree);
  return { id };
}
// Une question sur le modèle commun des apports (§ 7), publiée : ses signalements et décisions sont ceux des apports.
async function questionApport(owner, d, texte = 'Le parking est-il payant en juillet ?') {
  const r = await d.call('POST', '/api/v1/apports', { id: nid('c'), type: 'question', spot: SPOT, langue: 'fr', texte });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal((await decider(owner, 'publier_apport', r.data.id)).status, 200);
  return r.data.id;
}

function verifierExpose(e, { decision, automatique = 'aucune' }) {
  for (const k of CINQ) assert.ok(e[k], `élément ${k}`);
  assert.equal(e.decision.code, decision);
  assert.ok(e.decision.texte.length > 10 && e.decision.portee.length > 10, 'ce qui est décidé et sa portée');
  assert.ok(e.faits.length > 10, 'faits et circonstances');
  assert.equal(e.automatisation.code, automatique);
  assert.ok(e.regle.texte.length > 10 && /community-rules\.html#/.test(e.regle.lien), 'règle en cause');
  assert.match(e.recours.texte, /6 mois/); assert.equal(e.recours.contact, 'oceanbuddy.contact@gmail.com'); assert.equal(e.recours.juge, true);
}

test('motif « illegal » : compte, explication (10 à 1 000 caractères) et case de bonne foi obligatoires ; accusé de réception immédiat', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const r = await retour(lea);
  const anon = device(w, env, { ip: '203.0.113.90' });
  const sig = (d, extra) => d.call('POST', '/api/v1/retours/signaler', { retour: r, ...extra });
  assert.deepEqual((await sig(anon, ILLEGAL)).data, { error: 'compte_requis' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', explication: 'court', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', explication: 'x'.repeat(1001), bonneFoi: true })).data, { error: 'explication_trop_longue' });
  assert.deepEqual((await sig(tom, { ...ILLEGAL, bonneFoi: 'oui' })).data, { error: 'bonne_foi_requise' });
  assert.deepEqual((await sig(tom, { ...ILLEGAL, bonneFoi: undefined })).data, { error: 'bonne_foi_requise' });
  assert.equal(compter(env, 'retour_signalements'), 0, 'rien enregistré avant que tout soit valide');
  const ok = await sig(tom, ILLEGAL);
  assert.equal(ok.status, 202);
  const a = ok.data.accuse;
  assert.match(a.id, /^s_[0-9a-f]{24}$/);
  assert.deepEqual([a.etat, a.motif, a.cible.type, a.cible.id], ['en_examen', 'illegal', 'retour', r]);
  assert.ok(Date.parse(a.recuLe) > 0 && /bien reçu/.test(a.texte));
  const row = env.DB.raw.prepare('SELECT explication, bonne_foi_le, avec_compte FROM retour_signalements WHERE retour_id = ?').get(r);
  assert.equal(row.explication, ILLEGAL.explication); assert.ok(row.bonne_foi_le > 0); assert.equal(row.avec_compte, 1);
  // Même accusé si le membre renvoie (aucun doublon) ; un signalement sans compte n'a pas d'accusé (aucun moyen de répondre).
  assert.equal((await sig(tom, ILLEGAL)).data.accuse.id, a.id);
  assert.deepEqual((await sig(anon, { motif: 'faux' })).data, { ok: true });
  // Le fondateur voit l'explication et la bonne foi, en tête de liste.
  const owner = await membre(w, env, OWNER);
  const s = (await owner.call('GET', '/api/v1/moderation')).data.signalements[0];
  assert.deepEqual([s.motif, s.explication, s.bonneFoi], ['illegal', ILLEGAL.explication, true]);
  // Pépite, question, tribu : même motif, mêmes règles.
  const t = (await tom.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Bretagne', surnom: 'Tom' })).data.tribu.id;
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'illegal', bonneFoi: true })).data, { error: 'explication_requise' });
  const st = await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t, ...ILLEGAL });
  assert.equal(st.status, 202); assert.equal(st.data.accuse.cible.type, 'tribu');
  assert.equal(compter(env, 'signalements_contenus', "motif = 'illegal' AND explication IS NOT NULL AND bonne_foi_le IS NOT NULL"), 1);
});

test('récit : signalement → masquage par Thomas → exposé complet à l’auteur, décision aux signaleurs, rien pour les autres', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const r = await retour(lea);
  const a = (await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'insulte' })).data.accuse;
  assert.equal((await suivis(tom))[0].etat, 'en_examen');
  assert.equal((await suivis(tom))[0].expose, null);
  const FAITS = 'Le conseil traite les autres surfeurs de « touristes à virer », ce qui vise des personnes.';
  assert.equal((await decider(owner, 'masquer', r, { motif: 'insulte', faits: FAITS })).status, 200);
  const d = await decisions(lea);
  assert.equal(d.decisions.length, 1); assert.equal(d.nonLues, 1);
  const x = d.decisions[0];
  assert.deepEqual([x.decision, x.motif, x.automatique, x.cible.type, x.cible.id, x.cible.spot, x.lu], ['masquage', 'insulte', 'aucune', 'retour', r, SPOT, false]);
  verifierExpose(x.expose, { decision: 'masquage' });
  assert.equal(x.expose.faits, FAITS, 'les faits écrits par Thomas');
  assert.equal(x.expose.regle.code, 'insulte'); assert.match(x.expose.regle.lien, /#interdit$/);
  // Le signaleur : décision et voies de recours ; jamais l'auteur.
  const s = (await suivis(tom))[0];
  assert.deepEqual([s.id, s.etat, s.decision], [a.id, 'decide', 'retire']);
  for (const k of CINQ) assert.ok(s.expose[k], k);
  // Aucune fuite : ni les autres membres, ni le signaleur, ni sans compte ; aucun identifiant de compte dans les réponses.
  assert.deepEqual(await decisions(ana), { decisions: [], nonLues: 0 });
  assert.deepEqual((await decisions(tom)).decisions, []);
  assert.equal((await device(w, env, { ip: '203.0.113.91' }).call('GET', '/api/v1/decisions')).status, 401);
  const tout = JSON.stringify([await decisions(lea), await suivis(tom)]);
  for (const e of ['lea@example.com', 'tom@example.com']) assert.ok(!tout.includes(await subDe(e)) && !tout.includes(e));
  // Lu : seulement ses propres exposés.
  assert.equal((await tom.call('POST', '/api/v1/decisions/lues', { ids: [x.id] })).data.nonLues, 0);
  assert.equal((await decisions(lea)).nonLues, 1, 'un autre membre ne marque rien');
  assert.deepEqual((await lea.call('POST', '/api/v1/decisions/lues', { ids: ['pas-un-id'] })).data, { error: 'champ_invalide' });
  assert.equal((await lea.call('POST', '/api/v1/decisions/lues', { ids: [x.id] })).data.nonLues, 0);
  assert.equal((await decisions(lea)).decisions[0].lu, true);
  // Rétablir : exposé du rétablissement ; un « faits » trop long est refusé.
  assert.deepEqual((await decider(owner, 'retablir', r, { faits: 'x'.repeat(501) })).data, { error: 'champ_invalide' });
  assert.equal((await decider(owner, 'retablir', r)).status, 200);
  assert.equal((await decisions(lea)).decisions[0].decision, 'retablissement');
  // Export et suppression du compte.
  const ex = (await lea.call('GET', '/api/v1/account/export')).data;
  assert.equal(ex.moderation.decisions.length, 2);
  assert.equal((await tom.call('GET', '/api/v1/account/export')).data.moderation.signalementsSuivis.length, 1);
  assert.equal((await lea.login('lea@example.com')).status, 200);
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'decisions_motifs', 'user_id = ?', await subDe('lea@example.com')), 0);
});

test('décisions automatiques : 3 signalements masquent (exposé « automatique »), conseil dangereux, refus pour délai la nuit', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com');
  const fans = [];
  for (let i = 0; i < 3; i++) fans.push(await membre(w, env, `f${i}@example.com`));
  const r = await retour(lea);
  for (const f of fans) assert.equal((await f.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'faux' })).status, 202);
  const x = (await decisions(lea)).decisions[0];
  assert.deepEqual([x.decision, x.automatique, x.motif], ['mise_en_retrait', 'decision', 'signalements']);
  verifierExpose(x.expose, { decision: 'mise_en_retrait', automatique: 'decision' });
  assert.match(x.expose.faits, /3 membres/); assert.match(x.expose.recours.texte, /réexamine/);
  // Spot noté 3 ou 4 sur 4 : un seul signalement « danger » met le conseil écrit en retrait.
  const RUDE = Object.keys(SPOTS).find((k) => SPOTS[k] >= 3);
  const r2 = await retour(lea, RUDE, '2026-12-07', { conseil: 'Bien regarder la marée avant d’entrer, le courant tire vers la digue.' });
  assert.equal((await fans[0].call('POST', '/api/v1/retours/signaler', { retour: r2, motif: 'danger' })).status, 202);
  const xc = (await decisions(lea)).decisions.find((y) => y.cible.type === 'conseil');
  assert.deepEqual([xc.decision, xc.automatique, xc.motif, xc.cible.id, xc.expose.regle.code], ['mise_en_retrait', 'decision', 'danger', r2, 'danger_spot']);
  verifierExpose(xc.expose, { decision: 'mise_en_retrait', automatique: 'decision' });
  // Question gelée en attente depuis plus de 7 jours : refusée la nuit, avec son exposé (tâche de nuit des tables gelées).
  const q = await questionGelee(env, 'lea@example.com', { cree: c.t });
  c.t += 8 * DAY;
  await w.scheduled({}, env);
  await lea.login('lea@example.com'); // la session de l'essai a expiré pendant ces 8 jours
  const dq = (await decisions(lea)).decisions.find((y) => y.cible.type === 'question');
  assert.deepEqual([dq.decision, dq.motif, dq.automatique, dq.cible.id, dq.cible.spot], ['refus', 'delai', 'decision', q.id, SPOT]);
  verifierExpose(dq.expose, { decision: 'refus', automatique: 'decision' });
  await w.scheduled({}, env);
  assert.equal((await decisions(lea)).decisions.filter((y) => y.cible.type === 'question').length, 1, 'pas de second exposé la nuit suivante');
});

test('pépite : refus et restriction du compte → exposés ; le gardien perd son titre avec un exposé', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await envOuvert({ RETOURS_PHOTOS: r2 });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const r = await retour(lea, SPOT, '2026-12-07', { signe: true });
  const fans = [];
  for (let i = 0; i < 5; i++) fans.push(await membre(w, env, `g${i}@example.com`));
  for (const f of fans) assert.equal((await f.call('POST', '/api/v1/retours/merci', { retour: r })).status, 200);
  assert.equal(compter(env, 'gardiens_spots', 'user_id = ?', await subDe('lea@example.com')), 1);
  // Pépite déposée, photo envoyée, refusée par Thomas.
  const [la, lo] = POSITIONS[SPOT];
  const b = { id: nid('g'), spot: SPOT, type: 'pepite', categorie: 'manger', texte: 'Crêpes au comptoir, ouvert tôt.', position: { lat: la + 0.01, lon: lo + 0.01 },
    visibilite: 'public', tribus: [], signe: false, photo: { type: 'image/jpeg', octets: 300 } };
  const p = await lea.call('POST', '/api/v1/pepites', b);
  assert.equal(p.status, 201, JSON.stringify(p.data));
  assert.equal((await envoyer(w, env, lea, p.data.photo.envoi, jpegAvecExif())).status, 200);
  assert.equal((await decider(owner, 'refuser_pepite', b.id, { motif: 'zone_sensible' })).status, 200);
  const dp = (await decisions(lea)).decisions[0];
  assert.deepEqual([dp.decision, dp.cible.type, dp.motif], ['refus', 'pepite', 'zone_sensible']);
  verifierExpose(dp.expose, { decision: 'refus' });
  // Restriction : exposé de la restriction ET de la perte du titre de gardien (une seule fois).
  assert.equal((await decider(owner, 'restreindre', r, { motif: 'danger', faits: 'Trois conseils refusés pour la même règle en trois mois.' })).status, 200);
  assert.equal((await decider(owner, 'restreindre', r, { motif: 'danger' })).status, 200);
  const d = (await decisions(lea)).decisions;
  const re = d.filter((y) => y.decision === 'restriction'), pg = d.filter((y) => y.decision === 'perte_gardien');
  assert.equal(re.length, 1); assert.equal(pg.length, 1);
  verifierExpose(re[0].expose, { decision: 'restriction' }); assert.match(re[0].expose.regle.lien, /#suspension$/);
  verifierExpose(pg[0].expose, { decision: 'perte_gardien' });
  assert.ok(pg[0].expose.decision.texte.includes(SPOT)); assert.match(pg[0].expose.regle.lien, /#badges$/);
  assert.equal(compter(env, 'gardiens_spots', 'user_id = ?', await subDe('lea@example.com')), 0);
  assert.equal((await decider(owner, 'lever', r)).status, 200);
  assert.equal((await decisions(lea)).decisions[0].decision, 'levee_restriction');
});

test('question refusée par Thomas et tribu fermée : exposé à l’auteur et à chaque membre, décision au signaleur', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const q = await questionGelee(env, 'lea@example.com');
  assert.equal((await decider(owner, 'refuser_question', q.id, { motif: 'hors_sujet' })).status, 200);
  const dq = (await decisions(lea)).decisions[0];
  assert.deepEqual([dq.decision, dq.cible.type, dq.cible.spot, dq.motif], ['refus', 'question', SPOT, 'hors_sujet']);
  verifierExpose(dq.expose, { decision: 'refus' });
  // Tribu : Léa crée, Tom rejoint puis signale ; Thomas ferme la tribu.
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal', surnom: 'Léa' })).data.tribu.id;
  const jeton = (await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, places: 2 })).data.lien.split('#i=')[1];
  assert.equal((await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Tom' })).status, 200);
  assert.equal((await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'insulte' })).data.accuse.etat, 'en_examen');
  assert.equal((await decider(owner, 'masquer', t, { motif: 'insulte' })).status, 200);
  for (const d of [lea, tom]) {
    const x = (await decisions(d)).decisions.find((y) => y.decision === 'tribu_fermee');
    assert.ok(x, 'chaque membre reçoit l’exposé'); verifierExpose(x.expose, { decision: 'tribu_fermee' });
  }
  assert.equal((await suivis(tom))[0].decision, 'retire');
});

test('signalement dont le contenu disparaît : « contenu_retire » la nuit ; exposés et suivis effacés après 12 mois', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const r = await retour(lea);
  await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'pub' });
  assert.deepEqual((await lea.call('POST', '/api/v1/retours/retirer', { id: r })).data, { ok: true });
  await w.scheduled({}, env);
  const s = (await suivis(tom))[0];
  assert.deepEqual([s.etat, s.decision], ['decide', 'contenu_retire']);
  for (const k of CINQ) assert.ok(s.expose[k], k);
  env.DB.raw.prepare("INSERT INTO decisions_motifs (id, user_id, cible_type, decision, automatique, expose, cree_le) VALUES ('m_000000000000000000000001', ?, 'compte', 'restriction', 'aucune', '{}', ?)")
    .run(await subDe('lea@example.com'), c.t);
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'signalements_suivi'), 0); assert.equal(compter(env, 'decisions_motifs'), 0);
});

test('demandes d’accès aux secrets : effacées 30 jours après leur expiration, pas avant', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com');
  const sub = await subDe('lea@example.com');
  const db = env.DB.raw;
  const [la, lo] = POSITIONS[SPOT];
  db.prepare(`INSERT INTO pepites (id, spot_id, user_id, type, ambiance, activite, niveau_min, texte, texte_norme, lat, lon, distance_km, zone_lat, zone_lon, zone_rayon, visibilite, statut, cree_le, maj_le)
    VALUES ('g_secret00000000000001', ?, ?, 'secret', 'calme', 'surf', 'debutant', 'Petit pic', 'petit pic', ?, ?, 1, ?, ?, 4000, 'public', 'publiee', ?, ?)`).run(SPOT, sub, la, lo, la, lo, c.t, c.t);
  const tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com'), bob = await membre(w, env, 'bob@example.com');
  const dem = (id, u, etat, decide) => db.prepare("INSERT INTO secret_demandes (id, pepite_id, user_id, etat, cree_le, decide_le) VALUES (?, 'g_secret00000000000001', ?, ?, ?, ?)").run(id, u, etat, c.t - 90 * DAY, decide);
  dem('d_vieille0000000000001', await subDe('tom@example.com'), 'expiree', c.t - 31 * DAY);
  dem('d_recente000000000001', await subDe('ana@example.com'), 'expiree', c.t - 29 * DAY);
  dem('d_attente000000000001', await subDe('bob@example.com'), 'attente', null); // expire cette nuit : garde ses 30 jours
  void tom; void ana; void bob; void lea;
  await w.scheduled({}, env);
  const reste = db.prepare('SELECT id, etat FROM secret_demandes ORDER BY id').all().map((r) => `${r.id}:${r.etat}`);
  assert.deepEqual(reste, ['d_attente000000000001:expiree', 'd_recente000000000001:expiree']);
  c.t += 31 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'secret_demandes'), 0);
});

function mailBinding({ fail = false } = {}) {
  const sent = [];
  return { sent, async send(m) { if (fail) throw new Error('refus'); sent.push(m); return { messageId: 'x' }; } };
}
test('identity_deletions : après 20 échecs, UNE alerte à Thomas (sans identifiant), la ligne reste jusqu’à sa suppression à la main ; 150 lignes sans erreur', async () => {
  const base = (await import('../server/ob-api/src/identity.js')).devIdentity();
  const w = createWorker({ devIdp: { ...base, async deleteUser() { throw new Error('supabase indisponible'); } } });
  const ID = '11111111-2222-4333-8444-555555555555', ID2 = '66666666-2222-4333-8444-555555555555';
  const mailVars = { AVIS_DESTINATAIRE: 'oceanbuddy.contact@gmail.com', AVIS_EXPEDITEUR: 'avis@oceanbuddy.app' };
  // Sans canal d'e-mail : la ligne reste (attempts à 20), plus aucun essai chez Supabase, rien n'est marqué.
  const sans = devEnv(mailVars);
  sans.DB.raw.prepare('INSERT INTO identity_deletions (user_id, created_at, attempts) VALUES (?, 1, 19)').run(ID);
  await w.scheduled({}, sans);
  assert.equal(sans.DB.raw.prepare('SELECT attempts FROM identity_deletions').get().attempts, 20);
  await w.scheduled({}, sans);
  const l = sans.DB.raw.prepare('SELECT attempts, alerte_le FROM identity_deletions').get();
  assert.deepEqual([l.attempts, l.alerte_le], [20, null], 'plus d’essai au-delà de 20, alerte à refaire');
  // Envoi qui échoue : rien n'est marqué non plus.
  const ko = devEnv({ ...mailVars, AVIS_MAIL: mailBinding({ fail: true }) });
  ko.DB.raw.prepare('INSERT INTO identity_deletions (user_id, created_at, attempts) VALUES (?, 1, 20)').run(ID);
  await w.scheduled({}, ko);
  assert.equal(compter(ko, 'identity_deletions', 'alerte_le IS NULL'), 1);
  // Avec un canal : 150 lignes abandonnées (plus que la limite de 100 paramètres de D1) = un seul e-mail, le nombre seulement ;
  // toutes les lignes restent, marquées ; aucun nouvel e-mail ensuite.
  const mail = mailBinding(), env = await envOuvert({ ...mailVars, AVIS_MAIL: mail });
  const ins = env.DB.raw.prepare('INSERT INTO identity_deletions (user_id, created_at, attempts) VALUES (?, ?, 20)');
  for (let i = 0; i < 149; i++) ins.run(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, 1 + i);
  env.DB.raw.prepare('INSERT INTO identity_deletions (user_id, created_at, attempts) VALUES (?, 0, 19)').run(ID);
  env.DB.raw.prepare('INSERT INTO identity_deletions (user_id, created_at, attempts) VALUES (?, 1, 3)').run(ID2);
  await w.scheduled({}, env);
  assert.equal(mail.sent.length, 1);
  const m = mail.sent[0];
  assert.match(m.subject, /150 identités à supprimer/);
  const txt = JSON.stringify(m);
  assert.ok(!txt.includes(ID) && !txt.includes('00000000-0000') && !/table accounts/.test(txt), 'aucun identifiant, aucune consigne « absents de accounts »');
  assert.match(txt, /moderation\/page/);
  assert.equal(compter(env, 'identity_deletions'), 151);
  assert.equal(compter(env, 'identity_deletions', 'alerte_le IS NOT NULL'), 150);
  await w.scheduled({}, env);
  assert.equal(mail.sent.length, 1, 'une seule alerte par ligne');
  // La page de Thomas liste les identifiants ; il confirme chaque suppression faite à la main.
  const owner = await membre(w, env, OWNER);
  const f = (await owner.call('GET', '/api/v1/moderation')).data.identites;
  assert.equal(f.length, 151);
  assert.deepEqual([f[0].id, f[0].abandonnee, f.find((x) => x.id === ID2).abandonnee], [ID, true, false]);
  assert.equal((await decider(owner, 'identite_supprimee', ID)).status, 200);
  assert.equal((await decider(owner, 'identite_supprimee', ID)).status, 404);
  assert.equal(compter(env, 'identity_deletions', 'user_id = ?', ID), 0);
  const lea = await membre(w, env, 'lea@example.com');
  assert.equal((await decider(lea, 'identite_supprimee', ID2)).status, 404, 'réservé au fondateur');
  assert.equal(compter(env, 'identity_deletions', 'user_id = ?', ID2), 1);
});

test('sans la migration 0006 : rien ne casse, motif « illegal » refusé, routes vides ; exposé pur sans identifiant', async () => {
  const w = createWorker(), env = await envOuvert();
  const db = env.DB.raw;
  // Schéma réel d'avant 0006 : tables de 0003 et 0004 recréées telles quelles, colonne alerte_le retirée.
  const mig = (f) => readFileSync(new URL(`../server/ob-api/migrations/${f}`, import.meta.url), 'utf8');
  const def = (sql, t) => sql.match(new RegExp(`CREATE TABLE ${t} \\([\\s\\S]*?\\) WITHOUT ROWID;`))[0];
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec(`DROP TABLE decisions_motifs; DROP TABLE signalements_suivi; DROP TABLE retour_signalements; DROP TABLE signalements_contenus;
    ${def(mig('0003_retours.sql'), 'retour_signalements')} ${def(mig('0004_tribu.sql'), 'signalements_contenus')}
    ALTER TABLE identity_deletions DROP COLUMN alerte_le;`);
  db.exec('PRAGMA foreign_keys = ON');
  assert.match(db.prepare("SELECT sql FROM sqlite_master WHERE name = 'retour_signalements'").get().sql, /'pub','autre'\)/);
  assert.equal(await tablesMotifs(env.DB), false);
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const r = await retour(lea);
  assert.deepEqual((await tom.call('POST', '/api/v1/retours/signaler', { retour: r, ...ILLEGAL })).data, { error: 'champ_invalide' });
  assert.deepEqual((await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'faux' })).data, { ok: true });
  assert.equal((await decider(owner, 'masquer', r, { motif: 'faux' })).status, 200);
  assert.equal((await decider(owner, 'restreindre', r)).status, 200, 'sans 0006, aucun exposé : les faits ne sont pas exigés');
  assert.deepEqual(await decisions(lea), { decisions: [], nonLues: 0 });
  assert.deepEqual(await suivis(tom), []);
  // Questions gelées : un signalement ordinaire (posé en base, les routes /questions* sont retirées) ; export et suppression du
  // compte sans erreur. Sans 0006, les apports (et donc les questions du § 7) restent fermés.
  const q = await questionGelee(env, 'lea@example.com', { etat: 'visible' });
  env.DB.raw.prepare("INSERT INTO signalements_contenus (cible_type, cible_id, auteur, avec_compte, motif, cree_le) VALUES ('question', ?, ?, 1, 'pub', 1)")
    .run(q.id, await subDe('tom@example.com'));
  const ex = (await tom.call('GET', '/api/v1/account/export'));
  assert.equal(ex.status, 200); assert.equal(ex.data.moderation, null); assert.equal(ex.data.communaute.signalements[0].explication, null);
  assert.equal((await owner.call('GET', '/api/v1/moderation')).status, 200);
  await w.scheduled({}, env);
  assert.equal((await tom.login('tom@example.com')).status, 200);
  assert.equal((await tom.call('DELETE', '/api/v1/account')).status, 200);
  const e = construireExpose({ decision: 'refus', type: 'question', motif: 'pub', spot: SPOT2 });
  for (const k of CINQ) assert.ok(e[k], k);
  assert.equal(e.regle.code, 'pub');
  void vieillirRetours;
});

test('« illegal » après un premier signalement de la même personne : enregistré et rouvert, jamais perdu ; suivi remis en examen', async () => {
  const w = createWorker(), env = await envOuvert({ APPORTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const r = await retour(lea);
  const a = (await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'faux' })).data.accuse;
  const b = (await tom.call('POST', '/api/v1/retours/signaler', { retour: r, ...ILLEGAL })).data.accuse;
  assert.deepEqual([b.id, b.motif, b.etat], [a.id, 'illegal', 'en_examen'], 'même suivi, motif mis à jour');
  const row = env.DB.raw.prepare('SELECT motif, explication, bonne_foi_le, ouvert FROM retour_signalements WHERE retour_id = ?').get(r);
  assert.deepEqual([row.motif, row.explication, row.ouvert], ['illegal', ILLEGAL.explication, 1]); assert.ok(row.bonne_foi_le > 0);
  assert.equal((await owner.call('GET', '/api/v1/moderation')).data.signalements[0].explication, ILLEGAL.explication);
  // Classé, puis signalé de nouveau pour « illegal » : rouvert, le suivi repasse en examen.
  assert.equal((await decider(owner, 'classer_signalements', r)).status, 200);
  assert.equal((await suivis(tom))[0].decision, 'maintenu');
  // Un signalement ordinaire refait après la décision : aucun nouveau suivi « en examen » pour rien.
  assert.equal((await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'pub' })).data.accuse.etat, 'decide');
  const c = (await tom.call('POST', '/api/v1/retours/signaler', { retour: r, ...ILLEGAL })).data.accuse;
  assert.deepEqual([c.id, c.etat], [a.id, 'en_examen']);
  assert.equal(compter(env, 'retour_signalements', 'ouvert = 1'), 1);
  assert.equal(compter(env, 'signalements_suivi'), 1);
  // Même chose pour une question (modèle commun des apports, § 7).
  const ana = await membre(w, env, 'ana@example.com');
  const q = await questionApport(owner, ana);
  await tom.call('POST', '/api/v1/apports/signaler', { apport: q, motif: 'faux' });
  assert.equal((await tom.call('POST', '/api/v1/apports/signaler', { apport: q, ...ILLEGAL })).data.accuse.motif, 'illegal');
  assert.equal(compter(env, 'signalements_contenus', "motif = 'illegal' AND explication IS NOT NULL AND ouvert = 1"), 1);
  // Export : mes signalements de contenus, avec mon explication, sans mon identifiant.
  const ex = (await tom.call('GET', '/api/v1/account/export')).data;
  const s = ex.communaute.signalements;
  assert.equal(s.length, 1);
  assert.deepEqual([s[0].cible.type, s[0].motif, s[0].explication], ['apport', 'illegal', ILLEGAL.explication]); assert.ok(s[0].bonneFoiLe);
  assert.ok(!JSON.stringify(s).includes(await subDe('tom@example.com')));
  assert.ok(ex.retours.signalements[0].bonneFoiLe);
});

test('accusé de réception : compte effacé mais jeton encore valide → 202, la ligne du compte recréée, jamais une erreur 500', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const r = await retour(lea);
  env.DB.raw.prepare('DELETE FROM accounts WHERE user_id = ?').run(await subDe('tom@example.com'));
  const res = await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'faux' });
  // Un signalement connecté est une écriture (GENS-CONTRAT.md § 3.7) : ensureAccount recrée la ligne du compte, comme pour
  // toute écriture avec un jeton encore valable ; l'accusé est donc rendu, jamais une erreur 500.
  assert.equal(res.status, 202); assert.equal(res.data.ok, true);
  assert.equal(compter(env, 'signalements_suivi'), 1);
  assert.equal(compter(env, 'accounts', 'user_id = ?', await subDe('tom@example.com')), 1);
});

test('faits obligatoires (restriction, « autre », « illegal ») ; « Laisser masqué » après un masquage automatique ; pas d’exposé en double', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com');
  const fans = [];
  for (let i = 0; i < 3; i++) fans.push(await membre(w, env, `h${i}@example.com`));
  const r = await retour(lea);
  for (const f of fans) await f.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'faux' });
  assert.equal((await decisions(lea)).decisions[0].decision, 'mise_en_retrait');
  // « Laisser masqué » sans motif précis ni faits : refusé ; avec : exposé définitif à l'auteur, décision « retire » aux signaleurs.
  assert.deepEqual((await decider(owner, 'classer_signalements', r)).data, { error: 'faits_requis' });
  assert.deepEqual((await decider(owner, 'classer_signalements', r, { motif: 'illegal' })).data, { error: 'faits_requis' });
  assert.equal((await decider(owner, 'classer_signalements', r, { motif: 'faux' })).status, 200);
  const d = (await decisions(lea)).decisions;
  assert.deepEqual([d[0].decision, d[0].automatique, d[0].motif], ['masquage', 'aucune', 'faux']);
  verifierExpose(d[0].expose, { decision: 'masquage' });
  for (const f of fans) {
    const s = (await suivis(f))[0];
    assert.equal(s.decision, 'retire', 'le contenu reste masqué : jamais « reste en ligne »');
    assert.match(s.expose.decision.texte, /n’est plus visible/); assert.match(s.expose.decision.texte, /\(récit\)/);
  }
  // Masquer de nouveau un contenu déjà masqué par Thomas : pas de second exposé.
  assert.equal((await decider(owner, 'masquer', r, { motif: 'faux' })).status, 200);
  assert.equal((await decisions(lea)).decisions.length, 2);
  // Motif « autre » ou « illegal » sans faits : refusé, rien n'est écrit.
  const r2 = await retour(lea, SPOT2);
  assert.deepEqual((await decider(owner, 'masquer', r2, { motif: 'autre' })).data, { error: 'faits_requis' });
  assert.deepEqual((await decider(owner, 'masquer', r2)).data, { error: 'faits_requis' });
  assert.deepEqual((await decider(owner, 'masquer', r2, { motif: 'illegal' })).data, { error: 'faits_requis' });
  assert.equal(compter(env, 'retours', "id = ? AND etat = 'masque'", r2), 0);
  const LOI = 'Le récit publie l’adresse d’un tiers (article 226-4-1 du code pénal : usurpation et diffusion de données).';
  assert.equal((await decider(owner, 'masquer', r2, { motif: 'illegal', faits: LOI })).status, 200);
  const x = (await decisions(lea)).decisions[0];
  assert.deepEqual([x.expose.regle.source, x.expose.faits], ['loi', LOI]);
  assert.deepEqual((await decider(owner, 'restreindre', r2, { motif: 'faux' })).data, { error: 'faits_requis' });
  assert.equal(compter(env, 'profils_publics', 'restreint_le IS NOT NULL'), 0, 'rien n’est appliqué sans les faits');
});

test('conseil masqué après un signalement « danger » : publier ou refuser informe ceux qui l’ont signalé', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const RUDE = Object.keys(SPOTS).find((k) => SPOTS[k] >= 3);
  const r = await retour(lea, RUDE, '2026-12-07', { conseil: 'Bien regarder la marée avant d’entrer, le courant tire vers la digue.' });
  await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'danger' });
  await ana.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'pub' });
  assert.deepEqual((await decider(owner, 'refuser_conseil', r, { motif: 'danger' })).data, { ok: true });
  const s = (await suivis(tom))[0];
  assert.equal(s.decision, 'retire'); assert.match(s.expose.decision.texte, /conseil écrit/);
  assert.equal((await suivis(ana))[0].etat, 'en_examen', 'un signalement sur le récit lui-même reste à examiner');
  assert.equal(compter(env, 'retour_signalements', 'ouvert = 1'), 1);
});

test('tribu fermée : l’exposé ne laisse jamais deviner qui a signalé', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const t = (await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal', surnom: 'Léa' })).data.tribu.id;
  const jeton = (await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, places: 2 })).data.lien.split('#i=')[1];
  await tom.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom: 'Tom' });
  await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'insulte' });
  assert.deepEqual((await decider(owner, 'masquer', t)).data, { error: 'faits_requis' });
  assert.equal((await decider(owner, 'masquer', t, { motif: 'insulte' })).status, 200);
  const x = (await decisions(lea)).decisions.find((y) => y.decision === 'tribu_fermee');
  assert.ok(!/signal/i.test(JSON.stringify(x.expose)), JSON.stringify(x.expose.faits));
});

test('purge à 12 mois : garde l’exposé d’une restriction en cours et le suivi d’un signalement encore ouvert', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const r = await retour(lea), r2 = await retour(ana);
  await tom.call('POST', '/api/v1/retours/signaler', { retour: r, motif: 'pub' });
  await decider(owner, 'restreindre', r2, { motif: 'pub', faits: 'Publicité répétée pour une école de surf.' });
  await decider(owner, 'masquer', r2, { motif: 'pub' });
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'signalements_suivi', 'decision IS NULL'), 1, 'signalement encore dans la file de Thomas');
  assert.deepEqual(env.DB.raw.prepare('SELECT decision FROM decisions_motifs').all().map((x) => x.decision), ['restriction']);
  await ana.login('ana@example.com'); await owner.login(OWNER);
  await decider(owner, 'lever', r2);
  await decider(owner, 'classer_signalements', r);
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'decisions_motifs'), 0); assert.equal(compter(env, 'signalements_suivi'), 0);
});

test('décisions sur une question signalée (masquer, rétablir, classer) ; refus d’une photo ; « Je suis du coin » sur une pépite et sur un spot', async () => {
  const w = createWorker(), env = await envOuvert({ APPORTS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const local = await membre(w, env, 'local@example.com');
  // Questions sur le modèle commun des apports (§ 7) : signalées par /apports/signaler, décidées comme tout apport.
  const poser = (d = lea, texte) => questionApport(owner, d, texte);
  const q1 = await poser();
  await tom.call('POST', '/api/v1/apports/signaler', { apport: q1, motif: 'pub' });
  await decider(owner, 'masquer', q1, { motif: 'pub' });
  assert.equal((await suivis(tom))[0].decision, 'retire');
  const q2 = await poser(lea, 'Des douches près de la plage en hiver ?');
  await ana.call('POST', '/api/v1/apports/signaler', { apport: q2, motif: 'faux' });
  await decider(owner, 'classer_signalements', q2);
  assert.equal((await suivis(ana)).find((s) => s.cible.id === q2).decision, 'maintenu');
  // Un apport visible ne se « rétablit » pas (seulement un apport masqué) : rien ne change, aucun exposé.
  const q3 = await poser(local); // limite de questions par jour : un autre auteur
  await ana.call('POST', '/api/v1/apports/signaler', { apport: q3, motif: 'faux' });
  assert.deepEqual((await decider(owner, 'retablir', q3)).data, { error: 'statut_bloque' });
  assert.equal((await suivis(ana)).find((s) => s.cible.id === q3).decision, null);
  assert.deepEqual((await decisions(lea)).decisions.map((x) => x.decision), ['masquage'], 'classer un contenu visible ne crée aucun exposé');
  // Photo d'un récit refusée : exposé « refus » de la photo.
  const r = await retour(lea, SPOT2);
  const dem = (await lea.call('POST', '/api/v1/retours/photos/demande', { retour: r, type: 'image/jpeg', octets: 200 })).data;
  assert.equal((await envoyer(w, env, lea, dem.envoi, jpegAvecExif())).status, 200);
  assert.deepEqual((await decider(owner, 'refuser_photo', dem.photo)).data, { error: 'faits_requis' });
  assert.equal((await decider(owner, 'refuser_photo', dem.photo, { motif: 'photo_qualite' })).status, 200);
  const xp = (await decisions(lea)).decisions[0];
  assert.deepEqual([xp.decision, xp.cible.type, xp.motif], ['refus', 'photo', 'photo_qualite']); verifierExpose(xp.expose, { decision: 'refus' });
  // Pépite secrète : un appui « Je suis du coin » la met en retrait (exposé automatique), Thomas la garde discrète.
  const sub = await subDe('lea@example.com');
  const [la, lo] = POSITIONS[SPOT];
  const secret = (id, spot) => env.DB.raw.prepare(`INSERT INTO pepites (id, spot_id, user_id, type, ambiance, activite, niveau_min, texte, texte_norme, lat, lon, distance_km, zone_lat, zone_lon, zone_rayon, visibilite, statut, cree_le, maj_le)
    VALUES (?, ?, ?, 'secret', 'calme', 'surf', 'debutant', 'Petit pic', 'petit pic', ?, ?, 1, ?, ?, 4000, 'public', 'publiee', 1, 1)`).run(id, spot, sub, la, lo, la, lo);
  secret('g_secret00000000000001', SPOT);
  assert.equal((await local.call('POST', '/api/v1/pepites/local', { pepite: 'g_secret00000000000001' })).status, 202);
  // Exposés écrits dans la même milliseconde (horloge réelle) : on cherche le bon plutôt que le premier de la liste.
  const xl = (await decisions(lea)).decisions.find((x) => x.cible.type === 'pepite');
  assert.deepEqual([xl.decision, xl.automatique, xl.expose.regle.code], ['mise_en_retrait', 'decision', 'local']);
  assert.equal((await decider(owner, 'garder_discret', 'g_secret00000000000001', { motif: 'local' })).status, 200);
  const de = async (id) => (await decisions(lea)).decisions.filter((x) => x.cible.id === id).map((x) => x.decision);
  assert.ok((await de('g_secret00000000000001')).includes('discret'));
  // Sur un spot entier : mise en retrait de ses secrets partagés (une fois), puis « Classer » = rétablissement ; ou « Garder discret ».
  secret('g_secret00000000000002', SPOT2);
  await local.call('POST', '/api/v1/pepites/local', { spot: SPOT2 });
  await ana.call('POST', '/api/v1/pepites/local', { spot: SPOT2 });
  const avant = (await decisions(lea)).decisions.filter((x) => x.cible.id === 'g_secret00000000000002');
  assert.deepEqual(avant.map((x) => x.decision), ['mise_en_retrait'], 'une seule mise en retrait pour plusieurs alertes');
  assert.equal((await decider(owner, 'classer_local', SPOT2)).status, 200);
  assert.deepEqual((await de('g_secret00000000000002')).sort(), ['mise_en_retrait', 'retablissement']);
  await local.call('POST', '/api/v1/pepites/local', { spot: SPOT2 });
  assert.equal((await decider(owner, 'garder_discret', SPOT2, { motif: 'local' })).status, 200);
  assert.ok((await de('g_secret00000000000002')).includes('discret'));
});
