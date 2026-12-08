/* Lot 0b (DIRECTION.md § 7.11, critère 13★) : en mode avion, un spot mis en favori, un voyage daté et une leçon commencée
   sont servis, photos comprises, en pleine qualité. cache-spot.js remplit « ob-gardes-v1 » ; sw.js le sert quand le
   réseau manque, même après une nouvelle version de l'app et même pour une photo d'une autre origine. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const CS = require('../cache-spot.js');

const ORIGIN = 'https://site.example/';
const abs = r => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
const sansRecherche = u => u.split('?')[0];
class FakeCache {
  constructor() { this.m = new Map(); }
  async match(r, o = {}) { const u = abs(r); if (this.m.has(u)) return this.m.get(u); if (o.ignoreSearch) for (const [k, v] of this.m) if (sansRecherche(k) === sansRecherche(u)) return v; return undefined; }
  async put(r, res) { this.m.set(abs(r), res); }
  async keys() { return [...this.m.keys()].map(url => ({ url })); }
  async delete(r) { return this.m.delete(abs(r)); }
  async add() {} async addAll() {}
}

function monde() {
  const stores = new Map(), listeners = {}, net = { online: true }, demandes = [];
  const caches = {
    open: async n => { if (!stores.has(n)) stores.set(n, new FakeCache()); return stores.get(n); },
    keys: async () => [...stores.keys()], delete: async n => stores.delete(n)
  };
  const fetch = async (r, o) => {
    const url = abs(r); demandes.push(url);
    if (!net.online) throw new TypeError('offline');
    const opaque = !url.startsWith(ORIGIN);
    return { ok: !opaque, type: opaque ? 'opaque' : 'basic', url, headers: { get: () => null }, clone() { return this; } };
  };
  function demarrerSw(version) {
    let src = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
    if (version) src = src.replace(/const VERSION='[^']*'/, `const VERSION='${version}'`);
    const ctx = { self: { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } }, caches, location: { origin: 'https://site.example' }, fetch, URL, Promise, console, setTimeout, Response: { error: () => ({ ok: false, type: 'error' }) } };
    vm.runInNewContext(src, ctx);
    return { activer: async () => { let p; listeners.activate({ waitUntil: x => { p = x; } }); await p; } };
  }
  async function get(url, destination = '') {
    let rep = null;
    listeners.fetch({ request: { url: abs(url), method: 'GET', mode: 'no-cors', destination, headers: { has: () => false } }, respondWith: v => { rep = v; } });
    assert.ok(rep, 'le service worker doit répondre à ' + url);
    return rep;
  }
  return { caches, fetch, net, demandes, stores, demarrerSw, get };
}

const SPOT = { id: 'ericeira', nom: 'Ericeira', photo: { src: 'assets/spots/ericeira-cover.webp', thumb: 'assets/spots/thumbs/ericeira.webp' } };
const PHOTOS = [{ src: 'assets/spots/ericeira-1.jpg', thumb: 'assets/spots/thumbs/ericeira-1.webp' }, { src: 'https://upload.wikimedia.org/ericeira-2.jpg' }];

test('calculs : photos en pleine qualité ET vignettes, données de la fiche, voyage daté, leçon', () => {
  const u = CS.urlsSpot(SPOT, { photos: PHOTOS, lang: 'en' });
  for (const x of ['assets/spots/ericeira-1.jpg', 'assets/spots/thumbs/ericeira-1.webp', 'https://upload.wikimedia.org/ericeira-2.jpg', 'assets/spots/ericeira-cover.webp']) assert.ok(u.images.includes(x), x);
  assert.ok(u.donnees.includes('assets/data/spot-guides.en.js') && u.donnees.includes('assets/data/spot-climate.js'));
  assert.equal(CS.voyageDate({ start: '', steps: [{ spotId: 'a', date: '' }] }), false, 'voyage sans date : pas gardé d’office');
  assert.deepEqual(CS.spotsVoyage({ start: '2027-03-01', steps: [{ spotId: 'a' }, { spotId: 'b' }, { spotId: 'a' }] }), ['a', 'b']);
  assert.deepEqual(CS.spotsVoyage({ start: '2027-03-01', archived: true, steps: [{ spotId: 'a' }] }), []);
  assert.deepEqual(CS.urlsLecon({ id: 'l', illustration: { url: 'assets/apprendre/courants-et-baines.webp' }, etapes: [{ titre: 'x' }] }), ['assets/apprendre/courants-et-baines.webp']);
  assert.equal(CS.plafondSpots('mobile', 150), 25, 'données mobiles : on limite le nombre de spots (150 Mo / 6 Mo)');
  assert.ok(CS.plafondSpots('wifi', 150) > 25);
  assert.equal(CS.typeReseau({ connection: { type: 'cellular' } }), 'mobile');
  assert.equal(CS.typeReseau({ connection: { saveData: true, type: 'wifi' } }), 'mobile');
  assert.equal(CS.typeReseau({}), 'inconnu');
  /* Retirer le cœur n'ôte que la clé du favori : un spot encore dans un voyage daté reste gardé. */
  assert.equal(CS.cleGarde('peniche', 'favori'), 'peniche');
  assert.equal(CS.cleGarde('peniche', 'voyage'), 'voyage:peniche');
  assert.deepEqual(CS.spotsGardes({ peniche: 3, 'voyage:peniche': 3, 'voyage:nazare': 2, 'lecon:securite': 1 }), ['peniche', 'nazare']);
});

test('mode avion : favori, voyage daté et leçon commencée sont servis, même après une nouvelle version', async () => {
  const w = monde();
  w.demarrerSw();
  const W = { caches: w.caches, fetch: w.fetch };
  /* Favori (ocean:fav) */
  const fav = CS.urlsSpot(SPOT, { photos: PHOTOS, lang: 'fr' });
  await CS.mettreEnCache(W, fav.donnees);
  const ok = await CS.mettreEnCache(W, fav.images);
  assert.equal(ok.length, fav.images.length, 'toutes les photos gardées, y compris l’opaque d’une autre origine');
  /* Voyage daté : chaque étape */
  const voyage = { start: '2027-04-10', steps: [{ spotId: 'peniche' }] };
  for (const id of CS.spotsVoyage(voyage)) await CS.mettreEnCache(W, CS.urlsSpot({ id, photo: { src: `assets/spots/${id}-cover.webp`, thumb: `assets/spots/thumbs/${id}.webp` } }).images);
  /* Leçon commencée */
  await CS.mettreEnCache(W, CS.urlsLecon({ id: 'courants', illustration: { url: 'assets/apprendre/courants-et-baines.webp' } }));

  /* Nouvelle version de l'app : les caches versionnés partent, « ob-gardes-v1 » reste. */
  const sw2 = w.demarrerSw('ob-2099-01-01-1');
  await sw2.activer();
  assert.ok(w.stores.has('ob-gardes-v1'), 'le cache des gardes survit à la nouvelle version');

  w.net.online = false;
  const servi = async (url, dest) => { const r = await w.get(url, dest); assert.ok(r && (r.ok || r.type === 'opaque'), url + ' doit être servi hors ligne'); };
  await servi('assets/spots/ericeira-1.jpg', 'image');
  await servi('assets/spots/ericeira-cover.webp', 'image');
  await servi('https://upload.wikimedia.org/ericeira-2.jpg', 'image');
  await servi('assets/data/spot-climate.js?v=nouvelle', 'script');
  await servi('assets/data/spot-guides.js?v=abc', 'script');
  await servi('data/seasons.json', '');
  await servi('assets/spots/peniche-cover.webp', 'image');
  await servi('assets/apprendre/courants-et-baines.webp', 'image');
  const absent = await w.get('assets/spots/jamais-vu.webp', 'image');
  assert.equal(absent.ok, false, 'une photo jamais gardée n’est pas inventée');
});

test('cache-spot.js : rien avant ocean:home-ready ; un favori retiré libère ses images', () => {
  const src = fs.readFileSync(new URL('../cache-spot.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!pret\) \{ attente\.push\(fn\); return; \}/, 'les tâches attendent la levée du rideau');
  assert.match(src, /ocean:home-ready', lever, \{ once: true \}/);
  assert.match(src, /d\.favori \? garder\(d\.id, 'favori'\) : oublier\(d\.id\)/);
  assert.doesNotMatch(src, /quality|qualite\s*[:=]\s*0\.|resize|width=\d+/i, 'jamais de réduction de qualité');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /k!==GARDES/, 'sw.js ne supprime pas ob-gardes-v1 à l’activation');
});
