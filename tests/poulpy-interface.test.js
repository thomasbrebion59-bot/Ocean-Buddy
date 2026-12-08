/* Feuille de discussion de Poulpy : accessibilité du balisage, styles aux jetons crème, chargement à la demande
   (rien de lourd au démarrage), fichiers pris par les paquets du site et de l’app, lexique des pays à jour. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = read('index.html'), css = read('poulpy-chat.css'), assistant = read('poulpy-assistant.js'), app = read('app.js');
const sheet = html.slice(html.indexOf('<div class="chat-sheet ob-chat" id="chatSheet">'), html.indexOf('<div class="quiz-modal" id="quizModal">'));

test('accessibilité : journal de discussion annoncé, boutons nommés, saisie étiquetée', () => {
  assert.match(sheet, /<div class="chat-msgs" id="chatMsgs" role="log" aria-live="polite" aria-relevant="additions" aria-label="Discussion avec Poulpy" tabindex="0"><\/div>/);
  assert.match(sheet, /<div class="chat-quick" id="chatQuick" role="group" aria-label="Suggestions de questions" hidden><\/div>/);
  assert.match(sheet, /<button type="button" class="poulpy-chat-reset" id="chatReset" aria-label="Nouvelle discussion" title="Nouvelle discussion">/);
  assert.match(sheet, /<button type="button" aria-label="Fermer la discussion" class="chat-close" onclick="closeChat\(\)">/);
  assert.match(sheet, /<input id="chatInput" type="text" aria-label="Message à Poulpy" placeholder="Une question, un voyage…" autocomplete="off" enterkeyhint="send" maxlength="500"/);
  assert.match(sheet, /<button type="button" aria-label="Envoyer le message" onclick="chatSendInput\(\)">/);
  /* Lot 0b (§ 7.14) : une ligne honnête sous le nom, plus de pastille « en ligne » ; bandeau hors ligne interne. */
  assert.match(sheet, /<div class="st" id="chatStatus">Je réponds avec ce que l’app sait<\/div>/);
  assert.match(sheet, /<p class="ob-chat__horsligne" id="chatHorsLigne">Hors ligne · réponses de base<\/p>/);
  /* Les pictogrammes sont décoratifs : le nom vient de l’étiquette du bouton. */
  for (const svg of sheet.match(/<svg[^>]*>/g)) assert.match(svg, /aria-hidden="true"/, svg);
  assert.doesNotMatch(sheet.replace(/<svg[\s\S]*?<\/svg>/g, ''), /[✕➤↺]/, 'plus de symbole écrit en guise d’icône');
  /* design.js donne à la feuille son rôle de dialogue, son nom et le focus sur la saisie à l’ouverture. */
  const design = read('design.js');
  assert.match(design, /chatSheet:'Discuter avec Poulpy'/); assert.match(design, /\(id==='chatSheet'\?\$\('#chatInput'\):items\[0\]\)\?\.focus\(\)/);
  /* Poulpy écrit : l’indicateur est du texte lisible, les cartes et les suggestions sont de vrais boutons. */
  assert.match(assistant, /el\('span', 'pc-typing', t\('Poulpy écrit…'\)\)/);
  assert.match(assistant, /const b = el\('button', 'pc-card'\); b\.type = 'button';/);
  /* Une carte se nomme par tout son contenu (lieu, niveau, saison, eau), précédé de son action, lue mais masquée :
     pas d’aria-label qui effacerait ces faits pour un lecteur d’écran. */
  assert.doesNotMatch(assistant, /b\.setAttribute\('aria-label'/);
  assert.match(assistant, /tx\.append\(el\('span', 'sr-only', t\('Ouvrir la fiche'\) \+ \(lang\(\) === 'fr' \? ' : ' : ': '\)\), el\('b', '', c\.title\), el\('small', '', c\.sub\)\);/);
  assert.match(read('design.css'), /\.sr-only\{position:absolute!important;width:1px;height:1px;/);
  /* « Poulpy écrit… » n’est pas annoncé à chaque tour : il est masqué aux lecteurs d’écran, et le journal est marqué occupé. */
  assert.match(assistant, /msgs\.setAttribute\('aria-busy', on \? 'true' : 'false'\);/);
  assert.match(assistant, /m\.id = 'typingMsg'; m\.setAttribute\('aria-hidden', 'true'\);/);
  /* Rouverte depuis un autre écran : Poulpy dit ce qu’il voit, sans relancer la discussion. */
  assert.match(assistant, /else if \(!wasOpen && brain\) next\(\(\) => \{ const seen = brain\.glance\(\); if \(seen\) show\(seen\); \}\);/);
  assert.match(assistant, /input\.focus\(\); \};/, 'le focus revient à la saisie après l’envoi');
});

test('styles : jetons crème seulement, textes lisibles, cibles d’au moins 42 px, mouvement réduit respecté', () => {
  assert.ok(css.startsWith('/* @creme-tokens */'));
  assert.match(html, /<link rel="stylesheet" href="poulpy-chat\.css\?v=[0-9a-f]{12}">/);
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(body, /#[0-9a-fA-F]{3,8}\b(?![^{}]*\{)|\brgba?\(|\bhsla?\(/, 'aucune couleur codée en dur');
  for (const m of body.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 12, 'texte sous 12 px : ' + m[0]);
  assert.match(body, /\.pc-act\{min-height:44px;/); assert.match(body, /\.chat-quick \.qchip\{flex:0 0 auto;min-height:42px;/);
  assert.match(body, /\.chat-close,\.ocean-v2 #chatSheet \.poulpy-chat-reset\{flex:0 0 44px;width:44px;height:44px;/);
  assert.match(body, /\.chat-input input\{[^}]*font-size:16px\}/, '16 px : pas de zoom d’iOS à la saisie');
  assert.match(body, /:focus-visible\{outline:3px solid var\(--t-acc\);outline-offset:2px\}/);
  assert.match(body, /@media\(prefers-reduced-motion:reduce\)\{\s*\.ocean-v2 #chatSheet \.pc-in,/);
  assert.match(body, /\.reduce-motion #chatSheet \.pc-in,/);
  /* Moins d’une seconde au total : « Poulpy écrit… » (300 ms), puis le dernier décalage (300 ms) et l’animation (240 ms). */
  const delay = /const pause = \(\) => \(reduced\(\) \? 0 : (\d+)\);/.exec(assistant), stagger = /p\.style\.animationDelay = Math\.min\(i \* (\d+), (\d+)\) \+ 'ms';/.exec(assistant), anim = /\.pc-in\{animation:pcIn \.(\d+)s /.exec(body);
  assert.ok(delay && stagger && anim, 'réglages de l’arrivée progressive');
  assert.ok(+delay[1] >= 200 && +delay[1] + +stagger[2] + +anim[1] * 10 < 1000, `total ${+delay[1] + +stagger[2] + +anim[1] * 10} ms`);
  assert.match(assistant, /if \(!reduced\(\)\) parts\.forEach\(/, 'rien de tout cela avec « Réduire les animations »');
});

test('démarrage : le moteur, les repères et le lexique ne sont chargés qu’à la première ouverture', () => {
  const scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  assert.ok(scripts.includes('poulpy-assistant.js'));
  for (const f of ['poulpy-brain.js', 'poulpy-knowledge.js', 'assets/data/poulpy-lexique.js']) assert.ok(!scripts.includes(f), f + ' ne doit pas être chargé avec la page');
  assert.ok(scripts.indexOf('poulpy-assistant.js') > scripts.indexOf('app.js') && scripts.indexOf('poulpy-assistant.js') > scripts.indexOf('design.js'));
  /* Le fichier de démarrage ne fait que déclarer : start() n’est appelé que par l’accueil et l’envoi d’une question. */
  assert.equal((assistant.match(/\bstart\(\)/g) || []).length, 4, 'sa déclaration, l’accueil, l’envoi d’une question, la fiche Urgence ouverte avant le moteur');
  assert.match(assistant, /if \(!seeded\) greet\(\);/);
  assert.doesNotMatch(assistant.replace(/\/\*[\s\S]*?\*\//g, ''), /fetch\(|XMLHttpRequest/);
  /* Les données viennent des chargeurs de l’app : normales du climat (fiche), cultures et guide (page d’un pays), carnet (fiche). */
  assert.match(assistant, /lite: \(\) => \(window\.OceanSpotData \? OceanSpotData\.load\('lite'\)/);
  assert.match(assistant, /climate: \(\) => \(window\.OceanSpotData \? OceanSpotData\.load\('climate'\)/);
  assert.match(assistant, /OceanCultures\.ensure\(\)/); assert.match(assistant, /budget: \(\) => \(window\.OceanSpotGuide \? OceanSpotGuide\.load\(\)/);
  /* Une donnée lente ne bloque pas la réponse plus de 2,5 s. */
  assert.match(assistant, /Promise\.race\(\[load\(needs\), wait\(needs\.length \? 2500 : 0\)\]\)/);
  /* app.js ne garde que l’ouverture et la fermeture : plus d’ancienne réponse préécrite. */
  assert.doesNotMatch(app, /function poulpyReply|function smartReply|const QUICK=|const SECU=\[|function renderQuick/);
  assert.match(app, /function openChat\(\)\{\n  document\.getElementById\('chatSheet'\)\.classList\.add\('open'\);/);
  assert.match(app, /function setChatStatus\(\)\{\}\nfunction chatSend\(\)\{\}\nfunction chatSendInput\(\)\{\}/);
});

test('paquets : les fichiers chargés à la demande partent avec le site et avec l’app, et leur adresse change avec eux', () => {
  for (const f of ['scripts/build-static.cjs', 'scripts/build-mobile.cjs']) assert.match(read(f), /'cultures-model\.js','cultures\.js','poulpy-brain\.js','poulpy-knowledge\.js'\]/, f);
  assert.match(read('scripts/version-assets.py'), /poulpy_files = \[root \/ 'poulpy-brain\.js', root \/ 'poulpy-knowledge\.js', root \/ 'assets' \/ 'data' \/ 'poulpy-lexique\.js'\]/);
  assert.match(assistant, /s\.src = src \+ '\?v=' \+ POULPY_V;/);
  /* Les trois fichiers sont des scripts locaux, sans dépendance. */
  for (const f of ['poulpy-brain.js', 'poulpy-knowledge.js']) { const code = read(f); assert.doesNotMatch(code, /\brequire\(|\bimport\s/); assert.match(code, /typeof module === 'object' && module\.exports/); }
});

test('lexique des pays : généré depuis les cultures, à jour, 118 pays en trois langues', () => {
  const { build } = require('../scripts/build-poulpy.cjs');
  assert.equal(read('assets/data/poulpy-lexique.js'), build(), 'relancer node scripts/build-poulpy.cjs');
  const ctx = { window: {} }; require('node:vm').runInNewContext(read('assets/data/poulpy-lexique.js'), ctx);
  const names = ctx.window.POULPY_LEXIQUE.countries, catalog = new Set(JSON.parse(read('data/catalog.json')).map(s => s.country));
  assert.deepEqual(Object.keys(names).sort(), [...catalog].sort());
  assert.deepEqual([...names['Espagne']], ['Spain', 'España']); assert.deepEqual([...names['États-Unis']], ['United States', 'Estados Unidos']);
});
