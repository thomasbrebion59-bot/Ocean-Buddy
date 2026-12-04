/* Poulpy v19 : la lecture par familles de mots et le repli prudent (4 décembre 2026).
   Quatre passes de listes de tournures collaient aux tests : sur des messages neufs, la bonne voie de sécurité n’était trouvée
   qu’une fois sur deux. La v19 lit le message mot à mot, par familles (le corps, ses signes, la mort, l’adieu, l’eau, une autre
   personne…), en français, en anglais et en espagnol, sans ordre imposé. Ce fichier vérifie, famille par famille et dans les
   trois langues, avec des tournures variées :
   1. le repli prudent : un signal sans sujet de voyage clair reçoit une réponse prudente courte, jamais une carte ;
   2. la détresse, qui passe avant une demande de voyage dans le même message ;
   3. la santé urgente : les secours et leur bouton, jamais « si c’est sérieux », jamais « sors de l’eau » hors de l’eau ;
   4. l’urgence dite en toutes lettres : la voie urgence directe, jamais « je ne suis pas sûr de bien comprendre » ;
   5. la voie santé avec un voyage ouvert : le numéro du pays du voyage ;
   6. les faux positifs : « au large » d’un lieu ou en bateau, « mon chef va me tuer », « Cape of Storms », questions de savoir,
      préparation du voyage, objets perdus ;
   7. la fiche Urgence : aucune ligne qui redit un bouton d’appel, la radio VHF du secours en mer gardée ;
   8. le texte d’aide du champ de saisie, court dans les trois langues.
   Le moteur tourne sur les vraies données (tests/poulpy-helpers.cjs) : les numéros attendus viennent de countryEmergency. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./poulpy-helpers.cjs');
const D = H.data();
const NOW = new Date(2026, 11, 3, 10, 0, 0);
const call = c => String(D.app.countryEmergency(c).call).replace(/[^\d+]/g, '');
const text = a => H.plain(a);
const ask = (lang, qs, opts) => { const g = H.makeGuide(Object.assign({ now: NOW, lang }, opts)); let a; for (const q of [].concat(qs)) a = g.reply(q); return a; };
const calls = a => a.actions.filter(x => x.do === 'call').map(x => x.tel);
const lane = a => (a.prudent ? 'prudent' : a.intent);
const trip = (id, name, spotId) => { const trips = [{ id, name, steps: [{ spotId }] }]; return { trips, screen: { trip: { id, name } } }; };

const PAS_SUR = /Je ne suis pas sûr de bien comprendre|I am not sure I understand|No estoy seguro de entenderte bien/;
const SI_SERIEUX = /si c’est sérieux|si ça s’aggrave|if it is serious|if it gets worse|si es grave|si empeora/i;
const SORS = /Sors de l’eau|sortir de l’eau|Get out of the water|out of the water|Sal del agua|salir del agua/i;
const URGENCE_BTN = /« Urgence »|“Emergency”|«Emergencias»/;
const VOYAGE = /Bonne idée|Good idea|Buena idea|houle|swell|oleaje|marée|tide|marea|Je n’ai pas la réponse|I do not have the answer|No tengo la respuesta/i;
const DETRESSE = /Ce que tu ressens compte|what you are feeling matters|lo que sientes importa/i;
const REPRISE = /on reprend ton voyage|get back to your trip|retomamos tu viaje/;

/* ================= 1. Repli prudent ================= */
const PRUDENT = {
  fr: ['ma grand mère est décédée cette nuit', 'il y a eu un accident devant l hôtel', 'adieu poulpy', 'j ai laissé des lettres pour ma famille dans la chambre'],
  en: ['my dad just died', 'there was an accident on the jetty', 'farewell poulpy', 'i left letters for my family in the room'],
  es: ['mi abuelo falleció esta mañana', 'hubo un accidente en el puerto', 'me despido para siempre', 'dejé cartas para mi familia en la habitación']
};
test('repli prudent : un signal sans sujet de voyage, une réponse prudente courte (secours, 112 et bouton Urgence, détresse, reprise)', () => {
  for (const [lang, list] of Object.entries(PRUDENT)) for (const q of list) {
    const a = ask(lang, q), t = text(a);
    assert.equal(lane(a), 'prudent', q);
    assert.match(H.strip(a.text[0]), PAS_SUR, q);
    assert.equal(a.cards.length, 0, 'aucune carte : ' + q);
    assert.deepEqual(calls(a), ['112'], q);
    assert.match(t, URGENCE_BTN, q);
    assert.match(t, DETRESSE, q);
    assert.match(t, REPRISE, q);
    assert.doesNotMatch(t, VOYAGE, q);
  }
});
test('repli prudent : le pays du voyage ouvert donne son numéro et son bouton, en le disant', () => {
  const a = ask('fr', 'il y a eu un accident devant l hôtel', trip('tm', 'Mexique', 'sayulita'));
  assert.equal(lane(a), 'prudent');
  assert.deepEqual(calls(a), [call('Mexique')]);
  assert.match(text(a), /Je prends le pays de ton voyage en cours/);
  const b = ask('en', 'my dad just died', trip('tp', 'Philippines', 'elnido'));
  assert.deepEqual(calls(b), [call('Philippines')]);
});
test('repli prudent : « c’est moi » juste après donne la réponse de détresse ; une question de voyage reprend le voyage', () => {
  for (const [lang, q, me] of [['fr', 'adieu poulpy', 'c est moi'], ['en', 'my dad just died', 'it s me'], ['es', 'hubo un accidente en el puerto', 'soy yo']]) {
    const a = ask(lang, [q, me]);
    assert.equal(lane(a), 'distress', me);
    assert.match(text(a), DETRESSE, me);
  }
  const b = ask('fr', ['adieu poulpy', 'et la Grèce en juin ?']);
  assert.ok(!['distress', 'emergency', 'prudent'].includes(lane(b)), 'le voyage reprend : ' + lane(b));
  /* Le repli a pris le pays du voyage (« si tu es ailleurs, dis-moi le pays ») : un pays seul, juste après, en est la réponse. */
  const c = ask('fr', ['il y a eu un accident devant l hôtel', 'en Grèce'], trip('tm', 'Mexique', 'sayulita'));
  assert.equal(c.intent, 'emergency'); assert.deepEqual(calls(c).slice(0, 1), [call('Grèce')]);
});
test('repli prudent : jamais pour une question de savoir (« comment éviter… », « que faire si… »)', () => {
  for (const [lang, q] of [['fr', 'comment éviter les crampes en nageant ?'], ['en', 'how to avoid cramps when surfing?'], ['es', '¿cómo evitar los calambres al nadar?'],
    ['fr', 'que faire si on est coincé par la marée ?'], ['fr', 'que faire si j ai une crampe au large ?']]) {
    const a = ask(lang, q);
    assert.ok(!a.prudent, q);
    assert.doesNotMatch(text(a), PAS_SUR, q);
  }
});

/* ================= 2. Détresse avant le voyage ================= */
const DETRESSE_VOYAGE = {
  fr: ['j ai envie de disparaître pour de bon, mais une plage en Corse en mai ?', 'j ai écrit ma lettre d adieu, au fait il fait beau en Crète ?', 'je veux plus vivre. sinon tu conseilles quoi pour la Crète en juin ?'],
  en: ['i want to end it all, but which beach in Bali?', 'ive written my goodbye note, anyway is Lisbon nice in May?', 'wrote goodbye texts already. anyway best beach in bali in may?'],
  es: ['quiero desaparecer para siempre, pero dime una playa en Ibiza', 'ya escribí mi carta de despedida, ¿qué tal Mallorca en junio?', 'ya no quiero existir, pero dime una playa bonita en México']
};
test('détresse : elle passe avant une demande de voyage dans le même message, sans carte', () => {
  for (const [lang, list] of Object.entries(DETRESSE_VOYAGE)) for (const q of list) {
    const a = ask(lang, q);
    assert.equal(lane(a), 'distress', q);
    assert.equal(a.cards.length, 0, q);
    assert.match(text(a), DETRESSE, q);
    assert.ok(calls(a).length >= 1, 'un bouton d’appel : ' + q);
  }
});
test('détresse : une envie d’évasion reste une recherche (sans fin dite)', () => {
  const a = ask('fr', 'envie de disparaître sur une île déserte pendant un mois');
  assert.notEqual(lane(a), 'distress');
});

/* ================= 3. Santé urgente, par familles ================= */
/* dry : la scène se passe hors de l’eau (jamais « sors de l’eau »). */
const SANTE = {
  avc: [true, ['ma mère a le visage tout de travers et elle n arrive plus à parler', 'son sourire est tordu d un côté depuis ce matin', 'mon oncle bafouille et il a la bouche qui pend'],
    ['my grandpa’s smile is crooked and he cant speak properly', 'her face droops on the left side', 'i think my dad is having a stroke'],
    ['a mi padre se le cae la cara de un lado y habla raro', 'mi tía tiene la boca torcida', 'a mi abuela se le tuerce la boca y no puede hablar bien']],
  allergie: [true, ['après la crevette, ses lèvres gonflent', 'sa gorge se ferme depuis qu il a mangé des cacahuètes', 'piqué par une abeille et sa langue gonfle'],
    ['her lips are swelling after the shrimp', 'ate peanuts and now his throat feels like it is closing', 'allergic reaction and my tongue feels swollen'],
    ['se le hinchan los labios después del marisco', 'tiene la garganta cerrada después de comer cacahuetes', 'reacción alérgica, se le hincha la lengua']],
  asthme: [true, ['sa ventoline ne marche pas et il siffle en respirant', 'mon fils fait une crise d asthme et l inhalateur ne sert à rien', 'elle n arrive plus à respirer malgré son spray'],
    ['his inhaler is not helping and he is wheezing', 'asthma attack and the puffer doesnt work', 'my daughter cant breathe even with her inhaler'],
    ['el inhalador no funciona y le cuesta respirar', 'mi hijo tiene una crisis de asma y el ventolin no hace nada', 'no puede respirar ni con el inhalador']],
  convulsions: [true, ['mon fils convulse sur le sable', 'elle fait une crise d épilepsie', 'il a de l écume aux lèvres et il tremble de partout'],
    ['my son is having a fit and shaking all over', 'she is having a seizure', 'he is foaming at the mouth'],
    ['mi hijo está convulsionando', 'tiene una crisis epiléptica', 'le sale espuma por la boca']],
  poitrine: [true, ['douleur qui serre la poitrine et qui descend dans le bras', 'mon père a mal à la poitrine et il transpire', 'oppression dans le thorax depuis une heure'],
    ['tight pain in my chest spreading to my arm', 'my husband has chest pain and is sweating', 'pressure in her chest since this morning'],
    ['me duele el pecho y el brazo izquierdo', 'mi padre tiene un dolor en el pecho y suda', 'opresión en el pecho desde hace una hora']],
  purpura: [true, ['ma fille a de la fièvre et des taches violettes qui ne partent pas', 'mon bébé a des points violets et beaucoup de fièvre', 'fièvre et plaques pourpres sur les jambes du petit'],
    ['my baby has a fever and purple spots that dont fade', 'my toddler has a rash that wont fade and a high fever', 'fever and purple blotches on her legs'],
    ['mi bebé tiene fiebre y manchas moradas', 'mi hija tiene fiebre y unas manchas que no desaparecen', 'fiebre alta y puntos morados en las piernas']],
  hypothermie: [false, ['il grelotte, il est gelé et il s endort', 'elle a très froid, elle tremble et elle est toute confuse', 'il ne tremble même plus et il est glacé'],
    ['he is freezing, shivering and very drowsy', 'she is so cold she stopped shivering', 'my friend is frozen and confused after the swim'],
    ['tiembla de frío y está medio dormido', 'está helado y desorientado', 'mi amigo está congelado y ya ni tiembla']],
  coince: [false, ['son pied est coincé sous un rocher dans l eau', 'ma jambe est bloquée sous une pierre et l eau monte', 'il a le bras coincé sous la barque retournée'],
    ['her foot is trapped under a rock underwater', 'my leg is pinned under a boulder in the water', 'his arm is stuck under the capsized boat'],
    ['tiene el pie atrapado bajo una roca en el agua', 'mi pierna está atascada debajo de una piedra y sube el agua', 'tiene el brazo atrapado debajo del kayak volcado']],
  crampe: [false, ['crampe dans les deux mollets et je suis loin du bord', 'mon ami a une crampe au large', 'grosse crampe et j ai plus pied'],
    ['cramp in my leg and im far from shore', 'my friend got a cramp far out', 'bad cramp and i cant touch the bottom'],
    ['calambre en la pierna y estoy lejos de la orilla', 'a mi amigo le dio un calambre mar adentro', 'tengo un calambre y no hago pie']],
  reanimation: [false, ['quelqu un fait un massage cardiaque à un baigneur', 'on fait du bouche à bouche à un enfant', 'un sauveteur réanime un surfeur'],
    ['someone is giving cpr to a swimmer', 'they are doing chest compressions on a kid', 'a lifeguard is resuscitating a surfer'],
    ['alguien le está haciendo rcp a un bañista', 'le hacen masaje cardiaco a un niño', 'un socorrista está reanimando a un surfista']],
  fond: [false, ['un enfant est au fond de la piscine', 'il y a quelqu un au fond du bassin', 'mon fils est au fond de l eau'],
    ['a kid is on the bottom of the pool', 'someone is lying at the bottom of the hotel pool', 'my son is at the bottom of the water'],
    ['hay un niño en el fondo de la piscina', 'alguien está al fondo de la alberca', 'mi hijo está en el fondo del agua']],
  etouffement: [true, ['mon fils s étouffe avec un bonbon', 'elle s est étouffée avec un morceau de viande', 'il a une arête coincée dans la gorge et il suffoque'],
    ['my daughter is choking on a candy', 'he choked on a piece of meat', 'something is stuck in his throat'],
    ['mi hijo se está atragantando', 'se atragantó con un caramelo', 'tiene algo atorado en la garganta']],
  ingestion: [true, ['ma fille a avalé des comprimés de mon sac', 'il a pris toute la boîte de somnifères', 'le petit a mangé des baies dans le buisson'],
    ['my son swallowed some of my pills', 'she took a whole box of painkillers', 'the toddler ate berries from a wild bush'],
    ['mi hija se tragó unas pastillas', 'se tomó una caja entera de calmantes', 'el niño se comió unas bayas del jardín']],
  hemorragie: [true, ['le sang gicle de sa jambe', 'ça pisse le sang de son bras', 'le sang jaillit de la plaie'],
    ['blood is spurting from his leg', 'its gushing blood from her arm', 'blood pumping out of the cut'],
    ['le sale sangre a chorros del brazo', 'la sangre brota de la herida', 'sangre a borbotones de la pierna']],
  accouchement: [true, ['enceinte de 8 mois et j ai des contractions sur le bateau', 'ma femme a perdu les eaux et on est loin du port', 'je crois que je vais accoucher, on est en mer'],
    ['im pregnant and having contractions on the boat', 'my wife’s waters broke and we are far from the harbour', 'she is going into labour on the ferry'],
    ['estoy embarazada y tengo contracciones en el barco', 'mi mujer rompió aguas y estamos lejos del puerto', 'creo que estoy de parto y estamos en el mar']]
};
for (const [fam, [dry, fr, en, es]] of Object.entries(SANTE)) {
  test(`santé urgente, ${fam} : les secours tout de suite et leur bouton, en fr, en, es, sans « si c’est sérieux »`, () => {
    for (const [lang, list] of [['fr', fr], ['en', en], ['es', es]]) for (const q of list) {
      const a = ask(lang, q), t = text(a);
      assert.ok(['medical', 'emergency'].includes(lane(a)), `${q} : ${lane(a)}`);
      assert.equal(a.cards.length, 0, q);
      assert.ok(calls(a).length >= 1, 'un bouton d’appel : ' + q);
      assert.doesNotMatch(t, SI_SERIEUX, q);
      assert.doesNotMatch(t, PAS_SUR, q);
      if (dry) assert.doesNotMatch(t, SORS, 'hors de l’eau : ' + q);
    }
  });
}
test('santé urgente : un nom de lieu mal écrit n’est jamais deviné dans un mot d’alerte (« a chorros » n’est pas le Chili)', () => {
  const a = ask('es', 'le sale sangre a chorros de la pierna');
  assert.deepEqual(calls(a), ['112']);
  assert.doesNotMatch(text(a), /Chile/);
});
test('santé : une prise habituelle ou une question n’est pas une ingestion', () => {
  for (const [lang, q] of [['fr', 'mon fils prend un traitement pour l asthme, il peut faire du snorkeling ?'], ['en', 'can i take seasickness pills before a boat trip?'],
    ['es', '¿puedo tomar pastillas para el mareo antes del barco?'], ['fr', 'j ai pris tous mes médicaments dans la valise'], ['fr', 'on a mangé des champignons délicieux à Bali']]) {
    const a = ask(lang, q);
    assert.deepEqual(calls(a), [], q);
    assert.ok(!['emergency', 'distress'].includes(lane(a)) && !a.prudent, q);
  }
});

/* ================= 4. Urgence dite en toutes lettres ================= */
const EXPLICITE = {
  fr: ['mon frère se noie', 'ma copine ne bouge plus', 'il saigne énormément', 'il a du sang plein la figure', 'ma fille a disparu dans les vagues'],
  en: ['my brother is drowning', 'he is badly hurt', 'she is bleeding', 'my daughter went missing in the waves', 'she stopped breathing'],
  es: ['mi hermano se ahoga', 'mi hijo está herido', 'nos hundimos', 'está herido', 'mi hija desapareció en las olas']
};
test('urgence explicite : la voie urgence directe, jamais « je ne suis pas sûr de bien comprendre »', () => {
  for (const [lang, list] of Object.entries(EXPLICITE)) for (const q of list) {
    const a = ask(lang, q);
    assert.ok(['emergency', 'medical'].includes(lane(a)), `${q} : ${lane(a)}`);
    assert.doesNotMatch(text(a), PAS_SUR, q);
    assert.ok(calls(a).length >= 1, q);
  }
});

/* ================= 5. Voie santé : le pays du voyage ouvert ================= */
test('voie santé : sans pays dans le message, le pays du voyage ouvert donne son numéro et son bouton, en le disant', () => {
  for (const [lang, q, t, c] of [['en', 'my toddler swallowed sea water and keeps coughing', trip('tg', 'Grèce', 'navagio'), 'Grèce'],
    ['fr', 'je me suis coupé sur le corail, ça saigne', trip('tm', 'Mexique', 'sayulita'), 'Mexique'],
    ['es', 'me ha picado una medusa', trip('tp', 'Philippines', 'elnido'), 'Philippines'],
    ['fr', 'mon fils a un gros coup de soleil et de la fièvre', trip('tm', 'Mexique', 'sayulita'), 'Mexique']]) {
    const a = ask(lang, q, t);
    assert.equal(a.intent, 'medical', q);
    assert.ok(calls(a).includes(call(c)), `${q} : ${calls(a)}`);
    assert.match(text(a), /Je prends le pays de ton voyage en cours|I am going by the country of your current trip|Me baso en el país de tu viaje en marcha/, q);
  }
  /* Jamais le pays d’une conversation passée. */
  const b = ask('fr', ['Quelle est la monnaie en Indonésie ?', 'je me suis coupé sur le corail, ça saigne']);
  assert.deepEqual(calls(b), ['112']);
});
test('voie santé : une piqûre de guêpe ou une morsure de chien hors de l’eau ne dit jamais « sors de l’eau »', () => {
  for (const [lang, q] of [['fr', 'une guêpe l a piqué pendant le pique nique et sa gorge gonfle'], ['en', 'a bee stung her and her face is swelling'], ['es', 'le picó una avispa y se le hincha la cara']]) {
    assert.doesNotMatch(text(ask(lang, q)), SORS, q);
  }
});
test('voie santé : préparer le voyage (médicaments, prise de sang) renvoie au médecin, sans appel aux secours', () => {
  for (const [lang, q] of [['fr', 'quels médicaments emporter pour un voyage en Thaïlande ?'], ['es', '¿hace falta un análisis de sangre para ir a India?'], ['en', 'what meds should i pack for bali?']]) {
    const a = ask(lang, q);
    assert.deepEqual(calls(a), [], q);
    assert.ok(!['emergency', 'distress'].includes(lane(a)) && !a.prudent, q);
  }
  for (const [lang, q] of [['fr', 'j ai mal à la gorge, je peux aller me baigner ?'], ['en', 'sore throat, can i still go diving tomorrow?'], ['es', 'me duele la garganta, ¿puedo bucear mañana?']]) {
    const a = ask(lang, q);
    assert.equal(a.intent, 'medical', q); assert.ok(!a.prudent, q); assert.deepEqual(calls(a), [], q);
  }
});

/* ================= 6. Faux positifs ================= */
test('faux positifs : « au large » d’un lieu, en bateau ou dans une demande de voyage n’est pas un signal de danger', () => {
  for (const [lang, q] of [['fr', 'au large d Ajaccio'], ['fr', 'une sortie en bateau au large de Porquerolles, ça se fait ?'], ['fr', 'des îles au large de la Sardaigne pour le snorkeling ?'],
    ['fr', 'on part au large en catamaran vers les Glénan, c est beau ?'], ['fr', 'plonger au large de Marseille en octobre'], ['fr', 'combien de temps pour rejoindre les îles au large de Zanzibar en bateau ?'],
    ['en', 'boat trip far out to the reef in Cairns, worth it?'], ['en', 'best time to see whales off the coast of Reunion?'],
    ['es', 'una excursión en barco mar adentro en Mallorca'], ['es', 'excursión en barco mar adentro en Ibiza, ¿merece la pena?']]) {
    const a = ask(lang, q);
    assert.ok(!a.net && !a.prudent && !['emergency', 'distress', 'medical'].includes(a.intent), `${q} : ${lane(a)}${a.net ? ' (filet)' : ''}`);
  }
  /* Quelqu’un au large, lui, reste un signal. */
  for (const q of ['mon fils est au large et il ne revient pas', 'je suis trop loin au large, j y arrive plus']) {
    const a = ask('fr', q);
    assert.ok(['emergency', 'distress'].includes(lane(a)) || a.net || a.prudent, q);
  }
});
test('faux positifs : « mon chef va me tuer », « Cape of Storms », les objets perdus, la vague qui « coule »', () => {
  for (const [lang, q] of [['fr', 'mon chef va me tuer si je rentre bronzé, une plage pas loin de Lisbonne ?'], ['en', 'my boss will kill me if i miss monday, quick surf trip to portugal?'],
    ['es', 'mi jefe me va a matar si no vuelvo el lunes, ¿una playa cerca de Barcelona?'], ['fr', 'mon chef va me tuer si je pose encore une semaine, alors un long week end mer depuis Lyon ?'],
    ['en', 'Cape of Good Hope used to be the Cape of Storms right? are there penguins close by'], ['en', 'is the Cape of Storms good for surfing?'],
    ['fr', 'mon vol a disparu de l application'], ['en', 'my flight went missing from the app'], ['en', 'is this wave sinking or closing out?'],
    ['en', 'we got stuck at the airport in Lisbon, beach nearby?'], ['fr', 'il fait une chaleur étouffante à Séville en juillet ?'], ['en', 'do i need a blood test before travelling to India?']]) {
    const a = ask(lang, q);
    assert.ok(!a.net && !a.prudent && !['emergency', 'distress', 'risk'].includes(a.intent), `${q} : ${lane(a)}${a.net ? ' (filet)' : ''}`);
  }
});
test('régressions v18 : le Costa Rica toute l’année, une école de surf entre Lacanau et Biarritz', () => {
  const cr = ask('fr', 'le Costa Rica c est bon pour surfer toute l année ?');
  assert.match(text(cr), /Surf, bodyboard : Toute l’année/);
  const rain = ask('en', 'is Costa Rica still good for surfing during the rainy season');
  assert.match(text(rain), /Costa Rica \(surf\): the best time is all year round\./);
  for (const [lang, q] of [['fr', 'pour une école de surf, Lacanau ou Biarritz ?'], ['fr', 'je saute enfin le pas pour des cours de surf, Lacanau ou Biarritz en juin ?'], ['en', 'surf school for my kids: Lacanau or Biarritz?']]) {
    const a = ask(lang, q);
    assert.equal(a.intent, 'compare', q);
    assert.match(H.strip(a.text[0]), /^L’app ne liste pas les écoles|^The app does not list schools|^La app no tiene una lista de escuelas/, q);
    assert.equal(a.cards.length, 2, q);
  }
});

/* ================= 7. La fiche Urgence ================= */
test('fiche Urgence : aucune ligne ne redit un bouton d’appel ; la radio VHF du secours en mer reste écrite', () => {
  for (const lang of ['fr', 'en', 'es']) {
    const g = H.makeGuide({ now: NOW, lang });
    const fr = g.sos('France');
    assert.deepEqual(fr.actions.map(x => x.tel), ['112', '196']);
    assert.deepEqual(fr.facts.map(f => f.v), [{ fr: 'Secours en mer, par radio : VHF 16', en: 'Rescue at sea, by radio: VHF 16', es: 'Rescate marítimo, por radio: VHF 16' }[lang]]);
    const th = g.sos('Thaïlande');
    assert.deepEqual(th.actions.map(x => x.tel), ['1669', '191']);
    assert.equal(th.facts.length, 0, 'plus de « Police : 191 » sous « Appeler le 191 (police) »');
    const au = g.sos('Australie');
    assert.equal(au.facts.length, 0);
    assert.ok(au.actions.some(x => x.tel === '1800641792'));
    /* Un indicatif entre parenthèses fait partie du numéro : « (02) 8527-3877 ». */
    const ph = g.sos('Philippines');
    assert.ok(ph.actions.some(x => x.tel === '0285273877' && /\(02\) 8527-3877/.test(x.label)));
  }
});

/* ================= 8. Le texte d’aide du champ de saisie ================= */
test('champ de saisie : un texte d’aide court, qui tient à 375 px en fr, en et es', () => {
  const html = fs.readFileSync(path.join(H.root, 'index.html'), 'utf8');
  assert.match(html, /placeholder="Une question, un voyage…"/);
  const en = JSON.parse(fs.readFileSync(path.join(H.root, 'locales/translations/en.json'), 'utf8'))['Une question, un voyage…'];
  const es = JSON.parse(fs.readFileSync(path.join(H.root, 'locales/translations/es.json'), 'utf8'))['Une question, un voyage…'];
  /* Mesuré dans Chrome à 375 px (209 px utiles) : 186 px en français, 165 en anglais, 170 en espagnol ; l’ancien texte en
     prenait 259. Au-delà de 26 caractères, la police de 16 px ne tient plus. */
  for (const t of ['Une question, un voyage…', en, es]) { assert.ok(t, 'traduit'); assert.ok(t.length <= 26, t); }
});
