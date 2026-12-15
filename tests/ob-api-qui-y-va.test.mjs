/* Worker ob-api : « Qui y va ? » et demandes de contact à double accord (server/ob-api/GENS-CONTRAT.md § 5, § 6, § 3.6 ;
   lot c, tests 1 à 20 du § 9). Horloge simulée. Chaque test porte le numéro du § 9 qu'il couvre. Les membres, pseudos,
   moyens de contact et textes ci-dessous sont des exemples qui n'existent QUE dans ce test (adresses @example.com). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import { ACTIVITES } from '../server/ob-api/src/retours-synthese.js';
import { envOuvert, membre, nid, clock, device, subDe, compter, SPOT, OWNER, DAY } from './communaute-helpers.mjs';

const ouvert = (extra = {}) => envOuvert({ PROFIL_ENRICHI_OUVERT: '1', QUI_Y_VA_OUVERT: '1', CONTACTS_OUVERTS: '1', ...extra });
async function banc(extra = {}, t = null) {
  const c = clock();
  if (t !== null) c.t = t;
  return { c, w: createWorker({ now: c.now }), env: await ouvert(extra) };
}
const nuit = (w, env) => w.scheduled({ cron: '17 3 * * *' }, env);
const UTC = (a, m, j, h = 9) => Date.UTC(a, m - 1, j, h);
const CLES_G9 = ['genre', 'sexe', 'age', 'photo', 'avatar', 'distance', 'disponible', 'dispo', 'maintenant', 'enligne'];
const INSTA = { type: 'instagram', valeur: 'lea.surf' };
const TELEGRAM = { type: 'telegram', valeur: 'TomKite_tg' };

/** Toutes les clés d'une réponse, à toute profondeur. */
function cles(v, out = new Set()) {
  if (Array.isArray(v)) for (const x of v) cles(x, out);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); cles(x, out); }
  return out;
}
/** Un nombre quelque part dans la réponse ? (le seuil ne dit jamais combien de personnes partent). */
const nombres = (v) => (Array.isArray(v) ? v.some(nombres) : v && typeof v === 'object' ? Object.values(v).some(nombres) : typeof v === 'number');
async function ok(r, status = 200) {
  const x = await r;
  assert.equal(x.status, status, JSON.stringify(x.data));
  return x.data;
}
async function erreur(r, status, code) {
  const x = await r;
  assert.equal(x.status, status, JSON.stringify(x.data));
  if (code) assert.equal(x.data.error, code);
  return x.data;
}

const partir = (d, extra = {}) => d.call('POST', '/api/v1/departs',
  { id: nid('v'), pays: 'PT', mois: '2026-12', activites: ['surf'], envies: ['sessions'], visible: true, ...extra });
async function depart(d, extra = {}) {
  return (await ok(partir(d, extra), 201)).id;
}
const voir = (d, dep) => d.call('GET', `/api/v1/qui-y-va?depart=${dep}`);
const cartes = async (d, dep) => ok(voir(d, dep));
const demander = (d, dep, carte, extra = {}) => d.call('POST', '/api/v1/contacts',
  { id: nid('x'), depart: dep, carte, phrase: 'session', moyen: INSTA, conseils: '2027-01', ...extra });
const accepter = (d, id, moyen = TELEGRAM) => d.call('POST', '/api/v1/contacts/repondre', { id, accepte: true, moyen, conseils: '2027-01' });
const refuser = (d, id) => d.call('POST', '/api/v1/contacts/repondre', { id, accepte: false });
const contacts = async (d) => ok(d.call('GET', '/api/v1/contacts'));
const exporter = async (d) => (await ok(d.call('GET', '/api/v1/account/export'))).communaute;
const moderation = async (owner) => ok(owner.call('GET', '/api/v1/moderation'));
/** Comptes de plus de 7 jours (demander un contact, signaleur fiable). */
const vieillir = (env, jours = 8) => env.DB.raw.prepare('UPDATE accounts SET created_at = created_at - ?').run(jours * DAY);
/** Le temps passe : les jetons sont rafraîchis (refresh de 30 jours) par pas de 20 jours au plus. */
async function avancer(c, ms, ...ds) {
  let reste = ms;
  while (reste > 0) {
    const pas = Math.min(reste, 20 * DAY);
    c.t += pas; reste -= pas;
    for (const d of ds) assert.equal((await d.call('POST', '/api/v1/auth/refresh')).status, 200);
  }
}
/** Un départ posé directement en base (pour les limites par jour du Guard, qui suit l'heure réelle). */
function poserDepart(env, sub, t, extra = {}) {
  const d = { id: nid('v'), pays: 'PT', zone: null, mois: '2026-12', quinzaine: null, activites: '["surf"]', envies: '["sessions"]', visible: 1, ...extra };
  env.DB.raw.prepare('INSERT INTO departs (id, user_id, pays, zone, mois, quinzaine, activites, envies, visible, cree_le, maj_le) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(d.id, sub, d.pays, d.zone, d.mois, d.quinzaine, d.activites, d.envies, d.visible, t, t);
  return d.id;
}
/** Des voyageurs qui partent : pseudo `${nom}${i}`, un départ chacun. */
async function voyageurs(w, env, nom, n, extra = {}, opts = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = await membre(w, env, `${nom.toLowerCase()}${i}@example.com`, { pseudo: `${nom}${i}`, ...opts });
    d.depart = await depart(d, typeof extra === 'function' ? extra(i) : extra);
    out.push(d);
  }
  return out;
}
/** La carte de la personne dont les activités sont `act` (les cartes ne nomment personne). */
const carteDe = (r, act) => r.cartes.find((k) => k.activites.includes(act));
/** Une demande ouverte de Lea vers Tom, avec deux autres voyageurs pour passer le seuil. */
async function scene(extra = {}, t = null, mois = '2026-12') {
  const b = await banc(extra, t);
  const { w, env } = b;
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const bob = await membre(w, env, 'bob@example.com', { pseudo: 'Bob_ride' });
  const zoe = await membre(w, env, 'zoe@example.com', { pseudo: 'Zoe_vague' });
  lea.depart = await depart(lea, { mois });
  tom.depart = await depart(tom, { mois, zone: 'pt-ericeira', pays: undefined, quinzaine: 2, activites: ['kitesurf'] });
  bob.depart = await depart(bob, { mois, activites: ['bodyboard'] });
  zoe.depart = await depart(zoe, { mois, activites: ['paddle'] });
  vieillir(env);
  return { ...b, lea, tom, bob, zoe };
}
async function demandeVers(lea, act) {
  const r = await cartes(lea, lea.depart);
  return ok(demander(lea, lea.depart, carteDe(r, act).carte), 201);
}

test('§ 9 test 1 (lot c) : départ — ni spot, ni établissement, ni position ; mois ; 5 actifs ; activités et envies (G9)', async () => {
  const { c, w, env } = await banc();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  for (const extra of [{ spot: SPOT }, { etablissement: 'l_0001abcdefabcdef' }, { lat: 38.96, lon: -9.41 }, { position: { lat: 38.96, lon: -9.41 } }, { jour: '2026-12-20' }])
    await erreur(partir(lea, extra), 400, 'champ_invalide');
  for (const mois of ['2026-11', '2028-07', '2026-13', '12-2026']) await erreur(partir(lea, { mois }), 400, 'champ_invalide');
  for (const extra of [{ activites: [] }, { activites: ['peche'] }, { envies: [] }, { envies: ['sessions', 'decouverte', 'conseils', 'sessions'] },
    { envies: ['sessions', 'decouverte', 'conseils', 'rencontre'] }, { envies: ['rencontre'] }, { quinzaine: 3 }, { zone: 'pt-ericeira' }])
    await erreur(partir(lea, extra), 400, 'champ_invalide');
  await erreur(partir(lea, { pays: 'ZZ' }), 400, 'lieu_inconnu');
  await erreur(partir(lea, { pays: undefined, zone: 'pt-nulle-part' }), 400, 'lieu_inconnu');
  // Ni mineur, ni sans pseudo.
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: false });
  await erreur(partir(jeune), 403, 'age_18_requis');
  const sans = await membre(w, env, 'sans@example.com');
  await erreur(partir(sans), 403, 'pseudo_requis');
  // Dans 18 mois : accepté ; renvoi du même id : 200.
  const id = nid('v');
  assert.deepEqual(await ok(partir(lea, { id, mois: '2028-06' }), 201), { id, visible: true });
  assert.deepEqual(await ok(partir(lea, { id, mois: '2028-06' })), { id, visible: true });
  await depart(lea, { pays: undefined, zone: 'pt-ericeira', quinzaine: 1 });
  // 3 de plus posés en base (le Guard limite à 3 créations par jour) : 5 actifs, le 6ᵉ → 409.
  const sub = await subDe('lea@example.com');
  for (const mois of ['2027-01', '2027-02', '2027-03']) poserDepart(env, sub, c.t, { mois });
  await erreur(partir(lea, { mois: '2027-04' }), 409, 'departs_complets');
  // Un départ retiré ne compte plus.
  assert.deepEqual(await ok(lea.call('POST', '/api/v1/departs/retirer', { id })), { ok: true });
  await depart(lea, { mois: '2027-04' });
  const miens = await ok(lea.call('GET', '/api/v1/departs/miens'));
  assert.equal(miens.departs.length, 5);
  assert.ok(miens.departs.every((d) => !('spot' in d) && !('jour' in d)));
});

test('§ 9 test 2 (lot c) : réciprocité — depart_requis, hors_fenetre, puis les cartes ; tout fermé par défaut', async () => {
  // Fermé par défaut (§ 8.1) : écritures 503, lectures vides.
  {
    const c = clock(), w = createWorker({ now: c.now }), env = await envOuvert({ PROFIL_ENRICHI_OUVERT: '1' });
    const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
    await erreur(partir(lea), 503, 'qui_y_va_ferme');
    assert.equal((await cartes(lea, nid('v'))).ouvert, false);
    assert.deepEqual(await ok(lea.call('GET', '/api/v1/departs/miens')), { ouvert: false, departs: [] });
    await erreur(demander(lea, nid('v'), 'k_' + 'a'.repeat(60)), 503, 'qui_y_va_ferme');
    assert.equal((await contacts(lea)).ouvert, false);
    const env2 = await ouvert({ CONTACTS_OUVERTS: '0' });
    const tom = await membre(w, env2, 'tom@example.com', { pseudo: 'Tom_kite' });
    await depart(tom);
    await erreur(demander(tom, nid('v'), 'k_' + 'a'.repeat(60)), 503, 'contacts_fermes');
    assert.equal((await contacts(tom)).ouvert, false);
  }
  const { w, env } = await banc();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  await voyageurs(w, env, 'Pt', 3);
  await erreur(voir(lea, nid('v')), 403, 'depart_requis');
  await erreur(lea.call('GET', '/api/v1/qui-y-va'), 403, 'depart_requis');
  // Le départ d'un autre ne sert pas.
  const autre = await voyageurs(w, env, 'Autre', 1);
  await erreur(voir(lea, autre[0].depart), 403, 'depart_requis');
  // Février : sa fenêtre s'ouvre le 2 janvier (30 jours avant le 1er février).
  const fev = await depart(lea, { mois: '2027-02' });
  assert.deepEqual(await erreur(voir(lea, fev), 403, 'hors_fenetre'), { error: 'hors_fenetre', visibleDes: '2027-01-02' });
  // Décembre, invisible : pas de réciprocité ; visible : les cartes.
  const dec = await depart(lea, { visible: false });
  await erreur(voir(lea, dec), 403, 'depart_requis');
  assert.deepEqual(await ok(lea.call('POST', '/api/v1/departs/visible', { id: dec, visible: true })), { ok: true, visible: true });
  const r = await cartes(lea, dec);
  assert.deepEqual([r.ouvert, r.cartes.length, r.assez, r.plus], [true, 4, true, false]);
  assert.deepEqual([r.lieu, r.mois], [{ type: 'pays', id: 'PT' }, '2026-12']);
});

test('§ 9 test 3 (lot c) : une zone voit les départs « pays » de son pays et inversement ; un autre pays, jamais', async () => {
  const { w, env } = await banc();
  const a = await membre(w, env, 'a@example.com', { pseudo: 'Ana_zone' });
  a.depart = await depart(a, { pays: undefined, zone: 'pt-ericeira', activites: ['kitesurf'] });
  const pt = await voyageurs(w, env, 'Pt', 2);
  const pen = await membre(w, env, 'pen@example.com', { pseudo: 'Pen_zone' });
  pen.depart = await depart(pen, { pays: undefined, zone: 'pt-peniche', activites: ['bodyboard'] });
  const es = await voyageurs(w, env, 'Es', 2, (i) => (i ? { pays: undefined, zone: 'es-andalousie-tarifa' } : { pays: 'ES' }));
  const ra = await cartes(a, a.depart);
  assert.equal(ra.cartes.length, 3);
  assert.ok(ra.cartes.every((k) => k.pays === 'PT' && !('zone' in k)));
  assert.ok(carteDe(ra, 'bodyboard'), 'une autre zone du même pays');
  const rp = await cartes(pt[0], pt[0].depart);
  assert.equal(rp.cartes.length, 3);
  assert.ok(carteDe(rp, 'kitesurf'), 'un départ « pays » voit le départ d’une zone');
  // L'Espagne ne voit pas le Portugal : 1 seule carte espagnole, sous le seuil.
  const re = await cartes(es[0], es[0].depart);
  assert.deepEqual([re.cartes, re.assez], [[], false]);
});

test('§ 9 test 4 (lot c) : 25 personnes → 20 cartes et plus:true ; même ordre dans la journée, autre ordre le lendemain ; jamais de total', async () => {
  const { c, w, env } = await banc();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  lea.depart = await depart(lea);
  // 25 personnes aux activités toutes différentes : la signature d'une carte dit de qui elle vient (pour le test seulement).
  const act = (i) => ACTIVITES.slice(0, 5).filter((_, b) => ((i + 1) >> b) & 1);
  await voyageurs(w, env, 'Pt', 25, (i) => ({ activites: act(i) }));
  const ordre = (r) => r.cartes.map((k) => k.activites.join('+'));
  const r1 = await cartes(lea, lea.depart);
  assert.deepEqual([r1.cartes.length, r1.plus, r1.assez], [20, true, true]);
  assert.deepEqual(Object.keys(r1).sort(), ['assez', 'cartes', 'lieu', 'mois', 'ouvert', 'plus']);
  assert.ok(!nombres(r1), 'aucun nombre, donc aucun total');
  assert.deepEqual(ordre(await cartes(lea, lea.depart)), ordre(r1));
  await avancer(c, DAY, lea);
  assert.notDeepEqual(ordre(await cartes(lea, lea.depart)), ordre(r1));
});

test('§ 9 test 5 (lot c) : carte anonyme, jeton chiffré propre au lecteur et au jour', async () => {
  const { c, w, env, lea, tom } = await scene();
  const r1 = await cartes(lea, lea.depart);
  const permis = ['carte', 'pays', 'mois', 'activites', 'niveau', 'envies', 'langues', 'interets', 'dejaDemande', 'redemandeLe'];
  for (const k of r1.cartes) {
    assert.ok(Object.keys(k).every((x) => permis.includes(x)), Object.keys(k).join());
    for (const x of ['pseudo', 'zone', 'quinzaine', 'fondateur', 'verifie', 'id', 'depart']) assert.ok(!(x in k), x);
    assert.match(k.carte, /^k_[A-Za-z0-9_-]+$/);
    assert.ok(k.carte.length <= 100, String(k.carte.length));
  }
  assert.ok(!JSON.stringify(r1).includes('Tom_kite') && !JSON.stringify(r1).includes('pt-ericeira'));
  const r2 = await cartes(lea, lea.depart);
  const jetons1 = new Set(r1.cartes.map((k) => k.carte));
  assert.ok(r2.cartes.every((k) => !jetons1.has(k.carte)), 'deux lectures, deux jetons différents');
  // Lu par un autre lecteur : introuvable, partout.
  const jeton = carteDe(r1, 'bodyboard').carte;
  await erreur(demander(tom, tom.depart, jeton), 404, 'introuvable');
  await erreur(tom.call('POST', '/api/v1/blocages', { carte: jeton }), 404, 'introuvable');
  await erreur(tom.call('POST', '/api/v1/personnes/signaler', { carte: jeton, motif: 'autre' }), 404, 'introuvable');
  await erreur(demander(lea, lea.depart, 'k_' + 'A'.repeat(70)), 404, 'introuvable');
  // Le lendemain : encore valable ; le surlendemain : introuvable.
  await avancer(c, DAY, lea);
  await ok(demander(lea, lea.depart, carteDe(r1, 'kitesurf').carte), 201);
  await avancer(c, DAY, lea);
  await erreur(demander(lea, lea.depart, carteDe(r1, 'paddle').carte), 404, 'introuvable');
  assert.equal(compter(env, 'demandes_contact'), 1);
});

test('§ 9 test 6 (lot c) : mineur, suspendu, restreint, sans pseudo, invisible, bloqué, 10 demandes en attente : absents des cartes', async () => {
  const { c, w, env } = await banc();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  lea.depart = await depart(lea);
  await voyageurs(w, env, 'Ok', 3);
  const kayak = { activites: '["kayak"]' };
  const poser = async (email, opts, sql) => {
    const d = await membre(w, env, email, opts);
    const sub = await subDe(email);
    poser.d = d;
    poserDepart(env, sub, c.t, kayak);
    if (sql) env.DB.raw.prepare(`UPDATE profils_publics SET ${sql} WHERE user_id = ?`).run(sub);
    return sub;
  };
  await poser('mineur@example.com', { pseudo: 'Mi_neur', age18: false });
  await poser('suspendu@example.com', { pseudo: 'Sus_pendu' }, `relation_suspendue_le = ${c.t}`);
  await poser('restreint@example.com', { pseudo: 'Res_treint' }, `restreint_le = ${c.t}`);
  await poser('banni@example.com', { pseudo: 'Ban_ni' }, `banni_le = ${c.t}`);
  await poser('sans@example.com', {});
  const invisible = await poser('invisible@example.com', { pseudo: 'In_visible' });
  env.DB.raw.prepare('UPDATE departs SET visible = 0 WHERE user_id = ?').run(invisible);
  await poser('bloque@example.com', { pseudo: 'Blo_que' });
  await ok(lea.call('POST', '/api/v1/blocages', { pseudo: 'Blo_que' }));
  await poser('bloqueur@example.com', { pseudo: 'Blo_queur' });
  await ok(poser.d.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' }));
  const plein = await poser('plein@example.com', { pseudo: 'Plein_x' });
  const de = await subDe('ok0@example.com');
  for (let i = 0; i < 10; i++)
    env.DB.raw.prepare("INSERT INTO demandes_contact (id, de, vers, phrase, etat, cree_le, expire_le) VALUES (?, ?, ?, 'session', 'envoyee', ?, ?)").run(nid('x'), de, plein, c.t, c.t + 10 * DAY);
  const r = await cartes(lea, lea.depart);
  assert.equal(r.cartes.length, 3);
  assert.ok(r.cartes.every((k) => !k.activites.includes('kayak')));
  // Une réponse (9 en attente) : ses cartes reviennent.
  env.DB.raw.prepare("UPDATE demandes_contact SET etat = 'refusee' WHERE rowid = (SELECT MIN(rowid) FROM demandes_contact WHERE vers = ?)").run(plein);
  assert.equal((await cartes(lea, lea.depart)).cartes.length, 4);
});

test('§ 9 test 7 (lot c) : demande — conseils, texte libre fermé, compte de 6 jours, moyens permis', async () => {
  const { c, env, lea } = await scene();
  const r = await cartes(lea, lea.depart);
  const k = carteDe(r, 'kitesurf').carte;
  await erreur(demander(lea, lea.depart, k, { conseils: undefined }), 400, 'conseils_requis');
  await erreur(demander(lea, lea.depart, k, { conseils: '2026-12' }), 400, 'conseils_requis');
  await erreur(demander(lea, lea.depart, k, { texte: 'Salut, une session ensemble ce mois-ci ?' }), 400, 'champ_invalide');
  for (const moyen of [{ type: 'whatsapp', valeur: '0612345678' }, { type: 'email', valeur: 'lea@example.com' }, { type: 'instagram', valeur: 'Lea Surf' },
    { type: 'telegram', valeur: 'abc' }, 'lea.surf', null])
    await erreur(demander(lea, lea.depart, k, { moyen }), 400, 'champ_invalide');
  for (const phrase of ['rencontre', undefined]) await erreur(demander(lea, lea.depart, k, { phrase }), 400, 'champ_invalide');
  const sub = await subDe('lea@example.com');
  env.DB.raw.prepare('UPDATE accounts SET created_at = ? WHERE user_id = ?').run(c.t - 6 * DAY, sub);
  const trop = await erreur(demander(lea, lea.depart, k), 403, 'compte_trop_recent');
  // Le jour où le compte aura 7 jours, au jour près (jury des maquettes v7).
  assert.equal(trop.possibleLe, new Date(c.t + DAY).toISOString().slice(0, 10));
  env.DB.raw.prepare('UPDATE accounts SET created_at = ? WHERE user_id = ?').run(c.t - 7 * DAY, sub);
  const x = await ok(demander(lea, lea.depart, k), 201);
  assert.deepEqual(Object.keys(x).sort(), ['etat', 'expireLe', 'id']);
  assert.deepEqual([x.etat, x.expireLe], ['envoyee', '2026-12-22']);
  assert.equal(compter(env, 'demandes_contact', 'texte IS NOT NULL'), 0);
});

test('§ 9 test 8 (lot c) : G3 — rien de l’autre avant l’accord des deux, sauf le pseudo et la phrase du demandeur', async () => {
  const { w, env, lea, tom, bob } = await scene();
  // Lea montre ses langues aux membres, cache ses intérêts ; Tom montre ses langues et ses départs à ses seuls contacts.
  await ok(lea.call('PUT', '/api/v1/profil/moi', { langues: ['fr'], interets: ['photo'], visibilite: { activites: 'membres', langues: 'membres', interets: 'personne' } }));
  await ok(tom.call('PUT', '/api/v1/profil/moi', { langues: ['pt'], visibilite: { langues: 'contacts', departs: 'contacts' } }));
  const x = await demandeVers(lea, 'kitesurf');
  const secretsTom = ['Tom_kite', 'pt-ericeira', 'Région de Lisbonne', 'TomKite_tg', '"quinzaine"'];
  const sansSecret = (v, secrets) => { const s = JSON.stringify(v); for (const m of secrets) assert.ok(!s.includes(m), `${m} dans ${s}`); };
  sansSecret(x, secretsTom);
  const vueLea = await contacts(lea);
  sansSecret(vueLea, secretsTom);
  assert.deepEqual(vueLea.envoyees[0].vers, { pays: 'PT', mois: '2026-12', activites: ['kitesurf'] });
  sansSecret(await cartes(lea, lea.depart), secretsTom);
  sansSecret((await exporter(lea)).contacts, secretsTom);
  const avant = await ok(lea.call('GET', '/api/v1/profil?pseudo=Tom_kite'));
  assert.ok(!('langues' in avant) && !('departs' in avant) && avant.vu === 'membres');
  // Destinataire : le pseudo et la phrase du demandeur, ses champs selon leurs niveaux (niveau : « personne » par défaut) ;
  // jamais son moyen.
  const vueTom = await contacts(tom);
  sansSecret(vueTom, ['lea.surf']);
  const recue = vueTom.recues[0];
  assert.deepEqual(recue.de, { pseudo: 'Lea_surf', activites: ['surf'], langues: ['fr'] });
  assert.deepEqual([recue.phrase, recue.pays, recue.mois, recue.expireLe], ['session', 'PT', '2026-12', '2026-12-22']);
  // Après l'accord : chacun voit le pseudo, le moyen, le lieu et la quinzaine de l'autre, et seulement ceux-là.
  assert.deepEqual(await ok(accepter(tom, x.id)), { ok: true, etat: 'ouvert' });
  const o1 = (await contacts(lea)).ouverts[0];
  assert.deepEqual([o1.avec, o1.moyen, o1.lieu, o1.periode], [{ pseudo: 'Tom_kite' }, TELEGRAM, { type: 'zone', nom: 'Région de Lisbonne' }, { mois: '2026-12', quinzaine: 2 }]);
  sansSecret(await contacts(lea), ['lea.surf']);
  const o2 = (await contacts(tom)).ouverts[0];
  assert.deepEqual([o2.avec, o2.moyen, o2.lieu, o2.periode], [{ pseudo: 'Lea_surf' }, INSTA, { type: 'pays', id: 'PT' }, { mois: '2026-12' }]);
  sansSecret(await contacts(tom), ['TomKite_tg']);
  sansSecret(await contacts(bob), ['lea.surf', 'TomKite_tg', 'Tom_kite', 'Lea_surf']);
  // Niveau « contacts » du profil (§ 4.2) : ouvert entre eux seulement.
  const apres = await ok(lea.call('GET', '/api/v1/profil?pseudo=Tom_kite'));
  assert.equal(apres.vu, 'contacts');
  assert.deepEqual(apres.langues, ['pt']);
  assert.deepEqual(apres.departs, [{ lieu: { type: 'zone', nom: 'Région de Lisbonne' }, mois: '2026-12', quinzaine: 2, activites: ['kitesurf'], envies: ['sessions'] }]);
  const parBob = await ok(bob.call('GET', '/api/v1/profil?pseudo=Tom_kite'));
  assert.ok(!('langues' in parBob) && !('departs' in parBob) && parBob.vu === 'membres');
  void w; void env;
});

test('§ 9 test 9 (lot c) : refus silencieux — envoyee jusqu’à expireLe puis sans_suite, dans GET /contacts et l’export', async () => {
  const { c, w, env, lea, tom, bob } = await scene();
  const refusee = await demandeVers(lea, 'kitesurf');
  const ignoree = await demandeVers(lea, 'bodyboard');
  assert.equal(refusee.expireLe, '2026-12-22');
  assert.deepEqual(await ok(refuser(tom, refusee.id)), { ok: true, etat: 'refusee' });
  await erreur(refuser(tom, refusee.id), 409, 'deja_repondu');
  // Le moyen du demandeur est effacé dès le refus ; pas celui de la demande ignorée.
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', refusee.id), 0);
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', ignoree.id), 1);
  // L'export est limité à 3 par jour (Guard, heure réelle) : lu au début et à la fin.
  const etats = async (avecExport = false) => {
    const g = Object.fromEntries((await contacts(lea)).envoyees.map((e) => [e.id, e.etat]));
    if (avecExport) assert.deepEqual(Object.fromEntries((await exporter(lea)).contacts.envoyes.map((x) => [x.id, x.etat])), g);
    return [g[refusee.id], g[ignoree.id]];
  };
  assert.deepEqual(await etats(true), ['envoyee', 'envoyee']);
  assert.equal((await contacts(tom)).recues[0].etat, 'refusee');
  await avancer(c, 14 * DAY - 9 * 3_600_000 + 60_000, lea, tom); // 22 décembre, 0 h 01 : dernier jour
  assert.deepEqual(await etats(), ['envoyee', 'envoyee']);
  await avancer(c, DAY, lea, tom); // 23 décembre
  assert.deepEqual(await etats(), ['sans_suite', 'sans_suite']);
  await nuit(w, env);
  assert.deepEqual(await etats(true), ['sans_suite', 'sans_suite']);
  assert.equal(compter(env, 'contact_moyens'), 0);
  const tout = JSON.stringify([await contacts(lea), await exporter(lea)]);
  assert.ok(!tout.includes('refusee') && !tout.includes('expiree'));
  void bob;
});

test('§ 9 test 10 (lot c) : expiration à 14 jours ; effaceLe depuis la fin du plus tardif des deux mois ; fermer ; 180 jours', async () => {
  // Départ visé en mars (1ʳᵉ quinzaine), ouverture le 10 février → 30 avril ; expiration le 24 février.
  const { c, w, env, lea, tom, bob } = await scene({}, UTC(2027, 2, 10), '2027-03');
  env.DB.raw.prepare('UPDATE departs SET quinzaine = 1 WHERE id = ?').run(tom.depart);
  const x = await demandeVers(lea, 'kitesurf');
  const y = await demandeVers(lea, 'bodyboard');
  assert.deepEqual([x.expireLe, y.expireLe], ['2027-02-24', '2027-02-24']);
  await ok(accepter(tom, x.id));
  const eff = async (d) => (await contacts(d)).ouverts[0].effaceLe;
  assert.deepEqual([await eff(lea), await eff(tom)], ['2027-04-30', '2027-04-30']);
  // La demande ignorée expire : moyen du demandeur effacé par la tâche de nuit.
  await avancer(c, 15 * DAY, lea, tom, bob);
  await nuit(w, env);
  assert.equal(env.DB.raw.prepare('SELECT etat FROM demandes_contact WHERE id = ?').get(y.id).etat, 'expiree');
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', y.id), 0);
  // Contact ouvert : les moyens restent jusqu'au 30 avril, puis la nuit les efface et ferme le contact.
  c.t = UTC(2027, 4, 30, 23);
  await nuit(w, env);
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', x.id), 2);
  c.t = UTC(2027, 5, 1, 1);
  await nuit(w, env);
  assert.equal(compter(env, 'contact_moyens'), 0);
  assert.equal(env.DB.raw.prepare('SELECT etat FROM demandes_contact WHERE id = ?').get(x.id).etat, 'ferme');
  assert.equal(compter(env, 'departs'), 0);
  // Demande close : gardée 180 jours (une demande par paire), puis effacée.
  const base = UTC(2027, 5, 1, 1);
  c.t = base + 179 * DAY; await nuit(w, env);
  assert.equal(compter(env, 'demandes_contact', 'id = ?', x.id), 1);
  c.t = base + 181 * DAY; await nuit(w, env);
  assert.equal(compter(env, 'demandes_contact'), 0);
});

test('§ 9 test 10 (lot c, suite) : départ du demandeur en avril → 30 mai ; ouverture après les deux voyages → + 30 jours ; fermer et bloquer', async () => {
  const { c, w, env, lea, tom, bob, zoe } = await scene({}, UTC(2027, 3, 5), '2027-03');
  env.DB.raw.prepare("UPDATE departs SET mois = '2027-04' WHERE id = ?").run(lea.depart);
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  assert.equal((await contacts(tom)).ouverts[0].effaceLe, '2027-05-30');
  // Les deux voyages finis avant l'ouverture (posé en base) : ouverture + 30 jours.
  const ana = await membre(w, env, 'ana@example.com', { pseudo: 'Ana_surf' });
  ana.depart = await depart(ana, { mois: '2027-03', activites: ['windsurf'] });
  await voyageurs(w, env, 'Mars', 1, { mois: '2027-03', activites: ['kayak'] }); // un 3ᵉ départ de mars, pour le seuil de Lea
  vieillir(env);
  const y = await demandeVers(ana, 'paddle');
  env.DB.raw.prepare("UPDATE departs SET mois = '2027-01' WHERE id IN (?, ?)").run(ana.depart, zoe.depart);
  await ok(accepter(zoe, y.id));
  assert.equal((await contacts(zoe)).ouverts[0].effaceLe, '2027-04-04');
  // Fermer : les deux moyens partent, pour les deux.
  assert.deepEqual(await ok(ana.call('POST', '/api/v1/contacts/fermer', { id: y.id })), { ok: true });
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', y.id), 0);
  for (const d of [ana, zoe]) {
    const o = (await contacts(d)).ouverts.find((z) => z.id === y.id);
    assert.deepEqual([o.etat, 'moyen' in o], ['ferme', false]);
  }
  // Bloquer : les deux moyens disparaissent des deux vues (gardés sous scellé, test 12).
  const v = await demandeVers(lea, 'bodyboard');
  await ok(accepter(bob, v.id, { type: 'telegram', valeur: 'bob_tg_99' }));
  await ok(bob.call('POST', '/api/v1/blocages', { demande: v.id }));
  for (const d of [lea, bob]) {
    const s = JSON.stringify(await contacts(d));
    assert.ok(!s.includes(v.id) && !s.includes('bob_tg_99') && !s.includes('lea.surf'), s);
  }
  // 15 mai : le départ de mars de Tom (effacé d'ordinaire 30 jours après la fin de mars) reste tant que le contact est ouvert.
  c.t = UTC(2027, 5, 15); await nuit(w, env);
  const reste = (d) => compter(env, 'departs', 'id = ?', d.depart);
  assert.deepEqual([reste(tom), reste(lea), reste(zoe), reste(bob)], [1, 1, 0, 1], 'Tom : contact ouvert ; Zoe : effacé ; Lea et Bob : scellé');
  // 31 mai : les moyens sont effacés, le contact se ferme, le départ de Tom part (ceux sous scellé restent).
  c.t = UTC(2027, 5, 31, 1); await nuit(w, env);
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', x.id), 0);
  assert.deepEqual([reste(tom), reste(lea), reste(bob)], [0, 1, 1]);
});

test('§ 9 test 10 (lot c, suite) : un contact fermé ne suit pas le pseudo de l’autre', async () => {
  const { lea, tom } = await scene();
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  await ok(tom.call('POST', '/api/v1/contacts/fermer', { id: x.id }));
  await ok(tom.call('PUT', '/api/v1/profil/moi', { pseudo: 'Nouveau_nom' }));
  const v = await contacts(lea);
  assert.deepEqual(v.ouverts, [{ id: x.id, etat: 'ferme', avec: { pseudo: null } }]);
  assert.ok(!JSON.stringify(v).includes('Nouveau_nom') && !JSON.stringify(v).includes('Tom_kite'));
});

test('§ 9 test 8 (lot c, suite) : G2 — un demandeur restreint, suspendu, mineur ou parti après l’envoi ne peut plus être accepté', async () => {
  const { env, lea, tom, bob } = await scene();
  const x = await demandeVers(lea, 'kitesurf');
  const sub = await subDe('lea@example.com');
  for (const sql of ['restreint_le = 1', 'relation_suspendue_le = 1', 'banni_le = 1', 'majeur_confirme_le = NULL']) {
    const avant = env.DB.raw.prepare('SELECT * FROM profils_publics WHERE user_id = ?').get(sub);
    env.DB.raw.prepare(`UPDATE profils_publics SET ${sql} WHERE user_id = ?`).run(sub);
    assert.deepEqual((await contacts(tom)).recues, [], sql);
    await erreur(accepter(tom, x.id), 404, 'introuvable');
    env.DB.raw.prepare('UPDATE profils_publics SET restreint_le = ?, relation_suspendue_le = ?, banni_le = ?, majeur_confirme_le = ? WHERE user_id = ?')
      .run(avant.restreint_le, avant.relation_suspendue_le, avant.banni_le, avant.majeur_confirme_le, sub);
  }
  env.DB.raw.prepare('UPDATE accounts SET ferme_le = 1 WHERE user_id = ?').run(sub);
  await erreur(accepter(tom, x.id), 404, 'introuvable');
  env.DB.raw.prepare('UPDATE accounts SET ferme_le = NULL WHERE user_id = ?').run(sub);
  assert.equal((await contacts(tom)).recues.length, 1);
  assert.deepEqual(await ok(accepter(tom, x.id)), { ok: true, etat: 'ouvert' });
  void bob;
});

test('§ 9 test 2 (lot c, suite) : G2 sur les lectures — GET /contacts et GET /departs/miens répondent 403 age_18_requis', async () => {
  const { w, env } = await banc();
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: false });
  const sans = await membre(w, env, 'sans@example.com', { profil: false });
  const muet = await membre(w, env, 'muet@example.com', { pseudo: 'Muet_surf', age18: null });
  for (const d of [jeune, sans, muet])
    for (const p of ['/api/v1/contacts', '/api/v1/departs/miens']) await erreur(d.call('GET', p), 403, 'age_18_requis');
  // Fermé : 200 vide, comme pour tous.
  const env2 = await envOuvert({ PROFIL_ENRICHI_OUVERT: '1' });
  const j2 = await membre(w, env2, 'jeune2@example.com', { pseudo: 'Jeune_deux', age18: false });
  assert.equal((await contacts(j2)).ouvert, false);
  assert.deepEqual(await ok(j2.call('GET', '/api/v1/departs/miens')), { ouvert: false, departs: [] });
});

test('§ 9 test 11 (lot c) : limites — 4ᵉ demande du jour, même paire en 180 jours, 4ᵉ premier départ visible depuis une IP', async () => {
  const { c, w, env, lea, tom } = await scene();
  const max = await membre(w, env, 'max@example.com', { pseudo: 'Max_surf' });
  max.depart = await depart(max, { activites: ['windsurf'] });
  vieillir(env);
  const r = await cartes(lea, lea.depart);
  for (const act of ['kitesurf', 'bodyboard', 'paddle']) await ok(demander(lea, lea.depart, carteDe(r, act).carte), 201);
  const lim = await erreur(demander(lea, lea.depart, carteDe(r, 'windsurf').carte), 429, 'limite_demandes');
  assert.equal(lim.limite, 'jour');
  assert.equal(lim.possibleLe, new Date(c.t + DAY).toISOString().slice(0, 10));
  // Même paire, dans un sens ou dans l'autre, même après un refus : 409.
  await erreur(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte), 409, 'deja_demande');
  const x = (await contacts(tom)).recues[0];
  await ok(refuser(tom, x.id));
  const rt = await cartes(tom, tom.depart);
  await erreur(demander(tom, tom.depart, carteDe(rt, 'surf').carte, { moyen: TELEGRAM }), 409, 'deja_demande');
  // 4ᵉ premier départ visible depuis la même IP en 30 jours : 429 ; invisible, il passe ; 31 jours plus tard, il se montre.
  const ip = '203.0.113.200';
  const meme = [];
  for (let i = 0; i < 4; i++) meme.push(await membre(w, env, `ip${i}@example.com`, { pseudo: `Meme_ip${i}`, ip }));
  for (let i = 0; i < 3; i++) await depart(meme[i]);
  await erreur(partir(meme[3]), 429, 'rate_limited');
  const cache = await depart(meme[3], { visible: false });
  await erreur(meme[3].call('POST', '/api/v1/departs/visible', { id: cache, visible: true }), 429, 'rate_limited');
  env.DB.raw.prepare('UPDATE relation_ip SET cree_le = cree_le - ?').run(31 * DAY);
  await ok(meme[3].call('POST', '/api/v1/departs/visible', { id: cache, visible: true }));
});

test('§ 9 test 12 (lot c) : scellé — blocage pendant un contact ouvert, fondateur, signalable, 12 mois, autorités', async () => {
  const { c, w, env, lea, tom } = await scene({}, null);
  const owner = await membre(w, env, OWNER, { pseudo: 'Thomas_ob' });
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  await ok(tom.call('POST', '/api/v1/blocages', { demande: x.id }));
  // Tout disparaît des deux vues et des deux exports.
  for (const d of [lea, tom]) {
    const v = await contacts(d);
    assert.deepEqual([v.recues, v.envoyees, v.ouverts], [[], [], []]);
    const e = (await exporter(d)).contacts;
    assert.deepEqual([e.envoyes, e.recus, e.ouverts], [[], [], []]);
  }
  // La personne bloquée lit 404.
  await erreur(lea.call('GET', '/api/v1/profil?pseudo=Tom_kite'), 404, 'profil_introuvable');
  await erreur(lea.call('POST', '/api/v1/contacts/fermer', { id: x.id }), 404, 'introuvable');
  assert.ok(!carteDe(await cartes(lea, lea.depart), 'kitesurf'));
  // Le fondateur voit la demande, les pseudos et les deux moyens ; la consultation est journalisée.
  const f = (await moderation(owner)).quiYVa.scelles;
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].demande, f[0].pseudos, f[0].moyens.map((m) => m.valeur).sort()], [x.id, { de: 'Lea_surf', vers: 'Tom_kite' }, ['TomKite_tg', 'lea.surf']]);
  assert.ok(!JSON.stringify(f).match(/[0-9a-f]{8}-[0-9a-f]{4}-/), 'jamais un identifiant de compte');
  assert.equal(compter(env, 'journal_moderation', "action = 'consulter_scelle'"), 1);
  // Signalable par les deux, après le blocage.
  await ok(lea.call('POST', '/api/v1/contacts/signaler', { id: x.id, motif: 'harcelement' }), 202);
  await ok(tom.call('POST', '/api/v1/personnes/signaler', { demande: x.id, motif: 'arnaque' }), 202);
  assert.equal(compter(env, 'signalements_contenus', "cible_type = 'demande' AND cible_id = ?", x.id), 2);
  // La nuit ne l'efface pas avant 12 mois.
  c.t += 360 * DAY; await nuit(w, env);
  assert.deepEqual([compter(env, 'demandes_contact'), compter(env, 'contact_moyens')], [1, 2]);
  // Signalement aux autorités : le scellé est prolongé jusqu'à sa levée.
  await owner.login(OWNER);
  await ok(owner.call('POST', '/api/v1/moderation', { action: 'signalement_autorites', cible: x.id, pays: 'FR' }));
  assert.equal(compter(env, 'journal_moderation', "action = 'signalement_autorites' AND cible IS NULL AND motif = 'FR'"), 1);
  c.t += 60 * DAY; await nuit(w, env);
  assert.deepEqual([compter(env, 'demandes_contact'), compter(env, 'contact_moyens')], [1, 2]);
});

test('§ 9 test 12 (lot c, suite) : 12 mois puis effacement ; autorités sur un dossier « u_ » sans toucher les tiers ; lever_scelle', async () => {
  const { c, w, env, lea, tom, bob, zoe } = await scene();
  const owner = await membre(w, env, OWNER, { pseudo: 'Thomas_ob' });
  const scelle = (id) => env.DB.raw.prepare('SELECT scelle_jusqu_au AS s FROM demandes_contact WHERE id = ?').get(id).s;
  // Lea ↔ Tom : contact ouvert ; Bob → Tom : une demande sans rapport avec Lea ; Zoe bloque Bob pendant une demande (Bob → Zoe).
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  const y = await demandeVers(bob, 'kitesurf');
  const z = await demandeVers(bob, 'paddle');
  await ok(zoe.call('POST', '/api/v1/blocages', { demande: z.id }));
  // Lea signale Tom (dossier « u_ ») : la paire Lea–Tom passe sous scellé, pas la demande de Bob.
  await ok(lea.call('POST', '/api/v1/personnes/signaler', { pseudo: 'Tom_kite', motif: 'harcelement' }), 202);
  const dossier = env.DB.raw.prepare("SELECT cible_id FROM signalements_contenus WHERE cible_type = 'personne'").get().cible_id;
  await ok(owner.call('POST', '/api/v1/moderation', { action: 'signalement_autorites', cible: dossier, pays: 'FR' }));
  assert.ok(scelle(x.id) > c.t + 365 * DAY, 'la paire du dossier : jusqu’à la levée');
  assert.equal(scelle(y.id), null, 'une demande d’un tiers sans rapport avec le dossier n’est pas scellée');
  assert.ok(scelle(z.id) <= c.t + 365 * DAY, 'un scellé d’une autre paire n’est pas prolongé');
  await bob.login('bob@example.com');
  const sup = await ok(bob.call('DELETE', '/api/v1/account'));
  assert.ok(sup.differe === '2027-12', JSON.stringify(sup)); // le scellé de Bob–Zoe (12 mois), jamais 9999
  // Levée par le fondateur : le scellé repart pour 12 mois, journalisé sans identifiant.
  await erreur(owner.call('POST', '/api/v1/moderation', { action: 'lever_scelle', cible: 'u_' + '0'.repeat(20) }), 404, 'introuvable');
  await erreur(owner.call('POST', '/api/v1/moderation', { action: 'lever_scelle', cible: 'n_importe' }), 400, 'champ_invalide');
  assert.deepEqual(await ok(owner.call('POST', '/api/v1/moderation', { action: 'lever_scelle', cible: dossier })), { ok: true });
  assert.equal(scelle(x.id), c.t + 365 * DAY);
  assert.equal(compter(env, 'journal_moderation', "action = 'lever_scelle' AND (cible IS NULL OR cible = ?)", dossier), 1);
  await erreur(owner.call('POST', '/api/v1/moderation', { action: 'lever_scelle', cible: dossier }), 409, 'statut_bloque');
  // Fin des 12 mois : la nuit efface (pas avant).
  c.t += 360 * DAY; await nuit(w, env);
  assert.deepEqual([compter(env, 'demandes_contact', 'id IN (?, ?)', x.id, z.id), compter(env, 'contact_moyens', 'demande_id = ?', x.id)], [2, 2]);
  c.t += 6 * DAY; await nuit(w, env);
  // Bob–Zoe (retirée des vues) : effacée ; Lea–Tom (fermée à effaceLe) : sans moyens ni pseudos scellés, gardée 180 jours
  // pour la règle « une demande par paire » (§ 6.4), puis effacée.
  assert.equal(compter(env, 'demandes_contact', 'id = ?', z.id), 0);
  assert.equal(compter(env, 'contact_moyens', 'demande_id IN (?, ?)', x.id, z.id), 0);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT etat, scelle_jusqu_au AS s, pseudos_scelles AS p FROM demandes_contact WHERE id = ?').get(x.id) }, { etat: 'ferme', s: null, p: null });
  c.t += 181 * DAY; await nuit(w, env);
  assert.equal(compter(env, 'demandes_contact', 'id = ?', x.id), 0);
});

test('§ 9 test 12 (lot c, suite) : un signalement par carte (dossier « v_ ») est lisible et exploitable par le fondateur', async () => {
  const { c, w, env, lea, tom } = await scene();
  const owner = await membre(w, env, OWNER, { pseudo: 'Thomas_ob' });
  const k = carteDe(await cartes(lea, lea.depart), 'kitesurf').carte;
  await ok(lea.call('POST', '/api/v1/personnes/signaler', { carte: k, motif: 'mineur' }), 202);
  const m = await moderation(owner);
  const dossier = m.personnes.find((p) => p.cibleType === 'depart').cible;
  assert.equal(dossier, tom.depart);
  // Le départ scellé, son dossier et le pseudo du moment : lus par le fondateur seul, consultation journalisée.
  const dep = m.quiYVa.departs.find((d) => d.dossier === dossier);
  assert.deepEqual([dep.pseudo, dep.pays, dep.zone, dep.mois, dep.quinzaine, dep.urgent], ['Tom_kite', 'PT', 'pt-ericeira', '2026-12', 2, true]);
  assert.ok(!JSON.stringify(m.quiYVa).match(/[0-9a-f]{8}-[0-9a-f]{4}-/), 'jamais un identifiant de compte');
  assert.ok(compter(env, 'journal_moderation', "action = 'consulter_scelle'") >= 1);
  assert.equal(compter(env, 'journal_moderation', 'cible = ?', dossier), 0, 'jamais l’identifiant d’un départ au journal');
  // Autorités sur « v_ » : le départ est gardé jusqu'à la levée ; lever_scelle le ramène à 12 mois.
  await ok(owner.call('POST', '/api/v1/moderation', { action: 'signalement_autorites', cible: dossier, pays: 'PT' }));
  const s = () => env.DB.raw.prepare('SELECT scelle_jusqu_au AS s FROM departs WHERE id = ?').get(dossier).s;
  assert.ok(s() > c.t + 365 * DAY);
  await ok(owner.call('POST', '/api/v1/moderation', { action: 'lever_scelle', cible: dossier }));
  assert.equal(s(), c.t + 365 * DAY);
});

test('§ 9 test 13 (lot c) : suspension « mineur » — contacts fermés et moyens retirés des vues ; ses demandes en tête de file', async () => {
  const { w, env, lea, tom, bob, zoe } = await scene();
  const owner = await membre(w, env, OWNER, { pseudo: 'Thomas_ob' });
  // Une paire sous scellé sans personne suspendue (Bob bloque Zoe pendant une demande).
  const y = await demandeVers(bob, 'paddle');
  await ok(zoe.call('POST', '/api/v1/blocages', { demande: y.id }));
  // Tom ↔ Lea ouvert ; Tom a aussi demandé Zoe… non : bloquée ; Tom demande Bob.
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  const z = await demandeVers(tom, 'bodyboard');
  vieillir(env); // signaleur fiable
  await ok(lea.call('POST', '/api/v1/personnes/signaler', { demande: x.id, motif: 'mineur' }), 202);
  assert.ok(env.DB.raw.prepare("SELECT relation_suspendue_le FROM profils_publics WHERE pseudo = 'Tom_kite'").get().relation_suspendue_le);
  for (const d of [lea, tom, bob]) {
    const v = await contacts(d);
    assert.deepEqual([v.recues, v.envoyees, v.ouverts], [[], [], []], JSON.stringify(v));
  }
  assert.deepEqual((await ok(tom.call('GET', '/api/v1/departs/miens'))).departs, []);
  assert.equal(compter(env, 'contact_moyens', 'demande_id IN (?, ?) AND scelle_jusqu_au IS NOT NULL', x.id, z.id), 3);
  const f = (await moderation(owner)).quiYVa.scelles;
  assert.deepEqual(f.map((s) => [s.demande, s.urgent]), [[x.id, true], [z.id, true], [y.id, false]]);
});

test('§ 9 test 14 (lot c) : suppression d’un compte — contact « fermé » chez l’autre sans le moyen ; scellé → différée', async () => {
  const { w, env, lea, tom, bob, zoe } = await scene();
  await voyageurs(w, env, 'Pt', 1);
  vieillir(env);
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  await tom.login('tom@example.com');
  const sup = await ok(tom.call('DELETE', '/api/v1/account'));
  assert.ok(!('differe' in sup));
  const o = (await contacts(lea)).ouverts;
  assert.deepEqual(o, [{ id: x.id, etat: 'ferme', avec: { pseudo: null } }]);
  assert.equal(compter(env, 'contact_moyens'), 0);
  // Scellé en cours (blocage pendant une demande) : suppression différée au mois de la fin du scellé.
  const y = await demandeVers(bob, 'paddle');
  await ok(bob.call('POST', '/api/v1/blocages', { demande: y.id }));
  await zoe.login('zoe@example.com');
  const d = await ok(zoe.call('DELETE', '/api/v1/account'));
  assert.deepEqual([d.ok, d.differe], [true, '2027-12']);
  assert.equal(compter(env, 'demandes_contact', 'id = ?', y.id), 1);
  assert.equal(compter(env, 'contact_moyens', 'demande_id = ?', y.id), 1);
  void w;
});

test('§ 9 test 15 (lot c) : export — departs et contacts ; jamais refusee côté demandeur ; jamais le moyen de l’autre', async () => {
  const { lea, tom, bob } = await scene();
  const x = await demandeVers(lea, 'kitesurf');
  const y = await demandeVers(lea, 'bodyboard');
  await ok(refuser(tom, x.id));
  await ok(accepter(bob, y.id, { type: 'telegram', valeur: 'bob_tg_99' }));
  const e = await exporter(lea);
  assert.deepEqual(e.departs.map((d) => [d.id, d.lieu, d.mois]), [[lea.depart, { type: 'pays', id: 'PT' }, '2026-12']]);
  assert.deepEqual(Object.keys(e.contacts).sort(), ['envoyes', 'ouverts', 'recus']);
  assert.deepEqual(e.contacts.envoyes.map((z) => [z.id, z.etat]).sort(), [[x.id, 'envoyee'], [y.id, 'ouvert']].sort());
  assert.deepEqual(e.contacts.ouverts.map((z) => [z.id, z.monMoyen]), [[y.id, INSTA]]);
  const s = JSON.stringify(e);
  assert.ok(!s.includes('refusee') && !s.includes('bob_tg_99'));
  const eb = JSON.stringify(await exporter(bob));
  assert.ok(!eb.includes('lea.surf') && eb.includes('bob_tg_99'));
  // Côté destinataire, le refus est le sien : il le relit.
  assert.equal((await exporter(tom)).contacts.recus[0].etat, 'refusee');
});

test('§ 9 test 16 (lot c) : src/mcp.js ne nomme aucune table de « Qui y va ? »', () => {
  const mcp = readFileSync(new URL('../server/ob-api/src/mcp.js', import.meta.url), 'utf8');
  for (const t of ['departs', 'demandes_contact', 'contact_moyens', 'relation_ip', 'qui-y-va', 'qui_y_va']) assert.ok(!mcp.includes(t), t);
  const toml = readFileSync(new URL('../server/ob-api/wrangler.toml', import.meta.url), 'utf8');
  for (const nom of ['QUI_Y_VA_OUVERT', 'CONTACTS_OUVERTS', 'CONTACTS_TEXTE_LIBRE']) assert.match(toml, new RegExp(`^${nom} = "0"$`, 'm'), nom);
  for (const [nom, v] of [['CONSEILS_VERSION', '2027-01'], ['QUI_Y_VA_SEUIL', '3'], ['QUI_Y_VA_FENETRE_JOURS', '30'], ['DEPARTS_BUDGET_JOUR', '200'], ['CONTACTS_BUDGET_JOUR', '50']])
    assert.match(toml, new RegExp(`^${nom} = "${v}"$`, 'm'), nom);
  const migration = readFileSync(new URL('../server/ob-api/migrations/0011_qui_y_va.sql', import.meta.url), 'utf8');
  for (const t of ['departs', 'demandes_contact', 'contact_moyens', 'relation_ip']) assert.match(migration, new RegExp(`CREATE TABLE ${t} \\(`), t);
});

test('§ 9 test 17 (lot c) : seuil sans chiffre — compte exactement l’ensemble rendu ; QUI_Y_VA_SEUIL = "1" vaut 3', async () => {
  // Fenêtre de 60 jours : un départ à deux mois d'écart est dans SA fenêtre, et seule la règle du mois l'écarte.
  const { w, env } = await banc({ QUI_Y_VA_SEUIL: '1', QUI_Y_VA_FENETRE_JOURS: '60' });
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  lea.depart = await depart(lea);
  await voyageurs(w, env, 'Dec', 2);
  const vide = await cartes(lea, lea.depart);
  assert.deepEqual([vide.cartes, vide.assez, vide.plus], [[], false, false]);
  assert.ok(!nombres(vide), JSON.stringify(vide));
  await voyageurs(w, env, 'Fev', 1, { mois: '2027-02', activites: ['kayak'] });
  assert.deepEqual((await cartes(lea, lea.depart)).assez, false, 'deux mois d’écart : hors de l’ensemble, hors du seuil');
  await voyageurs(w, env, 'Jan', 1, { mois: '2027-01', activites: ['paddle'] });
  const trois = await cartes(lea, lea.depart);
  assert.deepEqual([trois.cartes.length, trois.assez], [3, true]);
  assert.ok(!carteDe(trois, 'kayak'));
  await ok(lea.call('POST', '/api/v1/blocages', { pseudo: 'Jan0' }));
  assert.deepEqual((await cartes(lea, lea.depart)).cartes, [], 'une personne bloquée ne compte pas');
});

test('§ 9 test 18 (lot c) : fenêtre depuis le 1er du mois, jamais la quinzaine ; expireLe ; FENETRE "90" vaut 30', async () => {
  // 31 décembre : le mois de mars commence dans 60 jours.
  const { c, w, env } = await banc({}, UTC(2026, 12, 31));
  const x = await membre(w, env, 'x@example.com', { pseudo: 'Xav_mars' });
  x.depart = await depart(x, { mois: '2027-03', activites: ['kitesurf'] });
  assert.deepEqual(await erreur(voir(x, x.depart), 403, 'hors_fenetre'), { error: 'hors_fenetre', visibleDes: '2027-01-30' });
  assert.equal((await ok(x.call('GET', '/api/v1/departs/miens'))).departs[0].visibleDes, '2027-01-30');
  const y = await membre(w, env, 'y@example.com', { pseudo: 'Yan_mars' });
  y.depart = await depart(y, { mois: '2027-03', quinzaine: 2, activites: ['windsurf'] });
  const z = await membre(w, env, 'z@example.com', { pseudo: 'Zia_mars' });
  z.depart = await depart(z, { mois: '2027-03', quinzaine: 1, activites: ['kayak'] });
  const r = await membre(w, env, 'r@example.com', { pseudo: 'Rio_fev' });
  r.depart = await depart(r, { mois: '2027-02' });
  const fev = await voyageurs(w, env, 'Fev', 2, { mois: '2027-02', activites: ['paddle'] });
  const r2 = await membre(w, env, 'r2@example.com', { pseudo: 'Rio_avril' });
  r2.depart = await depart(r2, { mois: '2027-04' });
  const avr = await voyageurs(w, env, 'Avr', 3, { mois: '2027-04', activites: ['snorkeling'] });
  vieillir(env);
  const tous = [x, y, z, r, r2, ...fev, ...avr];
  await erreur(voir(r, r.depart), 403, 'hors_fenetre');
  // 15 janvier : mars commence dans 45 jours ; le lecteur de février voit ses cartes, pas celles de mars.
  await avancer(c, UTC(2027, 1, 15) - c.t, ...tous);
  const j15 = await cartes(r, r.depart);
  assert.equal(j15.cartes.length, 0, 'seulement 2 départs de février : sous le seuil');
  env.DB.raw.prepare("UPDATE departs SET mois = '2027-02' WHERE id = ?").run(avr[0].depart);
  const j15b = await cartes(r, r.depart);
  assert.equal(j15b.cartes.length, 3);
  assert.ok(!['kitesurf', 'windsurf', 'kayak'].some((a) => carteDe(j15b, a)), 'mars, à 45 jours : absent');
  env.DB.raw.prepare("UPDATE departs SET mois = '2027-04' WHERE id = ?").run(avr[0].depart);
  // 4 février : mars commence dans 25 jours ; présent, 2ᵉ quinzaine comprise (elle commence dans 40 jours).
  await avancer(c, UTC(2027, 2, 4) - c.t, ...tous);
  const f4 = await cartes(r, r.depart);
  for (const a of ['kitesurf', 'windsurf', 'kayak']) assert.ok(carteDe(f4, a), a);
  assert.ok(f4.cartes.every((k) => !('quinzaine' in k)));
  // 5 mars : demande vers la 1ʳᵉ quinzaine → expireLe le 19 (14 jours), pas le 15.
  await avancer(c, UTC(2027, 3, 5) - c.t, ...tous);
  const m5 = await cartes(r2, r2.depart);
  assert.equal((await ok(demander(r2, r2.depart, carteDe(m5, 'kayak').carte), 201)).expireLe, '2027-03-19');
  // 16 mars et 31 mars : la 1ʳᵉ quinzaine est encore là ; 1er avril : plus là.
  for (const t of [UTC(2027, 3, 16), UTC(2027, 3, 25)]) {
    await avancer(c, t - c.t, ...tous);
    assert.ok(carteDe(await cartes(r2, r2.depart), 'kayak'), new Date(t).toISOString());
  }
  // 25 mars : demande vers mars → expireLe le dernier jour du mois.
  const m25 = await cartes(r2, r2.depart);
  assert.equal((await ok(demander(r2, r2.depart, carteDe(m25, 'kitesurf').carte), 201)).expireLe, '2027-03-31');
  await avancer(c, UTC(2027, 3, 31, 23) - c.t, ...tous);
  assert.ok(carteDe(await cartes(r2, r2.depart), 'windsurf'));
  await avancer(c, UTC(2027, 4, 1, 1) - c.t, ...tous);
  const a1 = await cartes(r2, r2.depart);
  assert.equal(a1.cartes.length, 3);
  assert.ok(!['kitesurf', 'windsurf', 'kayak'].some((a) => carteDe(a1, a)), 'le lendemain du dernier jour : absent');
  // QUI_Y_VA_FENETRE_JOURS = "90" : traité comme 30.
  const b = await banc({ QUI_Y_VA_FENETRE_JOURS: '90' });
  const lea = await membre(b.w, b.env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const fevrier = await depart(lea, { mois: '2027-02' });
  assert.equal((await erreur(voir(lea, fevrier), 403, 'hors_fenetre')).visibleDes, '2027-01-02');
  assert.equal((await ok(lea.call('GET', '/api/v1/departs/miens'))).departs[0].visibleDes, '2027-01-02');
});

test('§ 9 test 19 (lot c) : G9 — aucune clé interdite, à toute profondeur, dans les routes du lot et l’export', async () => {
  const { lea, tom, bob } = await scene();
  const reponses = [];
  const garde = async (r) => { const x = await r; reponses.push(x.data); return x.data; };
  await garde(lea.call('GET', '/api/v1/departs/miens'));
  await garde(partir(lea, { mois: '2027-01', visible: false }));
  await garde(lea.call('POST', '/api/v1/departs/visible', { id: lea.depart, visible: true }));
  const r = await garde(voir(lea, lea.depart));
  const x = await garde(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte));
  await garde(demander(lea, lea.depart, carteDe(r, 'bodyboard').carte));
  for (const d of [lea, tom, bob]) await garde(d.call('GET', '/api/v1/contacts'));
  await garde(accepter(tom, x.id));
  for (const d of [lea, tom]) await garde(d.call('GET', '/api/v1/contacts'));
  const y = (await contacts(bob)).recues[0];
  await garde(refuser(bob, y.id));
  await garde(lea.call('POST', '/api/v1/contacts/fermer', { id: x.id }));
  await garde(lea.call('POST', '/api/v1/departs/retirer', { id: lea.depart }));
  for (const d of [lea, tom, bob]) {
    const e = await exporter(d);
    reponses.push(e.departs, e.contacts);
  }
  const vues = [...cles(reponses)].map((k) => k.toLowerCase());
  for (const k of CLES_G9) assert.ok(!vues.includes(k), k);
});

test('§ 9 test 20 (lot c) : zone d’un contact — libellé large, ou le pays seul ; aucun nom de spot', async () => {
  const { w, env } = await banc();
  const paire = async (nom, pays, zone) => {
    const a = await membre(w, env, `${nom}a@example.com`, { pseudo: `${nom}_a` });
    a.depart = await depart(a, { pays });
    const b = await membre(w, env, `${nom}b@example.com`, { pseudo: `${nom}_b` });
    b.depart = await depart(b, { pays: undefined, zone, quinzaine: 1, activites: ['kitesurf'] });
    await voyageurs(w, env, `${nom}x`, 2, { pays, activites: ['paddle'] });
    vieillir(env);
    const x = await demandeVers(a, 'kitesurf');
    await ok(accepter(b, x.id));
    return (await contacts(a)).ouverts[0].lieu;
  };
  const landes = await paire('Fr', 'FR', 'fr-landes-hossegor');
  assert.deepEqual(landes, { type: 'zone', nom: 'Sud des Landes' });
  assert.ok(!/hossegor|seignosse|capbreton/i.test(JSON.stringify(landes)));
  const roques = await paire('Ve', 'VE', 've-losroques');
  assert.deepEqual(roques, { type: 'pays', id: 'VE' });
  assert.ok(!/roques/i.test(JSON.stringify(roques)));
});

test('§ 9 test 11 (lot c, suite) : 11ᵉ demande de la semaine → limite « semaine » et le jour où la plus ancienne sort des 7 jours', async () => {
  const { c, env, lea } = await scene();
  const sub = await subDe('lea@example.com');
  // Dix demandes déjà envoyées sur les six derniers jours (posées en base : le Guard suit l'heure réelle), aucune en attente.
  const ins = env.DB.raw.prepare(`INSERT INTO demandes_contact (id, de, vers, phrase, etat, cree_le, expire_le) VALUES (?, ?, NULL, 'session', 'expiree', ?, ?)`);
  for (let i = 0; i < 10; i++) ins.run(nid('x'), sub, c.t - (6 * DAY - i * 12 * 3600 * 1000) , c.t - DAY);
  const r = await cartes(lea, lea.depart);
  const lim = await erreur(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte), 429, 'limite_demandes');
  assert.equal(lim.limite, 'semaine');
  assert.equal(lim.possibleLe, new Date(c.t - 6 * DAY + 7 * DAY).toISOString().slice(0, 10));
  assert.deepEqual(Object.keys(lim).sort(), ['error', 'limite', 'possibleLe']);
});

test('§ 6.2 : redemandeLe — même date pour un refus et pour une demande ignorée ; jamais pour une demande reçue ; null si ouvert', async () => {
  const { c, env, lea, tom, bob } = await scene();
  const jourDe = (ms) => new Date(ms).toISOString().slice(0, 10);
  const r = await cartes(lea, lea.depart);
  const versTom = await ok(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte), 201);
  const versBob = await ok(demander(lea, lea.depart, carteDe(r, 'bodyboard').carte), 201);
  assert.equal(versTom.expireLe, versBob.expireLe);
  // Tom refuse le lendemain ; Bob ne répond pas.
  await avancer(c, DAY, lea, tom, bob);
  const x = (await contacts(tom)).recues[0];
  await ok(refuser(tom, x.id));
  const { expire_le } = env.DB.raw.prepare('SELECT expire_le FROM demandes_contact WHERE id = ?').get(versTom.id);
  const attendu = jourDe(expire_le + 180 * DAY);
  const apres = await cartes(lea, lea.depart);
  const kTom = carteDe(apres, 'kitesurf'), kBob = carteDe(apres, 'bodyboard');
  assert.equal(kTom.dejaDemande, true);
  assert.equal(kBob.dejaDemande, true);
  assert.equal(kTom.redemandeLe, kBob.redemandeLe, 'le refus ne doit pas se voir');
  assert.equal(kTom.redemandeLe, attendu, 'expiration + 180 jours, jamais depuis le refus');
  const e1 = await erreur(demander(lea, lea.depart, kTom.carte), 409, 'deja_demande');
  const e2 = await erreur(demander(lea, lea.depart, kBob.carte), 409, 'deja_demande');
  assert.equal(e1.redemandeLe, kTom.redemandeLe);
  assert.equal(e2.redemandeLe, kTom.redemandeLe);
  // Tom, qui a reçu la demande, n'apprend pas le jour où Lea l'a envoyée.
  const rt = await cartes(tom, tom.depart);
  const e3 = await erreur(demander(tom, tom.depart, carteDe(rt, 'surf').carte, { moyen: TELEGRAM }), 409, 'deja_demande');
  assert.equal(e3.redemandeLe, null);
  assert.equal(carteDe(rt, 'surf').redemandeLe, null);
});

test('§ 6.2 : redemandeLe — un contact ouvert puis fermé (ou bloqué) ne rend jamais la date de fermeture', async () => {
  const { c, lea, tom, bob } = await scene();
  const x = await demandeVers(lea, 'kitesurf');
  await ok(accepter(tom, x.id));
  await avancer(c, 3 * DAY, lea, tom, bob);
  await ok(tom.call('POST', '/api/v1/contacts/fermer', { id: x.id }));
  const k = carteDe(await cartes(lea, lea.depart), 'kitesurf');
  assert.equal(k.dejaDemande, true);
  assert.equal(k.redemandeLe, null, 'la date trahirait le jour où Tom a fermé');
  const e = await erreur(demander(lea, lea.depart, k.carte), 409, 'deja_demande');
  assert.equal(e.redemandeLe, null);
});

test('§ 6.2 : limite du jour — possibleLe suit la plus ancienne des 3 demandes des dernières 24 h', async () => {
  const { c, env, lea } = await scene();
  const sub = await subDe('lea@example.com');
  const H = 3600 * 1000;
  const ins = env.DB.raw.prepare(`INSERT INTO demandes_contact (id, de, vers, phrase, etat, cree_le, expire_le) VALUES (?, ?, NULL, 'session', 'expiree', ?, ?)`);
  for (const h of [20, 10, 1]) ins.run(nid('x'), sub, c.t - h * H, c.t - H);
  const jourDe = (ms) => new Date(ms).toISOString().slice(0, 10);
  const attendu = jourDe(c.t - 20 * H + DAY);
  assert.notEqual(attendu, jourDe(c.t - 1 * H + DAY), 'le test doit distinguer la plus ancienne de la plus récente');
  const r = await cartes(lea, lea.depart);
  const lim = await erreur(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte), 429, 'limite_demandes');
  assert.deepEqual([lim.limite, lim.possibleLe], ['jour', attendu]);
});

test('§ 6.2 : jour et semaine atteints ensemble — la plus tardive des deux dates, avec sa limite', async () => {
  const { c, env, lea } = await scene();
  const sub = await subDe('lea@example.com');
  const H = 3600 * 1000;
  const ins = env.DB.raw.prepare(`INSERT INTO demandes_contact (id, de, vers, phrase, etat, cree_le, expire_le) VALUES (?, ?, NULL, 'session', 'expiree', ?, ?)`);
  for (let i = 0; i < 7; i++) ins.run(nid('x'), sub, c.t - 3 * DAY - i * H, c.t - H);
  for (const h of [5, 3, 1]) ins.run(nid('x'), sub, c.t - h * H, c.t - H);
  const r = await cartes(lea, lea.depart);
  const lim = await erreur(demander(lea, lea.depart, carteDe(r, 'kitesurf').carte), 429, 'limite_demandes');
  assert.equal(lim.limite, 'semaine');
  assert.equal(lim.possibleLe, new Date(c.t - 3 * DAY - 6 * H + 7 * DAY).toISOString().slice(0, 10));
});

test('§ 6.2 : une demande close depuis plus de 180 jours ne compte plus, ni sur la carte, ni à l’envoi', async () => {
  const { c, env, lea } = await scene();
  const lea_ = await subDe('lea@example.com'), tom_ = await subDe('tom@example.com');
  env.DB.raw.prepare(`INSERT INTO demandes_contact (id, de, vers, phrase, etat, cree_le, expire_le, ferme_le) VALUES (?, ?, ?, 'session', 'expiree', ?, ?, ?)`)
    .run(nid('x'), lea_, tom_, c.t - 200 * DAY, c.t - 186 * DAY, c.t - 186 * DAY);
  const k = carteDe(await cartes(lea, lea.depart), 'kitesurf');
  assert.deepEqual([k.dejaDemande, k.redemandeLe], [false, null]);
  await ok(demander(lea, lea.depart, k.carte), 201);
});
