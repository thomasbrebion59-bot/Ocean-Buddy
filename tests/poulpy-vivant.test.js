/* Poulpy vivant, scènes d'états et décor d'onboarding (DIRECTION.md § 6.3, § 4.11, § 7.10).
   Les fichiers livrés existent ; pas de boucle pour « pointe » (image fixe) ; aucune vidéo avec « réduire les
   animations » ; l'onboarding n'a aucun emoji et propose « Passer » et « Commencer ». */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read, chargerKit } = require('./ob-kit-outils.cjs');

const ROOT = path.join(__dirname, '..');
const existe = f => fs.existsSync(path.join(ROOT, f));
const poids = f => fs.statSync(path.join(ROOT, f)).size;
const POSES = ['salut', 'content', 'pointe', 'reflechit', 'carte', 'raconte', 'inquiet', 'endormi'];
const BOUCLES = ['salut', 'content', 'reflechit', 'carte', 'raconte', 'inquiet', 'endormi'];

test('fichiers : poses, boucles (400 Ko au plus), scènes d’états et décors d’onboarding', () => {
  for (const p of POSES) assert.ok(existe(`assets/poulpy/poses/${p}.webp`), 'pose ' + p);
  for (const b of BOUCLES) for (const ext of ['mov', 'webm']) {
    const f = `assets/poulpy/boucles/${b}.${ext}`;
    assert.ok(existe(f), f);
    assert.ok(poids(f) <= 400 * 1024, f + ' : ' + poids(f) + ' octets');
  }
  for (const e of ['vide-voyages', 'vide-tribu', 'hors-ligne', 'erreur', 'rien-trouve']) assert.ok(existe(`assets/etats/${e}.webp`), 'état ' + e);
  const ECRANS = { 'ecran0-ocean-appelle': ['scene', 'fond', 'avant'], 'ecran1-activite': ['scene', 'fond', 'avant'],
    'ecran2-niveau': ['scene', 'fond', 'avant'], 'ecran3-plonger': ['scene', 'fond', 'milieu', 'avant'] };
  for (const [n, couches] of Object.entries(ECRANS)) for (const c of couches) assert.ok(existe(`assets/onboarding/${n}-${c}.webp`), n + ' ' + c);
  /* Chaque fichier que le code d'onboarding demande existe. */
  const onb = read('onboarding.js');
  for (const m of onb.matchAll(/\['(ecran\d-[a-z-]+)',\[([^\]]+)\]\]/g)) {
    for (const c of ['scene', ...m[2].match(/[a-z]+/g)]) assert.ok(existe(`assets/onboarding/${m[1]}-${c}.webp`), m[1] + '-' + c);
  }
});

test('aucune boucle pour « pointe » : ni fichier, ni vidéo, ni variante -v1/-v2/-v3', () => {
  const l = fs.readdirSync(path.join(ROOT, 'assets/poulpy/boucles'));
  assert.deepEqual(l.filter(f => /^pointe\b/.test(f) || /-v\d\./.test(f)), []);
  assert.deepEqual(l.filter(f => !/\.(mov|webm)$/.test(f)), []);
  const K = chargerKit();
  assert.ok(!K.POULPY_BOUCLES.includes('pointe'));
  const h = K.poulpyVivant('pointe', { taille: 96 });
  assert.doesNotMatch(h, /<video/);
  assert.match(h, /^<img [^>]*src="assets\/poulpy\/poses\/pointe\.webp"/);
});

test('boucle : vidéo muette, en ligne, en boucle, sans préchargement, .mov HEVC puis .webm, affiche de la pose, taille fixe', () => {
  const K = chargerKit();
  const h = K.poulpyVivant('content', { taille: 56 });
  assert.match(h, /^<video /);
  for (const a of [' muted', ' playsinline', ' loop', 'preload="none"', 'poster="assets/poulpy/poses/content.webp"', 'width="56"', 'height="56"', 'width:56px;height:56px'])
    assert.ok(h.includes(a), a);
  const mov = h.indexOf('boucles/content.mov'), webm = h.indexOf('boucles/content.webm');
  assert.ok(mov > 0 && webm > mov, 'la source .mov vient avant la .webm');
  assert.match(h, /type='video\/quicktime; codecs="hvc1"'/);
  /* Une pose inconnue retombe sur salut, jamais sur un fichier absent. */
  assert.match(K.poulpyVivant('n-existe-pas'), /poses\/salut\.webp/);
});

test('« réduire les animations » : l’image fixe seulement, jamais de vidéo (réglage de l’app ou du système)', () => {
  const corps = on => ({ body: { classList: { contains: c => on && c === 'reduce-motion' } } });
  const Kapp = chargerKit({ document: corps(true) });
  const Ksys = chargerKit({ document: corps(false), fenetre: { matchMedia: q => ({ matches: /reduce/.test(q) }) } });
  for (const K of [Kapp, Ksys]) {
    for (const p of POSES) assert.doesNotMatch(K.poulpyVivant(p, { taille: 96 }), /<video|<source/, p);
    const v = K.vide({ scene: 'hors-ligne', titre: 'Hors ligne', phrase: 'Tes spots enregistrés restent là.' });
    assert.doesNotMatch(v, /<video/); assert.match(v, /poses\/endormi\.webp/);
  }
});

test('états : la bonne pose de Poulpy par scène, la scène livrée', () => {
  const K = chargerKit();
  const attendu = { 'hors-ligne': 'endormi', erreur: 'inquiet', 'rien-trouve': 'reflechit', 'vide-voyages': 'carte', 'vide-tribu': 'raconte' };
  for (const [scene, pose] of Object.entries(attendu)) {
    const v = K.vide({ scene, titre: 'Titre', phrase: 'Phrase.' });
    assert.match(v, new RegExp(`data-pose="${pose}"`), scene);
    assert.match(v, new RegExp(`src="assets/etats/${scene}\\.webp"`), scene);
    assert.equal((v.match(/data-ob-poulpy-present/g) || []).length, 1, scene + ' : un seul Poulpy');
  }
});

test('onboarding : aucun emoji, « Passer » sur chaque écran, « Commencer » à la fin', () => {
  const html = read('index.html');
  /* onb--decor dans le balisage : la mise en page finale dès le premier rendu (relecture : CLS 0,13 après le rideau
     quand la classe arrivait par onboarding.js). */
  const a = html.indexOf('<div class="onb onb--decor ob-immersion" id="onb">'), b = html.indexOf('<!-- lot:H fin -->', a);
  assert.ok(a > 0 && b > a, 'classes du décor posées dans index.html');
  const onb = html.slice(a, b);
  assert.doesNotMatch(onb, /\p{Extended_Pictographic}/u, 'emoji dans l’onboarding');
  /* Ni dans les messages du parcours (relecture : toast « Choisis une activité 🐙 »). */
  const parcours = read('onboarding.js').slice(0, read('onboarding.js').indexOf('function skipOnb'));
  for (const t of ['Choisis une activité', 'Choisis ton niveau']) assert.match(parcours, new RegExp(`toast\\('${t}'\\)`), t);
  assert.match(onb, /<button type="button" class="onb-passer" id="onbPasser" onclick="skipOnb\(\)">Passer<\/button>/);
  /* « Passer » est hors des écrans : un seul bouton, visible quel que soit l'écran (position fixe). */
  assert.equal(onb.split('onb-passer').length - 1, 1);
  assert.ok(onb.indexOf('onb-passer') < onb.indexOf('class="onb-step'));
  const dernier = onb.slice(onb.indexOf('data-step="3"'));
  assert.match(dernier, /<button class="onb-btn" onclick="finishOnb\(\)">Commencer<\/button>/);
  /* « Passer » choisit tous les sports et le niveau intermédiaire. */
  assert.match(read('onboarding.js'), /function skipOnb\(\)\{if\(!chosenSport\)chosenSport='all';if\(!chosenLevel\)chosenLevel='intermediaire';finishOnb\(\);\}/);
  /* Parallaxe bornée et coupée avec « réduire les animations ». */
  const js = read('onboarding.js');
  assert.match(js, /const AVANT=12,MILIEU=4;/);
  assert.match(js, /onb-decor--fixe/);
  assert.match(js, /requestPermission!=='function'/, 'aucune demande d’accès aux capteurs');
});
