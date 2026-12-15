/* Worker ob-api : connecteur pour les agents (serveur MCP en lecture seule, POST /api/v1/mcp, src/mcp.js).
   D1 simulée par node:sqlite avec les vraies migrations, Guard réel. Aucun appel réseau.
   Les membres, pseudos et textes ci-dessous sont des exemples qui n'existent QUE dans ce test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from '../server/ob-api/src/index.js';
import INDEX from '../server/ob-api/src/mcp-index.js';
import SPOTS from '../server/ob-api/src/spots-retours.js';
import { chercherSpots, OUTILS, VERSION_ACTUELLE } from '../server/ob-api/src/mcp.js';
import { construireIndex, texteModule, lireDonnees } from '../server/ob-api/scripts/build-mcp-index.mjs';
import { devEnv, device, serverDir, ORIGIN } from './ob-api-helpers.mjs';

const clock = () => { const c = { t: Date.UTC(2026, 11, 8, 9) }; c.now = () => c.t; return c; };
const SITE = 'https://oceanbuddy.app/';
let ipn = 0;
const ip = () => `192.0.2.${(++ipn % 250) + 1}`;

/** Un client MCP : sans Origin ni cookie, comme les serveurs de Claude ou de ChatGPT. */
function client(w, env, { moderne = false, adresse = ip(), headers = {} } = {}) {
  let n = 0;
  async function post(msg, h = {}) {
    const hh = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'cf-connecting-ip': adresse, ...headers, ...h };
    for (const k of Object.keys(hh)) if (hh[k] === null) delete hh[k];
    const res = await w.fetch(new Request('http://localhost:8787/api/v1/mcp', { method: 'POST', headers: hh, body: typeof msg === 'string' ? msg : JSON.stringify(msg) }), env);
    const text = await res.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, res };
  }
  async function appel(method, params = {}, h = {}) {
    const p = moderne ? { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': VERSION_ACTUELLE, 'io.modelcontextprotocol/clientInfo': { name: 'essai', version: '0' } } } : params;
    const mh = moderne ? { 'mcp-protocol-version': VERSION_ACTUELLE, 'mcp-method': method, ...(method === 'tools/call' ? { 'mcp-name': params.name } : {}) } : {};
    return post({ jsonrpc: '2.0', id: ++n, method, params: p }, { ...mh, ...h });
  }
  const outil = (name, args) => appel('tools/call', { name, arguments: args });
  return { post, appel, outil };
}
const mcpEnv = (extra = {}) => devEnv({ MCP_OUVERT: '1', ...extra });

test('fermé par défaut : wrangler.toml livre MCP_OUVERT="0" ; toute autre valeur que "1" = 503 mcp_ferme', async () => {
  const toml = readFileSync(join(serverDir, 'wrangler.toml'), 'utf8');
  assert.match(toml, /^MCP_OUVERT = "0"$/m);
  const w = createWorker();
  for (const v of [undefined, '0', 'oui', 'true', ' 1x']) {
    const env = devEnv(v === undefined ? {} : { MCP_OUVERT: v });
    const c = client(w, env);
    const r = await c.appel('tools/list');
    assert.equal(r.status, 503);
    assert.deepEqual(r.data, { error: 'mcp_ferme' });
    const g = await w.fetch(new Request('http://localhost:8787/api/v1/mcp', { headers: { 'cf-connecting-ip': ip() } }), env);
    assert.equal(g.status, 503);
  }
});

test('l\'index public correspond aux données du site (relancer build-mcp-index.mjs après un changement du catalogue)', () => {
  const attendu = texteModule(construireIndex(lireDonnees()));
  assert.equal(readFileSync(join(serverDir, 'src', 'mcp-index.js'), 'utf8'), attendu, 'node server/ob-api/scripts/build-mcp-index.mjs');
  assert.equal(INDEX.base, SITE);
  // Mêmes spots que ceux qui acceptent des retours, même jauge de danger (lecture seule).
  assert.deepEqual(INDEX.spots.map((s) => s.id).sort(), Object.keys(SPOTS).sort());
  for (const s of INDEX.spots) assert.equal(s.d, SPOTS[s.id], s.id);
  for (const p of Object.values(INDEX.pays)) assert.ok(p.code && p.en && p.es);
  // Rien de privé ni de membre dans l'index : seulement des données du catalogue public.
  assert.doesNotMatch(readFileSync(join(serverDir, 'src', 'mcp-index.js'), 'utf8'), /user_id|pseudo|@example|retour_/);
});

test('poignée de main des clients actuels (initialize), notification 202, ping, tools/list', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  const init = await c.appel('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'essai', version: '0' } });
  assert.equal(init.status, 200);
  assert.equal(init.data.result.protocolVersion, '2025-06-18');
  assert.deepEqual(init.data.result.capabilities, { tools: { listChanged: false } });
  assert.equal(init.data.result.serverInfo.name, 'ocean-buddy');
  assert.match(init.data.result.instructions, /oceanbuddy\.app/);
  assert.equal(init.res.headers.get('mcp-session-id'), null, 'serveur sans état : pas de session');
  assert.equal((await c.appel('initialize', { protocolVersion: '1999-01-01' })).data.result.protocolVersion, '2025-11-25');
  const notif = await c.post({ jsonrpc: '2.0', method: 'notifications/initialized' }, { 'mcp-protocol-version': '2025-06-18' });
  assert.equal(notif.status, 202);
  assert.equal(notif.data, '');
  assert.deepEqual((await c.appel('ping', {}, { 'mcp-protocol-version': '2025-06-18' })).data.result, {});
  const list = await c.appel('tools/list', {}, { 'mcp-protocol-version': '2025-06-18' });
  assert.equal(list.status, 200);
  assert.deepEqual(list.data.result.tools.map((t) => t.name), ['search_spots', 'get_spot', 'spot_reports', 'country_guide']);
  for (const t of list.data.result.tools) {
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.annotations.destructiveHint, false);
    assert.equal(t.inputSchema.type, 'object');
  }
  // Une version ancienne inconnue : 400.
  assert.equal((await c.appel('tools/list', {}, { 'mcp-protocol-version': '2024-01-01' })).status, 400);
});

test('version 2026-07-28 : server/discover, résultats complets, en-têtes vérifiés contre le corps', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env, { moderne: true });
  const d = await c.appel('server/discover');
  assert.equal(d.status, 200);
  assert.equal(d.data.result.resultType, 'complete');
  assert.ok(d.data.result.supportedVersions.includes('2026-07-28'));
  assert.ok(d.data.result.supportedVersions.includes('2025-06-18'));
  assert.equal(d.data.result.cacheScope, 'public');
  assert.equal(d.data.result._meta['io.modelcontextprotocol/serverInfo'].name, 'ocean-buddy');
  const l = await c.appel('tools/list');
  assert.equal(l.data.result.resultType, 'complete');
  assert.equal(l.data.result.tools.length, 4);
  assert.ok(l.data.result.ttlMs > 0);
  const s = await c.outil('get_spot', { spot: 'hossegor' });
  assert.equal(s.status, 200);
  assert.equal(s.data.result.resultType, 'complete');
  // En-tête de version différent du corps, absent, ou version inconnue.
  assert.equal((await c.appel('tools/list', {}, { 'mcp-protocol-version': '2025-06-18' })).data.error.code, -32020);
  assert.equal((await c.appel('tools/list', {}, { 'mcp-protocol-version': null })).status, 400);
  const inconnue = await c.post({ jsonrpc: '2.0', id: 9, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2030-01-01' } } }, { 'mcp-protocol-version': '2030-01-01', 'mcp-method': 'tools/list' });
  assert.equal(inconnue.status, 400);
  assert.equal(inconnue.data.error.code, -32022);
  assert.deepEqual(inconnue.data.error.data.requested, '2030-01-01');
  // Mcp-Method et Mcp-Name doivent concorder.
  assert.equal((await c.appel('tools/list', {}, { 'mcp-method': 'tools/call' })).data.error.code, -32020);
  assert.equal((await c.appel('tools/call', { name: 'get_spot', arguments: { spot: 'hossegor' } }, { 'mcp-name': 'search_spots' })).data.error.code, -32020);
  // Méthode inconnue : 404 + -32601.
  const m = await c.appel('resources/list');
  assert.equal(m.status, 404);
  assert.equal(m.data.error.code, -32601);
});

test('transport : GET et DELETE 405, JSON invalide, lot refusé, Origin web inconnue 403, corps trop gros 413', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  for (const method of ['GET', 'DELETE']) {
    const r = await w.fetch(new Request('http://localhost:8787/api/v1/mcp', { method, headers: { 'cf-connecting-ip': ip() } }), env);
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('allow'), 'POST');
  }
  assert.equal((await c.post('{pas du json')).data.error.code, -32700);
  const lot = await c.post([{ jsonrpc: '2.0', id: 1, method: 'ping' }]);
  assert.equal(lot.status, 400);
  assert.equal(lot.data.error.code, -32600);
  const autre = client(w, env, { headers: { origin: 'https://exemple-malveillant.test' } });
  assert.equal((await autre.appel('tools/list')).status, 403);
  const ok = client(w, env, { headers: { origin: ORIGIN } });
  assert.equal((await ok.appel('tools/list')).status, 200);
  assert.equal((await c.post({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'a'.repeat(20000) } })).status, 413);
  // Outil inconnu, arguments invalides : jamais d'exception.
  assert.equal((await c.outil('effacer_tout', {})).data.error.code, -32602);
  const bad = await c.outil('search_spots', { month: 'mars', pirate: 1 });
  assert.equal(bad.status, 200);
  assert.equal(bad.data.result.isError, true);
});

test('limites par IP (Guard) : 120 appels par minute, puis 429', async () => {
  const w = createWorker({ now: clock().now }), env = mcpEnv(), c = client(w, env);
  let last;
  for (let i = 0; i < 121; i++) last = await c.appel('ping');
  assert.equal(last.status, 429);
  assert.equal(last.data.error, 'rate_limited');
  assert.ok(Number(last.res.headers.get('retry-after')) >= 1);
  assert.equal((await client(w, env).appel('ping')).status, 200, 'une autre IP passe');
});

test('search_spots : pays en anglais, activité, mois ; prudence pour les débutants ; liens oceanbuddy.app', async () => {
  const za = chercherSpots({ country: 'South Africa', limit: 20 });
  assert.ok(za.spots.length > 0);
  assert.ok(za.spots.every((s) => s.c === 'Afrique du Sud'));
  assert.deepEqual(chercherSpots({ country: 'ZA', limit: 20 }).spots, za.spots);
  const kite = chercherSpots({ activity: 'kitesurfing', month: 7, limit: 20 });
  assert.ok(kite.spots.length > 0);
  assert.ok(kite.spots.every((s) => s.sp.includes('kitesurf') && s.m.includes(7)));
  const deb = chercherSpots({ level: 'beginner', limit: 20 });
  assert.ok(deb.total > 0);
  for (const s of chercherSpots({ level: 'debutant', limit: 20, query: '' }).spots) assert.ok(s.lv !== 'expert' && s.d !== null && s.d < 3, s.id);
  // Toute la liste débutant, pas seulement la première page.
  const tous = chercherSpots({ level: 'debutant', limit: 20 });
  assert.ok(tous.spots.every((s) => s.d < 3));
  assert.equal(chercherSpots({ query: 'hossegor' }).spots[0].id, 'hossegor');
  assert.equal(chercherSpots({ country: 'Atlantide' }).invalide, 'country');

  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  const r = await c.outil('search_spots', { query: 'Hossegor', lang: 'en' });
  assert.equal(r.status, 200);
  const res = r.data.result;
  assert.notEqual(res.isError, true);
  assert.equal(res.structuredContent.spots[0].url, `${SITE}spot/hossegor/`);
  assert.match(res.content[0].text, /Ocean Buddy/);
  assert.match(res.content[0].text, /https:\/\/oceanbuddy\.app\/spot\/hossegor\//);
  assert.match(res.content[0].text, /Estimated danger: 4 out of 4/);
  const vide = await c.outil('search_spots', { query: 'zzzzqqq' });
  assert.match(vide.data.result.content[0].text, /Aucun spot/);
  assert.match(vide.data.result.content[0].text, /oceanbuddy\.app/);
});

test('get_spot : fiche courte par id ou par nom, jauge du catalogue, lien ; spot inconnu = erreur lisible', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  const r = (await c.outil('get_spot', { spot: 'hossegor' })).data.result;
  const s = INDEX.spots.find((x) => x.id === 'hossegor');
  assert.equal(r.structuredContent.danger, s.d);
  assert.equal(r.structuredContent.url, `${SITE}spot/hossegor/`);
  assert.match(r.content[0].text, /Danger estimé : 4 sur 4 \(estimation Ocean Buddy\)/);
  assert.match(r.content[0].text, /vérifie sur place/);
  assert.match(r.content[0].text, /Source : Ocean Buddy/);
  const parNom = (await c.outil('get_spot', { spot: 'Hossegor — La Gravière' })).data.result;
  assert.equal(parNom.structuredContent.id, 'hossegor');
  const es = (await c.outil('get_spot', { spot: 'hossegor', lang: 'es' })).data.result;
  assert.match(es.content[0].text, /Peligro estimado: 4 de 4/);
  const inconnu = (await c.outil('get_spot', { spot: 'zzzzqqq' })).data.result;
  assert.equal(inconnu.isError, true);
  assert.match(inconnu.content[0].text, /introuvable/);
});

test('country_guide : pays en trois langues ou code, sections par activité, spots et page du pays', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  const pt = (await c.outil('country_guide', { country: 'PT', lang: 'en' })).data.result;
  assert.equal(pt.structuredContent.country, 'Portugal');
  assert.ok(pt.structuredContent.spotCount > 0);
  assert.match(pt.structuredContent.url, /^https:\/\/oceanbuddy\.app\/spots\/eu\/portugal\/$/);
  assert.ok(pt.structuredContent.brief.currency.text);
  assert.match(pt.content[0].text, /Ocean Buddy/);
  const za = (await c.outil('country_guide', { country: 'Sudáfrica', activity: 'surf' })).data.result;
  assert.equal(za.structuredContent.country, 'Afrique du Sud');
  assert.deepEqual(Object.keys(za.structuredContent.sections), ['surf']);
  assert.ok(za.structuredContent.spots.every((s) => s.activities.includes('surf')));
  const non = (await c.outil('country_guide', { country: 'Atlantide' })).data.result;
  assert.equal(non.isError, true);
});

/* ---------- « ce que disent ceux qui y étaient » ---------- */
const SPOT = Object.keys(SPOTS).find((k) => SPOTS[k] <= 1);
let seq = 0;
const rid = () => 'r_' + String(++seq).padStart(4, '0') + 'mcpessaimcpessai';
async function membre(w, env, email, pseudo) {
  const d = device(w, env, { ip: ip() });
  assert.equal((await d.login(email)).status, 200);
  const p = await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true, age18: true, activites: ['surf'], niveau: 'intermediaire', pseudo });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  return d;
}

test('spot_reports : fermé tant que RETOURS_OUVERTS ne vaut pas "1" ; ouvert sans retour = « Sois le premier à raconter »', async () => {
  const w = createWorker(), c = client(w, mcpEnv());
  const ferme = (await c.outil('spot_reports', { spot: SPOT })).data.result;
  assert.equal(ferme.structuredContent.open, false);
  assert.match(ferme.content[0].text, /pas encore ouverts/);
  assert.match(ferme.content[0].text, new RegExp(`oceanbuddy\\.app/spot/${SPOT}/`));
  const ouvert = client(w, mcpEnv({ RETOURS_OUVERTS: '1' }));
  const vide = (await ouvert.outil('spot_reports', { spot: SPOT, lang: 'fr' })).data.result;
  assert.equal(vide.structuredContent.open, true);
  assert.equal(vide.structuredContent.reports, 0);
  assert.match(vide.content[0].text, /Sois le premier à raconter/);
  const en = (await ouvert.outil('spot_reports', { spot: SPOT, lang: 'en' })).data.result;
  assert.match(en.content[0].text, /Be the first to tell/);
});

test('spot_reports : synthèse et retours publiés, sans auteur (ni pseudo, ni empreinte), conseil seulement s\'il est validé, jauge intacte', async () => {
  const c0 = clock();
  const w = createWorker({ now: c0.now }), env = mcpEnv({ RETOURS_OUVERTS: '1' });
  const lea = await membre(w, env, 'lea@example.com', 'Lea_essai');
  const pub = await lea.call('POST', '/api/v1/retours', {
    id: rid(), spot: SPOT, date: '2026-12-07', moment: 'matin', activite: 'surf', niveau: 'intermediaire',
    choix: { taille: 'epaule', foule: 'monde', courant: 'fort' }, note: 4, ressenti: 'limite',
    points: ['vagues_propres'], alertes: ['courant_fort'], signe: true, conseil: 'Le parking du nord est gratuit avant 9 h.',
  });
  assert.equal(pub.status, 201, JSON.stringify(pub.data));
  const c = client(w, env);
  const r = (await c.outil('spot_reports', { spot: SPOT })).data.result;
  const sc = r.structuredContent;
  assert.equal(sc.open, true);
  assert.equal(sc.reports, 1);
  assert.equal(sc.rating, null, 'pas de moyenne sous 5 retours');
  assert.equal(sc.danger, SPOTS[SPOT], 'la jauge vient du catalogue, jamais des retours');
  assert.equal(sc.recent.length, 1);
  assert.equal(sc.recent[0].memberLevel, 'intermediaire');
  assert.equal(sc.recent[0].tip, null, 'conseil en attente du fondateur : jamais montré');
  assert.deepEqual(sc.recent[0].alerts, ['courant fort']);
  const brut = JSON.stringify(r);
  assert.doesNotMatch(brut, /Lea_essai|lea@example|"h":|auteur|user_id/);
  assert.match(r.content[0].text, /Ce que disent ceux qui y étaient/);
  assert.match(r.content[0].text, /ajoutent de la prudence/);
  assert.match(r.content[0].text, /Source : Ocean Buddy/);
  // Retour masqué ou effacé : il disparaît aussi du connecteur.
  assert.equal((await lea.call('POST', '/api/v1/retours/retirer', { id: pub.data.id })).status, 200);
  c0.t += 2 * 3_600_000; // la synthèse en cache (1 h) est recalculée
  const apres = (await client(w, env).outil('spot_reports', { spot: SPOT })).data.result;
  assert.equal(apres.structuredContent.reports, 0);
});

test('chaque outil cite Ocean Buddy et donne un lien https://oceanbuddy.app/ ; aucun outil n\'écrit', async () => {
  const w = createWorker(), env = mcpEnv(), c = client(w, env);
  const appels = [['search_spots', { country: 'France' }], ['get_spot', { spot: 'hossegor' }], ['spot_reports', { spot: 'hossegor' }], ['country_guide', { country: 'France' }]];
  for (const [name, args] of appels) {
    const r = (await c.outil(name, args)).data.result;
    assert.match(r.content[0].text, /Ocean Buddy/, name);
    assert.match(r.content[0].text, /https:\/\/oceanbuddy\.app\//, name);
    assert.ok(r.structuredContent, name);
  }
  assert.equal(OUTILS.length, 4);
  assert.ok(OUTILS.every((o) => o.annotations.readOnlyHint === true));
  const n = env.DB.raw.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get().n;
  assert.ok(n > 0);
  for (const t of ['retours', 'profils_publics', 'retour_photos']) assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n, 0);
});
