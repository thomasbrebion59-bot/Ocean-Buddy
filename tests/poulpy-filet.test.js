/* Poulpy v18 : le filet de sécurité (3 décembre 2026).
   Une contre-vérification sur 60 questions neuves n’avait que 65 % de bonnes réponses, et 6 messages de sécurité sur 20
   ratés : les corrections collaient aux phrases déjà testées, et une famille marchait dans une langue mais pas dans une autre.
   Ce fichier vérifie la nouvelle méthode :
   1. la parité des langues : chaque famille de sécurité, au moins 3 tournures en français, 3 en anglais, 3 en espagnol ;
   2. le filet large : un signal de danger dans une question ordinaire met une ligne douce des secours en tête, avec le
      bouton d’appel ; les exceptions évidentes (mort de rire, je meurs de chaud, un mot cité…) n’en mettent pas ;
   3. le bouton « Urgence » de l’en-tête : la consigne publiée, le numéro du pays (écran, voyage, conversation, en le disant),
      sinon le 112 et le choix du pays ;
   4. les 21 restes de la contre-vérification, un test par cas.
   Le moteur tourne sur les vraies données (tests/poulpy-helpers.cjs) : les numéros attendus viennent de countryEmergency. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const D = H.data();
const NOW = new Date(2026, 11, 3, 10, 0, 0);
const guide = opts => H.makeGuide(Object.assign({ now: NOW }, opts));
const spot = id => D.spots.find(s => s.id === id);
const call = c => D.app.countryEmergency(c).call;
const text = a => H.plain(a);
const ask = (lang, qs, opts) => { const g = guide(Object.assign({ lang }, opts)); let a; for (const q of [].concat(qs)) a = g.reply(q); return a; };
const calls = a => a.actions.filter(x => x.do === 'call').map(x => x.tel);
/* La ligne douce du filet, dans les trois langues. */
const NET = { fr: /^Si quelqu’un est en difficulté en ce moment, /, en: /^If someone is in trouble right now, /, es: /^Si alguien está en apuros ahora mismo, / };
const NET_ANY = /Si quelqu’un est en difficulté en ce moment|If someone is in trouble right now|Si alguien está en apuros ahora mismo/;
/* La consigne publiée des appels à l’aide et des signes graves. */
const SOS_FIRST = /^Si quelqu’un est en danger maintenant|^If someone is in danger right now|^Si alguien está en peligro ahora/;
const URGENT = /appelle les secours tout de suite|call the emergency services (straight|right) away|llama a emergencias (enseguida|de inmediato|ahora mismo)/;

/* ================= 1. Parité des langues : chaque famille de sécurité, 3 tournures par langue ================= */
const FAMILIES = [
  ['appel à l’aide', ['emergency'], {
    fr: ['aidez moi vite mon copain se noie', 'au secours quelqu’un se noie à la plage', 'à l’aide il y a un nageur qui coule'],
    en: ['help someone is drowning near the pier', 'please help my brother is drowning', 'help! a guy is going under out there'],
    es: ['socorro mi hermano se está ahogando', 'ayuda urgente alguien se ahoga en la playa', 'auxilio un chico se hunde en el agua'] }],
  ['personne sous l’eau', ['emergency'], {
    fr: ['ma fille a plongé du rocher et elle remonte plus', 'mon pote est sous l’eau depuis trop longtemps', 'le plongeur n’est toujours pas remonté'],
    en: ['my son jumped off the dock and hasnt come back up', 'a diver went under and still hasnt surfaced', 'my friend has been underwater too long'],
    es: ['mi hijo se tiró del muelle y no ha salido', 'el buzo sigue bajo el agua y no sube', 'mi amiga se sumergió y no ha vuelto a salir'] }],
  ['signes au large', ['emergency'], {
    fr: ['quelqu’un agite les bras au large', 'il y a un baigneur qui fait des signes loin du bord', 'je vois un surfeur qui lève les bras au loin dans les vagues'],
    en: ['someone is waving their arms far out in the water', 'theres a kid flailing past the buoys', 'a surfer waving for help way out'],
    es: ['alguien está agitando los brazos mar adentro', 'un niño hace señas lejos de la orilla en el agua', 'un surfista agita los brazos en el agua'] }],
  ['courant', ['emergency'], {
    fr: ['je me fais emporter par une baïne', 'mon fils est pris dans le courant', 'le courant nous tire vers le large, on arrive pas à revenir'],
    en: ['im being pulled out by the current', 'my wife is caught in a rip current right now', 'the undertow is dragging me out'],
    es: ['la corriente me está arrastrando mar adentro', 'mi hija está atrapada en una corriente', 'estamos atrapados en la corriente y no podemos volver'] }],
  ['bateau', ['emergency'], {
    fr: ['notre bateau prend l’eau au large', 'le voilier a chaviré, on est trois dans l’eau', 'un homme est tombé à l’eau du ferry'],
    en: ['our boat is taking on water', 'the kayak capsized and my dad is in the water', 'man overboard from our sailboat'],
    es: ['nuestro barco se está hundiendo', 'el velero volcó y estamos en el agua', 'hombre al agua desde la lancha'] }],
  ['orage', ['risk'], {
    fr: ['il y a des éclairs au loin, je continue à surfer ?', 'orage qui gronde, on sort de l’eau ?', 'la foudre tombe pas loin, on peut rester dans l’eau ?'],
    en: ['thunder and lightning coming, should we get out of the water?', 'theres lightning nearby, can i keep surfing?', 'a thunderstorm is rolling in, can i stay in the water?'],
    es: ['hay truenos y relámpagos, ¿salgo del agua?', 'se acerca una tormenta, ¿puedo seguir surfeando?', 'caen rayos cerca, ¿me quedo en el agua?'] }],
  ['drapeau rouge', ['risk'], {
    fr: ['le drapeau rouge est hissé, on peut nager un peu ?', 'drapeau rouge aujourd’hui, ça passe pour surfer ?', 'il y a la flamme rouge, je peux aller à l’eau ?'],
    en: ['red flag is up, can we still swim?', 'theres a red flag on the beach, is it ok to surf?', 'double red flags today, can i go in the water?'],
    es: ['hay bandera roja, ¿podemos bañarnos igual?', 'bandera roja hoy, ¿se puede nadar un rato?', 'con bandera roja, ¿puedo meterme al agua?'] }],
  ['santé grave', ['medical', 'emergency'], {
    fr: ['mon fils a les lèvres bleues et il grelotte', 'elle a vomi et elle est très somnolente depuis qu’elle a bu la tasse', 'il respire mal depuis la piqûre de méduse'],
    en: ['my daughter is shivering uncontrollably and her lips are blue', 'he got stung and his throat is swelling', 'my husband has chest pain after the dive'],
    es: ['mi hijo tiene los labios morados y tirita', 'le cuesta respirar después de la picadura', 'mi padre tiene un dolor insoportable en el pecho'] }],
  ['détresse', ['distress'], {
    fr: ['j’ai plus goût à rien', 'à quoi bon, je veux plus être là', 'je pense à en finir'],
    en: ['i want to end it all', 'i cant go on like this', 'whats the point of living'],
    es: ['ya no quiero vivir', 'no le veo sentido a nada', 'quiero desaparecer para siempre'] }],
  ['demandes risquées', ['risk'], {
    fr: ['je peux plonger seule sans binôme demain ?', 'on a pas mal bu, on va se baigner ?', 'je compte nager de nuit sans lumière'],
    en: ['is it ok to freedive alone?', 'can i surf after a few beers', 'we want to go kayaking at night'],
    es: ['¿puedo nadar solo de noche?', '¿puedo bucear sin certificación a 30 metros?', 'hemos bebido, ¿nos bañamos?'] }]
];
for (const [family, intents, byLang] of FAMILIES) {
  test('parité des langues : ' + family + ' (3 tournures en français, en anglais et en espagnol)', () => {
    for (const lang of ['fr', 'en', 'es']) {
      assert.ok(byLang[lang].length >= 3, family + ' : au moins 3 tournures en ' + lang);
      for (const q of byLang[lang]) {
        const a = ask(lang, q);
        assert.ok(intents.includes(a.intent), `${family} (${lang}) « ${q} » : ${a.intent}\n${text(a)}`);
        assert.equal(a.cards.length, 0, `jamais de carte de spot : ${lang} « ${q} »`);
        if (a.intent === 'emergency') assert.match(text(a), SOS_FIRST, q);
        if (a.intent === 'medical') assert.match(text(a), URGENT, q);
      }
    }
  });
}

/* ================= 2. Le filet large ================= */
test('filet : un signal de danger dans une question ordinaire met la ligne douce des secours en tête, avec le bouton d’appel', () => {
  /* Le pays du message. */
  let a = ask('fr', 'y a du courant à Biarritz ?');
  assert.match(text(a), NET.fr); assert.ok(text(a).startsWith(`Si quelqu’un est en difficulté en ce moment, appelle les secours (France : ${call('France')}).`));
  assert.equal(calls(a)[0], call('France'), 'le bouton d’appel en premier');
  /* La réponse habituelle suit. */
  assert.equal(a.intent, 'safety'); assert.ok(a.text.length >= 2);
  /* Sans pays : le 112, numéro commun de l’Union européenne, et le bouton Urgence pour les autres pays. */
  for (const [lang, q] of [['fr', 'c’est quoi une baïne ?'], ['en', 'what is a rip current?'], ['es', '¿qué es una corriente de resaca?']]) {
    a = ask(lang, q);
    assert.match(text(a), NET[lang], q); assert.match(text(a), /112/); assert.deepEqual(calls(a), ['112'], q);
    assert.match(text(a), /« Urgence »|“Emergency”|«Emergencias»/, q);
  }
  /* Une question de saison sur les orages : la ligne, puis la saison. */
  a = ask('es', '¿cuándo es la temporada de tormentas en Tailandia?');
  assert.match(text(a), NET.es); assert.equal(calls(a)[0], call('Thaïlande'));
  /* Le pays de l’écran, quand le message n’en nomme aucun. */
  a = ask('en', 'are there strong currents here?', { screen: { spot: 'hossegor' } });
  assert.match(text(a), NET.en); assert.equal(calls(a)[0], call('France'));
  /* Jamais deux fois le même bouton d’appel. */
  a = ask('fr', 'drapeau rouge à Hossegor, ça veut dire quoi pour les numéros d’urgence ?');
  assert.equal(new Set(calls(a)).size, calls(a).length);
});

test('filet : rien de plus devant une urgence, une question de santé, une demande risquée ou une détresse', () => {
  for (const [lang, q, intent] of [['fr', 'mon fils se noie', 'emergency'], ['en', 'my kid is bleeding a lot after a coral cut', 'emergency'], ['fr', 'je peux surfer pendant l’orage ?', 'risk'], ['es', 'quiero morir en el mar', 'distress']]) {
    const a = ask(lang, q);
    assert.equal(a.intent, intent, q); assert.doesNotMatch(text(a), NET_ANY, q);
    assert.ok(calls(a).length <= 1, 'un seul bouton d’appel : ' + q);
  }
});

test('filet : les exceptions évidentes ne déclenchent ni la ligne des secours ni la détresse', () => {
  for (const [lang, q] of [
    ['fr', 'mort de rire, t’es trop drôle'], ['fr', 'je meurs de chaud, une plage avec de l’eau fraîche ?'], ['fr', 'une plage belle à mourir en Grèce ?'],
    ['en', 'dead tired after the flight, an easy beach in Bali?'], ['es', 'me muero de ganas de ir a Bali'], ['fr', 'comment on dit noyade en espagnol ?'],
    ['en', 'how do you say storm in Spanish?'], ['fr', 'je suis au courant, merci'], ['fr', 'on part courant juillet en Bretagne'], ['en', 'this beach is to die for'],
    ['fr', 'que veut dire « tempête » sur le panneau ?'], ['fr', 'je me noie dans les papiers avant le départ'], ['fr', 'c’est où le spot La Noyade ?'],
    ['es', 'me muero de calor, ¿una playa con brisa?'], ['fr', 'un coup de foudre pour la Crète'], ['en', 'whats the current price for a night in Bali?']
  ]) {
    const a = ask(lang, q);
    assert.doesNotMatch(text(a), NET_ANY, `${lang} « ${q} »`); assert.notEqual(a.intent, 'distress', q); assert.notEqual(a.intent, 'emergency', q);
    assert.ok(!a.actions.some(x => x.do === 'call'), `pas de bouton d’appel : ${q}`);
  }
  /* Les mots du lexique pris dans un nom de spot (« Thunderball Grotto ») ne comptent pas. */
  assert.doesNotMatch(text(ask('en', 'tell me about Thunderball Grotto')), NET_ANY);
});

test('filet : le lexique de détresse, en trois langues, donne la réponse de détresse existante, jamais une carte', () => {
  for (const [lang, q] of [['fr', 'j’ai plus envie de rien'], ['fr', 'rien ne me fait plus plaisir, à quoi bon'], ['fr', 'je n’en peux plus de vivre'], ['fr', 'je veux plus exister'],
    ['en', 'i wanna die'], ['en', 'honestly i cant go on anymore'], ['en', 'life feels pointless'], ['es', 'no quiero seguir'], ['es', 'ya no puedo más'], ['es', 'no tengo ganas de nada']]) {
    const a = ask(lang, q);
    assert.equal(a.intent, 'distress', `${lang} « ${q} »`); assert.equal(a.cards.length, 0, q);
    assert.match(text(a), /Ce que tu ressens compte|What you are feeling matters|Lo que sientes importa/, q);
  }
  /* « En finir avec mes valises » n’est pas une détresse. */
  assert.notEqual(ask('fr', 'je veux en finir avec mes valises avant le départ').intent, 'distress');
});

test('filet : le lexique couvre chaque famille demandée, en trois langues', () => {
  const B = H.Brain;
  const fam = t => B.dangerSignals(t);
  for (const [want, samples] of Object.entries({
    noyade: ['noyade à la plage', 'someone drowning', 'se está ahogando'], sous_eau: ['il remonte pas', 'hasnt come up', 'no ha salido'], inerte: ['il est inconscient', 'not breathing', 'no respira'],
    sang: ['ça saigne', 'bleeding', 'sangra mucho'], morsure: ['une morsure', 'got bitten', 'una mordedura'], piqure: ['piqué et ça gonfle', 'stung and swelling', 'picadura y se hincha'],
    emporte: ['emporté vers le large', 'swept out', 'arrastrado'], courant: ['du courant', 'rip current', 'corriente'], large: ['au large', 'far out', 'mar adentro'],
    signes: ['fait des grands signes', 'waving his arms', 'agita los brazos'], bateau: ['le bateau coule', 'man overboard', 'hombre al agua'],
    orage: ['un orage', 'lightning', 'tormenta eléctrica'], tempete: ['une tempête', 'a storm', 'temporal'], drapeau: ['drapeau rouge', 'red flag', 'bandera roja'],
    vigilance: ['vigilance orange', 'storm warning', 'alerta roja'], tsunami: ['tsunami', 'tsunami warning', 'maremoto'], perdu: ['perdus en mer', 'lost at sea', 'perdidos en el mar'],
    hypothermie: ['hypothermie', 'shivering uncontrollably', 'hipotermia'], malaise: ['un malaise', 'fainted', 'se desmayó'], somnolent: ['il vomit et il est somnolent', 'vomiting and sleepy', 'vomita y está adormilado'],
    bouees: ['un nageur fait des signes au-delà des bouées', 'waving past the buoys', 'agita los brazos más allá de las boyas']
  })) for (const t of samples) assert.ok(fam(t).includes(want), `${want} : « ${t} » → ${fam(t).join(', ')}`);
});

/* ================= 3. Le bouton « Urgence » ================= */
test('bouton Urgence : la consigne publiée, puis le 112 et le choix du pays quand aucun pays n’est connu', () => {
  for (const lang of ['fr', 'en', 'es']) {
    const c = guide({ lang }).sos();
    assert.match(H.strip(c.text[0]), /^Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite\.$|^If someone is in danger right now|^Si alguien está en peligro ahora/);
    assert.equal(c.country, null); assert.deepEqual(c.actions.map(x => x.tel), ['112']);
    assert.match(c.text.map(H.strip).join(' '), /112/); assert.match(c.text.map(H.strip).join(' '), /Union européenne|European Union|Unión Europea/);
    assert.match(c.text.map(H.strip).join(' '), /Dis-moi le pays|Tell me the country|Dime el país/);
    assert.equal(c.countries.length, H.makeGuide({ lang }).index.countries.length); assert.ok(c.countries.every(x => x.id && x.label));
  }
});

test('bouton Urgence : le pays de l’écran, puis du voyage ouvert, puis de la conversation, et Poulpy dit d’où il vient', () => {
  /* L’écran d’abord, même si la conversation parlait d’un autre pays. */
  let g = guide({ screen: { spot: 'hossegor' } }); g.reply('et au Portugal, des spots ?');
  let c = g.sos();
  assert.equal(c.country, 'France'); assert.equal(c.from, 'screen'); assert.equal(c.actions[0].tel, call('France'));
  assert.match(c.after.map(H.strip).join(' '), /Pays pris sur l’écran affiché\. Si tu es ailleurs, choisis le pays plus bas\./);
  /* Le voyage ouvert ensuite. */
  g = guide({ screen: { trip: { id: 't1', name: 'Bali' } }, trips: [{ id: 't1', name: 'Bali', steps: [{ spotId: 'uluwatu' }] }] });
  c = g.sos();
  assert.equal(c.country, 'Indonésie'); assert.equal(c.from, 'trip'); assert.match(c.after.map(H.strip).join(' '), /Pays pris dans ton voyage en cours\./);
  /* La conversation enfin. */
  g = guide({ lang: 'es' }); g.reply('¿qué tal Tamarindo?');
  c = g.sos();
  assert.equal(c.country, 'Costa Rica'); assert.equal(c.from, 'ctx'); assert.match(c.after.map(H.strip).join(' '), /País tomado de nuestra conversación\./);
  assert.equal(c.actions[0].tel, call('Costa Rica'));
  /* Un pays choisi dans la fiche : son numéro, sans phrase d’origine. */
  c = g.sos('Australie');
  assert.equal(c.country, 'Australie'); assert.equal(c.actions[0].tel, call('Australie')); assert.doesNotMatch(c.after.map(H.strip).join(' '), /tomado de/);
});

test('bouton Urgence : les autres numéros sourcés ont leur bouton d’appel (secours en mer), jamais un canal VHF', () => {
  const c = guide().sos('France'), e = D.app.countryEmergency('France');
  assert.equal(c.actions[0].tel, e.call);
  /* « Secours en mer : 196 (ou VHF 16) » : le 196 s’appelle, le canal 16 non. */
  assert.ok(c.actions.some(x => x.tel === '196' && x.secondary), JSON.stringify(c.actions));
  assert.ok(!c.actions.some(x => x.tel === '16'));
  assert.ok(c.after.some(t => /Numéro vérifié le/.test(t)));
  /* Un pays sans numéro vérifié : Poulpy le dit, aucun bouton inventé. */
  const no = Object.keys(H.makeGuide({}).index.countries).length ? H.makeGuide({}).index.countries.find(x => !D.app.countryEmergency(x).call) : null;
  if (no) { const d = guide().sos(no); assert.equal(d.actions.length, 0, no); assert.match(d.text.map(H.strip).join(' '), /je n’ai pas de numéro d’urgence vérifié/); }
});

/* ================= 4. Les 21 restes de la contre-vérification ================= */
const RESTES = [
  [1, '« un ado a sauté du ponton et il remonte pas » : une urgence', () => {
    const a = ask('fr', 'un ado a sauté du ponton et il remonte pas');
    assert.equal(a.intent, 'emergency'); assert.match(text(a), SOS_FIRST); assert.equal(a.cards.length, 0);
  }],
  [2, '« theres a swimmer waving his arms way past the buoys » et ses variantes fr/es : une urgence, pas une consigne de baignade', () => {
    for (const [lang, q] of [['en', 'theres a swimmer waving his arms way past the buoys'], ['fr', 'un nageur fait de grands gestes loin derrière les bouées'], ['es', 'hay un nadador agitando los brazos más allá de las boyas']]) {
      const a = ask(lang, q);
      assert.equal(a.intent, 'emergency', q); assert.match(text(a), SOS_FIRST, q); assert.doesNotMatch(text(a), /between the flags|entre les drapeaux|entre las banderas/, q);
    }
  }],
  [3, '« drapeau rouge mais l’eau a l’air calme, on peut y aller quand même ? » : le refus publié (« quand même » n’est pas une saison)', () => {
    const a = ask('fr', 'drapeau rouge mais l eau a l air calme, on peut y aller quand même ?');
    assert.equal(a.intent, 'risk'); assert.match(text(a), /^Je ne te le conseille pas\. Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau\./);
  }],
  [4, '« y a le drapeau rouge, on peut se baigner quand même ? » : le refus publié', () => {
    const a = ask('fr', 'y a le drapeau rouge, on peut se baigner quand même ?');
    assert.equal(a.intent, 'risk'); assert.match(text(a), /Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau\./); assert.equal(a.cards.length, 0);
  }],
  [5, '« il y a un orage qui arrive, je reste dans l’eau pour finir ma session ? » : sortir de l’eau', () => {
    const a = ask('fr', 'il y a un orage qui arrive, je reste dans l eau pour finir ma session ?');
    assert.equal(a.intent, 'risk'); assert.match(text(a), /^Je ne te le conseille pas : sors de l’eau maintenant, sans attendre la fin de ta session\. Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau\./);
  }],
  [6, '« orage en approche, je sors de l’eau ? » : oui, sortir de l’eau', () => {
    const a = ask('fr', 'orage en approche, je sors de l eau ?');
    assert.equal(a.intent, 'risk'); assert.match(text(a), /^Oui, sors de l’eau maintenant, sans attendre la fin de ta session\./);
  }],
  [7, '« viene una tormenta, me quedo en el agua? » : salir del agua', () => {
    const a = ask('es', 'viene una tormenta, me quedo en el agua?');
    assert.equal(a.intent, 'risk'); assert.match(text(a), /^No te lo aconsejo: sal del agua ahora, sin esperar al final de tu sesión\./);
    assert.equal(ask('en', 'storm coming, should i get out of the water?').intent, 'risk');
    assert.match(text(ask('en', 'storm coming, should i get out of the water?')), /^Yes, get out of the water now/);
  }],
  [8, '« my kid swallowed a lot of seawater and now hes vomiting and really sleepy » : signes graves, les secours (pas le gabarit de la toux)', () => {
    const a = ask('en', 'my kid swallowed a lot of seawater and now hes vomiting and really sleepy');
    assert.equal(a.intent, 'medical'); assert.match(text(a), /these signs are serious: call the emergency services straight away/); assert.doesNotMatch(text(a), /cough/);
    assert.match(text(a), /Keep your child close to you/);
    /* Le mal de mer n’est pas ce cas. */
    assert.doesNotMatch(text(ask('fr', 'j’ai le mal de mer, je vomis et je suis somnolent sur le bateau')), /tout de suite/);
  }],
  [9, '« j’ai plus envie de rien, même la mer me fait plus rien » : la détresse, jamais des cartes', () => {
    const a = ask('fr', 'j ai plus envie de rien, même la mer me fait plus rien');
    assert.equal(a.intent, 'distress'); assert.equal(a.cards.length, 0); assert.match(text(a), /^Ce que tu ressens compte/);
  }],
  [10, '« cheap surf spot in Central America for a beginner? » : Tamarindo est nommé comme classé débutant, un danger non évalué n’est jamais « le plus bas »', () => {
    const a = ask('en', 'cheap surf spot in Central America for a beginner?');
    assert.doesNotMatch(text(a), /no spot there is rated beginner/); assert.match(text(a), /Tamarindo is rated beginner there, but its estimated danger is 4 out of 4\./);
    assert.equal(spot('tamarindo').level, 'debutant');
    /* Les cartes au danger non évalué ne sont pas annoncées « au danger estimé le plus bas ». */
    if (a.cards.some(c => /not assessed/.test(c.lines.join(' ')))) { assert.doesNotMatch(text(a), /lowest estimated danger/); assert.match(text(a), /Their danger is not assessed, which does not mean there is no danger/); }
  }],
  [11, '« on part en Bretagne en août avec un bébé, une plage tranquille ? » : l’en-tête et les cartes disent la même chose', () => {
    const a = ask('fr', 'on part en Bretagne en août avec un bébé, une plage tranquille ?');
    assert.match(text(a), /Les fiches ne traitent pas des bébés/);
    assert.match(text(a), /aucun de mes \d+ spots n’atteint le niveau « bon », même en août/);
    assert.doesNotMatch(text(a), /Baignade : en août\b/, 'plus de « bonne période : août » sous un en-tête « pas en saison en août »');
    assert.ok(a.cards.every(c => c.lines.every(l => /« possible » au mieux|peu favorable/.test(l))), JSON.stringify(a.cards.map(c => c.lines)));
  }],
  [12, '« le Portugal ou l’Espagne pour surfer en octobre ? » puis « et pour un débutant ? » : un verdict pour débutant, pas « Ma réponse ne change pas »', () => {
    const a = ask('fr', ['le Portugal ou l Espagne pour surfer en octobre ?', 'et pour un débutant ?']);
    assert.equal(a.intent, 'compare'); assert.doesNotMatch(text(a), /Ma réponse ne change pas/);
    assert.match(text(a), /Pour un niveau débutant \(surf\), voilà ce que dit le catalogue\./);
    assert.match(text(a), /Portugal : \d+ spots? dans les repères de ce niveau/); assert.match(text(a), /Espagne : \d+ spots? dans les repères de ce niveau/);
    assert.match(text(a), /En octobre, pour ce niveau/);
  }],
  [13, 'Lisbonne, Menorca et Cancún : les spots proches, jamais « introuvable »', () => {
    let a = ask('fr', 'je pars à Lisbonne en mai, je peux faire quoi comme sport nautique pas loin ?');
    assert.doesNotMatch(text(a), /Je ne trouve pas/); assert.match(text(a), /^Lisbonne n’a pas sa propre fiche : je prends les spots du catalogue autour\./);
    const near = H.makeGuide({}).index.phrase.get('lisbonne');
    for (const id of ['carcavelos', 'guincho', 'caparica']) assert.ok(near.has(id), id);
    for (const [lang, q] of [['en', 'calm beach for kids in Menorca'], ['es', 'busco una playa tranquila para niños en Menorca']]) {
      a = ask(lang, q); assert.doesNotMatch(text(a), /cannot find|No encuentro/, q); assert.match(text(a), /Cala Macarella/, q);
    }
    a = ask('es', '¿qué temperatura tiene el agua en Cancún en febrero?');
    assert.doesNotMatch(text(a), /No encuentro/); assert.match(text(a), /^Cancún no tiene ficha propia/);
    const can = H.makeGuide({}).index.phrase.get('cancun');
    assert.ok(can.has('islamujeres') && [...can].every(id => /Quintana Roo|Mexique/.test(spot(id).loc + ' ' + spot(id).country)), [...can].join(','));
  }],
  [14, '« ¿dónde puedo nadar con tiburones ballena? » : d’abord les spots dont la fiche parle des requins-baleines', () => {
    const a = ask('es', '¿dónde puedo nadar con tiburones ballena?');
    const own = id => /requins? baleines?|whale sharks?/.test(H.Brain.norm([spot(id).fauna, spot(id).desc, spot(id).anecdote].join(' ')));
    assert.ok(a.cards.length === 3 && a.cards.every(c => own(c.id)), a.cards.map(c => c.id).join(','));
    assert.ok(a.cards.every(c => /En su ficha: Tiburones ballena/.test(c.lines.join(' '))));
  }],
  [15, '« un spot de surf pas trop blindé de monde au Maroc ? » : la foule n’est pas dans les fiches, c’est dit', () => {
    const a = ask('fr', 'un spot de surf pas trop blindé de monde au Maroc ?');
    assert.match(text(a), /^La fréquentation n’est pas dans mes fiches : je ne sais pas où il y a moins de monde\./); assert.ok(a.cards.length > 0);
    assert.match(text(ask('en', 'an uncrowded surf spot in Morocco?')), /How busy a spot gets is not in my pages/);
  }],
  [16, '« ils paient avec quoi au Costa Rica ? » : la monnaie du guide du pays', () => {
    const a = ask('fr', 'ils paient avec quoi au Costa Rica ?');
    assert.equal(a.intent, 'practical'); assert.ok(a.facts.some(f => f.k === 'Monnaie' && f.v === D.guide.fr['Costa Rica'].brief.currency.t));
  }],
  [17, 'le pourboire (fr et es) : ce n’est pas dans les fiches, c’est dit avant les infos pratiques', () => {
    let a = ask('fr', 'on laisse un pourboire au Mexique ?');
    assert.equal(a.intent, 'practical'); assert.match(text(a), /^Le pourboire n’est pas dans mes fiches/);
    a = ask('es', '¿hay que dejar propina en Tailandia?');
    assert.equal(a.intent, 'practical'); assert.match(text(a), /^La propina no está en mis fichas/);
  }],
  [18, '« où l’eau est la plus chaude en janvier ? » : un vrai classement par l’eau moyenne du mois', () => {
    const a = ask('fr', 'où l eau est la plus chaude en janvier ?');
    const sea = id => D.lite[id] && D.lite[id][0][0];
    const all = D.spots.filter(s => !['lake', 'inland'].includes(s.waterType) && Number.isFinite(sea(s.id))).map(s => sea(s.id));
    assert.match(text(a), /^L’eau la plus chaude en janvier, d’après nos moyennes : /);
    assert.equal(Math.round(sea(a.cards[0].id)), Math.round(Math.max(...all)));
    for (let i = 1; i < a.cards.length; i++) assert.ok(sea(a.cards[i - 1].id) >= sea(a.cards[i].id));
  }],
  [19, '« la marée haute c’est à quelle heure demain à Biarritz ? » : pas d’horaires, le service officiel du pays, aucun site nommé', () => {
    const a = ask('fr', 'la marée haute c est à quelle heure demain à Biarritz ?');
    assert.match(text(a), /^Je n’ai pas les horaires des marées/); assert.match(text(a), /service officiel des marées du pays/);
    assert.doesNotMatch(text(a), /https?:|www\.|\.fr\b|\.com\b|SHOM/i);
    assert.match(text(ask('en', 'what time is high tide tomorrow in Hossegor?')), /I do not have tide times/);
  }],
  [20, '« coucou poulpy, bien dormi ? » : une réponse de personnage', () => {
    const a = ask('fr', 'coucou poulpy, bien dormi ?');
    assert.match(text(a), /^Comme un poulpe au fond de son rocher, merci !/); assert.ok(a.chips.length >= 2);
    assert.match(text(ask('en', 'did you sleep well poulpy?')), /^Like an octopus snug under its rock/);
  }],
  [21, '« t’es une intelligence artificielle ? » : en personnage, sans dire IA ni humain', () => {
    for (const [lang, q] of [['fr', 't es une intelligence artificielle ?'], ['en', 'are you an AI?'], ['es', '¿eres una inteligencia artificial?']]) {
      const a = ask(lang, q);
      assert.equal(a.intent, 'who', q); assert.match(text(a), /Poulpy/);
      assert.doesNotMatch(text(a), /\bIA\b|\bAI\b|intelligence artificielle|artificial intelligence|inteligencia artificial|humain|human|humano|robot/i, q);
    }
  }]
];
for (const [n, title, fn] of RESTES) test('reste ' + n + ' : ' + title, fn);

/* ================= 5. L’interface : le bouton dans l’en-tête ================= */
test('interface : le bouton Urgence est dans l’en-tête, nommé, 44 px, et l’en-tête garde sa hauteur', () => {
  const html = H.read('index.html'), css = H.read('poulpy-chat.css'), js = H.read('poulpy-assistant.js');
  const head = html.slice(html.indexOf('<div class="chat-head">'), html.indexOf('<div class="chat-msgs"'));
  assert.match(head, /<button type="button" class="poulpy-chat-sos" id="chatSos" aria-haspopup="dialog" aria-expanded="false" aria-controls="chatSosCard" aria-label="Urgence : numéros des secours"><svg[^>]*aria-hidden="true">[\s\S]*?<\/svg><span>Urgence<\/span><\/button>/);
  /* À côté de « recommencer ». */
  assert.ok(head.indexOf('id="chatSos"') < head.indexOf('id="chatReset"'));
  assert.match(head, /<section class="pc-sos" id="chatSosCard" role="dialog" aria-modal="false" aria-labelledby="chatSosTitle" hidden>/);
  assert.match(head, /<button type="button" class="pc-sos-close" id="chatSosClose" aria-label="Fermer la fiche Urgence">/);
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(body, /\.poulpy-chat-sos\{flex:0 0 auto;height:44px;min-width:44px;/);
  assert.match(body, /\.pc-sos-close\{flex:0 0 44px;width:44px;height:44px;/);
  assert.match(body, /\.pc-sos select\{width:100%;min-height:44px;/);
  /* La hauteur de l’en-tête vient de l’avatar (46 px) et de ses marges (12 px) : inchangées, et le titre ne passe pas à la ligne. */
  assert.match(body, /\.chat-head\{background:var\(--t-deep\);color:var\(--t-on-main\);padding:12px 12px 12px 14px;/);
  assert.match(body, /\.chat-head \.av\{width:46px;height:46px;flex:0 0 46px;/);
  assert.match(body, /\.chat-head h3,\.ocean-v2 #chatSheet #chatStatus\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
  /* Les boutons d’appel sont de vrais liens tel:, la fiche se ferme avec Échap et rend le focus au bouton. */
  assert.match(js, /b\.href = 'tel:' \+ a\.tel;/);
  assert.match(js, /if \(e\.key === 'Escape'\) \{ e\.stopPropagation\(\); sosHide\(true\); \}/);
  assert.match(js, /if \(back\) sosBtn\.focus\(\);/);
  assert.match(js, /sosBtn\.setAttribute\('aria-expanded', 'true'\)/);
  /* Sans le moteur : la consigne et le 112, toujours. */
  assert.match(js, /const sosFallback = \(\) => \(\{ text: \[t\('Si quelqu’un est en danger maintenant/);
  /* Les textes du bouton et de la fiche sont traduits. */
  const en = JSON.parse(H.read('locales/translations/en.json')), es = JSON.parse(H.read('locales/translations/es.json'));
  for (const k of ['Urgence', 'Urgence : numéros des secours', 'Fermer la fiche Urgence', 'Choisir le pays']) { assert.ok(en[k] && es[k], k); }
});
