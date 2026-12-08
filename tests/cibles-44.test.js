/* Cibles tactiles (DIRECTION.md § 4, critère 27) : c'est l'élément cliquable lui-même qui mesure au moins 44 x 44 px
   (--ob-cible), le visuel plus petit étant centré dedans ; deux cibles voisines ne se chevauchent pas.
   1. Sans navigateur : chaque button, a et [role=button] rendu par le kit reçoit d'ob-kit.css une largeur et une hauteur
      minimales d'au moins 44 px.
   2. Dans Chrome (s'il est présent) : la planche docs/maquettes/kit.html, feuille et toast ouverts, mesure la boîte réelle
      de chaque cible, en texte normal puis agrandi. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, chargerKit, arbre, tous, chromePath, domChrome, urlFichier } = require('./ob-kit-outils.cjs');

const K = chargerKit({ maintenant: Date.UTC(2026, 11, 8, 8) });
const SRC = { fournisseur: 'Open-Meteo', date: Date.UTC(2026, 11, 8, 7, 40) };

/* Tout ce que le kit rend de cliquable. */
const RENDUS = [
  K.hero({ taille: 'fiche', images: ['a.webp'], lieu: 'Uluwatu', retour: true, credit: 'Photo', actions: [{ glyphe: 'partage', label: 'Partager' }, { picto: 'actions/coeur', label: 'Enregistrer' }],
    titre: 'Uluwatu', faits: [{ libelle: 'Houle', valeur: 1, unite: 'm' }], source: SRC, action: { genre: 'principal', texte: 'Go' } }),
  K.carteImg({ titre: 'Uluwatu', images: ['a.webp'], lieu: 'Uluwatu', donnee: { valeur: 27, unite: '°C', source: SRC } }),
  K.carteImg({ format: 'cine', titre: 'Film', images: ['a.webp'], scene: true, sansCoeur: true, label: 'Film' }),
  K.rangee({ titre: 'Rangée', toutVoir: {}, cartes: [{ titre: 'x', images: ['a.webp'], lieu: 'x' }] }),
  ...['principal', 'lecture', 'clair', 'secondaire', 'texte', 'danger'].map(g => K.btn({ genre: g, texte: 'Texte', photos: ['a.webp'] })),
  K.btn({ genre: 'rond', glyphe: 'menu', label: 'Menu' }), K.btn({ genre: 'rond', picto: 'actions/coeur', label: 'Cœur' }), K.btn({ genre: 'principal', texte: 'x', etat: 'desactive', raison: 'y' }),
  K.btn({ genre: 'texte', texte: 'Lien', href: '#x' }),
  K.pastille({ genre: 'filtre', texte: 'Surf', picto: 'sports/surf' }), K.pastille({ genre: 'filtre', texte: 'Eau chaude' }), K.pastille({ genre: 'retirable', texte: 'Indonésie' }),
  K.medalLib('sports/surf', { libelle: 'Surf', action: true }), K.mention({ credit: 'Photo : X' }), K.erreur({}), K.vide({ titre: 'x', action: { texte: 'y' } }), K.carteFin()
].join('');

/* Règles d'ob-kit.css : sélecteur → déclarations (hors états :active, :hover…). */
function regles(css) {
  const out = [];
  const net = css.replace(/\/\*[\s\S]*?\*\//g, ' ');
  for (const m of net.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const decl = {};
    for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i > 0) decl[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
    for (const sel of m[1].split(',')) out.push({ sel: sel.trim(), decl });
  }
  return out;
}
function px(v) {
  if (!v) return null;
  if (/^var\(--ob-cible\)$/.test(v)) return 44;
  if (/^100%$/.test(v)) return Infinity;
  const n = /^(\d+(?:\.\d+)?)px$/.exec(v);
  return n ? +n[1] : null;
}
/* Le dernier composé du sélecteur s'applique-t-il à cet élément ? (tag, classes ; pas de pseudo-classe d'état) */
function vise(sel, el) {
  if (/:(active|hover|focus|disabled|has|not)/.test(sel) || /\[/.test(sel.split(/[\s>+~]+/).pop())) return false;
  const dernier = sel.split(/[\s>+~]+/).pop();
  const m = /^([a-z]+)?((?:\.[\w-]+)+)$/.exec(dernier);
  if (!m) return false;
  if (m[1] && m[1] !== el.tag) return false;
  return m[2].split('.').filter(Boolean).every(c => el.classes.includes(c));
}

test('chaque cible du kit reçoit au moins 44 x 44 px d’ob-kit.css (élément cliquable lui-même, pas une zone invisible)', () => {
  const R = regles(read('ob-kit.css'));
  const cibles = tous(arbre(RENDUS), e => e.tag === 'button' || (e.tag === 'a' && 'href' in e.attrs) || e.attrs.role === 'button');
  assert.ok(cibles.length >= 25, 'cibles relevées : ' + cibles.length);
  const fautes = [];
  for (const el of cibles) {
    let w = null, h = null;
    for (const r of R) if (vise(r.sel, el)) {
      const d = r.decl;
      /* Lien étiré (inset:0 en absolu) : il couvre toute la carte, qui mesure bien plus de 44 px. */
      if (d.position === 'absolute' && d.inset === '0') { w = h = Infinity; continue; }
      for (const k of ['min-width', 'width']) if (px(d[k]) != null) w = Math.max(w ?? 0, px(d[k]));
      for (const k of ['min-height', 'height']) if (px(d[k]) != null) h = Math.max(h ?? 0, px(d[k]));
    }
    if (!(w >= 44 && h >= 44)) fautes.push(`<${el.tag} class="${el.classes.join(' ')}"> : ${w ?? '?'} x ${h ?? '?'}`);
  }
  assert.deepEqual(fautes, []);
});

test('aucune zone invisible agrandie (::after{inset:-8px}) : abandonnée par le § 4', () => {
  assert.doesNotMatch(read('ob-kit.css'), /\.(?:ob-btn|ob-pastille|ob-medal|ob-carte-img__coeur|ob-mention|ob-rangee__tout|ob-carte-fin)[\w-]*::(?:after|before)\{[^}]*inset:\s*-/);
});

function mesures(params) {
  const dom = domChrome(urlFichier('docs/maquettes/kit.html') + '?fige=1&mesure=1&feuille=1&toast=1' + params, { largeur: 500, hauteur: 900, budget: 12000 });
  if (!dom) return null;
  const m = /<pre id="ob-mesures"[^>]*>([\s\S]*?)<\/pre>/.exec(dom);
  if (!m || !m[1].trim()) return null;
  return JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
}

test('Chrome : sur la planche du kit, aucune cible sous 44 px et aucun chevauchement (texte normal)', { skip: !chromePath() && 'Chrome absent' }, () => {
  const r = mesures('');
  assert.ok(r, 'mesure introuvable dans la planche');
  assert.ok(r.cibles >= 40, 'cibles mesurées : ' + r.cibles);
  assert.deepEqual(r.petites, []);
  assert.deepEqual(r.chevauchements, []);
});

test('Chrome : idem en texte agrandi (137,5 %)', { skip: !chromePath() && 'Chrome absent' }, () => {
  const r = mesures('&grand=1');
  assert.ok(r, 'mesure introuvable dans la planche');
  assert.equal(r.grand, true);
  assert.deepEqual(r.petites, []);
  assert.deepEqual(r.chevauchements, []);
});
