/* Poulpy, le guide d’Ocean Buddy (poulpy-brain.js, poulpy-knowledge.js) : compréhension (intentions, entités, suites de
   conversation, contexte de l’écran) et EXACTITUDE des réponses face aux données de l’app. Le moteur tourne ici sur les
   vraies données (tests/poulpy-helpers.cjs) : chaque chiffre annoncé est recalculé à part et comparé. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const { SDM, CM, Guide, Brain } = H;
const D = H.data();
const NOW = new Date(2026, 11, 3, 10, 0, 0); // 3 décembre 2026
const guide = opts => H.makeGuide(Object.assign({ now: NOW }, opts));
const spot = id => D.spots.find(s => s.id === id);
const month = (lang, m) => new Intl.DateTimeFormat({ fr: 'fr-FR', en: 'en', es: 'es' }[lang], { month: 'long' }).format(new Date(2026, m, 15));
const text = a => H.plain(a);
/* Période attendue d’un sport sur un spot : la règle de l’onglet Saisons (SpotDataModel.yearFor, topMonths, periodText). */
const fichePeriod = (s, act, lang = 'fr') => SDM.periodText(SDM.topMonths(SDM.yearFor(D.climate[s.id], act, s), act).ranges, m => month(lang, m), lang);

/* ================= Entités ================= */
test('entités : spots par leur nom, une partie du nom, un alias, sans accent, avec une faute de frappe', () => {
  const g = guide(), U = q => g.understand(q);
  const cases = [['quand partir à Hossegor ?', 'hossegor'], ['la gravière', 'hossegor'], ['LACANAU', 'lacanau'], ['la cote des basques', 'biarritz'], ['j-bay', 'jbay'],
    ['Jeffreys Bay', 'jbay'], ["teahupo'o", 'teahupoo'], ['Teahupoo', 'teahupoo'], ['hosegor', 'hossegor'], ['ulluwatu', 'uluwatu'], ['mundakka', 'mundaka'],
    ['puerto escondido', 'puerto'], ['la torche', 'latorche'], ['nazaré', 'nazare'], ['Pipeline', 'pipeline'], ['cloud 9', 'cloud9']];
  for (const [q, id] of cases) assert.deepEqual(U(q).spots, [id], q);
});

test('entités : les fiches du lot du 14 décembre dont le nom n’est fait que de mots courants répondent à leur nom entier', () => {
  const g = guide(), U = q => g.understand(q);
  const cases = [['anses d arlet', 'ansesdarlet'], ['les Anses-d’Arlet en février', 'ansesdarlet'], ['anse michel', 'ansemichel'], ['tugboat curacao', 'tugboatcur'], ['aydincik', 'aydincik_gokceada'],
    ['coral bay peyia', 'coralbay_peyia'], ['coral bay', 'coralbay'], ['on va à Porto Santo en juin', 'portosanto'], ['vela plaza', 'baskavelaplaza'], ['playa la entrega', 'playalaentrega'],
    ['isla blanca', 'islablanca'], ['playa del amor', 'playadelamor'], ['surfers beach eleuthera', 'surfersbeach'], ['stocking island', 'stockingisland'], ['anse la raie', 'anselaraie'],
    ['sainte anne marine', 'steannemarine'], ['anse royale', 'anseroyale'], ['plage de levanto', 'spiaggialevanto'], ['spiaggia di levanto', 'spiaggialevanto']];
  for (const [q, id] of cases) { assert.ok(spot(id), 'fiche absente : ' + id); assert.deepEqual(U(q).spots, [id], q); }
  /* Les mots courants de ces noms ne désignent toujours rien, et « levanto » seul ne capte pas le vent de Tarifa. */
  assert.deepEqual(U('le levante souffle fort à Tarifa').spots, ['tarifa']);
  for (const q of ['no se levanta el viento', 'une plage blanche sur une île', 'un amour de plage', 'la plage royale']) assert.deepEqual(U(q).spots, [], q);
});

test('entités : chaque fiche du catalogue répond à son nom ; les noms qui sont aussi une description répondent avec leur lieu', () => {
  const g = guide(), short = n => String(n).split(' — ')[0].replace(/\s*\(.*\)\s*$/, '').trim();
  const found = (q, id) => { const u = g.understand(q); return u.spots.includes(id) || u.places.some(p => p.ids.includes(id)); };
  /* Noms laissés exprès sans alias nu (« une grande plage », « a sandy beach », « la ventana de viento », « me corté con la concha »),
     avec la façon de les demander. Une nouvelle fiche que Poulpy ne reconnaît pas : un alias dans SPOT_NAMES (poulpy-brain.js), ou,
     si son nom est aussi une description, une ligne ici avec un nom précis qui marche. */
  const GENERIC = { capbreton: 'la piste capbreton', restaurants: 'restaurants namotu', playagrande: 'playa grande guanacaste', oceanbeachsf: 'ocean beach san francisco',
    laconcha: 'playa de la concha', comino: 'blue lagoon comino', bluelagoon_akamas: 'blue lagoon akamas', salkite: 'kite beach sal', dubaikite: 'kite beach dubai',
    laventana: 'la ventana baja', cotesauvage: 'côte sauvage de la coubre', grandeanse_deshaies: 'grande anse de deshaies', goldenbeach_paros: 'golden beach paros',
    longbeach_kom: 'long beach kommetjie', eilat: 'coral beach eilat', covelong: 'covelong', greenisland: 'green island', ilhadomel: 'ilha do mel', tunnels: 'tunnels beach',
    sandybeach: 'sandy beach oahu', saintgilles: 'saint-gilles-croix-de-vie', dunes: 'brétignolles-sur-mer', corralejo: 'grandes playas de corralejo',
    tugboatcur: 'tugboat curacao', coralbay_peyia: 'coral bay peyia', surfersbeach: 'surfers beach eleuthera' };
  const missed = D.spots.filter(s => !GENERIC[s.id] && !found(short(s.name), s.id)).map(s => s.id + ' (' + short(s.name) + ')');
  assert.equal(missed.join(', '), '', 'fiches que Poulpy ne reconnaît pas par leur nom');
  for (const [id, q] of Object.entries(GENERIC)) { assert.ok(spot(id), 'fiche absente : ' + id); assert.ok(found(q, id), id + ' : « ' + q + ' »'); }
  /* Quelques noms connus, seuls ou dans une phrase, et la fin d’un nom (« Sugiton », « Porto Moniz »). */
  const U = q => g.understand(q).spots;
  for (const [q, id] of [['Anchor Point', 'anchorpoint'], ['c’est comment Saint-Malo ?', 'saintmalo'], ['surf à Santa Teresa en mars', 'santateresa'], ['desert point', 'desertpoint'],
    ['Peʻahi', 'jaws'], ['peahi', 'jaws'], ['hollow trees', 'mentawai'], ['lake garda', 'gardalake'], ['lago di como', 'como'], ['sugiton', 'calanques'], ['Porto Moniz', 'portomoniz'],
    ['Çıralı', 'cirali'], ['Aydıncık', 'aydincik_gokceada'], ['M’diq', 'mdiq'], ['Canoe Lake', 'algonquin'], ['kayak à Canoe Lake', 'algonquin'], ['diamond rock', 'diamant']]) assert.deepEqual(U(q), [id], q);
  /* Un nom fait d’un mot de sport nomme le spot sans dire le sport voulu ; le sport dit à côté reste entendu. */
  assert.equal(g.understand('Canoe Lake').act, null); assert.equal(g.understand('kayak à Canoe Lake').act, 'kayak'); assert.equal(g.understand('un lac pour le canoë').act, 'kayak');
  /* Les descriptions et les expressions courantes ne désignent toujours aucun spot. */
  for (const q of ['une grande plage de sable pour les enfants', 'a sandy beach for kids', 'la ventana de viento de mañana', 'me corté con la concha', 'a long beach walk at sunset',
    'la côte sauvage bretonne', 'on mange dans quels restaurants ?', 'los locos del surf', 'me pican los dos ojos', 'une petite terre perdue', 'des dunes et des pins'])
    assert.deepEqual([g.understand(q).spots, g.understand(q).places.map(p => p.key)], [[], []], q);
});

test('entités : le nom d’une fiche n’est pas une question sur l’animal qu’il contient', () => {
  const g = guide();
  for (const [q, id] of [['Shark Island', 'khorfakkan'], ['Jellyfish Lake', 'jellyfishlake'], ['Stingray City', 'stingraycity'], ['Manta Scramble', 'ishigaki'], ['Conche des Baleines', 'conchebaleines'],
    ['Coral Beach Eilat', 'eilat'], ['Tortuga Bay', 'tortugabay']]) {
    const u = g.understand(q); assert.deepEqual([u.spots, u.intent, u.hz], [[id], null, null], q);
    const a = guide().reply(q); assert.equal(a.intent, 'spot', q);
  }
  for (const [lang, q] of [['en', 'is Coral Bay Peyia good for snorkelling?'], ['fr', 'Coral Bay Peyia c’est bien pour le snorkeling ?']]) assert.equal(guide({ lang }).reply(q).intent, 'spot', q);
  /* La question, elle, reste entendue : le danger demandé à côté du nom. */
  assert.deepEqual([g.understand('il y a des requins à Shark Island ?').intent, g.understand('il y a des requins à Shark Island ?').hz.id], ['safety', 'shark']);
  assert.equal(g.understand('des méduses à Jellyfish Lake ?').hz.id, 'jelly');
});

test('cartes : le sport demandé figure en premier sur la carte ; une seule carte se dit au singulier', () => {
  const a = guide().reply('où faire du paddle en Bretagne ?');
  assert.ok(a.cards.length >= 2, text(a).slice(0, 120));
  for (const c of a.cards) { const tags = c.tags.filter(t => !/^(Débutant|Intermédiaire|Confirmé|Expert)/.test(t)); assert.equal(tags[0], 'Paddle', c.title + ' : ' + c.tags.join(', ')); assert.ok(tags.length <= 3); }
  /* Sans sport demandé : l’ordre de la fiche. */
  const s = spot('hossegor'), plain = guide().reply('parle-moi de Hossegor');
  assert.equal(plain.cards[0].tags.filter(t => !/^(Débutant|Intermédiaire|Confirmé|Expert)/.test(t))[0], guide({ lang: 'fr' }).reply('parle-moi de Hossegor').cards[0].tags.filter(t => !/^(Débutant|Intermédiaire|Confirmé|Expert)/.test(t))[0]);
  assert.ok(s);
  for (const [lang, q, rx] of [['fr', 'un spot de kite pour débutant en Espagne', /Voilà le moins exigeant, au danger estimé le plus bas : son niveau se juge sur place\./],
    ['en', 'kitesurfing spots for beginners in Spain', /Here is the least demanding one, with the lowest estimated danger: its level is judged on site\./],
    ['es', '¿dónde hacer kitesurf en España para principiantes?', /Aquí tienes el menos exigente, con el peligro estimado más bajo: el nivel se juzga allí\./]]) {
    const r = guide({ lang }).reply(q);
    if (r.cards.length === 1 && r.total === 1) assert.match(text(r), rx, q); else assert.doesNotMatch(text(r), /le moins exigeant,|least demanding one,|el menos exigente,/, q);
  }
});

test('faune : une envie ou une recherche d’animal cherche partout, même après avoir parlé d’un spot ; une question sur le lieu y reste', () => {
  const after = (lang, first, q) => { const g = guide({ lang }); g.reply(first); return g.reply(q); };
  /* Recherche : des fiches du monde entier, jamais « Raies manta, Hossegor : aucun spot ». */
  for (const [lang, first, q, label] of [['fr', 'quelle combinaison à Hossegor en mars ?', 'plonger avec des tortues, c’est où ?', 'Tortues'], ['fr', 'quelle combinaison à Hossegor en mars ?', 'je veux voir des raies manta', 'Raies manta'],
    ['fr', 'quelle combinaison à Hossegor en mars ?', 'j’aimerais nager avec des dauphins', 'Dauphins'], ['fr', 'quelle combinaison à Hossegor en mars ?', 'les meilleurs endroits pour les baleines', 'Baleines'],
    ['en', 'wetsuit for Ericeira in May?', 'I want to see manta rays', 'Manta rays'], ['es', '¿qué neopreno para Mundaka en octubre?', 'bucear con tiburones ballena', 'Tiburones ballena'],
    ['es', '¿qué neopreno para Mundaka en octubre?', 'quiero nadar con delfines', 'Delfines']]) {
    const a = after(lang, first, q), t = text(a);
    assert.ok(a.cards.length >= 3, q + ' : ' + t.slice(0, 120));
    assert.ok(t.startsWith(label), q + ' : ' + t.slice(0, 80));
    assert.doesNotMatch(t.split('\n')[0], /Hossegor|Ericeira|Mundaka/, q);
    for (const c of a.cards) assert.ok(c.id && spot(c.id), q);
  }
  /* Question sur le lieu dont on parle : la réponse dit d’abord si l’animal y figure, puis ce que l’app sait de la faune du spot. */
  const none = text(after('fr', 'quelle combinaison à Hossegor en mars ?', 'il y a des tortues ?'));
  assert.match(none, /^Tortues : je n’en ai ni sur la fiche de Hossegor, ni dans sa zone\./);
  const zone = after('fr', 'quelle combinaison à Hossegor en mars ?', 'on peut voir des dauphins ?');
  assert.match(text(zone), /^Dauphins : la fiche de Hossegor n’en parle pas, mais sa zone en compte \(dauphin commun\)\./);
  assert.ok(zone.chips.some(c => c.act && c.act.intent === 'where' && c.act.anywhere && c.act.animal && c.act.animal.pattern === 'dauphin'), 'une suggestion mène à la recherche partout');
  for (const q of ['des tortues là-bas ?', 'tortues']) assert.match(text(after('fr', 'quelle combinaison à Hossegor en mars ?', q)), /^Tortues : je n’en ai ni sur la fiche de Hossegor/, q);
  /* Sur une fiche qui en parle. */
  const own = D.spots.find(s => /tortue/i.test(String(s.fauna || '')));
  assert.match(text(after('fr', 'parle-moi de ' + own.name.split(' — ')[0], 'il y a des tortues ?')), /^Tortues : oui, la fiche de .+ en parle\./);
});

test('entités : un mot courant, un prénom ou un nom d’animal ne désigne jamais un spot', () => {
  const g = guide(), U = q => g.understand(q);
  for (const q of ['une belle plage pour nager', 'je pars avec Marie et Martin', 'un petit port tranquille', 'the best beach for kids', 'una playa bonita',
    'où voir des requins-baleines ?', 'des raies manta', 'un spot avec une grande vague', 'je cherche le paradis', 'vraiment super merci', 'comment ça marche'])
    assert.deepEqual([U(q).spots, U(q).places.map(p => p.key), U(q).countries], [[], [], []], q);
});

test('entités : pays en français, en anglais et en espagnol, alias et fautes ; régions et continents', () => {
  const g = guide(), U = q => g.understand(q);
  for (const [q, c] of [['Espagne', 'Espagne'], ['Spain', 'Espagne'], ['España', 'Espagne'], ['au Maroc', 'Maroc'], ['Morocco', 'Maroc'], ['Marruecos', 'Maroc'],
    ['USA', 'États-Unis'], ['united states', 'États-Unis'], ['Indonesia', 'Indonésie'], ['indonsie', 'Indonésie'], ['portugual', 'Portugal'], ['New Zealand', 'Nouvelle-Zélande'],
    ['Sudáfrica', 'Afrique du Sud'], ['Brazil', 'Brésil'], ['the Philippines', 'Philippines']]) assert.deepEqual(U(q).countries, [c], q);
  for (const [q, k] of [['à Bali', 'bali'], ['Hawaii', 'hawai'], ['Canary Islands', 'canaries'], ['dans les Landes', 'landes']]) assert.deepEqual(U(q).places.map(p => p.key), [k], q);
  for (const [q, w] of [['en Asie', 'as'], ['in Europe', 'eu'], ['África', 'af'], ['south america', 'sa'], ['Océanie', 'oc']]) assert.equal(U(q).world, w, q);
  /* Seconde passe : la mer Rouge se lit dans les coordonnées (14 spots, pas seulement les 5 dont la fiche porte le nom). */
  for (const [q, grp] of [['aux Caraïbes', 'caraibes'], ['Caribbean', 'caraibes'], ['Southeast Asia', 'asie-se'], ['en Bretagne', 'bretagne'], ['mar rojo', 'mer-rouge'], ['Red Sea', 'mer-rouge'], ['en mer Rouge', 'mer-rouge']]) assert.equal(U(q).group, grp, q);
  /* Chaque pays du catalogue est reconnu par son nom dans les trois langues. */
  for (const [fr, [en, es]] of Object.entries(D.lexique.countries)) for (const name of [fr, en, es]) assert.deepEqual(U(name).countries, [fr], name);
});

test('entités : mois, saisons, « maintenant », activité, niveau, famille, durée, budget, rang', () => {
  const g = guide(), U = q => g.understand(q);
  for (const [q, m] of [['en juillet', 6], ['in July', 6], ['en julio', 6], ['février', 1], ['en aout', 7], ['juilet', 6], ['decembr', 11], ['in may', 4], ['à Noël', 11],
    ['le mois prochain', 0], ['en ce moment', 11], ['this month', 11], ['ahora', 11]]) assert.equal(U(q).month, m, q);
  assert.deepEqual(U('cet été').months, [5, 6, 7]); assert.deepEqual(U('in winter').months, [11, 0, 1]); assert.deepEqual(U('en primavera').months, [2, 3, 4]);
  assert.equal(U('may I ask you something').month, null, '« may » sans préposition n’est pas le mois de mai');
  assert.equal(U('sept jours à Bali').month, null, '« sept » n’est pas septembre');
  for (const [q, a] of [['pour surfer', 'surf'], ['kite surf', 'kitesurf'], ['planche à voile', 'windsurf'], ['plonger', 'plongee'], ['scuba diving', 'plongee'], ['bucear', 'plongee'],
    ['snorkling', 'snorkeling'], ['se baigner', 'baignade'], ['swimming', 'baignade'], ['stand up paddle', 'paddle'], ['kayak', 'kayak'], ['bodyboard', 'bodyboard']]) assert.equal(U(q).act, a, q);
  for (const [q, l] of [['pour débuter', 'debutant'], ['beginner', 'debutant'], ['principiante', 'debutant'], ['jamais surfé', 'debutant'], ['intermédiaire', 'intermediaire'],
    ['niveau expert', 'expert'], ['advanced', 'expert'], ['avanzado', 'expert']]) assert.equal(U(q).level, l, q);
  assert.equal(U('réserver à l’avance').level, null);
  assert.ok(U('avec des enfants').family && U('with kids').family && U('con niños').family);
  for (const [q, d] of [['10 jours', 10], ['deux semaines', 14], ['a week', 7], ['un week-end', 2], ['tres días', 3]]) assert.equal(U(q).days, d, q);
  assert.equal(U('un budget de 1 200 € pour Bali').amount, 1200); assert.ok(U('pas cher').cheap && U('cheap').cheap && U('barato').cheap);
  assert.equal(U('le deuxième').ord, 1); assert.equal(U('the first one').ord, 0); assert.equal(U('el tercero').ord, 2);
});

/* ================= Intentions ================= */
const INTENTS = [
  ['fr', 'Quel spot pour débuter le surf au Portugal ?', 'where'], ['fr', 'Où partir en février pour plonger ?', 'where'], ['fr', 'je cherche un spot de kite en Europe', 'where'],
  ['fr', 'Quand partir à Hossegor ?', 'when'], ['fr', 'quelle est la meilleure saison pour le Maroc', 'when'], ['fr', 'Les conditions à Lacanau aujourd’hui', 'conditions'],
  ['fr', 'température de l’eau à Biarritz en août', 'conditions'], ['fr', 'c’est dangereux Teahupoo ?', 'safety'], ['fr', 'numéro d’urgence au Portugal', 'emergency'],
  ['fr', 'je me suis fait piquer par une méduse', 'medical'], ['fr', 'aide-moi à préparer un voyage au Costa Rica', 'trip'], ['fr', 'quelle monnaie au Japon ?', 'practical'],
  ['fr', 'comment dit-on merci en Indonésie ?', 'culture'], ['fr', 'quelle faune à Uluwatu ?', 'fauna'], ['fr', 'quelle combinaison pour Hossegor en mars ?', 'gear'],
  ['fr', 'les marées à Mundaka', 'tides'], ['fr', 'Hossegor ou Lacanau ?', 'compare'], ['fr', 'quel budget pour Bali ?', 'budget'], ['fr', 'comment changer la langue ?', 'help'],
  ['fr', 'où sont les pays ?', 'help'], ['fr', 'c’est quoi une baïne ?', 'learn'], ['fr', 'qui es-tu ?', 'who'], ['fr', 'où en est ma progression ?', 'progress'],
  ['en', 'Where can I surf in March as a beginner?', 'where'], ['en', 'best time to go to Jeffreys Bay', 'when'], ['en', 'Is Pipeline safe?', 'safety'],
  ['en', 'emergency number in Australia', 'emergency'], ['en', 'I got stung by a jellyfish', 'medical'], ['en', 'what currency do they use in Japan', 'practical'],
  ['en', 'how do you say thank you in Portugal', 'culture'], ['en', 'water temperature in Uluwatu in August', 'conditions'], ['en', 'help me plan a trip to Portugal', 'trip'],
  ['en', 'Pipeline or Teahupoo?', 'compare'], ['en', 'what wildlife is there at Hanauma Bay', 'fauna'], ['en', 'how do I change the language?', 'help'], ['en', 'who are you?', 'who'],
  ['es', '¿Dónde bucear en febrero?', 'where'], ['es', '¿Cuándo ir a Tarifa?', 'when'], ['es', '¿Es peligroso Mundaka?', 'safety'], ['es', 'número de emergencia en México', 'emergency'],
  ['es', 'qué moneda usan en Marruecos', 'practical'], ['es', '¿cómo se dice gracias en Japón?', 'culture'], ['es', 'quiero preparar un viaje a Costa Rica', 'trip'],
  ['es', 'temperatura del agua en Tarifa en agosto', 'conditions'], ['es', '¿quién eres?', 'who'], ['es', 'quiero aprender a surfear', 'learn']
];
test('intentions : ' + INTENTS.length + ' questions en français, en anglais et en espagnol', () => {
  for (const [lang, q, intent] of INTENTS) assert.equal(guide({ lang }).reply(q).intent, intent, `${lang} : ${q}`);
});

test('politesses et hors sujet : une vraie réponse, ce que Poulpy sait faire et trois questions possibles', () => {
  for (const lang of ['fr', 'en', 'es']) {
    const g = guide({ lang });
    for (const [q, intent] of [['Bonjour', 'hello'], ['merci !', 'thanks'], ['hello', 'hello'], ['gracias', 'thanks'], ['ça va ?', 'mood'], ['au revoir', 'bye'], ['t’es nul', 'sorry']]) assert.equal(g.reply(q).intent, intent, q);
    for (const q of ['Raconte-moi une histoire de pirates', 'bitcoin', 'asdf qwerty', 'écris-moi un poème sur les nuages']) {
      const a = g.reply(q);
      assert.equal(a.intent, 'unknown', q);
      assert.ok(a.text.length >= 2 && a.chips.length === 3, 'ce que Poulpy sait faire, puis trois questions : ' + q);
      for (const c of a.chips) assert.notEqual(guide({ lang }).reply(c.label, { act: c.act }).intent, 'unknown', 'suggestion comprise : ' + c.label);
    }
  }
  const g = guide();
  assert.match(text(g.reply('Je vais à Tombouctou')), /Je ne trouve pas « Tombouctou » dans le catalogue/);
  assert.match(text(g.reply('et le wingfoil ?')), /Le catalogue couvre le surf, le bodyboard/);
  const a = g.reply('Quelle est la capitale de l’Australie ?');
  assert.equal(a.intent, 'country'); assert.match(text(a), /^Ça, je ne l’ai pas dans mes fiches\. Voilà ce que je sais :/);
});

/* ================= Suites de conversation ================= */
test('suite : « et en juillet ? », « et pour débutant ? », « plutôt en Asie », « d’autres idées », « le deuxième », « dis-m’en plus »', () => {
  const g = guide();
  let a = g.reply('Où partir en février pour plonger ?');
  assert.equal(a.intent, 'where'); assert.match(a.text[0], /Plongée, février/);
  a = g.reply('plutôt en Asie'); assert.match(a.text[0], /Plongée, février, Asie/);
  for (const c of a.cards) assert.equal(spot(c.id).world, 'as');
  a = g.reply('et pour débutant ?'); assert.match(a.text[0], /Plongée, débutant, février, Asie/);
  for (const c of a.cards) assert.equal(spot(c.id).level, 'debutant');
  const first = a.cards.map(c => c.id);
  a = g.reply('et en juillet ?'); assert.match(a.text[0], /Plongée, débutant, juillet, Asie/);
  const b = g.reply('d’autres idées');
  assert.ok(b.cards.length && b.cards.every(c => !a.cards.some(x => x.id === c.id)), 'la page suivante ne répète pas les spots déjà montrés');
  const second = b.cards[1] || b.cards[0];
  const s = g.reply(b.cards[1] ? 'le deuxième' : 'le premier');
  assert.equal(s.intent, 'spot'); assert.equal(s.cards[0].id, second.id);
  const more = g.reply('dis-m’en plus');
  assert.equal(more.intent, 'spot'); assert.ok(more.text.length);
  assert.notDeepEqual(first, []);
});

test('suite : le spot dont on parle reste le sujet (saison, mois, sécurité, matériel), en trois langues', () => {
  for (const [lang, qs] of [['fr', ['Quand partir à Hossegor ?', 'et en août ?', 'c’est dangereux ?', 'quelle combinaison ?']],
    ['en', ['When to go to Hossegor?', 'and in August?', 'is it safe?', 'which wetsuit?']], ['es', ['¿Cuándo ir a Hossegor?', '¿y en agosto?', '¿es peligroso?', '¿qué neopreno?']]]) {
    const g = guide({ lang });
    const intents = qs.map(q => g.reply(q).intent);
    assert.deepEqual(intents, ['when', 'when', 'safety', 'gear'], lang);
    assert.equal(g.context().spot, 'hossegor');
  }
});

test('suite : un nouveau lieu remplace l’ancien ; une recherche écrite en toutes lettres repart de zéro', () => {
  const g = guide();
  g.reply('Quand partir à Hossegor ?');
  assert.match(text(g.reply('et Lacanau ?')), /^Lacanau Océan \(surf\)/);
  g.reply('kite en août'); g.reply('plutôt en Europe');
  const a = g.reply('Quel spot pour débuter le surf ?');
  assert.match(a.text[0], /^<b>Surf, débutant<\/b>/, 'ni le kite, ni août, ni l’Europe ne restent');
  /* Une région pour une question de spot : Poulpy demande lequel, et « le premier » garde la question. */
  const ask = g.reply('sécurité à Bali');
  assert.equal(ask.cards.length, 3); assert.match(ask.text[0], /compte plusieurs spots/);
  const pick = g.reply('le premier');
  assert.equal(pick.intent, 'safety'); assert.equal(g.context().spot, ask.cards[0].id);
});

test('contexte de l’écran : fiche ouverte, page d’un pays, voyage en cours', () => {
  let g = guide({ screen: { key: 'detail:uluwatu', spot: 'uluwatu' } });
  assert.match(text(g.greet()), /Tu regardes Uluwatu/);
  assert.match(text(g.reply('quand y aller ?')), /^Uluwatu \(surf\)/);
  assert.match(text(g.reply('et la sécurité ?')), /^Uluwatu : danger/);
  g = guide({ screen: { key: 'pays:Portugal', country: 'Portugal' } });
  assert.match(text(g.greet()), /Portugal, bonne idée/);
  const a = g.reply('un spot pour débuter');
  assert.ok(a.cards.length && a.cards.every(c => spot(c.id).country === 'Portugal' && spot(c.id).level === 'debutant'));
  g = guide({ screen: { key: 'voyage:t1', trip: { id: 't1', name: 'Bali 2027' } }, trips: [{ id: 't1', name: 'Bali 2027', steps: [{ spotId: 'uluwatu' }, { spotId: 'padang' }] }] });
  assert.match(text(g.greet()), /Ton voyage « Bali 2027 » est ouvert/);
  const t = g.reply('mes voyages');
  assert.match(text(t), /Tu as un voyage en cours : « Bali 2027 »/); assert.deepEqual(t.facts, [{ k: 'Bali 2027', v: '2 étapes' }]);
  assert.deepEqual(t.actions[0], { label: 'Ouvrir « Bali 2027 »', do: 'trip', id: 't1' });
  /* L’écran change pendant la discussion : la fiche qu’on vient d’ouvrir devient le sujet. */
  g = guide(); g.greet(); g.reply('Quand partir à Hossegor ?');
  g.env.state.screen = { key: 'detail:lacanau', spot: 'lacanau' };
  assert.match(text(g.reply('c’est dangereux ?')), /^Lacanau Océan : danger/);
});

/* ================= Exactitude face aux données ================= */
test('saison d’un spot : la période annoncée est celle de l’onglet Saisons (yearFor, topMonths, HAND_SEASONS)', () => {
  let checked = 0, almost = 0;
  for (const lang of ['fr', 'en', 'es']) {
    const sample = D.spots.filter((s, i) => i % 9 === (lang === 'fr' ? 0 : lang === 'en' ? 3 : 6));
    for (const s of sample) {
      const act = s.sports[0], c = D.climate[s.id];
      if (!c || !SDM.yearFor(c, act, s).some(v => v != null)) continue;
      if (['kitesurf', 'windsurf'].includes(act) && (SDM.month(c, 0).kiteMax ?? 99) <= SDM.WIND_SEEN) continue;
      const tm = SDM.topMonths(SDM.yearFor(c, act, s), act);
      if (!tm.ranges.length || tm.months.length === 12) continue;
      const a = guide({ lang }).reply('', { act: { intent: 'when', spot: s.id, act } });
      if (tm.months.length >= 10) {
        /* Dix ou onze mois : Poulpy nomme les mois qui manquent (« presque toute l’année, sauf en juin »). */
        for (const m of [...Array(12).keys()].filter(x => !tm.months.includes(x))) assert.ok(text(a).includes(SDM.periodText([[m, m]], x => month(lang, x), lang)), `${lang} ${s.id} (${act}) : mois manquant ${m} dans « ${a.text[0]} »`);
        almost++;
      }
      else assert.ok(text(a).includes(fichePeriod(s, act, lang)), `${lang} ${s.id} (${act}) : attendu « ${fichePeriod(s, act, lang)} » dans « ${a.text[0]} »`);
      checked++;
    }
  }
  assert.ok(checked > 150 && almost >= 1, 'spots vérifiés : ' + checked + ', dont presque toute l’année : ' + almost);
  assert.match(text(guide().reply('Quand partir à Lacanau ?')), /^Lacanau Océan \(surf\) : presque toute l’année, sauf en juin\./);
  /* Saisons posées à la main : Hossegor en septembre et octobre, Muizenberg de mai à septembre. */
  assert.match(text(guide().reply('Quand partir à Hossegor ?')), /de septembre à octobre/);
  assert.match(text(guide().reply('Quand surfer à Muizenberg ?')), /de mai à septembre/);
  /* Vent local que nos moyennes ne voient pas : Poulpy le dit, il ne donne pas de mois. */
  const tarifa = guide().reply('Quand faire du kite à Tarifa ?');
  assert.match(text(tarifa), /le vent local échappe à nos moyennes/); assert.doesNotMatch(tarifa.text[0], /janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre/);
});

test('niveau du mois et température de l’eau : ceux de la fiche et des normales', () => {
  const LEVELS = ['peu favorable', 'possible', 'bon', 'très bon'];
  for (const [id, act] of [['hossegor', 'surf'], ['uluwatu', 'surf'], ['dakhla', 'kitesurf'], ['maldives', 'plongee'], ['lacanau', 'surf'], ['jbay', 'surf']]) {
    const s = spot(id), y = SDM.yearFor(D.climate[id], act, s), tm = SDM.topMonths(y, act);
    for (const m of [0, 3, 6, 9]) {
      const L = SDM.level(y[m]); if (L == null) continue;
      const off = tm.level >= 1 && L === tm.level && !tm.months.includes(m), shown = off ? Math.max(1, L - 1) : L;
      const g = guide(); g.reply('', { act: { intent: 'when', spot: id, act } });
      const a = g.reply('', { act: { intent: 'when', month: m } });
      assert.match(a.text[0], new RegExp('niveau « ' + LEVELS[shown] + ' »'), `${id} ${m}`);
      const sea = D.lite[id][0][m];
      if (sea != null) assert.match(text(a), new RegExp('L’eau est autour de ' + sea + ' °C'), `${id} ${m}`);
    }
  }
  for (const s of D.spots.filter((x, i) => i % 23 === 0 && x.waterType === 'sea' && D.lite[x.id] && D.lite[x.id][0][7] != null)) {
    const a = guide().reply('température de l’eau', { act: { intent: 'conditions', spot: s.id, month: 7 } });
    assert.ok(text(a).includes('eau autour de ' + D.lite[s.id][0][7] + ' °C en moyenne'), s.id + ' : ' + a.text[0]);
  }
});

test('saison d’un pays : les mois du guide du pays (CulturesModel.bestMonths)', () => {
  let checked = 0;
  for (const c of ['France', 'Portugal', 'Maroc', 'Indonésie', 'Australie', 'Mexique', 'Égypte', 'Brésil', 'Espagne', 'Afrique du Sud']) {
    const list = D.spots.filter(s => s.country === c), a = guide().reply('', { act: { intent: 'when', country: c } });
    for (const f of ['surf', 'vent', 'sousleau']) {
      const r = CM.bestMonths(list, f, D.climate, SDM);
      if (!r || r === 'unseen' || !r.ranges.length) continue;
      const p = SDM.periodText(r.ranges, m => month('fr', m), 'fr', r.mostly), expected = p.charAt(0).toUpperCase() + p.slice(1);
      assert.ok(a.facts.some(x => x.v === expected), `${c} ${f} : « ${expected} » attendu parmi ${JSON.stringify(a.facts)}`);
      checked++;
    }
  }
  assert.ok(checked >= 15, 'familles vérifiées : ' + checked);
});

test('où partir : chaque spot proposé respecte tous les critères, et la saison est celle de la fiche', () => {
  const cases = [['Un spot de surf pour débuter au Portugal', { act: 'surf', level: 'debutant', country: 'Portugal' }], ['kite en août en Europe', { act: 'kitesurf', month: 7, world: 'eu' }],
    ['plongée en février en Asie', { act: 'plongee', month: 1, world: 'as' }], ['snorkeling aux Caraïbes', { act: 'snorkeling' }], ['surf en janvier', { act: 'surf', month: 0 }], ['windsurf intermédiaire en Espagne', { act: 'windsurf', level: 'intermediaire', country: 'Espagne' }]];
  for (const [q, want] of cases) {
    const g = guide(); let a = g.reply(q), seen = 0;
    for (let page = 0; page < 4 && a.cards.length; page++) {
      for (const c of a.cards) {
        const s = spot(c.id); seen++;
        assert.ok(s.sports.includes(want.act), `${q} : ${s.id} sans ${want.act}`);
        if (want.level) assert.equal(s.level, want.level, q + ' : ' + s.id);
        if (want.country) assert.equal(s.country, want.country, q + ' : ' + s.id);
        if (want.world) assert.equal(s.world === 'fr' ? 'eu' : s.world, want.world, q + ' : ' + s.id);
        if (want.month != null) {
          const y = SDM.yearFor(D.climate[s.id], want.act, s), tm = SDM.topMonths(y, want.act), L = SDM.level(y[want.month]);
          const shown = tm.level >= 1 && L === tm.level && !tm.months.includes(want.month) ? Math.max(1, L - 1) : L;
          assert.ok(shown >= 2, `${q} : ${s.id} est « ${shown} » ce mois-là`);
          assert.ok(c.lines.some(l => l.includes(['', '', 'bon', 'très bon'][shown] + ' en ' + month('fr', want.month))), `${q} : ${s.id} ${JSON.stringify(c.lines)}`);
          const sea = s.waterType === 'sea' && D.lite[s.id] ? D.lite[s.id][0][want.month] : null;
          if (sea != null) assert.ok(c.lines.includes('Eau ' + sea + ' °C en moyenne'), `${q} : ${s.id} ${JSON.stringify(c.lines)}`);
        }
      }
      if (!a.chips.some(x => x.act.intent === 'others')) break;
      a = g.reply('d’autres idées');
    }
    assert.ok(seen > 0, q);
  }
  /* Sans sport : les mois prudents de l’accueil (data/seasons.json). */
  const a = guide().reply('Où partir en mai ?');
  assert.ok(a.cards.length === 3 && a.cards.every(c => D.seasons[c.id].includes(4) && c.lines.includes('En saison en mai')));
  /* Eau chaude : au moins 24 °C ce mois-là (critère « warm » du planificateur). */
  const w = guide().reply('où l’eau est chaude en janvier ?');
  assert.ok(w.cards.length && w.cards.every(c => D.lite[c.id][0][0] >= 24));
  /* Le nombre annoncé est le nombre de spots qui correspondent. */
  const n = D.spots.filter(s => s.country === 'Portugal' && s.sports.includes('surf')).length;
  assert.match(guide().reply('surf au Portugal').text[0], new RegExp('Surf, Portugal</b> : (j’ai )?' + n + ' spots'));
  /* Aucun résultat : Poulpy le dit et propose d’élargir. */
  const none = guide().reply('plongée expert en Suisse en janvier');
  assert.equal(none.cards.length, 0); assert.match(text(none), /aucun spot du catalogue ne correspond/); assert.ok(none.chips.length >= 2);
});

test('sécurité d’un spot : jauge calculée, lignes de danger de la fiche, numéro des données', () => {
  for (const lang of ['fr', 'en', 'es']) {
    const t = H.translator(lang);
    for (const s of D.spots.filter((x, i) => i % 31 === 0)) {
      const a = guide({ lang }).reply('', { act: { intent: 'safety', spot: s.id } });
      const g = D.app.dangerGauge(s), lines = (s.dangers.length ? s.dangers : (s.carnet && s.carnet.dangers) || []).map(d => d[1]).filter(Boolean);
      assert.deepEqual(a.facts.map(f => f.v), [...lines].slice(0, 3).map(x => t(x)), s.id);
      if (g.n == null) assert.ok(!/\d sur 4|\d out of 4|\d de 4/.test(a.text[0]), s.id); else assert.ok(a.text[0].includes(String(g.n)), s.id);
      const e = D.app.countryEmergency(s), tail = text(a);
      if (e.call) assert.ok(a.after.some(p => p.includes('<b>' + e.call + '</b>')), s.id + ' : ' + tail);
      else assert.ok(!a.after.some(p => /\d{2,}/.test(p)), s.id + ' : aucun numéro sans donnée');
      assert.ok(a.note, 'rappel : les conditions réelles priment');
    }
  }
  const h = guide({ user: { level: 'debutant' } }).reply('Hossegor, c’est dangereux ?');
  assert.match(text(h), /Pour ton niveau débutant, ce spot est au-dessus de tes repères\./);
});

test('urgences : le numéro de countryEmergency pour chaque pays, et rien d’inventé quand il n’y en a pas', () => {
  const countries = [...new Set(D.spots.map(s => s.country))];
  let withNumber = 0, without = 0;
  for (const c of countries) {
    const e = D.app.countryEmergency(c), a = guide().reply('', { act: { intent: 'emergency', country: c } });
    assert.match(a.text[0], /^Si quelqu’un est en danger maintenant/, 'la consigne passe en premier');
    if (e.call) {
      withNumber++;
      assert.ok(a.text[1].endsWith('appelle le <b>' + e.call + '</b>.'), c + ' : ' + a.text[1]);
      assert.deepEqual(a.actions[0], { label: 'Appeler le ' + e.call, do: 'call', tel: String(e.call).replace(/[^\d+]/g, '') }, c);
      assert.deepEqual(a.facts.map(f => f.v), [e.sea].filter(x => x && !/^Repère/.test(x)).concat([...e.more]), c);
    } else {
      without++;
      assert.match(a.text[1], /je n’ai pas de numéro d’urgence vérifié/, c);
      assert.ok(!a.actions.some(x => x.do === 'call'), c + ' : pas de bouton d’appel');
      assert.ok(a.text[1].includes(e.sea), c);
    }
  }
  assert.equal(withNumber + without, 118); assert.ok(without >= 6, 'pays sans numéro sûr : ' + without);
  assert.match(text(guide().reply('numéro d’urgence au Nicaragua')), /Les sources officielles se contredisent : demande le numéro sur place\./);
  assert.ok(text(guide().reply('numéro d’urgence au Maroc')).includes('150'), 'Maroc : 150 depuis le 15 déc. 2026');
  /* Sans pays : Poulpy le demande, il ne devine pas. */
  const a = guide().reply('urgence !');
  assert.match(text(a), /Dis-moi le pays et je te donne son numéro\./);
  /* Quatrième passe : sans pays, seul le 112 (numéro commun de l’Union européenne, déjà publié dans l’app). */
  assert.deepEqual(a.actions.map(x => x.tel), ['112']);
});

test('santé et plongée : aucun conseil au-delà des fiches, et jamais le numéro d’une conversation passée', () => {
  /* « Mon ami fait un malaise » est un accident en cours : un appel à l’aide (relecture de la v18, tests/poulpy-sujets.test.js). */
  assert.equal(guide().reply('mon ami fait un malaise').intent, 'emergency');
  for (const q of ['je me suis fait piquer par une méduse', 'I cut my foot on the reef, it is bleeding', 'me ha picado una medusa', 'combien de paliers de décompression à 40 m ?']) {
    const g = guide(); g.reply('Quelle est la monnaie en Indonésie ?');
    const a = g.reply(q);
    assert.equal(a.intent, 'medical', q);
    assert.match(a.text[0], /^Je ne donne pas de conseil médical\./);
    /* v19 : un signe en cours donne toujours l’appel aux secours ; sans pays dans le message, c’est le 112 et le bouton Urgence,
       jamais le numéro du pays de la conversation passée (l’Indonésie). */
    assert.ok(!a.facts.length && a.actions.every(x => x.do === 'call' && x.tel === '112'), 'pas de numéro tiré de la conversation : ' + q);
    assert.doesNotMatch(text(a), /rince|vinaigre|eau chaude|désinfecte|applique|urine|pommade|comprime|rinse|vinegar|enjuaga|vinagre/i, q);
  }
  assert.match(text(guide().reply('accident de décompression')), /Pour la plongée, je m’en tiens aux fiches/);
  /* Avec le pays dans la question, ou la fiche ouverte : le numéro des données. */
  assert.match(text(guide().reply('piqûre de méduse à Hawaï')), /États-Unis : en cas d’urgence, appelle le 911\./);
  assert.match(text(guide({ screen: { key: 'detail:hossegor', spot: 'hossegor' } }).reply('je me suis blessé')), /France : en cas d’urgence, appelle le 112\./);
});

test('pays : monnaie, prises, conduite, langues, salut, merci, plat et fête viennent du guide et des cultures (118 pays, 3 langues)', () => {
  for (const lang of ['fr', 'en', 'es']) {
    const t = H.translator(lang);
    for (const c of Object.keys(D.cultures.fr)) {
      const b = (D.guide[lang][c] || {}).brief || {}, e = D.cultures[lang][c];
      const p = guide({ lang }).reply('', { act: { intent: 'practical', country: c } });
      const want = [['Monnaie', b.currency], ['Prises', b.plugs], ['Conduite', b.driving]].filter(x => x[1] && x[1].t).map(([k, v]) => ({ k: t(k), v: v.t })).concat(e.langs ? [{ k: t('Langues'), v: e.langs }] : []);
      assert.deepEqual(p.facts, want, lang + ' ' + c);
      const w = text(guide({ lang }).reply('', { act: { intent: 'culture', country: c, sub: 'words' } }));
      if (e.hello) assert.ok(w.includes(e.hello[0]), `${lang} ${c} : salut`);
      if (e.hello && e.thanks) assert.ok(w.includes(e.thanks.word), `${lang} ${c} : merci`);
      if (e.food) assert.ok(text(guide({ lang }).reply('', { act: { intent: 'culture', country: c, sub: 'food' } })).includes(e.food[0]), `${lang} ${c} : plat`);
      if (e.fete) { const f = text(guide({ lang }).reply('', { act: { intent: 'culture', country: c, sub: 'fete' } })); assert.ok(f.includes(e.fete.title) && f.includes(e.fete.when), `${lang} ${c} : fête`); }
    }
  }
  const a = guide().reply('Indonésie');
  assert.match(a.text[0], new RegExp('Indonésie</b>(,| :) (j’y connais )?' + D.spots.filter(s => s.country === 'Indonésie').length + ' spots'));
  assert.deepEqual(a.actions, [{ label: 'Guide : Indonésie', do: 'country', country: 'Indonésie' }]);
  assert.match(text(guide().reply('faut-il un visa pour l’Indonésie ?')), /Visa, passeport, vaccins : je n’ai pas ces infos dans le guide/);
});

test('conditions : le dernier relevé gardé, avec son heure ; sinon Poulpy le dit et donne les moyennes du mois', () => {
  const at = NOW.getTime() - 40 * 60e3;
  let g = guide({ conditions: { hossegor: { at, inland: false, now: { windKmh: 14, windDir: 90, swellM: 1.8, swellS: 12, waterC: 15 } } } });
  let a = g.reply('Les conditions à Hossegor ?');
  assert.equal(a.text[0], '<b>Hossegor</b>. Relevé à 9 h 20.');
  assert.deepEqual(a.facts, [{ k: 'Houle', v: '1,8 m (12 s)' }, { k: 'Vent', v: '14 km/h' }, { k: 'Eau', v: '15 °C' }]);
  assert.equal(a.note, 'Un relevé chiffré ne remplace jamais ce que tu vois sur place.');
  assert.deepEqual(a.actions[0], { label: 'Voir les conditions du jour', do: 'tab', id: 'hossegor', tab: 'meteo' });
  /* Relevé de la veille : annoncé comme ancien. */
  g = guide({ conditions: { hossegor: { at: NOW.getTime() - 26 * 3600e3, inland: false, now: { windKmh: 20, windDir: 0, swellM: 2.4, swellS: 14, waterC: 15 } } } });
  a = g.reply('Les conditions à Hossegor ?');
  assert.match(a.text[0], /Relevé hier à 8 h 00/); assert.match(text(a), /C’est un ancien relevé/);
  /* Aucun relevé : jamais de chiffre du jour inventé. */
  a = guide().reply('Les conditions à Hossegor aujourd’hui ?');
  assert.match(a.text[0], /(Je n’ai pas de relevé du jour pour|Pas de relevé récent pour) <b>Hossegor<\/b>/);
  const l = D.lite.hossegor;
  assert.deepEqual(a.facts, [{ k: 'Eau', v: l[0][11] + ' °C' }, { k: 'Air', v: l[1][11] + ' °C au plus chaud' }, { k: 'Pluie', v: l[3][11] + ' jours dans le mois' }, { k: 'Soleil', v: l[2][11] + ' h par jour' }]);
  assert.equal(a.note, 'Ce sont des moyennes de plusieurs années, pas une prévision.');
  /* Repère de combinaison : les seuils de SpotDataModel.wetsuit. */
  assert.match(text(guide().reply('quelle combinaison pour Hossegor en mars ?')), /eau autour de 12 °C en moyenne\. Repère combinaison : 5\/4 \+ chaussons\/gants\/cagoule\./);
});

test('budget, comparaison, faune : les repères de la fiche', () => {
  const s = spot('hossegor'), e = Guide.estimate({ country: s.country, loc: s.loc, world: s.world }, D.guides.spots.hossegor.z);
  let a = guide().reply('quel budget pour Hossegor, 5 jours ?');
  assert.match(a.text[0], new RegExp(`Hossegor</b> : (compte ${e.lo} à ${e.hi} € la nuit|la nuit coûte entre ${e.lo} et ${e.hi} €) \\(camping\\)\\.`));
  assert.match(text(a), new RegExp(`En haute saison, plutôt ${e.peakLo} à ${e.peakHi} €\\.`)); assert.match(text(a), new RegExp(`Pour 4 nuits, ça fait environ ${e.lo * 4} à ${e.hi * 4} €, hébergement seul\\.`));
  assert.match(a.note, /pas un prix en direct/);
  /* Repère de prix pas encore chargé : le moteur le demande au lieu de donner un chiffre approché. */
  const g = guide({ budget: false }); assert.deepEqual(g.needs('quel budget pour Hossegor ?'), ['budget']);
  a = guide().reply('Hosegor ou Lacanau ?');
  assert.deepEqual(a.cards.map(c => c.id), ['hossegor', 'lacanau'], 'dans l’ordre de la question, faute de frappe comprise');
  assert.deepEqual(a.cards.map(c => c.lines[0]), ['hossegor', 'lacanau'].map(id => `Danger estimé : ${D.app.dangerGauge(spot(id)).n} sur 4, estimation Ocean Buddy`));
  assert.deepEqual(a.cards.map(c => c.lines[1]), ['hossegor', 'lacanau'].map(id => `Eau ${D.lite[id][0][11]} °C en moyenne en décembre`));
  /* Hossegor : la période de la fiche. Lacanau : onze mois sur douze, dits « presque toute l’année ». */
  assert.equal(SDM.topMonths(SDM.yearFor(D.climate.lacanau, 'surf', spot('lacanau')), 'surf').months.length, 11);
  assert.deepEqual(a.cards.map(c => c.lines[2]), ['Surf : ' + fichePeriod(spot('hossegor'), 'surf'), 'Surf : presque toute l’année']);
  assert.match(text(a), /Hossegor est classé expert, Lacanau Océan intermédiaire\./);
  /* Faune : le champ « fauna » de la fiche, sinon les espèces de la zone de l’onglet Nature. */
  const f = D.spots.find(x => x.fauna); assert.ok(text(guide().reply('', { act: { intent: 'fauna', spot: f.id } })).includes(f.fauna));
  const z = D.spots.find(x => !x.fauna && D.app.SPOT_ZONE[x.id]), zone = D.app.BIOZONE[D.app.SPOT_ZONE[z.id]];
  a = guide().reply('', { act: { intent: 'fauna', spot: z.id } });
  assert.ok(H.strip(a.text[0]).includes(zone.l) && H.strip(a.text[0]).includes(zone.s));
  assert.ok(a.facts.length && a.facts.every(x => zone.sp.some(sp => sp[0] === x.k && sp[4] === x.v)), 'espèces de la zone, mot pour mot');
  const turtles = guide().reply('Où voir des tortues ?');
  /* Seconde passe : la description de la fiche compte aussi (« des centaines de raies manta se rassemblent… » à Hanifaru). */
  assert.ok(turtles.cards.length === 3 && turtles.cards.every(c => { const sp = spot(c.id), zz = D.app.BIOZONE[D.app.SPOT_ZONE[sp.id]]; return /tortue/i.test(sp.fauna || '') || /tortue/i.test(sp.desc || '') || (zz && zz.sp.some(x => /tortue/i.test(x[0]))); }));
});

/* ================= Chargement à la demande ================= */
test('données pas encore chargées : le moteur dit ce qu’il lui faut, sans changer la conversation, et ne donne aucun chiffre en attendant', () => {
  const g = guide({ sans: ['climate', 'lite', 'cultures', 'guide'] });
  assert.deepEqual(g.needs('Quand partir à Hossegor ?'), ['climate']);
  assert.deepEqual(g.needs('surf en juillet'), ['climate', 'lite']);
  assert.deepEqual(g.needs('quelle monnaie au Japon ?'), ['guide', 'cultures']);
  assert.deepEqual(g.needs('comment dit-on merci au Japon ?'), ['cultures']);
  assert.equal(g.context().turn, 0, 'needs() ne fait pas avancer la conversation');
  const a = g.reply('Quand partir à Hossegor ?');
  assert.match(a.text[0], /nos repères de saison retiennent|Je n’ai pas de saison fiable/, 'sans les normales : les mois prudents de l’accueil, ou rien');
  assert.deepEqual(guide().needs('Quand partir à Hossegor ?'), []);
  /* needs() puis reply() donne la même réponse que reply() seul (même tirage des tournures). */
  const g1 = guide({ seed: 5 }), g2 = guide({ seed: 5 });
  g1.needs('Où partir en mai ?');
  assert.equal(text(g1.reply('Où partir en mai ?')), text(g2.reply('Où partir en mai ?')));
});

/* ================= Fluidité ================= */
test('tournures : plusieurs formulations, jamais deux fois de suite la même ; suggestions qui changent et sont toujours comprises', () => {
  const g = guide({ seed: 11 }), seen = new Set(); let prev = null;
  for (let i = 0; i < 12; i++) {
    const a = g.reply('Raconte-moi une blague sur les nuages').text[0];
    assert.notEqual(a, prev, 'pas deux fois de suite la même phrase'); prev = a; seen.add(a);
  }
  assert.ok(seen.size >= 3);
  const starts = new Set(); for (let seed = 1; seed < 30; seed++) starts.add(guide({ seed }).reply('Quand partir à Uluwatu ?').text[0].replace(/<[^>]+>/g, '').split(':')[1].trim().split(' ').slice(0, 2).join(' '));
  assert.ok(starts.size >= 3, 'tournures de « quand partir » : ' + [...starts].join(' | '));
  /* Chaque suggestion proposée après une réponse est comprise (aucune ne mène à « je ne sais pas »). */
  const battery = ['Où partir en février pour plonger ?', 'Quand partir à Hossegor ?', 'Indonésie', 'Uluwatu', 'Hossegor, c’est dangereux ?', 'quelle monnaie au Japon ?', 'comment dit-on merci au Japon ?',
    'un voyage au Portugal', 'quel budget pour Bali ?', 'les marées', 'quelle faune à Uluwatu ?', 'Hossegor ou Lacanau ?', 'les conditions à Lacanau', 'bonjour', 'surf débutant en Suisse en janvier', 'qui es-tu ?'];
  for (const lang of ['fr', 'en', 'es']) for (const q of battery) {
    const g0 = guide({ lang }), a = g0.reply(q), labels = a.chips.map(c => c.label);
    assert.equal(new Set(labels).size, labels.length, 'pas de suggestion en double : ' + q);
    for (let i = 0; i < a.chips.length; i++) {
      const g1 = guide({ lang }); const a1 = g1.reply(q); const c = a1.chips[i];
      const r = g1.reply(c.label, { act: c.act });
      assert.ok(r.intent !== 'unknown' && r.text.length, `${lang} « ${q} » puis « ${c.label} » : ${r.intent}`);
    }
  }
  const a = guide().reply('Où partir en février pour plonger ?'), b = guide().reply('Quand partir à Hossegor ?');
  assert.notDeepEqual(a.chips.map(c => c.label), b.chips.map(c => c.label), 'les suggestions suivent la réponse');
});

test('réponses courtes : au plus trois cartes, trois boutons, quatre suggestions ; le détail se demande ensuite', () => {
  const qs = ['Où partir en février pour plonger ?', 'Quand partir à Hossegor ?', 'Indonésie', 'Uluwatu', 'Hossegor, c’est dangereux ?', 'quelle monnaie au Japon ?', 'un voyage au Portugal', 'les marées', 'c’est quoi une baïne ?'];
  for (const q of qs) {
    const g = guide(), a = g.reply(q);
    assert.ok(a.cards.length <= 3 && a.actions.length <= 3 && a.chips.length <= 4, q);
    assert.ok(a.text.length <= 3, q + ' : ' + a.text.length + ' paragraphes');
    for (const p of a.text) assert.ok(p.replace(/<[^>]+>/g, '').length <= 330, q + ' : paragraphe trop long');
    if (a.chips.some(c => c.act.intent === 'more')) assert.ok(g.reply('dis-m’en plus').text.length, q + ' : la suite existe');
  }
  /* Seul le gras est permis dans le texte, et les valeurs venues des données sont échappées. */
  const g = guide(); g.env.spots.push({ id: 'zz-test', name: 'Zz <img src=x> Test', loc: 'Nulle part', level: 'debutant', sports: ['surf'], dangers: [], desc: 'Essai <script>x</script>.', tip: '', world: 'eu', country: 'France', waterType: 'sea', custom: false });
  const g2 = H.Brain.create(g.env), a = g2.reply('', { act: { intent: 'spot', spot: 'zz-test' } });
  g.env.spots.pop();
  assert.doesNotMatch(a.text.join(''), /<(?!\/?b>)/, 'aucune autre balise que <b>');
});

test('mémoire : la jauge gardée suit les lignes de danger de la fiche, la normalisation gardée rend le même texte', () => {
  const g = guide(), s = spot('hossegor'), keep = s.dangers;
  const before = text(g.reply('c’est dangereux Hossegor ?'));
  try {
    /* De nouvelles lignes (les données du pays viennent d’arriver, ou la fiche a changé) : la jauge est recalculée. */
    s.dangers = [['Courants', 'Baïnes mortelles, plusieurs noyades chaque été.']];
    const hard = text(guide().reply('c’est dangereux Hossegor ?')), same = text(g.reply('c’est dangereux Hossegor ?'));
    assert.match(hard, /danger estimé 4 sur 4/); assert.match(same, /danger estimé 4 sur 4/, 'le même guide voit les nouvelles lignes');
    s.dangers = [['Fond', 'Quelques rochers.']];
    assert.match(text(g.reply('c’est dangereux Hossegor ?')), /danger estimé 2 sur 4/);
  } finally { s.dangers = keep; }
  assert.equal(text(guide().reply('c’est dangereux Hossegor ?')), text(guide().reply('c’est dangereux Hossegor ?')));
  assert.match(before, /Hossegor/);
  /* Deux questions identiques, l’une après l’autre et dans deux guides : la même compréhension (les textes gardés ne se mélangent pas). */
  for (const q of ['Où voir des tortues ?', 'plongée à Çıralı en août', 'L’île d’Yeu, c’est bien pour le kayak ?']) {
    const a = guide().understand(q), b = guide().understand(q), c = g.understand(q);
    assert.deepEqual([a.n, a.spots, a.intent, a.act], [b.n, b.spots, b.intent, b.act], q); assert.deepEqual([a.n, a.spots], [c.n, c.spots], q);
  }
});

test('vitesse : une réponse en quelques millisecondes une fois les données lues', () => {
  const g = guide(); g.reply('surf en janvier');
  const qs = ['Où partir en février pour plonger ?', 'kite en août en Europe', 'Quand partir au Portugal ?', 'Où voir des tortues ?', 'un spot'];
  /* Le temps d’une réponse est rapporté à celui d’un travail étalon mesuré au même moment, et chaque mesure est la meilleure de dix
     passes courtes : quand la machine est chargée (plusieurs suites de tests à la fois), le test ne rougit plus à tort. Mesuré le
     14 décembre 2026 sous forte charge : rapport de 3 à 5 (10 à 14 ms par réponse) ; avant la mise en mémoire des noms de mois, des
     textes normalisés et des jauges de danger, il dépassait 20. */
  const ms = f => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6; };
  const etalon = () => { let x = ''; for (let i = 0; i < 1500; i++) x = ('Récif de l’Étang-Salé n° ' + i).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + x.slice(0, 8); return x; };
  const bestQ = qs.map(() => Infinity); let unit = Infinity;
  for (let r = 0; r < 10; r++) { unit = Math.min(unit, ms(etalon)); qs.forEach((q, k) => { bestQ[k] = Math.min(bestQ[k], ms(() => { g.needs(q); g.reply(q); })); }); }
  const per = bestQ.reduce((x, y) => x + y, 0) / qs.length;
  assert.ok(per / unit < 12, 'une réponse coûte ' + (per / unit).toFixed(1) + ' fois le travail étalon (' + per.toFixed(1) + ' ms au mieux ; étalon ' + unit.toFixed(1) + ' ms)');
});

/* ================= Robustesse ================= */
test('conversations au hasard, en trois langues : jamais d’erreur, jamais de réponse vide ni de gabarit non rempli', () => {
  const A = ['', 'où partir', 'quand partir', 'quel spot', 'c’est dangereux', 'les conditions', 'la météo', 'budget', 'un voyage', 'la faune', 'quelle combinaison', 'numéro d’urgence', 'la monnaie',
    'comment dit-on merci', 'et', 'plutôt', 'where to go', 'when to go', 'is it safe', 'cuándo ir', 'dónde', 'les marées', 'd’autres idées', 'le deuxième', 'dis-m’en plus', 'oui', 'non', 'merci',
    'où voir des tortues', 'je me suis blessé', 'comment changer la langue'];
  const B = ['', 'à Hossegor', 'à Bali', 'au Portugal', 'en Asie', 'aux Caraïbes', 'Uluwatu', 'Lacanau ou Hossegor', 'France ou Espagne', 'in Hawaii', 'en México', 'à Tombouctou', 'ici', 'là-bas', 'Tarifa',
    'lac d’Annecy', 'Silfra', 'Maroc', 'Dakhla', 'en Bretagne'];
  const C = ['', 'en juillet', 'en février', 'cet été', 'maintenant', 'in march', 'en agosto', 'à Noël'];
  const E = ['', 'pour le surf', 'en kite', 'plongée', 'snorkeling', 'avec des enfants', 'pour débuter', 'niveau expert', 'pas cher', '10 jours', 'eau chaude', 'windsurf', 'paddle', 'kayak', 'bodyboard', 'baignade'];
  let seed = 2026; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const screens = [{}, { key: 'detail:hossegor', spot: 'hossegor' }, { key: 'pays:Maroc', country: 'Maroc' }];
  let n = 0;
  for (const lang of ['fr', 'en', 'es']) for (const sans of [[], ['climate', 'lite', 'cultures', 'guide']]) for (let conv = 0; conv < 24; conv++) {
    const g = guide({ lang, sans, seed: conv + 1, screen: screens[conv % 3], budget: conv % 2 === 0, user: conv % 2 ? { level: 'debutant', sport: 'surf', favs: new Set(['hossegor', 'uluwatu']) } : {},
      trips: conv % 4 === 0 ? [{ id: 't', name: 'Été', steps: [{ spotId: 'hossegor' }] }] : [] });
    g.greet();
    for (let turn = 0; turn < 6; turn++) {
      const q = [A[rnd(A.length)], B[rnd(B.length)], C[rnd(C.length)], E[rnd(E.length)]].filter(Boolean).join(' ') || '?';
      g.needs(q);
      const a = g.reply(q), out = text(a); n++;
      assert.ok(a.text.length || a.cards.length, `${lang} « ${q} » : réponse vide`);
      assert.doesNotMatch(out, /undefined|NaN|\{\d\}|\[object|\bnull\b/, `${lang} « ${q} » : ${out.slice(0, 160)}`);
      if (a.chips.length && rnd(2) === 0) {
        const c = a.chips[rnd(a.chips.length)], r = g.reply(c.label, { act: c.act });
        assert.notEqual(r.intent, 'unknown', `${lang} « ${q} » puis « ${c.label} »`);
        assert.doesNotMatch(text(r), /undefined|NaN|\{\d\}|\[object/, c.label);
      }
    }
  }
  assert.equal(n, 3 * 2 * 24 * 6);
});

test('essais du dossier docs/poulpy/ESSAIS.md : toutes les vérifications passent encore', () => {
  const { spawnSync } = require('node:child_process'), path = require('node:path');
  const r = spawnSync(process.execPath, [path.join(H.root, 'scripts/poulpy-essais.cjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^\d+ essais, 0 échec\(s\)/);
  assert.match(H.read('docs/poulpy/ESSAIS.md'), /\*\*(8\d|9\d) essais, toutes les vérifications passent\.\*\*/);
  assert.match(H.read('docs/poulpy/ESSAIS.md'), /# Relecture du 3 décembre : appels à l’aide/);
});
