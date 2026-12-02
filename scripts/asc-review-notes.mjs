// Notes pour la revue de la version 1.6.0 (App Store Connect API, clé « Ocean Buddy CI »). Lecture seule sans --apply.
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
const KEY_ID = '8T28JHQX3P', ISSUER = '7d044674-c0b4-45e2-b48b-f0d57cdb4b29', APP = '6811870966', VERSION = '1.6.0';
const APPLY = process.argv.includes('--apply');
const b64 = b => Buffer.from(b).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })), body = b64(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' }));
const key = createPrivateKey(readFileSync(`${homedir()}/Documents/OceanBuddy-signing/private_keys/AuthKey_${KEY_ID}.p8`));
const jwt = `${head}.${body}.${b64(sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }))}`;
const H = { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' };
const call = async (m, p, d) => { const r = await fetch('https://api.appstoreconnect.apple.com' + p, { method: m, headers: H, body: d ? JSON.stringify(d) : undefined }); if (!r.ok) throw new Error(`${m} ${p} → ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json(); };
const NOTES = `The account is optional: the app is fully usable without it ("Later" on first launch). Password-less sign-in with a 6-digit code sent by e-mail: enter any address you can read (the e-mail comes from connexion@oceanbuddy.app; please check spam). No third-party or social login, so Sign in with Apple is not required (4.8). In-app account deletion, once signed in: Profile tab, then Settings, then "My account and backup", then "Delete my account" (5.1.1(v)); if the sign-in is more than 10 minutes old, a new e-mailed code is requested to confirm. The account is for people aged 15 and over and is only used to find your favorites, trips, notes and progress on another device. No advertising tracking, no in-app purchases.

New in 1.6.0:
- Feedback: Profile tab, then "Share your feedback" (also on the "Talk to us" screen). A short form (optional rating, type, message up to 1,000 characters, optional e-mail used only to reply) is sent to our own server (oceanbuddy.app) and read only by the developer. Nothing is published and there is no user-to-user content. Declared as Customer Support in the privacy label.
- App Store rating: the system prompt (StoreKit requestReview) is requested only after a successful moment (for example after creating a trip), never at launch, at most a few times a year, and never based on the rating given in the feedback form. Settings also has a "Rate on the App Store" link.
- Instagram links open the developer's public account @oceanbuddy.app.`;
const ver = (await call('GET', `/v1/apps/${APP}/appStoreVersions?filter[versionString]=${VERSION}&filter[platform]=IOS`)).data[0];
if (!ver) throw new Error('version 1.6.0 absente');
let det = null; try { det = (await call('GET', `/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
console.log('version', ver.id, ver.attributes.appStoreState, '; détail de revue :', det ? det.id : 'absent');
if (det) console.log('contact actuel :', det.attributes.contactFirstName || '-', det.attributes.contactLastName || '-', '; démo requise :', det.attributes.demoAccountRequired, '; notes :', (det.attributes.notes || '').slice(0, 80) + '…');
if (!APPLY) { console.log('Lecture seule (--apply pour écrire).'); process.exit(0); }
if (det) await call('PATCH', `/v1/appStoreReviewDetails/${det.id}`, { data: { type: 'appStoreReviewDetails', id: det.id, attributes: { notes: NOTES, demoAccountRequired: false } } });
else {
  const prev = (await call('GET', `/v1/apps/${APP}/appStoreVersions?filter[versionString]=1.5.0&filter[platform]=IOS`)).data[0];
  const p = (await call('GET', `/v1/appStoreVersions/${prev.id}/appStoreReviewDetail`)).data.attributes;
  await call('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: { contactFirstName: p.contactFirstName, contactLastName: p.contactLastName, contactPhone: p.contactPhone, contactEmail: p.contactEmail, demoAccountRequired: false, notes: NOTES }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } });
}
console.log('Notes de revue posées.');
