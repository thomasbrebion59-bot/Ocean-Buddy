/* Règles de texte (réutilisable) : les textes des fichiers listés et leurs traductions anglaise et espagnole.
   Tutoiement, aucune mention d’IA, ni tiret long, ni point médian, ni flèche décorative, ni sur-titre en capitales ;
   chaque texte a sa clé dans locales/source/fr.json et ses traductions. Pour une nouvelle fonction, ajouter ses fichiers. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* Avis et Parle-nous (plan « Avis et communauté », 2 déc. 2026). */
const FILES = ['avis.js', 'avis-model.js', 'social-links.js', 'nouveautes.js', 'demandes.js', 'community.js'];
const src = JSON.parse(read('locales/source/fr.json'));
const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));
/* Clés extraites de ces fichiers : textes du dictionnaire qui y figurent mot pour mot (gabarits : partie fixe). */
function keysOf(files) {
  const code = files.map(f => read(f).replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  const fixed = k => k.split(/\{\d+\}/).map(p => p.trim()).sort((a, b) => b.length - a.length)[0];
  return src.filter(k => /[A-Za-zÀ-ÿ]{2}/.test(k) && fixed(k).length >= 6 && code.includes(fixed(k)));
}
const OWN = keysOf(FILES);
const EXTRA = ['Parle-nous', 'Donne ton avis', 'Instagram', 'Donner mon avis', 'Noter sur l’App Store', 'Ocean Buddy a bien grandi.',
  'Une idée, un bug, un coup de cœur ? Dis-le-nous, on lit tout.', 'Les nouveautés arrivent aussi sur Instagram :', 'Suis Ocean Buddy sur Instagram',
  'Les nouveautés, les prochains spots et les coulisses. Tu peux aussi nous y écrire en message privé.', 'Instagram :', 'Ocean Buddy sur l’App Store',
  /* support.html, section « Donner ton avis » (à la place de l’ancienne communauté), et privacy.html, « Compte et sauvegarde ». */
  'Donner ton avis', 'Dans l’app ou sur le site, ouvre Profil, puis Donne ton avis, ou l’écran Parle-nous. C’est facultatif et sans compte. Thomas lit chaque message. Si tu laisses ton e-mail, il te répond dans la semaine.',
  'Ce qui part avec ton avis est expliqué dans', 'Confidentialité, Tes avis',
  'Le compte est gratuit et facultatif. Sans compte, l’application reste entièrement utilisable et tes données restent sur ton appareil, sauf ce que tu choisis d’envoyer (voir « Tes avis »). Le compte est réservé aux personnes de 15 ans et plus : tu le confirmes en cochant une case avant d’activer la sauvegarde. Il est proposé sur le site oceanbuddy.app et dans les versions de l’application iPhone qui l’incluent, à la première ouverture puis dans les Réglages ; tu peux toujours choisir « Plus tard ».'];
const ALL = [...new Set([...OWN, ...EXTRA])];

const RULES = [
  [/\bIA\b|intelligence artificielle/i, 'mention de l’IA'],
  [/—/, 'tiret long'],
  [/·/, 'point médian'],
  [/[→←↗↘↖↙➜➔➝⟶▶►]/, 'flèche décorative'],
  [/^(?=.*[A-ZÀ-Ý]{2})[^a-zà-ÿ]*$/, 'sur-titre en capitales']
];

test('textes relevés : assez nombreux pour que le test ait un sens', () => {
  assert.ok(OWN.length >= 60, 'clés relevées : ' + OWN.length);
  for (const k of ['Ton avis sur Ocean Buddy', 'Merci !', 'Une question rapide', 'Ocean Buddy grandit avec toi', 'Une info fausse ou qui manque sur ce spot ?'])
    assert.ok(OWN.includes(k), k);
});

test('chaque texte a sa clé et ses traductions anglaise et espagnole', () => {
  for (const k of ALL) {
    assert.ok(src.includes(k), 'clé absente : ' + k);
    assert.ok(typeof en[k] === 'string' && en[k].trim(), 'anglais manquant : ' + k);
    assert.ok(typeof es[k] === 'string' && es[k].trim(), 'espagnol manquant : ' + k);
  }
});

test('ni IA, ni tiret long, ni point médian, ni flèche, ni capitales ; tutoiement dans les trois langues', () => {
  for (const k of ALL) for (const [lang, text] of [['fr', k], ['en', en[k]], ['es', es[k]]]) {
    for (const [re, why] of RULES) assert.doesNotMatch(text, re, `${why} (${lang}) : ${text}`);
    if (lang === 'en') assert.doesNotMatch(text, /\bAI\b/, `mention de l’IA (en) : ${text}`);
  }
  for (const k of ALL) {
    assert.doesNotMatch(k, /\bvous\b|\bvotre\b|\bvos\b/i, 'tutoiement : ' + k);
    assert.doesNotMatch(es[k], /\busted(es)?\b|\bsu opinión\b/i, 'tuteo : ' + es[k]);
  }
});

test('mêmes règles dans les textes en dur de index.html et support.html ajoutés pour l’avis', () => {
  const html = read('index.html'), support = read('support.html');
  const blocks = [html.slice(html.indexOf('id="pvAvis"'), html.indexOf('id="pvHelp"')), html.slice(html.indexOf('class="set-links"'), html.indexOf('</section>', html.indexOf('class="set-links"'))),
    support.slice(support.indexOf('<section id="instagram">'), support.indexOf('</section>', support.indexOf('<section id="instagram">'))),
    support.slice(support.indexOf('<section id="avis">'), support.indexOf('</section>', support.indexOf('<section id="avis">')))];
  assert.ok(support.includes('<section id="avis">'), 'section « Donner ton avis » de support.html');
  for (const b of blocks) for (const part of b.replace(/<svg[\s\S]*?<\/svg>/g, '').split(/<[^>]*>/)) {
    const t = part.trim(); if (!t) continue;
    for (const [re, why] of RULES) assert.doesNotMatch(t, re, `${why} : ${t}`);
  }
});

test('support.html : plus de description de l’ancienne communauté, ni de lien vers ses règles ; renvoi vers « Tes avis »', () => {
  const support = read('support.html'), privacy = read('privacy.html');
  assert.doesNotMatch(support, /community-rules\.html|Communauté et signalements|validation humaine|masquer un auteur/);
  assert.match(support, /<section id="avis"><h2>Donner ton avis<\/h2>/);
  assert.match(support, /<a href="privacy\.html#avis">Confidentialité, Tes avis<\/a>/);
  assert.match(privacy, /<section id="avis"><h2>Tes avis<\/h2>/, 'ancre visée par support.html');
  /* privacy.html ne se contredit plus : sans compte, un avis peut quand même partir. */
  assert.doesNotMatch(privacy, /reste entièrement utilisable et rien ne quitte ton appareil/);
  assert.match(privacy, /sauf ce que tu choisis d’envoyer \(voir « Tes avis »\)/);
});
