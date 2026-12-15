/* Worker ob-api : le profil public enrichi (server/ob-api/GENS-CONTRAT.md § 4, lot b, tests 1 à 9 du § 9).
   Chaque test porte le numéro du § 9 qu'il couvre. Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent
   QUE dans ce test (adresses @example.com). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorker } from '../server/ob-api/src/index.js';
import { INTERETS } from '../server/ob-api/src/profil-enrichi.js';
import { LANGUES } from '../server/ob-api/src/langues.js';
import LIEUX from '../server/ob-api/src/lieux-index.js';
import { serverDir } from './ob-api-helpers.mjs';
import { envOuvert, membre, retour, nid, clock, device, SPOT, OWNER } from './communaute-helpers.mjs';

// Pas d'horloge : quelques minutes, pour rester sous la durée du jeton de connexion.
const PAS = 5 * 60_000;

const ouvert = (extra = {}) => envOuvert({ PROFIL_ENRICHI_OUVERT: '1', ...extra });
const ecrire = (d, corps) => d.call('PUT', '/api/v1/profil/moi', corps);
const voir = (d, pseudo = 'Lea_surf') => d.call('GET', `/api/v1/profil?pseudo=${pseudo}`);
const moi = async (d) => (await d.call('GET', '/api/v1/profil/moi')).data;
const exporter = async (d) => (await d.call('GET', '/api/v1/account/export')).data.communaute;
const TROIS = ['tous', 'membres', 'personne'], QUATRE = ['tous', 'membres', 'contacts', 'personne'];
const PERMIS = { activites: TROIS, niveau: TROIS, passeport: TROIS, paysFaits: QUATRE, interets: QUATRE, langues: QUATRE };
/** Clés de la réponse de GET /profil que montre chaque champ réglable. */
const CLES = { activites: ['activites'], niveau: ['niveau'], passeport: ['retours', 'aide', 'gardien'], paysFaits: ['paysFaits'], interets: ['interets'], langues: ['langues'] };
const CLES_G9 = ['genre', 'sexe', 'age', 'photo', 'avatar', 'distance', 'disponible', 'dispo', 'maintenant', 'enligne'];
const ENRICHI = { paysFaits: ['PT', 'MA'], interets: ['photo', 'rando'], langues: ['fr', 'en'] };
const TOUT_TOUS = { activites: 'tous', niveau: 'tous', passeport: 'tous', paysFaits: 'tous', interets: 'tous', langues: 'tous' };
/** Toutes les clés d'une réponse, à toute profondeur. */
function cles(v, out = new Set()) {
  if (Array.isArray(v)) for (const x of v) cles(x, out);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); cles(x, out); }
  return out;
}
async function ok(r) {
  const x = await r;
  assert.equal(x.status, 200, JSON.stringify(x.data));
  return x.data;
}
/** Un second appareil connecté au même compte, avec une autre IP (mêmes cookies). */
function autreAppareil(w, env, d, ip) {
  const x = device(w, env, { ip });
  Object.assign(x.jar, d.jar);
  return x;
}

test('§ 9 test 1 (lot b) : matrice de visibilité — chaque champ × chaque niveau × chaque lecteur ; « contacts » vaut « personne »', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });                  // membre de 18 ans et plus
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: false }); // membre qui a répondu « non »
  const bob = await membre(w, env, 'bob@example.com', { pseudo: 'Bob_ride' });                   // bloqué par Lea
  const zoe = await membre(w, env, 'zoe@example.com', { pseudo: 'Zoe_vague' });                  // a bloqué Lea
  // Lecteurs majeurs mais suspendus, restreints ou bannis : servis comme sans compte (« tous »).
  const suspendu = await membre(w, env, 'suspendu@example.com', { pseudo: 'Sus_pendu' });
  const restreint = await membre(w, env, 'restreint@example.com', { pseudo: 'Res_treint' });
  const banni = await membre(w, env, 'banni@example.com', { pseudo: 'Ban_ni' });
  const poser = (col, pseudo) => env.DB.raw.prepare(`UPDATE profils_publics SET ${col} = ? WHERE pseudo = ?`).run(c.t, pseudo);
  poser('relation_suspendue_le', 'Sus_pendu'); poser('restreint_le', 'Res_treint'); poser('banni_le', 'Ban_ni');
  const anon = device(w, env, { ip: '203.0.113.80' });
  await retour(lea, SPOT, '2026-12-07', { signe: true });
  await ok(ecrire(lea, ENRICHI));
  await ok(lea.call('POST', '/api/v1/blocages', { pseudo: 'Bob_ride' }));
  await ok(zoe.call('POST', '/api/v1/blocages', { pseudo: 'Lea_surf' }));
  const lecteurs = { anon, tom, jeune, lea, suspendu, restreint, banni };
  const voitNiveau = { anon: ['tous'], tom: ['tous', 'membres'], jeune: ['tous'], lea: ['tous', 'membres'], suspendu: ['tous'], restreint: ['tous'], banni: ['tous'] };
  for (const niveau of QUATRE) {
    const visibilite = Object.fromEntries(Object.entries(PERMIS).map(([champ, permis]) => [champ, permis.includes(niveau) ? niveau : 'personne']));
    const prive = await ok(ecrire(lea, { visibilite }));
    assert.deepEqual(prive.profil.visibilite, { ...visibilite, departs: 'personne' }, 'la personne lit le niveau qu’elle a choisi');
    for (const [nom, d] of Object.entries(lecteurs)) {
      const p = await ok(voir(d));
      assert.equal(p.vu, voitNiveau[nom].includes('membres') ? 'membres' : 'tous', `${nom} : vu`);
      for (const [champ, ks] of Object.entries(CLES)) {
        const attendu = voitNiveau[nom].includes(visibilite[champ]);
        for (const k of ks) assert.equal(k in p, attendu, `${champ} au niveau ${visibilite[champ]}, lu par ${nom} (${k})`);
      }
      assert.ok(!('spots' in p) && !('departs' in p));
    }
    // Personne bloquée, dans un sens ou dans l'autre : 404, quel que soit le niveau.
    for (const d of [bob, zoe]) assert.deepEqual([(await voir(d)).status, (await voir(d)).data], [404, { error: 'profil_introuvable' }]);
  }
  // Soi-même : tout dans GET /profil/moi, même au niveau « personne » ; GET /profil la sert comme aux membres.
  const m = await moi(lea);
  assert.deepEqual([m.profil.paysFaits, m.profil.interets, m.profil.langues, m.profil.activites, m.profil.niveau], [['PT', 'MA'], ['photo', 'rando'], ['fr', 'en'], ['surf'], 'intermediaire']);
  // Niveau non permis pour un champ.
  for (const v of [{ activites: 'contacts' }, { passeport: 'contacts' }, { niveau: 'amis' }, { departs: 'membres' }, { departs: 'tous' }])
    assert.deepEqual((await ecrire(lea, { visibilite: v })).data, { error: 'champ_invalide' }, JSON.stringify(v));
  // « contacts » se règle (choix gardé) mais ne montre rien à ce lot.
  await ok(ecrire(lea, { visibilite: { departs: 'contacts', paysFaits: 'contacts' } }));
  assert.equal((await moi(lea)).profil.visibilite.departs, 'contacts');
  assert.ok(!('paysFaits' in (await ok(voir(tom)))));
});

test('§ 9 test 2 (lot b) : valeurs par défaut — nouveau profil tout à « personne » ; profil existant : activités, niveau, passeport à « tous »', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const raw = env.DB.raw;
  // Base d'avant la migration 0010 : on retire ses colonnes avant la première requête, et on crée un profil « existant ».
  for (const col of ['visibilite', 'langues', 'interets', 'pays_faits']) raw.exec(`ALTER TABLE profils_publics DROP COLUMN ${col}`);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' });
  await retour(lea, SPOT, '2026-12-07', { signe: true });
  const anon = device(w, env, { ip: '203.0.113.81' });
  // Sans la migration : règle d'avant (passeport public), champs nouveaux refusés.
  const avant = await ok(voir(anon));
  assert.deepEqual([avant.activites, avant.niveau, avant.retours, avant.aide, avant.vu], [['surf'], 'intermediaire', 1, false, 'tous']);
  assert.deepEqual((await ecrire(lea, { paysFaits: ['PT'] })).data, { error: 'profil_enrichi_ferme' });
  assert.ok(!('visibilite' in (await moi(lea)).profil));
  // La migration 0010 : le profil existant garde activités, niveau et passeport à « tous », avec la date de sa création.
  c.t += PAS;
  raw.exec(readFileSync(`${serverDir}/migrations/0010_profil_enrichi.sql`, 'utf8'));
  assert.throws(() => raw.exec(readFileSync(`${serverDir}/migrations/0010_profil_enrichi.sql`, 'utf8')), 'relancée : échoue dès la première instruction');
  const existant = await ok(voir(anon));
  assert.deepEqual(Object.keys(existant).sort(), ['activites', 'aide', 'fondateur', 'gardien', 'membreDepuis', 'niveau', 'pseudo', 'retours', 'verifie', 'vu'].sort());
  assert.deepEqual((await moi(lea)).profil.visibilite,
    { activites: 'tous', niveau: 'tous', passeport: 'tous', paysFaits: 'personne', interets: 'personne', langues: 'personne', departs: 'personne' });
  const creeLe = raw.prepare('SELECT cree_le FROM profils_publics WHERE pseudo = ?').get('Lea_surf').cree_le;
  assert.deepEqual((await exporter(lea)).profilEnrichi.visibilite.activites, { niveau: 'tous', le: new Date(creeLe).toISOString() });
  // Un profil créé après la migration : tout à « personne ».
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  await retour(tom, SPOT, '2026-12-07', { signe: true });
  assert.deepEqual((await moi(tom)).profil.visibilite,
    { activites: 'personne', niveau: 'personne', passeport: 'personne', paysFaits: 'personne', interets: 'personne', langues: 'personne', departs: 'personne' });
  for (const d of [anon, lea]) assert.deepEqual(Object.keys(await ok(voir(d, 'Tom_kite'))).sort(), ['fondateur', 'membreDepuis', 'pseudo', 'verifie', 'vu']);
  assert.deepEqual((await exporter(tom)).profilEnrichi, { paysFaits: [], interets: [], langues: [], visibilite: {} });
});

test('§ 9 test 3 (lot b) : consentement champ par champ — sans nommer le champ ou « * » → 400 ; la date de chaque consentement est exportée', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  for (const visibilite of ['membres', 'tous', '*', { '*': 'tous' }, {}, ['paysFaits'], { tout: 'tous' }, { paysFaits: true }, null])
    assert.deepEqual((await ecrire(lea, { visibilite })).data, { error: 'champ_invalide' }, JSON.stringify(visibilite));
  // Déclarer ses pays ne les montre à personne tant que le champ n'est pas nommé dans `visibilite`.
  await ok(ecrire(lea, { paysFaits: ['PT'], interets: ['photo'] }));
  assert.ok(!('paysFaits' in (await ok(voir(tom)))) && !('interets' in (await ok(voir(tom)))));
  const t1 = c.t;
  await ok(ecrire(lea, { visibilite: { paysFaits: 'membres' } }));
  assert.deepEqual((await ok(voir(tom))).paysFaits, ['PT']);
  assert.ok(!('interets' in (await ok(voir(tom)))), 'nommer un champ ne règle que lui');
  let exp = (await exporter(lea)).profilEnrichi.visibilite;
  assert.deepEqual(exp.paysFaits, { niveau: 'membres', le: new Date(t1).toISOString() });
  // Même niveau renvoyé : la date du consentement ne bouge pas ; niveau changé : nouvelle date.
  c.t += PAS;
  await ok(ecrire(lea, { visibilite: { paysFaits: 'membres' } }));
  assert.equal((await exporter(lea)).profilEnrichi.visibilite.paysFaits.le, new Date(t1).toISOString());
  c.t += PAS;
  await ok(ecrire(lea, { visibilite: { paysFaits: 'tous', interets: 'personne' } }));
  exp = (await exporter(lea)).profilEnrichi.visibilite;
  assert.deepEqual([exp.paysFaits, exp.interets], [{ niveau: 'tous', le: new Date(c.t).toISOString() }, { niveau: 'personne', le: new Date(c.t).toISOString() }]);
  // Les dates de consentement ne sont jamais rendues aux autres, ni dans GET /profil/moi.
  for (const x of [await ok(voir(tom)), await moi(lea)]) assert.ok(!JSON.stringify(x).includes(new Date(t1).toISOString().slice(0, 10)) && !cles(x).has('le'));
});

test('§ 9 test 4 (lot b) : mineur ou sans réponse d’âge — GET /profil 404 pour tous ; pays faits ou « membres » → 403 age_18_requis', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: false });
  const sans = await membre(w, env, 'sans@example.com', { pseudo: 'Sans_reponse', age18: null });
  const anon = device(w, env, { ip: '203.0.113.82' });
  for (const [d, pseudo] of [[jeune, 'Jeune_surf'], [sans, 'Sans_reponse']]) {
    for (const lecteur of [anon, tom, d]) assert.deepEqual([(await voir(lecteur, pseudo)).status, (await voir(lecteur, pseudo)).data], [404, { error: 'profil_introuvable' }]);
    for (const corps of [{ paysFaits: ['PT'] }, { interets: ['photo'] }, { langues: ['fr'] }, { visibilite: { interets: 'membres' } }, { visibilite: { activites: 'tous' } }, { visibilite: { passeport: 'membres' } }])
      assert.deepEqual((await ecrire(d, corps)).data, { error: 'age_18_requis' }, JSON.stringify(corps));
    // Ce qui ne montre rien reste permis : tout à « personne », listes vides.
    await ok(ecrire(d, { visibilite: { activites: 'personne' }, paysFaits: [], interets: [] }));
  }
  assert.equal((await moi(jeune)).majeur, false);
  // « Oui » dans le même corps : la réponse d'âge compte tout de suite.
  const p = await ok(ecrire(sans, { age18: true, paysFaits: ['PT'], visibilite: { paysFaits: 'membres', activites: 'tous' } }));
  assert.deepEqual([p.majeur, p.profil.paysFaits], [true, ['PT']]);
  assert.deepEqual([(await ok(voir(tom, 'Sans_reponse'))).paysFaits, (await ok(voir(anon, 'Sans_reponse'))).activites], [['PT'], ['surf']]);
  // « Non » verrouillé 12 mois : toujours 403 pour le profil enrichi.
  assert.deepEqual((await ecrire(jeune, { age18: true, paysFaits: ['PT'] })).data, { error: 'age_verrouille' });
});

test('§ 9 test 5 (lot b) : listes fermées — hors liste ou trop longues → 400 ; la date d’ajout de chaque pays est gardée, jamais rendue aux autres', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const codes = LIEUX.pays.map((x) => x.iso);
  assert.ok(codes.length > 60);
  const refus = [
    { paysFaits: ['XX'] }, { paysFaits: ['pt'] }, { paysFaits: ['PT', 'PT'] }, { paysFaits: codes.slice(0, 61) }, { paysFaits: 'PT' }, { paysFaits: [1] }, { paysFaits: null },
    { interets: ['tricot'] }, { interets: INTERETS.slice(0, 9) }, { interets: ['photo', 'photo'] }, { interets: 'photo' },
    { langues: ['xx'] }, { langues: LANGUES.slice(0, 7) }, { langues: [] }, { langues: ['FR'] }, { langues: 'fr' },
  ];
  for (const corps of refus) assert.deepEqual((await ecrire(lea, corps)).data, { error: 'champ_invalide' }, JSON.stringify(corps).slice(0, 80));
  // Les bornes passent : 60 pays, 8 intérêts, 6 langues (le corps tient dans 2 Ko).
  const max = await ok(ecrire(lea, { paysFaits: codes.slice(0, 60), interets: INTERETS.slice(0, 8), langues: LANGUES.slice(0, 6), visibilite: { paysFaits: 'membres', interets: 'membres', langues: 'membres' } }));
  assert.deepEqual([max.profil.paysFaits.length, max.profil.interets.length, max.profil.langues.length], [60, 8, 6]);
  // Dates d'ajout : un pays déjà déclaré garde la sienne.
  c.t += PAS;
  const t0 = c.t;
  await ok(ecrire(lea, { paysFaits: ['PT'] }));
  c.t += 2 * PAS;
  const t1 = c.t;
  await ok(ecrire(lea, { paysFaits: ['PT', 'MA'], langues: null }));
  const brut = JSON.parse(env.DB.raw.prepare('SELECT pays_faits FROM profils_publics WHERE pseudo = ?').get('Lea_surf').pays_faits);
  assert.deepEqual(brut, { PT: t0, MA: t1 });
  assert.deepEqual((await exporter(lea)).profilEnrichi.paysFaits, [{ pays: 'PT', ajouteLe: new Date(t0).toISOString() }, { pays: 'MA', ajouteLe: new Date(t1).toISOString() }]);
  // Jamais rendue aux autres (ni à la personne hors de son export) : des codes, sans date.
  const vu = await ok(voir(tom));
  assert.deepEqual([vu.paysFaits, vu.langues], [['PT', 'MA'], []]);
  for (const x of [vu, await moi(lea)]) {
    const s = JSON.stringify(x);
    for (const t of [t0, t1]) assert.ok(!s.includes(String(t)) && !s.includes(new Date(t).toISOString().slice(0, 10)), s.slice(0, 120));
    assert.ok(!cles(x).has('ajouteLe'));
  }
});

test('§ 9 test 6 (lot b) : limites — 200 lectures « membres » par jour et par compte ; cache public seulement au niveau « tous »', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const jeune = await membre(w, env, 'jeune@example.com', { pseudo: 'Jeune_surf', age18: false });
  await ok(ecrire(lea, { ...ENRICHI, visibilite: { activites: 'tous', interets: 'membres' } }));
  const anon = device(w, env, { ip: '203.0.113.83' });
  // Lectures servies au niveau « tous » par le même compte (service fermé) : jamais comptées dans les 200.
  env.PROFIL_ENRICHI_OUVERT = '0';
  for (let i = 0; i < 30; i++) assert.equal((await voir(autreAppareil(w, env, tom, `198.19.0.${i + 1}`))).data.vu, 'tous');
  env.PROFIL_ENRICHI_OUVERT = '1';
  const reponses = [];
  for (const d of [anon, jeune, tom]) reponses.push(await voir(d));
  for (const r of reponses) {
    assert.equal(r.status, 200);
    if (/public/.test(r.res.headers.get('cache-control'))) assert.equal(r.data.vu, 'tous', 'cache public seulement au niveau « tous »');
  }
  assert.deepEqual(reponses.map((r) => [r.data.vu, r.res.headers.get('cache-control')]),
    [['tous', 'public, max-age=60'], ['tous', 'private, no-store'], ['membres', 'private, no-store']]);
  // 200 lectures « membres » par jour (sur plusieurs appareils : 60 par minute et par IP, existe) ; la 201ᵉ → 429.
  let n = 1;
  for (let i = 0; n < 200; i++) {
    const d = autreAppareil(w, env, tom, `198.18.0.${i + 1}`);
    for (let j = 0; j < 50 && n < 200; j++, n++) assert.equal((await voir(d)).data.vu, 'membres');
  }
  const trop = await voir(autreAppareil(w, env, tom, '198.18.1.1'));
  assert.deepEqual([trop.status, trop.data], [429, { error: 'rate_limited' }]);
  // Limite atteinte, le même compte lit encore au niveau « tous » (service fermé) : 200, pas 429.
  env.PROFIL_ENRICHI_OUVERT = '0';
  const tous = await voir(autreAppareil(w, env, tom, '198.18.1.3'));
  assert.deepEqual([tous.status, tous.data.vu], [200, 'tous']);
  env.PROFIL_ENRICHI_OUVERT = '1';
  // Le lendemain, de nouveau permis (fenêtre de 24 h du Guard, horloge réelle : on vide le compteur).
  for (const [, g] of env.GUARD.inst) await g.alarm();
  assert.equal((await voir(autreAppareil(w, env, tom, '198.18.1.2'))).data.vu, 'membres');
});

test('§ 9 test 7 (lot b) : fermé — PROFIL_ENRICHI_OUVERT ≠ "1" → champs nouveaux refusés en écriture, absents en lecture', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const anon = device(w, env, { ip: '203.0.113.85' });
  await ok(ecrire(lea, { ...ENRICHI, visibilite: { ...TOUT_TOUS, niveau: 'membres' } }));
  assert.deepEqual((await ok(voir(tom))).niveau, 'intermediaire');
  for (const ferme of ['0', 'true', ' 1x', '']) {
    env.PROFIL_ENRICHI_OUVERT = ferme;
    for (const d of [anon, tom]) {
      const p = await ok(voir(d));
      for (const k of ['paysFaits', 'interets', 'langues']) assert.ok(!(k in p), `${k} absent (${JSON.stringify(ferme)})`);
      assert.equal(p.vu, 'tous', 'le niveau « membres » est fermé');
      assert.ok(!('niveau' in p), '« membres » vaut « personne » quand le service est fermé');
      assert.deepEqual(p.activites, ['surf'], '« tous » reste servi');
    }
    const m = await moi(lea);
    for (const k of ['paysFaits', 'interets', 'langues']) assert.ok(!(k in m.profil));
    assert.deepEqual(m.profil.visibilite, { activites: 'tous', niveau: 'personne', passeport: 'tous' });
    for (const corps of [{ paysFaits: ['PT'] }, { interets: ['photo'] }, { langues: ['fr'] }, { langues: null }, { visibilite: { interets: 'personne' } },
      { visibilite: { activites: 'membres' } }, { visibilite: { departs: 'contacts' } }])
      assert.deepEqual((await ecrire(lea, corps)).data, { error: 'profil_enrichi_ferme' }, JSON.stringify(corps));
    // « tous » et « personne » restent réglables pour les champs qui existaient.
    await ok(ecrire(lea, { visibilite: { activites: 'personne' } }));
    await ok(ecrire(lea, { visibilite: { activites: 'tous' } }));
  }
  // Rien n'est effacé : rouvert, tout revient.
  env.PROFIL_ENRICHI_OUVERT = '1';
  const p = await ok(voir(tom));
  assert.deepEqual([p.paysFaits, p.interets, p.langues, p.niveau, p.vu], [['PT', 'MA'], ['photo', 'rando'], ['fr', 'en'], 'intermediaire', 'membres']);
  // Les retours fermés ferment aussi le profil enrichi (§ 8.1 : il en dépend), même si le profil reste écrit pour les tribus.
  env.RETOURS_OUVERTS = '0';
  assert.deepEqual((await ecrire(lea, { paysFaits: ['PT'] })).data, { error: 'profil_enrichi_ferme' });
  env.TRIBUS_OUVERTES = '0';
  assert.deepEqual((await ecrire(lea, { paysFaits: ['PT'] })).data, { error: 'retours_fermes' });
});

test('§ 9 test 8 (lot b) : G9 — aucune clé interdite dans PUT et GET /profil/moi, GET /profil, reponseAge et profilEnrichi ; GET /profils → 404', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert();
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const anon = device(w, env, { ip: '203.0.113.86' });
  await retour(lea, SPOT, '2026-12-07', { signe: true });
  const reponses = [await ok(ecrire(lea, { age18: true, ...ENRICHI, visibilite: { ...TOUT_TOUS, departs: 'contacts' } })), await moi(lea)];
  for (const d of [anon, tom, lea]) reponses.push(await ok(voir(d)));
  const exp = await exporter(lea);
  reponses.push(exp.reponseAge, exp.profilEnrichi);
  for (const x of reponses) for (const k of cles(x)) assert.ok(!CLES_G9.includes(k.toLowerCase()), `${k} (G9) dans ${JSON.stringify(x).slice(0, 100)}`);
  // G4 : chez les autres, ni identifiant, ni position, ni spot, ni date au jour.
  for (const x of reponses.slice(2, 5)) {
    for (const k of ['user_id', 'email', 'lat', 'lon', 'spots', 'distance', 'departs']) assert.ok(!cles(x).has(k), k);
    // Aucune liste de spots chez les autres, Gardien compris : vrai ou faux seulement.
    assert.equal(typeof x.gardien, 'boolean');
    assert.ok(!/\d{4}-\d{2}-\d{2}/.test(JSON.stringify(x)), 'aucune date au jour');
  }
  // Pas de balayage de profils : aucune route ne rend une liste de profils.
  for (const d of [anon, tom]) for (const q of ['', '?pays=PT', '?interet=photo']) assert.equal((await d.call('GET', `/api/v1/profils${q}`)).status, 404);
});

test('§ 9 test 9 (lot b) : passeport sans chiffre — aide:true|false, aucun nombre de « Merci » dans le profil, les retours ni le Gardien', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = await ouvert({ APPORTS_OUVERTS: '1', GENS_CONTENUS_OUVERTS: '1' });
  const owner = await membre(w, env, OWNER);
  const lea = await membre(w, env, 'lea@example.com', { pseudo: 'Lea_surf' }), tom = await membre(w, env, 'tom@example.com', { pseudo: 'Tom_kite' });
  const anon = device(w, env, { ip: '203.0.113.87' });
  for (const d of [lea, tom]) await ok(ecrire(d, { visibilite: { passeport: 'tous' } }));
  const r = await retour(lea, SPOT, '2026-12-07', { signe: true });
  // Aucun « Merci » : aide:false.
  let p = await ok(voir(anon));
  assert.deepEqual([p.retours, p.aide, p.gardien], [1, false, false]);
  const fans = [];
  for (let i = 0; i < 5; i++) fans.push(await membre(w, env, `fan${i}@example.com`));
  const reponses = [];
  for (const f of fans) reponses.push(await ok(f.call('POST', '/api/v1/retours/merci', { retour: r })));
  assert.deepEqual(reponses.at(-1), { ok: true, merci: true });
  assert.equal(env.DB.raw.prepare('SELECT mercis FROM gardiens_spots WHERE spot_id = ?').get(SPOT).mercis, 5, 'le nombre reste en base pour le Gardien');
  // 5 « Merci » reçus : aide:true, aucune clé `mercis`, aucun nombre de « Merci ».
  p = await ok(voir(anon));
  assert.deepEqual([p.aide, p.retours, p.gardien], [true, 1, true], 'Gardien : vrai ou faux, jamais la liste de ses spots (G4)');
  assert.deepEqual((await moi(lea)).gardien, [SPOT], 'la liste reste dans GET /profil/moi');
  const retoursAnon = await ok(anon.call('GET', `/api/v1/retours?spot=${SPOT}`)), retoursFan = await ok(fans[0].call('GET', `/api/v1/retours?spot=${SPOT}`));
  assert.deepEqual(retoursAnon.synthese.gardien, { pseudo: 'Lea_surf' });
  assert.equal(retoursFan.recents.find((x) => x.id === r).monMerci, true);
  assert.equal(retoursAnon.recents.find((x) => x.id === r).monMerci, false);
  const pepites = await ok(anon.call('GET', `/api/v1/pepites?spot=${SPOT}`));
  assert.deepEqual(pepites.gardien, { pseudo: 'Lea_surf' });
  const lectures = [p, await ok(voir(tom)), await ok(voir(fans[0])), retoursAnon, retoursFan, pepites, ...reponses];
  for (const x of lectures) for (const k of cles(x)) assert.ok(['monMerci', 'merci'].includes(k) || !/merci/i.test(k), `${k} dans ${JSON.stringify(x).slice(0, 100)}`);
  // « A aidé des voyageurs » compte aussi un « Merci » sur un contenu des gens signé et visible ; jamais un nombre.
  assert.equal((await ok(voir(anon, 'Tom_kite'))).aide, false);
  const bonPlan = { id: nid('c'), type: 'bon_plan', spot: SPOT, sujet: 'manger', origine: 'jy_etais', vise: 'aucun', langue: 'fr', signe: true,
    texte: 'Petite cantine derrière la plage, poisson grillé du jour à midi.' };
  assert.equal((await tom.call('POST', '/api/v1/apports', bonPlan)).status, 201);
  await ok(owner.call('POST', '/api/v1/moderation', { action: 'publier_apport', cible: bonPlan.id }));
  await ok(fans[0].call('POST', '/api/v1/apports/merci', { apport: bonPlan.id }));
  assert.equal((await ok(voir(anon, 'Tom_kite'))).aide, true);
  // Retirer son « Merci » : de nouveau aide:false (l'état suit la base, sans nombre).
  await ok(fans[0].call('POST', '/api/v1/apports/merci', { apport: bonPlan.id, merci: false }));
  assert.equal((await ok(voir(anon, 'Tom_kite'))).aide, false);
});
