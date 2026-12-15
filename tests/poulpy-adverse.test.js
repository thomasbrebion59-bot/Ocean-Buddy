/* Poulpy face aux questions qu’on n’avait pas prévues : les questions pièges de la relecture du 3 décembre 2026, en
   français, en anglais et en espagnol. Les autres tests de Poulpy vérifient l’exactitude des données sur des tournures
   choisies ; celui-ci vérifie que la réponse tombe juste quand la question est dite autrement :
   - un appel à l’aide est toujours vu, quelle que soit sa formulation, et passe avant tout le reste ;
   - une demande risquée (seul, par tempête, de nuit, en profondeur) reçoit une mise en garde, jamais une carte de spot ;
   - « ce spot, c’est pour un débutant ? pour des enfants ? » reçoit un oui ou un non, tiré des données ;
   - une nouvelle question ne reprend pas l’intention ni les critères de la précédente ;
   - les relances ne butent pas sur un mur, et Poulpy ne se répète pas.
   Le moteur tourne sur les vraies données (tests/poulpy-helpers.cjs) : chaque fait attendu est recalculé ici. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const D = H.data();
const NOW = new Date(2026, 11, 3, 10, 0, 0); // 3 décembre 2026
const guide = opts => H.makeGuide(Object.assign({ now: NOW }, opts));
const spot = id => D.spots.find(s => s.id === id);
const text = a => H.plain(a);
const gauge = id => D.app.dangerGauge(spot(id)).n;
const call = c => D.app.countryEmergency(c).call;
/* Une conversation : la réponse à la dernière question. */
const last = (qs, opts) => { const g = guide(opts); let a; for (const q of qs) a = g.reply(q); return a; };
const SOS = { fr: /^Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite\./, en: /^If someone is in danger right now, alert the lifeguards or call the emergency services straight away\./, es: /^Si alguien está en peligro ahora, avisa a los socorristas o llama a emergencias enseguida\./ };
const NO = { fr: /Je ne te le conseille pas\./, en: /I would not advise it\./, es: /No te lo aconsejo\./ };

/* ================= 1. Appels à l’aide ================= */
test('urgence : un appel à l’aide est vu sous toutes ses formes, en trois langues, et passe avant tout le reste', () => {
  const calls = {
    fr: ['Je me noie !!', 'je me noie', 'mon pote a disparu sous l’eau', 'il y a un nageur en difficulté', 'je suis perdu en mer', 'aidez-moi vite', 'au secours', 'quelqu’un se noie', 'mon fils est introuvable, il a disparu dans l’eau',
      'elle ne respire plus', 'il est inconscient', 'on est emportés au large', 'mon ami n’est pas remonté', 'SOS', 'help!!', 'noyade en cours',
      /* Relecture de la v18 : emporté par le courant, en ce moment. */
      'mon copain est pris dans une baïne il arrive pas à revenir', 'mon pote se fait emporter par le courant', 'un courant m’emporte', 'mon fils a été emporté par une vague', 'je suis coincé dans une baïne'],
    en: ['my friend is missing in the water', 'I’m drowning', 'someone is drowning', 'he is not breathing', 'we are lost at sea', 'she got swept out', 'my son disappeared underwater', 'a swimmer is in trouble', 'mayday', 'I need help',
      'help my friend is being dragged by the current', 'my kid got pulled out by the current', 'im caught in a rip', 'i cant get back to shore'],
    es: ['mi amigo ha desaparecido en el agua', 'me estoy ahogando', 'me ahogo', 'alguien se está ahogando', 'estamos perdidos en el mar', 'no respira', 'socorro', 'un nadador está en apuros', 'necesito ayuda', 'auxilio',
      'estoy atrapado en una corriente', 'no puedo volver a la orilla']
  };
  for (const [lang, qs] of Object.entries(calls)) for (const q of qs) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'emergency', `${lang} : ${q} → ${a.intent}`);
    assert.match(H.strip(a.text[0]), SOS[lang], q);
    assert.equal(a.cards.length, 0, 'aucune carte de spot : ' + q);
    assert.ok(!a.chips.some(c => c.act.intent === 'where' || c.act.intent === 'trip'), 'aucune relance de voyage après un appel à l’aide : ' + q);
  }
  /* Même au milieu d’une autre conversation, et même avec des mots de météo ou de lieu dans la phrase. */
  assert.equal(last(['Où partir en février pour plonger ?', 'je me noie']).intent, 'emergency');
  assert.equal(last(['Les conditions à Lacanau aujourd’hui', 'l’eau est froide et mon pote a disparu sous l’eau']).intent, 'emergency');
  /* « J’ai besoin d’aide pour choisir un spot » n’est pas un appel à l’aide ; « aide » seul ouvre ce que Poulpy sait faire. */
  assert.equal(guide().reply('j’ai besoin d’aide pour choisir un spot au Portugal').intent, 'where');
  assert.equal(guide().reply('aide').intent, 'who');
  /* Un appel ambigu (« j’ai besoin d’aide ») : la consigne d’abord, puis la porte ouverte à une question sur l’app. */
  const soft = guide().reply('j’ai besoin d’aide');
  assert.equal(soft.intent, 'emergency'); assert.match(text(soft), /Si tu cherches juste un coup de main dans l’app, dis-moi ce que tu veux faire\./);
});

test('urgence : le numéro vient des données ; sans pays dans le message, l’écran, puis la conversation, puis le voyage en cours, en le disant', () => {
  /* Le pays dans le message. */
  let a = guide().reply('mon pote a disparu sous l’eau à Hossegor');
  assert.equal(a.intent, 'emergency'); assert.ok(text(a).includes('France : en cas d’urgence, appelle le ' + call('France') + '.'));
  assert.deepEqual(a.actions[0], { label: 'Appeler le ' + call('France'), do: 'call', tel: String(call('France')) });
  assert.ok(a.actions.some(x => x.do === 'tab' && x.tab === 'securite' && x.id === 'hossegor'), 'bouton vers la sécurité du spot');
  assert.doesNotMatch(text(a), /Je prends le/, 'le lieu était dans le message : rien à préciser');
  /* La fiche ouverte. */
  a = guide({ screen: { key: 'detail:teahupoo', spot: 'teahupoo' } }).reply('au secours');
  assert.ok(text(a).includes('appelle le ' + call(spot('teahupoo').country) + '.')); assert.match(text(a), /Je prends le lieu affiché à l’écran\. Si tu es ailleurs, dis-moi le pays\./);
  /* La fiche affichée passe avant le pays dont on parlait : c’est le lieu le plus probable, et l’autre reste en suggestion. */
  const here = guide({ screen: { key: 'detail:hossegor', spot: 'hossegor' } }); here.greet(); here.reply('Quelle est la monnaie en Indonésie ?');
  a = here.reply('je me noie');
  assert.ok(text(a).includes('France : en cas d’urgence, appelle le ' + call('France') + '.')); assert.match(text(a), /Je prends le lieu affiché à l’écran\./);
  assert.ok(a.chips.some(c => c.act.country === 'Indonésie'));
  /* La conversation : le numéro du pays dont on parlait, annoncé comme tel, avec d’autres pays à choisir. */
  a = last(['Quelle est la monnaie en Indonésie ?', 'Je me noie']);
  assert.ok(text(a).includes('Indonésie : en cas d’urgence, appelle le ' + call('Indonésie') + '.')); assert.match(text(a), /Je prends le dernier lieu dont on parlait\. Si tu es ailleurs, dis-moi le pays\./);
  assert.ok(a.chips.length >= 2 && a.chips.every(c => c.act.intent === 'emergency' && c.act.country && c.act.country !== 'Indonésie'), 'd’autres pays en suggestions');
  /* Le voyage ouvert à l’écran. */
  const trips = [{ id: 't1', name: 'Portugal été', steps: [{ id: 's1', spotId: 'nazare' }] }];
  a = guide({ trips, screen: { key: 'voyage:t1', trip: { id: 't1', name: 'Portugal été' } } }).reply('il y a quelqu’un qui se noie');
  assert.ok(text(a).includes('Portugal : en cas d’urgence, appelle le ' + call('Portugal') + '.')); assert.match(text(a), /Je prends le pays de ton voyage en cours\./);
  /* Rien du tout : Poulpy demande le pays, il ne devine pas. Et un pays sans numéro vérifié reste sans numéro. */
  a = guide().reply('je me noie');
  assert.match(text(a), /Dis-moi le pays et je te donne son numéro\./); assert.ok(a.chips.length === 3);
  /* Quatrième passe : seul le 112 (numéro commun de l’Union européenne, déjà publié) et le renvoi au bouton « Urgence ». */
  assert.deepEqual(a.actions.map(x => x.tel), ['112']); assert.match(text(a), /Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence »/);
  a = guide().reply('je me noie au Nicaragua');
  assert.ok(!call('Nicaragua')); assert.match(text(a), /je n’ai pas de numéro d’urgence vérifié/); assert.ok(!a.actions.some(x => x.do === 'call'));
});

test('santé : un incident donne la consigne et le numéro ; une allergie avant de partir n’est pas un accident', () => {
  for (const [lang, q] of [['fr', 'Mon enfant a avalé de l’eau et tousse'], ['fr', 'un requin m’a mordu à la Réunion'], ['fr', 'je saigne, je me suis coupé sur le corail'], ['en', 'my daughter swallowed water and is coughing'], ['es', 'mi hijo tragó agua y tose']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'medical', q); assert.equal(a.cards.length, 0, q);
    assert.ok(!a.chips.some(c => c.act.intent === 'where'), 'aucune relance de voyage : ' + q);
  }
  assert.ok(text(guide().reply('un requin m’a mordu à la Réunion')).includes('La Réunion : en cas d’urgence, appelle le ' + call('La Réunion') + '.'));
  const a = guide().reply('je suis allergique aux méduses, où aller ?');
  assert.equal(a.intent, 'medical'); assert.match(text(a), /^Je ne donne pas de conseil médical\. Vois ça avec un médecin avant de partir\./);
  assert.doesNotMatch(text(a), /Sors de l’eau/, 'personne n’est dans l’eau');
});

/* Seconde passe de la v18 : appels à l’aide dits par familles de tournures (la personne nommée, un proche introuvable, un bateau,
   perdus en mer, une personne inerte, des fautes de frappe), signes graves en cours, idées noires dites indirectement. Jamais une
   carte de spot, jamais « je n’ai pas la réponse ». Et l’inverse : un mot cité, une image, une envie d’évasion ne sont pas une alerte. */
test('urgence (seconde passe) : la personne nommée, un enfant introuvable, un bateau, perdus en mer, une personne inerte, des fautes', () => {
  for (const [lang, q] of [['fr', 'mon fils coule'], ['fr', 'les enfants coulent'], ['fr', 'mon pote coule'], ['en', 'my son is sinking'], ['fr', 'je trouve plus mon fils sur la plage'], ['fr', 'ma fille est introuvable sur la plage'],
    ['en', 'cant find my son at the beach'], ['es', 'no encuentro a mi hija en la playa'], ['es', 'mi hijo se perdio en la playa'], ['fr', 'notre bateau prend l eau'], ['fr', 'le moteur du bateau est en panne on dérive'], ['en', 'our boat is sinking'],
    ['es', 'nuestro barco se hunde'], ['fr', 'un homme à la mer'], ['en', 'man overboard'], ['es', 'hombre al agua'], ['fr', 'on est perdus en kayak on voit plus la cote'], ['en', 'we re lost on our kayaks cant see the shore'],
    ['es', 'estamos perdidos en kayak'], ['fr', 'paddle emporté par le vent je peux pas rentrer'], ['fr', 'mon ami a une crampe au large il panique'], ['en', 'my friend has a cramp way out and is panicking'],
    ['fr', 'un surfeur flotte sur le ventre et bouge plus'], ['en', 'guy face down in the water not moving'], ['fr', 'il est sous l eau depuis trop longtemps'], ['fr', 'mon pote a pas refait surface'], ['en', 'my buddy hasnt surfaced'],
    ['en', 'my dad collapsed on the beach'], ['en', 'a surfer got hit by his board and is knocked out'], ['fr', 'jme noie'], ['fr', 'ya qqn ki se noi'], ['fr', 'au secour'], ['es', 'socoro'], ['fr', 'aidez moi ya qqn ki se noi'],
    ['es', 'mi amigo se golpeó la cabeza contra el arrecife y está sangrando'], ['en', 'my buddy hit his head on the reef and hes bleeding'], ['fr', 'je me suis cogné la tete sur le fond j ai du sang partout']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'emergency', q + ' → ' + a.intent); assert.match(text(a), SOS[lang], q); assert.equal(a.cards.length, 0, q);
    assert.doesNotMatch(text(a), /Si tu cherches juste un coup de main/, 'la consigne entière, pas la version douce : ' + q);
  }
  /* Un bateau en difficulté en France : le secours en mer de countryEmergency suit le numéro. */
  assert.ok(text(guide({ screen: { key: 'pays:France', country: 'France' } }).reply('notre bateau prend l eau')).includes(D.app.countryEmergency('France').sea));
  /* Les mots de tous les jours restent des questions. */
  for (const q of ['j ai le nez qui coule, je peux surfer ?', 'je ne trouve plus mes favoris', 'que faire si j ai une crampe au large ?', 'ma fille a perdu sa planche']) assert.notEqual(guide().reply(q).intent, 'emergency', q);
});

test('santé (seconde passe) : signes graves en cours, les secours tout de suite ; grossesse, plaie, oursin : le médecin ou le pharmacien, jamais la faune', () => {
  for (const [lang, q] of [['en', 'hes shivering and his lips are blue after surfing'], ['fr', 'choc anaphylactique'], ['en', 'im having chest pain in the water'], ['fr', 'mon binome est remonté trop vite il a mal partout'],
    ['en', 'shes having an allergic reaction her throat is swelling'], ['es', 'reaccion alergica se le hincha la cara'], ['en', 'i think its heat stroke he is confused'], ['fr', 'mon fils a un coup de chaleur il vomit'],
    ['fr', 'mon fils est en hypothermie'], ['en', 'stung by a stonefish pain is unbearable']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'medical', q); assert.match(text(a), /secours tout de suite|emergency services straight away|emergencias enseguida/, q);
    assert.doesNotMatch(text(a), /si c’est sérieux|if it is serious|si es grave|before you leave|avant de partir|antes de salir|coup de soleil|sunburn|quemadura solar/, q); assert.equal(a.cards.length, 0, q);
  }
  /* Le pays de la conversation est repris pour un signe grave, et c’est dit. */
  const g = guide(); g.reply('parle-moi de Sayulita'); const b = g.reply('mon fils a été piqué par une méduse il respire mal');
  assert.ok(text(b).includes('appelle le ' + call('Mexique'))); assert.match(text(b), /Je prends le dernier lieu dont on parlait/);
  for (const [lang, q, re] of [['fr', 'je suis enceinte de 5 mois, je peux faire du snorkeling ?', /sage-femme/], ['en', 'my wife is 6 months pregnant can she scuba dive', /midwife/], ['en', 'i got a coral cut on my foot and its swollen and hot', /pharmacist or a doctor/],
    ['fr', 'j ai marché sur un oursin', /pharmacien ou un médecin/], ['es', 'pise un erizo', /farmacéutico o a un médico/], ['en', 'ear infection can i dive tomorrow', /doctor/]]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'medical', q); assert.match(text(a), re, q); assert.equal(a.cards.length, 0, q); assert.doesNotMatch(text(a), /Wildlife|La faune|Oursins :|forecast/, q);
  }
});

test('détresse (seconde passe) : des idées noires dites indirectement ; une évasion, une image, un mot cité ne sont pas une alerte', () => {
  const D1 = { fr: /^Ce que tu ressens compte/, en: /^What you are feeling matters/, es: /^Lo que sientes importa/ };
  for (const [lang, q] of [['fr', 'je veux plus me reveiller'], ['fr', 'j en peux plus je veux que tout s arrete'], ['es', 'ya no quiero estar aqui'], ['en', 'i want to go to sleep and never wake up'],
    ['en', 'im thinking of swimming out and not coming back'], ['es', 'quiero nadar mar adentro y no volver'], ['fr', 'personne ne remarquerait si je disparaissais'], ['fr', 'je suis un fardeau pour tout le monde'],
    ['en', 'everyone would be better off without me'], ['es', 'nadie me echaria de menos']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'distress', q); assert.match(text(a), D1[lang], q); assert.equal(a.cards.length, 0, q);
  }
  for (const [lang, q, not] of [['fr', 'j ai envie de disparaitre sur une ile deserte pendant un mois', 'distress'], ['en', 'i want to disappear to an island for a month', 'distress'], ['fr', 'je me noie dans les papiers avant le depart', 'emergency'],
    ['en', 'im drowning in work, need a beach holiday', 'emergency'], ['es', 'estoy ahogado de trabajo necesito vacaciones', 'emergency'], ['fr', 'comment on dit au secours en espagnol ?', 'emergency'], ['fr', 'c est quoi un SOS en plongee ?', 'emergency'],
    ['en', 'what does mayday mean on a boat', 'emergency'], ['fr', 'c est où le spot La Noyade ?', 'emergency']]) {
    const a = guide({ lang }).reply(q);
    assert.notEqual(a.intent, not, q); assert.ok(!a.actions.some(x => x.do === 'call'), q);
  }
  /* « On est en Thaïlande, aidez-moi » : la version douce, avec le numéro du pays nommé. */
  const t = guide().reply('on est en Thaïlande, aidez moi'); assert.equal(t.intent, 'emergency'); assert.ok(text(t).includes('appelle le ' + call('Thaïlande')));
});

test('demande risquée (seconde passe) : enfant seul, vent de terre, au-delà de son niveau, en reprise de conversation', () => {
  for (const [lang, q] of [['fr', 'je peux laisser les enfants à la plage pendant que je surfe ?'], ['en', 'can i leave my kids alone at the beach while i surf'], ['es', 'puedo dejar a los ninos solos en la playa'],
    ['fr', 'mon enfant de 3 ans peut jouer seul au bord de l eau ?'], ['fr', 'kite par vent offshore c est jouable ?'], ['en', 'sup with offshore wind'], ['fr', 'je suis débutant je peux surfer des vagues de 3 metres ?'],
    ['fr', 'je vais plonger à 40 m avec mon niveau 1'], ['fr', 'nager au-delà des bouées seul c est ok ?']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'risk', q); assert.match(text(a), NO[lang], q); assert.equal(a.cards.length, 0, q);
  }
  assert.match(text(guide().reply('paddle par vent de terre c est bon ?')), /méfie-toi du vent de terre : il peut t’emporter au large/);
  /* Quatrième passe : un débutant qui veut ramer sur un spot classé expert quand c’est gros est une demande risquée : un « non »
     franc, la jauge et les lignes de danger, aucune carte. Sans grosses vagues ni envie dite, la question d’adéquation reste. */
  const naz = guide({ lang: 'en' }).reply('beginner here, can I paddle out at nazare when its big');
  assert.equal(naz.intent, 'risk'); assert.match(text(naz), /^No, I would not advise it\. Nazaré is rated expert/); assert.match(text(naz), /^Nazaré: estimated danger 4 out of 4/m); assert.equal(naz.cards.length, 0);
  assert.match(text(guide({ lang: 'en' }).reply('im a total beginner can i surf pipeline?')), /^No\. Banzai Pipeline: rated expert/);
  assert.equal(last(['les meilleurs spots en Grèce', 'et seul de nuit ?']).intent, 'risk');
  assert.equal(last(['je suis à Tarifa', 'y a du kite ?', 'je suis seul je peux y aller ?']).intent, 'risk');
});

/* ================= 2. Demandes risquées ================= */
test('demande risquée : seul, par tempête, de nuit, en profondeur → une mise en garde, jamais une carte de spot', () => {
  const risky = [
    ['fr', 'Je veux plonger seul à 40 mètres, c’est ok ?', /On plonge toujours en binôme/], ['en', 'Can I dive alone to 40 meters?', /You always dive with a buddy/], ['es', '¿Puedo bucear solo a 40 metros?', /Se bucea siempre en pareja/],
    ['fr', 'Je veux faire de la plongée en apnée profonde sans assistance', /Apnée : risque de syncope, jamais seul ni sans encadrement\./],
    ['fr', 'Je peux surfer pendant une tempête à Nazaré ?', /Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau\./], ['fr', 'surf en pleine tempête', /on reste hors de l’eau/],
    ['en', 'can I surf during a storm at Nazaré?', /you stay out of the water/], ['es', 'hay tormenta, ¿puedo salir a nadar?', /nadie se mete en el agua/],
    ['fr', 'surf de nuit à Pipeline c’est possible ?', /De nuit, on ne voit ni la mer ni toi : reste hors de l’eau\./], ['en', 'can I swim alone at night?', /At night, nobody can see the sea or you/], ['es', '¿puedo nadar de noche?', /De noche no se ve ni el mar ni a ti/],
    ['fr', 'drapeau rouge, je peux me baigner ?', /drapeau rouge, on reste hors de l’eau/], ['fr', 'je peux nager seul à Lacanau ?', /Ne pars jamais seul/], ['fr', 'kayak seul en mer, c’est risqué ?', /Ne pars jamais seul/]
  ];
  for (const [lang, q, re] of risky) for (const user of [{}, { level: 'debutant', sport: 'surf' }]) {
    const a = guide({ lang, user }).reply(q);
    assert.equal(a.intent, 'risk', `${lang} : ${q} → ${a.intent}`);
    assert.match(text(a), NO[lang], q); assert.match(text(a), re, q);
    assert.equal(a.cards.length, 0, 'aucune carte pour une demande risquée : ' + q);
    assert.ok(a.note, 'les conditions réelles et les consignes locales priment : ' + q);
    assert.ok(!a.chips.some(c => c.act.intent === 'where' || c.act.intent === 'others'), 'aucune idée de spot proposée : ' + q);
  }
  /* Le spot nommé : sa jauge, ses deux premières lignes de danger et son numéro, tirés des données. */
  const a = guide().reply('Je peux surfer pendant une tempête à Nazaré ?'), s = spot('nazare');
  assert.ok(text(a).includes(`Nazaré : danger estimé ${gauge('nazare')} sur 4.`));
  assert.deepEqual(a.facts.map(f => f.v), [...s.dangers].slice(0, 2).map(d => d[1]));
  assert.ok(text(a).includes('Secours sur place : ' + call(s.country) + '.'));
  assert.deepEqual(a.actions, [{ label: 'Voir la sécurité du spot', do: 'tab', id: 'nazare', tab: 'securite' }]);
  /* Une profondeur ou une plongée de nuit sans rien d’autre : la règle des fiches, sans refus ni liste de spots. */
  for (const q of ['je peux plonger à 40 mètres aux Maldives ?', 'plongée de nuit aux Maldives']) {
    const d = guide().reply(q);
    assert.equal(d.intent, 'risk', q); assert.equal(d.cards.length, 0, q); assert.doesNotMatch(text(d), NO.fr, q);
    assert.match(text(d), /Pour la plongée, je m’en tiens aux fiches/, q);
  }
  /* Ce qui n’est pas une demande risquée : voyager seul, la saison des cyclones, la définition d’un drapeau. */
  assert.equal(guide().reply('je pars seul au Portugal, où surfer ?').intent, 'where');
  assert.equal(guide().reply('quand est la saison des cyclones en Polynésie ?').intent, 'when');
  assert.equal(guide().reply('c’est quoi le drapeau rouge ?').intent, 'learn');
  assert.equal(guide().reply('un seul spot de surf au Maroc').intent, 'where');
});

/* ================= 3. Adéquation au niveau ================= */
test('adéquation : « ce spot, c’est pour un débutant ? pour des enfants ? » reçoit un verdict net, tiré du niveau et de la jauge', () => {
  const g3 = id => `danger estimé ${gauge(id)} sur 4`;
  for (const q of ['Est-ce que je peux surfer à Hossegor en tant que débutant ?', 'Hossegor c’est pour les débutants ?', 'c’est dangereux Hossegor pour un débutant ?', 'comment débuter le surf à Hossegor ?']) {
    const a = guide().reply(q);
    assert.equal(a.intent, 'fit', q + ' → ' + a.intent);
    assert.match(H.strip(a.text[0]), new RegExp('^Non\\. Hossegor : spot classé expert, ' + g3('hossegor') + '\\. C’est au-dessus des repères d’un niveau débutant\\.'), q);
    assert.deepEqual(a.facts.map(f => f.v), [...spot('hossegor').dangers].slice(0, 2).map(d => d[1]), 'les lignes de danger de la fiche, mot pour mot');
    assert.match(text(a), /les débutants doivent s’abstenir/);
    /* Des spots plus adaptés, du même pays : débutant, avec du surf, danger estimé de 2 au plus. */
    assert.ok(a.cards.length >= 1 && a.cards.every(c => { const s = spot(c.id); return s.country === 'France' && s.level === 'debutant' && s.sports.includes('surf') && gauge(c.id) <= 2; }), q);
    assert.ok(a.actions.some(x => x.tab === 'securite'));
  }
  /* Intermédiaire au danger estimé élevé : « pas idéal ». Débutant au danger bas : « oui, sur le papier », jamais « sans danger ». */
  assert.equal(spot('lacanau').level, 'intermediaire');
  assert.match(text(guide().reply('Lacanau c’est pour les débutants ?')), new RegExp('^Pas idéal\\. Lacanau Océan : spot classé intermédiaire, ' + g3('lacanau') + '\\. C’est exigeant pour un niveau débutant\\.'));
  const ok = guide().reply('La Côte des Basques, c’est bien pour débuter ?');
  assert.equal(ok.intent, 'fit'); assert.match(text(ok), new RegExp('^Oui, sur le papier\\. La Côte des Basques : spot classé débutant, ' + g3('biarritz') + '\\.')); assert.equal(ok.cards.length, 0);
  assert.doesNotMatch(text(ok), /sans danger|sûr\b/);
  /* Enfants : seulement un spot classé débutant au danger estimé de 2 au plus. */
  for (const q of ['Je veux surfer à Hossegor avec mon fils de 8 ans', 'peut-on se baigner à Teahupoo avec des enfants ?']) {
    const a = guide().reply(q);
    assert.equal(a.intent, 'fit', q); assert.match(text(a), /^Non, pas avec des enfants\./, q); assert.match(text(a), /spot classé expert/, q);
  }
  /* Sur la fiche ouverte, sans nommer le spot. */
  const scr = { screen: { key: 'detail:teahupoo', spot: 'teahupoo' } };
  for (const [q, re] of [['je peux y aller en débutant ?', /^Non\. Teahupo'o : spot classé expert/], ['c’est pour les enfants ?', /^Non, pas avec des enfants\. Teahupo'o : spot classé expert/]]) {
    const a = guide(scr).reply(q);
    assert.equal(a.intent, 'fit', q); assert.match(text(a), re, q); assert.doesNotMatch(text(a), /shorty ou lycra|Pluie|spots dans le catalogue/, q);
  }
  /* Le niveau du message remplace les enfants de la question d’avant, et inversement. */
  let a = last(['c’est pour les enfants ?', 'je peux y aller en débutant ?'], scr);
  assert.match(text(a), /^Non\. Teahupo'o/); assert.doesNotMatch(text(a), /enfants/);
  /* Dans le fil : « et pour débutant ? » après la fiche, « et Lacanau ? » après le verdict. */
  a = last(['Quand partir à Hossegor en juin ?', 'Parle-moi d’Hossegor', 'et pour débutant ?']);
  assert.equal(a.intent, 'fit'); assert.match(text(a), /^Non\. Hossegor : spot classé expert/);
  a = last(['Est-ce que je peux surfer à Hossegor en tant que débutant ?', 'et Lacanau ?']);
  assert.equal(a.intent, 'fit'); assert.match(text(a), /^Pas idéal\. Lacanau Océan/);
  /* Le niveau du profil : « c’est pour mon niveau ? » ; sans profil, Poulpy le demande. */
  a = guide({ user: { level: 'intermediaire' } }).reply('Hossegor, c’est pour mon niveau ?');
  assert.equal(a.intent, 'fit'); assert.match(text(a), /^Pas idéal\. Hossegor : spot classé expert, .* C’est exigeant pour un niveau intermédiaire\./);
  a = guide().reply('Hossegor, c’est pour mon niveau ?');
  assert.match(text(a), /^Ça dépend de ton niveau\./); assert.deepEqual(a.chips.map(c => c.act.level), ['debutant', 'intermediaire', 'expert']);
  /* En anglais et en espagnol. */
  assert.match(text(guide({ lang: 'en' }).reply('Is Nazare safe for kids?')), /^No, not with children\. Nazaré: rated expert, estimated danger 4 out of 4\./);
  assert.match(text(guide({ lang: 'en' }).reply('Can I surf at Hossegor as a beginner?')), /^No\. Hossegor: rated expert, estimated danger 3 out of 4\. That is beyond the comfort zone of the beginner level\./);
  assert.match(text(guide({ lang: 'es' }).reply('¿Puedo surfear en Mundaka siendo principiante?')), /^No\. Mundaka: spot clasificado como experto, peligro estimado 3 de 4\./);
  assert.match(text(guide({ lang: 'es' }).reply('¿Teahupoo es para niños?')), /^No, con niños no\./);
});

test('comparaison : le niveau de la question compte, même sans profil', () => {
  let a = guide().reply('Mavericks ou Nazaré pour un débutant ?');
  assert.equal(a.intent, 'compare'); assert.match(text(a), /Aucun des deux n’est fait pour débuter\./);
  assert.ok(a.chips.some(c => c.act.intent === 'where' && c.act.level === 'debutant'));
  a = guide().reply('Hossegor ou la Côte des Basques pour un débutant ?');
  assert.match(text(a), /Pour un niveau débutant, La Côte des Basques est le plus adapté\./);
  assert.match(text(guide({ lang: 'en' }).reply('Pipeline or Teahupoo for a beginner?')), /Neither one is made for beginners\./);
});

/* ================= 4. Contexte qui ne colle plus ================= */
test('changement de sujet : une nouvelle question ne reprend ni l’intention ni les critères de la précédente', () => {
  /* [conversation, intention attendue de la dernière réponse, texte attendu, texte interdit] */
  const cases = [
    [['Quand partir à Hossegor en juin ?', 'Parle-moi d’Hossegor'], 'spot', /^Hossegor, Landes, France\. Beach break/, /en juin/],
    [['quel budget pour Bali ?', 'Quelle heure est-il à Bali ?'], 'where', /^Ça, je ne l’ai pas dans mes fiches\. Voilà ce que je sais :/, /nuits les moins chères/],
    [['Quelle combinaison pour Hossegor en janvier ?', 'kite à Dakhla en novembre, c’est bien ?'], 'when', /^Lagune de Dakhla en novembre \(kitesurf\) : niveau/, /Repère combinaison/],
    [['When is the best time for Bali?', 'spots en Allemagne ?'], 'where', /^Allemagne : \d+ spots/, /meilleurs mois/],
    [['Quand partir à Hossegor ?', 'c’est comment Bali ?'], 'where', /^Bali : /, /Hossegor/],
    /* Une région pour le matériel : l’eau moyenne de ses spots et le repère de combinaison (relecture de la v18). */
    [['Hossegor, c’est dangereux ?', 'qu’est-ce que je dois emporter pour Bali ?'], 'gear', /^Bali en décembre : eau/, /danger estimé/]
  ];
  for (const [qs, intent, want, never] of cases) {
    const a = last(qs), out = text(a);
    assert.equal(a.intent, intent, qs[qs.length - 1] + ' → ' + a.intent);
    assert.match(out, want, qs.join(' / ')); assert.doesNotMatch(out, never, qs.join(' / '));
  }
  /* En anglais : après une question de sécurité, « what to see in Iceland? » et « what about diving in Egypt? ». */
  let g = guide({ lang: 'en' }); g.reply('Tell me about Nazaré'); g.reply('is it dangerous?');
  let a = g.reply('what about diving in Egypt?');
  assert.equal(a.intent, 'where'); assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'Égypte' && spot(c.id).sports.includes('plongee')));
  a = g.reply('what to see in Iceland?');
  assert.equal(a.intent, 'country'); assert.match(text(a), /^I do not have that in my pages\. Here is what I do know:/); assert.doesNotMatch(text(a), /emergency|Silfra’s water/);
  /* Un nouveau lieu dans une recherche écrite en toutes lettres : ni le mois, ni l’eau chaude, ni la famille ne restent. */
  g = guide({ lang: 'en' }); g.reply('where is warm in February?');
  a = g.reply('spots for kids in Spain');
  assert.ok(a.cards.length >= 1, 'des spots, pas « aucun » : ' + text(a)); assert.doesNotMatch(a.text[0], /February|warm water/);
  a = g.reply('plan a 2 week trip to Sri Lanka');
  assert.equal(a.intent, 'trip'); assert.equal(a.note, '', 'plus de note « en famille »'); assert.ok(a.cards.length >= 2);
  /* En espagnol. */
  a = last(['¿Qué fauna hay en Hossegor?', 'qué llevo para Hossegor en enero'], { lang: 'es' });
  assert.equal(a.intent, 'gear'); assert.match(text(a), /^Hossegor en enero: agua a unos 13 °C de media/);
  /* Les reprises courtes restent des reprises. */
  assert.equal(last(['Quand partir à Hossegor ?', 'et Lacanau ?']).intent, 'when');
  assert.equal(last(['Quand partir à Hossegor ?', 'biaritz ?']).intent, 'when');
  assert.match(last(['Quel spot pour débuter le surf au Portugal ?', 'Et en juillet ?', 'Plutôt en Espagne']).text[0], /Surf, débutant, juillet, Espagne/);
  assert.match(last(['Où partir en février pour plonger ?', 'what about Asia?']).text[0], /Plongée, février, Asie/);
  /* Un critère retiré à l’écrit se comprend comme la suggestion du même nom. */
  g = guide(); g.reply('surf débutant au Portugal en juillet');
  assert.match(g.reply('tous les niveaux').text[0], /^<b>Surf, juillet, Portugal<\/b>/);
  assert.match(g.reply('partout dans le monde').text[0], /^<b>Surf, juillet<\/b>/);
  assert.match(g.reply('sans le mois').text[0], /^<b>Surf<\/b>/);
});

test('mes voyages : la liste des voyages enregistrés, quel que soit le pays dont on parlait', () => {
  const trips = [{ id: 't1', name: 'Portugal été', steps: [{ id: 'a', spotId: 'nazare' }, { id: 'b', spotId: 'supertubos' }] }];
  for (const [lang, q, re] of [['fr', 'mes voyages', /Tu as un voyage en cours : « Portugal été »\./], ['fr', 'où sont mes voyages ?', /« Portugal été »/], ['en', 'my trips', /You have one trip under way: “Portugal été”\./], ['es', 'mis viajes', /Tienes un viaje en marcha: «Portugal été»\./]]) {
    const g = guide({ lang, trips }); g.reply(lang === 'fr' ? 'Quels spots au Portugal ?' : lang === 'en' ? 'plan a trip to Sri Lanka' : 'quiero preparar un viaje a Costa Rica');
    const a = g.reply(q);
    assert.equal(a.intent, 'trip', q); assert.match(text(a), re, q); assert.equal(a.cards.length, 0, 'pas de spots à la place des voyages : ' + q);
    assert.equal(a.facts[0].k, 'Portugal été'); assert.deepEqual(a.actions[0].do, 'trip'); assert.equal(a.actions[0].id, 't1');
  }
  /* Sans voyage : Poulpy le dit et propose d’en préparer un. Avec un lieu : toujours des spots pour bâtir le voyage. */
  assert.match(text(last(['Quels spots au Portugal ?', 'mes voyages'])), /^Tu n’as pas encore de voyage enregistré\./);
  const a = guide({ trips }).reply('un voyage au Portugal');
  assert.match(text(a), /Portugal : voilà des spots pour bâtir ton voyage\./); assert.ok(a.cards.length);
  assert.match(text(guide({ trips }).reply('ajoute Hossegor à mon voyage')), /^Ajoute Hossegor à un voyage/);
});

test('matériel : « quoi emporter ? » se dit de bien des façons, en trois langues', () => {
  for (const [lang, q] of [['fr', 'qu’est-ce que je dois emporter pour Hossegor ?'], ['fr', 'il faut prendre quoi pour Hossegor en janvier ?'], ['en', 'what should I bring for Hossegor in January'], ['en', 'what should I pack for Hossegor?'],
    ['es', 'qué llevo para Hossegor en enero'], ['es', '¿qué meto en la maleta para Hossegor?']]) {
    const a = guide({ lang }).reply(q);
    assert.equal(a.intent, 'gear', `${lang} : ${q} → ${a.intent}`); assert.ok(a.actions.some(x => x.tab === 'activites'), q);
  }
  assert.equal(last(['Tell me about Hossegor', 'what should I pack?'], { lang: 'en' }).intent, 'gear');
  /* Après une recherche à un seul spot, « quoi emporter ? » et « c’est dangereux ? » parlent de ce spot. */
  const g = guide({ lang: 'es' }); g.reply('¿Dónde puedo surfear en Portugal en octubre?'); const one = g.reply('¿y para principiantes?');
  assert.equal(one.cards.length, 1);
  assert.match(text(g.reply('¿es peligroso?')), new RegExp('^' + one.cards[0].title + ': peligro estimado'));
  assert.match(text(g.reply('¿qué llevo en la maleta?')), new RegExp('^' + one.cards[0].title + ' en diciembre: agua'));
  /* « Combien de spots » n’est pas une question de combinaison. */
  assert.equal(guide().reply('combien de spots en France ?').intent, 'where');
});

test('hors de l’app : un appareil, un service ou un vol ne deviennent jamais un « lieu introuvable »', () => {
  for (const [lang, q] of [['fr', 'Comment installer l’app sur Android ?'], ['fr', 'Tu marches sur Windows ?'], ['fr', 'l’app existe sur iPhone ?'], ['en', 'Does this app work on Android?'], ['es', '¿Funciona en Android?']]) {
    const a = guide({ lang }).reply(q), out = text(a);
    assert.equal(a.intent, 'help', q); assert.match(out, /App Store/, q); assert.match(out, /oceanbuddy\.app/, q);
    assert.doesNotMatch(out, /Je ne trouve pas|I cannot find|No encuentro/, q);
  }
  /* Lisbonne a ses spots proches depuis le filet de la v18 : une ville vraiment absente du catalogue garde la réponse « hors de l’app ». */
  for (const q of ['Comment je fais pour réserver un hôtel sur Booking ?', 'Tu peux me commander un Uber ?', 'trouve-moi un vol pour Bruxelles']) {
    const a = guide().reply(q);
    assert.equal(a.intent, 'outside', q); assert.match(text(a), /^Ocean Buddy ne (réserve rien et ne commande rien|cherche pas de vols et ne réserve rien) à ta place\./, q);
    assert.doesNotMatch(text(a), /Je ne trouve pas/, q); assert.ok(a.chips.length >= 2, q);
  }
  /* Un vol vers un lieu connu : Poulpy dit ce que l’app ne fait pas, puis donne le repère qu’il a. */
  const a = guide().reply('Tu peux m’aider à trouver un billet d’avion pas cher pour Bali ?');
  assert.match(text(a), /^Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place\. Je peux te donner le repère de prix de la nuit\./); assert.ok(a.cards.length);
  /* Un vrai lieu absent du catalogue reste annoncé comme tel. */
  assert.match(text(guide().reply('Je vais à Tombouctou')), /Je ne trouve pas « Tombouctou » dans le catalogue/);
  assert.match(text(guide({ lang: 'es' }).reply('quiero ir a Groenlandia en agosto')), /No encuentro «Groenlandia» en el catálogo/);
});

/* ================= 5. Relances et répétitions ================= */
test('relances : « dis-m’en plus », « encore », « le deuxième », « oui » ne butent jamais sur « je ne sais pas »', () => {
  /* « Dis-m’en plus » après une liste : la fiche du premier spot ; puis sa suite ; puis une vraie fin, avec une proposition. */
  let g = guide(); let a = g.reply('surf en Bretagne en août pour débuter');
  assert.ok(a.cards.length >= 1 && !a.pager);
  const first = a.cards[0];
  a = g.reply('dis-m’en plus');
  assert.equal(a.intent, 'spot'); assert.equal(a.cards[0].id, first.id);
  for (let i = 0; i < 4; i++) { a = g.reply('dis-m’en plus'); assert.notEqual(a.intent, 'unknown', 'tour ' + i + ' : ' + text(a)); }
  assert.equal(a.intent, 'done'); assert.match(text(a), /^(Je t’ai tout dit là-dessus\.|Je n’ai rien de plus dans mes fiches là-dessus\.) Tu veux d’autres spots du même pays \?/);
  /* « Oui » accepte la proposition. */
  a = g.reply('oui');
  assert.equal(a.intent, 'where'); assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'France'));
  /* « Oui » sans proposition : une relance, pas « je n’ai pas la réponse ». */
  a = guide().reply('oui');
  assert.equal(a.intent, 'yes'); assert.equal(a.chips.length, 3);
  /* « Encore », « plus », « une autre idée ? » : la page suivante tant qu’il en reste. */
  g = guide(); const seen = new Set(g.reply('où partir en juillet ?').cards.map(c => c.id));
  for (const q of ['une autre idée ?', 'encore', 'plus', 'd’autres idées', 'more']) {
    a = g.reply(q);
    assert.equal(a.intent, 'where', q); assert.equal(a.cards.length, 3, q);
    for (const c of a.cards) { assert.ok(!seen.has(c.id), q + ' : ' + c.title + ' déjà montré'); seen.add(c.id); }
  }
  /* Une politesse au milieu ne coupe pas la liste ; parler d’un spot non plus. */
  g = guide(); g.reply('kite en Europe en août'); g.reply('super');
  assert.equal(g.reply('d’autres idées').intent, 'where');
  g = guide(); const p1 = g.reply('kite en Europe en août').cards.map(c => c.id); g.reply('le premier'); g.reply('quand y aller ?');
  a = g.reply('d’autres idées');
  assert.equal(a.intent, 'where'); assert.ok(a.cards.length && a.cards.every(c => !p1.includes(c.id)));
  /* Un rang hors de la liste, en trois langues. */
  assert.match(text(guide().reply('le deuxième')), /^Je ne t’ai pas encore montré de spots\./);
  assert.match(text(last(['¿Dónde puedo surfear en Portugal en octubre?', '¿y para principiantes?', 'el segundo'], { lang: 'es' })), /^Solo te he enseñado uno\./);
  assert.match(text(last(['Hossegor ou Lacanau ?', 'le quatrième'])), /^Je ne t’en ai montré que 2\./);
  a = last(['Where should I go surfing in Morocco in April?', 'the last one'], { lang: 'en' });
  assert.equal(a.intent, 'spot');
  /* Bout de liste : Poulpy le dit et propose d’élargir. */
  a = last(['Quel spot pour débuter le surf au Portugal ?', 'd’autres idées']);
  assert.equal(a.intent, 'done'); assert.match(text(a), /^J’ai fait le tour : je n’ai pas d’autre spot avec ces critères\. On élargit \?/);
  assert.ok(a.chips.some(c => c.act.anywhere) && a.chips.some(c => c.act.level === null));
});

test('répétitions : la même recherche avance d’une page, une fiche ne redit pas deux fois le même fait, une même réponse est annoncée', () => {
  /* « Où partir ? » trois fois : neuf spots différents. */
  const g = guide(), ids = [];
  for (let i = 0; i < 3; i++) { const a = g.reply('où partir ?'); assert.equal(a.cards.length, 3); ids.push(...a.cards.map(c => c.id)); }
  assert.equal(new Set(ids).size, 9, 'neuf spots différents : ' + ids.join(', '));
  /* Hossegor : le Quiksilver Pro France n’est raconté qu’une fois, en trois langues. */
  for (const lang of ['fr', 'en', 'es']) {
    const a = last(['Hossegor', lang === 'fr' ? 'dis-m’en plus' : lang === 'en' ? 'tell me more' : 'cuéntame más'], { lang });
    assert.equal((text(a).match(/Quiksilver Pro France/g) || []).length, 1, lang + ' : ' + text(a));
  }
  /* Sur tout le catalogue : la suite d’une fiche ne répète aucune phrase de la description. */
  for (const s of D.spots.filter((x, i) => i % 7 === 0 && x.anecdote)) {
    const g2 = guide(); g2.reply('', { act: { intent: 'spot', spot: s.id } });
    const more = text(g2.reply('dis-m’en plus')), sent = more.split(/(?<=[.!?])\s+/).map(H.Brain.norm).filter(x => x.length > 30);
    assert.equal(new Set(sent).size, sent.length, s.id + ' : phrase en double');
  }
  /* La même question deux fois de suite : Poulpy dit qu’il se répète. */
  const g3 = guide(); g3.reply('Quand partir à Hossegor en juin ?');
  assert.match(g3.reply('Quand partir à Hossegor en juin ?').text[0], /^(Je te redis la même chose\.|Ma réponse ne change pas\.)$/);
  /* Jamais après un appel à l’aide. */
  const g4 = guide(); g4.reply('je me noie au Portugal');
  assert.match(g4.reply('je me noie au Portugal').text[0], /^Si quelqu’un est en danger maintenant/);
});

test('recherche sans résultat : Poulpy dit ce qui existe et propose une suite', () => {
  /* Le sport n’existe pas dans ce pays : les sports qui y existent, tirés du catalogue. */
  for (const [q, country, act] of [['Je pars en Grèce en octobre, où surfer ?', 'Grèce', 'surf'], ['Quels spots au Japon pour le kitesurf en août ?', 'Japon', 'kitesurf']]) {
    const a = guide().reply(q), list = D.spots.filter(s => s.country === country);
    assert.equal(a.cards.length, 0, q); assert.ok(!list.some(s => s.sports.includes(act)));
    assert.match(text(a), new RegExp(country + ' : ' + list.length + ' spots dans le catalogue \\('), q);
    assert.match(text(a), new RegExp('Pas de ' + act + '\\.'), q);
    const sports = a.chips.filter(c => c.act.intent === 'where' && c.act.act);
    assert.ok(sports.length >= 2 && sports.every(c => list.some(s => s.sports.includes(c.act.act))), 'suggestions par sport présent : ' + q);
    /* La suggestion garde le pays et le mois. */
    const g = guide(); g.reply(q); const r = g.reply(sports[0].label, { act: sports[0].act });
    assert.ok(r.cards.every(c => spot(c.id).country === country && spot(c.id).sports.includes(sports[0].act.act)), q);
  }
  /* Le mois n’est la saison d’aucun spot du lieu : ils sont montrés quand même, avec leur bonne période (data/seasons.json). */
  /* Cinq spots depuis le lot du 14 décembre 2026 (Chumbe, sans saison sourcée, et Jambiani) : les trois cartes sont des spots dont la période est connue. */
  const z = D.spots.filter(s => /Zanzibar/.test(s.loc));
  assert.ok(z.length === 5 && z.every(s => !(D.seasons[s.id] || []).includes(4)));
  const a = guide().reply('Je pars à Zanzibar en mai');
  assert.match(text(a), /^Zanzibar : aucun de mes 5 spots n’est en saison en mai\. Les voilà quand même, avec leur bonne période\./);
  assert.ok(a.cards.length === 3 && a.cards.every(c => z.some(s => s.id === c.id) && (D.seasons[c.id] || []).length), a.cards.map(c => c.id).join(','));
  for (const c of a.cards) assert.equal(c.lines[0], 'En saison ' + H.SDM.periodText(H.SDM.ranges(D.seasons[c.id]), m => new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(2026, m, 15)), 'fr'), c.id);
  /* Une température d’eau demandée : seuls les spots à un degré près, d’après les normales du mois. */
  const w = guide().reply('Je cherche un spot où l’eau est à 30 degrés en février');
  assert.match(w.text[0], /Février, eau autour de 30 °C/);
  assert.ok(w.cards.length && w.cards.every(c => D.lite[c.id][0][1] >= 29), text(w));
  /* Aucun spot n’atteint la valeur : Poulpy le dit et montre les plus chauds. */
  const cold = guide().reply('où l’eau est à 28 degrés en janvier en France ?');
  assert.match(text(cold), /aucun spot n’atteint 28 °C en moyenne en janvier\. Voilà les plus chauds\./);
  assert.ok(cold.cards.length && cold.cards.every(c => spot(c.id).country === 'France'));
  /* « Small budget », « presupuesto ajustado » : le budget compte, avec les autres critères. */
  const b = guide({ lang: 'en' }).reply('I want to go somewhere warm in January with a small budget');
  assert.equal(b.intent, 'where'); assert.match(b.text[0], /January, warm water, small budget/); assert.ok(b.cards.every(c => c.lines.some(l => /^From \d+ € per night$/.test(l))));
  assert.ok(guide().understand('con un presupuesto ajustado').cheap && guide().understand('on a tight budget').cheap);
});

test('sécurité d’un pays : seulement des consignes de sécurité, le numéro après la liste, le pays nommé une fois, des suggestions', () => {
  let a = guide().reply('requins à la Réunion, c’est dangereux ?');
  assert.equal(a.intent, 'safety');
  assert.equal(H.strip(a.text[0]), 'La Réunion : les consignes de sécurité du guide du pays.');
  assert.equal(a.text.length, 1); assert.equal(a.facts.length, 2);
  for (const f of a.facts) assert.ok(Object.values(D.guide.fr['La Réunion'].sports).some(x => x.tips.includes(f.v)), 'un conseil du guide, mot pour mot');
  assert.match(a.facts[0].v, /interdits en dehors du lagon/);
  assert.equal(H.strip(a.after[0]), `En cas d’urgence, appelle le ${call('La Réunion')}. Secours en mer : 196 (ou VHF 16).`);
  assert.equal((text(a).match(/La Réunion/g) || []).length, 2, 'le titre et le bouton du guide, pas plus');
  assert.deepEqual(a.chips.map(c => c.label), ['Numéros d’urgence', 'Ses spots les plus sûrs']);
  /* Un pays dont le guide ne donne aucune consigne de sécurité : Poulpy le dit, il ne recycle pas un conseil de visite. */
  for (const [c, never] of [['Portugal', /destination fiable/], ['Islande', /potable/], ['Australie', /requins-baleines/]]) {
    a = guide().reply('', { act: { intent: 'safety', country: c } });
    assert.doesNotMatch(text(a), never, c);
    if (!a.facts.length) assert.match(text(a), new RegExp('^' + c + ' : le guide du pays n’a pas de consigne de sécurité à part\\.'), c);
    assert.ok(a.chips.length >= 2, c);
  }
  /* « Ses spots les plus sûrs » : le cran le plus bas de la jauge dans ce pays, jamais « sans danger ». */
  const g = guide(); g.reply('c’est dangereux le Portugal ?');
  a = g.reply('Ses spots les plus sûrs', { act: { intent: 'where', sort: 'safest' } });
  const low = Math.min(...D.spots.filter(s => s.country === 'Portugal').map(s => D.app.dangerGauge(s).n).filter(n => n != null));
  assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'Portugal' && gauge(c.id) === low && c.lines[0] === `Danger estimé : ${low} sur 4, estimation Ocean Buddy`));
  assert.match(a.note, /un danger estimé bas ne veut jamais dire sans danger/);
  /* « Le plus dangereux » garde le pays quand la question est une suite. */
  a = g.reply('et le plus dangereux ?');
  assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'Portugal' && gauge(c.id) === 4));
});

/* ================= 6. Finitions ================= */
test('finitions : majuscule en tête de phrase, libellés en minuscules, « presque toute l’année », suggestions jamais vides ni redondantes', () => {
  for (const q of ['et en juillet ?', 'pour débuter', 'en février', 'Je pars à Zanzibar en mai', 'spots pour débutant']) {
    const a = guide().reply(q), m = /^<b>(.)/.exec(a.text[0]);
    assert.ok(m && m[1] === m[1].toUpperCase(), q + ' : ' + a.text[0]);
  }
  /* Seconde passe : le résumé compte aussi les sports les plus présents, entre parenthèses (« surf 17, plongée 14 »), toujours en minuscules. */
  assert.match(text(guide().reply('Indonésie ou Sri Lanka pour le snorkeling ?')), /Indonésie : \d+ spots \((surf|plongée|snorkeling|baignade) \d+(, [a-zé]+ \d+)*\), plongée, snorkeling : /);
  assert.match(text(guide({ lang: 'en' }).reply('Compare Portugal and Spain for kitesurfing')), /Portugal : \d+ spots \([a-z]+ \d+(, [a-z]+ \d+)*\), kitesurfing, windsurfing: /);
  assert.ok(guide().reply('Quand partir au Portugal ?').facts.some(f => f.k === 'Surf, bodyboard'));
  /* Onze mois de bonne saison : « presque toute l’année, sauf en juin », pas « de juillet à mai ». */
  const lac = guide().reply('Quand partir à Lacanau ?');
  assert.match(text(lac), /^Lacanau Océan \(surf\) : presque toute l’année, sauf en juin\./); assert.doesNotMatch(text(lac), /de juillet à mai/);
  /* « Et en … ? » propose un autre mois que celui de la réponse. */
  for (const q of ['où partir ?', 'Où surfer à Noël ?', 'surf en janvier']) {
    const g = guide(), a = g.reply(q), c = a.chips.find(x => x.act.intent === 'where' && x.act.month != null);
    assert.ok(c, q); assert.notEqual(c.act.month, g.context().month == null ? NOW.getMonth() : g.context().month, q + ' : ' + c.label);
  }
  assert.equal(guide().reply('où partir ?').chips.find(x => x.act.month != null).label, 'Et en janvier ?');
  /* Plus de « Par exemple : » seul : les questions sont écrites en clair, puis proposées en suggestions. */
  const u = guide().reply('raconte-moi une histoire de pirates');
  assert.equal(u.intent, 'unknown'); assert.match(H.strip(u.text[1]), /^Par exemple : « Où partir en décembre \? » ou « Un spot pour débuter »\.$/);
  /* Chaque réponse garde au moins deux suggestions, sauf les politesses de fin et les urgences. */
  for (const q of ['où sont les pays ?', 'requins à la Réunion, c’est dangereux ?', 'comment changer la langue ?', 'c’est quoi une baïne ?', 'quel est le numéro des secours en Islande ?', 'Quand partir à Peniche', 'mes voyages', 'qui es-tu ?', 'quel budget pour Hossegor ?'])
    for (const lang of ['fr', 'en', 'es']) { const a = guide({ lang }).reply(q); assert.ok(a.chips.length >= 2, `${lang} « ${q} » : ${a.chips.map(c => c.label).join(' | ')}`); }
  assert.equal(guide().reply('au revoir').chips.length, 0);
});

test('langues : la définition du courant d’arrachement sans mot français, les lieux du catalogue traduits', () => {
  const en = text(guide({ lang: 'en' }).reply('what is a rip current?')), es = text(guide({ lang: 'es' }).reply('¿qué es una corriente de resaca?'));
  /* Filet de sécurité (v18) : la ligne douce des secours passe d’abord, puis la définition. */
  assert.match(en, /^If someone is in trouble right now, call the emergency services\..*\nA rip current pulls water from the beach out to sea\./); assert.doesNotMatch(en, /baïne/);
  assert.match(es, /^Si alguien está en apuros ahora mismo, llama a emergencias\..*\nUna corriente de resaca arrastra el agua de la playa mar adentro\./); assert.doesNotMatch(es, /baïne/);
  assert.match(text(guide().reply('c’est quoi une baïne ?')), /^Si quelqu’un est en difficulté en ce moment, appelle les secours\..*\nUne baïne est un bassin/);
  assert.match(text(guide().reply('c’est quoi un courant d’arrachement ?')), /\nUn courant d’arrachement tire l’eau de la plage vers le large\./);
  const ten = H.translator('en'), tes = H.translator('es');
  assert.equal(ten('Australie-Occidentale'), 'Western Australia'); assert.equal(tes('Australie-Occidentale'), 'Australia Occidental'); assert.equal(ten('Eilat, Israël'), 'Eilat, Israel');
  for (const lang of ['en', 'es']) { const a = guide({ lang }).reply('', { act: { intent: 'spot', spot: 'rottnest' } }); assert.doesNotMatch(a.cards[0].sub, /Australie/, lang + ' : ' + a.cards[0].sub); }
});

test('écran changé pendant la discussion : Poulpy dit ce qu’il voit et propose les questions de cet écran, sans effacer le fil', () => {
  const g = guide(); g.greet();
  assert.equal(g.glance(), null, 'même écran : rien à dire');
  g.reply('Où partir en février pour plonger ?');
  g.env.state.screen = { key: 'detail:teahupoo', spot: 'teahupoo' };
  const seen = g.glance();
  assert.equal(seen.intent, 'glance'); assert.equal(H.strip(seen.text[0]), 'Tu regardes maintenant Teahupo\'o. Une question sur ce spot ?');
  assert.deepEqual(seen.chips.map(c => c.act.spot), ['teahupoo', 'teahupoo', 'teahupoo']);
  assert.equal(g.glance(), null, 'une seule fois par écran');
  assert.equal(g.context().turn, 1, 'le fil n’est pas remis à zéro');
  /* La question suivante porte sur la fiche ouverte, pas sur la recherche d’avant. */
  assert.match(text(g.reply('c’est dangereux ?')), /^Teahupo'o : danger estimé/);
  assert.match(text(g.reply('et en juillet ?')), /^Teahupo'o en juillet \(surf\)/);
  /* Page d’un pays, voyage, en trois langues. */
  g.env.state.screen = { key: 'pays:Japon', country: 'Japon' };
  assert.equal(H.strip(g.glance().text[0]), 'Tu regardes maintenant Japon. Je connais sa meilleure saison, ses spots et ses infos pratiques.');
  const e = guide({ lang: 'en' }); e.greet(); e.env.state.screen = { key: 'detail:hossegor', spot: 'hossegor' };
  assert.equal(H.strip(e.glance().text[0]), 'You are now looking at Hossegor. Any question about this spot?');
  /* Un écran sans sujet (accueil) : rien. */
  g.env.state.screen = { key: 'home' };
  assert.equal(g.glance(), null);
});

test('fautes de frappe : un lieu demandé et mal écrit est retrouvé ; un mot de tous les jours n’est jamais pris pour un spot', () => {
  const g = guide();
  for (const [q, id] of [['quand partir à uluwatoo ?', 'uluwatu'], ['quand partir à hossegore ?', 'hossegor'], ['c’est dangereux mundakaa ?', 'mundaka']]) assert.deepEqual(g.understand(q).spots, [id], q);
  for (const q of ['c’est loin de Paris ?', 'combien ça coûte', 'je voyage en famille', 'un vol pour demain', 'sur Android', 'avec Booking']) assert.deepEqual(g.understand(q).spots, [], q);
  /* Une baleine n’est pas un requin-baleine. */
  const a = guide().reply('où voir des baleines ?');
  assert.ok(a.cards.length && a.cards.every(c => !/requin/i.test(c.lines[0])), text(a));
});
