/* Repères généraux et aide sur l’app (poulpy-knowledge.js) : chaque sujet est reconnu en français, en anglais et en
   espagnol, répond avec des textes traduits, et ne donne ni conseil médical ni conseil de plongée au-delà des fiches.
   (Avant le 3 déc. 2026, ce fichier testait les sept réponses génériques de l’ancienne couche de connaissances.) */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const K = H.Knowledge;
const guide = lang => H.makeGuide({ lang, now: new Date(2026, 11, 3) });
const find = q => { const r = K.find(H.Brain.norm(q)); return r ? r.kind + ':' + r.topic.id : null; };

test('repères généraux : reconnus dans les trois langues', () => {
  const cases = [
    ['topic:baine', ['c’est quoi une baïne ?', 'comment sortir d’une baïne ?', 'what is a baïne?']],
    ['topic:rip', ['c’est quoi un courant d’arrachement ?', 'what is a rip current?', '¿qué es una corriente de resaca?']],
    ['topic:flags', ['c’est quoi le drapeau rouge ?', 'what do the beach flags mean?', '¿qué significa la bandera roja?']],
    ['topic:tide', ['comment marchent les marées ?', 'how do tides work?', '¿cómo funcionan las mareas?']],
    ['topic:swell', ['c’est quoi la période de la houle ?', 'what is swell?', '¿qué es el oleaje?']],
    ['topic:wind', ['offshore ou onshore ?', 'what is an offshore wind?', '¿qué es el viento de tierra?']],
    ['topic:forecast', ['comment lire une prévision ?', 'how to read a forecast', '¿cómo leer un pronóstico?']],
    ['topic:priority', ['quelles sont les règles de priorité ?', 'who has right of way?', '¿quién tiene prioridad?']],
    ['topic:breaks', ['beach break ou reef break ?', 'types of waves', 'tipos de olas']],
    ['topic:board', ['quelle planche pour débuter ?', 'which surfboard should I get?', '¿qué tabla elegir?']],
    ['topic:wetsuit', ['quelle combinaison ?', 'which wetsuit?', '¿qué neopreno?']],
    ['topic:eco', ['comment protéger l’océan ?', 'reef safe sunscreen', 'protector solar']],
    ['topic:takeoff', ['comment réussir mon take-off ?', 'how to pop up', '¿cómo ponerme de pie?']],
    ['topic:duckdive', ['comment faire le canard ?', 'how to duck dive', 'hacer el pato']],
    ['topic:gauge', ['c’est quoi la jauge de danger ?', 'what is the danger rating?', '¿qué es el peligro estimado?']],
    ['topic:sources', ['d’où viennent tes données ?', 'where does your data come from?', '¿de dónde vienen tus datos?']],
    ['topic:surf', ['comment apprendre à surfer ?', 'I want to learn to surf', 'quiero aprender a surfear']],
    ['topic:plongee', ['je veux débuter la plongée', 'learning to dive', 'aprender a bucear']],
    ['topic:kitesurf', ['comment débuter le kite ?', 'how to start kitesurfing', 'aprender kitesurf']]
  ];
  for (const [want, qs] of cases) for (const q of qs) assert.equal(find(q), want, q);
});

test('aide sur l’app : reconnue dans les trois langues, avec un bouton vers le bon écran', () => {
  const cases = [
    ['favoris', ['comment ajouter un favori ?', 'where are my favourites?', '¿dónde están mis favoritos?'], { do: 'screen', screen: 'profile' }],
    ['voyages', ['comment créer un voyage ?', 'how do I create a trip?', '¿cómo crear un viaje?'], { do: 'screen', screen: 'trips' }],
    ['langue', ['comment changer la langue ?', 'how do I switch the app to English?', '¿cómo cambiar el idioma?'], { do: 'settings' }],
    ['unites', ['comment mettre le vent en nœuds ?', 'can I have knots?', 'quiero el viento en nudos'], { do: 'settings' }],
    ['niveau', ['comment changer mon niveau ?', 'how do I change my level?', '¿cómo cambio mi nivel?'], { do: 'screen', screen: 'profile' }],
    ['pays', ['où sont les pays ?', 'where is the list of countries?', '¿dónde están los países?'], { do: 'countries' }],
    ['tampons', ['c’est quoi les tampons ?', 'how do I get stamps?', '¿qué son los sellos?'], { do: 'screen', screen: 'profile' }],
    ['horsligne', ['ça marche hors connexion ?', 'does it work offline?', '¿funciona sin conexión?'], null],
    ['appareils', ['Comment installer l’app sur Android ?', 'Does this app work on Android?', '¿Cómo descargo la app en mi iPhone?'], null],
    ['compte', ['faut-il un compte ?', 'do I need an account?', '¿necesito una cuenta?'], { do: 'settings' }],
    ['avis', ['je veux signaler un bug', 'how to send feedback', 'quiero dar mi opinión'], { do: 'screen', screen: 'community' }],
    ['confidentialite', ['tu gardes mes messages ?', 'do you store my messages?', '¿guardas mis mensajes?'], null],
    ['jouer', ['où est le quiz ?', 'where are the challenges?', '¿dónde están los retos?'], { do: 'screen', screen: 'profile' }],
    ['reglages', ['où sont les réglages ?', 'where are the settings?', '¿dónde están los ajustes?'], { do: 'settings' }]
  ];
  for (const [id, qs, action] of cases) for (const [i, q] of qs.entries()) {
    const lang = ['fr', 'en', 'es'][i], a = guide(lang).reply(q);
    assert.equal(a.intent, 'help', q);
    const topic = K.help.find(t => t.id === id), t = H.translator(lang);
    assert.equal(H.strip(a.text[0]), t(topic.text[0]).replace(/\*/g, ''), q);
    if (action) assert.deepEqual(a.actions.map(x => { const { label, ...rest } = x; return rest; }), [action], q); else assert.equal(a.actions.length, 0, q);
  }
  for (const topic of K.help) if (topic.action) assert.ok(['screen', 'settings', 'countries'].includes(topic.action.do) && topic.action.label, topic.id);
});

test('une question sur le spot dont on parle reste une question sur ce spot ; une explication reste une explication', () => {
  const g = guide('fr');
  g.reply('Quand partir à Mundaka ?');
  assert.equal(g.reply('et les marées ?').intent, 'tides');
  assert.equal(g.context().spot, 'mundaka');
  assert.equal(g.reply('c’est quoi une baïne ?').intent, 'learn', 'une définition ne devient pas une question sur le spot');
  assert.equal(g.reply('quelle planche pour débuter ?').intent, 'learn');
  /* « Mes voyages » liste les voyages ; « comment créer un voyage ? » explique. */
  assert.equal(guide('fr').reply('mes voyages').intent, 'trip');
  assert.equal(guide('fr').reply('comment créer un voyage ?').intent, 'help');
  /* « Selon mon niveau » dans une recherche ne renvoie pas aux réglages. */
  assert.equal(guide('fr').reply('Aide-moi à choisir un spot selon mon niveau').intent, 'where');
  /* Passeport pour un pays : formalités (que le guide n’a pas), pas le carnet de tampons. */
  assert.match(H.plain(guide('fr').reply('faut-il un passeport pour le Maroc ?')), /Visa, passeport, vaccins : je n’ai pas ces infos/);
});

test('ni conseil médical, ni conseil de plongée au-delà des fiches', () => {
  const all = [...K.topics, ...K.help].flatMap(t => [...t.text, ...(t.more || [])]).join('\n');
  assert.doesNotMatch(all, /rince|vinaigre|désinfect|médicament|consulte un médecin|eau chaude|pommade|urine|palier|décompression|narcose|\d+ ?m(ètres)? de profondeur/i);
  assert.match(K.topic('plongee').text[0], /je m’en tiens aux fiches/);
  assert.match(K.topic('plongee').text[0], /centre de plongée/);
  /* Les repères chiffrés existent ailleurs dans l’app : seuils de combinaison (SpotDataModel.wetsuit). */
  assert.deepEqual([H.SDM.wetsuit(23), H.SDM.wetsuit(19), H.SDM.wetsuit(15), H.SDM.wetsuit(12)], [['lycra'], ['3/2'], ['4/3'], ['5/4']]);
});
