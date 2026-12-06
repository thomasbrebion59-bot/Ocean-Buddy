// Notes pour la revue de la version 1.6.1 (copie d'asc-review-notes.mjs) (App Store Connect API, clé « Ocean Buddy CI »). Lecture seule sans --apply.
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
const KEY_ID = '8T28JHQX3P', ISSUER = '7d044674-c0b4-45e2-b48b-f0d57cdb4b29', APP = '6811870966', VERSION = '1.6.1';
const APPLY = process.argv.includes('--apply');
const b64 = b => Buffer.from(b).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })), body = b64(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' }));
const key = createPrivateKey(readFileSync(`${homedir()}/Documents/OceanBuddy-signing/private_keys/AuthKey_${KEY_ID}.p8`));
const jwt = `${head}.${body}.${b64(sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }))}`;
const H = { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' };
const call = async (m, p, d) => { const r = await fetch('https://api.appstoreconnect.apple.com' + p, { method: m, headers: H, body: d ? JSON.stringify(d) : undefined }); if (!r.ok) throw new Error(`${m} ${p} → ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json(); };
const NOTES = `The account is optional: the app is fully usable without it ("Later" on first launch). Password-less sign-in with a 6-digit code sent by e-mail: enter any address you can read (the e-mail comes from connexion@oceanbuddy.app; please check spam). No third-party or social login, so Sign in with Apple is not required (4.8). In-app account deletion, once signed in: Profile tab, then Settings, then "My account and backup", then "Delete my account" (5.1.1(v)); if the sign-in is more than 10 minutes old, a new e-mailed code is requested to confirm. The account is for people aged 15 and over and is only used to find your favorites, trips, notes and progress on another device. No advertising tracking, no in-app purchases.

New in 1.6.1 (all included in this binary, build 202612061, and shown in the screenshots):
- New home screen: first tab (photo of the spot of the moment, water temperature, your spots).
- Countries tab: browse the 118 countries and territories; the "In season" filter shows what is in season now.
- Poulpy: the Poulpy button at the bottom right, then type a question. Poulpy answers entirely on the device from the app's own travel guide: no AI service, no network call, nothing is sent or stored outside the phone. Emergency is the red button at the top of the Poulpy sheet (local emergency numbers).
- Local cost: each spot shows an estimated budget per night in the user's currency.
Unchanged from 1.6.0: feedback form (Profile tab, then "Share your feedback", sent to our own server and read only by the developer, declared as Customer Support in the privacy label); the App Store rating prompt is requested only after a successful moment, never at launch; Instagram links open @oceanbuddy.app.`;
const ver = (await call('GET', `/v1/apps/${APP}/appStoreVersions?filter[versionString]=${VERSION}&filter[platform]=IOS`)).data[0];
if (!ver) throw new Error('version 1.6.1 absente');
let det = null; try { det = (await call('GET', `/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
console.log('version', ver.id, ver.attributes.appStoreState, '; détail de revue :', det ? det.id : 'absent');
if (det) console.log('contact actuel :', det.attributes.contactFirstName || '-', det.attributes.contactLastName || '-', '; démo requise :', det.attributes.demoAccountRequired, '; notes :', (det.attributes.notes || '').slice(0, 80) + '…');
if (!APPLY) { console.log('Lecture seule (--apply pour écrire).'); process.exit(0); }
if (det) await call('PATCH', `/v1/appStoreReviewDetails/${det.id}`, { data: { type: 'appStoreReviewDetails', id: det.id, attributes: { notes: NOTES, demoAccountRequired: false } } });
else {
  const prev = (await call('GET', `/v1/apps/${APP}/appStoreVersions?filter[versionString]=1.6.0&filter[platform]=IOS`)).data[0];
  const p = (await call('GET', `/v1/appStoreVersions/${prev.id}/appStoreReviewDetail`)).data.attributes;
  await call('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: { contactFirstName: p.contactFirstName, contactLastName: p.contactLastName, contactPhone: p.contactPhone, contactEmail: p.contactEmail, demoAccountRequired: false, notes: NOTES }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } });
}
console.log('Notes de revue posées.');
