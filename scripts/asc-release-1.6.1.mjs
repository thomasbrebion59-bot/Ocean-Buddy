// Prépare la version App Store 1.6.1 d'Ocean Buddy (App Store Connect API, clé « Ocean Buddy CI »).
// Copie paramétrée d'asc-release.mjs (1.6.0) : textes tirés de mobile/store/v6-textes.json, sous-titre posé sur l'appInfo
// modifiable. Ne touche NI à la classification d'âge, NI à la catégorie, NI aux prix, NI à la confidentialité.
// Lecture seule par défaut ; n'écrit qu'avec --apply.
//   node scripts/asc-release-1.6.1.mjs                         # état + ce qui serait fait (GET uniquement)
//   node scripts/asc-release-1.6.1.mjs --apply                 # crée la version, textes fr/en/es, sous-titres
//   node scripts/asc-release-1.6.1.mjs --apply --attach-build  # attache le build traité par Apple
//   node scripts/asc-release-1.6.1.mjs --apply --submit        # soumet à la revue (attache le build si besoin)
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import site from './site-base.cjs';

const argv = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const VERSION = argv('--version', '1.6.1');
const BUILD = argv('--build', '202612061');
const KEY_ID = '8T28JHQX3P';
const ISSUER = '7d044674-c0b4-45e2-b48b-f0d57cdb4b29';
const BUNDLE_ID = 'io.github.thomasbrebion59bot.oceanbuddy';
const KEY_PATH = `${homedir()}/Documents/OceanBuddy-signing/private_keys/AuthKey_${KEY_ID}.p8`;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = site.OB_SITE_BASE;
const APPLY = process.argv.includes('--apply');
const ATTACH = process.argv.includes('--attach-build');
const SUBMIT = process.argv.includes('--submit');
if ((ATTACH || SUBMIT) && !APPLY) console.log('(--attach-build / --submit demandent --apply : simulation seulement)');

const V6 = JSON.parse(readFileSync(join(ROOT, 'mobile/store/v6-textes.json'), 'utf8')).locales;
const LOCALES = { fr: 'fr-FR', en: 'en-US', es: 'es-ES' };
const lang = (l) => l.split('-')[0];
const TEXT = Object.fromEntries(Object.entries(LOCALES).map(([lg, l]) => [lg, V6[l]]));
for (const [lg, t] of Object.entries(TEXT)) {
  if (!t) throw new Error(`textes ${lg} absents de v6-textes.json`);
  if (t.subtitle.length > 30 || t.keywords.length > 100 || t.promotionalText.length > 170 || t.description.length > 4000 || t.whatsNew.length > 4000)
    throw new Error(`textes ${lg} trop longs`);
}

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
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}
const get = (p) => call('GET', p);
async function write(method, path, body, label) {
  if (!APPLY) { console.log(`    [simulation] ${label}`); return null; }
  console.log(`    ${label}`);
  return call(method, path, body);
}
const patch = (type, id, attributes, label) => write('PATCH', `/v1/${type}/${id}`, { data: { type, id, attributes } }, label);

const apps = (await get('/v1/apps?limit=200')).data.filter((a) => a.attributes.bundleId === BUNDLE_ID);
if (apps.length !== 1) throw new Error(`App ${BUNDLE_ID} introuvable (${apps.length})`);
const app = apps[0];
console.log(`App : ${app.attributes.name} (${app.id})`);

// a) Version
const versions = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`)).data;
let version = versions.find((v) => v.attributes.versionString === VERSION);
if (!version) {
  console.log(`  a) la version ${VERSION} n'existe pas`);
  const r = await write('POST', '/v1/appStoreVersions', {
    data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: VERSION, releaseType: 'AFTER_APPROVAL' },
      relationships: { app: { data: { type: 'apps', id: app.id } } } } }, `création de la version ${VERSION}`);
  version = r?.data;
} else console.log(`  a) version ${VERSION} : ${version.attributes.appStoreState}`);

// b) Localisations de la version (description, mots-clés, texte promo, nouveautés)
if (version) {
  const locs = (await get(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=200`)).data;
  console.log(`  b) localisations : ${locs.map((l) => l.attributes.locale).join(', ') || '(aucune)'}`);
  for (const lg of ['fr', 'en', 'es']) {
    const t = TEXT[lg];
    const attrs = { description: t.description, keywords: t.keywords, promotionalText: t.promotionalText, whatsNew: t.whatsNew,
      supportUrl: SITE + 'support.html', marketingUrl: SITE };
    const cur = locs.find((l) => lang(l.attributes.locale) === lg);
    if (cur) await patch('appStoreVersionLocalizations', cur.id, attrs, `textes ${cur.attributes.locale}`);
    else await write('POST', '/v1/appStoreVersionLocalizations', {
      data: { type: 'appStoreVersionLocalizations', attributes: { locale: LOCALES[lg], ...attrs },
        relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } } } }, `création ${LOCALES[lg]}`);
  }
}

// c) Sous-titre sur l'appInfo modifiable (rien d'autre)
const infos = (await get(`/v1/apps/${app.id}/appInfos`)).data;
for (const info of infos) {
  const st = info.attributes.appStoreState || info.attributes.state;
  console.log(`  c) appInfo ${info.id} : ${st}`);
  if (st === 'READY_FOR_SALE' || st === 'READY_FOR_DISTRIBUTION') { console.log('    (publié : ignoré)'); continue; }
  const locs = (await get(`/v1/appInfos/${info.id}/appInfoLocalizations?limit=200`)).data;
  for (const l of locs) {
    const t = TEXT[lang(l.attributes.locale)];
    if (!t) continue;
    if (l.attributes.subtitle === t.subtitle) console.log(`    ${l.attributes.locale} : sous-titre déjà « ${t.subtitle} »`);
    else await patch('appInfoLocalizations', l.id, { subtitle: t.subtitle }, `sous-titre ${l.attributes.locale} → « ${t.subtitle} »`);
  }
}

// d) Build
const q = `/v1/builds?filter[app]=${app.id}&filter[version]=${BUILD}&filter[preReleaseVersion.version]=${VERSION}&limit=5`;
const build = (await get(q)).data[0] || null;
console.log(build ? `  d) build ${BUILD} : ${build.attributes.processingState}` : `  d) build ${BUILD} pas encore visible chez Apple`);
if (ATTACH || SUBMIT) {
  if (!version || !build) console.log('    impossible : version ou build absent');
  else if (build.attributes.processingState !== 'VALID') console.log('    build pas encore VALID : réessayer plus tard');
  else await write('PATCH', `/v1/appStoreVersions/${version.id}/relationships/build`,
    { data: { type: 'builds', id: build.id } }, `attache le build ${BUILD} à la version ${VERSION}`);
}

// e) Soumission : réutilise un brouillon vide s'il en existe un (comme pour la 1.6.0), sinon en crée un
if (SUBMIT && APPLY) {
  if (!version || !build || build.attributes.processingState !== 'VALID') console.log('  e) soumission impossible (build non prêt)');
  else {
    const drafts = (await get(`/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW&limit=20`)).data;
    let subId = null;
    for (const d of drafts) {
      const items = (await get(`/v1/reviewSubmissions/${d.id}/items?limit=10`)).data;
      if (!items.length) { subId = d.id; break; }
    }
    if (subId) console.log(`    brouillon vide réutilisé ${subId}`);
    else {
      subId = (await call('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data.id;
      console.log(`    soumission créée ${subId}`);
    }
    await call('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems',
      relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: subId } },
        appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } } } });
    await call('PATCH', `/v1/reviewSubmissions/${subId}`, { data: { type: 'reviewSubmissions', id: subId, attributes: { submitted: true } } });
    console.log('    soumis à la revue');
  }
}
console.log(APPLY ? 'Terminé.' : 'Lecture seule : rien n\'a été modifié (--apply pour écrire).');
