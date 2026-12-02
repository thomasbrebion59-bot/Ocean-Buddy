/* Liens Instagram, e-mail et App Store (social-links.js) : un seul endroit pour le compte, liens corrects,
   e-mail prérempli encodé et traduit, lien de note itms-apps dans l’app et https sur le site, jamais de http:. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const S = require('../social-links.js');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('compte Instagram confirmé, écrit à un seul endroit (social-links.js)', () => {
  assert.equal(S.INSTAGRAM, 'oceanbuddy.app');
  assert.equal(S.handle(), '@oceanbuddy.app');
  assert.equal(S.instagram(), 'https://www.instagram.com/oceanbuddy.app/');
  assert.equal(S.message(), 'https://ig.me/m/oceanbuddy.app');
  assert.equal(S.EMAIL, 'oceanbuddy.contact@gmail.com');
  /* Identifiant App Store : le même que scripts/build-seo.cjs (APP_ID) et mobile/client.js. */
  const appId = read('scripts/build-seo.cjs').match(/const APP_ID = '(\d+)'/)[1];
  assert.equal(S.APP_STORE_ID, appId);
  assert.match(read('mobile/client.js'), new RegExp(`APP_STORE_ID='${appId}'`));
  /* Aucun autre fichier de l’app n’écrit le nom du compte. */
  const files = fs.readdirSync(ROOT).filter(f => /\.(js|html|css)$/.test(f) && f !== 'social-links.js');
  for (const f of files) assert.doesNotMatch(read(f), /instagram\.com\/oceanbuddy|ig\.me\/m\/|@oceanbuddy\.app/, f);
});

test('lien de note : itms-apps dans l’app, https sur le site, toujours action=write-review ; aucun lien http:', () => {
  assert.equal(S.review(true), 'itms-apps://apps.apple.com/app/id6811870966?action=write-review');
  assert.equal(S.review(false), 'https://apps.apple.com/app/id6811870966?action=write-review');
  assert.equal(S.store(false), 'https://apps.apple.com/app/id6811870966');
  for (const u of [S.instagram(), S.message(), S.store(false), S.review(false)]) assert.match(u, /^https:\/\//);
  assert.equal(S.systemUrl('review'), S.review(true));
  assert.equal(S.systemUrl('store'), S.store(true));
  assert.equal(S.systemUrl('instagram'), S.instagram());
  assert.equal(S.systemUrl('inconnu'), '');
  assert.doesNotMatch(read('social-links.js'), /['"]http:\/\//);
});

test('mailto : objet et corps encodés, accents et retours à la ligne en %0D%0A', () => {
  const u = S.mailto({ subject: 'Mon avis sur Ocean Buddy', body: 'Ce que j’aime :\nla carte' });
  assert.ok(u.startsWith('mailto:oceanbuddy.contact@gmail.com?subject=Mon%20avis%20sur%20Ocean%20Buddy&body='));
  assert.match(u, /j%E2%80%99aime%20%3A%0D%0Ala%20carte$/);
  assert.equal(S.mailto(), 'mailto:oceanbuddy.contact@gmail.com');
});

test('e-mail prérempli : passé par la traduction, version, plateforme et langue réelles', () => {
  const seen = [];
  const t = s => { seen.push(s); return '[' + s + ']'; };
  const u = decodeURIComponent(S.feedbackMail({ t, version: '1.6.0', platform: 'iPhone', lang: 'en' }).split('?')[1].replace(/&body=/, '\n'));
  assert.deepEqual(seen, ['Mon avis sur Ocean Buddy', 'Ce que j’aime :', 'Ce qui me manque :', 'Ce qui ne marche pas :']);
  assert.match(u, /subject=\[Mon avis sur Ocean Buddy\]/);
  assert.match(u, /\[Ce que j’aime :\]\r\n\r\n\[Ce qui me manque :\]\r\n\r\n\[Ce qui ne marche pas :\]\r\n\r\nOcean Buddy 1\.6\.0, iPhone, English$/);
  const spot = decodeURIComponent(S.feedbackMail({ t: s => s, version: '1.6.0', platform: 'site web', lang: 'fr', spotName: 'Hossegor' }));
  assert.match(spot, /subject=Le spot Hossegor&body=Ce qui est faux ou ce qui manque :/);
  assert.match(spot, /Ocean Buddy 1\.6\.0, site web, français$/);
  /* Les textes passés par obT existent dans les dictionnaires (sinon l’e-mail partirait en français). */
  const src = new Set(JSON.parse(read('locales/source/fr.json')));
  const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
  for (const k of ['Mon avis sur Ocean Buddy', 'Ce que j’aime :', 'Ce qui me manque :', 'Ce qui ne marche pas :', 'Ce qui est faux ou ce qui manque :', 'Le spot {0}', 'site web']) {
    assert.ok(src.has(k), k); assert.ok(en[k] && es[k], k);
  }
});

test('apply() remplit les liens marqués et confie Instagram et l’App Store au système dans l’app', () => {
  const mk = attrs => ({ attrs: { ...attrs }, textContent: '', getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = String(v); } });
  const insta = mk({ 'data-ob-link': 'instagram' }), review = mk({ 'data-ob-link': 'review' }), mail = mk({ 'data-ob-link': 'email' }), handle = mk({}), email = mk({});
  const doc = { querySelectorAll: s => s === '[data-ob-link]' ? [insta, review, mail] : s === '[data-ob-handle]' ? [handle] : s === '[data-ob-email]' ? [email] : [] };
  S.apply(doc);
  assert.equal(insta.attrs.href, 'https://www.instagram.com/oceanbuddy.app/');
  assert.equal(insta.attrs['data-ob-system'], 'https://www.instagram.com/oceanbuddy.app/');
  assert.equal(insta.attrs.target, '_blank'); assert.equal(insta.attrs.rel, 'noopener');
  assert.equal(review.attrs.href, 'https://apps.apple.com/app/id6811870966?action=write-review');
  assert.equal(review.attrs['data-ob-system'], 'itms-apps://apps.apple.com/app/id6811870966?action=write-review');
  assert.equal(mail.attrs.href, 'mailto:oceanbuddy.contact@gmail.com');
  assert.equal(mail.attrs['data-ob-system'], undefined, 'l’e-mail passe par le système sans attribut');
  assert.equal(handle.textContent, '@oceanbuddy.app');
  assert.equal(email.textContent, 'oceanbuddy.contact@gmail.com');
});

test('page d’assistance : bloc Instagram et lien App Store, remplis par social-links.js', () => {
  const html = read('support.html');
  assert.match(html, /<section id="instagram"><h2>Suis Ocean Buddy sur Instagram<\/h2>/);
  assert.match(html, /<a data-ob-link="instagram"[^>]*>Instagram : <span data-ob-handle translate="no"><\/span><\/a>/);
  assert.match(html, /<a data-ob-link="store"[^>]*>Ocean Buddy sur l’App Store<\/a>/);
  assert.match(html, /<script src="social-links\.js"><\/script><\/body>/);
});
