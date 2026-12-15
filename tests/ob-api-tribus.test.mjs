/* Worker ob-api : C. Tribu de voyage partagée (server/ob-api/TRIBU-CONTRAT.md § C).
   Les membres, surnoms et tribus ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../server/ob-api/src/index.js';
import { envOuvert, membre, nid, compter, subDe, clock, devEnv, device, SPOT, SPOT2, SPOTS6, OWNER, CLE_LIEN, DAY } from './communaute-helpers.mjs';

const creer = (d, extra = {}) => d.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Portugal entre potes', surnom: 'Léa', ...extra });
const une = (d, id) => d.call('GET', `/api/v1/tribus/une?id=${id}`);
const inviter = (d, tribu, extra = {}) => d.call('POST', '/api/v1/tribus/invitations', { tribu, ...extra });
const jetonDe = (r) => r.data.lien.split('#i=')[1];
const rejoindre = (d, jeton, surnom = 'Tom') => d.call('POST', '/api/v1/tribus/rejoindre', { jeton, surnom });

test('fermé par défaut : sans TRIBUS_OUVERTES="1" ou sans le secret TRIBUS_LIEN_CLE ; s’ouvre sans les retours, profil compris', async () => {
  const w = createWorker();
  for (const extra of [{}, { TRIBUS_OUVERTES: '0' }, { TRIBUS_OUVERTES: '1' }, { TRIBUS_OUVERTES: '1', TRIBUS_LIEN_CLE: 'trop-courte' }, { TRIBUS_OUVERTES: 'vrai', TRIBUS_LIEN_CLE: CLE_LIEN }]) {
    const env = devEnv({ RETOURS_OUVERTS: '1', ...extra });
    const d = await membre(w, env, 'lea@example.com');
    assert.deepEqual((await d.call('GET', '/api/v1/tribus')).data, { ouvert: false, tribus: [], fermees: [] });
    assert.equal((await d.call('GET', '/api/v1/tribus/etat')).data.ouvert, false);
    const c = await creer(d);
    assert.deepEqual([c.status, c.data.error], [503, 'tribus_fermees']);
    assert.equal(compter(env, 'tribus'), 0);
  }
  // Tribus ouvertes, retours fermés : le profil (règles + 15 ans et plus) reste exigé et possible.
  const env = devEnv({ TRIBUS_OUVERTES: '1', TRIBUS_LIEN_CLE: CLE_LIEN });
  const d = await membre(w, env, 'lea@example.com', { profil: false });
  assert.deepEqual((await creer(d)).data, { error: 'profil_requis' });
  assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12' })).data, { error: 'age_requis' });
  assert.equal((await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true })).status, 200);
  // Tribus : 18 ans et plus (GENS-CONTRAT.md § 3.1). Sans « oui » à la question d'âge : 403 age_18_requis.
  assert.deepEqual((await creer(d)).data, { error: 'age_18_requis' });
  assert.equal((await d.call('PUT', '/api/v1/profil/moi', { age18: true })).status, 200);
  assert.equal((await creer(d)).status, 201);
  assert.equal((await d.call('POST', '/api/v1/retours', {})).status, 503, 'les retours restent fermés');
  assert.deepEqual((await device(w, env).call('GET', '/api/v1/tribus/etat')).data, { ouvert: true, membresMax: 8, spotsMax: 20, sacMax: 60, invitationJoursMax: 7 });
});

test('créer : surnom propre à la tribu (pas le pseudo public), textes filtrés, aucune donnée de compte entre membres', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  assert.deepEqual((await creer(lea, { surnom: '' })).data, { error: 'surnom_refuse', raison: 'longueur' });
  assert.deepEqual((await creer(lea, { surnom: 'x'.repeat(21) })).data, { error: 'surnom_refuse', raison: 'longueur' });
  assert.deepEqual((await creer(lea, { nom: 'Rejoins-nous sur partir.fr' })).data, { error: 'texte_refuse', raison: 'lien' });
  const b = { id: nid('t'), nom: 'Portugal entre potes', surnom: 'Léa' };
  const r = await lea.call('POST', '/api/v1/tribus', b);
  assert.equal(r.status, 201);
  const t = r.data.tribu;
  assert.deepEqual(Object.keys(t).sort(), ['datesCommunes', 'debut', 'dispos', 'fin', 'id', 'membres', 'nom', 'pepites', 'rev', 'role', 'sac', 'spots'].sort());
  assert.equal(t.role, 'createur');
  assert.equal(t.membres.length, 1);
  assert.deepEqual(Object.keys(t.membres[0]).sort(), ['m', 'moi', 'role', 'surnom']);
  assert.match(t.membres[0].m, /^[0-9a-f]{20}$/);
  const brut = JSON.stringify(r.data);
  assert.ok(!brut.includes('Lea_surf') && !brut.includes('lea@example.com') && !brut.includes(await subDe('lea@example.com')));
  assert.equal((await lea.call('POST', '/api/v1/tribus', b)).status, 200, 'renvoi : pas de doublon');
  assert.deepEqual((await lea.call('GET', '/api/v1/tribus')).data.tribus.map((x) => [x.id, x.membres, x.role]), [[b.id, 1, 'createur']]);
});

test('lien d’invitation : signé, dans le fragment, 1 à 7 jours ; aperçu minimal ; expiré, révoqué, places épuisées, falsifié, clé changée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const t = (await creer(lea)).data.tribu.id;
  assert.equal((await inviter(lea, t, { jours: 8 })).status, 400);
  assert.equal((await inviter(lea, t, { places: 0 })).status, 400);
  assert.equal((await inviter(tom, t)).status, 404, 'pas membre : 404, jamais 403');
  const i = await inviter(lea, t, { jours: 1, places: 1 });
  assert.equal(i.status, 201);
  assert.match(i.data.lien, /^https:\/\/oceanbuddy\.app\/tribu\/#i=v1\.i_[a-z0-9]+\.\d+\.[A-Za-z0-9_-]{43}$/);
  assert.ok(!i.data.lien.includes(t), 'l’id de la tribu n’est pas dans le lien');
  const jeton = jetonDe(i);
  const ap = await tom.call('POST', '/api/v1/tribus/apercu', { jeton });
  assert.deepEqual(ap.data, { nom: 'Portugal entre potes', membres: 1, places: 1 });
  // Falsifié : signature, invitation, expiration.
  const [v, inv, exp, sig] = jeton.split('.');
  for (const faux of [`${v}.${inv}.${exp}.${sig.slice(0, -2)}AA`, `${v}.${inv}.${Number(exp) + 86400}.${sig}`, `${v}.i_${'0'.repeat(24)}.${exp}.${sig}`, 'nimporte', `${jeton}x`])
    assert.deepEqual((await rejoindre(tom, faux)).data, { error: 'lien_invalide' }, faux);
  // Rejoindre demande le profil (15 ans et plus).
  const sans = await membre(w, env, 'sans@example.com', { profil: false });
  assert.deepEqual((await rejoindre(sans, jeton)).data, { error: 'profil_requis' });
  assert.equal((await rejoindre(tom, jeton)).status, 200);
  assert.deepEqual((await rejoindre(tom, jeton)).data, { error: 'lien_revoque' }, 'une seule place sur ce lien');
  const i2 = await inviter(lea, t, { jours: 2, places: 3 });
  assert.deepEqual((await rejoindre(tom, jetonDe(i2))).data, { error: 'deja_membre' });
  // Révoqué par le créateur.
  assert.equal((await tom.call('POST', '/api/v1/tribus/invitations/revoquer', { invitation: i2.data.id })).status, 404, 'le créateur seul');
  assert.deepEqual((await lea.call('POST', '/api/v1/tribus/invitations/revoquer', { invitation: i2.data.id })).data, { ok: true });
  assert.deepEqual((await rejoindre(ana, jetonDe(i2))).data, { error: 'lien_revoque' });
  assert.deepEqual((await ana.call('POST', '/api/v1/tribus/apercu', { jeton: jetonDe(i2) })).data, { error: 'lien_revoque' });
  const liste = (await lea.call('GET', `/api/v1/tribus/invitations?tribu=${t}`)).data.invitations;
  assert.deepEqual(liste.map((x) => [x.utilisees, x.revoquee]).sort(), [[0, true], [1, false]].sort());
  // Expiré.
  const i3 = await inviter(lea, t, { jours: 1 });
  c.t += DAY + 60_000;
  await ana.login('ana@example.com');
  assert.deepEqual((await rejoindre(ana, jetonDe(i3))).data, { error: 'lien_expire' });
  // Changer TRIBUS_LIEN_CLE invalide tous les liens en cours.
  await lea.login('lea@example.com');
  const i4 = await inviter(lea, t, { jours: 7 });
  env.TRIBUS_LIEN_CLE = 'une-toute-nouvelle-cle-des-liens-0123456789abcdef';
  assert.deepEqual((await rejoindre(ana, jetonDe(i4))).data, { error: 'lien_invalide' });
});

test('8 membres au plus : liens limités aux places libres, tribu complète refusée (409), même avec un lien encore valide', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com');
  const t = (await creer(lea)).data.tribu.id;
  const a = await inviter(lea, t, { places: 7 });
  const b = await inviter(lea, t, { places: 3 });
  for (let i = 1; i <= 7; i++) {
    const d = await membre(w, env, `m${i}@example.com`);
    assert.equal((await rejoindre(d, jetonDe(a), `Ami ${i}`)).status, 200, `membre ${i}`);
  }
  assert.equal((await une(lea, t)).data.tribu.membres.length, 8);
  const neuf = await membre(w, env, 'neuf@example.com');
  assert.deepEqual((await rejoindre(neuf, jetonDe(b))).data, { error: 'tribu_complete' });
  assert.deepEqual((await inviter(lea, t)).data, { error: 'tribu_complete' });
  assert.equal(compter(env, 'tribu_membres', 'tribu_id = ?', t), 8);
});

test('contenu : spots du catalogue (20 au plus) et pouces, disponibilités et dates communes, sac commun, dates par le créateur ; rev monte', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const t0 = (await creer(lea)).data.tribu;
  const t = t0.id;
  await rejoindre(tom, jetonDe(await inviter(lea, t)));
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: 'mon-spot-perso' })).data, { error: 'spot_inconnu' });
  const s = await tom.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT });
  assert.equal(s.data.tribu.spots[0].spot, SPOT);
  assert.ok(s.data.tribu.rev > t0.rev);
  assert.deepEqual((await lea.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 })).data, { spot: SPOT, pour: 1, contre: 0, monVote: 1 });
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: -1 })).data, { spot: SPOT, pour: 1, contre: 1, monVote: -1 });
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 0 })).data, { spot: SPOT, pour: 1, contre: 0, monVote: 0 });
  assert.equal((await tom.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT2, pouce: 1 })).status, 400);
  // Disponibilités : 3 plages au plus, dates communes calculées par le serveur.
  assert.equal((await lea.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [1, 2, 3, 4].map(() => ({ debut: '2027-04-08', fin: '2027-04-20' })) })).status, 400);
  await lea.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [{ debut: '2027-04-08', fin: '2027-04-20' }] });
  const dc = await tom.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [{ debut: '2027-04-10', fin: '2027-04-17' }] });
  assert.deepEqual(dc.data.datesCommunes[0], { debut: '2027-04-10', fin: '2027-04-17', membres: 2 });
  // Dates arrêtées : le créateur seul ; le nom : tout membre.
  assert.deepEqual((await tom.call('PUT', `/api/v1/tribus/une?id=${t}`, { debut: '2027-04-10', fin: '2027-04-17' })).data, { error: 'role_requis' });
  assert.equal((await tom.call('PUT', `/api/v1/tribus/une?id=${t}`, { nom: 'Portugal, avril' })).data.tribu.nom, 'Portugal, avril');
  const d = await lea.call('PUT', `/api/v1/tribus/une?id=${t}`, { debut: '2027-04-10', fin: '2027-04-17' });
  assert.deepEqual([d.data.tribu.debut, d.data.tribu.fin], ['2027-04-10', '2027-04-17']);
  assert.equal((await lea.call('PUT', `/api/v1/tribus/une?id=${t}`, { debut: '2027-04-17', fin: '2027-04-10' })).status, 400);
  // Sac commun.
  const sac1 = await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'wax', quantite: 2 });
  const o = sac1.data.sac[0];
  assert.deepEqual([o.cle, o.quantite, o.prisPar, o.coche], ['wax', 2, null, false]);
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', libelle: 'Écris-moi sur insta @tom' })).data, { error: 'texte_refuse', raison: 'pseudo' });
  const me = (await une(lea, t)).data.tribu.membres.find((m) => m.moi).m;
  assert.equal((await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'prendre', id: o.id })).data.sac[0].prisPar, me);
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'prendre', id: o.id })).data, { error: 'deja_pris' });
  assert.equal((await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'cocher', id: o.id })).data.sac[0].coche, true);
  const ajout = await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', libelle: 'Trousse de secours' });
  const o2 = ajout.data.sac.find((x) => x.libelle === 'Trousse de secours');
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'retirer', id: o2.id })).data, { error: 'role_requis' });
  assert.equal((await lea.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'retirer', id: o.id })).data.sac.length, 1, 'le créateur peut retirer');
  // 20 spots au plus.
  env.DB.raw.exec('PRAGMA foreign_keys = OFF');
  for (let i = 0; i < 19; i++) env.DB.raw.prepare('INSERT INTO tribu_spots (tribu_id, spot_id, ajoute_par, cree_le) VALUES (?, ?, ?, 1)').run(t, `faux-${i}`, 'x');
  env.DB.raw.exec('PRAGMA foreign_keys = ON');
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT2 })).data, { error: 'spots_complets' });
});

test('vie privée : hors de la tribu rien n’existe (404 identique), un membre ne voit ni pseudo, ni compte, ni empreinte publique', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const intrus = await membre(w, env, 'intrus@example.com');
  const t = (await creer(lea)).data.tribu.id;
  await rejoindre(tom, jetonDe(await inviter(lea, t)), 'Tommy');
  const vue = (await une(tom, t)).data.tribu;
  const brut = JSON.stringify(vue);
  for (const x of ['Lea_surf', 'Tom_kite', 'lea@example.com', 'tom@example.com', await subDe('lea@example.com'), await subDe('tom@example.com')]) assert.ok(!brut.includes(x), x);
  assert.deepEqual(vue.membres.map((m) => m.surnom), ['Léa', 'Tommy']);
  const a = await une(intrus, t), b = await une(intrus, nid('t'));
  assert.deepEqual([a.status, a.data], [404, { error: 'introuvable' }]);
  assert.deepEqual([b.status, b.data], [404, { error: 'introuvable' }]);
  for (const [m, p, body] of [['POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT }], ['POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 }],
    ['POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'wax' }], ['POST', '/api/v1/tribus/signaler', { tribu: t, motif: 'insulte' }], ['DELETE', `/api/v1/tribus/une?id=${t}`]])
    assert.equal((await intrus.call(m, p, body)).status, 404, p);
  // L'empreinte d'un membre n'a de sens que dans sa tribu.
  const t2 = (await creer(lea, { nom: 'Autre voyage' })).data.tribu;
  assert.notEqual(t2.membres[0].m, vue.membres[0].m);
  assert.equal((await device(w, env).call('GET', `/api/v1/tribus/une?id=${t}`)).status, 401);
});

test('quitter, exclure, supprimer : rôle transmis au plus ancien, données de l’exclu effacées, accès aux secrets de la tribu perdus', async () => {
  const w = createWorker(), env = await envOuvert();
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com'), ana = await membre(w, env, 'ana@example.com');
  const t = (await creer(lea)).data.tribu.id;
  const j = jetonDe(await inviter(lea, t, { places: 3 }));
  await rejoindre(tom, j, 'Tom'); await rejoindre(ana, j, 'Ana');
  await ana.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT });
  await ana.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 });
  await ana.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [{ debut: '2027-04-10', fin: '2027-04-17' }] });
  await ana.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', cle: 'creme' });
  const m = (await une(lea, t)).data.tribu.membres;
  const mAna = m.find((x) => x.surnom === 'Ana').m;
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/exclure', { tribu: t, membre: mAna })).data, { error: 'role_requis' });
  const ex = await lea.call('POST', '/api/v1/tribus/exclure', { tribu: t, membre: mAna });
  assert.equal(ex.status, 200);
  assert.deepEqual(ex.data.tribu.membres.map((x) => x.surnom), ['Léa', 'Tom']);
  assert.equal(ex.data.tribu.spots[0].pour, 0, 'son vote est effacé');
  assert.deepEqual(ex.data.tribu.dispos, []); assert.deepEqual(ex.data.tribu.sac, []);
  assert.equal((await une(ana, t)).status, 404, 'l’exclu perd l’accès tout de suite');
  // Relecture adverse du 8 déc. : le lien qui l'a fait entrer a encore une place, mais l'exclu ne revient pas.
  assert.deepEqual((await ana.call('POST', '/api/v1/tribus/apercu', { jeton: j })).data, { error: 'lien_revoque' });
  assert.deepEqual((await rejoindre(ana, j, 'Ana')).data, { error: 'lien_revoque' });
  assert.equal((await une(ana, t)).status, 404);
  assert.equal(compter(env, 'tribu_exclus', 'tribu_id = ?', t), 1);
  // Le créateur part : le rôle passe au plus ancien membre.
  assert.deepEqual((await lea.call('POST', '/api/v1/tribus/quitter', { tribu: t })).data, { ok: true });
  const apres = (await une(tom, t)).data.tribu;
  assert.deepEqual([apres.role, apres.membres.length], ['createur', 1]);
  // Le dernier part : la tribu est effacée.
  await tom.call('POST', '/api/v1/tribus/quitter', { tribu: t });
  assert.equal(compter(env, 'tribus', 'id = ?', t), 0);
  // Supprimer : le créateur seul ; tout est effacé, liens compris.
  const t2 = (await creer(lea, { nom: 'Bretagne' })).data.tribu.id;
  await rejoindre(tom, jetonDe(await inviter(lea, t2)), 'Tom');
  assert.deepEqual((await tom.call('DELETE', `/api/v1/tribus/une?id=${t2}`)).data, { error: 'role_requis' });
  assert.deepEqual((await lea.call('DELETE', `/api/v1/tribus/une?id=${t2}`)).data, { ok: true });
  for (const tb of ['tribus', 'tribu_membres', 'tribu_invitations']) assert.equal(compter(env, tb), 0, tb);
  // Signaler : la file du fondateur reçoit les textes, sans identifiant ; masquer = tribu fermée et effacée.
  const t3 = (await creer(lea, { nom: 'Voyage douteux' })).data.tribu.id;
  await rejoindre(tom, jetonDe(await inviter(lea, t3)), 'Tom');
  assert.equal((await tom.call('POST', '/api/v1/tribus/signaler', { tribu: t3, motif: 'insulte', precision: 'nom blessant' })).status, 202);
  const file = (await owner.call('GET', '/api/v1/moderation')).data.signalementsContenus;
  assert.deepEqual(file[0].textes, { nom: 'Voyage douteux', surnoms: ['Léa', 'Tom'], objets: [] });
  const brut = JSON.stringify(file);
  for (const e of ['lea@example.com', 'tom@example.com']) assert.ok(!brut.includes(e) && !brut.includes(await subDe(e)));
  assert.equal((await owner.call('POST', '/api/v1/moderation', { action: 'masquer', cible: t3, motif: 'insulte' })).status, 200);
  // Contrat § C.6 : chaque ancien membre lit « Cette tribu a été fermée par la modération. » (410 tribu_fermee), 30 jours.
  assert.deepEqual([(await une(lea, t3)).status, (await une(lea, t3)).data], [410, { error: 'tribu_fermee' }]);
  assert.equal((await une(tom, t3)).status, 410);
  assert.equal((await une(ana, t3)).status, 404, 'qui n’y était pas : 404, comme toujours');
  assert.deepEqual((await lea.call('GET', '/api/v1/tribus')).data.fermees, [t3]);
  assert.equal(compter(env, 'tribus'), 0);
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM tribu_fermetures').all()).includes('Voyage douteux'), 'aucun texte de la tribu gardé');
});

test('limites : 3 tribus créées par jour, 20 tribus par membre, budget global (503 tribus_pleines)', async () => {
  const w = createWorker(), env = await envOuvert({ TRIBUS_BUDGET_JOUR: '4' });
  const lea = await membre(w, env, 'lea@example.com');
  const st = [];
  for (let i = 0; i < 4; i++) st.push((await creer(lea, { nom: `Voyage ${i}` })).status);
  assert.deepEqual(st, [201, 201, 201, 429]);
  const tom = await membre(w, env, 'tom@example.com');
  assert.equal((await creer(tom)).status, 201);
  assert.deepEqual((await creer(tom, { nom: 'Encore' })).data, { error: 'tribus_pleines' });
  const ana = await membre(w, env, 'ana@example.com');
  const sub = await subDe('ana@example.com');
  for (let i = 0; i < 20; i++) {
    const id = nid('t');
    env.DB.raw.prepare('INSERT INTO tribus (id, nom, cree_le, maj_le) VALUES (?, ?, 1, 1)').run(id, `T${i}`);
    env.DB.raw.prepare("INSERT INTO tribu_membres (tribu_id, user_id, role, surnom, rejoint_le) VALUES (?, ?, 'createur', 'Ana', 1)").run(id, sub);
  }
  assert.deepEqual((await creer(ana)).data, { error: 'tribus_max' });
});

test('compte restreint : plus d’écriture dans ses tribus (nom, sac, spots, votes, dates, liens) ; quitter reste possible', async () => {
  const w = createWorker(), env = await envOuvert();
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const t = (await creer(lea)).data.tribu.id;
  await rejoindre(tom, jetonDe(await inviter(lea, t, { places: 2 })), 'Tom');
  await tom.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT });
  env.DB.raw.prepare('UPDATE profils_publics SET restreint_le = 1 WHERE user_id IN (?, ?)').run(await subDe('lea@example.com'), await subDe('tom@example.com'));
  const refus = [
    await lea.call('PUT', `/api/v1/tribus/une?id=${t}`, { nom: 'Nouveau nom' }),
    await lea.call('POST', '/api/v1/tribus/invitations', { tribu: t, places: 1 }),
    await tom.call('POST', '/api/v1/tribus/sac', { tribu: t, action: 'ajouter', libelle: 'Wax' }),
    await tom.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT2 }),
    await tom.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce: 1 }),
    await tom.call('POST', '/api/v1/tribus/dispos', { tribu: t, dispos: [] }),
  ];
  for (const r of refus) assert.deepEqual([r.status, r.data], [403, { error: 'compte_restreint' }]);
  assert.equal((await une(lea, t)).data.tribu.nom, 'Portugal entre potes');
  assert.deepEqual((await tom.call('POST', '/api/v1/tribus/quitter', { tribu: t })).data, { ok: true }, 'se protéger reste possible');
});

test('écritures : un plafond par jour et par compte, toutes tribus confondues (un compte ne vide pas le budget de toutes les tribus)', async () => {
  const w = createWorker(), env = await envOuvert({ TRIBUS_ECRITURES_COMPTE_JOUR: '4' });
  const lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const t1 = (await creer(lea)).data.tribu.id, t2 = (await creer(lea, { nom: 'Bretagne' })).data.tribu.id;
  const st = [];
  for (const [t, pouce] of [[t1, null], [t1, 1], [t2, null], [t2, -1], [t1, 0]]) {
    const r = pouce === null ? await lea.call('POST', '/api/v1/tribus/spots', { tribu: t, spot: SPOT }) : await lea.call('POST', '/api/v1/tribus/votes', { tribu: t, spot: SPOT, pouce });
    st.push(r.status);
  }
  assert.deepEqual(st, [200, 200, 200, 200, 429]);
  assert.equal((await tom.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'À moi', surnom: 'Tom' })).status, 201);
  assert.equal((await tom.call('POST', '/api/v1/tribus/spots', { tribu: (await tom.call('GET', '/api/v1/tribus')).data.tribus[0].id, spot: SPOT })).status, 200, 'les autres comptes écrivent toujours');
});
