/* Worker ob-api : D. Apports des membres aux fiches de spots (server/ob-api/APPORTS-CONTRAT.md).
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import { envOuvert, membre, nid, compter, clock, devEnv, device, subDe, SPOT, SPOT2, SPOTS6, OWNER, DAY } from './communaute-helpers.mjs';

// Les questions et réponses (GENS-CONTRAT.md § 7) ont leur propre test (ob-api-gens-questions) : fermées ici.
const ouvert = (extra = {}) => envOuvert({ APPORTS_OUVERTS: '1', QUESTIONS_OUVERTES: '0', ...extra });
const lire = (d, spot = SPOT, q = '') => d.call('GET', `/api/v1/apports?spot=${spot}${q}`);
// GENS-CONTRAT.md § 2.2 : la langue d'origine du texte est obligatoire pour tous les types.
const INFO = { type: 'info', rubrique: 'parking', nature: 'ajout', origine: 'jy_etais', langue: 'fr', texte: 'Le parking du nord est gratuit avant 9 h, payant ensuite.' };
const proposer = (d, extra = {}) => d.call('POST', '/api/v1/apports', { id: nid('c'), spot: SPOT, ...INFO, ...extra });
const commenter = (d, extra = {}) => d.call('POST', '/api/v1/apports', { id: nid('c'), spot: SPOT, type: 'commentaire', langue: 'fr', texte: 'Très beau spot au lever du jour, peu de monde en semaine.', ...extra });
const decider = (owner, action, cible, extra = {}) => owner.call('POST', '/api/v1/moderation', { action, cible, ...extra });
// GENS-CONTRAT.md § 2.6 : chaque lecture dit aussi son rattachement (« lieu »).
const VIDE = { lieu: { type: 'spot', id: SPOT }, spot: SPOT, ouvert: false, total: { info: 0, commentaire: 0 }, apports: [], suite: null };

test('fermé par défaut : sans APPORTS_OUVERTS="1" (ou sans RETOURS_OUVERTS="1"), lecture vide et écritures 503', async () => {
  const w = createWorker();
  for (const extra of [{}, { APPORTS_OUVERTS: '0' }, { APPORTS_OUVERTS: 'oui' }, { APPORTS_OUVERTS: 'true' }, { APPORTS_OUVERTS: '1', RETOURS_OUVERTS: '0' }]) {
    const env = devEnv({ RETOURS_OUVERTS: '1', ...extra });
    const d = await membre(w, env, 'lea@example.com', { profil: env.RETOURS_OUVERTS === '1' });
    assert.deepEqual((await lire(d)).data, VIDE);
    assert.equal((await d.call('GET', '/api/v1/apports/etat')).data.ouvert, false);
    const p = await proposer(d);
    assert.deepEqual([p.status, p.data.error], [503, 'apports_fermes']);
    assert.equal((await d.call('POST', '/api/v1/apports/merci', { apport: nid('c') })).status, 503);
    assert.equal((await d.call('POST', '/api/v1/apports/signaler', { apport: nid('c'), motif: 'faux' })).status, 503);
    assert.equal(compter(env, 'apports_spots'), 0);
  }
  const etat = (await device(w, await ouvert()).call('GET', '/api/v1/apports/etat')).data;
  // GENS-CONTRAT.md § 2.6 : l'état ajoute les listes fermées du contenu des gens (lieux, langues…), vérifiées dans ob-api-gens.
  const { sujets, originesParType, texte, rattachements, langues, vises, vecuMoisMax, discretParJour, etablissements, lieux,
    questionsParJour, reponsesParQuestion, questionCloseJours, preuves, ...base } = etat;
  assert.ok(sujets && originesParType && texte && rattachements && langues && vises && vecuMoisMax && discretParJour && lieux);
  // Questions et réponses (§ 7) : limites et preuves admises.
  assert.deepEqual([questionsParJour, reponsesParQuestion, questionCloseJours, preuves], [3, 20, 30, ['recit', 'declaration']]);
  assert.equal(etablissements, false);
  assert.deepEqual(base, { ouvert: true, relecture: true, ageMin: 15, ageRelation: 18, texteMax: 500, types: ['info', 'commentaire'],
    rubriques: ['acces', 'parking', 'dangers', 'periode', 'materiel', 'sur_place', 'niveau', 'autre'], natures: ['ajout', 'correction'],
    origines: ['jy_etais', 'local', 'pro', 'lu'], parJour: 5, enAttenteMax: 10, delaiTraitement: '48 h' });
  // wrangler.toml livre le service fermé.
  assert.match(readFileSync(new URL('../server/ob-api/wrangler.toml', import.meta.url), 'utf8'), /^APPORTS_OUVERTS = "0"$/m);
  assert.match(readFileSync(new URL('../server/ob-api/wrangler.essai.toml', import.meta.url), 'utf8'), /^APPORTS_OUVERTS = "0"$/m);
});

test('profil public : utilisable dès que les apports sont ouverts (sans tribus), jamais quand tout est fermé', async () => {
  const w = createWorker();
  const PROFIL = { regles: '2026-12', age15: true, age18: true, pseudo: 'Nina_essai', activites: ['surf'], niveau: 'debutant' };
  // Apports ouverts, tribus fermées : le profil se crée, puis l'apport passe.
  const env = devEnv({ RETOURS_OUVERTS: '1', APPORTS_OUVERTS: '1' });
  const nina = await membre(w, env, 'nina@example.com', { profil: false });
  const avant = await nina.call('GET', '/api/v1/profil/moi');
  assert.deepEqual([avant.status, avant.data.ouvert, avant.data.profil, avant.data.aJour, avant.data.regles, avant.data.ageMin], [200, true, null, false, '2026-12', 15]);
  assert.deepEqual((await proposer(nina)).data, { error: 'profil_requis' });
  assert.deepEqual((await nina.call('PUT', '/api/v1/profil/moi', { ...PROFIL, age15: undefined })).data, { error: 'age_requis' });
  assert.deepEqual((await nina.call('PUT', '/api/v1/profil/moi', { ...PROFIL, regles: undefined })).data, { error: 'regles_requises' });
  assert.deepEqual((await nina.call('PUT', '/api/v1/profil/moi', { ...PROFIL, pseudo: 'a b' })).data, { error: 'pseudo_refuse', raison: 'format' });
  const p = await nina.call('PUT', '/api/v1/profil/moi', PROFIL);
  assert.deepEqual([p.status, p.data.aJour, p.data.profil.pseudo, p.data.profil.activites, p.data.profil.niveau], [200, true, 'Nina_essai', ['surf'], 'debutant']);
  assert.equal((await proposer(nina)).status, 201);
  // Le même pseudo pour un autre compte : 409 pseudo_pris.
  const lou = await membre(w, env, 'lou@example.com', { profil: false });
  assert.deepEqual((await lou.call('PUT', '/api/v1/profil/moi', { ...PROFIL, pseudo: 'nina_ESSAI' })).data, { error: 'pseudo_pris' });
  // APPORTS_OUVERTS="1" seul (retours fermés) : les apports restent fermés (ils demandent aussi RETOURS_OUVERTS), le profil aussi.
  // Tout fermé : aucune écriture du profil. La lecture de son propre profil reste possible (ouvert:false), jamais l'écriture.
  for (const extra of [{ APPORTS_OUVERTS: '1' }, {}]) {
    const e = devEnv({ RETOURS_OUVERTS: '0', ...extra });
    const d = await membre(w, e, 'zoe@example.com', { profil: false });
    const put = await d.call('PUT', '/api/v1/profil/moi', PROFIL);
    assert.deepEqual([put.status, put.data.error], [503, 'retours_fermes'], JSON.stringify(extra));
    assert.equal((await proposer(d)).status, 503);
    const moi = await d.call('GET', '/api/v1/profil/moi');
    assert.deepEqual([moi.status, moi.data.ouvert, moi.data.profil], [200, false, null]);
    assert.equal(compter(e, 'profils_publics'), 0);
  }
});

test('proposer : compte et profil exigés ; champs fermés ; filtre des textes ; renvoi sans doublon', async () => {
  const w = createWorker(), env = await ouvert();
  const anon = device(w, env, { ip: '203.0.113.40' });
  assert.equal((await proposer(anon)).status, 401);
  const sansProfil = await membre(w, env, 'sans@example.com', { profil: false });
  assert.deepEqual((await proposer(sansProfil)).data, { error: 'profil_requis' });
  const lea = await membre(w, env, 'lea@example.com');
  assert.deepEqual((await proposer(lea, { signe: true })).data, { error: 'pseudo_requis' });
  const b = { id: nid('c'), spot: SPOT, ...INFO };
  const r = await lea.call('POST', '/api/v1/apports', b);
  assert.deepEqual([r.status, r.data], [201, { id: b.id, etat: 'attente', relecture: 'normale' }]);
  const again = await lea.call('POST', '/api/v1/apports', b);
  assert.deepEqual([again.status, again.data], [200, { id: b.id, etat: 'attente', relecture: 'normale' }]);
  // Le même texte sur le même spot, ou sur un autre spot, par la même personne.
  assert.deepEqual((await proposer(lea)).data, { error: 'deja_propose' });
  assert.deepEqual((await proposer(lea, { spot: SPOT2 })).data, { error: 'texte_refuse', raison: 'doublon' });
  const marco = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await marco.call('POST', '/api/v1/apports', b)).data, { error: 'deja_publie' });
  // Champs fermés.
  for (const [m, code] of [[{ spot: 'pas-un-spot' }, 'spot_inconnu'], [{ spot: 'A B' }, 'champ_invalide'], [{ id: 'c_court' }, 'champ_invalide'], [{ id: nid('q') }, 'champ_invalide'],
    [{ signe: 'oui' }, 'champ_invalide'], [{ type: 'article' }, 'champ_invalide'], [{ rubrique: 'bons_plans' }, 'champ_invalide'], [{ rubrique: null }, 'champ_invalide'],
    [{ nature: 'suppression' }, 'champ_invalide'], [{ origine: null }, 'champ_invalide'], [{ origine: 'internet' }, 'champ_invalide']])
    assert.equal((await proposer(marco, m)).data.error, code, JSON.stringify(m));
  // Un commentaire n'a ni rubrique ni nature ; son origine est facultative.
  assert.equal((await commenter(marco, { rubrique: 'parking' })).data.error, 'champ_invalide');
  assert.equal((await commenter(marco, { nature: 'ajout' })).data.error, 'champ_invalide');
  assert.equal((await commenter(marco, { origine: 'internet' })).data.error, 'champ_invalide');
  // Filtre des textes : pas de lien, de numéro, de « @ », ni de texte trop court ou trop long.
  for (const [texte, raison] of [['Va sur surfshop.com pour les horaires', 'lien'], ['ab', 'longueur'], ['x'.repeat(501), 'longueur'], ['Appelle le 06 12 34 56 78', 'telephone'],
    ['Demande à @lea_surf', 'pseudo'], ['', 'longueur'], [undefined, 'longueur'], [42, 'format']])
    assert.deepEqual((await commenter(marco, { texte })).data, { error: 'texte_refuse', raison }, String(texte));
  assert.equal((await commenter(marco, { texte: 'x'.repeat(500), origine: 'local' })).status, 201);
  assert.equal(compter(env, 'apports_spots'), 2);
  assert.equal(compter(env, 'apports_spots', "etat <> 'attente'"), 0);
});

test('relecture obligatoire : rien de visible avant le fondateur, aucun réglage ne publie sans lui', async () => {
  const w = createWorker();
  // Même en imitant le réglage des questions (« 0 » = publier sans relecture), un apport attend toujours le fondateur.
  const env = await ouvert({ QUESTIONS_RELECTURE: '0', APPORTS_RELECTURE: '0' });
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com');
  const anon = device(w, env, { ip: '203.0.113.41' });
  const a = (await proposer(lea, { signe: true })).data, c = (await commenter(tom)).data;
  assert.deepEqual([a.etat, c.etat], ['attente', 'attente']);
  assert.deepEqual((await lire(anon)).data, { ...VIDE, ouvert: true });
  assert.deepEqual((await lire(tom)).data.apports, []);
  // Un « Merci » ou un signalement ne trouvent pas un apport en attente.
  assert.equal((await tom.call('POST', '/api/v1/apports/merci', { apport: a.id })).status, 404);
  assert.equal((await tom.call('POST', '/api/v1/apports/signaler', { apport: a.id, motif: 'faux' })).status, 404);
  // La file du fondateur les montre ; un autre compte ne voit pas la file.
  const file = (await owner.call('GET', '/api/v1/moderation')).data;
  assert.deepEqual(file.apports.map((x) => [x.id, x.type, x.rubrique, x.nature, x.origine, x.etat]),
    [[a.id, 'info', 'parking', 'ajout', 'jy_etais', 'attente'], [c.id, 'commentaire', null, null, null, 'attente']]);
  assert.ok(file.aModerer >= 2);
  assert.equal((await lea.call('GET', '/api/v1/moderation')).status, 404);
  assert.equal((await decider(lea, 'publier_apport', a.id)).status, 404);
  // « Rétablir » ne publie pas un apport jamais relu.
  assert.deepEqual((await decider(owner, 'retablir', a.id)).data, { error: 'statut_bloque' });
  assert.equal((await decider(owner, 'publier_apport', nid('q'))).status, 400);
  assert.equal((await decider(owner, 'publier_apport', a.id)).status, 200);
  const vu = (await lire(anon)).data;
  assert.deepEqual(vu.total, { info: 1, commentaire: 0 });
  assert.equal(vu.apports.length, 1);
  const x = vu.apports[0];
  // GENS-CONTRAT.md § 2.5 et § 2.6 : rattachement, langue, sujet, vise, vécu, droit de réponse ; auteur avec son origine ;
  // contenu signé (pseudo rendu) : dates au mois (G4).
  assert.deepEqual({ ...x, auteur: { ...x.auteur, h: 'h' } }, { id: a.id, type: 'info', rubrique: 'parking', nature: 'ajout', sujet: null, origine: 'jy_etais', vise: null,
    lieu: { type: 'spot', id: SPOT }, langue: 'fr', texte: INFO.texte, vecu: null,
    auteur: { h: 'h', pseudo: 'Lea_surf', verifie: false, origine: 'jy_etais' }, date: x.date, verifieLe: x.verifieLe, reponseConcernee: null, monMerci: false, mien: false });
  assert.match(x.auteur.h, /^[a-f0-9]{20}$/);
  assert.match(x.verifieLe, /^\d{4}-\d{2}$/);
  // Jamais d'identifiant de compte ni d'heure exacte dans la lecture publique.
  const brut = JSON.stringify(vu);
  assert.ok(!brut.includes('user_id') && !/"\d{13}"|:\d{13}[,}]/.test(brut), brut);
  // Un apport visible porte toujours sa date de vérification (contrainte de la base).
  assert.throws(() => env.DB.raw.prepare("UPDATE apports_spots SET etat = 'visible' WHERE id = ?").run(c.id));
  // L'auteur suit l'état de ses apports.
  const miens = (await lea.call('GET', '/api/v1/apports/miens')).data;
  assert.deepEqual(miens.apports.map((y) => [y.id, y.etat, y.signe, y.verifieLe.slice(0, 7)]), [[a.id, 'visible', true, x.verifieLe]]);
  assert.equal((await lire(lea)).data.apports[0].mien, true);
});

test('lecture : par spot seulement, filtre par type, pages, spot inconnu ou fermé', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER);
  const anon = device(w, env, { ip: '203.0.113.42' });
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const m = await membre(w, env, `m${i}@example.com`);
    const r = i % 2 ? await commenter(m, { texte: `Commentaire numéro ${i} sur ce spot, avec assez de mots.` }) : await proposer(m, { rubrique: 'acces', texte: `Accès numéro ${i} : le chemin part du phare.` });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    c.t += 60_000;
    assert.equal((await decider(owner, 'publier_apport', r.data.id)).status, 200);
    ids.push(r.data.id);
  }
  const tout = (await lire(anon)).data;
  assert.deepEqual(tout.total, { info: 2, commentaire: 2 });
  assert.deepEqual(tout.apports.map((x) => x.id), [...ids].reverse()); // le plus récemment vérifié d'abord
  assert.deepEqual((await lire(anon, SPOT, '&type=info')).data.apports.map((x) => x.id), [ids[2], ids[0]]);
  assert.deepEqual((await lire(anon, SPOT, '&type=commentaire')).data.apports.map((x) => x.id), [ids[3], ids[1]]);
  const p1 = (await lire(anon, SPOT, '&n=3')).data;
  assert.deepEqual([p1.apports.length, p1.suite], [3, ids[1]]);
  const p2 = (await lire(anon, SPOT, `&n=3&apres=${p1.suite}`)).data;
  assert.deepEqual([p2.apports.map((x) => x.id), p2.suite], [[ids[0]], null]);
  // Un curseur qui n'est pas un apport visible de ce spot ne donne rien.
  assert.deepEqual((await lire(anon, SPOT, `&apres=${nid('c')}`)).data.apports, []);
  assert.deepEqual((await lire(anon, SPOT2)).data, { ...VIDE, lieu: { type: 'spot', id: SPOT2 }, spot: SPOT2, ouvert: true });
  assert.equal((await lire(anon, 'pas-un-spot')).status, 404);
  for (const q of ['&type=article', '&apres=nimporte']) assert.equal((await lire(anon, SPOT, q)).status, 400, q);
  assert.equal((await anon.call('GET', '/api/v1/apports')).status, 400); // jamais de liste globale
  // Spot fermé par le fondateur (école, club, réserve) : lecture vide, écriture refusée.
  assert.equal((await decider(owner, 'fermer_spot', SPOT)).status, 200);
  assert.deepEqual((await lire(anon)).data, { ...VIDE, ouvert: true, ferme: true });
  assert.deepEqual((await proposer(await membre(w, env, 'zoe@example.com'))).data, { error: 'spot_ferme' });
});

test('limites : 5 apports par jour et par compte, 10 en attente au plus, file du fondateur plafonnée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  for (let i = 0; i < 5; i++) assert.equal((await commenter(lea, { spot: SPOTS6[i], texte: `Un commentaire différent, numéro ${i}, pour ce spot.` })).status, 201);
  assert.equal((await commenter(lea, { spot: SPOTS6[5], texte: 'Un sixième commentaire le même jour, pour voir.' })).status, 429);
  // Dix apports déjà en attente pour un même compte (posés ici directement en base, le compteur du jour étant en temps réel).
  const tom = await membre(w, env, 'tom@example.com'), sub = await subDe('tom@example.com');
  const ins = env.DB.raw.prepare("INSERT INTO apports_spots (id, spot_id, user_id, type, texte, texte_norme, etat, cree_le, maj_le) VALUES (?, ?, ?, 'commentaire', ?, ?, 'attente', ?, ?)");
  for (let i = 0; i < 10; i++) ins.run(nid('c'), SPOTS6[i % 6], sub, `Commentaire en attente numéro ${i}.`, `commentaire en attente numero ${i}`, c.t, c.t);
  assert.deepEqual((await commenter(tom, { texte: 'Dix apports attendent déjà une relecture.' })).data, { error: 'apports_en_attente' });
  assert.equal(compter(env, 'apports_spots'), 15);
  // File pleine : le service répond 503 plutôt que d'empiler ce qu'une seule personne ne peut pas relire.
  const env2 = await ouvert({ APPORTS_FILE_MAX: '1' });
  assert.equal((await commenter(await membre(w, env2, 'a@example.com'))).status, 201);
  const r = await commenter(await membre(w, env2, 'b@example.com'), { texte: 'Un autre commentaire, d’un autre membre.' });
  assert.deepEqual([r.status, r.data], [503, { error: 'file_pleine' }]);
  // Plafond du jour pour tout le service.
  const env3 = await ouvert({ APPORTS_BUDGET_JOUR: '1' });
  assert.equal((await commenter(await membre(w, env3, 'a@example.com'))).status, 201);
  assert.deepEqual((await commenter(await membre(w, env3, 'b@example.com'), { texte: 'Le plafond du jour est atteint.' })).data, { error: 'apports_pleins' });
});

test('merci, signaler, masquage automatique à 3 comptes, décisions du fondateur avec exposé des motifs', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const autres = [];
  for (const n of ['tom', 'ana', 'noe', 'ines']) autres.push(await membre(w, env, `${n}@example.com`));
  const [tom, ana, noe, ines] = autres;
  const a = (await proposer(lea, { rubrique: 'dangers', texte: 'Courant fort à marée descendante près de la digue.' })).data.id;
  assert.equal((await decider(owner, 'publier_apport', a)).status, 200);
  // Merci : jamais sur son propre apport ; on peut le retirer.
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/merci', { apport: a })).data, { error: 'propre_apport' });
  // « Merci, ça m'a aidé » : aucun nombre rendu (GENS-CONTRAT.md § 2.5), le compte reste en base.
  assert.deepEqual((await tom.call('POST', '/api/v1/apports/merci', { apport: a })).data, { ok: true, merci: true });
  assert.deepEqual((await tom.call('POST', '/api/v1/apports/merci', { apport: a })).data, { ok: true, merci: true });
  assert.deepEqual((await ana.call('POST', '/api/v1/apports/merci', { apport: a })).data, { ok: true, merci: true });
  assert.equal(compter(env, 'apport_mercis', 'apport_id = ?', a), 2);
  const vuTom = (await lire(tom)).data.apports[0];
  assert.deepEqual([vuTom.mercis, vuTom.monMerci, vuTom.mien], [undefined, true, false]);
  assert.deepEqual((await ana.call('POST', '/api/v1/apports/merci', { apport: a, merci: false })).data, { ok: true, merci: false });
  assert.equal(compter(env, 'apport_mercis', 'apport_id = ?', a), 1);
  // Signaler : pas le sien ; motifs fermés ; sans compte possible mais ne masque jamais seul.
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'faux' })).data, { error: 'propre_apport' });
  assert.equal((await tom.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'local' })).status, 400);
  const anon = device(w, env, { ip: '203.0.113.43' });
  assert.equal((await anon.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'faux' })).status, 202);
  assert.equal((await anon.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'illegal', explication: 'Ce texte est contraire à la loi.', bonneFoi: true })).status, 401);
  const s1 = await tom.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'faux', precision: 'Le courant est faible ici.' });
  assert.equal(s1.status, 202);
  assert.deepEqual([s1.data.accuse.cible, s1.data.accuse.etat], [{ type: 'apport', id: a }, 'en_examen']);
  assert.match(s1.data.accuse.texte, /apport à une fiche/);
  await ana.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'faux' });
  assert.equal((await lire(anon)).data.apports.length, 1);
  await noe.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'danger' });
  // Trois comptes : mis en retrait jusqu'à l'examen, l'auteur en est informé avec les cinq éléments de l'exposé.
  assert.deepEqual((await lire(anon)).data.apports, []);
  const dec = (await lea.call('GET', '/api/v1/decisions')).data;
  assert.deepEqual([dec.nonLues, dec.decisions[0].cible, dec.decisions[0].decision, dec.decisions[0].motif, dec.decisions[0].automatique],
    [1, { type: 'apport', id: a, spot: SPOT }, 'mise_en_retrait', 'signalements', 'decision']);
  assert.match(dec.decisions[0].expose.decision.texte, /^Ton apport à la fiche est mis en retrait/);
  assert.match(dec.decisions[0].expose.regle.texte, /un apport à une fiche/);
  // Le fondateur rétablit : visible de nouveau, les signaleurs avec compte apprennent la décision.
  assert.equal((await decider(owner, 'retablir', a)).status, 200);
  assert.equal((await lire(anon)).data.apports.length, 1);
  const suivi = (await tom.call('GET', '/api/v1/signalements')).data.signalements;
  assert.deepEqual([suivi[0].cible, suivi[0].decision], [{ type: 'apport', id: a }, 'maintenu']);
  // Refus d'un apport en attente : motif précis, ou faits écrits quand le motif est « autre ».
  const b = (await proposer(ines, { texte: 'Le spot est sans danger, tu peux y aller les yeux fermés.' })).data.id;
  const file = (await owner.call('GET', '/api/v1/moderation')).data.apports.find((x) => x.id === b);
  assert.deepEqual(file.etiquettes, ['prudence']); // aide à la relecture : texte qui minimise le danger
  assert.deepEqual((await decider(owner, 'refuser_apport', b)).data, { error: 'faits_requis' });
  assert.equal((await decider(owner, 'refuser_apport', b, { motif: 'danger' })).status, 200);
  assert.deepEqual((await ines.call('GET', '/api/v1/apports/miens')).data.apports.map((x) => [x.etat, x.motif, x.verifieLe]), [['refuse', 'danger', null]]);
  const di = (await ines.call('GET', '/api/v1/decisions')).data.decisions[0];
  assert.deepEqual([di.cible.type, di.decision, di.motif], ['apport', 'refus', 'danger']);
  assert.match(di.expose.decision.texte, /^Ton apport à la fiche n’est pas publié\.$/);
  // Masquer un apport visible, puis restreindre son auteur : il ne peut plus rien proposer.
  assert.deepEqual((await decider(owner, 'masquer', a, { motif: 'faux' })).status, 200);
  assert.deepEqual((await lire(anon)).data.apports, []);
  assert.equal((await decider(owner, 'restreindre', a, { motif: 'faux', faits: 'Informations fausses répétées sur plusieurs fiches.' })).status, 200);
  assert.deepEqual((await commenter(lea)).data, { error: 'compte_restreint' });
  assert.equal(compter(env, 'journal_moderation', "cible = ? AND action IN ('publier_apport','masquer','retablir','restreindre','auto_masque')", a), 5);
});

test('masquer cet auteur, retirer, export et suppression du compte', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com');
  const signe = (await proposer(lea, { signe: true })).data.id;
  const anonyme = (await commenter(lea)).data.id;
  const enAttente = (await proposer(lea, { rubrique: 'materiel', texte: 'Une combinaison 4/3 suffit jusqu’à fin octobre.' })).data.id;
  for (const id of [signe, anonyme]) assert.equal((await decider(owner, 'publier_apport', id)).status, 200);
  // Les deux visages d'une même personne ne se recoupent pas : empreintes différentes, masques séparés.
  const vus = (await lire(tom)).data.apports;
  assert.equal(new Set(vus.map((x) => x.auteur.h)).size, 2);
  assert.deepEqual(vus.map((x) => x.auteur.pseudo).sort(), ['Lea_surf', null].sort());
  assert.equal((await tom.call('POST', '/api/v1/blocages', { apport: enAttente })).status, 404); // un apport qu'il ne voit pas
  assert.equal((await tom.call('POST', '/api/v1/blocages', { apport: 'c_x' })).status, 400);
  assert.equal((await tom.call('POST', '/api/v1/blocages', { apport: anonyme })).status, 200);
  assert.deepEqual((await lire(tom)).data.apports.map((x) => x.id), [signe]);
  assert.equal((await tom.call('POST', '/api/v1/blocages', { apport: signe })).status, 200);
  assert.deepEqual((await lire(tom)).data.apports, []);
  assert.equal((await lire(device(w, env, { ip: '203.0.113.44' }))).data.apports.length, 2);
  // Merci et signalement d'un tiers, puis l'export de chacun.
  const ana = await membre(w, env, 'ana@example.com');
  await ana.call('POST', '/api/v1/apports/merci', { apport: signe });
  await ana.call('POST', '/api/v1/apports/signaler', { apport: anonyme, motif: 'pub' });
  const exp = (await lea.call('GET', '/api/v1/account/export')).data.communaute.apports;
  assert.deepEqual(exp.apports.map((x) => [x.id, x.type, x.etat, x.signe]), [[signe, 'info', 'visible', true], [anonyme, 'commentaire', 'visible', false], [enAttente, 'info', 'attente', false]]);
  assert.deepEqual((await ana.call('GET', '/api/v1/account/export')).data.communaute.apports.mercisDonnes.map((x) => x.apport), [signe]);
  // Retirer : seulement le sien, effacé pour de vrai avec ses « Merci » et ses signalements.
  assert.equal((await tom.call('POST', '/api/v1/apports/retirer', { id: signe })).status, 404);
  assert.deepEqual((await lea.call('POST', '/api/v1/apports/retirer', { id: signe })).data, { ok: true });
  assert.equal(compter(env, 'apport_mercis'), 0);
  assert.equal(compter(env, 'apports_spots'), 2);
  // Suppression du compte : plus rien de ses apports, ni des signalements qui les visaient.
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 1);
  const del = await lea.call('DELETE', '/api/v1/account');
  assert.equal(del.status, 200, JSON.stringify(del.data));
  assert.equal(compter(env, 'apports_spots'), 0);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 0);
  assert.deepEqual((await lire(ana)).data.apports, []);
});

test('tâche de nuit : apport sans décision après 30 jours refusé avec son exposé ; refusés effacés après 12 mois ; les visibles restent', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const garde = (await proposer(lea)).data.id, oublie = (await commenter(lea)).data.id;
  assert.equal((await decider(owner, 'publier_apport', garde)).status, 200);
  // Un signalement resté ouvert sur un apport que son auteur retire : le signaleur apprend que le contenu n'est plus en ligne.
  const parti = (await commenter(lea, { spot: SPOT2, texte: 'Un commentaire que son auteur retirera ensuite.' })).data.id;
  assert.equal((await decider(owner, 'publier_apport', parti)).status, 200);
  assert.equal((await tom.call('POST', '/api/v1/apports/signaler', { apport: parti, motif: 'pub' })).status, 202);
  assert.equal((await lea.call('POST', '/api/v1/apports/retirer', { id: parti })).status, 200);
  c.t += 29 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'apports_spots', "etat = 'attente'"), 1);
  await tom.login('tom@example.com'); // les sessions ont expiré avec le saut d'horloge
  assert.equal((await tom.call('GET', '/api/v1/signalements')).data.signalements[0].decision, 'contenu_retire');
  c.t += 2 * DAY;
  await w.scheduled({}, env);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, motif FROM apports_spots WHERE id = ?').get(oublie) }, { etat: 'refuse', motif: 'delai' });
  await lea.login('lea@example.com');
  const d = (await lea.call('GET', '/api/v1/decisions')).data.decisions.find((x) => x.cible.id === oublie);
  assert.deepEqual([d.cible.type, d.decision, d.motif, d.automatique], ['apport', 'refus', 'delai', 'decision']);
  assert.match(d.expose.regle.texte, /un apport à une fiche l’est après 30 jours/);
  c.t += 366 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'apports_spots', 'id = ?', oublie), 0);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat FROM apports_spots WHERE id = ?').get(garde) }, { etat: 'visible' });
});

test('sans la migration 0007 : service fermé, le reste de la communauté marche, la suppression du compte aussi', async () => {
  const w = createWorker(), env = await ouvert();
  for (const sql of ['DROP TABLE apport_mercis', 'DROP TABLE apports_spots']) env.DB.raw.exec(sql);
  const lea = await membre(w, env, 'lea@example.com');
  assert.equal((await lea.call('GET', '/api/v1/apports/etat')).data.ouvert, false);
  assert.deepEqual((await lire(lea)).data, VIDE);
  assert.equal((await proposer(lea)).status, 503);
  assert.deepEqual((await lea.call('GET', '/api/v1/apports/miens')).data, { ouvert: false, apports: [] });
  assert.equal((await lea.call('POST', '/api/v1/tribus', { id: nid('t'), nom: 'Essai', surnom: 'Léa' })).status, 201);
  assert.equal((await lea.call('GET', '/api/v1/account/export')).data.communaute.apports, null);
  await w.scheduled({}, env); // la nuit ne casse pas
  const owner = await membre(w, env, OWNER);
  assert.deepEqual((await owner.call('GET', '/api/v1/moderation')).data.apports, []);
  assert.equal((await owner.call('POST', '/api/v1/moderation', { action: 'publier_apport', cible: nid('c') })).status, 404);
  assert.equal((await lea.call('DELETE', '/api/v1/account')).status, 200);
});

test('hors du connecteur des agents, aucun texte membre rendu comme du HTML, aucune mention d’IA', () => {
  const src = (f) => readFileSync(new URL(`../server/ob-api/src/${f}`, import.meta.url), 'utf8');
  assert.ok(!/apports?_spots|apport_mercis/.test(src('mcp.js')), 'src/mcp.js ne lit jamais les apports');
  const apports = src('apports.js');
  // Un seul état de naissance : « attente ». Aucune insertion ne crée un apport déjà visible.
  assert.equal((apports.match(/INSERT INTO apports_spots/g) ?? []).length, 1);
  // Ses valeurs (VALUES, ou SELECT … WHERE pour une réponse, atomique) viennent d'une seule liste, née « attente ».
  assert.match(apports, /const valeurs = "\?1, \?2, \?3, \?4, \?5, \?6, \?7, \?8, \?9, \?10, \?11, \?12, \?13, \?14, \?15, \?16, \?17, \?18, \?19, \?20, 'attente', \?21, \?21";/);
  assert.equal((apports.match(/\$\{valeurs\}/g) ?? []).length, 2);
  assert.ok(!/'visible', \?21/.test(apports));
  assert.ok(!/\bIA\b|intelligence artificielle/.test(apports));
  // La page du fondateur écrit les textes des membres avec textContent (fonction « el »), jamais en HTML.
  const page = src('retours-moderation-page.js');
  assert.match(page, /liste\("apports"/);
  assert.ok(!/innerHTML\s*=\s*[^"'`]*x\.texte/.test(page));
});

/* Relecture indépendante du 14 déc. 2026 : les six corrections. */
test('un apport ne revient en ligne que par une relecture : masquer et rétablir bornés, date de vérification renouvelée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  const anon = device(w, env, { ip: '203.0.113.50' });
  const a = (await proposer(lea)).data.id;
  // Le public lit la date de vérification au mois (G4, GENS-CONTRAT.md) ; l'auteur la lit au jour dans « mes apports ».
  const verifieLe = async () => {
    assert.match((await lire(anon)).data.apports[0].verifieLe, /^\d{4}-\d{2}$/);
    await lea.login(lea.email);
    return (await lea.call('GET', '/api/v1/apports/miens')).data.apports.find((x) => x.id === a).verifieLe;
  };
  // En attente : ni « masquer » (personne ne l'a jamais vu), ni « rétablir ».
  assert.deepEqual((await decider(owner, 'masquer', a, { motif: 'faux' })).data, { error: 'statut_bloque' });
  assert.deepEqual((await decider(owner, 'retablir', a)).data, { error: 'statut_bloque' });
  assert.equal((await decider(owner, 'publier_apport', a)).status, 200);
  const premier = await verifieLe();
  // Déjà visible : « rétablir » n'a pas de sens.
  assert.deepEqual((await decider(owner, 'retablir', a)).data, { error: 'statut_bloque' });
  // Refusé après publication : ni masquer ni rétablir ne le remettent en ligne ; seul « publier » le fait.
  assert.equal((await decider(owner, 'refuser_apport', a, { motif: 'faux' })).status, 200);
  assert.deepEqual((await decider(owner, 'masquer', a, { motif: 'faux' })).data, { error: 'statut_bloque' });
  assert.deepEqual((await decider(owner, 'retablir', a)).data, { error: 'statut_bloque' });
  assert.deepEqual((await lire(anon)).data.apports, []);
  c.t += 3 * DAY;
  await owner.login(OWNER); // la session a expiré avec le saut d'horloge
  assert.equal((await decider(owner, 'publier_apport', a)).status, 200);
  const second = await verifieLe();
  assert.ok(second > premier, `${premier} puis ${second}`);
  // Masqué puis rétabli : le fondateur vient de le relire, la date de vérification est celle du jour.
  assert.equal((await decider(owner, 'masquer', a, { motif: 'faux' })).status, 200);
  c.t += 2 * DAY;
  await owner.login(OWNER);
  assert.equal((await decider(owner, 'retablir', a)).status, 200);
  const troisieme = await verifieLe();
  assert.ok(troisieme > second, `${second} puis ${troisieme}`);
  // La page du fondateur propose de rétablir un apport masqué.
  assert.match(readFileSync(new URL('../server/ob-api/src/retours-moderation-page.js', import.meta.url), 'utf8'), /x\.etat==="masque"\)b\.append\(bouton\("Rétablir \(vérifié\)","oui",\(\)=>agir\("retablir",x\.id\)\)/);
});

test('file pleine : les apports d’un compte restreint ne bloquent plus les autres membres', async () => {
  const w = createWorker(), env = await ouvert({ APPORTS_FILE_MAX: '2' });
  const owner = await membre(w, env, OWNER), abus = await membre(w, env, 'abus@example.com'), lea = await membre(w, env, 'lea@example.com');
  const un = (await commenter(abus, { texte: 'Premier commentaire pour remplir la file.' })).data.id;
  assert.equal((await commenter(abus, { spot: SPOT2, texte: 'Second commentaire pour remplir la file.' })).status, 201);
  assert.deepEqual((await commenter(lea)).data, { error: 'file_pleine' });
  assert.equal((await decider(owner, 'restreindre', un, { motif: 'pub', faits: 'Remplit la file de relecture avec des textes sans intérêt.' })).status, 200);
  assert.equal((await commenter(lea)).status, 201);
  // Le fondateur voit d'abord les apports des comptes qui peuvent publier, et sait lesquels viennent d'un compte restreint.
  const file = (await owner.call('GET', '/api/v1/moderation')).data.apports;
  assert.deepEqual(file.map((x) => x.restreint), [false, true, true]);
  assert.ok(!JSON.stringify(file).includes('user_id'));
});

test('doublons : deux longs textes qui commencent pareil ne sont pas confondus ; le même long texte l’est', async () => {
  const w = createWorker(), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com');
  const debut = 'Le chemin part du parking du phare, longe la dune sur la gauche, passe devant le poste de secours, puis descend vers la plage par un escalier en bois assez raide, glissant quand il a plu, avec une rampe du seul côté droit.';
  assert.ok(debut.length > 200);
  assert.equal((await proposer(lea, { rubrique: 'acces', texte: `${debut} En été, compte dix minutes de marche.` })).status, 201);
  assert.equal((await proposer(lea, { rubrique: 'acces', texte: `${debut} En hiver, le haut de l’escalier est souvent fermé.` })).status, 201);
  assert.deepEqual((await proposer(lea, { rubrique: 'acces', texte: `${debut}  En été, compte dix minutes de MARCHE.` })).data, { error: 'deja_propose' });
  assert.deepEqual((await proposer(lea, { spot: SPOT2, rubrique: 'acces', texte: `${debut} En été, compte dix minutes de marche.` })).data, { error: 'texte_refuse', raison: 'doublon' });
  assert.equal(compter(env, 'apports_spots', 'length(texte_norme) > 200'), 0);
});

test('tâche de nuit : les signalements traités d’un apport resté en ligne sont effacés après 12 mois', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const a = (await proposer(lea)).data.id;
  assert.equal((await decider(owner, 'publier_apport', a)).status, 200);
  assert.equal((await tom.call('POST', '/api/v1/apports/signaler', { apport: a, motif: 'faux', precision: 'Le parking est payant toute la journée.' })).status, 202);
  assert.equal((await decider(owner, 'classer_signalements', a)).status, 200);
  c.t += 364 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 1);
  c.t += 2 * DAY;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 0);
  assert.equal(compter(env, 'apports_spots', "etat = 'visible'"), 1);
});

test('motif « illegal » sur un apport : exactement comme RETOURS-CONTRAT.md § 12 (compte, explication, bonne foi, réouverture, « Mes signalements »)', async () => {
  const w = createWorker(), env = await ouvert();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com'), tom = await membre(w, env, 'tom@example.com');
  const ILLEGAL = { motif: 'illegal', explication: 'Ce texte donne le code d’accès d’une propriété privée fermée au public.', bonneFoi: true };
  const a = (await proposer(lea, { rubrique: 'acces' })).data.id;
  assert.equal((await decider(owner, 'publier_apport', a)).status, 200);
  const sig = (d, extra) => d.call('POST', '/api/v1/apports/signaler', { apport: a, ...extra });
  // Compte obligatoire ; explication de 10 à 1 000 caractères ; bonne foi = true exactement. Rien n'est enregistré avant.
  const anon = device(w, env, { ip: '203.0.113.47' });
  assert.deepEqual([(await sig(anon, ILLEGAL)).status, (await sig(anon, ILLEGAL)).data], [401, { error: 'compte_requis' }]);
  assert.deepEqual((await sig(tom, { motif: 'illegal', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', explication: 'court', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', explication: '          x', bonneFoi: true })).data, { error: 'explication_requise' });
  assert.deepEqual((await sig(tom, { motif: 'illegal', explication: 'x'.repeat(1001), bonneFoi: true })).data, { error: 'explication_trop_longue' });
  assert.equal((await sig(tom, { motif: 'illegal', explication: 'é'.repeat(1000), bonneFoi: true, apport: nid('c') })).status, 404, '1 000 caractères passent (apport inconnu ici)');
  assert.deepEqual((await sig(tom, { ...ILLEGAL, bonneFoi: 'oui' })).data, { error: 'bonne_foi_requise' });
  assert.deepEqual((await sig(tom, { ...ILLEGAL, bonneFoi: undefined })).data, { error: 'bonne_foi_requise' });
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 0, 'rien enregistré avant que tout soit valide');
  // Un premier signalement ordinaire, puis « illegal » par la même personne : la ligne devient « illegal », rouverte, même suivi.
  const s1 = (await sig(tom, { motif: 'faux' })).data.accuse;
  const s2 = (await sig(tom, ILLEGAL)).data.accuse;
  assert.deepEqual([s2.id, s2.motif, s2.etat, s2.cible], [s1.id, 'illegal', 'en_examen', { type: 'apport', id: a }]);
  const row = () => ({ ...env.DB.raw.prepare("SELECT motif, explication, bonne_foi_le > 0 AS bf, ouvert, avec_compte FROM signalements_contenus WHERE cible_type = 'apport' AND cible_id = ?").get(a) });
  assert.deepEqual(row(), { motif: 'illegal', explication: ILLEGAL.explication, bf: 1, ouvert: 1, avec_compte: 1 });
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'apport'"), 1);
  // « Mes signalements » : visible tout de suite, en examen ; jamais le nom de l'auteur.
  let suivi = (await tom.call('GET', '/api/v1/signalements')).data.signalements;
  assert.deepEqual(suivi.map((x) => [x.cible.type, x.cible.id, x.motif, x.etat, x.decision]), [['apport', a, 'illegal', 'en_examen', null]]);
  // Classé (maintenu), puis signalé de nouveau pour « illegal » : rouvert, le suivi repasse en examen. Un autre motif refait est ignoré.
  assert.equal((await decider(owner, 'classer_signalements', a)).status, 200);
  assert.equal((await tom.call('GET', '/api/v1/signalements')).data.signalements[0].decision, 'maintenu');
  assert.equal((await sig(tom, { motif: 'pub' })).data.accuse.etat, 'decide');
  assert.equal(row().ouvert, 0);
  const s3 = (await sig(tom, ILLEGAL)).data.accuse;
  assert.deepEqual([s3.id, s3.etat], [s1.id, 'en_examen']);
  assert.equal(row().ouvert, 1);
  assert.equal(compter(env, 'signalements_suivi'), 1);
  // Le fondateur voit l'apport signalé ; « illegal » exige les faits ; l'auteur reçoit l'exposé (règle : la loi), le signaleur la décision.
  assert.ok((await owner.call('GET', '/api/v1/moderation')).data.apports.some((x) => x.id === a && x.signale === 1));
  assert.deepEqual((await decider(owner, 'masquer', a, { motif: 'illegal' })).data, { error: 'faits_requis' });
  assert.equal((await decider(owner, 'masquer', a, { motif: 'illegal', faits: 'Le texte publie un code d’accès privé (article 323-1 du Code pénal).' })).status, 200);
  suivi = (await tom.call('GET', '/api/v1/signalements')).data.signalements;
  assert.deepEqual([suivi[0].decision, suivi[0].expose.regle.source], ['retire', 'loi']);
  assert.ok(!JSON.stringify(suivi).includes('lea@example.com') && !JSON.stringify(suivi).includes(await subDe('lea@example.com')));
  const d = (await lea.call('GET', '/api/v1/decisions')).data.decisions.find((x) => x.cible.id === a && x.decision === 'masquage');
  assert.deepEqual([d.motif, d.expose.regle.source, d.expose.faits], ['illegal', 'loi', 'Le texte publie un code d’accès privé (article 323-1 du Code pénal).']);
  // Chacun ne lit que les siens : l'auteur n'a aucun signalement, le signaleur aucune décision.
  assert.deepEqual((await lea.call('GET', '/api/v1/signalements')).data.signalements, []);
  assert.deepEqual((await tom.call('GET', '/api/v1/decisions')).data, { decisions: [], nonLues: 0 });
  // Marquer comme lu : seulement ses propres exposés.
  const nl = (await lea.call('GET', '/api/v1/decisions')).data.nonLues;
  assert.ok(nl >= 1);
  assert.deepEqual((await tom.call('POST', '/api/v1/decisions/lues', { ids: [d.id] })).data, { ok: true, nonLues: 0 });
  assert.equal((await lea.call('GET', '/api/v1/decisions')).data.nonLues, nl, 'un autre compte ne marque rien');
  assert.deepEqual((await lea.call('POST', '/api/v1/decisions/lues', { ids: [d.id] })).data, { ok: true, nonLues: nl - 1 });
  assert.deepEqual((await lea.call('POST', '/api/v1/decisions/lues', { tous: true })).data, { ok: true, nonLues: 0 });
  assert.equal((await lea.call('POST', '/api/v1/decisions/lues', { ids: ['x'] })).status, 400);
});
