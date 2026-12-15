/* Banc d'essai commun aux tests de l'étape 2 (questions, pépites et spots secrets, tribus de voyage) : TRIBU-CONTRAT.md.
   D1 simulée par node:sqlite avec les VRAIES migrations (0001 à 0004), Guard réel, R2 simulé en mémoire. Aucun appel réseau.
   Les membres, pseudos et textes des tests sont des exemples qui n'existent QUE dans les tests. */
import assert from 'node:assert/strict';
import SPOTS from '../server/ob-api/src/spots-retours.js';
import POSITIONS from '../server/ob-api/src/spots-positions.js';
import { devEnv, device, ORIGIN } from './ob-api-helpers.mjs';

export const DAY = 86_400_000;
export const jour = (ms) => new Date(ms).toISOString().slice(0, 10);
export const clock = () => { const c = { t: Date.UTC(2026, 11, 8, 9) }; c.now = () => c.t; return c; };
let seq = 0;
/** Identifiant aléatoire au format du serveur (q_, a_, g_, d_, t_, r_…). */
export const nid = (p) => `${p}_${String(++seq).padStart(4, '0')}${Math.random().toString(36).slice(2, 14).padEnd(12, 'x')}`;
export const SPOT = Object.keys(SPOTS).find((k) => SPOTS[k] <= 1 && POSITIONS[k]);
export const SPOT2 = Object.keys(SPOTS).filter((k) => SPOTS[k] <= 1 && POSITIONS[k])[1];
/** Six spots doux du catalogue (avec position). */
export const SPOTS6 = Object.keys(SPOTS).filter((k) => SPOTS[k] <= 1 && POSITIONS[k]).slice(0, 6);
export const OWNER = 'fondateur@example.com';
export const CLE_LIEN = 'cle-des-liens-de-tribu-pour-les-tests-seulement-0123456789';

/** Même formule que le faux fournisseur d'identité (server/ob-api/src/identity.js, devUserId). */
export async function subDe(email) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ob-dev|${email}`)));
  const h = [...d.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export function fakeR2() {
  const m = new Map();
  return {
    m,
    async put(k, v, o) { m.set(k, { bytes: new Uint8Array(v), type: o?.httpMetadata?.contentType }); },
    async get(k) { const x = m.get(k); return x ? { body: x.bytes } : null; },
    async delete(keys) { for (const k of [].concat(keys)) m.delete(k); },
  };
}
/** Tout ouvert (questions, pépites, tribus), fondateur posé. */
export async function envOuvert(extra = {}) {
  return devEnv({ RETOURS_OUVERTS: '1', QUESTIONS_OUVERTES: '1', PEPITES_OUVERTES: '1', TRIBUS_OUVERTES: '1', TRIBUS_LIEN_CLE: CLE_LIEN,
    RETOURS_PHOTOS: fakeR2(), OWNER_SUB: await subDe(OWNER), ...extra });
}
let ipn = 0;
export async function membre(w, env, email, { profil = true, pseudo, niveau = 'intermediaire', ip, age18 = true } = {}) {
  const d = device(w, env, { ip: ip ?? `198.51.100.${(++ipn % 250) + 1}` });
  const r = await d.login(email);
  assert.equal(r.status, 200);
  if (profil) {
    const p = await d.call('PUT', '/api/v1/profil/moi', { regles: '2026-12', age15: true, ...(age18 === null ? {} : { age18 }), activites: ['surf'], niveau, ...(pseudo ? { pseudo } : {}) });
    assert.equal(p.status, 200, JSON.stringify(p.data));
  }
  d.email = email;
  return d;
}
/** Un retour visible (ouvre le droit de répondre, compte pour « Demander à l'auteur »). */
export async function retour(d, spot = SPOT, date = '2026-12-07', extra = {}) {
  const r = await d.call('POST', '/api/v1/retours', { id: nid('r'), spot, date, activite: 'surf', niveau: 'intermediaire', note: 4, ressenti: 'cordes', ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.id;
}
/** Les retours déjà publiés ont 8 jours : « Demander à l'auteur » ne compte que les retours de 7 jours et plus. */
export const vieillirRetours = (env, jours = 8) => env.DB.raw.prepare('UPDATE retours SET cree_le = cree_le - ?').run(jours * DAY);
export const compter = (env, table, where = '1', ...args) => env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${where}`).get(...args).n;
/** Envoi binaire (PUT) avec les cookies de l'appareil. */
export async function envoyer(w, env, d, path, octets, type = 'image/jpeg') {
  const res = await w.fetch(new Request('http://localhost:8787' + path, { method: 'PUT', body: octets,
    headers: { origin: ORIGIN, 'x-ob-csrf': '1', 'content-type': type, cookie: Object.entries(d.jar).map(([k, v]) => `${k}=${v}`).join('; ') } }), env);
  return { status: res.status, data: await res.json().catch(() => null) };
}
export { devEnv, device, ORIGIN };
