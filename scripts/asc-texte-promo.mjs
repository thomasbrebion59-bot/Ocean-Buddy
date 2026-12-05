// Texte promotionnel de la page App Store par défaut (fr-FR, en-US, es-ES), depuis mobile/store/v6-textes.json.
// Le texte promotionnel se change sans revue, sur la version en vente : c'est le seul champ que ce script touche.
// Lecture seule par défaut (GET uniquement) ; n'écrit qu'avec --apply.
//   node scripts/asc-texte-promo.mjs           # montre le texte actuel et le nouveau, avec leurs longueurs
//   node scripts/asc-texte-promo.mjs --apply   # remplace le texte promotionnel des trois langues
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY_ID = '8T28JHQX3P';
const ISSUER = '7d044674-c0b4-45e2-b48b-f0d57cdb4b29';
const BUNDLE_ID = 'io.github.thomasbrebion59bot.oceanbuddy';
const KEY_PATH = `${homedir()}/Documents/OceanBuddy-signing/private_keys/AuthKey_${KEY_ID}.p8`;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXTES = JSON.parse(readFileSync(join(ROOT, 'mobile/store/v6-textes.json'), 'utf8'));
const APPLY = process.argv.includes('--apply');
const LOCALES = ['fr-FR', 'en-US', 'es-ES'];
const MAX = 170;
const INTERDITS = /[—–·•→←➜➡⇒]/;

const b64 = (b) => Buffer.from(b).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const body = b64(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' }));
  const key = createPrivateKey(readFileSync(KEY_PATH));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64(sig)}`;
}
const headers = { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' };
async function call(method, path, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error(`${method} ${path} : ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}
const get = (p) => call('GET', p);

// Textes vérifiés avant tout appel réseau.
for (const locale of LOCALES) {
  const t = TEXTES.locales?.[locale]?.promotionalText;
  if (!t) throw new Error(`${locale} : texte promotionnel absent de v6-textes.json`);
  if (t.length > MAX) throw new Error(`${locale} : ${t.length} caractères (${MAX} au plus)`);
  if (INTERDITS.test(t)) throw new Error(`${locale} : caractère interdit dans le texte`);
}

const app = (await get('/v1/apps?limit=200')).data.find((a) => a.attributes.bundleId === BUNDLE_ID);
if (!app) throw new Error(`App ${BUNDLE_ID} introuvable`);
const versions = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`)).data;
// La version en vente porte le texte que voient les visiteurs ; une version en préparation le reprend à sa sortie.
const live = versions.find((v) => v.attributes.appStoreState === 'READY_FOR_SALE');
if (!live) throw new Error('Aucune version en vente');
const cibles = [live, ...versions.filter((v) => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED'].includes(v.attributes.appStoreState))];
for (const v of cibles) {
  console.log(`\nVersion ${v.attributes.versionString} (${v.attributes.appStoreState})`);
  const locs = (await get(`/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations?limit=200`)).data;
  for (const locale of LOCALES) {
    const loc = locs.find((l) => l.attributes.locale === locale);
    const nouveau = TEXTES.locales[locale].promotionalText;
    if (!loc) { console.log(`  ${locale} : localisation absente, ignorée`); continue; }
    const actuel = loc.attributes.promotionalText || '';
    console.log(`  ${locale}\n    actuel  (${actuel.length}) : ${actuel || '(vide)'}\n    nouveau (${nouveau.length}) : ${nouveau}`);
    if (actuel === nouveau) { console.log('    déjà à jour'); continue; }
    if (!APPLY) { console.log('    [simulation] remplacement'); continue; }
    await call('PATCH', `/v1/appStoreVersionLocalizations/${loc.id}`, { data: { type: 'appStoreVersionLocalizations', id: loc.id, attributes: { promotionalText: nouveau } } });
    console.log('    remplacé');
  }
}
console.log(APPLY ? '\nTerminé.' : '\nLecture seule : rien n\'a été modifié (--apply pour écrire).');
