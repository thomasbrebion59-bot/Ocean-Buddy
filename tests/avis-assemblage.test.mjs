/* Assemblage des trois parts « avis » (app web, Worker ob-api, note App Store native) :
   - le corps fabriqué par l’app (avis-model.js, comme avis.js l’envoie) passe le vrai Worker, depuis le site
     (fetch de même origine, X-OB-CSRF: 1) et depuis l’app iPhone (CapacitorHttp, sans Origin) ;
   - chaque réponse du Worker donne le bon message dans l’app (202, 400, 413, 429, 503) ;
   - la taille est vérifiée au pire cas (temps et version posés juste avant l’envoi) : jamais de 413 surprise ;
   - index.html charge la note native après demandes.js et avis.js, et les moments réussis sont posés ;
   - privacy.html décrit les avis, PrivacyInfo.xcprivacy déclare l’assistance client sans rien retirer.
   Aucun appel réseau. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createWorker } from '../server/ob-api/src/index.js';
import { fakeD1, fakeGuards } from './ob-api-helpers.mjs';

const require = createRequire(import.meta.url);
const M = require('../avis-model.js');
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const AVIS_JS = read('avis.js'), CLIENT_JS = read('mobile/client.js');

/* Configuration de production (comme le test « production » du Worker), avis ouverts, aucun fournisseur appelé. */
const prodEnv = (extra = {}) => ({ DB: fakeD1(), GUARD: fakeGuards(), OB_ENV: 'production', ALLOWED_ORIGINS: 'https://oceanbuddy.app',
  SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', SUPABASE_SECRET_KEY: 's', HASH_KEY: 'h'.repeat(40),
  AVIS_OUVERTS: '1', ...extra });
const worker = () => createWorker({ fetcher: async () => { throw new Error('aucun appel réseau attendu'); } });
let ipSeq = 0;
/* En-têtes exacts de l’app : site (avis.js, post) et app iPhone (mobile/client.js, postAvis). */
const WEB = { 'Content-Type': 'application/json', 'X-OB-CSRF': '1', Origin: 'https://oceanbuddy.app' };
const NATIVE = { 'Content-Type': 'application/json', Accept: 'application/json' };
async function send(w, env, payload, headers, ip = `192.0.2.${(++ipSeq % 250) + 1}`) {
  const res = await w.fetch(new Request('https://oceanbuddy.app/api/v1/avis', { method: 'POST', headers: { ...headers, 'cf-connecting-ip': ip }, body: typeof payload === 'string' ? payload : JSON.stringify(payload) }), env);
  return { status: res.status, data: await res.json() };
}
/* Comme avis.js : build avec t = 0, puis temps réel (au moins 2,1 s) et version de l’app posés juste avant l’envoi. */
let idSeq = 0;
function appPayload(input, ctx, { t = 2100, v = ctx.v } = {}) {
  const k = ++idSeq;
  const b = M.build({ id: M.newId((n) => Uint8Array.from({ length: n }, (_, i) => (i === 0 ? k : i * 37 + k * 11) % 256)), ...input, t: 0 }, ctx);
  return { ...b, payload: { ...b.payload, t, contexte: { ...b.payload.contexte, v: M.contexte({ v }).v } } };
}

test('les en-têtes testés sont bien ceux de l’app (site et iPhone)', () => {
  assert.match(AVIS_JS, /headers:\{'Content-Type':'application\/json','X-OB-CSRF':'1'\}/);
  assert.match(AVIS_JS, /fetch\('\/api\/v1\/avis',opts\)/);
  assert.match(AVIS_JS, /credentials:'same-origin'/);
  assert.match(CLIENT_JS, /const AVIS_URL=ACCOUNT_API\+'\/avis';/);
  assert.match(CLIENT_JS, /headers:\{'Content-Type':'application\/json',Accept:'application\/json'\},data:payload/);
  const postAvis = CLIENT_JS.slice(CLIENT_JS.indexOf('async function postAvis'), CLIENT_JS.indexOf('async function appVersion'));
  assert.doesNotMatch(postAvis, /Origin|X-OB-CSRF|Authorization|cookie/i, 'l’app iPhone n’envoie ni Origin, ni jeton, ni cookie');
});

test('avis du site et de l’app iPhone acceptés par le vrai Worker (202), même contexte enregistré', async () => {
  const w = worker(), env = prodEnv();
  const web = appPayload({ note: 4, genre: 'idee', texte: 'Des alertes pour Hossegor ?', email: ' Lea@Example.fr ' }, { v: M.WEB_VERSION, p: 'web', l: 'es', e: 'commu' });
  assert.equal(web.ok, true);
  const r1 = await send(w, env, web.payload, WEB);
  assert.equal(r1.status, 202); assert.deepEqual(r1.data, { ok: true }); assert.equal(M.outcome(r1.status), 'ok');
  const ios = appPayload({ genre: 'spot_souci', texte: 'La marée est fausse.' }, { v: M.WEB_VERSION, p: 'ios', l: 'fr', e: 'spot', s: 'hossegor' }, { v: '1.5.0' });
  const r2 = await send(w, env, ios.payload, NATIVE);
  assert.equal(r2.status, 202); assert.equal(M.outcome(r2.status), 'ok');
  const q = appPayload({ choix: 'voyages' }, { v: M.WEB_VERSION, p: 'ios', l: 'en', e: 'question' }, { v: '1.6.0' });
  assert.equal((await send(w, env, q.payload, NATIVE)).status, 202);
  const rows = env.DB.raw.prepare('SELECT id, email, contexte FROM avis ORDER BY cree_le, id').all();
  assert.equal(rows.length, 3);
  const ctx = Object.fromEntries(rows.map((r) => [r.id, JSON.parse(r.contexte)]));
  assert.deepEqual(ctx[web.payload.id], { v: M.WEB_VERSION, p: 'web', l: 'es', e: 'commu', s: null });
  assert.deepEqual(ctx[ios.payload.id], { v: '1.5.0', p: 'ios', l: 'fr', e: 'spot', s: 'hossegor' });
  assert.equal(rows.find((r) => r.id === web.payload.id).email, 'lea@example.fr');
  // Chaque écran de l’app arrive tel quel (aucun ne retombe sur « autre »).
  for (const e of M.ECRANS) {
    const p = appPayload({ texte: 'Écran ' + e }, { v: M.WEB_VERSION, p: 'web', l: 'fr', e });
    assert.equal((await send(w, env, p.payload, WEB)).status, 202);
    const row = env.DB.raw.prepare('SELECT contexte FROM avis WHERE id = ?').get(p.payload.id);
    assert.equal(JSON.parse(row.contexte).e, e);
  }
});

test('chaque réponse du Worker donne le bon message dans l’app', async () => {
  const w = worker();
  const ok = () => appPayload({ texte: 'Bonjour Thomas' }, { v: M.WEB_VERSION, p: 'ios', l: 'fr', e: 'profil' }).payload;
  // Route fermée (interrupteur par défaut) : 503 avis_plein, échec visible avec l’adresse e-mail.
  const closed = await send(w, prodEnv({ AVIS_OUVERTS: '0' }), ok(), NATIVE);
  assert.deepEqual([closed.status, closed.data.error, M.outcome(closed.status)], [503, 'avis_plein', 'echec']);
  // Champ invalide : 400, échec visible.
  const bad = await send(w, prodEnv(), { ...ok(), genre: 'inconnu' }, NATIVE);
  assert.deepEqual([bad.status, bad.data.error, M.outcome(bad.status)], [400, 'champ_invalide', 'echec']);
  // Trop d’envois depuis la même adresse : 429, « Tu nous as déjà écrit plusieurs fois ».
  const env = prodEnv(), ip = '198.51.100.250';
  for (let i = 0; i < 3; i++) assert.equal((await send(w, env, ok(), NATIVE, ip)).status, 202);
  const tooMany = await send(w, env, ok(), NATIVE, ip);
  assert.deepEqual([tooMany.status, tooMany.data.error, M.outcome(tooMany.status)], [429, 'trop_vite', 'trop_vite']);
  // Plafond du jour : 503, échec visible (jamais un faux « Merci »).
  const full = prodEnv({ AVIS_BUDGET_JOUR: '1' });
  assert.equal((await send(w, full, ok(), NATIVE)).status, 202);
  const over = await send(w, full, ok(), NATIVE);
  assert.deepEqual([over.status, M.outcome(over.status)], [503, 'echec']);
  // Pas de réseau : statut 0, le texte reste dans la feuille.
  assert.equal(M.outcome(0), 'reseau');
  // Route absente (Worker pas encore déployé) : 404, échec visible.
  assert.equal(M.outcome(404), 'echec');
});

test('taille au pire cas : un avis accepté par l’app ne reçoit jamais 413', async () => {
  const w = worker(), env = prodEnv({ AVIS_BUDGET_JOUR: '1000' });
  const ctx = { v: M.WEB_VERSION, p: 'web', l: 'fr', e: 'spot', s: 'a'.repeat(64) };
  let accepted = 0;
  // Textes de plus en plus lourds (caractères de 4 octets) autour de la limite de 4 Ko.
  for (let n = 900; n <= 1000; n += 4) {
    const texte = '𝄞'.repeat(n - 100) + 'é'.repeat(100);
    const b = M.build({ id: 'a_' + String(n).padStart(20, '0'), texte, email: 'x'.repeat(60) + '@' + 'd'.repeat(60) + '.fr', note: 5, genre: 'spot_souci', t: 0 }, ctx);
    if (!b.ok) { assert.equal(b.errors.texte, 'long'); continue; }
    accepted++;
    const p = { ...b.payload, t: 9_999_999_999, contexte: { ...b.payload.contexte, v: '123.456.789.012' } };
    assert.ok(Buffer.byteLength(JSON.stringify(p)) <= M.CORPS_MAX, 'corps final au-dessus de 4 Ko pour n = ' + n);
    const r = await send(w, env, p, WEB);
    assert.notEqual(r.status, 413);
  }
  // La borne joue vraiment : certains sont refusés par l’app (« trop long »), aucun ne l’est par le Worker.
  assert.ok(accepted < 26);
});

test('index.html : note native chargée après demandes.js et avis.js ; moments réussis posés dans app.js et trips.js', () => {
  const html = read('index.html');
  const order = ['social-links.js', 'avis-model.js', 'demandes.js', 'avis.js', 'review-prompt-model.js', 'review-prompt.js', 'community.js', 'navigation.js']
    .map((f) => { const i = html.search(new RegExp('<script src="' + f.replace('.', '\\.') + '(\\?v=[0-9a-f]+)?"></script>')); assert.ok(i > 0, f + ' absent'); return i; });
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'ordre des scripts');
  const app = ['onboarding.js', 'fiche-app.js', 'app.js'].map(read).join('\n'); /* app.js et les fichiers sortis au lot 0a */
  /* Toute la fonction (le lot 0a y a ajouté l'événement ocean:tampon, DIRECTION.md § 9.1) : 900 caractères ne suffisaient plus. */
  const log = app.slice(app.indexOf('function logSession(){'), app.indexOf('\n}\n', app.indexOf('function logSession(){')));
  assert.match(log, /sessions\.unshift\([\s\S]*window\.OceanNoteApp\?\.reussite\('session',\{total:sessions\.length\}\)/);
  const trips = read('trips.js');
  const persist = trips.slice(trips.indexOf('function persist(next){'), trips.indexOf('function update('));
  assert.match(persist, /const before=trips;M\.save\(localStorage,next\);trips=next;/);
  assert.match(persist, /try\{window\.OceanNoteApp\?\.reussite\('voyage',\{avant:before,apres:next\}\);\}catch\(_\)\{\}/);
  // L’avis envoyé prévient les deux chefs d’orchestre, sans jamais leur donner la note.
  assert.match(AVIS_JS, /window\.OceanDemandes\?\.avisEnvoye\?\.\(\);try\{window\.OceanNoteApp\?\.avisEnvoye\?\.\(\);\}catch\(_\)\{\}/);
  assert.match(read('privacy.js'), /'ob_demandes_v1','ob_note_app_v1'/);
});

test('privacy.html : section « Tes avis » fidèle au code, Instagram, pas de texte provisoire', () => {
  const html = read('privacy.html');
  const sec = html.slice(html.indexOf('<section id="avis">'), html.indexOf('</section>', html.indexOf('<section id="avis">')));
  assert.ok(sec.length > 500, 'section absente');
  for (const s of ['« Donne ton avis »', 'version de l’app', 'la plateforme (app iPhone ou site)', 'n’est pas rattaché à ton compte',
    'Ton adresse IP n’est pas enregistrée', 'juridiction Union européenne', 'après 12 mois', 'au plus tard après 90 jours',
    'jusqu’à 7 jours', 'Si tu as moins de 15 ans, laisse l’e-mail vide.', 'Le nom d’un spot que tu as créé toi-même ne part jamais.'])
    assert.ok(sec.includes(s), 'manque : ' + s);
  assert.doesNotMatch(sec, /\[(à|to|por) /i, 'texte provisoire');
  assert.doesNotMatch(sec, /[—·→←]/);
  assert.match(html, /Les liens vers Instagram ouvrent un service de Meta, qui applique sa propre politique de confidentialité\. Ocean Buddy ne transmet rien à Instagram\./);
  // Le formulaire renvoie bien vers cette page.
  assert.match(AVIS_JS, /<a href="privacy\.html" target="_blank" rel="noopener">Confidentialité<\/a>/);
});

test('PrivacyInfo.xcprivacy : assistance client déclarée (liée, sans suivi, fonctionnalités de l’app), rien de retiré', () => {
  const x = read('ios/App/App/PrivacyInfo.xcprivacy');
  const types = [...x.matchAll(/<string>(NSPrivacyCollectedDataType[A-Za-z]+)<\/string>/g)].map((m) => m[1]).filter((t) => !/Purpose/.test(t));
  assert.deepEqual(types, ['NSPrivacyCollectedDataTypeEmailAddress', 'NSPrivacyCollectedDataTypeUserID', 'NSPrivacyCollectedDataTypeOtherUserContent',
    'NSPrivacyCollectedDataTypeName', 'NSPrivacyCollectedDataTypeGameplayContent', 'NSPrivacyCollectedDataTypeCustomerSupport']);
  const cs = x.slice(x.indexOf('NSPrivacyCollectedDataTypeCustomerSupport'), x.indexOf('</dict>', x.indexOf('NSPrivacyCollectedDataTypeCustomerSupport')));
  assert.match(cs, /<key>NSPrivacyCollectedDataTypeLinked<\/key>\s*<true\/>/);
  assert.match(cs, /<key>NSPrivacyCollectedDataTypeTracking<\/key>\s*<false\/>/);
  assert.match(cs, /<string>NSPrivacyCollectedDataTypePurposeAppFunctionality<\/string>\s*<\/array>/);
  assert.match(x, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
});
