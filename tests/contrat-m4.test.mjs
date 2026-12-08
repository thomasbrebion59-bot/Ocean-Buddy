/* Contrat M4 (docs/interface/CONTRAT-MOTEUR.md) : route GET /api/v1/verdicts du Worker ob-api et tâche horaire.
   D1 simulée par node:sqlite avec les vraies migrations, Guard réel, KV et Open-Meteo simulés. Aucun appel réseau.
   Les réponses d'Open-Meteo ci-dessous sont fabriquées pour le test et n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { createWorker } from '../server/ob-api/src/index.js';
import SPOTS from '../server/ob-api/src/verdicts-spots.js';
import {
  CLE_KV, CRON_VERDICTS, AGE_MAX, IDS_MAX, configVerdicts, ficheSpot, adresses, choisirSpots, calculerSpot,
  entreeContrat, reponseVerdicts, lireIds, heuresDe, rafraichirVerdicts,
} from '../server/ob-api/src/verdicts.js';
import { construireSpots, texteModule, lireDonnees } from '../server/ob-api/scripts/build-verdicts-spots.mjs';
import { devEnv, serverDir, ORIGIN } from './ob-api-helpers.mjs';

const require = createRequire(import.meta.url);
const OV = require('../spot-verdict.js');

const T0 = Date.UTC(2026, 11, 8, 9); // 9 h UTC ; les réponses simulées sont en UTC (décalage 0)
const clock = () => { const c = { t: T0 }; c.now = () => c.t; return c; };
let ipn = 0;
const ip = () => `198.51.100.${(++ipn % 250) + 1}`;

const ids = Object.keys(SPOTS);
const MER = ids.find((id) => SPOTS[id][2] === 0 && SPOTS[id][3][0] === 'surf');
const LAC = ids.find((id) => SPOTS[id][2] === 1);

function fakeKV() {
  const m = new Map(), log = { put: 0, get: 0 };
  return {
    m, log,
    async get(k, o) { log.get++; const v = m.get(k); if (v == null) return null; return o && o.type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { log.put++; m.set(k, String(v)); },
  };
}

/* Prévision simulée : vent 8 km/h, houle 0,4 m, jour de 8 h à 17 h, deux jours (heure par heure). */
function heures() { const t = []; for (const d of ['2026-12-08', '2026-12-09']) for (let h = 0; h < 24; h++) t.push(`${d}T${String(h).padStart(2, '0')}:00`); return t; }
function prevision({ vent = 8 } = {}) {
  const time = heures();
  return {
    utc_offset_seconds: 0, current: { wind_speed_10m: vent, wind_direction_10m: 90 },
    hourly: { time, wind_speed_10m: time.map(() => vent), wind_gusts_10m: time.map(() => vent + 4), wind_direction_10m: time.map(() => 90), weather_code: time.map(() => 1), is_day: time.map((x) => (+x.slice(11, 13) >= 8 && +x.slice(11, 13) < 18 ? 1 : 0)) },
  };
}
function marine({ houle = 0.4 } = {}) {
  const time = heures();
  return { utc_offset_seconds: 0, current: { wave_height: houle, wave_period: 9, sea_surface_temperature: 17.6 }, hourly: { time, wave_height: time.map(() => houle), wave_period: time.map(() => 9), wave_direction: time.map(() => 280) } };
}
/** Open-Meteo simulé : une réponse par lieu demandé (tableau dès 2 lieux, comme le vrai service). */
function fakeMeteo({ status = 200, vent = 8, houle = 0.4 } = {}) {
  const calls = [];
  const fetcher = async (url) => {
    const u = new URL(String(url));
    calls.push(u);
    if (status !== 200) return new Response('{"error":true}', { status });
    const n = (u.searchParams.get('latitude') || '').split(',').length;
    const one = /marine/.test(u.hostname) ? () => marine({ houle }) : () => prevision({ vent });
    const body = n > 1 ? Array.from({ length: n }, one) : one();
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { fetcher, calls };
}
const lire = (w, env, qs = '', headers = {}) => w.fetch(new Request(`http://localhost:8787/api/v1/verdicts${qs}`, { headers: { 'cf-connecting-ip': ip(), ...headers } }), env);
const corps = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

test('fermé par défaut : wrangler.toml livre VERDICTS_OUVERTS="0", le KV commenté, et la tâche horaire', () => {
  const toml = readFileSync(join(serverDir, 'wrangler.toml'), 'utf8');
  assert.match(toml, /^VERDICTS_OUVERTS = "0"$/m);
  assert.match(toml, /^VERDICTS_SPOTS_PAR_HEURE = "\d+"$/m);
  assert.match(toml, /^crons = \["17 3 \* \* \*", "7 \* \* \* \*"\]$/m);
  assert.ok(toml.includes(`"${CRON_VERDICTS}"`), 'le cron du fichier est celui que le Worker reconnaît');
  assert.doesNotMatch(toml, /^\[\[kv_namespaces\]\]/m, 'liaison KV commentée tant que Thomas ne l\'a pas créée');
  assert.match(toml, /^# binding = "VERDICTS_KV"$/m);
  assert.doesNotMatch(toml, /^OPEN_METEO_CLE\s*=/m, 'la clé est un secret, jamais dans le fichier');
});

test('route fermée : toute autre valeur que "1" exactement = 503 verdicts_fermes, sans lire le KV', async () => {
  const w = createWorker({ now: clock().now });
  for (const v of [undefined, '0', 'oui', 'true', ' 1', '1 ']) {
    const kv = fakeKV();
    const env = devEnv({ VERDICTS_KV: kv, ...(v === undefined ? {} : { VERDICTS_OUVERTS: v }) });
    const r = await lire(w, env);
    assert.equal(r.status, 503);
    assert.deepEqual(await corps(r), { error: 'verdicts_fermes' });
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(kv.log.get, 0);
  }
});

test('tâche horaire fermée : aucun appel à Open-Meteo, aucune écriture (interrupteur ou KV absent)', async () => {
  const c = clock(), m = fakeMeteo();
  const w = createWorker({ now: c.now, fetcher: m.fetcher });
  for (const extra of [{}, { VERDICTS_OUVERTS: '0' }, { VERDICTS_OUVERTS: 'true' }]) {
    const kv = fakeKV();
    await w.scheduled({ cron: CRON_VERDICTS }, devEnv({ VERDICTS_KV: kv, ...extra }));
    assert.equal(kv.log.put + kv.log.get, 0);
  }
  await w.scheduled({ cron: CRON_VERDICTS }, devEnv({ VERDICTS_OUVERTS: '1' })); // ouvert mais sans KV
  assert.equal(m.calls.length, 0);
  // La tâche de la nuit ne touche jamais aux verdicts, même ouverts.
  const kv = fakeKV();
  await w.scheduled({ cron: '17 3 * * *' }, devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv }));
  await w.scheduled({}, devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv }));
  assert.equal(m.calls.length, 0);
  assert.equal(kv.log.put, 0);
});

test('ouvert sans KV, ou KV encore vide : 503 verdicts_indisponibles', async () => {
  const w = createWorker({ now: clock().now });
  let r = await lire(w, devEnv({ VERDICTS_OUVERTS: '1' }));
  assert.equal(r.status, 503);
  assert.deepEqual(await corps(r), { error: 'verdicts_indisponibles' });
  r = await lire(w, devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: fakeKV() }));
  assert.equal(r.status, 503);
  assert.deepEqual(await corps(r), { error: 'verdicts_indisponibles' });
});

test('tâche horaire ouverte puis lecture : forme du contrat, même calcul que l\'appareil, cache public', async () => {
  const c = clock(), m = fakeMeteo(), kv = fakeKV();
  const w = createWorker({ now: c.now, fetcher: m.fetcher });
  const env = devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv, VERDICTS_SPOTS_PAR_HEURE: String(ids.length) });
  await w.scheduled({ cron: CRON_VERDICTS }, env);
  assert.equal(kv.log.put, 1, 'une seule écriture par heure');
  // Mêmes demandes que l'appareil (OceanVerdict.urls), lots de OV.LOT lieux au plus.
  for (const u of m.calls) assert.ok(u.searchParams.get('latitude').split(',').length <= OV.LOT);
  assert.ok(m.calls.every((u) => ['api.open-meteo.com', 'marine-api.open-meteo.com'].includes(u.hostname)));

  const r = await lire(w, env, `?ids=${MER},${LAC},inconnu,${MER}&sport=surf&niveau=debutant`, { origin: ORIGIN });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /^public, max-age=(\d+)$/);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=3600');
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
  const b = await corps(r);
  assert.equal(b.ouvert, true);
  assert.equal(b.genere, T0);
  assert.equal(b.valideJusqua, T0 + 3_600_000);
  assert.deepEqual(Object.keys(b.verdicts).sort(), [MER, LAC].sort(), 'un spot inconnu est absent, sans erreur');
  const e = b.verdicts[MER];
  for (const k of ['v', 'sport', 'niveau', 'houleM', 'ventKmh', 'creneau', 'danger', 'source', 'at']) assert.ok(k in e, k);
  assert.equal(e.v, 'bon');
  assert.equal(e.sport, 'surf');
  assert.equal(e.niveau, 'debutant');
  assert.equal(e.houleM, 0.4);
  assert.equal(e.ventKmh, 8);
  assert.equal(e.creneau, '9 h à 17 h');
  assert.deepEqual(e.heures, [9, 17]);
  assert.equal(e.jour, 'today');
  assert.equal(e.eauC, 18);
  assert.equal(e.danger, SPOTS[MER][5]);
  assert.equal(e.source, 'Open-Meteo');
  assert.equal(e.at, T0);
  // Le serveur ne décide rien de plus que l'appareil : même résultat que OceanVerdict.compute sur les mêmes données.
  const s = ficheSpot(MER);
  const dev = OV.compute(s, { weather: prevision(), marine: marine(), at: T0 }, { sport: 'surf', level: 'debutant' }, T0);
  assert.equal(e.v, dev.verdict);
  assert.equal(e.creneau, dev.slot);
  // Plan d'eau : jamais de houle ni d'eau de mer.
  assert.equal(b.verdicts[LAC].houleM, null);
  assert.equal(b.verdicts[LAC].eauC, null);

  // Tous les spots, sans ids.
  const tous = await corps(await lire(w, env));
  assert.equal(Object.keys(tous.verdicts).length, ids.length);
  // Surf expert : le coach ne fixe aucun repère, v = null (jamais un « bon » inventé).
  const ex = await corps(await lire(w, env, `?ids=${MER}&sport=surf&niveau=expert`));
  assert.equal(ex.verdicts[MER].v, null);
  assert.equal(ex.verdicts[MER].creneau, null);
  // Niveau inconnu ou absent : pas de niveau, donc pas de verdict pour le surf.
  const sans = await corps(await lire(w, env, `?ids=${MER}&niveau=pro`));
  assert.equal(sans.verdicts[MER].niveau, null);
  assert.equal(sans.verdicts[MER].v, null);
  // Sport que le spot ne propose pas : sa première activité, comme la fiche.
  const autre = await corps(await lire(w, env, `?ids=${MER}&sport=plongee&niveau=debutant`));
  assert.equal(autre.verdicts[MER].sport, SPOTS[MER][3][0]);
});

test('jamais plus rassurant : vent fort = « non », et un vieux relevé n\'est jamais servi', async () => {
  const c = clock(), m = fakeMeteo({ vent: 35, houle: 0.4 }), kv = fakeKV();
  const w = createWorker({ now: c.now, fetcher: m.fetcher });
  const env = devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv, VERDICTS_SPOTS_PAR_HEURE: '774' });
  await w.scheduled({ cron: CRON_VERDICTS }, env);
  const b = await corps(await lire(w, env, `?ids=${MER}&sport=surf&niveau=debutant`));
  assert.equal(b.verdicts[MER].v, 'non');
  c.t = T0 + AGE_MAX + 1;
  const r = await lire(w, env);
  assert.equal(r.status, 503);
  assert.deepEqual(await corps(r), { error: 'verdicts_indisponibles' });
});

test('un créneau terminé n\'est plus servi : le spot devient absent', () => {
  const rec = calculerSpot(MER, prevision(), marine(), T0, T0);
  const etat = { genere: T0, spots: { [MER]: rec } };
  assert.equal(reponseVerdicts(etat, { sport: 'surf', niveau: 'debutant' }, T0 + 3_600_000).verdicts[MER].v, 'bon');
  // 17 h passées : le créneau « 9 h à 17 h » est fini (sa dernière heure comprise), rien plutôt qu'un vieux « Bon ».
  const tard = T0 + 9 * 3_600_000 + 1;
  const etat2 = { genere: tard, spots: { [MER]: rec } };
  assert.equal(reponseVerdicts(etat2, { ids: [MER], sport: 'surf', niveau: 'debutant' }, tard).verdicts[MER], undefined);
});

test('Open-Meteo refuse (429) : la tâche s\'arrête, rien n\'est écrit', async () => {
  const c = clock(), m = fakeMeteo({ status: 429 }), kv = fakeKV();
  const w = createWorker({ now: c.now, fetcher: m.fetcher });
  const lignes = [];
  const r = await rafraichirVerdicts(devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv }), { now: c.now, fetcher: m.fetcher }, (x) => lignes.push(x));
  assert.equal(r.pause, true);
  assert.equal(m.calls.length, 1, 'un seul essai, pas d\'acharnement');
  assert.equal(kv.log.put, 0);
  assert.deepEqual(lignes, [{ evt: 'verdicts', status: 'pause', spots: 0, appels: 10 }]);
  assert.ok(w);
});

test('rotation : les spots sans relevé d\'abord, puis les plus anciens ; plafond par heure respecté', async () => {
  const c = clock(), m = fakeMeteo(), kv = fakeKV();
  const env = devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv, VERDICTS_SPOTS_PAR_HEURE: '30' });
  const deps = { now: c.now, fetcher: m.fetcher };
  const r1 = await rafraichirVerdicts(env, deps);
  assert.equal(r1.spots, 30);
  const premiers = Object.keys(JSON.parse(kv.m.get(CLE_KV)).spots);
  c.t += 3_600_000;
  await rafraichirVerdicts(env, deps);
  const etat = JSON.parse(kv.m.get(CLE_KV));
  assert.equal(Object.keys(etat.spots).length, 60);
  for (const id of premiers) assert.equal(etat.spots[id].at, T0, 'les premiers ne sont pas redemandés avant les autres');
  assert.deepEqual(choisirSpots(etat, 2).every((id) => !etat.spots[id]), true);
  assert.equal(configVerdicts({ VERDICTS_SPOTS_PAR_HEURE: 'x' }).parHeure, 100);
  assert.equal(configVerdicts({ VERDICTS_SPOTS_PAR_HEURE: '99999' }).parHeure, ids.length);
});

test('clé payante facultative : serveurs « customer » d\'Open-Meteo, clé jamais journalisée', async () => {
  const u = adresses([{ lat: 1, lon: 2 }], false, 'cle_essai_1234');
  assert.match(u.weather, /^https:\/\/customer-api\.open-meteo\.com\/v1\/forecast\?.*&apikey=cle_essai_1234$/);
  assert.match(u.marine, /^https:\/\/customer-marine-api\.open-meteo\.com\/v1\/marine\?.*&apikey=cle_essai_1234$/);
  assert.equal(adresses([{ lat: 1, lon: 2 }], true, '').marine, null);
  assert.equal(configVerdicts({ OPEN_METEO_CLE: 'a b' }).cle, '');
  const c = clock(), m = fakeMeteo(), kv = fakeKV(), lignes = [];
  await rafraichirVerdicts(devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv, OPEN_METEO_CLE: 'cle_essai_1234', VERDICTS_SPOTS_PAR_HEURE: '5' }), { now: c.now, fetcher: m.fetcher }, (x) => lignes.push(x));
  assert.ok(m.calls.every((x) => x.hostname.startsWith('customer-')));
  assert.doesNotMatch(JSON.stringify(lignes), /cle_essai|open-meteo|latitude/);
});

test('trop d\'ids : 400 trop_de_spots ; ids mal formés ignorés', async () => {
  const c = clock(), m = fakeMeteo(), kv = fakeKV();
  const w = createWorker({ now: c.now, fetcher: m.fetcher });
  const env = devEnv({ VERDICTS_OUVERTS: '1', VERDICTS_KV: kv, VERDICTS_SPOTS_PAR_HEURE: '10' });
  await w.scheduled({ cron: CRON_VERDICTS }, env);
  const r = await lire(w, env, `?ids=${ids.slice(0, IDS_MAX + 1).join(',')}`);
  assert.equal(r.status, 400);
  assert.deepEqual(await corps(r), { error: 'trop_de_spots' });
  assert.deepEqual(lireIds('a,<b>,../x,ab, ab ,'), { ids: ['ab'] });
  assert.deepEqual(lireIds(null), { ids: null });
  const vide = await corps(await lire(w, env, '?ids='));
  assert.deepEqual(vide.verdicts, {});
});

test('modèle pur : aucune exception sur une donnée de travers', () => {
  for (const x of [null, undefined, 0, '', 'x', [], {}, { genere: 'x' }, { genere: T0 }, { genere: T0, spots: null }, { genere: T0 + 10 * 3_600_000, spots: {} }]) {
    assert.equal(reponseVerdicts(x, {}, T0), null);
  }
  assert.deepEqual(reponseVerdicts({ genere: T0, spots: { [MER]: null, inconnu: {}, [LAC]: { at: 'x' } } }, { ids: 'pas une liste' }, T0).verdicts, {});
  for (const x of [null, {}, { at: T0, v: null }, { at: T0, v: { 'surf|debutant': 'bon' } }, { at: T0, v: { 'surf|debutant': [] } }]) {
    const e = entreeContrat(MER, x, { sport: 'surf', niveau: 'debutant' }, T0);
    assert.ok(e === null || e.v === null);
  }
  assert.equal(entreeContrat('inconnu', { at: T0 }, {}, T0), null);
  assert.equal(entreeContrat({}, { at: T0 }, {}, T0), null);
  for (const [w, mm] of [[null, null], [{}, {}], [{ error: true }, null], ['x', 'y'], [{ hourly: 3 }, { hourly: null }]]) {
    const r = calculerSpot(MER, w, mm, T0, T0);
    assert.ok(r === null || (typeof r === 'object' && typeof r.v === 'object'));
  }
  assert.equal(calculerSpot('inconnu', prevision(), marine(), T0), null);
  assert.deepEqual(heuresDe('10 h'), [10, 10]);
  assert.equal(heuresDe(null), null);
  assert.deepEqual(choisirSpots(null, 3).length, 3);
  assert.deepEqual(choisirSpots({ spots: 'x' }, -1), []);
  assert.equal(configVerdicts(undefined).ouvert, false);
  assert.equal(configVerdicts({ VERDICTS_OUVERTS: '1', VERDICTS_KV: {} }).kv, null);
});

test('l\'index des spots correspond au catalogue et à app.js (relancer build-verdicts-spots.mjs après un changement)', () => {
  const attendu = texteModule(construireSpots(lireDonnees().catalogue, lireDonnees().app));
  assert.equal(readFileSync(join(serverDir, 'src', 'verdicts-spots.js'), 'utf8'), attendu, 'node server/ob-api/scripts/build-verdicts-spots.mjs');
  assert.ok(MER && LAC);
  // Aucune donnée de membre : seulement le catalogue public.
  assert.doesNotMatch(attendu, /user_id|pseudo|@/);
});
