/* Worker ob-api : « Ils y étaient » (retours des membres sur les spots), contrat de server/ob-api/RETOURS-CONTRAT.md.
   D1 simulée par node:sqlite avec les vraies migrations, Guard réel, R2 simulé en mémoire. Aucun appel réseau.
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from '../server/ob-api/src/index.js';
import SPOTS from '../server/ob-api/src/spots-retours.js';
import { devEnv, device, serverDir, ORIGIN } from './ob-api-helpers.mjs';
import { jpegAvecExif } from './retours-fixtures.mjs';

const DAY = 86_400_000;
const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
const clock = () => { const c = { t: Date.UTC(2026, 11, 8, 9) }; c.now = () => c.t; return c; };
let seq = 0;
const rid = () => 'r_' + String(++seq).padStart(4, '0') + 'abcdefghijkl' + Math.random().toString(36).slice(2, 8).padEnd(6, 'x');
const SPOT_DOUX = Object.keys(SPOTS).find((k) => SPOTS[k] <= 1);
const SPOT_DUR = Object.keys(SPOTS).find((k) => SPOTS[k] >= 3);
const SPOT_AUTRE = Object.keys(SPOTS).filter((k) => SPOTS[k] <= 1)[1];

/** Même formule que le faux fournisseur d'identité (server/ob-api/src/identity.js, devUserId). */
async function subDe(email) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ob-dev|${email}`)));
  const h = [...d.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
function fakeR2({ panne = false } = {}) {
  const m = new Map();
  return {
    m,
    async put(k, v, o) { if (panne) throw Error('r2'); m.set(k, { bytes: new Uint8Array(v), type: o?.httpMetadata?.contentType }); },
    async get(k) { const x = m.get(k); return x ? { body: x.bytes } : null; },
    async delete(keys) { if (panne) throw Error('r2'); for (const k of [].concat(keys)) m.delete(k); },
  };
}
const OWNER = 'fondateur@example.com';
async function retEnv(extra = {}) {
  return devEnv({ RETOURS_OUVERTS: '1', OWNER_SUB: await subDe(OWNER), ...extra });
}
let ipn = 0;
async function membre(w, env, email, { profil = true, pseudo } = {}) {
  const d = device(w, env, { ip: `198.51.100.${(++ipn % 250) + 1}` });
  const r = await d.login(email);
  assert.equal(r.status, 200);
  if (profil) {
    const p = await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true, age18: true, activites: ['surf'], niveau: 'intermediaire', ...(pseudo ? { pseudo } : {}) });
    assert.equal(p.status, 200, JSON.stringify(p.data));
  }
  return d;
}
function corps(extra = {}) {
  return {
    id: rid(), spot: SPOT_DOUX, date: '2026-12-07', moment: 'matin', activite: 'surf', niveau: 'intermediaire',
    choix: { taille: 'epaule', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde', courant: 'leger' },
    note: 4, ressenti: 'cordes', points: ['vagues_propres'], alertes: ['courant_fort'], signe: false, ...extra,
  };
}
const lire = (d, spot = SPOT_DOUX, q = '') => d.call('GET', `/api/v1/retours?spot=${spot}${q}`);
const compter = (env, table) => env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;

test('fermé par défaut : wrangler.toml livre RETOURS_OUVERTS="0" et la liaison R2 en commentaire', () => {
  const toml = readFileSync(join(serverDir, 'wrangler.toml'), 'utf8');
  assert.match(toml, /^RETOURS_OUVERTS = "0"$/m);
  assert.match(toml, /^OUVERTURE_PUBLIQUE = ""$/m);
  assert.doesNotMatch(toml, /^\[\[r2_buckets\]\]/m);
  assert.match(toml, /^# binding = "RETOURS_PHOTOS"$/m);
  assert.doesNotMatch(toml, /^OWNER_SUB\s*=/m);
});

test('fermé : lecture vide (200, ouvert:false), écritures 503 retours_fermes, état « fermé » ; tout autre valeur que "1" = fermé', async () => {
  const w = createWorker();
  for (const v of [undefined, '0', 'oui', 'true', ' 1x']) {
    const env = devEnv(v === undefined ? {} : { RETOURS_OUVERTS: v });
    const d = await membre(w, env, 'lea@example.com', { profil: false });
    const r = await lire(d);
    assert.equal(r.status, 200);
    assert.deepEqual({ ...r.data, genere: 0 }, { spot: SPOT_DOUX, ouvert: false, synthese: null, recents24h: [], recents: [], suite: null, genere: 0 });
    assert.deepEqual((await d.call('GET', '/api/v1/retours/etat')).data.ouvert, false);
    const p = await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true });
    assert.deepEqual([p.status, p.data.error], [503, 'retours_fermes']);
    const pub = await d.call('POST', '/api/v1/retours', corps());
    assert.deepEqual([pub.status, pub.data.error], [503, 'retours_fermes']);
    assert.equal((await d.call('POST', '/api/v1/retours/signaler', { retour: rid(), motif: 'faux' })).status, 503);
    assert.equal(compter(env, 'retours'), 0);
  }
});

test('migration 0003 absente (Worker déployé avant) : fermé proprement, la suppression du compte marche toujours', async () => {
  const w = createWorker(), env = await retEnv();
  // Sans 0003, il n'y a pas non plus 0004 (qui s'appuie sur elle) : on retire d'abord les tables de l'étape 2.
  for (const t of ['tribu_exclus', 'tribu_fermetures', 'tribu_sac', 'tribu_dispos', 'tribu_votes', 'tribu_spots', 'tribu_invitations', 'pepite_tribus', 'tribu_membres', 'tribus', 'gardiens_spots',
    'signalements_contenus', 'alertes_locales', 'secret_demandes', 'pepite_mercis', 'pepite_photos', 'pepites', 'reponse_mercis'])
    env.DB.raw.exec(`DROP TABLE ${t}`);
  for (const t of ['reponses_questions', 'questions_spots', 'journal_moderation', 'spots_sans_retours', 'syntheses_spots', 'blocages', 'retour_signalements', 'retour_mercis', 'photos_a_effacer', 'retour_photos', 'retours', 'profils_publics'])
    env.DB.raw.exec(`DROP TABLE ${t}`);
  const d = await membre(w, env, 'lea@example.com', { profil: false });
  assert.equal((await lire(d)).data.ouvert, false);
  assert.equal((await d.call('GET', '/api/v1/retours/etat')).data.ouvert, false);
  assert.equal((await d.call('POST', '/api/v1/retours', corps())).status, 503);
  const exp = await d.call('GET', '/api/v1/account/export');
  assert.equal(exp.status, 200); assert.equal(exp.data.retours, null);
  const del = await d.call('DELETE', '/api/v1/account');
  assert.equal(del.status, 200);
  await w.scheduled({}, env);
});

test('publier : profil, règles et âge (15 ans et plus) exigés ; puis 201, renvoi sans doublon, 1 par spot et par jour', async () => {
  const w = createWorker(), env = await retEnv();
  const d = await membre(w, env, 'lea@example.com', { profil: false });
  const anon = device(w, env, { ip: '203.0.113.50' });
  assert.equal((await anon.call('POST', '/api/v1/retours', corps())).status, 401);
  assert.deepEqual((await d.call('POST', '/api/v1/retours', corps())).data, { error: 'profil_requis' });
  assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { age15: true })).data, { error: 'regles_requises' });
  assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12' })).data, { error: 'age_requis' });
  assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: false })).data, { error: 'age_requis' });
  assert.deepEqual((await d.call('PUT', '/api/v1/profil/moi', { regles: '2025-01', age15: true })).data, { error: 'regles_perimees' });
  const p = await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true });
  assert.equal(p.status, 200);
  // Nouveau profil : privé par défaut, champ par champ (GENS-CONTRAT.md § 4.2, migration 0010).
  assert.deepEqual(p.data.profil, { pseudo: null, activites: [], niveau: null, fondateur: true, regles: '2026-12', restreint: false, creeLe: p.data.profil.creeLe,
    visibilite: { activites: 'personne', niveau: 'personne', passeport: 'personne' } });
  const b = corps({ conseil: 'Le parking du nord est gratuit avant 9 h.' });
  const r = await d.call('POST', '/api/v1/retours', b);
  assert.equal(r.status, 201); assert.deepEqual(r.data, { id: b.id, etat: 'visible', conseil: 'attente' });
  const again = await d.call('POST', '/api/v1/retours', b);
  assert.equal(again.status, 200); assert.deepEqual(again.data, { id: b.id, etat: 'visible', conseil: 'attente' });
  const meme = await d.call('POST', '/api/v1/retours', corps());
  assert.deepEqual([meme.status, meme.data.error], [409, 'deja_publie']);
  // Un autre membre ne peut pas « reprendre » un id existant.
  const m = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await m.call('POST', '/api/v1/retours', b)).data, { error: 'deja_publie' });
  assert.equal(compter(env, 'retours'), 1);
  // Signer exige un pseudo.
  assert.deepEqual((await d.call('POST', '/api/v1/retours', corps({ date: '2026-12-06', signe: true }))).data, { error: 'pseudo_requis' });
});

test('publier : validation stricte (listes fermées, 30 jours au plus, spot du catalogue, 3 pastilles au plus)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await retEnv();
  const d = await membre(w, env, 'lea@example.com');
  const mauvais = [
    { spot: 'mon-spot-secret' }, { spot: 'A B' }, { date: jour(c.t - 31 * DAY) }, { date: jour(c.t + 3 * DAY) }, { date: '2026-02-30' },
    { moment: 'nuit' }, { activite: 'jetski' }, { niveau: 'pro' }, { note: 6 }, { note: 3.5 }, { ressenti: 'facile' },
    { choix: { taille: 'enorme' } }, { choix: { gps: '43.6' } }, { choix: [] }, { points: ['facile'] }, { points: ['vagues_propres', 'vagues_propres'] },
    { points: ['vagues_propres', 'longues_vagues', 'plusieurs_pics', 'eau_claire'] }, { alertes: ['sans_danger'] }, { signe: 'oui' }, { id: 'x' },
  ];
  for (const m of mauvais) {
    const r = await d.call('POST', '/api/v1/retours', corps(m));
    assert.equal(r.status, 400, JSON.stringify(m));
    assert.ok(['champ_invalide', 'spot_inconnu'].includes(r.data.error), JSON.stringify(m));
  }
  // « Je ne sais pas » = valeur absente ou null.
  const ok = await d.call('POST', '/api/v1/retours', corps({ choix: { taille: null, foule: 'personne' }, points: [], alertes: [], moment: null }));
  assert.equal(ok.status, 201);
  assert.ok((await d.call('POST', '/api/v1/retours', 'x'.repeat(3000))).status === 413);
});

test('conseil : refusé tout de suite avec sa raison (422), même texte sur un autre spot refusé, étiquette « prudence »', async () => {
  const w = createWorker(), env = await retEnv();
  const d = await membre(w, env, 'lea@example.com');
  const r = await d.call('POST', '/api/v1/retours', corps({ conseil: 'Tout sur surfshop.com' }));
  assert.deepEqual([r.status, r.data], [422, { error: 'conseil_refuse', raison: 'lien' }]);
  assert.equal(compter(env, 'retours'), 0);
  assert.equal((await d.call('POST', '/api/v1/retours', corps({ conseil: 'Mérous au pied du tombant.' }))).status, 201);
  const doublon = await d.call('POST', '/api/v1/retours', corps({ spot: SPOT_AUTRE, conseil: 'Mérous au pied du tombant !' }));
  assert.deepEqual(doublon.data, { error: 'conseil_refuse', raison: 'doublon' });
  await d.call('POST', '/api/v1/retours', corps({ spot: SPOT_AUTRE, conseil: 'Spot facile, sans danger' }));
  const row = env.DB.raw.prepare('SELECT etiquettes, conseil_etat FROM retours WHERE spot_id = ?').get(SPOT_AUTRE);
  assert.deepEqual([JSON.parse(row.etiquettes), row.conseil_etat], [['prudence'], 'attente']);
});

test('lecture publique : contrat, aucun identifiant de compte ni e-mail, conseil seulement après validation, filtre par niveau, pages', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await retEnv();
  const owner = await membre(w, env, OWNER);
  const emails = ['a1@example.com', 'a2@example.com', 'a3@example.com', 'a4@example.com', 'a5@example.com', 'a6@example.com'];
  const ids = [];
  for (const [i, e] of emails.entries()) {
    const d = await membre(w, env, e, { pseudo: `membre_${i}` });
    const b = corps({ date: jour(c.t - i * DAY), niveau: i % 2 ? 'expert' : 'debutant', note: 3 + (i % 3), signe: i === 0, conseil: i === 0 ? 'Le parking du nord est gratuit avant 9 h.' : undefined });
    assert.equal((await d.call('POST', '/api/v1/retours', b)).status, 201);
    ids.push(b.id);
  }
  const anon = device(w, env, { origin: null, ip: '203.0.113.9' });
  const r = await lire(anon);
  assert.equal(r.status, 200);
  assert.equal(r.res.headers.get('cache-control'), 'public, max-age=60');
  assert.equal(r.data.ouvert, true);
  assert.equal(r.data.synthese.retours, 6); assert.equal(r.data.synthese.auteurs, 6); assert.equal(typeof r.data.synthese.note, 'number');
  assert.equal(r.data.recents.length, 6);
  // Rangés au mois puis par identifiant, jamais au jour (G4, GENS-CONTRAT.md) : on retrouve chacun par son id.
  const premier = r.data.recents.find((x) => x.id === ids[0]);
  // Jamais le nombre de « Merci » (GENS-CONTRAT.md § 2.5) : seulement l'état du bouton de la personne qui lit.
  assert.deepEqual(Object.keys(premier).sort(), ['activite', 'alertes', 'auteur', 'choix', 'conseil', 'date', 'id', 'monMerci', 'moment', 'note', 'photos', 'points', 'ressenti', 'spot'].sort());
  assert.match(premier.auteur.h, /^[0-9a-f]{20}$/);
  assert.equal(premier.auteur.pseudo, 'membre_0'); assert.equal(premier.auteur.fondateur, true);
  assert.equal(premier.conseil, null, 'conseil invisible tant que le fondateur ne l’a pas validé');
  assert.equal(r.data.recents.find((x) => x.id === ids[1]).auteur.pseudo, null, 'retour non signé : pas de pseudo');
  const brut = JSON.stringify(r.data);
  for (const e of emails) { assert.ok(!brut.includes(e)); assert.ok(!brut.includes(await subDe(e))); }
  assert.ok(!brut.includes('user_id'));
  // Validation du conseil par le fondateur.
  assert.equal((await owner.call('POST', '/api/v1/moderation', { action: 'publier_conseil', cible: ids[0] })).status, 200);
  assert.equal((await lire(anon)).data.recents.find((x) => x.id === ids[0]).conseil, 'Le parking du nord est gratuit avant 9 h.');
  // Filtre par niveau, pages de 2 avec curseur.
  const exp = await lire(anon, SPOT_DOUX, '&niveau=expert');
  assert.ok(exp.data.recents.length === 3 && exp.data.recents.every((x) => x.auteur.niveau === 'expert'));
  const p1 = await lire(anon, SPOT_DOUX, '&n=2');
  assert.equal(p1.data.recents.length, 2); assert.ok(p1.data.suite);
  const p2 = await lire(anon, SPOT_DOUX, `&n=2&apres=${p1.data.suite}`);
  assert.equal(p2.data.recents.length, 2); assert.deepEqual(p2.data.recents24h, []);
  assert.ok(!p2.data.recents.some((x) => p1.data.recents.some((y) => y.id === x.id)));
  for (const q of ['&niveau=pro', '&apres=nimporte', '']) assert.equal((await anon.call('GET', `/api/v1/retours?spot=${q === '' ? '' : SPOT_DOUX}${q}`)).status, 400);
  assert.equal((await lire(anon, 'spot-inexistant')).status, 404);
  // Jamais d'écran vide : un spot sans retour répond des zéros.
  const vide = await lire(anon, SPOT_AUTRE);
  assert.deepEqual([vide.data.ouvert, vide.data.synthese.retours, vide.data.recents.length], [true, 0, 0]);
});

test('« Merci, ça m’a aidé » : un par compte, retirable, jamais sur son propre retour', async () => {
  const w = createWorker(), env = await retEnv();
  const a = await membre(w, env, 'lea@example.com'), b = await membre(w, env, 'marco@example.com');
  const x = corps();
  await a.call('POST', '/api/v1/retours', x);
  assert.deepEqual((await a.call('POST', '/api/v1/retours/merci', { retour: x.id })).data, { error: 'propre_retour' });
  // Jamais le nombre de « Merci » (GENS-CONTRAT.md § 2.5) : la réponse et la lecture ne disent que l'état du bouton.
  assert.deepEqual((await b.call('POST', '/api/v1/retours/merci', { retour: x.id })).data, { ok: true, merci: true });
  assert.deepEqual((await b.call('POST', '/api/v1/retours/merci', { retour: x.id })).data, { ok: true, merci: true });
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM retour_mercis').get().n, 1, 'un par compte');
  assert.deepEqual([(await lire(b)).data.recents[0].monMerci, (await lire(a)).data.recents[0].monMerci], [true, false]);
  assert.ok(!('mercis' in (await lire(b)).data.recents[0]));
  assert.deepEqual((await b.call('POST', '/api/v1/retours/merci', { retour: x.id, merci: false })).data, { ok: true, merci: false });
  assert.equal((await lire(b)).data.recents[0].monMerci, false);
  assert.equal((await b.call('POST', '/api/v1/retours/merci', { retour: rid() })).status, 404);
});

test('signalements : 3 comptes masquent le retour, les signalements sans compte ne masquent jamais, « conseil dangereux » sur un spot à 3-4', async () => {
  const w = createWorker(), env = await retEnv();
  const auteur = await membre(w, env, 'lea@example.com');
  const x = corps();
  await auteur.call('POST', '/api/v1/retours', x);
  assert.deepEqual((await auteur.call('POST', '/api/v1/retours/signaler', { retour: x.id, motif: 'faux' })).data, { error: 'propre_retour' });
  for (let i = 0; i < 4; i++) {
    const anon = device(w, env, { origin: null, ip: `192.0.2.${i + 10}` });
    assert.equal((await anon.call('POST', '/api/v1/retours/signaler', { retour: x.id, motif: 'insulte' })).status, 202);
  }
  assert.equal((await lire(auteur)).data.recents.length, 1, 'sans compte : jamais de masquage automatique');
  for (const e of ['s1@example.com', 's2@example.com']) {
    const s = await membre(w, env, e, { profil: false });
    assert.equal((await s.call('POST', '/api/v1/retours/signaler', { retour: x.id, motif: 'faux', precision: 'Il n’y était pas.' })).status, 202);
  }
  assert.equal((await lire(auteur)).data.recents.length, 1);
  const s3 = await membre(w, env, 's3@example.com', { profil: false });
  await s3.call('POST', '/api/v1/retours/signaler', { retour: x.id, motif: 'faux' });
  assert.equal((await lire(auteur)).data.recents.length, 0, '3 comptes différents : masqué');
  assert.equal((await lire(auteur)).data.synthese.retours, 0);
  const mien = (await auteur.call('GET', '/api/v1/retours/miens')).data.retours[0];
  assert.deepEqual([mien.etat, mien.motif], ['masque', 'signalements']);
  // Spot à 3 ou 4 sur 4 : un seul « conseil dangereux » masque le conseil, les choix restent visibles.
  const y = corps({ spot: SPOT_DUR, activite: 'surf', conseil: 'Passe par les rochers à marée basse.' });
  await auteur.call('POST', '/api/v1/retours', y);
  const owner = await membre(w, env, OWNER);
  await owner.call('POST', '/api/v1/moderation', { action: 'publier_conseil', cible: y.id });
  assert.ok((await lire(auteur, SPOT_DUR)).data.recents[0].conseil);
  await s3.call('POST', '/api/v1/retours/signaler', { retour: y.id, motif: 'danger' });
  const apres = (await lire(auteur, SPOT_DUR)).data.recents;
  assert.equal(apres.length, 1); assert.equal(apres[0].conseil, null);
  // Mauvais motifs.
  assert.equal((await s3.call('POST', '/api/v1/retours/signaler', { retour: y.id, motif: 'jaloux' })).status, 400);
});

test('masquer un auteur : par l’id du retour, le serveur filtre la lecture, réversible, jamais soi-même ; un retour anonyme seul', async () => {
  const w = createWorker(), env = await retEnv();
  const a = await membre(w, env, 'lea@example.com'), b = await membre(w, env, 'marco@example.com');
  const x1 = corps(), x2 = corps({ spot: SPOT_AUTRE });
  await a.call('POST', '/api/v1/retours', x1);
  await a.call('POST', '/api/v1/retours', x2);
  const y = corps({ spot: SPOT_AUTRE, date: '2026-12-06' });
  await b.call('POST', '/api/v1/retours', y);
  const avant = await lire(b);
  assert.equal(avant.res.headers.get('cache-control'), 'private, no-store', 'avec un compte : jamais de cache partagé');
  const bl = await b.call('POST', '/api/v1/blocages', { retour: x1.id });
  assert.equal(bl.status, 200); assert.equal(bl.data.auteurs.length, 1);
  const cle = bl.data.auteurs[0];
  assert.match(cle, /^[0-9a-f]{20}$/);
  assert.notEqual(cle, avant.data.recents[0].auteur.h, 'la clé de masque n’est jamais une empreinte publique');
  assert.deepEqual((await b.call('GET', '/api/v1/blocages')).data, { auteurs: [cle] });
  // Retour NON signé : le serveur retire CE retour seulement. Une clé commune à tous ses retours anonymes dirait, en
  // masquant deux retours, s'ils viennent de la même personne (relecture adverse du 8 déc.) ; les siens restent.
  assert.deepEqual((await lire(b)).data.recents, []);
  assert.deepEqual((await lire(b, SPOT_AUTRE)).data.recents.map((r) => r.id).sort(), [x2.id, y.id].sort());
  const bl2 = await b.call('POST', '/api/v1/blocages', { retour: x2.id });
  assert.equal(bl2.data.auteurs.length, 2, 'deux retours anonymes du même auteur : deux clés, rien ne les relie');
  assert.deepEqual((await b.call('POST', '/api/v1/blocages', { auteur: bl2.data.auteurs.find((k) => k !== cle), masque: false })).data, { auteurs: [cle] });
  const anon = device(w, env, { origin: null, ip: '203.0.113.77' });
  assert.equal((await lire(anon)).data.recents.length, 1, 'les autres lecteurs voient toujours le retour');
  assert.deepEqual((await b.call('POST', '/api/v1/blocages', { auteur: cle, masque: false })).data, { auteurs: [] });
  assert.equal((await lire(b)).data.recents.length, 1);
  await b.call('POST', '/api/v1/blocages', { retour: x1.id });
  assert.deepEqual((await b.call('POST', '/api/v1/blocages', { tous: true, masque: false })).data, { auteurs: [] });
  assert.equal((await b.call('POST', '/api/v1/blocages', { retour: y.id })).status, 400, 'jamais soi-même');
  assert.equal((await b.call('POST', '/api/v1/blocages', { retour: rid() })).status, 404);
  assert.equal((await b.call('POST', '/api/v1/blocages', { auteur: 'pas-une-empreinte' })).status, 400);
  assert.equal((await b.call('POST', '/api/v1/blocages', { auteur: avant.data.recents[0].auteur.h })).status, 400, 'une empreinte publique ne sert plus à masquer');
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM blocages').all()).includes(await subDe('lea@example.com')));
});

test('vie privée : un retour non signé ne partage AUCUN champ d’auteur avec les retours signés (ni avec les autres non signés)', async () => {
  const w = createWorker(), env = await retEnv();
  const a = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), b = await membre(w, env, 'marco@example.com');
  const s1 = corps({ signe: true });
  const n1 = corps({ date: '2026-12-05' }), n2 = corps({ spot: SPOT_AUTRE, date: '2026-12-05' });
  for (const x of [s1, n1, n2]) assert.equal((await a.call('POST', '/api/v1/retours', x)).status, 201); // 3 par minute au plus
  const anon = device(w, env, { origin: null, ip: '203.0.113.78' });
  const tous = [...(await lire(anon)).data.recents, ...(await lire(anon, SPOT_AUTRE)).data.recents];
  const par = Object.fromEntries(tous.map((r) => [r.id, r.auteur]));
  assert.equal(par[s1.id].pseudo, 'Lea_surf');
  for (const n of [n1, n2]) {
    assert.equal(par[n.id].pseudo, null); assert.equal(par[n.id].fondateur, false);
    assert.notEqual(par[n.id].h, par[s1.id].h);
  }
  assert.notEqual(par[n1.id].h, par[n2.id].h, 'deux retours anonymes de la même personne ne se relient pas');
  // Masquer depuis un retour anonyme ne fait disparaître ni ses retours signés (sinon le masque trahirait le pseudo), ni
  // ses autres retours anonymes (sinon il dirait qu'ils sont du même auteur).
  await b.call('POST', '/api/v1/blocages', { retour: n1.id });
  const vus = [...(await lire(b)).data.recents, ...(await lire(b, SPOT_AUTRE)).data.recents].map((r) => r.id).sort();
  assert.deepEqual(vus, [s1.id, n2.id].sort());
});

test('profil public = passeport : pseudo unique, retours SIGNÉS seulement, badge fondateur, aucune liste de spots (GENS-CONTRAT.md § 4.2)', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await retEnv({ OUVERTURE_PUBLIQUE: '2026-12-08' });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  // Nouveau profil privé par défaut (GENS-CONTRAT.md § 4.2) : Lea rend public son passeport, champ par champ.
  assert.equal((await lea.call('PUT', '/api/v1/profil/moi', { visibilite: { activites: 'tous', niveau: 'tous', passeport: 'tous' } })).status, 200);
  assert.equal((await lea.call('GET', '/api/v1/profil/moi')).data.profil.fondateur, false, 'compte créé le jour même de l’ouverture : pas fondateur');
  c.t -= 10 * DAY;
  const env2 = await retEnv({ OUVERTURE_PUBLIQUE: '2026-12-08' });
  const ancien = await membre(w, env2, 'ancien@example.com', { pseudo: 'Ancien' });
  assert.equal((await ancien.call('GET', '/api/v1/profil/moi')).data.profil.fondateur, true);
  c.t += 10 * DAY;
  const marco = await membre(w, env, 'marco@example.com');
  assert.deepEqual((await marco.call('PUT', '/api/v1/profil/moi', { pseudo: 'lea_SURF' })).data, { error: 'pseudo_pris' });
  assert.deepEqual((await marco.call('PUT', '/api/v1/profil/moi', { pseudo: 'Poulpy' })).data, { error: 'pseudo_refuse', raison: 'reserve' });
  await lea.call('POST', '/api/v1/retours', corps({ signe: true, date: '2026-12-07' }));
  await lea.call('POST', '/api/v1/retours', corps({ signe: true, date: '2026-12-06' }));
  await lea.call('POST', '/api/v1/retours', corps({ spot: SPOT_AUTRE, signe: false }));
  const anon = device(w, env, { origin: null, ip: '203.0.113.20' });
  const p = await anon.call('GET', '/api/v1/profil?pseudo=LEA_SURF');
  assert.equal(p.status, 200);
  // verifie (badge des écoles, clubs, shapers) et gardien (vrai s'il est Gardien d'un spot, jamais la liste : G4) : ajouts de l'étape 2 (migration 0004).
  // « A aidé des voyageurs » (aide) remplace le nombre de « Merci » (GENS-CONTRAT.md § 4.1) ; vu : niveau servi.
  assert.deepEqual(p.data, { pseudo: 'Lea_surf', activites: ['surf'], niveau: 'intermediaire', fondateur: false, verifie: false, gardien: false, membreDepuis: '2026-12', retours: 2, aide: false, vu: 'tous' });
  // Ses spots ne sont plus que dans GET /profil/moi, pour elle seule, « dernier » au mois.
  const miens = (await lea.call('GET', '/api/v1/profil/moi')).data.profil.spots;
  assert.deepEqual(miens.find((x) => x.id === SPOT_DOUX), { id: SPOT_DOUX, n: 2, dernier: '2026-12' });
  assert.equal(miens.length, 2);
  assert.ok(!JSON.stringify(p.data).includes(SPOT_AUTRE), 'un retour non signé ne rejoint jamais le pseudo');
  assert.equal((await anon.call('GET', '/api/v1/profil?pseudo=inconnu')).status, 404);
  // Retirer son pseudo : plus aucun retour signé.
  await lea.call('PUT', '/api/v1/profil/moi', { pseudo: null });
  assert.equal((await lire(anon)).data.recents.every((x) => x.auteur.pseudo === null), true);
});

test('photos : fermées sans la liaison R2 ; sinon 1 à 3 par retour, type et taille vérifiés, métadonnées retirées, invisibles avant validation', async () => {
  const w = createWorker();
  const sansR2 = await retEnv();
  const d0 = await membre(w, sansR2, 'lea@example.com');
  const x0 = corps(); await d0.call('POST', '/api/v1/retours', x0);
  assert.deepEqual((await d0.call('POST', '/api/v1/retours/photos/demande', { retour: x0.id, type: 'image/jpeg', octets: 1000 })).data, { error: 'photos_fermees' });
  assert.equal((await d0.call('GET', '/api/v1/retours/etat')).data.photos, false);

  const r2 = fakeR2(), env = await retEnv({ RETOURS_PHOTOS: r2 });
  const d = await membre(w, env, 'lea@example.com');
  const autre = await membre(w, env, 'marco@example.com');
  const x = corps(); await d.call('POST', '/api/v1/retours', x);
  assert.equal((await d.call('GET', '/api/v1/retours/etat')).data.photos, true);
  assert.deepEqual((await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/gif', octets: 10 })).data, { error: 'photo_type' });
  assert.deepEqual((await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 3_000_000 })).data, { error: 'photo_trop_lourde' });
  assert.equal((await autre.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 10 })).status, 404);
  const dem = await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 200 });
  assert.equal(dem.status, 201); assert.equal(dem.data.rang, 1); assert.match(dem.data.photo, /^p_[0-9a-f]{24}$/);
  const envoyer = (dev, url, octets, type = 'image/jpeg') => w.fetch(new Request('http://localhost:8787' + url, {
    method: 'PUT', body: octets,
    headers: { origin: ORIGIN, 'x-ob-csrf': '1', 'content-type': type, 'cf-connecting-ip': '198.51.100.200', cookie: Object.entries(dev.jar).map(([k, v]) => `${k}=${v}`).join('; ') },
  }), env);
  assert.equal((await envoyer(autre, dem.data.envoi, jpegAvecExif())).status, 404, 'la place est à son auteur seulement');
  assert.equal((await envoyer(d, dem.data.envoi, jpegAvecExif(), 'image/png')).status, 415);
  assert.equal((await envoyer(d, dem.data.envoi, new TextEncoder().encode('<svg onload=alert(1)></svg>'))).status, 415);
  const ok = await envoyer(d, dem.data.envoi, jpegAvecExif());
  assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), { photo: dem.data.photo, etat: 'attente' });
  const stocke = [...r2.m.values()][0];
  assert.equal(stocke.type, 'image/jpeg');
  assert.ok(!Buffer.from(stocke.bytes).includes(Buffer.from('GPS')), 'position retirée avant stockage');
  assert.equal((await envoyer(d, dem.data.envoi, jpegAvecExif())).status, 409, 'une place ne sert qu’une fois');
  // Invisible au public tant que le fondateur n'a pas validé.
  const anon = device(w, env, { origin: null, ip: '203.0.113.21' });
  assert.deepEqual((await lire(anon)).data.recents[0].photos, []);
  assert.equal((await anon.call('GET', `/api/v1/retours/photo?id=${dem.data.photo}`)).status, 404);
  const owner = await membre(w, env, OWNER);
  const file = (await owner.call('GET', '/api/v1/moderation')).data;
  assert.equal(file.photos.length, 1);
  const vue = await owner.call('GET', file.photos[0].url);
  assert.equal(vue.status, 200); assert.equal(vue.res.headers.get('cache-control'), 'no-store');
  assert.equal((await autre.call('GET', file.photos[0].url)).status, 404, 'file réservée au fondateur');
  await owner.call('POST', '/api/v1/moderation', { action: 'valider_photo', cible: dem.data.photo });
  const pub = (await lire(anon)).data.recents[0].photos;
  assert.deepEqual(pub, [{ id: dem.data.photo, url: `/api/v1/retours/photo?id=${dem.data.photo}` }]);
  const img = await anon.call('GET', pub[0].url);
  assert.equal(img.status, 200); assert.equal(img.res.headers.get('content-type'), 'image/jpeg'); assert.equal(img.res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(img.res.headers.get('cross-origin-resource-policy'), 'cross-origin', 'lisible par l’app iPhone (capacitor://localhost)');
  assert.equal(img.res.headers.get('cache-control'), 'public, max-age=300', 'une photo retirée ne reste pas une journée en cache');
  assert.equal(vue.res.headers.get('cross-origin-resource-policy'), 'same-site', 'la file de modération reste du même site');
  // Trois au plus ; une photo refusée libère sa place.
  const d2 = await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/png', octets: 10 });
  const d3 = await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/webp', octets: 10 });
  assert.deepEqual([d2.data.rang, d3.data.rang], [2, 3]);
  assert.deepEqual((await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 10 })).data, { error: 'photos_completes' });
  await owner.call('POST', '/api/v1/moderation', { action: 'refuser_photo', cible: dem.data.photo, motif: 'photo_personne' });
  assert.equal(r2.m.size, 0, 'photo refusée effacée de R2');
  const revalider = await owner.call('POST', '/api/v1/moderation', { action: 'valider_photo', cible: dem.data.photo });
  assert.deepEqual([revalider.status, revalider.data.error], [409, 'photo_refusee'], 'une photo refusée (déjà effacée) ne se valide plus');
  assert.deepEqual((await lire(anon)).data.recents[0].photos, []);
  const miens = (await d.call('GET', '/api/v1/retours/miens')).data.retours[0].photos;
  assert.deepEqual(miens.map((p) => [p.etat, p.motif]), [['refusee', 'photo_personne']]);
});

test('modération : réservée au fondateur (404 pour les autres), page avec nonce, restreindre un compte, fermer un spot', async () => {
  const w = createWorker(), env = await retEnv();
  const owner = await membre(w, env, OWNER), lea = await membre(w, env, 'lea@example.com');
  for (const [m, p] of [['GET', '/api/v1/moderation'], ['GET', '/api/v1/moderation/page'], ['POST', '/api/v1/moderation']])
    assert.equal((await lea.call(m, p, m === 'POST' ? { action: 'masquer', cible: rid() } : undefined)).status, 404);
  const sansOwner = devEnv({ RETOURS_OUVERTS: '1' });
  const o2 = await membre(w, sansOwner, OWNER, { profil: false });
  assert.equal((await o2.call('GET', '/api/v1/moderation')).status, 404, 'OWNER_SUB absent : personne ne modère');
  const page = await owner.call('GET', '/api/v1/moderation/page');
  assert.equal(page.status, 200);
  const csp = page.res.headers.get('content-security-policy');
  const nonce = /script-src 'nonce-([0-9a-f]{32})'/.exec(csp)?.[1];
  assert.ok(nonce); assert.ok(page.data.includes(`<script nonce="${nonce}">`)); assert.doesNotMatch(page.data, /innerHTML/);
  assert.equal((await owner.call('GET', '/api/v1/profil/moi')).data.moderation.aModerer, 0);
  const x = corps({ conseil: 'Attention aux oursins près de la digue.' });
  await lea.call('POST', '/api/v1/retours', x);
  assert.equal((await owner.call('GET', '/api/v1/profil/moi')).data.moderation.aModerer, 1);
  assert.equal((await lea.call('GET', '/api/v1/profil/moi')).data.moderation, undefined);
  assert.equal((await owner.call('POST', '/api/v1/moderation', { action: 'refuser_conseil', cible: x.id, motif: 'pas_un_motif' })).status, 400);
  await owner.call('POST', '/api/v1/moderation', { action: 'refuser_conseil', cible: x.id, motif: 'hors_sujet' });
  const mien = (await lea.call('GET', '/api/v1/retours/miens')).data.retours[0];
  assert.deepEqual([mien.conseilEtat, mien.motif], ['refuse', 'hors_sujet']);
  // Restreindre exige les faits (exposé des motifs, DSA art. 17).
  assert.deepEqual((await owner.call('POST', '/api/v1/moderation', { action: 'restreindre', cible: x.id })).data, { error: 'faits_requis' });
  await owner.call('POST', '/api/v1/moderation', { action: 'restreindre', cible: x.id, motif: 'hors_sujet', faits: 'Trois conseils hors sujet refusés en un mois.' });
  assert.deepEqual((await lea.call('POST', '/api/v1/retours', corps({ spot: SPOT_AUTRE }))).data, { error: 'compte_restreint' });
  await owner.call('POST', '/api/v1/moderation', { action: 'lever', cible: x.id });
  assert.equal((await lea.call('POST', '/api/v1/retours', corps({ spot: SPOT_AUTRE }))).status, 201);
  await owner.call('POST', '/api/v1/moderation', { action: 'fermer_spot', cible: SPOT_DUR, motif: 'autre' });
  assert.deepEqual((await lea.call('POST', '/api/v1/retours', corps({ spot: SPOT_DUR }))).data, { error: 'spot_ferme' });
  assert.equal((await lire(lea, SPOT_DUR)).data.ferme, true);
  await owner.call('POST', '/api/v1/moderation', { action: 'ouvrir_spot', cible: SPOT_DUR });
  assert.equal((await lea.call('POST', '/api/v1/retours', corps({ spot: SPOT_DUR }))).status, 201);
  assert.ok(compter(env, 'journal_moderation') >= 5);
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM journal_moderation').all()).includes(await subDe('lea@example.com')));
});

test('retirer son retour : effacé pour de vrai (photos comprises), synthèse recalculée', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await retEnv({ RETOURS_PHOTOS: r2 });
  const d = await membre(w, env, 'lea@example.com'), b = await membre(w, env, 'marco@example.com');
  const x = corps(); await d.call('POST', '/api/v1/retours', x);
  await b.call('POST', '/api/v1/retours/merci', { retour: x.id });
  assert.equal((await lire(d)).data.synthese.retours, 1);
  assert.equal((await b.call('POST', '/api/v1/retours/retirer', { id: x.id })).status, 404, 'seulement le sien');
  assert.deepEqual((await d.call('POST', '/api/v1/retours/retirer', { id: x.id })).data, { ok: true });
  assert.equal(compter(env, 'retours'), 0); assert.equal(compter(env, 'retour_mercis'), 0);
  assert.equal((await lire(d)).data.synthese.retours, 0);
});

test('suppression du compte : retours, photos (R2 compris), mercis, signalements, blocages, profil, questions effacés ; synthèses recalculées', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await retEnv({ RETOURS_PHOTOS: r2 });
  const d = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), b = await membre(w, env, 'marco@example.com');
  const x = corps({ signe: true }); await d.call('POST', '/api/v1/retours', x);
  const y = corps({ spot: SPOT_AUTRE }); await b.call('POST', '/api/v1/retours', y);
  await d.call('POST', '/api/v1/retours/merci', { retour: y.id });
  await b.call('POST', '/api/v1/retours/merci', { retour: x.id });
  await d.call('POST', '/api/v1/retours/signaler', { retour: y.id, motif: 'faux' });
  await b.call('POST', '/api/v1/retours/signaler', { retour: x.id, motif: 'faux' });
  assert.equal((await d.call('POST', '/api/v1/blocages', { retour: y.id })).status, 200);
  const dem = await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 200 });
  await w.fetch(new Request('http://localhost:8787' + dem.data.envoi, { method: 'PUT', body: jpegAvecExif(),
    headers: { origin: ORIGIN, 'x-ob-csrf': '1', 'content-type': 'image/jpeg', cookie: Object.entries(d.jar).map(([k, v]) => `${k}=${v}`).join('; ') } }), env);
  const sub = await subDe('lea@example.com');
  env.DB.raw.prepare("INSERT INTO questions_spots (id, spot_id, user_id, texte, texte_norme, cree_le, maj_le) VALUES ('q_0000000000000001aa', ?, ?, 'Ça passe en octobre ?', 'ca pase en octobre', 1, 1)").run(SPOT_DOUX, sub);
  assert.equal(r2.m.size, 1);
  assert.equal((await lire(b)).data.synthese.retours, 1);
  // Export : tout y est.
  const exp = (await d.call('GET', '/api/v1/account/export')).data.retours;
  assert.equal(exp.profil.pseudo, 'Lea_surf'); assert.equal(exp.retours.length, 1); assert.equal(exp.photos.length, 1);
  assert.equal(exp.mercisDonnes.length, 1); assert.equal(exp.signalements.length, 1); assert.equal(exp.auteursMasques.length, 1); assert.equal(exp.questions.length, 1);
  assert.ok(!JSON.stringify(exp).includes(sub));
  const del = await d.call('DELETE', '/api/v1/account');
  assert.equal(del.status, 200);
  const db = env.DB.raw;
  const reste = (sql) => db.prepare(sql).get(sub).n;
  assert.equal(reste('SELECT COUNT(*) n FROM retours WHERE user_id = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM profils_publics WHERE user_id = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM retour_mercis WHERE user_id = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM retour_signalements WHERE auteur = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM blocages WHERE user_id = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM retour_photos WHERE user_id = ?'), 0);
  assert.equal(reste('SELECT COUNT(*) n FROM questions_spots WHERE user_id = ?'), 0);
  assert.equal(compter(env, 'retour_mercis'), 0, 'le merci reçu sur le retour effacé part aussi');
  assert.equal(compter(env, 'retour_signalements'), 0);
  assert.equal(compter(env, 'photos_a_effacer'), 0); assert.equal(r2.m.size, 0, 'fichier effacé de R2');
  assert.equal((await lire(b)).data.synthese.retours, 0, 'synthèse du spot recalculée');
  assert.equal((await lire(b, SPOT_AUTRE)).data.recents.length, 1, 'les retours des autres restent');
});

test('suppression du compte avec R2 en panne : fichiers repris par la tâche de nuit', async () => {
  const w = createWorker(), r2 = fakeR2(), env = await retEnv({ RETOURS_PHOTOS: r2 });
  const d = await membre(w, env, 'lea@example.com');
  const x = corps(); await d.call('POST', '/api/v1/retours', x);
  const dem = await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 200 });
  await w.fetch(new Request('http://localhost:8787' + dem.data.envoi, { method: 'PUT', body: jpegAvecExif(),
    headers: { origin: ORIGIN, 'x-ob-csrf': '1', 'content-type': 'image/jpeg', cookie: Object.entries(d.jar).map(([k, v]) => `${k}=${v}`).join('; ') } }), env);
  const del = r2.delete; r2.delete = async () => { throw Error('panne'); };
  assert.equal((await d.call('DELETE', '/api/v1/account')).status, 200);
  assert.equal(compter(env, 'photos_a_effacer'), 1); assert.equal(r2.m.size, 1);
  r2.delete = del;
  await w.scheduled({}, env);
  assert.equal(compter(env, 'photos_a_effacer'), 0); assert.equal(r2.m.size, 0);
});

test('tâche de nuit : conseil sans décision après 7 jours retiré, place de photo inutilisée effacée, retours de plus de 24 mois effacés', async () => {
  const c = clock(), w = createWorker({ now: c.now }), r2 = fakeR2(), env = await retEnv({ RETOURS_PHOTOS: r2 });
  const d = await membre(w, env, 'lea@example.com');
  const x = corps({ conseil: 'Eau trouble après la pluie.' }); await d.call('POST', '/api/v1/retours', x);
  await d.call('POST', '/api/v1/retours/photos/demande', { retour: x.id, type: 'image/jpeg', octets: 200 });
  const sub = await subDe('lea@example.com');
  env.DB.raw.prepare(`INSERT INTO retours (id, user_id, spot_id, date_session, activite, niveau, choix, note, ressenti, cree_le) VALUES ('r_vieux0000000000000', ?, ?, '2024-11-01', 'surf', 'expert', '{}', 3, 'cordes', 1)`).run(sub, SPOT_AUTRE);
  c.t += 8 * DAY;
  await w.scheduled({}, env);
  const row = env.DB.raw.prepare('SELECT conseil_etat, motif FROM retours WHERE id = ?').get(x.id);
  assert.deepEqual({ ...row }, { conseil_etat: 'refuse', motif: 'delai' });
  assert.equal(compter(env, 'retour_photos'), 0);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM retours WHERE id = 'r_vieux0000000000000'").get().n, 0);
  assert.equal(compter(env, 'retours'), 1);
});

test('limites : 3 retours par minute et par compte, plafond global du jour (503 retours_pleins)', async () => {
  const w = createWorker(), env = await retEnv({ RETOURS_BUDGET_JOUR: '4' });
  const d = await membre(w, env, 'lea@example.com');
  const statuts = [];
  for (let i = 0; i < 4; i++) statuts.push((await d.call('POST', '/api/v1/retours', corps({ date: jour(Date.now() - i * DAY) }))).status);
  assert.deepEqual(statuts, [201, 201, 201, 429]);
  const b = await membre(w, env, 'marco@example.com');
  assert.equal((await b.call('POST', '/api/v1/retours', corps())).status, 201);
  assert.deepEqual((await b.call('POST', '/api/v1/retours', corps({ date: '2026-12-01' }))).data.error, 'retours_pleins');
});

test('app iPhone (sans Origin, jeton Bearer) : publier et lire ; préflight du site autorise PUT', async () => {
  const w = createWorker(), env = await retEnv();
  const call = async (method, path, body, token) => {
    const res = await w.fetch(new Request('http://localhost:8787' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  await call('POST', '/api/v1/auth/otp/request', { email: 'app@example.com' });
  const at = (await call('POST', '/api/v1/auth/otp/verify', { email: 'app@example.com', code: '123456', client: 'native' })).data.access_token;
  assert.equal((await call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true }, at)).status, 200);
  assert.equal((await call('POST', '/api/v1/retours', corps(), at)).status, 201);
  assert.equal((await call('GET', `/api/v1/retours?spot=${SPOT_DOUX}`)).data.recents.length, 1);
  const pre = await w.fetch(new Request('http://localhost:8787/api/v1/profil/moi', { method: 'OPTIONS', headers: { origin: ORIGIN } }), env);
  assert.match(pre.headers.get('access-control-allow-methods'), /PUT/);
});

test('journaux : ni texte, ni pseudo, ni e-mail, ni IP, ni identifiant sur un parcours complet', async () => {
  const lines = [], log = console.log, err = console.error;
  console.log = (...a) => lines.push(a.join(' ')); console.error = (...a) => lines.push(a.join(' '));
  try {
    const w = createWorker(), env = await retEnv();
    const d = await membre(w, env, 'journal.secret@example.com', { pseudo: 'PseudoSecret' });
    await d.call('POST', '/api/v1/retours', corps({ conseil: 'Texte très privé du conseil', signe: true }));
    await d.call('POST', '/api/v1/retours', corps({ date: '2026-12-01', conseil: 'va sur secret.com' }));
    const anon = device(w, env, { ip: '203.0.113.77' });
    await anon.call('POST', '/api/v1/retours/signaler', { retour: rid(), motif: 'faux', precision: 'précision privée' });
    await lire(anon);
  } finally { console.log = log; console.error = err; }
  const all = lines.join('\n');
  for (const bad of ['journal.secret', 'PseudoSecret', 'Texte très privé', 'secret.com', '203.0.113.77', 'précision privée', 'eyJ']) assert.ok(!all.includes(bad), bad);
  for (const l of lines) assert.deepEqual(Object.keys(JSON.parse(l)).filter((k) => !['evt', 'route', 'status', 'ms', 'reason', 'name', 'kind', 'pending'].includes(k)), []);
});
