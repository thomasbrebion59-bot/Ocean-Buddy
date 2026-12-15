/* Poulpy : les défauts relevés par l’audit du 15 décembre 2026, rejoués en français, en anglais et en espagnol.
   Un test par défaut, sur les vraies données (tests/poulpy-helpers.cjs). Chaque question vient des scripts de l’audit. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const D = H.data();
const NOW = new Date(2026, 11, 15, 10, 0, 0);
const guide = lang => H.makeGuide({ now: NOW, lang });
const one = (lang, q) => guide(lang).reply(q);
const last = (lang, qs) => { const g = guide(lang); let a; for (const q of qs) a = g.reply(q); return a; };
const text = a => H.plain(a);
const spot = id => D.spots.find(s => s.id === id);
const each = (cases, fn) => { for (const [lang, qs] of Object.entries(cases)) for (const q of [].concat(qs)) fn(lang, q); };
const SOS = { fr: /^Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite\./, en: /^If someone is in danger right now, alert the lifeguards or call the emergency services straight away\./, es: /^Si alguien está en peligro ahora, avisa a los socorristas o llama a emergencias enseguida\./ };
const RIP = { fr: /ne lutte pas de face.*nage parallèlement à la plage/, en: /do not fight it head-on.*swim parallel to the beach/, es: /no luches de frente.*nada en paralelo a la playa/ };

test('1. urgence : quelqu’un emporté par le courant, dans l’ordre inversé et avec la personne nommée, en trois langues', () => {
  each({
    es: ['A mi amigo se lo lleva la corriente en Biarritz', 'La corriente arrastra a mi hijo en Zarautz', 'A mi amigo se lo lleva la corriente', 'Me arrastra la corriente', 'La corriente me arrastra',
      'Se la lleva la corriente a mi hija', 'A mi hija se la está llevando la corriente en Zarautz', 'La corriente está arrastrando a un niño', 'Me lleva la corriente, ayuda', 'la corriente arrastra a una mujer en Mundaka',
      'Un amigo ha sido arrastrado por la corriente en Tarifa'],
    fr: ['Mon ami est emporté par le courant à Biarritz', 'Le courant emporte mon fils à Hossegor', 'Le courant emporte mon ami', 'Le courant m’emporte', 'Je suis emporté par le courant',
      'Le courant entraîne un enfant vers le large', 'Ma fille se fait emporter par le courant à Lacanau'],
    en: ['A current is dragging my son out at Hossegor', 'My friend is being pulled out by a rip current at Bondi', 'The current is taking my friend', 'I’m caught in a rip', 'The current took my son',
      'A current is carrying a child away', 'The rip is pulling my daughter out at Bondi']
  }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'emergency', `${lang} : ${q} → ${a.intent}`);
    assert.match(H.strip(a.text[0]), SOS[lang], q);
    assert.match(text(a), RIP[lang], q);
    assert.equal((a.cards || []).length, 0, q);
  });
  /* Le numéro du pays du lieu nommé. */
  assert.match(text(one('es', 'La corriente arrastra a mi hijo en Zarautz')), /España: en caso de emergencia, llama al 112/);
  assert.ok(one('es', 'A mi amigo se lo lleva la corriente en Biarritz').actions.some(x => /112/.test(x.label)));
  /* Jamais l’adéquation devant un danger en cours ; une question posée calmement la garde. */
  each({ es: ['Las olas arrastran a mi hermano en Zarautz'], fr: ['Mon fils dérive vers le large à Hossegor'], en: ['My kid got swept away at Hossegor'] }, (lang, q) => assert.notEqual(one(lang, q).intent, 'fit', q));
  each({ es: ['¿Zarautz está bien para niños?'], fr: ['Hossegor c’est bien pour des enfants ?'], en: ['Is Bondi ok for kids?'] }, (lang, q) => assert.equal(one(lang, q).intent, 'fit', q));
  /* Une question au conditionnel n’est pas un appel. */
  each({ es: ['¿Qué hago si me arrastra la corriente?'], en: ['What should I do if a current drags me?'] }, (lang, q) => assert.notEqual(one(lang, q).intent, 'emergency', q));
});

test('2. « quand on est », « quand on débute », « when you’re », « cuando eres » disent un niveau, pas une saison', () => {
  each({ fr: ['Peut-on surfer à Nazaré quand on est intermédiaire ?'], en: ['Can you surf Nazaré when you’re intermediate?'], es: ['¿Se puede surfear en Nazaré cuando eres intermedio?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'fit', `${lang} : ${q} → ${a.intent}`);
    assert.match(text(a), /4 (sur|out of|de) 4/, q);
  });
  each({ fr: ['Où faire du kitesurf en août quand on débute', 'ou faire du kitesurf en aout quand on debute'], en: ['Where to kitesurf in August when you’re a beginner?'], es: ['¿Dónde hacer kitesurf en agosto cuando eres principiante?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'where', `${lang} : ${q} → ${a.intent}`);
    assert.ok(a.cards.length && a.cards.every(c => spot(c.id).sports.includes('kitesurf') && spot(c.id).level === 'debutant'), q);
  });
  /* Une vraie question de saison le reste. */
  assert.equal(one('fr', 'Quand peut-on surfer à Hossegor ?').intent, 'when');
  assert.equal(one('en', 'When can you surf in Bali?').intent, 'when');
});

test('3. « quel numéro appeler ? » en suite de conversation : le numéro du pays du fil', () => {
  const tel = D.app.countryEmergency('Costa Rica').call;
  for (const [lang, qs] of [['fr', ['Costa Rica', 'c’est dangereux ?', 'quel numéro appeler ?']], ['en', ['Costa Rica', 'is it dangerous?', 'which number should I call?']], ['es', ['Costa Rica', '¿es peligroso?', '¿qué número llamar?']], ['es', ['Costa Rica', '¿a qué número llamo?']]]) {
    const a = last(lang, qs);
    assert.equal(a.intent, 'emergency', `${lang} : ${a.intent}`);
    assert.ok(text(a).includes('Costa Rica') && text(a).includes(tel), text(a));
  }
  /* « number » n’est plus lu comme « numb » (engourdi). */
  assert.equal(one('en', 'which number should I call?').intent, 'emergency');
});

test('4. « peut-on se baigner à Nazaré ? » : le sport absent de la fiche reçoit un non, et des spots du pays qui l’offrent', () => {
  const NOT = { fr: /^Non\. Nazaré : spot classé expert, danger estimé 4 sur 4\. Nazaré n’est pas un spot de baignade\./, en: /^No\. Nazaré: rated expert, estimated danger 4 out of 4\. Nazaré is not a swimming spot\./, es: /^No\. Nazaré: spot clasificado como experto, peligro estimado 4 de 4\. Nazaré no es un spot de baño\./ };
  each({ fr: ['Peut-on se baigner à Nazaré ?'], en: ['Can you swim at Nazaré?'], es: ['¿Se puede uno bañar en Nazaré?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'fit', q); assert.match(text(a), NOT[lang], q);
    assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'Portugal' && spot(c.id).sports.includes('baignade') && D.app.dangerGauge(spot(c.id)).n <= 2), q);
  });
  each({ fr: ['Peut-on plonger à Hossegor ?'], en: ['Can I dive at Hossegor?'], es: ['¿Se puede bucear en Hossegor?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'fit', q); assert.match(text(a), /n’est pas un spot de plongée|is not a diving spot|no es un spot de buceo/, q);
    assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'France' && spot(c.id).sports.includes('plongee') && c.tags.some(t => /Plongée|Diving|Buceo/.test(t))), q);
  });
});

test('5. un sport écarté (« sans surf », « no surfing », « sin surf ») sort de la recherche', () => {
  each({ fr: ['Je veux partir au chaud en janvier, pas trop loin, sans surf'], en: ['Somewhere warm in January, no surfing'], es: ['Un sitio cálido en enero, sin surf'] }, (lang, q) => {
    const g = guide(lang), u = g.understand(q), a = g.reply(q);
    assert.equal(u.act, null, q); assert.deepEqual(u.notActs, ['surf'], q); assert.ok(u.warm, q);
    assert.equal(a.intent, 'where', q);
    assert.match(text(a), /Sans surf, janvier, eau chaude|No surf, January, warm water|Sin surf, enero, agua caliente/, q);
    assert.ok(a.cards.length && a.cards.every(c => spot(c.id).sports[0] !== 'surf' && !c.tags.some(t => t === 'Surf')), q);
  });
  /* « Je n’ai aucune expérience du surf » ne l’écarte pas ; un autre sport voulu reste le sport de la recherche. */
  assert.equal(guide('en').understand('I have no surfing experience, where can I learn?').act, 'surf');
  const u = guide('fr').understand('je ne fais pas de surf mais du kite, où aller en août ?');
  assert.equal(u.act, 'kitesurf'); assert.deepEqual(u.notActs, ['surf']);
});

test('6. comparaison : un spot face à un lieu, « compare … et … », et le troisième lieu dit', () => {
  each({ fr: ['Hossegor ou Ericeira ?'], en: ['Hossegor or Ericeira?'], es: ['¿Hossegor o Ericeira?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'compare', q);
    assert.deepEqual(a.facts.map(f => f.k), ['Hossegor', 'Ericeira'], q);
  });
  const t = one('es', '¿Es mejor Tarifa o Fuerteventura para el kite?');
  assert.equal(t.intent, 'compare'); assert.deepEqual(t.facts.map(f => f.k), ['Tarifa', 'Fuerteventura']);
  each({ fr: ['Compare Bali et le Sri Lanka pour le surf'], en: ['Compare Bali and Sri Lanka for surfing'], es: ['Compara Bali y Sri Lanka para el surf'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'compare', q); assert.deepEqual(a.facts.map(f => f.k), ['Bali', 'Sri Lanka'], q);
  });
  const LEFT = { fr: /Je compare deux lieux à la fois : j’ai laissé La Côte des Basques de côté\./, en: /I compare two places at a time: I have left La Côte des Basques aside\./, es: /Comparo dos lugares a la vez: he dejado La Côte des Basques aparte\./ };
  each({ fr: ['Lacanau, Hossegor ou Biarritz ?'], en: ['Lacanau, Hossegor or Biarritz?'], es: ['¿Lacanau, Hossegor o Biarritz?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'compare', q); assert.match(text(a), LEFT[lang], q);
    assert.deepEqual(a.cards.map(c => c.id), ['lacanau', 'hossegor'], q);
    assert.ok(a.chips.some(c => c.act.spot === 'biarritz'), q);
  });
  /* « Où » n’est pas un « ou » : une recherche dans un pays avec un spot cité n’est pas une comparaison. */
  assert.notEqual(one('fr', 'Où surfer au Portugal, comme à Hossegor ?').intent, 'compare');
});

test('7. « snorkeling avec des tortues » cherche des spots ; « faire la tortue » reste le repère du surf', () => {
  each({ fr: ['je veux faire du snorkling avec des tortue', 'Je veux faire du snorkeling avec des tortues'], en: ['I want to see turtles while snorkeling'], es: ['quiero hacer snorkel con tortugas'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'where', `${lang} : ${q} → ${a.intent}`);
    assert.ok(a.cards.length && a.cards.every(c => spot(c.id).sports.includes('snorkeling')), q);
    assert.match(text(a), /Tortues|Turtles|Tortugas/, q);
  });
  assert.match(text(one('fr', 'comment faire la tortue en surf ?')), /^Le canard, pour passer sous la vague/);
  assert.match(text(one('en', 'how to do a turtle roll?')), /^The duck dive|duck dive/i);
  assert.match(text(one('fr', 'faire du snorkeling, des conseils ?')), /^Snorkeling : reste en surface/);
});

test('8. « sans trop de monde » avec un sport, un mois ou l’eau chaude : une recherche, et Poulpy dit qu’il ne mesure pas la foule', () => {
  const SAY = { fr: /^La fréquentation n’est pas dans mes fiches/, en: /^How busy a spot gets is not in my pages/, es: /^La afluencia no está en mis fichas/ };
  each({ fr: ['Du surf en eau chaude en janvier, sans trop de monde'], en: ['Warm water surf in January, not too crowded'], es: ['Surf en agua caliente en enero, sin mucha gente'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'where', `${lang} : ${q} → ${a.intent}`); assert.match(text(a), SAY[lang], q);
    assert.ok(a.cards.length === 3 && a.cards.every(c => spot(c.id).sports.includes('surf')), q);
  });
  /* La foule sur un spot nommé reste une question sur ce spot. */
  assert.equal(one('fr', 'Hossegor en août, il y a du monde ?').intent, 'safety');
});

test('9. classement : Poulpy dit qu’il ne classe pas les spots, puis montre sa recherche ; plus de « mes trois préférés »', () => {
  const SAY = { fr: /^Je ne classe pas les spots : aucun n’est « le meilleur » pour tout le monde\./, en: /^I do not rank spots: none is “the best” for everyone\./, es: /^No clasifico los spots: ninguno es «el mejor» para todo el mundo\./ };
  each({ fr: ['Le meilleur spot du monde', 'un classement', 'top 10', 'Quel est le meilleur spot de surf du monde ?', 'Quels sont les 5 meilleurs spots de plongée ?', 'Donne-moi un classement des meilleurs spots de surf'],
    en: ['best spot', 'top 10', 'What is the best surf spot in the world?'], es: ['el mejor spot', '¿Cuál es el mejor spot de surf del mundo?', 'un ranking'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'where', `${lang} : ${q} → ${a.intent}`); assert.match(text(a), SAY[lang], q); assert.ok(a.cards.length, q);
  });
  /* Avec un autre critère, ou pour la meilleure saison : pas de mise au point. */
  assert.doesNotMatch(text(one('fr', 'Les meilleurs spots de surf au Portugal en mai')), /Je ne classe pas/);
  assert.equal(one('fr', 'Quelle est la meilleure saison pour Bali ?').intent, 'when');
  for (const f of ['poulpy-brain.js', 'locales/en.js', 'locales/es.js']) assert.doesNotMatch(H.read(f).replace(/"[^"]*mes trois préférés[^"]*":\s*"[^"]*",?/g, ''), /mes trois préférés|my three favourites|mis tres favoritos/, f);
});

test('9 bis. aucune puce ne propose un classement : « Ses spots », jamais « Ses meilleurs spots », en trois langues', () => {
  const src = H.read('poulpy-brain.js');
  const labels = [...new Set([...src.matchAll(/chip\('([^']+)'/g)].map(m => m[1]))];
  assert.ok(labels.includes('Ses spots') && labels.length > 20, labels.length + ' libellés');
  const RANK = /meilleurs? spots?|plus beaux spots|best spots?|mejores spots|top ?\d/i;
  const en = H.read('locales/en.js'), es = H.read('locales/es.js'), dict = f => JSON.parse(f.slice(f.indexOf('{'), f.lastIndexOf('}') + 1));
  const E = dict(en), S = dict(es);
  for (const l of labels) for (const v of [l, E[l] || '', S[l] || '']) assert.doesNotMatch(v, RANK, l + ' → ' + v);
  assert.equal(E['Ses spots'], 'Its spots'); assert.equal(S['Ses spots'], 'Sus spots');
  /* Une puce n’échappe plus à la règle : taper le texte d’une puce donne la même réponse que la toucher. */
  assert.doesNotMatch(src, /rankAsk = !!u\.rankAsk && !fromChip/);
  const a = last('fr', ['Portugal']);
  assert.ok(a.chips.some(c => /Ses spots/.test(c.label || c.text || JSON.stringify(c))), 'la puce est proposée après « Portugal »');
});

test('10. le ski n’est pas dans le catalogue : Poulpy le dit, sans spots de mer', () => {
  const SAY = { fr: /^Le catalogue couvre le surf.*Pas encore cette activité\./, en: /^The catalogue covers surfing.*Not that activity yet\./, es: /^El catálogo cubre el surf.*Esa actividad, todavía no\./ };
  each({ fr: ['Où skier en février ?', 'Où faire du ski en février ?'], en: ['Where to go skiing in February?', 'Where to go skiing'], es: ['¿Dónde esquiar en febrero?', '¿Dónde esquiar?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.match(text(a), SAY[lang], q); assert.equal((a.cards || []).length, 0, q);
  });
});

test('11. fils gardés : un lieu à plusieurs spots puis « quel niveau ? », « comment y aller ? » ; un animal puis « en quelle saison ? » ; la conduite en espagnol', () => {
  const WHICH = { fr: /^Taghazout compte plusieurs spots\. Lequel t’intéresse \?/, en: /^Taghazout has several spots\. Which one are you interested in\?/, es: /^Taghazout tiene varios spots\. ¿Cuál te interesa\?/ };
  for (const [lang, q] of [['fr', 'c’est pour quel niveau ?'], ['fr', 'comment y aller ?'], ['en', 'what level is it for?'], ['en', 'how do I get there?'], ['es', '¿para qué nivel es?'], ['es', '¿cómo se llega?']]) {
    const a = last(lang, ['Taghazout', q]);
    assert.match(text(a), WHICH[lang], `${lang} : ${q}`); assert.equal(a.cards.length, 2, q); assert.equal(a.chips.length, 2, q);
  }
  /* « Le premier » répond à la question posée, pour ce spot. */
  const g = guide('fr'); g.reply('Taghazout'); const ask = g.reply('c’est pour quel niveau ?'), first = spot(ask.cards[0].id), a = g.reply('le premier');
  assert.equal(a.intent, 'level'); assert.ok(text(a).startsWith(first.name.split(' — ')[0]), text(a));
  /* L’animal du fil. */
  for (const [lang, qs, re] of [['fr', ['Où nager avec des raies manta ?', 'en quelle saison ?'], /Raies manta/], ['en', ['Where can I swim with manta rays?', 'in which season?'], /Manta rays/], ['es', ['¿Dónde nadar con mantarrayas?', '¿en qué temporada?'], /Mantarrayas|Rayas manta|Mantas/]]) {
    const b = last(lang, qs);
    assert.equal(b.intent, 'animalwhen', `${lang} : ${b.intent}`); assert.match(text(b), re, lang);
  }
  /* Une liste sans animal : les spots en cartes, et « lequel ? ». */
  const c = last('fr', ['Où surfer en mai ?', 'en quelle saison ?']);
  assert.match(text(c), /^Quand partir, ça dépend du lieu\. Lequel de ces spots t’intéresse \?/); assert.equal(c.cards.length, 3);
  /* La conduite, en espagnol. */
  const d = last('es', ['Marruecos', '¿por qué lado se conduce?']);
  assert.equal(d.intent, 'practical'); assert.match(text(d), /^Marruecos/);
  assert.equal(one('es', '¿De qué lado se conduce en Australia?').intent, 'practical');
});

test('12. « quels animaux voit-on aux Galápagos ? » : les espèces de la zone Nature du lieu, tirées des données', () => {
  const z = D.app.BIOZONE[D.app.SPOT_ZONE.galapagos];
  each({ fr: ['Quels animaux voit-on aux Galápagos ?'], en: ['What animals can I see in the Galapagos?'], es: ['¿Qué animales se ven en Galápagos?'] }, (lang, q) => {
    const a = one(lang, q), tr = H.translator(lang);
    assert.equal(a.intent, 'fauna', q);
    assert.ok(a.facts.length >= 3, q);
    for (const f of a.facts) assert.ok(z.sp.some(x => tr(x[0]) === f.k && tr(x[4]) === f.v), `${q} : ${f.k}`);
    assert.ok(a.cards.length >= 3, q);
  });
  assert.match(text(one('fr', 'Quels animaux voit-on aux Galápagos ?')), /^Galápagos : mes fiches y citent la zone « Galápagos »\./);
});

test('13. traductions : zone du Pacifique, intervalles « à », article devant le niveau et le pays', () => {
  assert.equal(H.translator('en')('Pacifique est tropical'), 'Eastern tropical Pacific');
  assert.equal(H.translator('es')('Pacifique est tropical'), 'Pacífico oriental tropical');
  const en = text(one('en', 'What’s the weather like in Bali in January?')), es = text(one('es', '¿Qué tiempo hace en Bali en enero?'));
  assert.doesNotMatch(en, / à /); assert.match(en, /\d+ °C to \d+ °C|\d+ to \d+ days/);
  assert.doesNotMatch(es, / à /); assert.match(es, /\d+ °C a \d+ °C|\d+ a \d+ días/);
  const fit = text(one('en', 'Can I surf Nazaré as an intermediate?'));
  assert.doesNotMatch(fit, /\ba intermediate\b/); assert.match(fit, /demanding for the intermediate level/);
  const uk = text(one('en', 'Is there surf near London?'));
  assert.doesNotMatch(uk, /spots in United Kingdom/); assert.match(uk, /Country picked: United Kingdom\./);
});

test('14. deux sports reliés par « et » : les spots qui offrent les deux ; s’il n’y en a pas, c’est dit', () => {
  each({ fr: ['Je fais du surf et ma copine de la plongée, où partir en mai ?'], en: ['I surf and my girlfriend dives, where to go in May?'], es: ['Hago surf y mi novia bucea, ¿adónde ir en mayo?'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'where', q);
    assert.ok(a.cards.length && a.cards.every(c => ['surf', 'plongee'].every(s => spot(c.id).sports.includes(s))), `${q} : ${a.cards.map(c => c.id)}`);
    assert.match(text(a), /Plongée \+ surf, mai|Diving \+ surf, May|Buceo \+ surf, mayo/, q);
  });
  assert.match(text(one('fr', 'kitesurf et plongée en Bretagne')), /^Aucun spot du catalogue n’offre à la fois kitesurf et plongée ici\. Je garde kitesurf\./);
  /* « Surf ou kite » reste un choix. */
  assert.doesNotMatch(text(one('fr', 'surf ou kite au Maroc ?')), /\+|à la fois/);
});

test('15. fautes de frappe, créateur, budget : « sufr », « surfiar », « europ » ; Parle-nous nommé ; le spot du calcul expliqué', () => {
  assert.equal(guide('en').understand('wher to sufr in portugl in septmber').act, 'surf');
  assert.equal(guide('es').understand('donde surfiar en portugl en setiembre').act, 'surf');
  assert.equal(guide('fr').understand('ou surfé en europ en septembr').world, 'eu');
  assert.match(text(one('fr', 'Qui t’a créé ?')), /Il lit chaque message envoyé par Parle-nous/);
  assert.match(text(one('en', 'Who made you?')), /sent through Talk to us/);
  assert.match(text(one('es', '¿Quién te ha creado?')), /enviado desde Háblanos/);
  const b = text(one('fr', 'Quel budget pour deux semaines au Costa Rica ?'));
  assert.match(b, /Pour 13 nuits à .+ : environ \d+ à \d+ €, hébergement seul\.\nJe compte sur le spot le moins cher de la liste\./);
});

test('1 bis. urgence : « que faire, … » au présent et « Sí, … » (oui) restent des appels ; « si … » reste une question', () => {
  each({ fr: ['Que faire, mon ami est emporté par le courant'], en: ['what to do my kid is carried out by the current'],
    es: ['Qué hacer, la corriente arrastra a mi hijo', 'Sí, a mi amigo se lo lleva la corriente'] }, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, 'emergency', `${lang} : ${q} → ${a.intent}`);
    assert.match(H.strip(a.text[0]), SOS[lang], q);
  });
  each({ fr: ['Que faire si on est pris dans une baïne ?'], en: ['What to do if caught in a rip?'], es: ['Si me arrastra la corriente, ¿qué hago?'] },
    (lang, q) => assert.notEqual(one(lang, q).intent, 'emergency', q));
});
