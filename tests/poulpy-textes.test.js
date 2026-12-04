/* Textes de Poulpy : règles du fondateur et traductions.
   - Chaque phrase écrite dans poulpy-brain.js, poulpy-knowledge.js et poulpy-assistant.js a sa clé dans
     locales/source/fr.json et sa traduction à la main en anglais et en espagnol, avec les mêmes {0}, {1}… et le même gras.
   - Tutoiement, ton d’ami ; aucune mention d’IA ; ni tiret long, ni point médian, ni flèche décorative, ni sur-titre en
     capitales, ni émoji.
   - La phrase de confidentialité reste : Poulpy répond sur l’appareil, les messages ne partent nulle part.
   - Aucune réponse, dans aucune des trois langues, ne garde un morceau de phrase non traduit. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const read = H.read;
const src = new Set(JSON.parse(read('locales/source/fr.json')));
const en = JSON.parse(read('locales/translations/en.json')), es = JSON.parse(read('locales/translations/es.json'));

/* Chaînes entre apostrophes des trois fichiers qui sont des clés du dictionnaire : les textes que Poulpy affiche. */
function literals(file) {
  const code = read(file).replace(/\/\*[\s\S]*?\*\//g, ''), out = [];
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) { const k = m[1].replace(/\\'/g, "'"); if (src.has(k) && /[A-Za-zÀ-ÿ]{2}/.test(k)) out.push(k); }
  return out;
}
const HTML = ['Le guide d’Ocean Buddy', 'Nouvelle discussion', 'Fermer la discussion', 'Discussion avec Poulpy', 'Suggestions de questions', 'Message à Poulpy', 'Une question, un voyage…', 'Envoyer le message',
  'Poulpy répond sur ton appareil, à partir des fiches d’Ocean Buddy. Tes messages ne sont envoyés nulle part.'];
const KEYS = [...new Set([...literals('poulpy-brain.js'), ...literals('poulpy-knowledge.js'), ...literals('poulpy-assistant.js'), ...HTML])];
/* Libellés repris tels quels du reste de l’app (sports, niveaux, onglets) : traduits ailleurs, hors des règles de phrase. */
const OWN = KEYS.filter(k => /\s/.test(k) || /[.!?…:]/.test(k));

const RULES = [
  [/\bIA\b|\bAI\b|\bGPT\b|\bLLM\b/, 'mention de l’IA'],
  [/intelligence artificielle|artificial intelligence|inteligencia artificial|mod[eè]le de langage|language model/i, 'mention de l’IA'],
  [/(?<![\p{L}])(chatbot|bot|robot)(?![\p{L}])/iu, 'mention de l’IA'],
  [/[—–]/, 'tiret long'],
  [/·/, 'point médian'],
  [/[←-⇿➔➜➤⟶▶►]/, 'flèche décorative'],
  [/^(?=.*[A-ZÀ-Ý]{2})[^a-zà-ÿ]*$/, 'sur-titre en capitales'],
  [/\p{Extended_Pictographic}/u, 'émoji']
];

test('textes relevés : assez nombreux pour que le test ait un sens', () => {
  assert.ok(KEYS.length >= 290, 'clés relevées : ' + KEYS.length);
  assert.ok(OWN.length >= 260, 'phrases de Poulpy : ' + OWN.length);
  for (const k of ['Dis-m’en plus', 'Poulpy écrit…', 'Je ne donne pas de conseil médical. Sors de l’eau, préviens les sauveteurs, et appelle les secours ou vois un médecin sans attendre.',
    'Les conditions réelles et les consignes locales priment toujours.', '*{0}* : en cas d’urgence, appelle le *{1}*.', 'Là, je sèche. Je connais les spots, les saisons, la sécurité, les pays et tes voyages.'])
    assert.ok(KEYS.includes(k), k);
});

test('chaque texte a sa clé et sa traduction en anglais et en espagnol, mêmes valeurs et même gras', () => {
  const marks = s => [(s.match(/\{\d\}/g) || []).sort().join(), (s.match(/\*/g) || []).length].join('|');
  for (const k of KEYS) {
    assert.ok(src.has(k), 'clé absente : ' + k);
    for (const [lang, d] of [['en', en], ['es', es]]) {
      assert.ok(typeof d[k] === 'string' && d[k].trim(), lang + ' manquant : ' + k);
      assert.equal(marks(d[k]), marks(k), lang + ' : {n} ou *gras* différents pour « ' + k + ' »');
    }
  }
  /* Une phrase n’est pas laissée en français dans une autre langue (les noms propres et les sigles mis à part). */
  const same = OWN.filter(k => (en[k] === k || es[k] === k) && k.split(' ').length >= 3);
  assert.deepEqual(same, []);
  /* Tout le dictionnaire reste complet : aucune clé de l’app sans traduction. */
  for (const [lang, d] of [['en', en], ['es', es]]) assert.deepEqual([...src].filter(k => !(typeof d[k] === 'string' && d[k].trim())), [], lang);
  /* Les dictionnaires compilés portent ces traductions (node scripts/i18n-build.cjs). */
  for (const lang of ['en', 'es']) { const t = H.translator(lang); for (const k of OWN.slice(0, 40)) assert.equal(t(k), (lang === 'en' ? en : es)[k], lang + ' compilé : ' + k); }
});

test('règles de texte, dans les trois langues : ni IA, ni tiret long, ni point médian, ni flèche, ni capitales, ni émoji ; tutoiement', () => {
  for (const k of OWN) for (const [lang, text] of [['fr', k], ['en', en[k]], ['es', es[k]]]) for (const [re, why] of RULES) assert.doesNotMatch(text, re, `${why} (${lang}) : ${text}`);
  for (const k of OWN) {
    assert.doesNotMatch(k, /\bvous\b|\bvotre\b|\bvos\b|\bveuillez\b/i, 'tutoiement : ' + k);
    assert.doesNotMatch(es[k], /\busted(es)?\b|\bsu (cuenta|dispositivo|viaje|nivel)\b/i, 'tuteo : ' + es[k]);
  }
  /* Phrases courtes : aucune phrase de Poulpy au-delà de 200 caractères (une idée par phrase). */
  for (const k of OWN) for (const s of k.split(/(?<=[.!?])\s+/)) assert.ok(s.length <= 200, 'phrase trop longue : ' + s);
  /* Poulpy se présente comme « le guide d’Ocean Buddy ». */
  assert.ok(OWN.some(k => /Je suis Poulpy, le guide d’Ocean Buddy\./.test(k)));
  assert.match(en['Le guide d’Ocean Buddy'], /^The Ocean Buddy guide$/); assert.match(es['Le guide d’Ocean Buddy'], /^El guía de Ocean Buddy$/);
});

test('confidentialité : la phrase reste sous la discussion, et Poulpy la redit quand on lui demande', () => {
  const html = read('index.html'), k = 'Poulpy répond sur ton appareil, à partir des fiches d’Ocean Buddy. Tes messages ne sont envoyés nulle part.';
  assert.ok(html.includes('<p class="poulpy-chat-privacy">' + k + '</p>'));
  assert.match(en[k], /on your device/); assert.match(en[k], /not sent anywhere/);
  assert.match(es[k], /en tu dispositivo/); assert.match(es[k], /no se envían a ningún sitio/);
  for (const [lang, q, re] of [['fr', 'tu gardes mes messages ?', /Tes messages ne sont envoyés nulle part/], ['en', 'do you store my messages?', /Your messages are not sent anywhere/], ['es', '¿guardas mis mensajes?', /Tus mensajes no se envían a ningún sitio/]])
    assert.match(H.plain(H.makeGuide({ lang }).reply(q)), re);
  for (const [lang, q, re] of [['fr', 'tu es une IA ?', /Je suis Poulpy, le guide d’Ocean Buddy/], ['en', 'are you an AI?', /I am Poulpy, the Ocean Buddy guide/], ['es', '¿eres una IA?', /Soy Poulpy, el guía de Ocean Buddy/]]) {
    const a = H.plain(H.makeGuide({ lang }).reply(q));
    assert.match(a, re); assert.doesNotMatch(a, /\bIA\b|\bAI\b/, 'aucune mention d’IA dans la réponse : ' + a); assert.doesNotMatch(a, /intelligen|artificial|robot|mod[eè]le|model/i, 'aucune mention d’IA dans la réponse : ' + a);
  }
});

test('aucune réponse ne garde du français en anglais ou en espagnol, ni ne parle d’IA', () => {
  const questions = {
    en: ['Where can I surf in March as a beginner?', 'what about Asia?', 'more ideas', 'When to go to Hossegor?', 'and in August?', 'is it safe?', 'what to pack?', 'today’s conditions at Lacanau', 'tides at Mundaka',
      'emergency number in France', 'I got stung by a jellyfish', 'what currency do they use in Japan', 'how do you say thank you in Japan', 'a dish to taste in Japan', 'Indonesia', 'Uluwatu', 'tell me more',
      'Pipeline or Teahupoo?', 'what is the budget for Bali?', 'help me plan a trip to Portugal', 'where to see turtles?', 'wildlife at Hanauma Bay', 'what is a rip current?', 'how do I add a favourite?', 'who are you?',
      'what is the capital of Spain?', 'tell me a joke', 'wingfoil', 'hello', 'thanks', 'my progress'],
    es: ['¿Dónde hacer surf en marzo para principiantes?', '¿y en Asia?', 'más ideas', '¿Cuándo ir a Hossegor?', '¿y en agosto?', '¿es peligroso?', '¿qué llevar?', 'condiciones de hoy en Lacanau', 'mareas en Mundaka',
      'número de emergencia en Francia', 'me ha picado una medusa', 'qué moneda usan en Japón', 'cómo se dice gracias en Japón', 'un plato típico de Japón', 'Indonesia', 'Uluwatu', 'cuéntame más',
      '¿Pipeline o Teahupoo?', '¿qué presupuesto para Bali?', 'quiero preparar un viaje a Portugal', '¿dónde ver tortugas?', 'fauna en Hanauma Bay', '¿qué es una corriente de resaca?', '¿cómo añado un favorito?', '¿quién eres?',
      '¿cuál es la capital de España?', 'cuéntame un chiste', 'wingfoil', 'hola', 'gracias', 'mi progreso']
  };
  /* Mots qui n’existent qu’en français (hors noms propres des données). */
  const french = /\b(les|des|est|une|pour|avec|dans|sur|pas|que|qui|ton|tes|mes|voilà|où|très|aussi|nuit|jours?|mois|eau|vent|houle)\b/i;
  for (const lang of ['en', 'es']) {
    const g = H.makeGuide({ lang, now: new Date(2026, 11, 3), user: { level: 'debutant', xp: 40 } });
    let a = g.greet();
    for (const q of [null, ...questions[lang]]) {
      if (q) a = g.reply(q);
      /* On regarde les phrases de Poulpy (texte, notes, libellés), pas les textes des fiches ni les noms de lieux. */
      const own = [...a.text.map(H.strip), ...a.after.map(H.strip), a.note, ...a.actions.map(x => x.label), ...a.chips.map(x => x.label)].join(' \n ')
        .replace(/[«“][^»”]*[»”]/g, ' ');
      assert.doesNotMatch(own, /\bIA\b|\bAI\b/, lang + ' « ' + q + ' »'); assert.doesNotMatch(own, /artificial|intelligen/i, lang + ' « ' + q + ' »');
      if (lang === 'en') { const m = french.exec(own.replace(/\b(Pipeline|Teahupo'?o|Hossegor|Lacanau[^,.:]*|Mundaka|Uluwatu|Hanauma[^,.:]*|[A-Z][\p{L}'’-]+)\b/gu, ' ')); assert.ok(!m, `en « ${q} » : « ${m && m[0]} » dans « ${own.slice(0, 300)} »`); }
      assert.doesNotMatch(own, /\{\d\}|\*/, lang + ' « ' + q + ' » : gabarit non rempli');
    }
  }
});
