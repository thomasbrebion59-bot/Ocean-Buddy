/* Titres balisés en trois langues (DIRECTION.md § 3) : un titre d'écran a un seul groupe de mots en italique, marqué
   par des astérisques dans la chaîne source (« Où l’océan *t’emmène*-t-il ? »). La chaîne entière est une clé de
   fr.json, traduite d'un bloc en anglais et en espagnol avec, elle aussi, un seul groupe. Le registre
   locales/source/titres.json les liste ; chacun tient en 2 lignes à 390 px (colonne de 350 px, taille du héros). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ROOT, read, chargerKit, chromePath, domChrome } = require('./ob-kit-outils.cjs');

const REG = JSON.parse(read('locales/source/titres.json')).titres;
/* Sources et dictionnaires fusionnés comme les compile i18n-build.cjs : fr.json plus les chaînes des lots
   (locales/source/lot-<X>.json, DIRECTION.md § 9.1). Un lot peut ainsi inscrire ses titres balisés dans le registre. */
const FUSION = require('../scripts/i18n-lots.cjs').fusionner(ROOT);
const FR = new Set(FUSION.source);
const EN = FUSION.traductions.en;
const ES = FUSION.traductions.es;
const groupes = s => (s.match(/\*[^*]+\*/g) || []).length;
const etoiles = s => (s.match(/\*/g) || []).length;

test('registre : au moins les 4 titres du lot 0a, sans doublon', () => {
  assert.ok(REG.length >= 4);
  assert.equal(new Set(REG).size, REG.length);
  for (const t of ['Où l’océan *t’emmène*-t-il ?', 'Ceux qui *y étaient*', 'Où veux-tu aller *un jour* ?', 'L’océan *t’appelle*.']) assert.ok(REG.includes(t), t);
});

for (const t of REG) {
  test(`« ${t} » : clé de fr.json, traduit en anglais et en espagnol, un seul groupe en italique partout`, () => {
    assert.ok(FR.has(t), 'absent de locales/source/fr.json et des chaînes des lots');
    for (const [l, d] of [['fr', { [t]: t }], ['en', EN], ['es', ES]]) {
      const v = d[t];
      assert.ok(typeof v === 'string' && v.trim(), l + ' : traduction absente');
      assert.equal(groupes(v), 1, `${l} : « ${v} » doit avoir un seul groupe *…*`);
      assert.equal(etoiles(v), 2, `${l} : astérisque isolé dans « ${v} »`);
      assert.doesNotMatch(v, /\bIA\b|\bAI\b/);
      if (l !== 'fr') assert.notEqual(v, t, l + ' : non traduit');
    }
  });
}

test('dictionnaires compilés (locales/en.js, es.js) : les titres balisés y sont (node scripts/i18n-build.cjs)', () => {
  for (const l of ['en', 'es']) {
    const js = read(`locales/${l}.js`);
    for (const t of REG) assert.ok(js.includes(JSON.stringify(t).slice(1, -1)) || js.includes(t), `${l}.js : ${t}`);
  }
});

test('OBKit.titre : la traduction garde son italique et ne laisse aucun astérisque', () => {
  for (const [l, d] of [['en', EN], ['es', ES]]) {
    const K = chargerKit({ lang: l, obT: s => d[s] || s });
    for (const t of REG) {
      const h = K.titre(t);
      assert.equal((h.match(/<em>/g) || []).length, 1, `${l} : ${h}`);
      assert.doesNotMatch(h, /\*/);
    }
  }
});

/* Repli sans Chrome : estimation prudente (Fraunces 700 ≈ 0,56 em par caractère). */
/* --ob-fs-hero à 390 px de large : min(clamp(2,25 x 16, 9,6vw, 2,75 x 16), 56) = 37,44 px. Chrome sans écran ne descend pas
   sous ~500 px de fenêtre : la taille est posée explicitement. */
const TAILLE = Math.min(Math.max(2.25 * 16, 0.096 * 390), 2.75 * 16, 56), COLONNE = 350;
function lignesEstimees(s) {
  const mots = s.replace(/\*/g, '').split(/\s+/); let lignes = 1, l = 0;
  for (const m of mots) { const w = (m.length + 1) * TAILLE * 0.56; if (l + w > COLONNE && l > 0) { lignes++; l = w; } else l += w; }
  return lignes;
}

test('tient en 2 lignes à 390 px, dans les trois langues (Chrome si présent, sinon estimation)', () => {
  const toutes = REG.flatMap(t => [t, EN[t], ES[t]]);
  let mesure = null;
  if (chromePath()) {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-titres-'));
    const f = path.join(dossier, 'titres.html');
    const url = rel => 'file://' + path.join(ROOT, rel).split(path.sep).map(encodeURIComponent).join('/');
    const K = chargerKit();
    fs.writeFileSync(f, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="stylesheet" href="${url('ob-type.css')}"><link rel="stylesheet" href="${url('activity-theme.css')}"><link rel="stylesheet" href="${url('ob-kit.css')}">
<style>body{margin:0}.t{width:${COLONNE}px;margin:0 0 12px}</style></head><body><div class="ob-hero ob-hero--plein" style="height:auto;min-height:0"><div>
${toutes.map(t => `<h1 class="ob-hero__titre t" style="display:block;-webkit-line-clamp:none;overflow:visible;font-size:${TAILLE}px">${K.titre(t)}</h1>`).join('\n')}
</div></div><pre id="r"></pre><script>document.fonts.ready.then(()=>{document.getElementById('r').textContent=JSON.stringify([...document.querySelectorAll('.t')].map(h=>{const lh=parseFloat(getComputedStyle(h).lineHeight);return Math.round(h.getBoundingClientRect().height/lh)}))})</script></body></html>`);
    try {
      const dom = domChrome('file://' + f.split(path.sep).map(encodeURIComponent).join('/'), { largeur: 500, hauteur: 900, budget: 5000 });
      const m = dom && /<pre id="r">([^<]+)<\/pre>/.exec(dom);
      if (m) mesure = JSON.parse(m[1]);
    } finally { fs.rmSync(dossier, { recursive: true, force: true }); }
  }
  const lignes = mesure || toutes.map(lignesEstimees);
  const trop = toutes.map((t, i) => [t, lignes[i]]).filter(([, n]) => n > 2).map(([t, n]) => `${t} (${n} lignes)`);
  assert.deepEqual(trop, []);
});
