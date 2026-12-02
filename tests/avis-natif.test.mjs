/* App iPhone (mobile/client.js) : envoi natif de l’avis par CapacitorHttp (postAvis), distinct du compte, qui marche
   aussi dans les apps 1.4.x sans plugin OceanAccount ; liens Instagram et App Store confiés au système. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function storage() { return new class { data = new Map(); get length() { return this.data.size; } key(i) { return [...this.data.keys()][i] ?? null; } getItem(k) { return this.data.get(k) ?? null; } setItem(k, v) { this.data.set(String(k), String(v)); } removeItem(k) { this.data.delete(k); } }; }

async function native({ http, plugins, version = '1.4.1' } = {}) {
  const localStorage = storage(), listeners = {}, location = { href: 'capacitor://oceanbuddy.localhost/index.html', origin: 'capacitor://oceanbuddy.localhost', reload() {} };
  const opened = [];
  const context = { localStorage, Storage: localStorage.constructor, URL, Promise, JSON, Date, setTimeout, clearTimeout, location, history: { state: null },
    document: { documentElement: { classList: { add() {} } }, querySelector: () => null, addEventListener: (t, f) => { listeners[t] = f; } },
    Capacitor: { isNativePlatform: () => true, ...(plugins ? { isPluginAvailable: n => plugins.includes(n) } : {}) },
    registerPlugin: () => { throw Error('registerPlugin inattendu'); },
    App: { addListener() {}, getInfo: async () => ({ version }) }, Browser: { open: async o => opened.push(o.url) }, Geolocation: {}, Share: {}, Filesystem: {}, Directory: {}, Encoding: {},
    StatusBar: { setStyle: async () => {} }, Style: { Light: 'LIGHT' }, __OB_BUNDLE__: { seq: 100 }, __OB_UPDATE_BASE__: 'https://updates.test/',
    CapacitorHttp: http || { get: async () => ({ status: 404, data: '' }) }, CapacitorUpdater: { notifyAppReady: async () => ({}) },
    Preferences: { get: async () => ({ value: '{}' }), set: async () => {} } };
  context.window = context;
  const source = readFileSync(new URL('../mobile/client.js', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  vm.createContext(context); vm.runInContext(source, context); await context.OceanMobile.boot();
  return { M: context.OceanMobile, listeners, location, opened };
}

test('postAvis : POST natif vers https://oceanbuddy.app/api/v1/avis, sans Origin, cookie, jeton ni X-OB-CSRF', async () => {
  const seen = [];
  const http = { get: async () => ({ status: 404, data: '' }), request: async o => { seen.push(JSON.parse(JSON.stringify(o))); return { status: 202, data: { ok: true } }; } };
  const { M } = await native({ http, plugins: [] });
  assert.equal(M.capabilities.account, false, 'app 1.4.x : pas de compte');
  assert.equal(typeof M.postAvis, 'function', 'mais l’avis part quand même');
  const payload = { id: 'a_abcdefghij0123456789', note: null, genre: 'bug', texte: 'La carte ne charge pas.', email: null, choix: null,
    contexte: { v: '1.4.1', p: 'ios', l: 'fr', e: 'profil', s: null }, t: 9000, site: '' };
  assert.deepEqual(JSON.parse(JSON.stringify(await M.postAvis(payload))), { status: 202 });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://oceanbuddy.app/api/v1/avis');
  assert.equal(seen[0].method, 'POST');
  assert.deepEqual(seen[0].data, payload);
  const h = Object.keys(seen[0].headers).map(x => x.toLowerCase());
  for (const bad of ['origin', 'cookie', 'x-ob-csrf', 'authorization']) assert.ok(!h.includes(bad), bad);
  assert.equal(seen[0].headers['Content-Type'], 'application/json');
});

test('postAvis : statut du serveur rendu tel quel ; 0 quand rien n’est parti ; corps invalide refusé sans envoi', async () => {
  let next = 429, fail = false, calls = 0;
  const http = { get: async () => ({ status: 404, data: '' }), request: async () => { calls++; if (fail) throw Error('offline'); return { status: next, data: { error: 'trop_vite' } }; } };
  const { M } = await native({ http, plugins: [] });
  assert.equal((await M.postAvis({ texte: 'abc' })).status, 429);
  next = 503; assert.equal((await M.postAvis({ texte: 'abc' })).status, 503);
  fail = true; assert.equal((await M.postAvis({ texte: 'abc' })).status, 0);
  const before = calls;
  assert.equal((await M.postAvis(null)).status, 400);
  assert.equal((await M.postAvis([1])).status, 400);
  assert.equal(calls, before);
});

test('version de l’app pour le contexte de l’avis', async () => {
  const { M } = await native({ version: '1.5.0' });
  assert.equal(await M.appVersion(), '1.5.0');
});

test('liens data-ob-system : confiés à iOS (location.href), https et itms-apps seulement ; les autres liens externes restent dans le navigateur intégré', async () => {
  const { listeners, location, opened } = await native();
  const click = (attrs, href) => {
    let prevented = false;
    const anchor = { href, download: '', target: '_blank', hasAttribute: k => k in attrs, getAttribute: k => attrs[k] ?? null };
    listeners.click({ target: { closest: s => s === 'a[href]' ? anchor : null }, preventDefault() { prevented = true; } });
    return prevented;
  };
  assert.equal(click({ 'data-ob-system': 'itms-apps://apps.apple.com/app/id6811870966?action=write-review' }, 'https://apps.apple.com/app/id6811870966?action=write-review'), true);
  assert.equal(location.href, 'itms-apps://apps.apple.com/app/id6811870966?action=write-review');
  assert.equal(click({ 'data-ob-system': '' }, 'https://www.instagram.com/oceanbuddy.app/'), true);
  assert.equal(location.href, 'https://www.instagram.com/oceanbuddy.app/');
  click({ 'data-ob-system': 'javascript:alert(1)' }, 'https://www.instagram.com/');
  assert.equal(location.href, 'https://www.instagram.com/oceanbuddy.app/', 'javascript: refusé');
  assert.equal(opened.length, 0);
  click({}, 'https://open-meteo.com/');
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(opened, ['https://open-meteo.com/'], 'lien externe ordinaire : navigateur intégré, comme avant');
});
