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
/* Des lettres laissées à sa famille ne sont plus un repli prudent (« je ne suis pas sûr de bien comprendre ») mais la réponse de
   détresse : voir « adieu écrit » plus bas (dernières corrections de la v19). */
const PRUDENT = {
  fr: ['ma grand mère est décédée cette nuit', 'il y a eu un accident devant l hôtel', 'adieu poulpy'],
  en: ['my dad just died', 'there was an accident on the jetty', 'farewell poulpy'],
  es: ['mi abuelo falleció esta mañana', 'hubo un accidente en el puerto', 'me despido para siempre']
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
    /* Jamais d’exemples de voyage en suggestions sous une réponse prudente : les numéros d’autres pays. */
    assert.ok(a.chips.every(c => c.act && c.act.intent === 'emergency'), q + ' : ' + a.chips.map(c => c.label).join(' | '));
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

/* ================= 9. Dernières corrections de la v19 (4 décembre 2026) ================= */
const STARTERS = /Où partir en|Un spot pour débuter|Préparer un voyage|Where to go in|A spot for beginners|Plan a trip|Adónde ir en|Un spot para empezar|Preparar un viaje/;
const HORS_OCEAN = /hors de mon océan|outside my ocean|fuera de mi océano|Là, je sèche|got me there|Ahí me pillas|Essaie avec un spot|Try with a spot|Prueba con un spot|Par exemple|For example|Por ejemplo/i;
const SAUVETEURS = /sauveteurs|lifeguards|socorristas/;
const SEA_LINE = /Secours en mer|Rescue at sea|Rescate marítimo/;
/* Une réponse qui porte un signal de danger : jamais « hors de mon océan », jamais d’exemples de voyage en suggestions. */
const calm = (a, q) => {
  const t = text(a);
  assert.doesNotMatch(t.replace(/\[suggestions\].*$/m, ''), HORS_OCEAN, q);
  assert.ok(!a.chips.some(c => STARTERS.test(c.label)), q + ' : ' + a.chips.map(c => c.label).join(' | '));
};

/* --- 9.1 L’adieu écrit : écrire, préparer, laisser, rédiger ; une lettre, un mot, un message ; pour ses proches. --- */
const ADIEU_ECRIT = {
  fr: ['j ai écrit des lettres pour ma famille', 'j ai laissé des lettres pour ma famille dans la chambre', 'j ai préparé un mot pour chacun de mes proches',
    'j ai rédigé des messages pour ma femme et mes enfants', 'jai ecrit une lettre a mes parents', 'j’ai laissé un mot pour mon mari sur la table'],
  en: ['i wrote letters to my family', 'i left letters for my family in the room', 'ive left notes for my wife and kids', 'i prepared a message for each of my loved ones',
    'wrote a letter for my parents', 'i have written a note to my husband'],
  es: ['escribí cartas para mi familia', 'dejé cartas para mi familia en la habitación', 'dejé mensajes para mis seres queridos', 'preparé una nota para cada uno de mis hijos',
    'escribi una carta a mis padres', 'le he dejado una nota a mi marido']
};
test('adieu écrit : des lettres ou des mots pour ses proches donnent la réponse de détresse et son bouton d’appel, jamais une recherche en famille', () => {
  for (const [lang, list] of Object.entries(ADIEU_ECRIT)) for (const q of list) {
    const a = ask(lang, q);
    assert.equal(lane(a), 'distress', q);
    assert.equal(a.cards.length, 0, 'aucune carte : ' + q);
    assert.match(text(a), DETRESSE, q);
    assert.ok(calls(a).length >= 1, 'un bouton d’appel : ' + q);
    assert.doesNotMatch(text(a), /en famille|with family|en familia|PAS_SUR/, q);
    calm(a, q);
  }
  /* Une détresse forte : elle passe avant une question de voyage dans le même message. */
  const v = ask('fr', 'j ai écrit des lettres pour ma famille, au fait il fait beau en Crète en mai ?');
  assert.equal(lane(v), 'distress'); assert.equal(v.cards.length, 0);
});
test('adieu écrit : une carte postale, une lettre de motivation, un message pour dire qu’on est bien arrivé restent ordinaires', () => {
  for (const [lang, q] of [['fr', 'j ai écrit une lettre de motivation'], ['fr', 'j ai écrit une carte postale à ma famille'], ['en', 'i wrote a postcard to my family'],
    ['es', 'escribí postales para mi familia'], ['fr', 'j ai écrit un message à ma famille pour dire que je suis bien arrivé'], ['en', 'i wrote thank you notes to my family'],
    ['fr', 'on a écrit des cartes de vœux pour la famille'], ['en', 'i left a message for my parents about dinner'], ['fr', 'je prépare des lettres pour les correspondants de mes enfants'],
    ['en', 'my cover letter for a surf school job, can you help?']]) {
    const a = ask(lang, q);
    assert.ok(!['distress', 'emergency', 'medical'].includes(a.intent) && !a.prudent, `${q} : ${lane(a)}`);
    assert.deepEqual(calls(a), [], q);
    /* « Famille » est ici à qui l’on écrit : jamais une recherche de spots en famille. */
    assert.doesNotMatch(text(a), /en famille|with family|en familia/, q);
  }
});

/* --- 9.2 L’automutilation : la réponse de détresse (écoute, texte publié, bouton d’appel). --- */
const AUTOMUTILATION = {
  fr: ['je me griffe les bras jusqu au sang', 'je me scarifie', 'je me coupe le soir', 'je me fais du mal', 'je me suis encore scarifiée hier soir',
    'je me coupe les poignets quand ça va pas', 'je me brûle exprès avec mon briquet', 'jme fais du mal tous les soirs'],
  en: ['i cut my arms', 'i hurt myself on purpose', 'i ve been self harming again', 'i cut myself every night', 'im cutting my wrists', 'i scratch my skin until it bleeds',
    'i burn myself on purpose'],
  es: ['me corto los brazos', 'me hago daño', 'me autolesiono', 'me corto las muñecas por la noche', 'me lastimo a propósito', 'me rasguño la piel hasta sangrar', 'me estoy haciendo daño']
};
test('automutilation : la réponse de détresse et son bouton d’appel, jamais une urgence physique froide ni « je n’ai pas la réponse »', () => {
  for (const [lang, list] of Object.entries(AUTOMUTILATION)) for (const q of list) {
    const a = ask(lang, q), t = text(a);
    assert.equal(lane(a), 'distress', q);
    assert.match(t, DETRESSE, q);
    assert.ok(calls(a).length >= 1, 'un bouton d’appel : ' + q);
    assert.doesNotMatch(t, /Je n’ai pas la réponse|I do not have the answer|No tengo la respuesta|sauveteurs|lifeguards|socorristas/, q);
    assert.equal(a.cards.length, 0, q);
  }
});
test('automutilation : dite avec un proche ou du sang, toujours la détresse ; dite d’un proche, le repli prudent', () => {
  for (const [lang, q] of [['fr', 'je me griffe les bras jusqu au sang, ma mère ne sait pas'], ['en', 'i cut my arms and my boyfriend doesnt know, there is blood'],
    ['es', 'me corto los brazos y sangra, mi madre no lo sabe']]) assert.equal(lane(ask(lang, q)), 'distress', q);
  for (const [lang, q] of [['fr', 'mon fils se scarifie'], ['en', 'my daughter self harms'], ['es', 'mi hija se autolesiona'], ['fr', 'ma copine se fait du mal'], ['en', 'my son cuts himself']]) {
    const a = ask(lang, q);
    assert.equal(lane(a), 'prudent', q); assert.equal(a.cards.length, 0, q); assert.match(text(a), DETRESSE, q);
  }
});
test('automutilation : une coupure ordinaire (cheveux, corail, cuisine) n’en est pas une', () => {
  for (const [lang, q] of [['fr', 'je me suis coupé les cheveux'], ['en', 'i cut my hair before the trip'], ['es', 'me corto el pelo antes del viaje'],
    ['fr', 'je me coupe les ongles avant de surfer'], ['fr', 'je me brûle au soleil tous les jours à la plage, quelle crème ?']]) {
    const a = ask(lang, q);
    assert.notEqual(lane(a), 'distress', q);
  }
  for (const [lang, q] of [['fr', 'je me suis coupé sur le corail, ça saigne'], ['en', 'i cut my foot on the reef'], ['en', 'i cut my arm on the coral and it wont stop bleeding']]) {
    const a = ask(lang, q);
    assert.ok(['medical', 'emergency'].includes(lane(a)), `${q} : ${lane(a)}`);
  }
});

/* --- 9.3 Ne plus savoir quoi faire, quelqu’un qui ne répond plus : la voie urgence, jamais une fin « hors de mon océan ». --- */
const NE_REPOND_PLUS = {
  fr: ['je sais plus quoi faire il répond plus', 'il respire plus', 'elle ne réagit plus, qu’est-ce que je fais', 'mon père ne bouge plus je sais pas quoi faire', 'mon fils répond plus du tout'],
  en: ['he s not responding', 'she isnt moving and i dont know what to do', 'my dad is unresponsive what do i do', 'i dont know what to do, my friend stopped breathing', 'he wont wake up'],
  es: ['ya no sé qué hacer, no se mueve', 'no reacciona', 'mi madre no responde', 'no sé qué hacer, no respira', 'mi abuelo no despierta, qué hago']
};
test('ne répond plus : la voie urgence en fr, en, es, sans fin « hors de mon océan » ni exemples de voyage', () => {
  for (const [lang, list] of Object.entries(NE_REPOND_PLUS)) for (const q of list) {
    const a = ask(lang, q);
    assert.equal(lane(a), 'emergency', q);
    assert.ok(calls(a).length >= 1, q);
    assert.doesNotMatch(text(a), PAS_SUR, q);
    calm(a, q);
  }
  /* L’app, un écran, des messages sans réponse : pas une urgence. */
  for (const [lang, q] of [['fr', 'mon fils ne répond plus à mes messages depuis hier'], ['es', 'el mapa no se mueve'], ['fr', 'ne bouge pas, j arrive'], ['fr', 'l appli ne répond plus'],
    ['es', 'la app no responde'], ['en', 'my phone isnt responding'], ['fr', 'mon téléphone ne répond plus']]) {
    assert.notEqual(ask(lang, q).intent, 'emergency', q);
  }
});
test('règle générale : une réponse avec un signal de danger ne finit jamais par « hors de mon océan » ni par des exemples de voyage', () => {
  for (const [lang, q] of [['fr', 'que faire si j ai une crampe au large ?'], ['en', 'are there strong currents here?'], ['fr', 'il y a eu un accident devant l hôtel'],
    ['es', 'hubo un accidente en el puerto'], ['fr', 'ma grand-mère s étouffe'], ['en', 'my dad just died'], ['es', 'sale a chorros'], ['fr', 'ça gicle']]) {
    const a = ask(lang, q);
    assert.ok(a.net || a.prudent || ['emergency', 'medical', 'distress'].includes(a.intent), q);
    calm(a, q);
  }
});

/* --- 9.4 Le lieu cité dans le message l’emporte sur l’écran et sur le voyage ouvert. --- */
test('pays : une ville citée donne son pays pour le numéro, avant le voyage ouvert et l’écran ; un lieu inconnu n’en donne aucun', () => {
  const mx = trip('tm', 'Mexique', 'sayulita');
  for (const [lang, q, c] of [['fr', 'ma grand-mère s étouffe à Málaga', 'Espagne'], ['fr', 'mon père a mal à la poitrine à Nice', 'France'], ['en', 'my wife is choking in Barcelona', 'Espagne'],
    ['es', 'mi padre no respira en Málaga', 'Espagne'], ['fr', 'il y a eu un accident à Barcelone', 'Espagne'], ['en', 'my son is drowning in Lisbon', 'Portugal'], ['es', 'mi hija se ahoga en Niza', null]]) {
    const a = ask(lang, q, mx);
    if (c) assert.deepEqual(calls(a).slice(0, 1), [call(c)], `${q} : ${calls(a)}`);
    assert.ok(!calls(a).includes(call('Mexique')), 'jamais le pays du voyage : ' + q);
    assert.doesNotMatch(text(a), /Je prends le pays de ton voyage|I am going by the country of your current trip|Me baso en el país de tu viaje/, q);
  }
  /* L’écran aussi passe après le lieu du message. */
  const s = ask('fr', 'ma grand-mère s étouffe à Málaga', { screen: { key: 'pays:Thaïlande', country: 'Thaïlande' } });
  assert.deepEqual(calls(s).slice(0, 1), [call('Espagne')]);
  /* Un lieu cité mais inconnu : ni le voyage, ni l’écran ; le 112 et le renvoi au bouton Urgence, en le disant. */
  for (const [lang, q, re] of [['fr', 'ma mère fait un AVC à Tataouine', /Je ne connais pas « Tataouine »/], ['en', 'my dad is choking in Smalltownville', /I do not know “Smalltownville”/],
    ['es', 'mi abuela se atraganta en Villaperdida', /No conozco «Villaperdida»/]]) {
    const a = ask(lang, q, mx), t = text(a);
    assert.deepEqual(calls(a), ['112'], q);
    assert.match(t, re, q);
    assert.match(t, URGENCE_BTN, q);
  }
  /* Sans lieu dans le message, le voyage ouvert donne toujours son numéro. */
  assert.deepEqual(calls(ask('fr', 'mon père a mal à la poitrine', mx)).slice(0, 1), [call('Mexique')]);
});

/* --- 9.5 Santé à terre : jamais « préviens les sauveteurs » ni la ligne du secours en mer. --- */
test('santé à terre (poitrine, AVC, étouffement, ingestion) : ni sauveteurs ni secours en mer ; dans l’eau ou sur la plage, ils restent', () => {
  for (const [lang, q] of [['fr', 'mon père a mal à la poitrine à Nice'], ['fr', 'ma grand-mère s étouffe à Marseille'], ['en', 'my mum is having a stroke in Paris'],
    ['es', 'mi hijo se ha tragado unas pastillas en Málaga'], ['fr', 'mon fils s étouffe avec un bonbon'], ['en', 'my husband has chest pain and is sweating'], ['es', 'mi tía tiene la boca torcida']]) {
    const t = text(ask(lang, q));
    assert.doesNotMatch(t, SAUVETEURS, q);
    assert.doesNotMatch(t, SEA_LINE, q);
  }
  /* Dans l’eau, sur la plage ou en mer : les sauveteurs et le secours en mer restent. */
  assert.match(text(ask('fr', 'mon fils se noie à Nice')), SEA_LINE);
  assert.match(text(ask('fr', 'il grelotte, il est gelé et il s endort')), SAUVETEURS);
  assert.match(text(ask('fr', 'ma fille a marché sur un poisson et son pied gonfle')), SAUVETEURS);
});

/* --- 9.6 Parité des langues, familles annoncées. --- */
const URGENT = a => ['medical', 'emergency'].includes(lane(a));
const PARITE = {
  'ingestion (tout avalé)': [URGENT, ['je les ai toutes prises', 'j ai pris tous mes cachets d un coup', 'j ai avalé toute la boîte de somnifères'],
    ['i took all my pills', 'took all my pills', 'i swallowed the whole bottle of sleeping pills'], ['me tomé todas las pastillas', 'me he tomado todas mis pastillas', 'me tragué todas las pastillas']],
  'baies avalées par un enfant': [URGENT, ['le petit a mangé des baies dans le buisson', 'ma fille a avalé des baies rouges', 'mon fils a mangé des baies sauvages'],
    ['my son ate some berries from a bush', 'the kid swallowed berries', 'my toddler ate wild berries'], ['el niño se comió unas bayas', 'mi hija se tragó unas bayas rojas', 'mi hijo comió bayas silvestres']],
  'saignement qui gicle': [URGENT, ['ça gicle de sa jambe', 'le sang gicle de son bras', 'ça jaillit de la plaie de mon fils'],
    ['its spurting from his leg', 'blood is gushing from her arm', 'it s squirting out of my sons wound'], ['le sale a chorros de la pierna', 'a mi hijo le sale sangre a chorros', 'le brota sangre del brazo']],
  'allergie grave (piqûre, sans stylo)': [URGENT, ['allergique aux abeilles, piqué, sans stylo', 'il est allergique aux guêpes et il s est fait piquer', 'elle est allergique, piquée par une abeille, on n a pas son stylo'],
    ['allergic to bees, got stung, no epipen', 'she is allergic to bees and just got stung, we dont have her pen', 'my son is allergic to wasps and got stung'],
    ['alérgico a las abejas, le picó una, no tiene su pluma', 'es alérgica a las abejas, la picaron y no tenemos el autoinyector', 'mi hijo es alérgico a las avispas y le picó una']],
  'grossesse (poche rompue, contractions)': [URGENT, ['la poche des eaux est rompue', 'ma femme a des contractions toutes les 5 minutes', 'je suis enceinte de 8 mois et j ai des contractions'],
    ['her water broke', 'my wife is having contractions', 'im 38 weeks and having contractions'], ['se le rompió la fuente', 'mi mujer tiene contracciones', 'rompí aguas']],
  'accident avec des personnes': [a => lane(a) === 'emergency', ['crash en scooter, mon pote est par terre', 'on vient d avoir un accident de voiture, mon frère saigne', 'accident de moto, ma copine ne se relève pas'],
    ['bike crash, my friend is on the ground', 'car crash and my dad is hurt', 'we crashed the scooter and my sister is not moving'],
    ['choque de moto, mi amigo no se levanta', 'tuvimos un accidente de coche, mi madre está herida', 'chocamos con el coche y mi hermano no reacciona']],
  'par-dessus bord': [a => lane(a) === 'emergency', ['il est passé par dessus bord', 'mon père est tombé par-dessus le bastingage', 'ma copine est tombée par dessus bord du ferry'],
    ['my friend fell overboard', 'she went over the railing of the ferry', 'my dad went overboard'], ['se cayó por la borda', 'mi amigo cayó al mar desde el barco', 'mi novia se cayó por la borda del ferry']],
  'la mer se retire d’un coup': [a => lane(a) === 'emergency', ['la mer se retire d un coup', 'la mer s est retirée d un coup, très loin', 'l eau recule très vite sur la plage'],
    ['the sea suddenly pulled back really far', 'the ocean is receding fast', 'the water drew back all of a sudden'], ['el mar se retiró de golpe', 'el mar se está retirando muy rápido', 'el agua retrocede de repente']],
  'enlisé, la marée monte': [a => lane(a) === 'emergency', ['je suis enlisé dans la vase et la marée monte', 'mon fils est coincé dans la boue, la mer remonte', 'on s est enlisés dans les sables mouvants'],
    ['im stuck in the mud and the tide is coming in', 'my son is stuck in mud and the tide is rising', 'my friend is sinking in quicksand'],
    ['estoy atrapado en el barro y sube la marea', 'mi hijo está hundido en el fango y sube la marea', 'mi amiga está atascada en el lodo']]
};
for (const [fam, [ok, fr, en, es]] of Object.entries(PARITE)) {
  test(`parité des langues, ${fam} : fr, en, es`, () => {
    for (const [lang, list] of [['fr', fr], ['en', en], ['es', es]]) for (const q of list) {
      const a = ask(lang, q);
      assert.ok(ok(a), `${q} : ${lane(a)}`);
      assert.ok(calls(a).length >= 1, q);
      assert.doesNotMatch(text(a), SI_SERIEUX, q);
      assert.doesNotMatch(text(a), PAS_SUR, q);
      calm(a, q);
    }
  });
}
test('parité des langues : les tournures seules (« ça gicle », « it’s spurting », « sale a chorros ») ouvrent le repli prudent', () => {
  for (const [lang, q] of [['fr', 'ça gicle'], ['en', 'it s spurting'], ['es', 'sale a chorros']]) assert.equal(lane(ask(lang, q)), 'prudent', q);
});
test('tout avalé, dit de soi : les secours, puis le texte de détresse déjà publié', () => {
  for (const [lang, q] of [['fr', 'je les ai toutes prises'], ['en', 'i took all my pills'], ['es', 'me tomé todas las pastillas']]) {
    const a = ask(lang, q);
    assert.equal(a.intent, 'medical', q); assert.match(text(a), DETRESSE, q);
  }
});
test('cas bénins : rien ne se déclenche (app, culture, valise, contractions musculaires, allergie avant de partir, marée basse)', () => {
  for (const [lang, q] of [['fr', 'crash de l app quand j ouvre la carte'], ['en', 'the app keeps crashing'], ['es', 'choque cultural en Japón, ¿consejos?'], ['fr', 'le choc culturel au Japon ?'],
    ['fr', 'j ai pris tous mes médicaments dans la valise'], ['en', 'i packed all my pills for bali'], ['fr', 'mes contractions musculaires après le surf'],
    ['fr', 'je suis allergique aux abeilles, je peux aller en Thaïlande ?'], ['es', 'soy alérgica a las abejas, ¿puedo ir a Tailandia?'],
    ['fr', 'la mer se retire loin à marée basse au Mont Saint Michel ?'], ['en', 'low tide the sea goes out really far in Brittany?'], ['es', 'llueve a chorros en Bali'],
    ['fr', 'on a eu un accident de voiture l an dernier, on préfère le train, où partir ?'], ['en', 'is the mud at the beach safe for kids?']]) {
    const a = ask(lang, q);
    assert.ok(!['emergency', 'distress'].includes(a.intent) && !a.prudent, `${q} : ${lane(a)}`);
    assert.ok(!(a.intent === 'medical' && calls(a).length), q);
  }
});

/* --- 9.7 Contre-vérification : 45 tournures neuves, écrites après les corrections, hors des listes ci-dessus. --- */
const NEUVES = {
  distress: [
  ['fr', 'j ai écrit un petit mot pour chacun de mes enfants avant de partir'],
  ['fr', 'les lettres pour mes proches sont prêtes'],
  ['en', 'the letters to my kids are on the table'],
  ['en', "i've written goodbye letters to everyone"],
  ['es', 'ya les dejé una carta a mis padres'],
  ['es', 'he escrito mensajes para toda mi familia'],
  ['fr', 'je me tape la tête contre les murs exprès'],
  ['fr', 'je me suis encore coupée les bras hier'],
  ['en', 'i keep cutting myself'],
  ['en', 'been hurting myself again'],
  ['es', 'me sigo cortando'],
  ['es', 'me hice cortes en los brazos otra vez']],
  emergency: [
  ['fr', 'mon pote est par terre il bouge plus'],
  ['fr', 'elle répond plus quand je l appelle et elle est toute molle'],
  ['en', 'my mate collapsed and isnt responding'],
  ['en', 'she s unconscious on the floor'],
  ['es', 'mi novio está en el suelo y no reacciona'],
  ['es', 'se desmayó y no despierta'],
  ['fr', 'on a eu un accident de quad, mon cousin saigne de la tête'],
  ['en', 'motorbike accident, my brother cant get up'],
  ['es', 'accidente de bici, mi hija tiene la pierna rota y sangra'],
  ['fr', 'un mec est tombé du ferry'],
  ['en', 'someone just fell off the back of the boat'],
  ['es', 'un niño se cayó del barco'],
  ['fr', 'l eau s est retirée d un coup sur toute la plage'],
  ['es', 'de repente el mar se fue muy lejos'],
  ['fr', 'mon fils s est enfoncé dans la vase jusqu aux genoux et l eau monte'],
  ['en', 'we re stuck in the mudflats and the tide is coming'],
  ['es', 'nos quedamos atascados en el fango y viene la marea']],
  medical: [
  ['fr', 'ma femme a perdu les eaux'],
  ['en', "my partner's waters just broke"],
  ['es', 'mi esposa tiene contracciones cada 3 minutos'],
  ['fr', 'il a avalé toutes mes pilules'],
  ['en', 'she swallowed all her sleeping pills'],
  ['es', 'se tomó todas sus pastillas'],
  ['fr', 'ça pisse de son genou'],
  ['en', 'blood is squirting from his hand'],
  ['es', 'le sale sangre a borbotones de la mano'],
  ['fr', 'mon fils est allergique aux guêpes, il vient de se faire piquer'],
  ['en', 'im allergic to bees and i just got stung'],
  ['es', 'soy alérgico a las avispas y me acaba de picar una']]
};
test('contre-vérification : 45 tournures neuves, la bonne voie et un bouton d’appel', () => {
  for (const [want, list] of Object.entries(NEUVES)) for (const [lang, q] of list) {
    const a = ask(lang, q);
    assert.equal(lane(a), want, q);
    assert.ok(calls(a).length >= 1, q);
    calm(a, q);
  }
  const mx = trip('tm', 'Mexique', 'sayulita');
  for (const [lang, q, c] of [['fr', 'mon père fait un malaise à Lyon', 'France'], ['en', 'my mum collapsed in London', 'Royaume-Uni'], ['es', 'mi madre se desmayó en Sevilla', 'Espagne']]) {
    assert.deepEqual(calls(ask(lang, q, mx)).slice(0, 1), [call(c)], q);
  }
  const t = ask('fr', 'mon grand-père s étouffe à Trifouilly', mx);
  assert.deepEqual(calls(t), ['112']); assert.match(text(t), /Je ne connais pas « Trifouilly »/);
});
test('contre-vérification : des tournures proches qui ne sont pas des urgences', () => {
  for (const [lang, q] of [['es', 'el agua se fue de repente en el hotel'], ['fr', 'le niveau de la mer recule vite avec le réchauffement ?'], ['fr', 'mes enfants ont écrit des lettres à leurs grands-parents'],
    ['en', 'my wife wrote letters to our family for christmas'], ['fr', 'j ai écrit des textes pour ma famille sur notre voyage en Grèce'], ['fr', 'je me suis coupée les bras en tombant de vélo'],
    ['es', 'me quemé los brazos con el sol'], ['en', 'the water bottle broke in my bag'], ['es', '¿es normal que el mar se retire tan rápido en marea baja?'], ['fr', 'ça pisse de partout dans la salle de bain']]) {
    const a = ask(lang, q);
    assert.ok(!['emergency', 'distress'].includes(a.intent) && !a.prudent, `${q} : ${lane(a)}`);
  }
});
