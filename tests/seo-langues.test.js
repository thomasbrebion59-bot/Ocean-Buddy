'use strict';
/* Pages publiques complètes : français, anglais, espagnol et « où partir quand ». Le site est généré une fois dans un
   dossier temporaire (scripts/build-seo.cjs --all --out), puis contrôlé : adresses canoniques, hreflang réciproques,
   liens internes, aucune phrase française sur une page anglaise ou espagnole, poids, et surtout l'égalité entre la
   saison écrite sur une page et celle du modèle de l'app (spot-data-model.js).
   Lancer : node --test tests/seo-langues.test.js */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const BUILD = path.join(ROOT, 'scripts/build-seo.cjs');
const { LANGS, SPORT_IDS, NOMS_PROPRES, T } = require('../scripts/seo-textes.cjs');
const S = require('../scripts/seo-modele.cjs');
const M = require('../spot-data-model.js');
const D = S.donnees();
const byId = new Map(D.catalog.map((s) => [s.id, s]));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-seo-test-'));
const full = path.join(tmp, 'complet'), solo = path.join(tmp, 'francais');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const run = (...args) => spawnSync(process.execPath, [BUILD, ...args], { encoding: 'utf8' });
const built = run('--all', '--out', full);
const page = (dir, rel) => fs.readFileSync(path.join(dir, rel, 'index.html'), 'utf8');
const checker = () => import(pathToFileURL(path.join(ROOT, 'scripts/check-seo.mjs')).href);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const key = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sorted = (list) => list.every((x, i) => i === 0 || key(list[i - 1]) <= key(x));
/* Empreinte d'un dossier : chemins et contenus, dans l'ordre. */
function treeHash(dir) {
  const h = crypto.createHash('sha256');
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { h.update(path.relative(dir, p)); h.update(fs.readFileSync(p)); } } })(dir);
  return h.digest('hex');
}
/* Les règles de l'onglet Saisons de l'app (spot-data.js), récrites ici sans passer par le générateur. */
const WIND = ['kitesurf', 'windsurf'];
const sportsOf = (s) => (s.sports || []).filter((a, i, all) => SPORT_IDS.includes(a) && all.indexOf(a) === i);
const unseen = (c, a) => { const k = (M.month(c, 0) || {}).kiteMax; return WIND.includes(a) && k != null && k <= M.WIND_SEEN; };
const inSeason = (s, a, m) => {
  const c = D.climate[s.id];
  if (!c || !sportsOf(s).includes(a) || unseen(c, a)) return false;
  const top = M.topMonths(M.yearFor(c, a, s), a);
  return top.level >= 2 && top.months.includes(m);
};

test('le site complet se génère et passe tous les contrôles (canonique, hreflang, liens, langue, poids)', async () => {
  assert.strictEqual(built.status, 0, built.stderr);
  const { checkSeo, MAX_BYTES } = await checker();
  const { errors, stats } = checkSeo(full, { repo: ROOT, pagesSeules: true });
  assert.deepStrictEqual(errors.slice(0, 20), []);
  assert.strictEqual(stats.full, true);
  for (const L of LANGS) {
    assert.strictEqual(stats.langs[L].types.fiche.pages, D.catalog.length, `une fiche par spot en ${L}`);
    assert.strictEqual(stats.langs[L].pages, stats.langs.fr.pages, `autant de pages en ${L} qu'en français`);
    assert.ok(stats.langs[L].types.fiche.max <= 30 * 1024, 'une fiche reste sous 30 Ko');
    for (const ty of Object.keys(stats.langs[L].types)) assert.ok(stats.langs[L].types[ty].max <= MAX_BYTES[ty], `${L} ${ty} sous sa limite`);
  }
  assert.strictEqual(stats.sitemapUrls, 3 * stats.langs.fr.pages + 1, 'plan du site : toutes les pages de toutes les langues, plus l\'accueil');
  assert.ok(Buffer.byteLength(fs.readFileSync(path.join(ROOT, 'seo.css'))) < 14 * 1024, 'seo.css sous 14 Ko');
});

test('les trois versions d\'une fiche se renvoient l\'une à l\'autre (hreflang, x-default, og:locale)', () => {
  const want = { fr: 'https://oceanbuddy.app/spot/legzira/', en: 'https://oceanbuddy.app/en/spot/legzira/', es: 'https://oceanbuddy.app/es/spot/legzira/' };
  const base = (page(full, 'spot/legzira').match(/<link rel="canonical" href="([^"]+)spot\/legzira\/">/) || [])[1];
  for (const L of LANGS) {
    const html = page(full, T[L].prefix + 'spot/legzira');
    assert.match(html, new RegExp(`<html lang="${T[L].html}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${base}${T[L].prefix}spot/legzira/">`));
    for (const l of LANGS) assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="${want[l].replace('https://oceanbuddy.app/', base)}">`), `${L} -> ${l}`);
    assert.ok(html.includes(`<link rel="alternate" hreflang="x-default" href="${want.en.replace('https://oceanbuddy.app/', base)}">`));
    assert.ok(html.includes(`<meta property="og:locale" content="${T[L].og}">`));
    assert.ok(html.includes(T[L].store('6811870966')), 'lien App Store de la langue');
    assert.ok(html.includes(`?spot=legzira${L === 'fr' ? '' : '&amp;lang=' + L}"`), 'lien vers l\'app, dans la langue de la page');
  }
});

test('la saison d\'une fiche est celle du modèle de l\'app, dans les trois langues', () => {
  let cals = 0, hidden = 0;
  for (const id of ['hossegor', 'legzira', 'saintmalo', 'tamri', 'achensee', 'dakhla', 'bluehole_belize', 'teahupoo']) {
    const s = byId.get(id), c = D.climate[id];
    assert.ok(s && c, id);
    for (const L of LANGS) {
      const t = T[L], html = page(full, t.prefix + 'spot/' + id);
      const blocks = [...html.matchAll(/<div class="cal"><h3>([^<]+)<\/h3>([\s\S]*?)<\/div>/g)];
      const acts = sportsOf(s).filter((a) => unseen(c, a) || M.yearFor(c, a, s).some((v) => v != null));
      assert.deepStrictEqual(blocks.map((b) => b[1]), acts.map((a) => esc(cap(t.sports[a].n))), `${id} ${L} : les sports du calendrier`);
      blocks.forEach((b, i) => {
        const a = acts[i], body = b[2];
        if (unseen(c, a)) {
          /* Vent que nos moyennes ne voient pas : pas de frise, une phrase qui le dit. */
          assert.ok(!body.includes('class="yr"') && body.includes(esc(t.unseen)), `${id} ${L} ${a} : vent local`);
          hidden++;
          return;
        }
        const y = M.yearFor(c, a, s), top = M.topMonths(y, a);
        const bars = [...(body.match(/<ol class="yr"[^>]*>([\s\S]*?)<\/ol>/) || [])[1].matchAll(/<li class="l([0-3x])/g)].map((m) => m[1]);
        assert.deepStrictEqual(bars, y.map((v) => { const lv = M.level(v); return lv == null ? 'x' : String(lv); }), `${id} ${L} ${a} : douze niveaux`);
        const period = top.ranges.length ? cap(M.periodText(top.ranges, (m) => t.months[m], L)) : t.noPeriod;
        assert.strictEqual((body.match(/<p class="per">([^<]*)<\/p>/) || [])[1], esc(period), `${id} ${L} ${a} : la période`);
        /* La légende écrit en toutes lettres les mois de chaque niveau : la couleur ne porte pas seule l'information. */
        for (const lv of new Set(y.map((v) => M.level(v)).filter((v) => v != null))) assert.ok(body.includes(`<b>${esc(t.season[lv])}`), `${id} ${L} ${a} : niveau ${lv} dans la légende`);
        cals++;
      });
    }
  }
  assert.ok(cals >= 30 && hidden >= 3, `assez de calendriers comparés (${cals}) et de vents locaux (${hidden})`);
});

test('« surf en janvier » : les spots du modèle, par continent puis par pays, sans classement, mêmes mesures partout', () => {
  const m = 0, a = 'surf';
  const expected = D.catalog.filter((s) => inSeason(s, a, m)).map((s) => s.id).sort();
  for (const L of LANGS) {
    const t = T[L], rel = `${t.prefix}${t.when}/${t.sports[a].slug}/${t.monthSlugs[m]}`;
    const html = page(full, rel);
    const ids = [...html.matchAll(/href="(?:\.\.\/)+spot\/([^/"]+)\/"/g)].map((x) => x[1]);
    assert.deepStrictEqual(ids.slice().sort(), expected, `${L} : exactement les spots en saison`);
    const groups = [...html.matchAll(/<section class="sec grp" id="[a-z]+"><h2>([^<]+)<\/h2>([\s\S]*?)<\/section>/g)];
    assert.ok(sorted(groups.map((g) => g[1])), `${L} : continents par ordre alphabétique`);
    const shown = new Set();
    for (const g of groups) {
      const countries = [...g[2].matchAll(/<div class="ctry n\d"><h3><a [^>]+>([^<]+)<\/a><\/h3><ul class="cards">([\s\S]*?)<\/ul><\/div>/g)];
      assert.ok(countries.length && sorted(countries.map((c) => c[1])), `${L} ${g[1]} : pays par ordre alphabétique`);
      for (const c of countries) {
        shown.add(c[1]);
        const names = [...c[2].matchAll(/<a href="[^"]+">([^<]+)<\/a>/g)].map((x) => x[1]);
        assert.ok(names.length && sorted(names), `${L} ${c[1]} : spots par ordre alphabétique`);
        for (const card of c[2].split('</li>').filter((x) => x.includes('<li'))) {
          assert.deepStrictEqual([...card.matchAll(/<dt>([^<]+)<\/dt>/g)].map((x) => x[1]), [t.colWater, t.colAir, t.colRain, t.colSwell].map(esc), `${L} : les quatre mesures, dans le même ordre`);
        }
      }
    }
    /* « À garder pour plus tard » : seulement des pays sans aucun spot en saison ce mois-ci. */
    const later = (html.match(/<section class="sec box later">([\s\S]*?)<\/section>/) || [])[1] || '';
    const waiting = [...later.matchAll(/<li><a [^>]+>([^<]+)<\/a><span>([^<]+)<\/span><\/li>/g)];
    assert.ok(waiting.length > 0, `${L} : des pays à garder pour plus tard`);
    for (const w of waiting) assert.ok(!shown.has(w[1]), `${L} : ${w[1]} est à la fois en saison et à garder pour plus tard`);
  }
});

test('une page « où partir » n\'existe que si le modèle y range au moins un spot', () => {
  let pages = 0;
  for (const a of SPORT_IDS) for (let m = 0; m < 12; m++) {
    const some = D.catalog.some((s) => inSeason(s, a, m));
    for (const L of LANGS) {
      const t = T[L], file = path.join(full, t.prefix, t.when, t.sports[a].slug, t.monthSlugs[m], 'index.html');
      assert.strictEqual(fs.existsSync(file), some, `${L} ${a} ${m}`);
      if (some) pages++;
    }
  }
  assert.ok(pages > 0);
});

test('jeu français autonome : sans les autres langues, et deux exécutions donnent les mêmes fichiers', async () => {
  const first = run('--out', solo);
  assert.strictEqual(first.status, 0, first.stderr);
  const before = treeHash(solo);
  assert.strictEqual(run('--out', solo).status, 0);
  assert.strictEqual(treeHash(solo), before, 'aucune date, ordre stable');
  for (const d of ['en', 'es', 'quand-partir']) assert.ok(!fs.existsSync(path.join(solo, d)), `${d}/ ne fait pas partie du jeu français`);
  const html = page(solo, 'spot/legzira');
  assert.ok(!/hreflang|quand-partir/.test(html), 'aucun renvoi vers des pages qui ne sont pas commitées');
  assert.ok(!fs.readFileSync(path.join(solo, 'sitemap.xml'), 'utf8').includes('xhtml:link'));
  const { checkSeo } = await checker();
  const { errors, stats } = checkSeo(solo, { repo: ROOT, pagesSeules: true });
  assert.deepStrictEqual(errors.slice(0, 20), []);
  assert.strictEqual(stats.full, false);
  assert.strictEqual(stats.spotPages, D.catalog.length);
  /* Le même dossier contrôlé comme un site construit (--root) : rien n'est plus emprunté au dépôt. Avant, seo.css et les
     images des fiches étaient trouvées dans le dépôt, et un paquet sans elles passait le contrôle. */
  const strict = checkSeo(solo, { repo: ROOT }).errors;
  for (const e of ['seo.css : absente du site construit', 'index.html : absente du site', 'privacy.html : absente du site', 'assets/ : absent du site'])
    assert.ok(strict.includes(e), e + ' (' + strict.slice(0, 3).join(' ; ') + ')');
  assert.ok(strict.some((e) => /lien cassé « (\.\.\/)+assets\//.test(e)), 'les images des fiches doivent être dans le site');
});

test('les pages françaises commitées sont celles du catalogue courant (sinon : node scripts/build-seo.cjs)', () => {
  /* Après un lot de données, spot/ et spots/ doivent être régénérés : ce test le rappelle au lieu de laisser partir
     en ligne des pages en retard sur l'app. */
  if (!fs.existsSync(path.join(solo, 'sitemap.xml'))) assert.strictEqual(run('--out', solo).status, 0);
  const files = (root, dir) => { const out = []; (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push(path.relative(root, p)); } })(path.join(root, dir)); return out.sort(); };
  const late = [];
  for (const dir of ['spot', 'spots']) {
    const want = files(solo, dir), have = files(ROOT, dir);
    for (const f of have) if (!want.includes(f)) late.push('en trop : ' + f);
    for (const f of want) if (!fs.existsSync(path.join(ROOT, f))) late.push('manque : ' + f); else if (!fs.readFileSync(path.join(ROOT, f)).equals(fs.readFileSync(path.join(solo, f)))) late.push('pas à jour : ' + f);
  }
  if (!fs.readFileSync(path.join(ROOT, 'sitemap.xml')).equals(fs.readFileSync(path.join(solo, 'sitemap.xml')))) late.push('pas à jour : sitemap.xml');
  assert.deepStrictEqual(late.slice(0, 8), [], late.length + ' page(s) publique(s) en retard sur le catalogue : relancer node scripts/build-seo.cjs');
});

test('options du générateur : --all exige --out, une option inconnue est refusée', () => {
  const all = run('--all');
  assert.strictEqual(all.status, 1);
  assert.match(all.stderr, /--out/);
  assert.strictEqual(run('--bidon').status, 1);
});

test('un texte sans traduction arrête le générateur, qui le nomme ; un nom propre passe tel quel', () => {
  const manques = [], en = S.traducteur('en', manques);
  const nom = [...NOMS_PROPRES][0];
  assert.strictEqual(en(nom, 'test'), nom);
  assert.deepStrictEqual(manques, []);
  const phrase = 'Phrase inventée pour le test, sans traduction.';
  const { main } = require(BUILD);
  const catalog = D.catalog.slice(0, 3).map((s, i) => (i ? s : { ...s, tip: phrase }));
  const log = console.log;
  console.log = () => {};
  try {
    assert.throws(() => main({ all: true, out: path.join(tmp, 'manque'), donnees: { ...D, catalog } }), (e) => /sans traduction/.test(e.message) && e.message.includes(phrase) && e.message.includes('[en]') && e.message.includes('[es]'));
  } finally { console.log = log; }
});

test('le contrôle voit une phrase française, un hreflang retiré, un mot interdit et un classement', async () => {
  const edit = (rel, fn) => { const f = path.join(full, rel, 'index.html'); const before = fs.readFileSync(f, 'utf8'), after = fn(before); assert.notStrictEqual(after, before, rel); fs.writeFileSync(f, after); };
  edit('en/spot/legzira', (h) => h.replace(/<p class="lead">[^<]*<\/p>/, '<p class="lead">Une plage tranquille avec beaucoup de vagues.</p>'));
  edit('es/spot/tamri', (h) => h.replace(/<link rel="alternate" hreflang="fr"[^>]*>\n/, ''));
  edit('spot/hossegor', (h) => h.replace('</h1>', '</h1><p>Recommandé par notre IA.</p>'));
  edit('quand-partir/surf/janvier', (h) => h.replace('</h1>', '</h1><p>Le meilleur spot du mois, notre top 10.</p>'));
  const { checkSeo } = await checker();
  const { errors } = checkSeo(full, { repo: ROOT, pagesSeules: true });
  const has = (re) => assert.ok(errors.some((e) => re.test(e)), `attendu ${re} parmi : ${errors.slice(0, 8).join(' | ')}`);
  has(/^en\/spot\/legzira\/index\.html : texte français/);
  has(/^es\/spot\/tamri\/index\.html : hreflang/);
  has(/^spot\/tamri\/index\.html : hreflang non réciproque/);
  has(/^spot\/hossegor\/index\.html : mention de l'intelligence artificielle/);
  has(/^quand-partir\/surf\/janvier\/index\.html : classement/);
});

/* 15 déc. 2026 : la légende des pages publiques disait « Top » (« Lo mejor » en espagnol), un mot de classement, là où
   l'app dit « Très bon ». Les quatre niveaux sont désormais ceux de la fiche de l'app, dans les trois langues. */
test('niveaux de saison des pages publiques : les mots de l’app (« Très bon », jamais « Top »)', () => {
  const app = fs.readFileSync(path.join(ROOT, 'spot-data.js'), 'utf8').match(/const LEVEL_TXT = (\[[^\]]+\]);/);
  const fr = JSON.parse(app[1].replace(/'/g, '"'));
  assert.deepStrictEqual(T.fr.season, fr);
  for (const L of ['en', 'es']) {
    const dict = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales/translations', L + '.json'), 'utf8'));
    assert.deepStrictEqual(T[L].season, fr.map((x) => dict[x]), L);
  }
  for (const L of LANGS) {
    for (const lv of T[L].season) assert.doesNotMatch(lv, /\btop\b|mejor|best|meilleur/i, L + ' : ' + lv);
    assert.doesNotMatch(T[L].monthRule('mai', 'de surf'), /\btop\b|lo mejor/i, L);
  }
  /* Le jeu français commité suit (node scripts/build-seo.cjs). */
  assert.ok(!fs.readFileSync(path.join(ROOT, 'spot/legzira/index.html'), 'utf8').includes('<b>Top :</b>'));
});
