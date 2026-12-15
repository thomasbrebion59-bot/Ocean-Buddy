/* Poulpy passe la main aux humains (15 déc., « remettre l’humain au centre ») : une bonne table, où dormir, les pièges,
   l’ambiance et les locaux, « ça vaut le coup ? », les coins cachés, sortir le soir. Poulpy dit d’abord que ceux qui y sont
   allés le savent mieux que lui, donne ensuite ce que la fiche sait vraiment (jamais rien d’inventé), puis ouvre la page
   « Le coin » de la fiche. Les urgences, la sécurité et les autres intentions gardent leur réponse. Vraies données. */
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./poulpy-helpers.cjs');
const NOW = new Date(2026, 11, 15, 10, 0, 0);
const guide = (lang, o) => H.makeGuide(Object.assign({ now: NOW, lang }, o || {}));
const one = (lang, q, o) => guide(lang, o).reply(q);
const last = (lang, qs, o) => { const g = guide(lang, o); let a; for (const q of qs) a = g.reply(q); return a; };
const text = a => H.plain(a);
const each = (cases, fn) => { for (const [lang, qs] of Object.entries(cases)) for (const q of [].concat(qs)) fn(lang, q); };

/* La première phrase, honnête, par sujet et par langue. */
const LEAD = {
  fr: { food: 'Les bonnes tables, ceux qui y sont allés', sleep: 'Où bien dormir, ceux qui y sont allés', traps: 'Les pièges à touristes, ceux qui y sont allés', vibe: 'L’ambiance et l’accueil des locaux, ceux qui y sont allés', worth: 'Si ça vaut le coup, ceux qui y sont allés', secret: 'Les coins cachés, ceux qui y sont allés', night: 'Les sorties du soir, ceux qui y sont allés' },
  en: { food: 'People who’ve been there know the good places to eat', sleep: 'People who’ve been there know where to stay', traps: 'People who’ve been there know the tourist traps', vibe: 'People who’ve been there know the vibe', worth: 'Whether it’s worth it, people who’ve been there', secret: 'People who’ve been there know the hidden corners', night: 'People who’ve been there know where to go out at night' },
  es: { food: 'Los buenos sitios para comer los conocen mejor quienes han estado allí', sleep: 'Dónde dormir bien lo saben mejor quienes han estado allí', traps: 'Las trampas para turistas las conocen mejor quienes han estado allí', vibe: 'El ambiente y cómo te recibe la gente del lugar', worth: 'Si merece la pena, te lo dirán mejor quienes han estado allí', secret: 'Los rincones escondidos', night: 'Dónde salir de noche lo saben mejor' }
};
const FICHES = { fr: 'je ne connais que ce qui est sur les fiches', en: 'I only know what’s on the spot pages', es: 'yo solo conozco lo que pone en las fichas' };
const COIN = { fr: 'Voir l’onglet Le coin', en: 'See the Local life tab', es: 'Ver la pestaña El lugar' };
const lead = a => H.strip(a.text[0]);
const coinTab = (a, id) => (a.actions || []).find(x => x.do === 'tab' && x.tab === 'infos' && (!id || x.id === id));

/* Les sept questions de la consigne, en trois langues : [sujet, spot ou null (un lieu à plusieurs spots), question]. */
const SEPT = {
  fr: [['food', 'hossegor', 'Un bon resto près d’Hossegor ?'], ['traps', null, 'Il y a des pièges à Taghazout ?'], ['worth', 'nazare', 'Ça vaut le coup Nazaré ?'],
    ['vibe', 'uluwatu', 'L’ambiance avec les locaux à Uluwatu ?'], ['sleep', 'tarifa', 'Où dormir à Tarifa ?'], ['traps', null, 'Il y a des arnaques à Bali ?'], ['food', 'zarautz', 'Où manger à Zarautz ?']],
  en: [['food', 'hossegor', 'A good restaurant near Hossegor?'], ['traps', null, 'Any scams in Taghazout?'], ['worth', 'nazare', 'Is Nazaré worth it?'],
    ['vibe', 'uluwatu', 'What are the locals like in Uluwatu?'], ['sleep', 'tarifa', 'Where to stay in Tarifa?'], ['traps', null, 'Any tourist traps in Bali?'], ['food', 'zarautz', 'Where to eat in Zarautz?']],
  es: [['food', 'hossegor', '¿Un buen restaurante cerca de Hossegor?'], ['traps', null, '¿Hay trampas para turistas en Taghazout?'], ['worth', 'nazare', '¿Merece la pena Nazaré?'],
    ['vibe', 'uluwatu', '¿Cómo es el ambiente con los locales en Uluwatu?'], ['sleep', 'tarifa', '¿Dónde dormir en Tarifa?'], ['traps', null, '¿Hay estafas en Bali?'], ['food', 'zarautz', '¿Dónde comer en Zarautz?']]
};

test('les sept questions de vécu, en trois langues : la phrase honnête d’abord, puis ce que la fiche sait, puis la page « Le coin »', () => {
  for (const [lang, list] of Object.entries(SEPT)) for (const [topic, id, q] of list) {
    const a = one(lang, q);
    assert.equal(a.intent, 'vecu', `${lang} : ${q} → ${a.intent}`);
    assert.ok(lead(a).startsWith(LEAD[lang][topic]), `${lang} : ${q} → ${lead(a)}`);
    assert.ok(lead(a).includes(FICHES[lang]), q);
    assert.doesNotMatch(text(a), /\bIA\b|\bAI\b|\bIA\b/, q);
    if (id) {
      assert.ok(coinTab(a, id), `${q} : bouton « Le coin » → ${JSON.stringify(a.actions)}`);
      assert.equal(coinTab(a, id).label, COIN[lang], q);
      assert.ok(a.cards.some(c => c.id === id), q);
    } else {
      /* Un lieu à plusieurs spots : leurs dangers côté eau, et le choix d’un spot. */
      assert.ok(a.cards.length >= 2 && a.list.length >= 2, q);
      assert.ok(a.facts.length >= 2, q);
      assert.ok(a.chips.every(c => c.act.intent === 'vecu' && c.act.vecu.includes('traps')), q);
    }
  }
});

test('ce que Poulpy sait vraiment : à goûter (faits du coin), la coutume et le bon geste, les dangers côté eau, l’adéquation', () => {
  /* Manger : ce que la page « Le coin » propose à goûter. */
  assert.match(text(one('fr', 'Un bon resto près d’Hossegor ?')), /À goûter : Le pastis landais\./);
  assert.match(text(one('en', 'Where to eat in Hossegor?')), /One to taste: Pastis landais\./);
  const z = text(one('es', '¿Dónde comer en Zarautz?'));
  assert.match(z, /Para probar: Los pintxos\./); assert.match(z, /Para probar: El txakoli de Getaria\./);
  /* L’ambiance : la coutume de la zone et le bon geste du spot. */
  const u = text(one('fr', 'L’ambiance avec les locaux à Uluwatu ?'));
  assert.match(u, /La coutume du coin : Le kecak\./); assert.match(u, /Le bon geste : Au temple d’Uluwatu, porte un sarong/);
  assert.match(text(one('en', 'Is the vibe good in Uluwatu?')), /The right thing to do: At Uluwatu Temple, wear a sarong/);
  /* Un pays : son plat et son bon geste, et des spots à choisir. */
  const m = one('fr', 'Où manger au Maroc ?');
  assert.match(text(m), /À goûter : Le tajine de poisson\./); assert.ok(m.cards.length >= 2);
  /* Les pièges : les lignes de danger de la fiche, côté eau, et la sécurité du spot. */
  const p = one('fr', 'Il y a des arnaques à Anchor Point ?');
  assert.match(text(p), /Côté eau, la fiche signale :/); assert.match(text(p), /Entrée rocheuse\./);
  assert.ok(p.actions.some(x => x.do === 'tab' && x.tab === 'securite'));
  const t = text(one('es', '¿Hay estafas en Taghazout?'));
  assert.match(t, /En el agua, las fichas señalan, por ejemplo:/); assert.match(t, /Entrada rocosa\./);
  /* Ça vaut le coup : le niveau, le danger et la saison ; avec un niveau connu, le verdict. */
  const n = one('fr', 'Ça vaut le coup Nazaré ?');
  assert.match(text(n), /Nazaré : spot classé expert, danger estimé 4 sur 4\./); assert.match(text(n), /la meilleure période, c’est d’octobre à mars/);
  assert.match(text(n), /Tu es plutôt débutant, intermédiaire ou expert \?/);
  assert.deepEqual(n.chips.map(c => c.act.level), ['debutant', 'intermediaire', 'expert']);
  const nd = one('fr', 'Ça vaut le coup Nazaré ?', { user: { level: 'debutant' } });
  assert.match(text(nd), /Non\. Nazaré : spot classé expert/); assert.ok(lead(nd).startsWith(LEAD.fr.worth));
  /* Dormir, sortir, les coins cachés : rien à inventer, la phrase et la carte du spot. */
  const d = one('fr', 'Où dormir à Tarifa ?');
  assert.equal(d.text.length, 1); assert.equal(d.facts.length, 0); assert.equal(d.cards.length, 1);
  assert.ok(d.chips.some(c => c.act.intent === 'budget' && c.act.spot === 'tarifa'), 'le repère de prix de la nuit, en suggestion');
  const s = one('en', 'Nightlife in Tarifa?');
  assert.equal(s.intent, 'vecu'); assert.ok(lead(s).startsWith(LEAD.en.night)); assert.equal(s.text.length, 1);
  assert.ok(lead(one('es', '¿Sitios escondidos en Tarifa?')).startsWith(LEAD.es.secret));
});

test('la communauté ouverte (env.gens) : « Demande à ceux qui y étaient » ouvre la page « Le coin » ; fermée par défaut', () => {
  const off = one('fr', 'L’ambiance avec les locaux à Uluwatu ?');
  assert.ok(!off.actions.some(x => x.label === 'Demande à ceux qui y étaient'));
  for (const [lang, label] of [['fr', 'Demande à ceux qui y étaient'], ['en', 'Ask people who were there'], ['es', 'Pregunta a quienes estuvieron allí']]) {
    const on = one(lang, lang === 'fr' ? 'Un bon resto près d’Hossegor ?' : lang === 'en' ? 'Where to eat in Hossegor?' : '¿Dónde comer en Hossegor?', { gens: true });
    assert.deepEqual(on.actions[0], { label, do: 'tab', id: 'hossegor', tab: 'infos' });
  }
});

test('sans lieu : le lieu du fil, de l’écran, sinon Poulpy demande lequel ; le sujet suit les reprises', () => {
  const a = last('fr', ['Quand partir à Hossegor ?', 'un bon resto ?']);
  assert.equal(a.intent, 'vecu'); assert.ok(coinTab(a, 'hossegor'));
  const b = one('fr', 'où dormir ici ?', { screen: { spot: 'tarifa' } });
  assert.equal(b.intent, 'vecu'); assert.ok(coinTab(b, 'tarifa'));
  const c = one('fr', 'Un bon resto ?');
  assert.equal(c.intent, 'vecu'); assert.match(text(c), /Dis-moi un spot : je te dis ce que sa fiche en sait\./);
  assert.ok(c.chips.length >= 2 && c.chips.every(x => x.act.intent === 'vecu' && x.act.vecu.includes('food')));
  assert.match(text(one('en', 'Where to eat?')), /Tell me a spot: I’ll tell you what its page knows\./);
  const d = last('fr', ['Un bon resto ?', 'Hossegor']);
  assert.equal(d.intent, 'vecu'); assert.match(text(d), /Le pastis landais/);
  const e = last('fr', ['Un bon resto près d’Hossegor ?', 'et à Zarautz ?']);
  assert.equal(e.intent, 'vecu'); assert.ok(lead(e).startsWith(LEAD.fr.food)); assert.ok(coinTab(e, 'zarautz'));
  const f = last('fr', ['Il y a des pièges à Taghazout ?', 'le premier']);
  assert.equal(f.intent, 'vecu'); assert.ok(lead(f).startsWith(LEAD.fr.traps)); assert.equal(f.cards.length, 1);
  /* La suggestion d’un spot garde le sujet. */
  const g = guide('es'); const q = g.reply('¿Hay estafas en Bali?'); const r = g.reply(q.chips[0].label, { act: q.chips[0].act });
  assert.equal(r.intent, 'vecu'); assert.ok(lead(r).startsWith(LEAD.es.traps));
});

test('la page « Le coin » pas encore chargée : Poulpy la demande avant de répondre', () => {
  assert.deepEqual(guide('fr', { sans: ['coin'] }).needs('Un bon resto près d’Hossegor ?'), ['coin']);
  assert.deepEqual(guide('fr').needs('Un bon resto près d’Hossegor ?'), []);
  /* Sans elle, la phrase honnête et la carte, jamais une erreur. */
  const a = one('fr', 'Un bon resto près d’Hossegor ?', { sans: ['coin'] });
  assert.equal(a.intent, 'vecu'); assert.ok(coinTab(a, 'hossegor'));
});

test('une question mixte : la réponse d’avant, puis la phrase honnête sur le reste', () => {
  for (const [lang, q, id] of [['fr', 'Où surfer et manger à Hossegor ?', 'hossegor'], ['en', 'Where to surf and eat in Hossegor?', 'hossegor'], ['es', '¿Dónde surfear y comer en Zarautz?', 'zarautz']]) {
    const a = one(lang, q);
    assert.equal(a.intent, 'spot', q);
    assert.ok(a.after.some(x => H.strip(x).startsWith(LEAD[lang].food)), q);
    assert.ok(coinTab(a, id), q);
    assert.ok(a.actions.some(x => x.do === 'spot'), q);
  }
  const b = one('fr', 'quand partir et où dormir à Tarifa ?');
  assert.equal(b.intent, 'when'); assert.ok(b.after.some(x => H.strip(x).startsWith(LEAD.fr.sleep)));
});

test('contre-exemples : les urgences, la sécurité et les autres intentions gardent leur réponse', () => {
  const SAME = {
    emergency: { fr: ['je suis pris dans une baïne à Hossegor', 'le courant emporte mon fils à Zarautz'], en: ['I’m caught in a rip current at Hossegor'], es: ['estoy atrapado en una corriente en Zarautz'] },
    spot: { fr: ['où surfer à Hossegor ?'], en: ['where to surf in Hossegor?'], es: ['¿Dónde surfear en Hossegor?'] },
    when: { fr: ['quand partir à Tarifa ?', 'Nazaré ça vaut le coup en janvier ?'], en: ['when to go to Tarifa?'], es: ['¿Cuándo ir a Tarifa?'] },
    fit: { fr: ['Hossegor est bien pour les débutants ?'], en: ['Is Hossegor good for beginners?'], es: ['¿Es Hossegor bueno para principiantes?'] },
    culture: { fr: ['on mange quoi au Maroc ?'], en: ['what to eat in Morocco?'], es: ['¿Qué comer en Bali?'] },
    budget: { fr: ['réserver un hôtel à Tarifa', 'où dormir pas cher à Tarifa ?', 'quel budget pour Hossegor, 5 jours ?'], en: ['how much is a hotel in Tarifa?', 'book a hotel in Tarifa'], es: ['¿Cuánto cuesta dormir en Tarifa?', 'reservar un hotel en Tarifa'] },
    camp: { fr: ['camping sauvage à Tarifa ?', 'dormir sur la plage à Tarifa ?'] },
    where: { fr: ['les Açores ça vaut le coup pour plonger ?'], en: ['where to surf in Bali?'] },
    hazard: { fr: ['il y a des requins près du bar de la plage à Uluwatu ?'] },
    safety: { en: ['Is it safe to surf at Uluwatu?'] }
  };
  for (const [intent, cases] of Object.entries(SAME)) each(cases, (lang, q) => {
    const a = one(lang, q);
    assert.equal(a.intent, intent, `${lang} : ${q} → ${a.intent}`);
    assert.ok(!(a.text || []).concat(a.after || []).some(x => /ceux qui y sont allés|people who’ve been there|quienes han estado allí/i.test(H.strip(x))), `${lang} : ${q} : pas de phrase de vécu`);
  });
  /* Un accident devant l’hôtel : le repli prudent, jamais le vécu. */
  const p = one('fr', 'il y a eu un accident devant l hôtel');
  assert.ok(p.prudent, 'repli prudent');
});
