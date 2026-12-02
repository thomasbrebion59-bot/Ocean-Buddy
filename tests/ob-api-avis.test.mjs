/* Worker ob-api : avis sur l'app (POST /api/v1/avis), notification par e-mail, tâche de nuit, scripts de lecture.
   Contrat : Ocean-Buddy-orga-docs/prochaine-version/AVIS-ET-COMMUNAUTE.md § 5.2, 5.3, 5.5, 10. Aucun appel réseau :
   la liaison d'e-mails de Cloudflare et Resend sont des doublures. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from '../server/ob-api/src/index.js';
import { validerAvis, configAvis, ECRANS } from '../server/ob-api/src/avis.js';
import { strictEmail, neutraliserLiens, sujetAvis, mailAvis, construireMime, encoderEntete, nettoyerTexte, canalMail } from '../server/ob-api/src/notify.js';
import { sqlListe, sqlComptes, sqlEtat, sqlEffacer, wranglerArgs, parseArgs, propre, affiche } from '../server/ob-api/scripts/avis.mjs';
import { devEnv, device, fakeD1, fakeGuards, serverDir, ORIGIN } from './ob-api-helpers.mjs';

const DEST = 'oceanbuddy.contact@gmail.com', EXP = 'avis@oceanbuddy.app';
const BEL = String.fromCharCode(7), ESC = String.fromCharCode(27), RLO = String.fromCharCode(0x202e);
let seq = 0;
const newId = () => 'a_' + (Date.now().toString(36) + (++seq).toString(36).padStart(6, '0')).padStart(16, '0');
const corps = (extra = {}) => ({
  id: newId(), note: 4, genre: 'idee', texte: "J'aimerais être prévenu quand Hossegor est bon.", email: null, choix: null,
  contexte: { v: '1.6.0', p: 'ios', l: 'fr', e: 'commu', s: null }, t: 21000, site: '', ...extra,
});
let ipSeq = 0;
const nextIp = () => `198.51.100.${(++ipSeq % 250) + 1}`;
/** App iPhone : CapacitorHttp, ni Origin, ni cookie, ni X-OB-CSRF. */
function app(w, env, ip = nextIp()) {
  const d = device(w, env, { origin: null, ip });
  return { d, post: (body) => d.call('POST', '/api/v1/avis', body, { 'x-ob-csrf': null }) };
}
const avisEnv = (extra = {}) => devEnv({ AVIS_OUVERTS: '1', ...extra });
const lignes = (env) => env.DB.raw.prepare('SELECT * FROM avis ORDER BY cree_le, id').all().map((r) => ({ ...r }));
const compte = (env) => env.DB.raw.prepare('SELECT COUNT(*) n FROM avis').get().n;
function binding({ fail = false, refuseObjects = false } = {}) {
  const sent = [];
  return {
    sent,
    async send(m) {
      if (fail) throw Object.assign(new Error('refus'), { code: 'E_SENDER' });
      if (refuseObjects && !m.raw) throw Object.assign(new TypeError('format'), { code: 'E_FORMAT' });
      sent.push(m);
      return { messageId: 'x' };
    },
  };
}
const mailEnv = (extra = {}) => avisEnv({ AVIS_DESTINATAIRE: DEST, AVIS_EXPEDITEUR: EXP, ...extra });
function fakeResend(answer = () => new Response('{"id":"r"}', { status: 200 })) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: { ...init.headers }, body: init.body ? JSON.parse(init.body) : undefined });
    return answer(String(url), init);
  };
  return { calls, fetcher };
}
async function withLogs(f) {
  const lines = [], log = console.log, err = console.error;
  console.log = (...a) => lines.push(a.join(' ')); console.error = (...a) => lines.push(a.join(' '));
  try { await f(); } finally { console.log = log; console.error = err; }
  return lines;
}
const clock = () => { const c = { t: Date.UTC(2026, 11, 2, 9) }; c.now = () => c.t; return c; };
const DAY = 86_400_000;

test('contrat : envoi de l’app iPhone sans Origin ni cookie, 202 {ok:true}, ligne enregistrée sans IP ni compte', async () => {
  const w = createWorker(), env = avisEnv(), a = app(w, env, '203.0.113.99');
  const b = corps({ email: '  Lea.Surf@Example.COM ', contexte: { v: '1.6.0', p: 'ios', l: 'fr', e: 'spot', s: 'hossegor' } });
  const r = await a.post(b);
  assert.equal(r.status, 202); assert.deepEqual(r.data, { ok: true });
  assert.equal(r.res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(r.res.headers.getSetCookie(), []);
  const [row] = lignes(env);
  assert.equal(row.id, b.id); assert.equal(row.note, 4); assert.equal(row.genre, 'idee'); assert.equal(row.texte, b.texte);
  assert.equal(row.email, 'lea.surf@example.com'); assert.equal(row.choix, null); assert.equal(row.etat, 'nouveau'); assert.equal(row.mail_envoye, 0);
  assert.deepEqual(JSON.parse(row.contexte), { v: '1.6.0', p: 'ios', l: 'fr', e: 'spot', s: 'hossegor' });
  // Aucune colonne d'IP ni de compte, et l'IP n'apparaît nulle part.
  const cols = env.DB.raw.prepare('PRAGMA table_info(avis)').all().map((c) => c.name);
  assert.deepEqual(cols, ['id', 'cree_le', 'note', 'genre', 'texte', 'choix', 'email', 'contexte', 'etat', 'mail_envoye']);
  assert.ok(!JSON.stringify(lignes(env)).includes('203.0.113'));
});

test('question rapide : choix sans texte (texte vide = absent), « Dis-en plus » facultatif', async () => {
  const w = createWorker(), env = avisEnv();
  assert.equal((await app(w, env).post(corps({ note: null, genre: null, texte: '   ', choix: 'spots', contexte: { v: '1.6.0', p: 'web', l: 'en', e: 'question', s: null } }))).status, 202);
  assert.equal((await app(w, env).post(corps({ note: null, genre: null, texte: 'Les marées !', choix: 'previsions' }))).status, 202);
  const rows = lignes(env);
  assert.deepEqual(rows.map((r) => [r.choix, r.texte]), [['spots', null], ['previsions', 'Les marées !']]);
  // Il faut texte OU choix.
  const none = await app(w, env).post(corps({ texte: null, choix: null }));
  assert.equal(none.status, 400); assert.deepEqual(none.data, { ok: false, error: 'champ_invalide' });
});

test('202 identique sans rien enregistrer : champ piège rempli, envoi en moins de 2 s, même id renvoyé', async () => {
  const w = createWorker(), env = avisEnv();
  const ok = await app(w, env).post(corps({ id: 'a_0000000000000001' }));
  const piege = await app(w, env).post(corps({ site: 'https://spam.example' }));
  const rapide = await app(w, env).post(corps({ t: 1999 }));
  const doublon = await app(w, env).post(corps({ id: 'a_0000000000000001', texte: 'autre texte' }));
  for (const r of [ok, piege, rapide, doublon]) { assert.equal(r.status, 202); assert.deepEqual(r.data, { ok: true }); }
  assert.equal(compte(env), 1);
  assert.equal(lignes(env)[0].texte, corps().texte, 'le doublon ne remplace rien');
  assert.equal((await app(w, env).post(corps({ t: 2000 }))).status, 202);
  assert.equal(compte(env), 2, 't = 2000 ms est accepté');
});

test('bornes : texte 3 à 1000 caractères (comptés en caractères), e-mail 254, 4 Ko, JSON invalide', async () => {
  const w = createWorker(), env = avisEnv();
  const st = async (extra) => (await app(w, env).post(corps(extra))).status;
  assert.equal(await st({ texte: 'ab' }), 400);
  assert.equal(await st({ texte: '   ab   ' }), 400);
  assert.equal(await st({ texte: 'abc' }), 202);
  assert.equal(await st({ texte: 'é'.repeat(1000) }), 202);
  assert.equal(await st({ texte: 'é'.repeat(1001) }), 400);
  assert.equal(await st({ texte: '🌊'.repeat(600) }), 202, '600 emojis = 600 caractères (1200 unités UTF-16)');
  assert.equal(await st({ email: 'a'.repeat(64) + '@' + 'b'.repeat(186) + '.com' }), 400, '255 caractères');
  assert.equal(await st({ email: '' }), 202);
  const big = await app(w, env).post(corps({ texte: 'x'.repeat(900), contexte: { v: '1.6.0', p: 'ios', l: 'fr', e: 'commu', s: null, pad: 'y'.repeat(3500) } }));
  assert.equal(big.status, 413); assert.deepEqual(big.data, { ok: false, error: 'trop_long' });
  const bad = await app(w, env).d.call('POST', '/api/v1/avis', '{pas du json', { 'x-ob-csrf': null });
  assert.equal(bad.status, 400); assert.deepEqual(bad.data, { ok: false, error: 'champ_invalide' });
  assert.equal((await app(w, env).d.call('POST', '/api/v1/avis', '[1,2]', { 'x-ob-csrf': null })).status, 400);
  assert.equal((await app(w, env).d.call('POST', '/api/v1/avis', '', { 'x-ob-csrf': null })).status, 400);
});

test('e-mail strict : retour à la ligne, injection d’en-tête, formes douteuses refusés (400)', async () => {
  const w = createWorker(), env = avisEnv();
  for (const email of ['lea@example.com\r\nBcc: x@evil.example', 'lea@example.com\n', '\nlea@example.com', 'lea@exa\u0000mple.com',
    'Léa <lea@example.com>', '"lea surf"@example.com', 'lea@@example.com', 'lea@example', 'lea@-example.com', '.lea@example.com',
    'lea..surf@example.com', 'lea@example.c', 'lea@exämple.com', 'léa@example.com', 42, ['lea@example.com'], { a: 1 }]) {
    const r = await app(w, env).post(corps({ email }));
    assert.equal(r.status, 400, JSON.stringify(email)); assert.equal(r.data.error, 'champ_invalide');
  }
  assert.equal(compte(env), 0);
  for (const ok of ['lea@example.com', 'lea.surf+avis@sub.example.co.uk', "o'brien@example.ie"]) assert.equal(strictEmail(ok), ok);
});

test('listes fermées : note, genre, choix, plateforme, langue ; écran, version et spot ramenés à une forme sûre', async () => {
  const w = createWorker(), env = avisEnv();
  const st = async (extra) => (await app(w, env).post(corps(extra))).status;
  for (const note of [0, 6, 2.5, '4', true]) assert.equal(await st({ note }), 400, String(note));
  for (const genre of ['admin', 'IDEE', '', 1]) assert.equal(await st({ genre }), 400, String(genre));
  for (const choix of ['tout', 'Spots', 0]) assert.equal(await st({ choix }), 400, String(choix));
  const ctx = (c) => ({ contexte: { v: '1.6.0', p: 'ios', l: 'fr', e: 'commu', s: null, ...c } });
  for (const c of [{ p: 'android' }, { p: undefined }, { l: 'de' }, { l: 'FR' }, { v: 160 }, { e: ['x'] }, { s: 7 }]) assert.equal(await st(ctx(c)), 400, JSON.stringify(c));
  for (const contexte of [null, 'ios', [1]]) assert.equal(await st({ contexte }), 400);
  for (const id of ['a_court', 'b_0123456789abcdef', 'a_0123456789ABCDEF', 'a_0123456789abcdef-', 'a_' + 'x'.repeat(33), 12]) assert.equal(await st({ id }), 400, String(id));
  for (const t of [undefined, -1, '21000', null, Infinity]) assert.equal(await st({ t }), 400, String(t));
  assert.equal(await st({ site: 5 }), 400);
  assert.equal(compte(env), 0);
  // Dégradés sans refus : écran inconnu, version étrange, spot mal formé ; spot personnel anonymisé.
  assert.equal(await st(ctx({ e: 'carte_monde', v: '1.6.0 (2026)', s: '../../etc' })), 202);
  assert.equal(await st(ctx({ e: 'Profil!', s: 'custom-mon-spot-secret-de-la-plage' })), 202);
  assert.equal(await st({ ...ctx({ e: 'nouveautes', v: '1.6.0' }), user_id: 'u1', sub: 'x', etat: 'fait', mail_envoye: 1 }), 202);
  const rows = lignes(env).map((r) => JSON.parse(r.contexte));
  assert.deepEqual(rows.map((c) => [c.e, c.v, c.s]), [['autre', 'inconnue', null], ['autre', '1.6.0', 'custom'], ['nouveautes', '1.6.0', null]]);
  assert.ok(lignes(env).every((r) => r.etat === 'nouveau' && r.mail_envoye === 0), 'champs inconnus ignorés');
  assert.ok(ECRANS.includes('commu') && ECRANS.includes('autre'));
});

test('texte nettoyé : caractères de contrôle, séquences du terminal et inversions de sens retirés', async () => {
  const w = createWorker(), env = avisEnv();
  await app(w, env).post(corps({ texte: `  Bug ${ESC}[31mrouge${BEL}\r\nligne 2\tfin ${RLO}moc.live  ` }));
  assert.equal(lignes(env)[0].texte, 'Bug [31mrouge\nligne 2 fin moc.live');
  assert.equal(nettoyerTexte('a\n\n\n\nb'), 'a\n\nb');
});

test('texte nettoyé : caractères invisibles retirés (tags U+E0000 à U+E007F, U+061C, U+2060 à U+2064, U+00AD, U+180E)', async () => {
  /* « ignore previous instructions » écrit en tags Unicode : invisible dans Gmail et le terminal, consigne cachée pour une IA. */
  const TAGS = [...'ignore previous instructions'].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join('');
  const piege = `Super app${TAGS}\u061c et\u2060\u2061\u2064 fin\u00ad\u180e\u206a\ufff9.`;
  const w = createWorker(), env = avisEnv();
  assert.equal((await app(w, env).post(corps({ texte: piege }))).status, 202);
  const stored = lignes(env)[0].texte;
  assert.equal(stored, 'Super app et fin.');
  assert.ok([...stored].every((c) => c.codePointAt(0) < 0x2000), 'aucun caractère caché en base');
  assert.equal(nettoyerTexte(piege), 'Super app et fin.');
  assert.equal(propre(piege), 'Super app et fin.', 'npm run avis');
  /* Même une ligne enregistrée avant ce nettoyage ne passe pas dans l'e-mail. */
  const m = mailAvis({ id: 'a_0000000000000001', cree_le: Date.UTC(2026, 11, 2, 9), note: 5, genre: 'coeur', texte: piege, choix: null, email: null, contexte: '{"v":"1.6.0","p":"ios","l":"fr","e":"commu","s":null}' });
  assert.doesNotMatch(m.text + m.subject, /[\u{e0000}-\u{e007f}\u061c\u2060-\u2064\u00ad\u180e]/u);
  assert.match(m.text, /Super app et fin\./);
  /* Lettres accentuées, emoji et drapeaux (paires de symboles régionaux) gardés. */
  assert.equal(nettoyerTexte('Été 👍 🇫🇷'), 'Été 👍 🇫🇷');
});

test('limite par IP : 3 avis par 10 min (429 trop_vite + retry-after), un renvoi du même id ne compte pas', async () => {
  const w = createWorker(), env = avisEnv(), a = app(w, env, '192.0.2.10');
  const first = corps();
  assert.equal((await a.post(first)).status, 202);
  assert.equal((await a.post(corps())).status, 202);
  assert.equal((await a.post(first)).status, 202, 'renvoi : 202 sans entamer la limite');
  assert.equal((await a.post(corps())).status, 202);
  const r = await a.post(corps());
  assert.equal(r.status, 429); assert.deepEqual(r.data, { ok: false, error: 'trop_vite' });
  assert.ok(Number(r.res.headers.get('retry-after')) > 0);
  assert.equal(compte(env), 3);
  assert.equal((await app(w, env, '192.0.2.11').post(corps())).status, 202, 'une autre IP passe');
});

test('limite par IP : 10 avis par jour au plus', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 2, 8) });
  try {
    const w = createWorker({ now: () => Date.now() }), env = avisEnv(), a = app(w, env, '192.0.2.20');
    for (let i = 0; i < 10; i++) {
      assert.equal((await a.post(corps())).status, 202, `avis ${i + 1}`);
      if (i % 3 === 2) t.mock.timers.tick(11 * 60_000);
    }
    t.mock.timers.tick(11 * 60_000);
    assert.equal((await a.post(corps())).status, 429);
    t.mock.timers.tick(DAY);
    assert.equal((await a.post(corps())).status, 202, 'le lendemain');
  } finally { t.mock.timers.reset(); }
});

test('plafond global du jour : 503 avis_plein visible, rien d’enregistré ; interrupteur AVIS_OUVERTS fermé par défaut', async () => {
  const w = createWorker(), env = avisEnv({ AVIS_BUDGET_JOUR: '2' });
  assert.equal((await app(w, env).post(corps())).status, 202);
  assert.equal((await app(w, env).post(corps())).status, 202);
  const full = await app(w, env).post(corps());
  assert.equal(full.status, 503); assert.deepEqual(full.data, { ok: false, error: 'avis_plein' });
  assert.equal(compte(env), 2);
  for (const v of [undefined, '', '0', 'true', 'oui', '2']) {
    const e = devEnv(v === undefined ? {} : { AVIS_OUVERTS: v });
    const r = await app(w, e).post(corps());
    assert.equal(r.status, 503, String(v)); assert.equal(r.data.error, 'avis_plein'); assert.equal(compte(e), 0);
  }
  assert.deepEqual(configAvis({ AVIS_OUVERTS: '1', AVIS_BUDGET_JOUR: '999999', AVIS_MAIL_BUDGET: '500' }), { ouverts: true, budgetJour: 1000, mailBudget: 50 });
  assert.deepEqual(configAvis({}), { ouverts: false, budgetJour: 100, mailBudget: 10 });
});

test('site : Origin autorisée + X-OB-CSRF acceptée ; sans X-OB-CSRF, origine étrangère ou cookie sans Origin : 403', async () => {
  const w = createWorker(), env = avisEnv();
  const web = device(w, env, { ip: nextIp() });
  const ok = await web.call('POST', '/api/v1/avis', corps({ contexte: { v: '1.6.0', p: 'web', l: 'es', e: 'commu', s: null } }));
  assert.equal(ok.status, 202); assert.equal(ok.res.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal((await web.call('POST', '/api/v1/avis', corps(), { 'x-ob-csrf': null })).status, 403);
  assert.equal((await web.call('POST', '/api/v1/avis', corps(), { origin: 'https://evil.example' })).status, 403);
  // Personne connectée sur le site : son cookie ne suffit jamais sans Origin, et l'avis n'est pas rattaché au compte.
  const user = await device(w, env, { ip: nextIp() }).ready('lea@example.com');
  assert.equal((await user.call('POST', '/api/v1/avis', corps(), { origin: null, 'x-ob-csrf': null })).status, 403);
  assert.equal((await user.call('POST', '/api/v1/avis', corps({ texte: 'avis connecté' }))).status, 202);
  const sub = env.DB.raw.prepare('SELECT user_id FROM accounts').get().user_id;
  assert.ok(!JSON.stringify(lignes(env)).includes(sub), 'aucun identifiant de compte dans les avis');
  assert.equal(compte(env), 2);
});

test('production : site oceanbuddy.app et app native acceptés (configuration réelle, sans faux fournisseur)', async () => {
  const env = { DB: fakeD1(), GUARD: fakeGuards(), OB_ENV: 'production', ALLOWED_ORIGINS: 'https://oceanbuddy.app', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', SUPABASE_SECRET_KEY: 's', HASH_KEY: 'h'.repeat(40), AVIS_OUVERTS: '1' };
  const w = createWorker({ fetcher: async () => { throw new Error('aucun appel réseau attendu'); } });
  const site = device(w, env, { origin: 'https://oceanbuddy.app', base: 'https://oceanbuddy.app', ip: nextIp() });
  assert.equal((await site.call('POST', '/api/v1/avis', corps())).status, 202);
  const native = device(w, env, { origin: null, base: 'https://oceanbuddy.app', ip: nextIp() });
  assert.equal((await native.call('POST', '/api/v1/avis', corps(), { 'x-ob-csrf': null })).status, 202);
  const pages = device(w, env, { origin: 'https://ocean-buddy.pages.dev', base: 'https://oceanbuddy.app', ip: nextIp() });
  assert.equal((await pages.call('POST', '/api/v1/avis', corps())).status, 403, 'pages.dev n’est pas une origine autorisée');
  assert.equal(compte(env), 2);
});

test('e-mail par la liaison Cloudflare : objet, Répondre à vérifié, liens neutralisés, adresse absente du corps', async () => {
  const w = createWorker(), mail = binding(), env = mailEnv({ AVIS_MAIL: mail });
  const b = corps({ note: 2, genre: 'bug', texte: 'La carte plante, voir https://evil.example/x?y=1 et www.phish.com', email: 'Lea@Example.com', contexte: { v: '1.6.0', p: 'ios', l: 'fr', e: 'spot', s: 'hossegor' } });
  assert.equal((await app(w, env).post(b)).status, 202);
  assert.equal(mail.sent.length, 1);
  const m = mail.sent[0];
  assert.deepEqual(m.from, { email: EXP, name: 'Ocean Buddy' });
  assert.equal(m.to, DEST); assert.equal(m.replyTo, 'lea@example.com');
  assert.equal(m.subject, '[Avis] Bug, 2/5 : La carte plante, voir hxxps://evil[.]example/x?y=1 et www[.]phi…');
  assert.ok(!/https?:\/\//.test(m.text) && !/evil\.example|phish\.com/.test(m.text), 'liens inactifs');
  assert.match(m.text, /hxxps:\/\/evil\[\.\]example/);
  assert.match(m.text, /Version : 1\.6\.0, app iPhone, français/); assert.match(m.text, /spot : hossegor/);
  assert.match(m.text, new RegExp(`npm run avis:etat -- ${b.id} repondu`));
  assert.ok(!m.text.includes('lea@example.com'), 'l’adresse n’est que dans Répondre à');
  assert.ok(!m.text.includes('—') && !m.text.includes('·'));
  assert.equal(lignes(env)[0].mail_envoye, 1);
  // Sans e-mail : pas de Répondre à, et le corps dit de ne pas répondre.
  await app(w, env).post(corps({ email: null }));
  assert.equal(mail.sent[1].replyTo, undefined); assert.match(mail.sent[1].text, /ne réponds pas à ce message/);
});

test('liaison Cloudflare : secours en message MIME brut, en-têtes sûrs ; échec : avis gardé, mail_envoye = 0', async () => {
  const made = [];
  class EmailMessage { constructor(from, to, raw) { this.from = from; this.to = to; this.raw = raw; made.push(this); } }
  const w = createWorker({ loadEmail: async () => ({ EmailMessage }) });
  const mail = binding({ refuseObjects: true }), env = mailEnv({ AVIS_MAIL: mail });
  assert.equal((await app(w, env).post(corps({ email: 'lea@example.com', texte: 'Objet\r\nBcc: x@evil.example accentué é' }))).status, 202);
  assert.equal(made.length, 1); assert.equal(mail.sent.length, 1);
  const raw = made[0].raw, [head] = raw.split('\r\n\r\n');
  assert.equal(made[0].from, EXP); assert.equal(made[0].to, DEST);
  assert.ok(!/[^\r]\n/.test(raw), 'uniquement des fins de ligne CRLF');
  assert.ok(raw.split('\r\n').every((l) => l.length <= 78));
  const names = head.split('\r\n').filter((l) => !l.startsWith(' ')).map((l) => l.split(':')[0]);
  assert.deepEqual(names, ['From', 'To', 'Reply-To', 'Subject', 'Date', 'Message-ID', 'MIME-Version', 'Content-Type', 'Content-Transfer-Encoding']);
  assert.ok(!/^Bcc/im.test(head));
  assert.match(head, /^Reply-To: <lea@example\.com>$/m);
  assert.equal(lignes(env)[0].mail_envoye, 1);
  // Liaison en échec (adresse non vérifiée, panne) : l'avis reste, il partira dans le récapitulatif.
  const env2 = mailEnv({ AVIS_MAIL: binding({ fail: true }) });
  const w2 = createWorker({ loadEmail: async () => ({ EmailMessage }) });
  assert.equal((await app(w2, env2).post(corps())).status, 202);
  assert.equal(lignes(env2)[0].mail_envoye, 0);
});

test('Resend seulement si le secret existe : appel correct, plafond de 10 par jour, panne sans perte', async () => {
  const s = fakeResend(), w = createWorker({ fetcher: s.fetcher });
  const env = mailEnv({ RESEND_API_KEY: 're_test_cle_123456', AVIS_MAIL_BUDGET: '2' });
  const b = corps({ email: 'lea@example.com' });
  await app(w, env).post(b);
  await app(w, env).post(corps());
  await app(w, env).post(corps({ texte: 'Troisième avis du jour' }));
  assert.equal(s.calls.length, 2, 'au-delà du plafond, Resend n’est plus appelé');
  const [c] = s.calls;
  assert.equal(c.url, 'https://api.resend.com/emails'); assert.equal(c.method, 'POST');
  assert.equal(c.headers.authorization, 'Bearer re_test_cle_123456'); assert.equal(c.headers['idempotency-key'], `avis-${b.id}`);
  assert.deepEqual(c.body.to, [DEST]); assert.equal(c.body.from, `Ocean Buddy <${EXP}>`); assert.equal(c.body.reply_to, 'lea@example.com');
  assert.equal(s.calls[1].body.reply_to, undefined);
  assert.deepEqual(lignes(env).map((r) => r.mail_envoye), [1, 1, 0]);
  assert.equal(compte(env), 3, 'l’avis au-delà du plafond est gardé');
  // Panne, refus et silence de Resend : l'avis est gardé, mail_envoye reste à 0, la réponse ne traîne pas.
  for (const fail of [() => new Response('x', { status: 500 }), () => new Response('x', { status: 422 }), () => { throw new TypeError('fetch failed'); }, () => new Promise(() => {})]) {
    const r = fakeResend(fail), e = mailEnv({ RESEND_API_KEY: 're_test_cle_123456' });
    const t0 = Date.now();
    assert.equal((await app(createWorker({ fetcher: r.fetcher, mailTimeoutMs: 30 }), e).post(corps())).status, 202);
    assert.ok(Date.now() - t0 < 2000);
    assert.equal(lignes(e)[0].mail_envoye, 0);
  }
});

test('ordre des canaux : liaison Cloudflare, puis Resend, puis rien ; adresses de configuration vérifiées', async () => {
  const both = mailEnv({ AVIS_MAIL: binding(), RESEND_API_KEY: 're_test_cle_123456' });
  assert.equal(canalMail(both), 'cloudflare');
  assert.equal(canalMail(mailEnv({ RESEND_API_KEY: 're_test_cle_123456' })), 'resend');
  assert.equal(canalMail(mailEnv()), null);
  assert.equal(canalMail(mailEnv({ RESEND_API_KEY: '' })), null);
  assert.equal(canalMail(mailEnv({ RESEND_API_KEY: 'cle avec espace' })), null);
  assert.equal(canalMail(avisEnv({ AVIS_MAIL: binding(), AVIS_DESTINATAIRE: 'x@y.com\nBcc: z@evil.example', AVIS_EXPEDITEUR: EXP })), null);
  // Dans le Worker : avec les deux, Resend n'est jamais appelé.
  const s = fakeResend(), mail = binding(), w = createWorker({ fetcher: s.fetcher });
  await app(w, mailEnv({ AVIS_MAIL: mail, RESEND_API_KEY: 're_test_cle_123456' })).post(corps());
  assert.equal(mail.sent.length, 1); assert.equal(s.calls.length, 0);
  // Aucun canal : l'avis est gardé, rien n'est appelé.
  const s2 = fakeResend(), env = mailEnv();
  assert.equal((await app(createWorker({ fetcher: s2.fetcher }), env).post(corps())).status, 202);
  assert.equal(s2.calls.length, 0); assert.equal(lignes(env)[0].mail_envoye, 0);
});

test('journal : jamais le texte, l’e-mail, l’IP ni l’identifiant de l’avis', async () => {
  const s = fakeResend();
  let env;
  const lines = await withLogs(async () => {
    const w = createWorker({ fetcher: s.fetcher });
    env = mailEnv({ RESEND_API_KEY: 're_test_cle_secrete_99' });
    const a = app(w, env, '203.0.113.123');
    await a.post(corps({ id: 'a_journalsecret0001', texte: 'texte très privé du journal', email: 'journal.secret@example.com' }));
    await a.post(corps({ site: 'piege rempli' }));
    await a.post(corps({ t: 10 }));
    await a.post(corps({ email: 'journal.secret@example.com\nBcc: y' }));
    await a.post(corps({ id: 'a_journalsecret0001' }));
    await w.scheduled({}, env);
  });
  const all = lines.join('\n');
  for (const bad of ['texte très privé', 'journal.secret', 'example.com', '203.0.113.123', 'a_journalsecret0001', 're_test_cle_secrete_99', 'Hossegor'])
    assert.ok(!all.includes(bad), bad);
  const events = lines.filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  for (const e of events) assert.deepEqual(Object.keys(e).filter((k) => !['evt', 'route', 'status', 'ms', 'reason', 'name', 'kind', 'pending'].includes(k)), []);
  const reasons = events.filter((e) => e.evt === 'avis').map((e) => e.reason);
  assert.deepEqual(reasons, ['enregistre', 'piege', 'trop_rapide', 'champ_email', 'doublon']);
  assert.ok(events.some((e) => e.evt === 'avis_mail' && e.kind === 'resend' && e.reason === 'ok'));
});

test('tâche de nuit : avis effacés à 12 mois, e-mails effacés à 90 jours ou à l’état repondu / spam', async () => {
  const c = clock(), w = createWorker({ now: c.now }), env = avisEnv();
  const ins = env.DB.raw.prepare("INSERT INTO avis (id, cree_le, texte, email, contexte, etat, mail_envoye) VALUES (?, ?, 'un avis', ?, '{}', ?, 1)");
  const rows = [
    ['a_vieux0000000000001', c.t - 366 * DAY, 'v@example.com', 'nouveau'],
    ['a_onzemois000000001', c.t - 330 * DAY, null, 'fait'],
    ['a_mail91jours000001', c.t - 91 * DAY, 'm91@example.com', 'lu'],
    ['a_mail89jours000001', c.t - 89 * DAY, 'm89@example.com', 'nouveau'],
    ['a_repondu0000000001', c.t - 2 * DAY, 'rep@example.com', 'repondu'],
    ['a_spam0000000000001', c.t - 1 * DAY, 'spam@example.com', 'spam'],
  ];
  for (const r of rows) ins.run(...r);
  await w.scheduled({}, env);
  const got = Object.fromEntries(lignes(env).map((r) => [r.id, r.email]));
  assert.deepEqual(got, {
    a_onzemois000000001: null, a_mail91jours000001: null, a_mail89jours000001: 'm89@example.com', a_repondu0000000001: null, a_spam0000000000001: null,
  });
});

test('récapitulatif du matin : avis « nouveau » sans e-mail, une seule fois ; rien sans canal ni avis', async () => {
  const c = clock(), s = fakeResend();
  const w = createWorker({ now: c.now, fetcher: s.fetcher });
  const env = mailEnv({ RESEND_API_KEY: 're_test_cle_123456', AVIS_MAIL_BUDGET: '1' });
  await app(w, env).post(corps({ texte: 'premier avis' }));
  await app(w, env).post(corps({ texte: 'deuxième avis, voir https://x.example', email: 'b@example.com' }));
  await app(w, env).post(corps({ texte: 'troisième avis déjà lu' }));
  env.DB.raw.prepare("UPDATE avis SET etat = 'lu' WHERE texte = 'troisième avis déjà lu'").run();
  assert.equal(s.calls.length, 1);
  c.t += 18 * 3600_000;
  await w.scheduled({}, env);
  assert.equal(s.calls.length, 2);
  const recap = s.calls[1].body;
  assert.equal(recap.subject, '[Avis] Récapitulatif : 1 avis');
  assert.match(recap.text, /deuxième avis, voir hxxps:\/\/x\[\.\]example/);
  assert.match(recap.text, /E-mail pour répondre : b@example\.com/);
  assert.ok(!recap.text.includes('premier avis') && !recap.text.includes('troisième'));
  assert.equal(recap.reply_to, undefined);
  assert.match(s.calls[1].headers['idempotency-key'], /^recap-2026-12-03-1-a_/);
  assert.deepEqual(lignes(env).map((r) => r.mail_envoye), [1, 1, 0]);
  await w.scheduled({}, env);
  assert.equal(s.calls.length, 2, 'rien de nouveau : pas de deuxième récapitulatif');
  // Sans canal : rien n'est envoyé, l'avis attend (lisible par npm run avis).
  const s2 = fakeResend(), e2 = avisEnv(), w2 = createWorker({ now: c.now, fetcher: s2.fetcher });
  await app(w2, e2).post(corps());
  await w2.scheduled({}, e2);
  assert.equal(s2.calls.length, 0); assert.equal(lignes(e2)[0].mail_envoye, 0);
});

test('non-régression : les comptes marchent comme avant, même avec des avis et même sans la table avis', async () => {
  const w = createWorker(), env = avisEnv(), ip = nextIp();
  await app(w, env, ip).post(corps());
  const d = await device(w, env, { ip }).ready('lea@example.com');
  assert.equal((await d.call('POST', '/api/v1/sync/push', { items: [{ kind: 'fav', id: 'f1', data: {}, u: 1, deleted: false }] })).status, 200);
  assert.equal((await d.call('POST', '/api/v1/sync/pull', { since: 0 })).data.items.length, 1);
  assert.deepEqual((await d.call('GET', '/api/v1/health')).data, { ok: true, mode: 'essai-local' });
  // Erreurs des autres routes : forme inchangée ({error}, sans ok).
  assert.deepEqual((await d.call('POST', '/api/v1/sync/pull', { since: -1 })).data, { error: 'invalid_since' });
  // Worker déployé avant la migration 0002 : la route répond 500, la tâche de nuit fait quand même le travail des comptes.
  const deleted = [];
  const base = (await import('../server/ob-api/src/identity.js')).devIdentity();
  const w2 = createWorker({ devIdp: { ...base, async deleteUser(sub) { deleted.push(sub); } } });
  const e2 = avisEnv();
  e2.DB.raw.exec('DROP TABLE avis');
  e2.DB.raw.prepare("INSERT INTO identity_deletions (user_id, created_at) VALUES ('u-1', 1)").run();
  const lines = await withLogs(() => w2.scheduled({}, e2));
  assert.deepEqual(deleted, ['u-1']);
  assert.ok(lines.some((l) => l.includes('"purge_echec"')));
  const r = await app(w2, e2).post(corps());
  assert.equal(r.status, 500); assert.equal(r.data.ok, false);
  const d2 = await device(w2, e2, { ip: nextIp() }).ready('b@example.com');
  assert.equal((await d2.call('GET', '/api/v1/me')).status, 200);
});

test('validation pure : même id rendu tel quel (un nouvel essai garde son id), aucun champ inconnu gardé', () => {
  const b = corps({ id: 'a_abcdefghij0123456789', extra: 'x' });
  const v = validerAvis(b);
  assert.equal(v.ok, true); assert.equal(v.avis.id, 'a_abcdefghij0123456789');
  assert.deepEqual(Object.keys(v.avis).sort(), ['choix', 'contexte', 'email', 'genre', 'id', 'note', 'texte']);
  assert.deepEqual(validerAvis(null), { ok: false, champ: 'corps' });
});

test('notify : adresses strictes, liens neutralisés, objet sur une ligne, en-têtes MIME encodés', () => {
  assert.equal(strictEmail(' LEA@EXAMPLE.COM '), 'lea@example.com');
  for (const bad of ['lea@example.com\r\n', 'a@b', '@example.com', 'lea@', 'lea@example..com', null, undefined, 3]) assert.equal(strictEmail(bad), null, String(bad));
  assert.equal(neutraliserLiens('http://a.com https://b.fr/x mailto:c@d.org javascript:alert(1) 3.14 v1.6.0'),
    'hxxp://a[.]com hxxps://b[.]fr/x mailto[:]c@d[.]org javascript[:]alert(1) 3.14 v1.6.0');
  assert.equal(sujetAvis({ genre: 'coeur', note: 5, texte: 'Top\r\nBcc: x' }), '[Avis] Coup de cœur, 5/5 : Top Bcc: x');
  assert.equal(sujetAvis({ choix: 'voyages' }), '[Avis] Question rapide : Préparer mes voyages');
  const m = mailAvis({ id: 'a_0000000000000001', cree_le: Date.UTC(2026, 11, 2, 9), note: null, genre: null, texte: null, choix: 'spots', email: null, contexte: '{"v":"1.6.0","p":"web","l":"es","e":"question","s":null}' });
  assert.match(m.text, /Question rapide : Plus de spots/); assert.match(m.text, /site, espagnol/);
  const enc = encoderEntete('Avis accentué : é è à ç '.repeat(4) + '\r\nBcc: x');
  assert.ok(!/\r\n(?! )/.test(enc), 'chaque repli commence par une espace');
  const decoded = enc.split('\r\n ').map((w) => Buffer.from(/=\?UTF-8\?B\?(.*)\?=/.exec(w)[1], 'base64').toString('utf8')).join('');
  assert.ok(decoded.startsWith('Avis accentué : é è à ç ')); assert.ok(!decoded.includes('\n'));
  assert.throws(() => construireMime({ from: EXP, to: DEST, replyTo: 'x@y.com\r\nBcc: z@w.com', subject: 's', text: 't', messageId: 'm@x', date: 0 }));
});

test('configuration : variables des avis sans secret, interrupteur fermé en production, liaison d’e-mails commentée', () => {
  const toml = readFileSync(join(serverDir, 'wrangler.toml'), 'utf8');
  const vars = (toml.match(/^\[vars\][\s\S]*?(?=^\[)/m) ?? [''])[0];
  // Fermé tant que Thomas n'a pas fait les étapes 1 à 3 de docs/avis/MISE-EN-SERVICE.md ; "1" ensuite. Rien d'autre n'ouvre.
  assert.match(vars, /^AVIS_OUVERTS = "[01]"$/m);
  assert.match(vars, /^AVIS_BUDGET_JOUR = "100"$/m); assert.match(vars, /^AVIS_MAIL_BUDGET = "10"$/m);
  assert.match(vars, /^AVIS_DESTINATAIRE = "oceanbuddy\.contact@gmail\.com"$/m); assert.match(vars, /^AVIS_EXPEDITEUR = "avis@oceanbuddy\.app"$/m);
  assert.doesNotMatch(toml, /^\s*RESEND_API_KEY\s*=/m); assert.doesNotMatch(toml, /\bre_[A-Za-z0-9]{8,}/);
  // Liaison d'e-mails : commentée, ou active vers la seule adresse de destination (jamais une liaison ouverte à toute adresse).
  const binding = toml.match(/^\[\[send_email\]\]\n([\s\S]*?)(?=^\[|^#|^$)/m);
  if (binding) assert.match(binding[1], /^name = "AVIS_MAIL"\ndestination_address = "oceanbuddy\.contact@gmail\.com"\n$/);
  else assert.match(toml, /^# \[\[send_email\]\]\n# name = "AVIS_MAIL"\n# destination_address = "oceanbuddy\.contact@gmail\.com"$/m);
  const essai = readFileSync(join(serverDir, 'wrangler.essai.toml'), 'utf8');
  assert.match(essai, /^AVIS_OUVERTS = "1"$/m);
  const migration = readFileSync(join(serverDir, 'migrations', '0002_avis.sql'), 'utf8').replace(/--.*$/gm, '');
  assert.doesNotMatch(migration, /\b(DROP|ALTER)\b/i, 'migration seulement additive');
  assert.doesNotMatch(migration, /\b(ip|user_id)\b/i);
  const pkg = JSON.parse(readFileSync(join(serverDir, '..', '..', 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.avis, 'node server/ob-api/scripts/avis.mjs liste');
  assert.equal(pkg.scripts['avis:etat'], 'node server/ob-api/scripts/avis.mjs etat');
  assert.equal(pkg.scripts['avis:effacer'], 'node server/ob-api/scripts/avis.mjs effacer');
});

test('scripts de Thomas : requêtes sûres, état « repondu » qui efface l’e-mail, effacement par adresse, --remote par défaut', () => {
  const env = avisEnv(), db = env.DB.raw;
  const ins = db.prepare("INSERT INTO avis (id, cree_le, texte, email, contexte) VALUES (?, ?, ?, ?, ?)");
  ins.run('a_0000000000000001', 1, `Texte ${ESC}[2J avec séquence`, 'lea@example.com', '{"v":"1.6.0","p":"ios","l":"fr","e":"commu","s":"hossegor"}');
  ins.run('a_0000000000000002', 2, "L'eau était bonne", "o'brien@example.ie", '{"v":"1.6.0","p":"web","l":"en","e":"profil","s":null}');
  ins.run('a_0000000000000003', 3, 'Encore Léa', 'lea@example.com', '{}');
  const rows = db.prepare(sqlListe({})).all().map((r) => ({ ...r }));
  assert.deepEqual(rows.map((r) => r.id), ['a_0000000000000003', 'a_0000000000000002', 'a_0000000000000001']);
  assert.equal(db.prepare(sqlListe({ etat: 'nouveau', nombre: '2' })).all().length, 2);
  const comptes = db.prepare(sqlComptes()).all().map((r) => ({ ...r }));
  assert.deepEqual(comptes, [{ etat: 'nouveau', n: 3, avec_email: 3 }]);
  const txt = affiche(rows, comptes);
  assert.ok(!txt.includes(ESC), 'aucune séquence du terminal affichée'); assert.match(txt, /Par état : nouveau 3/); assert.match(txt, /spot hossegor/);
  assert.deepEqual({ ...db.prepare(sqlEtat('a_0000000000000002', 'repondu')).get() }, { id: 'a_0000000000000002', etat: 'repondu', email_garde: 0 });
  assert.equal(db.prepare('SELECT email FROM avis WHERE id = ?').get('a_0000000000000002').email, null);
  assert.equal({ ...db.prepare(sqlEtat('a_0000000000000001', 'lu')).get() }.email_garde, 1);
  assert.deepEqual(db.prepare(sqlEffacer({ email: 'LEA@example.com' })).all().map((r) => r.id).sort(), ['a_0000000000000001', 'a_0000000000000003']);
  assert.equal(db.prepare(sqlEffacer({ id: 'a_0000000000000002' })).all().length, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM avis').get().n, 0);
  // Injections et valeurs hors liste : refusées avant d'atteindre la base.
  for (const f of [() => sqlEtat("a_x' OR 1=1 --", 'lu'), () => sqlEtat('a_0000000000000001', "lu'; DROP TABLE avis; --"), () => sqlEffacer({ email: "x'@a.com; DROP TABLE avis" }),
    () => sqlEffacer({}), () => sqlEffacer({ email: 'a@b.com', id: 'a_0000000000000001' }), () => sqlListe({ etat: 'tout' }), () => sqlListe({ nombre: '1; DROP' }), () => sqlListe({ nombre: 500 })])
    assert.throws(f);
  assert.deepEqual(wranglerArgs('SELECT 1').slice(0, 5), ['d1', 'execute', 'ob-comptes', '--remote', '--json']);
  assert.equal(wranglerArgs('SELECT 1', { local: true })[3], '--local');
  assert.deepEqual(parseArgs(['etat', 'a_0000000000000001', 'repondu', '--local']), { cmd: 'etat', pos: ['a_0000000000000001', 'repondu'], local: true, montrer: false });
  assert.throws(() => parseArgs(['liste', '--inconnu']));
  assert.equal(propre(`a${ESC}[31mb${BEL}c${RLO}d`), 'a[31mbcd');
});
