/* Poulpy, le guide d’Ocean Buddy : le moteur de la discussion.
   Sans DOM ni réseau : le même fichier sert dans l’app (window.PoulpyBrain, chargé à la première ouverture de la
   discussion par poulpy-assistant.js) et dans les tests Node (tests/poulpy-brain.test.js).

   1. Comprendre : texte normalisé, entités (spot, lieu, pays, continent, mois, activité, niveau, durée, budget),
      intention par expressions régulières en français, en anglais et en espagnol, puis contexte de la conversation
      et de l’écran pour les questions de suite.
   2. Répondre : chaque fait vient d’une donnée de l’app, lue par « env » (catalogue, saisons, normales du climat,
      guide des pays, cultures, numéros d’urgence, dernier relevé, voyages). Rien n’est inventé : sans donnée, Poulpy
      le dit et renvoie vers la fiche.
   3. Les phrases sont écrites en français, avec {0}, {1}… pour les valeurs et *…* pour le gras. Elles sont extraites
      par scripts/i18n-extract.cjs et traduites à la main (locales/translations). Les mots à reconnaître sont écrits
      en expressions régulières : ils ne sont pas des textes à traduire.
   Voir docs/poulpy/CONCEPTION.md. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PoulpyBrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ================= Texte ================= */
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Minuscules, sans accents ; l’élision est séparée (l’eau : « l eau »), l’apostrophe interne retirée (Teahupo’o). */
  function norm(text) {
    return String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\u0153/g, 'oe').replace(/\u00e6/g, 'ae')
      .replace(/\b(qu|jusqu|lorsqu|puisqu|l|d|j|n|s|t|c|m)['\u2019\u2018`\u00b4]/g, '$1 ')
      .replace(/['\u2019\u2018`\u00b4]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /* Distance d’édition avec transposition, arrêtée dès qu’elle dépasse max. */
  function dist(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur.push(v); if (v < low) low = v;
      }
      if (low > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  const cap = s => { const t = String(s || ''); return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
  const low = s => { const t = String(s || ''); return t ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
  /* Phrases d’un texte : coupe après un point suivi d’une majuscule ou d’un chiffre. */
  function sentences(text) {
    const out = [], re = /[.!?]\s+(?=[A-Z\u00c0-\u00dd0-9\u00ab\u201c\u00bf\u00a1])/;
    let rest = String(text || '').trim(), m;
    while ((m = re.exec(rest))) { out.push(rest.slice(0, m.index + 1).trim()); rest = rest.slice(m.index + m[0].length); }
    if (rest) out.push(rest);
    return out.filter(Boolean);
  }
  /* v18, quatrième passe : les contractions de l’oral écrit (« jsuis », « jpeux », « jvois », « jen peux plus ») sont détachées
     pour lire le message (« j suis », « j en peux plus »), comme l’élision de « j’ai ». Jamais pour les noms du catalogue. */
  const ORAL_J_RX = /\bj(?=(suis|peux|pouvais|pourrai\w*|vois|voyais|sais|savais|crois|veux|voulais|voudrais|vais|ai|avais|aurai\w*|etais|serai\w*|me|te|trouve|pense|compte|dois|fais|arrive|comprends|y|entends|attends)\b)/g;
  const oral = n => n.replace(/\bj(en) (?=(peux|ai|aurai\w*|avais|sais|veux|vois|crois|reviens|parle|pense|fais|suis|pouvais)\b)/g, 'j $1 ').replace(ORAL_J_RX, 'j ').replace(/\bchuis?\b/g, () => ['je', 'suis'].join(' '));

  /* ================= Lexique : mots reconnus (jamais affichés) ================= */
  const MONTH_RX = [/^(janvier|january|enero)$/, /^(fevrier|february|febrero)$/, /^(mars|march|marzo)$/, /^(avril|april|abril)$/,
    /^(mai|mayo)$/, /^(juin|june|junio)$/, /^(juillet|july|julio)$/, /^(aout|august|agosto)$/,
    /^(septembre|september|septiembre|setiembre)$/, /^(octobre|october|octubre)$/, /^(novembre|november|noviembre)$/, /^(decembre|december|diciembre)$/];
  const MONTH_WORDS = [/janvier|january|enero/, /fevrier|february|febrero/, /mars|march|marzo/, /avril|april|abril/, /mayo/, /juin|june|junio/,
    /juillet|july|julio/, /aout|august|agosto/, /septembre|september|septiembre/, /octobre|october|octubre/, /novembre|november|noviembre/, /decembre|december|diciembre/]
    .map(r => r.source.split('|'));
  const SEASON_RX = [
    [[5, 6, 7], /\b((cet|en|l|d|un|chaque|plein|prochain) ete|summer|verano)\b/],
    [[11, 0, 1], /\b(hiver|winter|invierno)\b/],
    [[2, 3, 4], /\b(printemps|spring|primavera)\b/],
    [[8, 9, 10], /\b(automne|autumn|otono|(in|this|next|the) fall)\b/]
  ];
  const NOW_RX = /\b(maintenant|en ce moment|actuellement|ce mois( ci)?|aujourd ?hui|tout de suite|cette semaine|right now|now|currently|this month|this week|today|ahora( mismo)?|este mes|esta semana|hoy|actualmente)\b/;
  const NEXT_MONTH_RX = /\b(le mois prochain|mois prochain|next month|el mes que viene|proximo mes|mes proximo)\b/;
  const XMAS_RX = /\b(noel|christmas|xmas|navidad(es)?|fetes de fin d annee)\b/;
  /* Mots à majuscule qui suivent « à », « en », « in » sans être un lieu : fêtes, langues, Poulpy. */
  const NOT_A_PLACE_RX = /^(paques|easter|pascua|toussaint|pentecote|ascension|nouvel an|new year|english|french|spanish|francais|anglais|espagnol|ingles|frances|espanol|poulpy|ocean buddy|explorer|profil|voyages|reglages|android|ios|iphone|ipad|windows|mac|macos|linux|booking|airbnb|google|instagram|tiktok|facebook|whatsapp|youtube|uber|apple|play store|app store|internet|wifi)\b/;

  const ACT_RX = [
    ['kitesurf', /\b(kite ?surf\w*|kite ?board\w*|kites?|kiter|kitesurfing|cometa)\b/],
    ['windsurf', /\b(wind ?surf\w*|planche a voile|funboard|tabla de vela)\b/],
    ['bodyboard', /\b(body ?board\w*|boogie ?board\w*|bodysurf\w*)\b/],
    ['paddle', /\b((paddle\w*)(?! (out|back|into|hard|over|for))|stand ?up( paddle)?|sup|remo de pie)\b/],
    ['kayak', /\b(kayak\w*|kayac\w*|canoe\w*|piragua\w*)\b/],
    ['snorkeling', /\b(snorkel\w*|snorkl\w*|esnorquel\w*|esnorkel\w*|palmes masque (et )?tuba|masque (et )?tuba|pmt|randonnee palmee)\b/],
    ['plongee', /\b(plongee\w*|plonger|plongeur\w*|plongeuse\w*|scuba|diving|dive|dives|divers?|buceo|bucear|buzos?|submarinismo)\b/],
    ['baignade', /\b(baignade\w*|baigner|baigne|baignent|nager|nage|natation|swim\w*|bathing|nadar|banar\w*|nado)\b/],
    ['surf', /\b(surf|surfs|surfer|surfe|surfes|surfons|surfent|surfez|surfait|surfaient|surfera\w*|surferai\w*|surfing|surfeurs?|surfeuses?|surfear|surfistas?|surfant|longboard|shortboard)\b/]
  ];
  const OTHER_ACT_RX = /\b(wing ?foil\w*|wing|foil|voile|voilier|sailing|sail|vela|peche|pecher|fishing|pesca|jet ?ski|apnee|freediving|apnea|rafting|canyoning|ski|snowboard)\b/;
  const LEVEL_RX = [
    ['debutant', /\b(debut\w*|jamais touche (une|de|a une) planche|never (touched|been on|stood on) a (surf)?board|nunca (he |han |hemos )?(tocado|cogido|subido a) una tabla|novices?|baptemes?|premiers? cours|premiere lecon|try dives?|discover scuba|first (lesson|class)|bautismos?|bautizos?|primera clase|jamais (surfe|fait|pratique|plonge|essaye|kite)|premiere fois|apprendre|apprentissage|initiation|m initier|s initier|faciles?|tranquilles?|beginners?|first time|never (surfed|tried|done|dived)|learn\w*|easy|newbie|principiantes?|primera vez|aprender|nunca he|facil(es)?|iniciacion|novatos?)\b/],
    ['intermediaire', /\b(intermediaires?|niveau moyen|intermediate|intermedios?|nivel medio)\b/],
    ['expert', /\b(experts?|confirmes?|avances?|experimentes?|advanced|experienced|expertos?|avanzados?|experimentados?|grosses? vagues?|big waves?|olas grandes|bons? surfeurs?|good surfers?|strong surfers?|chargers?|buen(os)? surfistas?)\b/]
  ];
  const FAMILY_RX = /\b(enfants?|famil\w*|kids?|kid friendly|child\w*|toddlers?|ninos?|ninas?|bebes?|babies|baby|(mon|mes|notre|nos|un|le|avec) (fils|gamins?|bambins?|ados?)|(ma|mes|notre|nos|une|la) filles?|(mes|nos) (petits|petites|filles)|(les|des|aux) (tout )?petits(?! (mots|messages|textes|papiers|cadeaux|spots?|prix|budgets?|coins?|villages?|ports?|rouleaux|jours|creux|vagues?|niveaux?|surfeurs?|gabarits?|poissons?|bateaux?|restos?|hotels?|chemins?|sentiers?|recifs?|lagons?))|tout petits|en bas age|chateaux? de sable|sable (\w+ ){0,4}chateaux?|poussettes?|sand ?castles?|strollers?|castillos? de arena|cochecitos?|(my|our|a|the|with) (sons?|daughters?|boys?|girls?|little ones?)|(mi|mis|nuestro|nuestros|nuestra|nuestras|un|una) (hij[oa]s?|peques?|crios?)|([1-9]|1[0-3]) (ans|years? old|anos)(?! (de|d|of|que|qu)\b))\b/;
  /* « Depuis 2 ans », « for 3 years » : une durée de pratique, pas l’âge d’un enfant. */
  const SINCE_RX = /\b(depuis|pendant|ca fait|il y a|for|since|desde hace|hace|durante) (\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|a|one|two|three|four|five|dos|tres|cuatro|cinco) (ans|annees?|years?|anos)\b/g;
  const WARM_RX = /\b(eau (bien |tres )?chaude|chaud|chaude|tropical\w*|warm( water)?|agua (caliente|calida|templada)|calida|caliente|sans combi(naisons?|s)?|no wetsuit|sin neopreno|boardshort|en maillot)\b/;
  const CHEAP_RX = /\b(pas (trop )?cher(e|s|es)?|peu cher(e|s|es)?|bon marche|economiques?|petit budget|budget serre|budget (raisonnable|modeste|limite|reduit)|moins cher(e|s|es)?|sans (thune|un rond|argent|un sou)|pas de thune|fauches?|broke|reasonable budget|sin (dinero|pasta|plata)|presupuesto razonable|cheap\w*|affordable|low budget|small budget|tight budget|on a budget|budget friendly|low cost|barat[oa]s?|economic[oa]s?|mochiler\w*|backpack\w*|routard\w*|poco presupuesto|presupuesto (ajustado|pequeno|limitado|bajo))\b/;
  const DAYS_RX = /\b(\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|one|two|three|four|five|seven|eight|nine|ten|a|an|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince) (jours?|journees?|days?|dias?|semaines?|weeks?|semanas?|nuits?|nights?|noches?|mois|months?|meses)\b/;
  const WEEKEND_RX = /\b(week ?end|fin de semana|finde)\b/;
  /* « Pas trop blindé de monde », « uncrowded », « sin mucha gente » : la fréquentation, que les fiches ne donnent pas. */
  const CROWD_RX = /\b(blinde\w*|bonde\w*|(pas|peu|moins) (trop |beaucoup |autant )?de monde|sans (trop de |beaucoup de )?monde|peu frequente\w*|pas (trop )?frequente\w*|(pas|peu|moins) touristiques?|foule|affluence|crowd\w*|uncrowded|less crowded|not (too )?(crowded|busy|touristy)|quiet(er)? spots?|masificad\w*|(poca|sin|menos) (mucha )?gente|poco concurrid\w*|sin turistas|menos turistic\w*)\b/;
  const NUM_WORDS = [/^(un|une|one|a|an|una)$/, /^(deux|two|dos)$/, /^(trois|three|tres)$/, /^(quatre|four|cuatro)$/, /^(cinq|five|cinco)$/, /^(six|seis)$/, /^(sept|seven|siete)$/,
    /^(huit|eight|ocho)$/, /^(neuf|nine|nueve)$/, /^(dix|ten|diez)$/];
  const ORD_RX = [/\b(premiere?|1er|1ere|first|primero|primera?)\b/, /\b(deuxieme|second|seconde|2e|2eme|segundo|segunda)\b/, /\b(troisieme|3e|3eme|third|tercero|tercera?)\b/,
    /\b(quatrieme|4e|4eme|fourth|cuart[oa])\b/, /\b(cinquieme|5e|5eme|fifth|quint[oa])\b/];
  const LAST_RX = /^(le |la |the |el |la )?(dernier|derniere|last( one)?|ultim[oa])$/;
  const DEICTIC_RX = /\b(ici|ce spot|cet endroit|ce coin|cette plage|ce pays|la bas|y aller|ses (meilleurs )?spots|here|there|this (spot|place|beach|country)|its (best )?spots|aqui|alli|alla|este (spot|lugar|sitio|pais)|esta playa|sus (mejores )?spots)\b/;
  const MORE_RX = /^(et |and |y )?(dis m en plus|dis m en un peu plus|plus de details?|des details?|detaille\w*|developpe\w*|raconte\w*|continue|encore|encore un peu|plus|la suite|et (apres|ensuite)|c est tout|quoi d autre|tell me more|more details?|more info|more|go on|details?|what else|anything else|is that all|cuentame mas|mas detalles?|mas|sigue|continua|dime mas|que mas|algo mas|pourquoi|why|por que)( stp| svp| please| por favor)?$/;
  const OTHERS_RX = /\b(d autres|autres? (idees?|spots?|choix|options?|propositions?)|autre chose|les suivants?|la suite|other (ideas?|spots?|options?)|others|another( one)?|more (ideas?|spots?|options?)|something else|otros?|otras?|mas (ideas?|spots?|opciones?))\b/;
  const YES_RX = /^(oui|ouais|ok|okay|d accord|vas y|volontiers|carrement|avec plaisir|je veux bien|pourquoi pas|yes|yeah|yep|sure|go|please do|why not|si|vale|claro|dale|venga|por que no)( merci| please| stp| svp| por favor| oui| yes| si)?$/;
  const NO_RX = /^(non|nan|pas besoin|non merci|no|nope|no thanks|no gracias)$/;
  const ANYWHERE_RX = /\b(partout|n importe ou|peu importe ou|dans le monde( entier)?|anywhere|worldwide|all over the world|cualquier (sitio|lugar|parte)|en todo el mundo)\b/;

  /* Politesse en tête de message, suivie d’une ponctuation : « Merci ! », « top merci, », « thanks! ». */
  const POLITE_LEAD_RX = /^\s*(?:(?:merci|thanks?|thank you|thx|gracias|ok|okay|d['\u2019]accord|super|top|cool|g[ée]nial|parfait|nickel|great|perfect|perfecto|vale|trop bien)(?: beaucoup| bcp| poulpy| a lot| so much| mucho| muchas)?[\s!.,;:]+)+/i;
  /* Visa, passeport, vaccins : des formalités, que le guide des pays ne donne pas. */
  const FORMAL_RX = /\b(visas?|visados?|passeports?|pasaportes?|passports?|vaccins?|vaccines?|vacunas?)\b/;

  /* Sécurité d’abord. Un appel à l’aide passe avant tout le reste, même pour un seul mot (« Je me noie », « il a disparu sous l’eau »,
     « lost at sea », « me ahogo »). */
  const SOS_RX = new RegExp('\\b(' + [
    /au secours|a l aide|sos|mayday|socorro|auxilio/,
    /(me|se|s|te) (noie|noies|noient|noyer)|noyade\w*|noye\w*|en train de (se noyer|couler)|(il|elle|on|qui|quelqu un|je) coule|coule a pic/,
    /(a|ont|est|sont|ai|avons) disparu\w*|disparu\w* (sous|dans|en mer|au large)|porte\w* disparu\w*|ne (le|la|les) (voit|vois|voyons|retrouve|retrouvons) plus|(pas|plus) remonte\w*|ne remonte (pas|plus)/,
    /en difficulte|en detresse|(suis|est|sommes|sont|es) en danger|perdue?s? en mer|a la derive|derive\w* (vers le|au) large|emporte\w* (au|vers le) large|pris\w* au large/,
    /(ne )?respire (plus|pas)|inconscient\w*|perdu connaissance|evanoui\w*/,
    /drown\w*|(is|are|went|gone|go|has gone|have gone) missing|missing (in|at|under) (the )?(water|sea|ocean|surf|waves|lake|river)|missing (person|swimmer|surfer|diver|child|kid)|disappeared|in (trouble|distress)|(am|is|are|m|s|re) in danger|lost at sea|swept (out|away)|(carried|dragged|pulled) out to sea|adrift/,
    /can ?t (see|find) (him|her|them)|(hasn ?t|didn ?t|not|never) (come|coming|came|surfaced) (back )?up|not breathing|can ?t breathe|unconscious|passed out|fainted/,
    /* v18, filet : quelqu’un qui appelle à l’aide, crie au secours (« a kid is screaming for help in the waves »). */
    /(scream\w*|shout\w*|yell\w*|calling|cr(y|ies|ying)) (out )?for help|cri\w* (a l aide|au secours)|appel\w* (a l aide|au secours)|grit\w* (pidiendo )?(ayuda|auxilio|socorro)|pid\w* (auxilio|socorro)/,
    /me ahogo|ahog\w+|desaparecid\w*|ha desaparecido|han desaparecido|en apuros|(estoy|esta|estamos|estan) en peligro|perdid[oa]s? en el mar|a la deriva|arrastrad[oa]s? (mar adentro|por la corriente)/,
    /no (lo|la|los|las) (veo|vemos|encuentro|encontramos)|no (sale|sube|aparece)|no respira|inconscientes?|desmay\w+/,
    /* Un accident en cours : morsure, malaise, crise cardiaque, saignement abondant. */
    /(fait|faite|faits|ai ete|a ete|est fait) (mordre|mordu\w*|attaque\w*) par|(une|sa|ma|ta|grosse|grave) morsure de (requin|crocodile)|crise cardiaque|arret cardiaque|(fait|fais) un malaise|convuls\w*|saigne (beaucoup|enormement|abondamment|tres fort|fort)|hemorragi\w*/,
    /(got|been|was|were|is being) (bitten|attacked) by|shark bite|heart attack|cardiac arrest|seizure|bleeding (a lot|heavily|badly|so much)/,
    /(me|le|la|lo|te|nos) (ha |han )?(mordido|mordio)|ataque al corazon|infarto|paro cardiaco|sangra (mucho|muchisimo)|estoy sangrando mucho/
  ].map(r => r.source).join('|') + ')\\b');
  /* Quelqu’un emporté par le courant, en ce moment (« mon pote se fait emporter par le courant », « im caught in a rip »,
     « estoy atrapado en una corriente »). Une question au conditionnel (« que faire si on est pris dans une baïne ? ») reste
     une question : elle reçoit le repère sur les courants. */
  const CURRENT_SOS_RX = new RegExp('\\b(' + [
    /(emporte\w*|entraine\w*|aspire\w*|tire\w*|pris\w*|coince\w*|bloque\w*) (par|dans) (le |la |un |une |les |des )?(courants?|baines?|vagues?|rouleaux?|lames?)/,
    /(courants?|baines?|vagues?) (m|l|les|nous|t) (emporte\w*|entraine\w*|aspire\w*|tire\w*|emmene\w*|pousse\w*)/,
    /(currents?|rips?|undertow|waves?|riptide) (is |are |keeps )?(dragging|pulling|sweeping|carrying|sucking|taking|pushing) (me|us|him|her|them|my \w+)/,
    /(dragged|pulled|swept|carried|sucked|taken)( out| away| off)? (by|in|into|out by) (the |a )?(currents?|rips?|waves?|undertow)/,
    /caught in (a |the )?(rip|current|undertow)/,
    /(arrastrad|atrapad|llevad)[oa]s? (por|en) (la |una |las )?(corrientes?|olas?|resaca)/,
    /(la corriente|las olas|la resaca|el mar|una ola) (me|le|la|lo|nos|te|los|las) (esta |estan |sigue )?(lleva\w*|arrastra\w*|llevo|arrastro|empuja\w*|chupa\w*)/,
    /(la corriente|las olas|la resaca|el mar|una ola) se (lo |la |los |las |me |nos |le |les )?(llevo|llevaron|ha llevado|han llevado|esta llevando|lleva)( a (mi|mis|un|una|nuestr\w*|el|la|los|las))?|(une vague|la vague|les vagues|la mer) (a |l a |les a |m a |nous a )?(emporte\w*|embarque\w*|entraine\w*)/
  ].map(r => r.source).join('|') + ')\\b');
  /* « Il n’arrive pas à revenir », « i cant get back », « no puedo volver » : un appel seulement au bord de l’eau. */
  /* « Il est parti en kayak et n’est jamais revenu », « my dad went out on his kayak and never came back », « salió en kayak y no
     ha vuelto » : un appel seulement au bord de l’eau. */
  const NOT_BACK_RX = /\b((n est|ne sont|est|sont) (jamais|pas|toujours pas|pas encore) (revenue?s?|rentree?s?|reapparue?s?)|(never|hasn ?t|has not|haven ?t|have not|didn ?t|did not|still not|not) (came|come|coming|returned|made it) back|(no|nunca) (ha|han|he|hemos)? ?(vuelto|regresado|aparecido)|(no|nunca) (volvio|regreso|volvieron|regresaron))\b/;
  const BACK_SOS_RX = /\b((arrive|arrivons|arrivent|arrives|peu[tx]|peuvent) (pas|plus) (a )?(revenir|rentrer|regagner|sortir|remonter)|(can ?t|cannot|can not|couldn ?t) (get|swim|make it) back|no (puedo|puede|podemos|pueden) (volver|salir|regresar))\b/;
  const WATER_CTX_RX = /\b(eau|mer|bord|plage|rivage|large|courants?|baines?|vagues?|rouleaux?|surf\w*|nag\w*|baign\w*|plong\w*|kayak|paddle|planche|shore|beach|sea|water|currents?|rips?|waves?|board|swim\w*|orilla|playa|mar|agua|corrientes?|olas?|tabla|nadar)\b/;
  const HYPO_SOS_RX = /\b(si|if|en cas d|in case|when|quand|lorsqu|lorsque|cuando|que faire|what to do|que hacer)\b.{0,40}\b(pris\w*|coince\w*|emporte\w*|entraine\w*|aspire\w*|caught|dragged|pulled|swept|carried|atrapad\w*|arrastrad\w*|llevad\w*)\b|\b(peut|peux|peuvent|pourrait|pourrais|risque|risques|risquent|can|could|might|may|puede|pueden|podria|podrias)( on| tu| you| i| we| one| uno)? (etre |se faire |get |be |getting |ser |quedar )?(pris\w*|coince\w*|emporte\w*|entraine\w*|aspire\w*|caught|dragged|pulled|swept|carried|atrapad\w*|arrastrad\w*|llevad\w*)\b/;
  /* « Mes favoris ont disparu », « my trips are gone » : une question sur l’app, pas une personne disparue. */
  const LOST_ITEMS_RX = /\b(mes |les |mon |ma |tous mes |toutes mes |my |all my |the |mis |todos mis )?(favoris|favou?rites?|favoritos|voyages?|trips?|viajes|spots?|donnees|data|datos|carnets?|notes?|notas|photos?|fotos|messages?|mensajes|fiches?|app\w*|sessions?|tampons?|stamps?|badges?|xp|points|historique|history|compte|account|cuenta|profil|profile|perfil|vols?|flights?|vuelos?|valises?|bagages?|luggage|suitcases?|bags?|maletas?|equipaje|reservations?|bookings?|reservas?|billets?|tickets?|billetes?) (ont |a |sont |est |have |has |are |is |han |ha |went |go |se ha |se han )?(tous |toutes |all )?(disparu\w*|disappeared|gone|vanished|missing|desaparecid\w*|perdid[oa]s?)\b/g;
  /* Se noyer soi-même (« j’ai envie de me noyer », « drown myself ») : une détresse, pas un appel pour quelqu’un d’autre. */
  const SELF_DROWN_RX = /\b(me noyer|me laisser couler|drown myself|ahogarme|me (quiero |voy a )?ahogar)\b/g;
  /* « Aidez-moi », « j’ai besoin d’aide », « help! » : peut-être une urgence, peut-être une question sur l’app. */
  const HELP_ME_RX = /\b(aidez (moi|nous)|aide moi vite|(j ai |on a )?besoin d aide|a l aide|need help|help (me|us) (please|now|quick\w*|fast)|help now|necesito ayuda|necesitamos ayuda|ayudenme|ayuda (rapido|urgente|por favor))\b/;
  const HELP_WORD_RX = /^(help|aide|ayuda|a l aide|au secours)$/;
  /* v18, seconde passe : des appels à l’aide dits par familles de tournures, en trois langues.
     La personne nommée (« mon fils coule », « my son is sinking »), un proche introuvable sur la plage, un bateau en difficulté,
     un homme à la mer, des gens perdus en mer, une personne inerte, une crampe ou une panique au large, des fautes de frappe. */
  const PERSON_N = /(fils|filles?|enfants?|gamins?|gamine|petite?s?|bebes?|ados?|pote|potes|ami|amie|amis|copain|copine|frere|soeur|mari|femme|pere|mere|papa|maman|nageur|nageuse|surfeur|surfeuse|baigneur|baigneuse|plongeur|plongeuse|homme|gars|mec|personne|binome|sons?|daughters?|kids?|child|children|boy|girl|baby|toddler|husband|wife|friend|buddy|dad|mom|mum|father|mother|brother|sister|hij[oa]s?|nin[oa]s?|peques?|pequen[oa]|crios?|marido|esposa|amig[oa]s?|padre|madre|herman[oa]|novi[oa]s?|pareja|girlfriend|boyfriend|partner|compagne|compagnon|abuel[oa]s?|grand ?(mere|pere)|mamie|papi|papy|grandma|grandpa|grandmother|grandfather|oncle|tante|uncle|aunt|ti[oa]|neveu|niece|nephew|sobrin[oa]|cousins?|cousine|prim[oa]|voisin|voisine|neighbou?r|vecin[oa]|colocs?|coloc\w*|roommate|companer[oa])/.source;
  const P = PERSON_N.slice(1, -1);
  const SOS2_RX = new RegExp('\\b(' + [
    '(' + [/il|elle|ils|elles|on|qui|quelqu un|je|tu|nous/.source, P, /bateau|kayak|canoe|voilier|barque/.source].join('|') + ')' + / (est en train de |commence a |va )?coul(e|ent)/.source,
    /(is|are|s|re|was|keeps?|starting to) (sinking|going under)|going under|went under|se (esta )?hund\w*|hundiendo|se va al fondo/.source,
    /(ne )?(trouve|retrouve|vois|voit|trouvons|retrouvons|voyons) (plus|pas) (mon|ma|mes|notre|nos|le|la|les) (petite? )?/.source + PERSON_N,
    /(arrive|arrivons|arrivent) (pas|plus) a (re)?trouver (mon|ma|mes|notre|nos|le|la|les) (petite? )?/.source + PERSON_N,
    /(ai|avons|a) perdu (de vue )?(mon|ma|mes|notre|nos) (petite? )?/.source + PERSON_N + /(?! (il y a|l an|l annee|depuis))/.source,
    /(mon|ma|mes|notre|nos|le|la|les) (petite? )?/.source + PERSON_N + /( de \d+ ans)? (est|sont) (introuvables?|perdue?s?)|/.source + PERSON_N + / (s est|se sont) perdue?s?/.source,
    /(can ?t|cannot|can not|couldn ?t|unable to) find (my|our|the) (little )?/.source + PERSON_N + /|lost (sight of )?(my|our) (little )?/.source + PERSON_N + /(?! (last|years|in \d))|/.source + PERSON_N + / (is|are|s|went|has gone|got) (lost|missing)/.source,
    /no (encuentro|encontramos|veo|vemos|hallo) a (mi|mis|nuestro|nuestra|nuestros|nuestras|el|la|los|las) /.source + PERSON_N + /|(mi|mis|nuestro|nuestra) /.source + PERSON_N + / (se (ha |han )?(perdido|perdio|perdieron)|(ha |han )?(desaparecido|desaparecio|desaparecieron)|(ha |han )?(perdido|perdio|perdieron)(?! (el|la|los|las|mi|mis|su|sus|un|una|unos|unas|tu|tus|nuestro|nuestra|nuestros|nuestras|todo|todos|todas)\b))|perdi a (mi|mis) /.source + PERSON_N,
    /(bateau|voilier|barque|zodiac|annexe|pirogue|kayak|canoe|catamaran|boat|sailboat|dinghy|yacht|ship|barco|velero|lancha|bote|barca)\b.{0,30}\b(prend l eau|coule|chavire\w*|retourne|en panne|derive|a la derive|sinking|taking (on )?water|capsiz\w*|flipped|broke down|broken down|adrift|drifting|se hunde|hace agua|entra agua|volc\w+|averiad\w*|a la deriva)/.source,
    /(on|nous) (derive|derivons|prend l eau)|chavir\w*|capsiz\w*|engine (died|failed)/.source,
    /(homme|femme|enfant|quelqu un|personne) a la mer|tombe\w* (a l eau |a la mer |dans l eau )?(du|d un|d une|de son|de sa|de notre|par dessus) (bateau|bord|voilier|pont|kayak|ferry|navire|zodiac|catamaran|barque|annexe|jet ski|ponton|quai|jetee|digue|paddle)|(est|sont) tombee?s? (a l eau|a la mer|dans l eau|par dessus bord)|(fell|fallen) (in|into) the (water|sea|ocean)|(fell|fallen) (off|from) (the |a |our )?(pier|dock|jetty|ferry|ship|deck)|(se )?cay\w* al (agua|mar)|par dessus bord|man overboard|overboard|(fell|fallen) (off|out of) (the |a |our |his |her )?(boat|ship|deck)|hombre al agua|(se )?cay\w* (al agua |al mar )?(del|de la|por la) (barco|borda|lancha|velero)|por la borda/.source,
    /perdue?s? en (kayak|paddle|mer|bateau|canoe|pirogue)|(on |je |nous )?(ne )?(voit|vois|voyons) plus (la cote|le bord|la plage|la terre|le rivage)|emporte\w* (par le vent|au large|vers le large)|le vent (m|nous|l|les) (emporte|pousse|entraine)\w*/.source,
    /lost (on|in|at) (our|my|a|the) (kayaks?|boats?|paddle ?boards?|sups?|canoes?|sea)|(we re|we are|were|i m|im|i am) lost (at sea|out here|out there|on the water|on (our|my) (kayaks?|boards?))|can ?t see the (shore|coast|beach|land)|(blown|swept|pushed) out to sea|wind (is )?(pushing|blowing|taking) (me|us) out/.source,
    /(estamos|estoy) perdid[oa]s? en (kayak|el mar|paddle|la tabla|barco)|perdid[oa]s? en (kayak|paddle)|no (veo|vemos) la (costa|orilla|playa|tierra)|el viento (me|nos) (lleva|arrastra|empuja) mar adentro/.source,
    /flott\w* (sur le ventre|face (contre l eau|dans l eau))|face (contre l eau|dans l eau)|face ?down|boca abajo|(il|elle|on|surfeur|nageur|plongeur|baigneur|personne|homme|femme|enfant|gars|type|mec|corps) (ne )?(bouge|reagit) (plus|pas)|(he|she|hes|shes|they|guy|man|woman|kid|child|person|someone|surfer|swimmer|diver|body|son|daughter|friend|buddy)\b.{0,15}\b(not|isn ?t|is not|stopped|no longer) (moving|responding|breathing)|(el|ella|alguien|nin[oa]|hombre|mujer|surfista|nadador|buzo|amig[oa]|hij[oa])\b.{0,15}\bno (se mueve|responde|reacciona)/.source,
    /sous l eau depuis (trop |longtemps|\d+)|(under|underwater) (for )?(too long|a long time|\d+ (min|minutes|seconds))|bajo el agua (desde hace|hace) |(pas|plus|jamais) refait surface|refait pas surface|(hasn ?t|has not|didn ?t|did not|haven ?t|not) (re)?surfaced|no (ha )?(vuelto a )?sal\w* a (la )?superficie/.source,
    /collaps\w*|s est (effondre|ecroule)\w*|tombe\w* dans les pommes|se (ha )?desplom\w*|knocked (out|unconscious)|assomm\w*/.source,
    /(sang partout|plein de sang|beaucoup de sang|pisse le sang|blood everywhere|lots of blood|so much blood|sangre por todas partes|mucha sangre|esta sangrando mucho)/.source,
    /(jme|j me|me|se|s|te|ki se|qui se) (noi|nois|noie|noye|noyent)|au secour|o secours?|socor+o|socoro|alaide|a laide|me aho?go|se aho?ga/.source
  ].join('|') + ')\\b');
  /* « Le nez qui coule », « ça coule de source » : rien à voir avec un appel à l’aide. */
  const NOT_SOS_RX = /\b(nez|robinet|larmes?|peinture|cafe|biere|riviere|pus|oreilles?|morve|liquide|sueur|creme) (qui )?coul\w*|coule de source/g;
  /* v18, filet de sécurité : deux familles d’appels à l’aide de plus, en trois langues.
     Quelqu’un qui ne remonte pas (« un ado a sauté du ponton et il remonte pas », « he hasn’t come back up », « no ha salido »),
     et quelqu’un qui fait de grands signes dans l’eau (« a swimmer waving his arms past the buoys », « un nageur fait de grands
     gestes », « un nadador agitando los brazos »). Les signes ne comptent qu’avec l’eau ou une personne à l’eau autour. */
  const UP_SOS_RX = /\b((il|elle|ils|elles|qui|on|lui|personne|quelqu un|gamin|gamine|ado|ados|enfant|petit|petite|fils|fille|pote|copain|copine|nageur|nageuse|plongeur|plongeuse|surfeur|surfeuse|baigneur|baigneuse) (ne |n )?(est |sont )?(toujours |jamais |pas encore )?(re)?mont\w* (pas|plus|toujours pas|jamais)|(est|sont) (toujours |pas encore )?(pas|jamais|plus) (re)?mont\w*|(he|she|they|hes|shes|kid|boy|girl|son|daughter|friend|buddy|swimmer|diver|surfer|guy|man|woman|child|someone|somebody)( still)? (has not|hasn ?t|have not|haven ?t|did not|didn ?t|is not|isn ?t|never|not) (come|came|coming|been) (back )?(up|out)|(still|hasn ?t|has not) (resurfaced|surfaced|come up)|no (ha |han )?(vuelto a )?(salido|subido|aparecido|salir|subir|aparecer)( del agua| a la superficie)?|(sigue|siguen|lleva|llevan) (bajo|debajo del) (el )?agua|no (vuelve|vuelven) a (salir|subir)|no (salio|subio|aparecio|salieron|subieron)|(reste\w*|coince\w*|bloque\w*) au fond|stuck (at the bottom|underwater|under water|under the (water|boat|rocks))|se (quedo|ha quedado) (en el fondo|atrapad\w* bajo el agua))\b/;
  const WAVE_SIGN_RX = /\b((fait|font|faisait|faisaient|fais|faire) (des |de |un |une )?(grands? |gros |grandes )?(signes?|gestes?)( de la main| avec (les|ses|leurs) bras)?|agit\w* (les|ses|leurs|son|sa|la) (bras|mains?)|leve\w* (les|ses|leurs) bras|(wav\w*|flail\w*|flapp\w*|splash\w*) (his |her |their |its |both |my |our )?(arms?|hands?)|waving (for help|frantically|like crazy)|flailing|(hace\w*|hacen|haciendo|hacia) (senas|senales|gestos)|agit\w* (los|sus) brazos|mueve\w* (los|sus) brazos (pidiendo|como))\b/;
  /* Quelqu’un qui se débat dans l’eau (« une nana qui se débat dans les rouleaux », « someone struggling in the water »,
     « alguien luchando en el agua »), ou qu’un courant a emporté (« the rip took my son out »). */
  const STRUGGLE_RX = /\b(se debat\w*|se debattent|lutte\w* pour (rester a la surface|nager|remonter|flotter)|n (arrive|arrivent) (pas|plus) a (nager|flotter|rester a la surface)|struggl\w* (in the water|in the waves|to (stay afloat|swim|keep (his|her|their) head))|can ?t stay afloat|(esta|estan) luchando( en el agua| en las olas| por (salir|flotar))|lucha\w* (en el agua|en las olas|por mantenerse)|no (puede|pueden) (mantenerse a flote|flotar)|(rips?|currents?|waves?|undertow|riptide) (took|has taken|carried|swept|pulled|dragged) (my|our|him|her|them|me|us))\b/;
  const WAVE_CTX_RX = /\b(eau|mer|large|loin|au loin|la bas|bouees?|vagues?|nageu\w*|baigneu\w*|surfeu\w*|plongeu\w*|difficulte|water|sea|ocean|out there|far out|way out|buoys?|waves?|swimmer|surfer|diver|trouble|agua|mar|lejos|boyas?|olas?|nadador\w*|surfista|banista|buzo)\b/;
  /* Un coup à la tête avec un saignement, une confusion ou un vomissement en cours : un appel à l’aide. */
  const HEAD_HIT_RX = /\b((cogne|tape|frappe|heurte|pris|prend|recu)\w* .{0,25}(la |sa |ma |ta )?tete|coup (a|sur) la tete|(hit|bang\w*|bump\w*|smash\w*|knock\w*|struck|cracked) (his|her|my|their|your|the|its) head|head (injury|wound|trauma)|(golpe\w*|dio|pego|choco) .{0,15}(la )?cabeza|golpe en la cabeza)\b/;
  const BLEED_SIGN_RX = /\b(saign\w*|sang|bleed\w*|blood\w*|sangr\w*|sangre|vomi\w*|vomit\w*|throw\w* up|confus\w*|dizz\w*|vertiges?|mareado|inconscien\w*|unconscious|ne repond plus|not responding|no responde)\b/;
  /* Crampe ou panique au large, en ce moment (pas une question « que faire si… »). */
  const CRAMP_SOS_RX = /\b((crampes?|cramp\w*|calambres?)\b.{0,35}\b(au large|loin du bord|large|dans l eau|en mer|way out|far out|out there|in the water|out at sea|mar adentro|en el agua|lejos)|(panique\w*|panicking|panics|panico)\b.{0,35}\b(au large|dans l eau|en mer|in the water|out there|way out|far out|en el agua|mar adentro)|(au large|dans l eau|in the water|way out|far out|en el agua|mar adentro)\b.{0,35}\b(panique\w*|panicking|panico))\b/;
  const HABIT_RX = /\b(que faire|quoi faire|comment faire|what (to|should i|do you) do|que hacer|si (on|j|je|tu|jamais|quelqu un)|if (i|you|we|someone|my)|en cas de|in case of|en caso de|souvent|parfois|often|sometimes|a veces|toujours|always|siempre)\b/;
  /* Un mot cité (« comment on dit au secours en espagnol ? », « c’est quoi un SOS en plongée ? ») ou le nom d’un lieu
     (« le spot La Noyade ») : pas un appel à l’aide. */
  const QUOTE_RX = /\b(comment (on dit|dit on|dire|se dit|tu dis)|how (do you|to|would you|do i|can i|do we) say|como se dice|como (digo|decir|se escribe)|que veut dire|ca veut dire|veut dire quoi|signifie|c est quoi|qu est ce qu|what does .{0,25} mean|what (is|s|are) (a |an |the )?(mayday|sos)|meaning of|que significa|que quiere decir|que es (un |una |el )?(sos|mayday))\b/;
  const SOS_WORD_RX = /\b(au secours|a l aide|sos|mayday|socorro|auxilio|help|noyade|noyes?|drown\w*|ahog\w*)\b/g;
  const SOS_PLACE_RX = /\b(spot|plage|beach|playa|praia|baie|bay|anse|pointe|cala|lieu|endroit) (de |du |des |d |la |le |les |l |of |de la )*(noyade|noyes?|ahogad\w*|drown\w*|sos|secours)\b/g;
  /* Se noyer au sens figuré (« je me noie dans les papiers », « drowning in work ») : pas d’alerte. */
  /* v18, quatrième passe : « je me noie sous les options », « drowning in travel brochures », « me ahogo en un vaso de agua ». */
  const FIG_DROWN_RX = /\b((je me noie|on se noie|me noie|se noie|noye\w*|drowning|drowned|drown|ahogad[oa]s?|ahogandome|me ahogo|ahogar|ahogarme|ahogarnos) (dans|sous|in|under|de|en|con|entre) (les |la |le |l |mes |my |the |el |los |las |mis |un |une |du |des |tant de |tanto |tanta |tantos |tantas |so many |all (the |these |those )?)?(\w+ ){0,2}(papiers?|paperasses?|demarches|formalites|tramites|travail|boulot|taf+|dossiers?|devoirs?|mails?|e mails?|emails?|preparatifs?|administratif|factures?|work|paperwork|homework|bills?|stuff|debt|emails|trabajo|papeles|deberes|correos?|deudas?|tareas?|cosas|papeleo|options?|choix|infos?|informations?|idees|possibilites|destinations?|brochures?|plans?|projets?|propositions?|onglets|guides?|catalogues?|choices|ideas|tabs|opciones|planes|plan|folletos|destinos|posibilidades|informacion)|(me noie|se noyer|noyer|se noie|on se noie|me ahogo|ahog\w*|drown\w*) (dans|en|in) (un|a) (verre|vaso|glass) (d |de |of )(l )?(eau|agua|water)|(noye\w*|ahogad[oa]s?) (en puissance|en potencia|ambulante?s?)|(potential|walking|future) (drowning victim|drowner)|drowning waiting to happen|(je me noie|on se noie|me noie|i m drowning|im drowning|drowning|me ahogo|me estoy ahogando|ahogandome) (dans|in|en) ((les |la |le |l |mes |nos |my |our |the |el |los |las |mis |des |du |un |une |a |all )(?!(eau|eaux|mer|vagues?|piscine|lac|riviere|ocean|courant|baine|sea|water|waves?|pool|lake|river|current|rip|agua|mar|olas?|piscina|lago|rio|corriente|bain|bath|baignoire|tub|banera|pozo|puits|well)\b)\w+|(?!(eaux|mers|vagues|waves|seas|waters|rips|currents|courants|olas|aguas|corrientes|piscinas|pools|lakes|rivers|lacs|rivieres|rios|lagos|baines)\b)\w+s))\b/g;
  /* Signes graves en cours (respiration, gorge qui gonfle, hypothermie, douleur insupportable, remontée trop rapide) :
     la santé, en urgence : les secours tout de suite, jamais « si c’est sérieux ». */
  const URGENT_MED_RX = /\b(hypotherm\w*|hipoterm\w*|levres (bleues|violettes)|lips (are |look |turning )?(blue|purple)|blue lips|labios (morados|azules)|anaphyla\w*|anafila\w*|choc allergique|allergic shock|shock alergico|(gorge|visage|langue|levres|bouche|figure) (qui )?(gonfle\w*|enfle\w*)|(gonfle|enfle)\w* (de la |du |au )?(gorge|visage|langue)|(throat|face|tongue|lips|mouth) (is |are )?(swelling|swollen|closing)|(se le |se me |se )?hincha\w* (la )?(cara|garganta|lengua|boca)|garganta hinchada|(du )?mal a respirer|respire (mal|difficilement)|trouble breathing|struggling to breathe|hard to breathe|(le |me )?cuesta respirar|no puede respirar|(douleur|douleurs|mal) (a la|dans la|au niveau de la) poitrine|chest pains?|pain in (my|his|her) chest|dolor (en el|de) pecho|(douleur|pain|dolor)\w*\b.{0,15}\b(insupportable|unbearable|insoportable|atroce|extreme)|hurle\w* de douleur|screaming (in|with) pain|grita de dolor|remonte\w* trop vite|(came|come|went|shot) up too (fast|quickly)|subio demasiado (rapido|deprisa)|mal partout|hurts everywhere|me duele todo|le duele todo|convuls\w*|(reaction allergique|allergic reaction|reaccion alergica)\b.{0,25}\b(apres|after|despues|tras|piq\w*|sting|stung|picad\w*)|(fait|fais|having|has|had|tiene|tengo|tuvo) (une |an |a |una )?(reaction allergique|allergic reaction|reaccion alergica))\b/;
  /* Coup de chaleur, insolation : pas un coup de soleil. Avec confusion, vomissement ou malaise : une urgence. */
  /* v18, filet de sécurité : vomir et être somnolent, ou ne plus se réveiller (« my kid swallowed seawater and now hes vomiting and
     really sleepy ») : des signes graves en cours, les secours tout de suite, jamais le gabarit de la toux. */
  const VOMIT_RX = /\b(vomi\w*|vomit\w*|throw\w* up|threw up|vomita\w*|devolviendo|ha devuelto)\b/;
  const SLEEPY_RX = /\b(somnolent\w*|endormi\w*|s endort|dort tout le temps|amorphe|tres fatigue\w*|sleepy|drowsy|lethargic|keeps falling asleep|somnolient\w*|adormilad\w*|mucho sueno|muy dormid\w*|letargic\w*|se duerme|confus\w*)\b/;
  const NO_WAKE_RX = /\b(ne se reveille (pas|plus)|n arrive (pas|plus) a (le|la|les) reveiller|(won ?t|will not|doesn ?t|does not) wake( up)?|can ?t wake (him|her|them)( up)?|hard to wake|no (se )?despierta|no (lo|la|los) (puedo|podemos|consigo) despertar)\b/;
  /* « Il a pris un gros coup de chaud » : un coup de chaleur ; « un petit coup de chaud, on va à la plage » : une envie de fraîcheur. */
  const COUP_CHAUD = /(pris|prend|prendre|attrape\w*|chope|eu|fait|fais) (un |des )?(gros |bon |sacre |vrai |sale )?coups? de chaud/.source;
  const HEATSTROKE_RX = new RegExp(/\b(insolations?|sunstroke|heat ?stroke|heat exhaustion|insolacion(es)?|coups? de chaleur|golpes? de calor)\b/.source + '|\\b' + COUP_CHAUD + '\\b');
  const HEAT_SIGN_RX = /\b(confus\w*|vomi\w*|vomit\w*|throw\w* up|malaise|faint\w*|desmay\w*|fievre|fever|fiebre|delir\w*|perd connaissance|dizz\w*|vertiges?|mareado|convuls\w*|ne repond plus|not responding|no responde|(dit|dis|raconte|disait) (n importe quoi|des betises)|(ne )?transpire (plus|meme plus|pas)|stopped sweating|(isn ?t|not) sweating|(ya )?no suda|confundid\w*|desorientad\w*|disorient\w*)\b/;
  /* Avant de partir : grossesse, problème de dos, maladie chronique, âge. Pas un accident : le médecin d’abord. */
  const PREGNANT_RX = /\b(enceinte|grossesse|pregnan\w*|expecting a baby|embarazad[oa]|embarazo|encinta)\b/;
  const CHRONIC_RX = /\b(mal (au|aux|a la|de) (dos|genou|genoux|hanche|epaule|cou|nuque)|maux de dos|dos (fragile|bloque)|hernie\w*|asthm\w*|asma|diabet\w*|epilep\w*|cardiaque|coeur fragile|pacemaker|operation|opere\w*|chirurgie|back (pain|problems?|issues?)|bad (back|knee|knees|hip)|heart (condition|problem)|surgery|dolor de (espalda|rodilla)|problemas? de (espalda|corazon)|cirugia|operad[oa])\b/;
  /* Une blessure à soigner (corail, oursin), une déshydratation : la santé, sans faune ni liste de dangers. */
  const WOUND_RX = /\b(coupe\w* (sur|avec|par) (du |le |un |des )?(corail|coraux|rocher|recif|rochers)|coupure\w*|entaille|plaie|corail .{0,20}(coupe\w*|infect\w*)|(coral|reef|rock) (cut|scrape|graze|wound)s?|(cut|scraped|grazed) (myself |my \w+ )?(on|by) (the )?(coral|reef|rocks?)|cuts? on my|me corte (con|en) (el |un )?(coral|arrecife|roca)|corte (de|con) coral|herida|s infecte|infect\w*|swollen and (hot|red)|red and swollen|(marche\w*|mis le pied) sur (un|des|une) (oursins?|vive|raie)|epines? d oursins?|piquants? d oursins?|stepped on (a |an )?(sea )?(urchin|stonefish|stingray)|urchin spines?|(pise|piso|pisado|piso|pisaste) (un |una )?(erizo|pez piedra|raya)|puas? de erizo|deshydrat\w*|dehydrat\w*|deshidratad\w*)\b/;
  /* Une personne âgée ou un proche dont on juge l’adéquation à un spot (« ma mère de 70 ans peut se baigner ici ? »). */
  const SENIOR_RX = /\b((ma |mon |my |mi )?(mere|pere|maman|grand mere|grand pere|mamie|papi|papy|grands parents|mom|mum|mother|father|grandma|grandpa|grandmother|grandfather|grandparents|madre|abuel[oa]s?)|mes parents|my parents|mis padres|retraite\w*|seniors?|personnes? agee\w*|retirees?|retired|elderly|jubilad[oa]s?|tercera edad|([6-9]\d|1[01]\d) ?(ans|years? old|anos))\b/;
  /* La victime d’un accident n’est pas l’auteur du message : « mon fils », « un gars », « elle », « someone ». */
  const OTHER_VICTIM_RX = new RegExp('\\b(' + [/(mon|ma|mes|notre|nos|my|our|mi|mis|nuestro|nuestra) (petite? |little )?/.source + PERSON_N,
    /un gars|un type|un mec|une fille|un enfant|un surfeur|quelqu un|someone|somebody|a (guy|man|woman|kid|child|surfer|swimmer|diver)|alguien|un (chico|hombre|nino)|una (chica|mujer|nina)/.source,
    /(^|\b(et|and|y|mais|but) )(il|elle|he|hes|she|shes|el|ella) (?!faut|y a|fait|est (temps|possible|bon|ok))|\b(he|she) (is|s|has|was|can ?t|isn ?t|keeps|got)|\b(il|elle) (est|a|ne|tremble|vomit|respire|saigne|panique|hurle|gonfle)|\b(el|ella) (esta|tiene|no)/.source].join('|') + ')\\b');
  /* Demandes risquées dites autrement. */
  const LEAVE_KID_RX = /\b(laisser|laisse|laisses|leave|leaving|dejar|dejo|dejamos)\b.{0,40}\b(seule?s?|tout seul|toute seule|alone|by (him|her|them)sel(f|ves)|on (his|her|their) own|sol[oa]s?|sans surveillance|unattended|unsupervised|sin vigilancia|a la plage|sur la plage|au bord|at the beach|on the beach|en la playa|pendant que|while|mientras)\b/;
  const ALONE_WORD_RX = /\b(seule?s?|tout seul|toute seule|alone|by (him|her|them|my)sel(f|ves)|on (his|her|their|my) own|sol[oa]s?|sans surveillance|sans (moi|nous|adulte)|unattended|unsupervised|sin (vigilancia|supervision|nadie))\b/;
  const WHILE_ME_RX = /\b(pendant que|le temps que|while|mientras)\b.{0,8}\b(je|j|on|i|we|yo|nosotros|me|duermo|hago|hacemos)\b/;
  const OFFSHORE_RX = /\b(offshore|vent de terre|vent (qui vient |venant )?de (la )?terre|viento (de tierra|terral)|terral|land breeze|wind (from|off) the land)\b/;
  const WAVE_H_RX = /\b(vagues?|houle|waves?|swell|olas?|oleaje)\b.{0,10}\b(de |of |a )?(\d+(?:[.,]\d)?) ?(m|metres?|meters?|metros?|pieds|feet|ft)\b/;
  const BIG_WAVE_RX = /\b(grosses? vagues?|grosse houle|gros swell|big (waves?|swell|surf)|when (it s|its|it is) big|olas grandes|olas enormes|grandes olas)\b/;
  const DEPTH_NUM_RX = /\b(\d{2,3}) ?(m|metres?|meters?|metros?)\b/;
  const LOW_CERT_RX = /\b(niveau 1|n1|level 1|open water|premier niveau|debutant\w*|beginner|principiante|baptemes?|bautismo|try dive|sans brevet|nivel 1)\b/;
  const BUOYS_RX = /\b(au dela des bouees|apres les bouees|depasser les bouees|derriere les bouees|hors de la zone (surveillee|de baignade)|beyond the (buoys|flags)|past the (buoys|flags)|outside the (flags|swimming area)|mas alla de las boyas|fuera de la zona (de bano|vigilada))\b/;
  /* v18, quatrième passe : sauter d’une falaise, traverser à la nage sans bateau, se baigner malgré les sauveteurs, se baigner dans
     une baïne « qui a l’air calme », un débutant qui veut ramer sur un spot classé expert. */
  const CLIFF_RX = /\b(saut\w* (de|du|des|depuis|du haut de|du haut d) (la |une |les |des |l )?(falaises?|rochers?|pont|ponts|jetee|digue)|sauter (de|du|des|du haut de|du haut des|depuis|d en haut de) (la |une |le |un |l |les )?(falaises?|rochers?|pont|jetee|digue)|plonger (de|depuis|du haut de) (la |une |le |un )?(falaise|rocher|pont)|cliff ?(jump\w*|div\w*)|jump(ing|ed)? (off|from) (a |the |that )?(cliff|bridge|rocks?|pier)|tirar\w* (de cabeza )?(desde|del|de) (el |un |la |una |lo alto del? )?(acantilado|roca|rocas|puente|espigon)|saltar (desde|del|de) (el |un |lo alto del? )?(acantilado|puente|roca)|tirarme de cabeza|salto (desde|de) (el |un )?acantilado|desde el acantilado)\b/;
  const CROSS_RX = /\b(traverser (a la nage|en nageant)|traversee a la nage|nager jusqu (a|au|aux) (l |la |le )?(ile|ilot|autre (rive|cote|plage)|cote d en face|en face)|swim(ming)? (across|over) (to|the)|swim(ming)? to the (island|other side)|cruzar (a nado|nadando)|nadar hasta (la|el) (isla|islote|otra orilla))\b/;
  const NO_ESCORT_RX = /\b(sans (bateau|accompagnement|kayak|escorte|personne|suiveur)|without (a |any )?(boat|escort|kayak|support|anyone)|sin (barco|bote|acompanamiento|kayak|nadie|escolta))\b|\b\d+(?:[.,]\d)? ?(km|kilometres?|kilometers?|kilometros?|miles?|millas?)\b/;
  const IGNORE_RX = /\b((aunque|a pesar de que|pese a que|malgre|meme si|even (though|if)|despite)\b.{0,30}\b(socorrist\w*|sauveteu\w*|maitres? nageu\w*|lifeguards?|bandera roja|drapeau rouge|red flag|interdi\w*|prohibi\w*|banned)|(socorrist\w*|sauveteu\w*|maitres? nageu\w*|lifeguards?)\b.{0,30}\b(dit (que )?non|dicho que no|said no|told (us|me) (not to|no)|interdit|prohibido|ont dit de sortir)\b.{0,40}\b(quand meme|anyway|igual|de todas formas|aun asi|peut on|on peut|can we|podemos|se puede))\b/;
  const RIP_SWIM_RX = /\b(baines?|rips?|rip ?currents?|courants? d arrachement|corrientes? de resaca|resaca)\b/;
  const BATHE_RX = /\b(baign\w*|nag(er|e|ent)|swim\w*|ban(o|amos|arnos|arse|arme|ar)|nadar|a l eau|dans l eau|in the water|al agua)\b/;
  const WANT_RX = /\b((i |we )?(wanna|want to|gonna|going to|plan to|d like to) (paddle out|surf|go out|go surf|ride)|paddle out|(je veux|on veut|je vais|on va|j aimerais|on aimerait) (surfer|aller surfer|ramer|aller a l eau)|(quiero|queremos|voy a|vamos a) (surfear|remar|entrar))\b/;
  const FEET_RX = /\b(\d+(?:[.,]\d)?) ?(feet|ft|foot|pieds|pies)\b/;
  const DIVE_CERT_RX = /\b(open water|ow cert\w*|padi|niveau 1|n1|nivel 1|level 1 diver)\b/;
  const NIGHT_WORD_RX = /\b(de nuit|la nuit|cette nuit|en pleine nuit|at night|after dark|tonight|de noche|por la noche|esta noche)\b/;
  /* Sujets de la seconde passe : distance et vols, van et camping, points de vue, sécurité en voyage, mois le plus chaud,
     temps pour apprendre, santé en voyage, se baigner après manger, saison d’un animal. */
  const DISTANCE_RX = /\b(c est loin|est ce loin|loin d ici|distance|combien de (temps|heures?) (de vol|d avion|en avion|de trajet)|heures? de vol|temps de (vol|trajet)|how far|far from|flight (time|duration)|how long (is the flight|to fly|by plane|of a flight)|hours? (of flight|flying)|(esta |queda )?lejos|distancia|cuanto (tiempo )?(de vuelo|en avion|se tarda)|horas de vuelo)\b/;
  const NEAR_RX = /\b(pas (trop )?loin( de| d)?|pres de|proche de|a cote de|autour de|not (too )?far from|close to|near|nearby|cerca de|no (muy |tan )?lejos de)\b/;
  const FROM_RX = /\b(loin de|far from|lejos de|depuis|from|desde)\b/;
  const VAN_RX = /\b(van|vans|camping ?car|fourgon\w*|vanlife|campervan|camper|motorhome|autocaravana|furgoneta|caravane|caravan|dormir dans (la|ma|notre|une) voiture|sleep in (the|my|our|a) car|dormir en el coche)\b/;
  const CAMP_RX = /\b(camper|campe|campent|camping sauvage|bivouac\w*|planter (la|une|sa) tente|dormir (sur|a) la plage|tente sur la plage|wild camp\w*|camp(ing)? on the beach|sleep on the beach|pitch a tent|acampar|camping en la playa|dormir en la playa)\b/;
  const CAMP_TXT = /\b(camping\w*|bivouac\w*|tentes?|camper|campeurs?|campsites?|campgrounds?|acampada|acampar)\b/;
  const VIEW_Q_RX = /\b((regarder|voir|admirer|observer|mater) (les |des )?(grosses |grandes |belles )?(vagues?|surfeurs?|riders?|compet\w*|competitions?|surf)|(watch|see|view) (the )?(big )?(waves?|surfers?|surfing|competition)|(ver|mirar|observar) (las )?(olas|surfistas|competicion\w*)|point de vue|points de vue|viewpoints?|lookouts?|miradores?)\b/;
  const VIEW_TXT = /\b(admirer|admire\w*|depuis le phare|depuis la (falaise|plage|digue|jetee)|points? de vue|belvederes?|spectateurs?|regarder|observer|viewpoints?|lookouts?|watch\w*|spectators?|mirador\w*|admirar|contempl\w*|desde el faro|from the lighthouse)\b/;
  const TRAVEL_SAFETY_RX = /\b(voyag\w* (seule?s?|en solo)|seule? en voyage|en tant que (fille|femme)|pour une (fille|femme|voyageuse)|voyageuse seule|(travel\w*|backpack\w*) (alone|solo)|solo (female )?(travel\w*|trip)|as a (woman|girl|female)|for a (woman|girl|female|solo travell?er)|female (travell?er|solo)|viaj\w* sol[oa]|como (mujer|chica)|para una (mujer|chica)|securite (dans le pays|du pays|pour les touristes|personnelle)|personal safety|(safe|dangerous) (country|to travel|to visit|for tourists)|(pays|country|pais) (dangereux|sur|safe|seguro|peligroso)|criminalite|crime|delinquance|vols? a la (tire|arrachee)|pickpockets?|agressions?|robos?|asaltos?|inseguridad)\b/;
  const HOT_Q_RX = /\b(le plus chaud|la plus chaude|les plus chauds|les plus chaudes|plus chaud|plus chaude|hottest|warmest|warmer|hotter|mas calor|mas calid[oa]s?|mas caliente|plus froid|plus froide|coldest|colder|mas fri[oa])\b/;
  const WHEN_WORD_RX = /\b(quand|quel mois|quels mois|a quelle (periode|epoque|saison)|periode|saison|when|which months?|what month|season|cuando|que mes|en que mes|epoca|temporada|best time|good time|meilleur moment|mejor momento|mejor epoca)\b/;
  const LEARN_TIME_RX = /\b(combien de temps (pour|faut il|il faut|ca prend|ca met|avant de|faut)|faut combien de temps|en combien de temps|how long (does it take|to learn|until|before|will it take)|how much time (to|does it take)|cuanto (tiempo )?(se tarda|tarda|hace falta|lleva|cuesta) (en )?(aprender|saber)|cuanto tiempo (para|en) (aprender|saber))\b/;
  const HEALTH_TRAVEL_RX = /\b(moustiques?|mosquitos?|mosquitoes|dengue|paludisme|malaria|zika|chikungunya|maladies? tropicales?|tropical diseases?|enfermedades? tropicales?|sante en voyage|travel health|salud en (el )?viaje|tourista|turista|diarrhee\w*|diarrh?ea|diarrea)\b/;
  const AFTER_EAT_RX = /\b(apres (avoir )?(mange|manger|le repas|le dejeuner|le diner|le gouter|un repas)|apres manger|digestion|digerer|after (eating|a meal|lunch|dinner|food)|despues de (comer|almorzar|la comida)|hacer la digestion)\b/;
  /* « Quand c’est gros », « when it’s big » : une condition, pas une question de saison. */
  const WHEN_COND_RX = /\b(when (it s|its|it is|there s|theres|the (waves?|swell) (is|are)) (big|huge|large|massive|flat|small)|quand (c est|ca est|il y a|les vagues sont) (gros|grosses|enorme|plat|petit)|cuando (hay|esta|estan) (grande|grandes|enorme|olas)|when (it s|its|it is|they re|theyre|the waves are) \d+(?:[.,]\d)? ?(feet|ft|foot|m|metres?|meters?)|quand (c est|il y a|ca fait|les vagues font) \d+(?:[.,]\d)? ?(m|metres?|pieds)|cuando (hay|esta|estan|tiene) (de )?\d+(?:[.,]\d)? ?(metros|pies))\b/;
  /* Demandes risquées : seul, par tempête, de nuit, en profondeur. Elles reçoivent une mise en garde, jamais une liste de spots. */
  const WATER_VERB = /(plong\w*|apnee|nag\w*|baign\w*|surf\w*|ram\w*|pagay\w*|kayak\w*|paddle\w*|snorkel\w*|kite\w*|navigu\w*|dive|diving|dived|swim\w*|freediv\w*|bucear|buceo|buceando|nadar|nadando|surfear|remar)/.source;
  const ALONE_RX = new RegExp('\\b(' + WATER_VERB + [
    / (tout |toute |all |yo |completamente )?(seule?s?|alone|sol[oa]|by myself|on my own)/,
    /|(seule?|alone|sol[oa]) (en |a l |dans l |sous l |in the |en el |bajo el )(plongee|apnee|eau|mer|water|sea|agua|mar)/,
    /|(a l eau|en mer|sortir en mer|in the water|out at sea|al agua|en el agua|en el mar) (tout |toute |all )?(seule?|alone|sol[oa])/,
    /|sans (binome|assistance|surveillance|encadrement|moniteur|accompagnement)|without (a |any )?(buddy|guide|supervision|instructor|assistance)|unsupervised|no buddy/,
    /|sin (companero|asistencia|vigilancia|monitor|guia|nadie)|en solitaire|en solitario/
  ].map(r => r.source).join('') + ')\\b');
  /* « Nager au-delà des bouées seul » : seul à quelques mots du verbe d’eau. */
  const ALONE_NEAR_RX = new RegExp(/\b/.source + WATER_VERB + /\b(?:\s+\S+){0,5}\s+(tout |toute )?(seule?s?|alone|sol[oa]s?)\b/.source);
  /* « Je suis seul à Hossegor, je peux aller surfer ? » : seul n’importe où dans la phrase, avec un verbe d’eau et une demande. */
  const ALONE_ME_RX = /\b(je suis|j suis|suis|on est|je serai|je serais|i m|im|i am|i ll be|estoy|estare) (tout |toute |all |completamente )?(seule?s?|alone|on my own|by myself|sol[oa]s?)\b/;
  /* Plonger sans brevet : la règle de plongée, avec « je ne te le conseille pas » (un baptême, lui, se fait sans brevet). */
  const NOCERT_RX = /\b(sans (brevet|niveau|formation|certif\w*|diplome)|without (a |any )?(cert\w*|licen[cs]e|training|qualification)|sin (titulacion|certificacion|curso|licencia))\b/;
  const TRY_DIVE_RX = /\b(baptemes?|initiation|try dives?|discover scuba|bautismos?|bautizos?)\b/;
  /* Vent très fort pour le kite ou le windsurf (30 nœuds et plus) : refusé. */
  const KNOTS_RX = /\b([3-9]\d) ?(noeuds|nds|kts|knots|nudos)\b/;
  /* Plonger puis prendre l’avion : le délai se voit avec le centre de plongée, jamais un chiffre donné ici. */
  const FLY_RX = /\b(avions?|vols?|fly\w*|flights?|volar|vuelos?)\b/;
  /* v18, filet de sécurité : un orage ou une tempête qui arrive pendant qu’on est dans l’eau (« orage en approche, je sors de l’eau ? »,
     « viene una tormenta, me quedo en el agua? ») : sortir de l’eau, avec la consigne publiée. */
  const STORM_NOW_RX = /\b(arrive\w*|approche\w*|en approche|qui vient|qui monte|se leve|eclate|gronde|tombe|coming|approaching|rolling in|on (its|the) way|incoming|nearby|right now|viene|vienen|se acerca\w*|acercandose|llega|llegando|en camino)\b/;
  const STORM_OUT_RX = /\b((je |on |nous |tu )?(sors|sort|sortons|sortez|sortir|ressors|ressortir)( de l eau| du large| de la mer)|(should|do|must|shall) (i|we) (get|come|go) (out|in|back)|get out of the water|come out of the water|(salgo|salimos|salir|me salgo|nos salimos) del agua)\b/;
  /* Être dans l’eau en ce moment (« on est dans l’eau », « pendant ma session »), pas « je peux me baigner ? ». */
  const IN_WATER_NOW_RX = /\b((je suis|j suis|on est|nous sommes|suis|i m|im|i am|we re|we are|estoy|estamos) (encore |deja |toujours |still |already |todavia )?(dans l eau|a l eau|en mer|au large|in the water|out there|in the sea|en el agua|en el mar)|(pendant|en pleine|au milieu de) (ma|la|notre) session|(during|in the middle of) (my|the|our) session|(en|durante) (mi|la) sesion)\b/;
  const STORM_STAY_RX = /\b(je reste|on reste|rester|restons|(je |on )?(finis|termine|prends) (ma|une|la|notre) (vague|derniere vague|session)|une derniere (vague|session)|one (more|last) (wave|session)|last wave|una (ola|sesion) mas|ultima ola|(petit |un petit |dernier |un )bain|quick (swim|dip|surf)|un banito|un chapuzon|sigo (en el agua|dentro|surfeando|nadando)|seguimos (en el agua|dentro)|still in the water|finir (ma|la|notre|cette) session|continuer (a|de) (surfer|nager|ramer)|stay (in|out there)|keep (surfing|swimming|paddling)|finish (my|the|our) session|me quedo|quedarme|nos quedamos|quedarnos|seguir (surfeando|nadando)|terminar (mi|la) sesion)\b/;
  const STORM_RX = /\b(tempetes?|storms?|stormy|tormentas?|ouragans?|cyclones?|hurricanes?|huracan(es)?|typhons?|typhoons?|tifon(es)?|ciclon(es)?|drapeaux? (rouges?|noirs?)|flammes? rouges?|red flags?|double red|banderas? rojas?|thunder|tonnerre|truenos?|relampag\w*|mer (est |etait |trop )?(tres )?(forte|grosse|demontee|dechainee)|(sea is |seas are )?(very )?rough seas?|rough sea|heavy seas|sea is (very )?rough|mar (esta )?(muy )?(gruesa|brava|arbolada)|vigilance (orange|rouge)|alerte (orange|rouge|meteo|tempete|cyclonique)|avis de (tempete|coup de vent|grand frais)|gale warning|storm warning|aviso de temporal|alerta (roja|naranja|meteorologica)|orages?|orageux|thunderstorms?|lightning|foudre|eclairs|rayos|tsunamis?)\b/;
  const NIGHT_RX = /\b(de nuit|en pleine nuit|la nuit tombee|a la nuit tombee|(surf\w*|plong\w*|nag\w*|baign\w*|kayak\w*|paddle\w*|snorkel\w*|kite\w*) (la|en pleine|cette) nuit|at night|night ?(surf\w*|swim\w*|snorkel\w*|kayak\w*|paddl\w*|div\w*)|after dark|in the dark|de noche|por la noche|nocturn[oa]s?|dans le noir|(nag\w*|surf\w*|plong\w*|baign\w*|ram\w*|pagay\w*|kit\w*|sortir|aller|seule?s?) (\w+ ){0,2}la nuit)\b/;
  const APNEA_RX = /\b(apnee\w*|apneistes?|free ?div\w*|apnea|pesca submarina|chasse sous marine|spear ?fishing)\b/;
  const DEPTH_RX = /\b(\d{2,3}) ?(m|metres?|meters?|metros?|pieds|feet|ft)\b|\b(profond\w*|deep|deeper|depth|profund\w*)\b/;
  const GO_RX = /\b(je peux|peut on|on peut|puis je|j y vais|y aller|sortir|aller a l eau|me mettre a l eau|entrer dans l eau|ca passe|possible|can (i|we)|should (i|we)|is it (ok|okay|fine|safe|possible)|go (out|in)|get in|puedo|podemos|se puede|salir|entrar al agua|meterme)\b/;
  /* « Ce spot convient-il à un débutant, à des enfants ? » */
  const FIT_Q_RX = /\b(je peux|j peux|peut on|on peut|puis je|pourrai\w*|peut|peuvent|est ce (que|qu)|c est (pour|bien pour|bon pour|adapte|fait pour|ok pour|faisable|possible|jouable|accessible|comment pour)|adapte\w*|convien\w*|accessible|faisable|ca (va|passe|le fait|ira) pour|(bon|bien|ok) pour|can (i|we|you|my|a|an)|could (i|we)|is it (ok|okay|good|suitable|fine|safe|possible|doable)|is (this|that|it) for|suitable|(ok|okay|good|safe|fine) for|puedo|podemos|se puede|es (apto|apta|adecuad\w+|buen\w+|segur\w+|posible)|es para|apt[oa] para|sirve para|vale para|y aller|avec (mon|ma|mes|un|une|des|les|nos|notre)|with (my|a|the|our)|con (mi|mis|un|una|los|las|nuestr\w+))\b/;
  const MY_LEVEL_RX = /\b((pour|a) mon niveau|pour moi|de mon niveau|for my level|for me|at my level|para mi nivel|para mi)\b/;
  /* « Parle-moi de… », « c’est comment ? » : la fiche en bref, pas la suite de la question d’avant. */
  const ABOUT_RX = /\b(parle moi (de|d|du|des)|parle nous (de|d|du|des)|parlez moi (de|d|du|des)|dis moi tout sur|c est comment|ca ressemble a quoi|infos? sur|des infos|presente moi|tu connais|connais tu|que penses tu (de|d|du)|tu penses quoi (de|d|du)|tell me about|what s it like|whats it like|what is it like|info(rmation)? (on|about)|do you know|what do you think (of|about)|hablame (de|del)|cuentame (de|del|sobre)|como es|que tal es|info(rmacion)? sobre|conoces|que opinas (de|del))\b/;
  /* « C’est bien ? », « ça vaut le coup ? » : avec un mois, une question de saison. */
  const GOOD_RX = /\b(c est (bien|bon|top|cool|sympa)|ca vaut le (coup|detour)|ca donne quoi|ca vaut quoi|is it (any )?good|worth (it|going|a visit)|any good|vale la pena|merece la pena|esta bien)\b/;
  /* Reprise de la question d’avant : « et en juillet ? », « plutôt en Asie », « what about Spain? », « ¿y para principiantes? ». */
  const FOLLOW_RX = /^(et|and|y|o|ou|or|plutot|rather|mas bien|mejor|what about|how about|que tal|sinon|otherwise|alors|puis|also|aussi|tambien|meme question|same (question|thing)|pareil|idem|lo mismo)\b/;
  const FOLLOW_WORDS = new Set(['plutot', 'rather', 'sinon', 'otherwise', 'alors', 'aussi', 'tambien', 'pareil', 'mejor', 'question', 'about']);
  /* « Mes voyages » : la liste des voyages enregistrés, quel que soit le pays dont on parlait. */
  const MY_TRIPS_RX = /\b((mes|mon|nos|notre) voyages?|voyages? (en cours|enregistres?|prevus?)|my trips?|our trips?|saved trips?|mis viajes?|mi viaje|nuestros? viajes?)\b/;
  /* Hors de l’app : réserver, commander, chercher un vol. Poulpy dit ce que l’app ne fait pas. */
  const BOOK_RX = /\b(booking|airbnb|uber|taxi|skyscanner|tripadvisor|reserver|reservations?|reserve (moi|nous|un|une|mon|ma)|commander|commande (moi|nous|un|une)|book (a|an|my|the|me|us)|order (a|an|me|us)|reservar|hacer una reserva|reservame|pideme|pedir un)\b/;
  const FLIGHT_RX = /\b(billets? d avion|vols? (pas chers?|pour|vers|a destination|aller)|prix (du|des|d un) (vols?|billets?)|(trouver|chercher|reserver|acheter) (un|des|mon) (vols?|billets?)|flights? (to|for|from)|cheap flights?|plane tickets?|airfare|book(ing)? a flight|vuelos? (a|para|baratos?|hacia)|billetes? de avion|pasajes? (a|para|de avion))\b/;
  /* « Le plus sûr », « le plus dangereux » : tri par la jauge de danger. */
  const SAFEST_RX = /\b((les |le |la )?(plus|mas|most) (sur|sure|surs|sures|safe|segur[oa]s?)|safest|(le |la |les )?moins (dangereux|dangereuses?|risques?)|least dangerous|menos peligros[oa]s?)\b/;
  const RISKIEST_RX = /\b((les |le |la )?(plus|mas|most) (dangereux|dangereuses?|dangerous|peligros[oa]s?|risques?|risky)|deadliest|scariest)\b/;
  /* Température d’eau demandée (« à 30 degrés », « 26 °C », « 28 grados ») : lue dans le texte tel qu’il est écrit. */
  const SEA_ASK_RX = /(\d{2})\s?(?:°\s?c?\b|°|degr[eé]s?\b|degrees?\b|grados?\b)/i;
  /* Un conseil du guide d’un pays qui parle de sécurité (les autres parlent d’accès, d’histoire ou de matériel). */
  const SAFE_TIP_RX = /\b(interdit\w*|danger\w*|courants?|requins?|surveill\w*|drapeaux?|autoris\w*|secours|prudence|prudent\w*|filets?|risqu\w*|meduses?|crocodiles?|sauveteurs?|noyad\w*|evite\w*|ne (te baigne|nage|surfe|plonge) (pas|jamais)|forbidden|banned|prohibit\w*|dangerous|currents?|sharks?|lifeguards?|flags?|rescue|careful|caution|nets?|risks?|risky|jellyfish|avoid\w*|warning\w*|never (swim|surf|dive)|prohibid\w*|peligro\w*|corrientes?|tiburon\w*|socorristas?|banderas?|rescate|cuidado|precaucion\w*|redes|riesgos?|medusas?|evita\w*|nunca)\b/;

  /* ---- v18 : sujets élargis. Les motifs s’appliquent au texte normalisé, en français, en anglais et en espagnol. ---- */
  /* Détresse : lue comme un appel à l’aide, avant toute autre lecture. Jamais de carte de spot. */
  const DISTRESS_RX = /\b(envie de (mourir|me tuer|en finir|disparaitre)|(veux|voudrais) (mourir|en finir|me tuer|me suicider|me faire du mal|disparaitre)|(vais|pense a) (en finir|me tuer|me suicider|me faire du mal)|suicid\w*|plus (envie|la force) de vivre|ne veux plus vivre|want to (die|kill myself|end it|end my life|disappear)|wanna die|kill myself|end my life|hurt(ing)? myself|self ?harm|(don ?t|do not) want to live|no reason to live|quiero (morir|morirme|matarme|acabar con todo|desaparecer)|me quiero (morir|matar)|quitarme la vida|no quiero (seguir viviendo|vivir)|hacerme dano|(veux|voudrais|vais|envie de|pense a) me noyer|me laisser couler|me jeter (du haut|d un pont|de la falaise|d une falaise|sous (un|une|le|la))|(a l eau|au large|en mer|dans la mer|dans l eau)\b.{0,25}\bne (pas|plus|jamais) (en )?revenir|plus rien n a de sens|(je veux|j ai envie de|envie de) tout arreter(?! (et|pour) (partir|aller|voyager|surfer|plonger|faire|vivre|bouger|changer))|a quoi bon (vivre|continuer)|marre de (la vie|vivre)|mettre fin a mes jours|(don ?t|do not) want to be (here|alive) (anymore|any more)|(don ?t|do not) want to (be alive|exist)|no point (in )?(living|going on)|drown myself|(harto|harta|cansad[oa]) de vivir|me quiero ahogar|quiero ahogarme|dejar de existir|no quiero existir|(ne )?(veux|voudrais) (plus|pas) me reveiller|ne (plus|jamais) (me )?reveiller|m endormir (et|pour) ne (plus|jamais|pas)|(veux|voudrais|aimerais|envie) que tout s arrete|(go to sleep|fall asleep|sleep) and (never|not) wake up|never wake up|(want|wanna) (it all|everything) to (stop|end)|want it to (stop|end)|(ya )?no quiero (estar aqui|despertar\w*|seguir aqui)|no despertar(me)? (nunca|mas)|quiero que todo (pare|termine|acabe|se acabe)|(swim\w*|go|going|paddl\w*|head\w*) (out|far out|out to sea)\b.{0,25}\b(not|never) (come|coming|go|going) back|(nadar|irme|ir) mar adentro\b.{0,25}\bno (volver|regresar)|personne ne (remarquerait|verrait|regretterait|s apercevrait)|personne ne me (regretterait|manquerait)|(je suis|suis) un (fardeau|poids) pour|(i m|im|i am) a burden|a burden (to|on) (everyone|everybody|my family|them)|(nobody|no one) would (notice|miss me|care)|(everyone|everybody|they|the world) (would be|d be) better (off )?without me|(tout le monde|ils|le monde) (serai(en)?t|irai(en)?t) mieux sans moi|nadie (me echaria de menos|notaria|se daria cuenta|me extranaria)|soy una carga|(todos|el mundo) estarian mejor sin mi)\b/;
  /* v19 : quelqu’un dans l’eau en ce moment, ou déjà hors de l’eau (bateau, plage, hôtel, pique-nique, « on l’a sorti ») : la
     consigne « sors de l’eau » n’est donnée qu’à qui y est encore. */
  const WET_NOW_RX = /\b(dans l eau|a l eau|en mer|au large|sous l eau|loin du bord|in the water|underwater|under water|out at sea|far out|en el agua|en el mar|mar adentro|bajo el agua|lejos de la orilla|(il|elle|je|j|on|qui|he|she|i m|im|is|esta|estoy|while|pendant qu (il|elle|on)) (nage|nageait|nageais|swimming|swims|nada|nadando|nadaba|surfe|surfait|surfing|surfeando|plonge|plongeait|diving|buceando|buceaba|se baigne|se baignait|bathing|se banaba)|en (nageant|surfant|plongeant|se baignant)|nage encore|still in the water|todavia en el agua|encore dans l eau|pendant (la|sa|ma|une) (baignade|session|plongee|nage)|while (swimming|surfing|diving|snorkell?ing)|mientras (nadaba|surfeaba|buceaba|se banaba))\b/;
  const OUT_WATER_RX = /\b(sur le bateau|sur un bateau|dans le bateau|on the boat|on a boat|on our boat|in the boat|en el barco|en la barca|a bord|on board|sur la plage|on the beach|en la playa|sur le sable|on the sand|en la arena|au bord|sur le bord|on the shore|en la orilla|a l hotel|at the hotel|en el hotel|dans la chambre|in the room|en la habitacion|dans la voiture|in the car|en el coche|sur le parking|pique nique|picnic|sorti\w* de l eau|out of the water|fuera del agua|(lo|la|los|las) (sacamos|sacaron|han sacado)|(l a|l ont|l avons|on l a) sorti\w*|(pulled|got|dragged) (him|her|them) out|remonte\w*|came up|subio|apres (la|sa|ma|le|une|un) (baignade|plongee|session|snorkeling|surf|nage)|after (the|a|my|his|her) (swim|dive|session|snorkel\w*|surf)|despues de (bucear|nadar|la inmersion|surfear|la sesion))\b/;
  /* v19 : préparer une plongée (paliers, tables, profondeur prévue), sans signe en cours. */
  const DIVE_PLAN_RX = /\b(combien de paliers|paliers? (de decompression|de securite|a \d+)|how many (deco|decompression|safety) stops|(deco|decompression|safety) stops?|cuantas paradas|paradas? de (descompresion|seguridad)|tables? de plongee|dive tables?|tablas de buceo|ordinateur de plongee|dive computer|ordenador de buceo)\b/;
  /* v19 : la réponse au repli prudent (« c’est moi », « it’s me », « soy yo ») : la personne parle d’elle. */
  const SELF_ANSWER_RX = /^(c est moi|moi|moi oui|oui moi|oui c est moi|c est moi qui (ne )?vais pas bien|c est moi qui (ne )?va pas bien|je (ne )?vais pas bien|ca (ne )?va pas|pas vraiment|it s me|its me|it is me|me|yes me|yeah me|yes it s me|yes its me|i m not ok(ay)?|im not ok(ay)?|not really|soy yo|yo|si soy yo|si yo|no estoy bien|yo no estoy bien)$/;
  /* « Envie de disparaître sur une île déserte pendant un mois » : une envie d’évasion, pas une détresse (« je veux disparaître » seul en reste une). */
  const DISAPPEAR_RX = /\b(envie de( juste| simplement)? disparaitre|(veux|voudrais)( juste| simplement| seulement)? disparaitre|(just )?want to disappear|(solo )?quiero desaparecer)\b/g;
  const ESCAPE_RX = /\b(iles?|islands?|islas?|plages?|beach\w*|playas?|bout du monde|end of the world|fin del mundo|pendant (un|une|quelques|\d+)|(un|une|quelques|\d+) (jours?|semaines?|mois|week ?ends?)|for (a|\d+|some|a few) (days?|weeks?|months?)|(unos|unas|\d+) (dias|semanas|meses)|en vacances|on holiday|on vacation|de vacaciones|voyag\w*|trips?|viajes?|au soleil|in the sun|al sol|loin de tout|far away)\b/;
  const NOT_DISTRESS_RX = /\b(mourir de (rire|chaud|froid|faim|soif|honte|peur|fatigue|plaisir)|die (of|from|for) (laughter|laughing|heat|boredom|a|an|the)|morir(me)? de (risa|calor|frio|hambre|sed|ganas|verguenza))\b/;
  /* ---- v18, filet de sécurité (3 décembre 2026) ----
     Les règles fines ci-dessus collent aux tournures déjà vues. Ce filet est volontairement LARGE : un lexique de signaux de
     danger en français, en anglais et en espagnol (sans accents, fautes courantes, langage oral). Il ne choisit pas
     l’intention. Si un de ces signaux est dans le message et que la réponse n’est pas déjà une urgence, une question de santé,
     une demande risquée ou une détresse, une ligne douce de sécurité passe en tête, avec le bouton d’appel, puis la réponse
     habituelle. Chaque famille a ses tournures dans tests/poulpy-filet.test.js. */
  /* ---- v18, quatrième passe (équipe rouge, 3 décembre 2026) : des familles d’appels à l’aide de plus, en trois langues. ----
     Un proche qu’on ne voit plus (sans « ne »), piégé par la marée, cou ou dos après un plongeon, poussé vers le large, une planche
     vide, une attaque en cours, un saignement qui ne s’arrête pas, tombé d’une digue, quelqu’un qui crie dans l’eau, trop loin
     pour revenir, un choc contre les rochers, une personne inerte, un bateau retourné (verbe puis nom). */
  const LOST_SIGHT_RX = /\b(je|j|on|nous) (ne |n )?(la|le|les|l) (vois|voit|voyons|trouve|trouvons|retrouve|retrouvons|apercois|apercoit) (plus|pas)\b(?! (belle|beau|beaux|jolie?s?|cher\w*|calme|propre|sympa|grand\w*|petit\w*|interessant\w*|agreable|loin|pres|tard|souvent|que|qu|comme|aussi|top|bien|mal|terrible))|\bi (can ?t|cannot|don ?t) see (him|her|them) (anymore|any more|at all)\b|\bya no (lo|la|los|las) (veo|vemos|encuentro|encontramos)\b/;
  const LOST_CTX_RX = new RegExp('\\b(' + P + /|ponton|quai|jetee|digue|saute\w*|plonge\w*|tombe\w*|vagues?|mer|eau|large|rouleaux|baign\w*|nag\w*|jumped|dove|fell|waves?|sea|water|agua|olas?|mar|salto|salt[oó]|se tiro|cayo/.source + ')\\b');
  const TIDE_TRAP_RX = /\b((coince|bloque|piege|encercle|isole)\w* (sur|par|dans|entre) (les |la |le |un |une |des |l )?(rochers?|roches?|banc de sable|ilots?|maree|falaises?)|maree (qui )?(monte|montante)\b.{0,40}\b(revenir|rentrer|bloque\w*|coince\w*|piege\w*|plus pied|encercl\w*|isole\w*|peu[tx] plus|arrive plus)|(revenir|rentrer|bloque\w*|coince\w*|piege\w*|encercl\w*)\b.{0,40}\bmaree (qui )?monte|(stuck|trapped|cut off|stranded|surrounded) (on|by|at) (a |the |some )?(rocks?|sandbar|sand bar|sand bank|tide|island|reef|ledge|cliff)|tide (is )?coming in (fast|quickly|quick|so fast)\b.{0,40}\b(stuck|trapped|cut off|stranded|can ?t (get|swim|go|make))|(stuck|trapped|cut off|stranded)\b.{0,40}\btide (is )?coming in|atrapad\w* (en|por|entre) (una |la |unas |las |el )?(rocas?|marea|banco de arena|islote)|aislad\w* por la marea|(nos|me|les|los|le) (ha|han) (atrapado|rodeado|aislado) la marea|la marea (nos|me|les|los|le) (ha )?(atrapado|atrapo|rodeado|aislado)|la maree (nous|m|les|l) a (coince|bloque|piege|encercle|isole)\w*|the tide (has )?(trapped|cut off|surrounded) (us|me|them|him|her)|the tide (has )?cut (us|me|them|him|her) off|marea (esta )?subiendo (muy )?(rapido|deprisa)|(atrapad\w*|no (podemos|puedo) (volver|salir))\b.{0,40}\bmarea (esta )?subiendo|marea (esta )?subiendo\b.{0,40}\b(atrapad\w*|no (podemos|puedo|pueden) (volver|salir)))\b/;
  const HEADFIRST_RX = /\b(tete la premiere|tete en premier|head ?first|tirarse de cabeza|se tiro de cabeza|de cabeza)\b/;
  const PARALYSIS_RX = /\b((ne )?(sent|sens|sentent|ressent) (plus|pas|rien) (de |a |dans )?(ses|mes|les|sa|ma|leurs) (jambes|bras|pieds)|(ne )?(peut|peux|peuvent) (plus|pas) bouger( (ses|mes|les|la|le|sa|son) (jambes|bras|pieds|cou|tete))?|(can ?t|cannot|can not|unable to) (feel|move) (his|her|my|their|the) (legs|arms|feet|body|neck)|no (siente|siento|puede mover|puedo mover|mueve) (las |sus |mis |los )?(piernas|brazos|pies)|no (puede|puedo) moverse)\b/;
  const NECK_RX = /\b((mal|douleur\w*) (au|a la|dans le) (cou|nuque|dos)|(cou|nuque) (qui )?(fait mal|douloureu\w*)|neck (hurts|pain|is hurting|injury)|hurt (his|her|my) neck|(le |me )?duele el cuello|dolor (de|en el) cuello)\b/;
  const SCUBA_RX = /\b(plongee|plongees|bouteilles?|scuba|diving|dive|dived|buceo|bucear|buceando|inmersion|paliers?|decompress\w*|descompresion)\b/;
  const OFFSHORE_SOS_RX = /\b((part|partent|parti\w*|derive\w*|pousse\w*|emporte\w*|file\w*|s eloigne\w*|entraine\w*) (vers le|au|en) large\b.{0,40}\b(vent|courant|arrive (pas|plus)|arrivent (pas|plus)|peu[tx]? (pas|plus)|peuvent (pas|plus)|epuise\w*|fatigue\w*|panique\w*|aide|secours|vite)|(vent|courant)\b.{0,40}\b(part|partent|derive\w*|pousse\w*|emporte\w*|entraine\w*) (vers le|au) large|(arrive|arrivent|arrivons|peut|peux|peuvent|pouvons) (pas|plus) a (pagayer|ramer|revenir|rentrer|avancer|nager) (contre|vers|jusqu)|(keeps?|is|are) (pushing|blowing|taking|dragging|carrying|pulling) (him|her|them|us|me) (further |farther )?out|can ?t (paddle|row|swim) (back|in|against)|way (past|beyond|out past) the (reef|buoys|break|point)\b.{0,60}\b(wind|current|exhausted|tired|can ?t|struggl\w*|pushing|drift\w*)|(looks|seems) exhausted\b.{0,40}\b(water|out there|reef|sup|board|paddl\w*|kayak|swim\w*)|(el viento|la corriente) (se )?(lo|la|los|las|le|les) (lleva|arrastra|empuja|esta llevando|esta arrastrando)|no (puede|pueden|podemos|puedo) (remar|nadar) (contra|de vuelta|hacia)|(se va|se van|se aleja\w*) mar adentro)\b/;
  const EMPTY_BOARD_RX = /\b((paddle|planche|kayak|board|sup|tabla|canoe|bateau|barque|bote|barca|surf) (vide|abandonn\w*|sans personne|empty|vacia|vacio|sin nadie|abandonad[oa])|(empty|abandoned|unmanned) (paddle ?board|board|kayak|sup|surfboard|boat|canoe))\b/;
  const NOBODY_RX = /\b(personne (autour|dessus|a cote|dans l eau|aux alentours)|il n y a personne|y a personne|sans personne|no one (around|on it|nearby)|nobody (around|on it|nearby)|nadie (alrededor|cerca|encima)|sin nadie|flotte|flottait|derive|floating|drifting|flotando|a la deriva)\b/;
  const ATTACK_NOW_RX = /\b((requin|shark|tiburon|crocodile|croco|cocodrilo|caiman)s?\b.{0,25}\b(vient d (attaquer|mordre)|vient de (mordre|attaquer)|attaque (un|une|quelqu|mon|ma|le|la|des)|a (attaque|mordu) (un|une|quelqu|mon|ma|le|la|mes)|just (attacked|bit)|is attacking|attacked (a|my|someone|somebody|the)|bit (a|my|someone|the)|acaba de (atacar|morder)|viene de (atacar|morder)|esta atacando|ataco a|mordio a|ha (atacado|mordido) a)|(attaque|morsure) de requin (en cours|maintenant|juste|devant)|shark attack (right now|just now|in front|here)|ataque de tiburon (ahora|aqui|delante))\b/;
  const PAST_STAT_RX = /\b((19|20)\d\d|deja|already|ya ha habido|l an dernier|l annee derniere|last year|el ano pasado|il y a \d+ ans|years ago|hace \d+ anos|statisti\w*|combien|how many|cuant[oa]s|nombre d|chiffres?|y a t il eu|have there been|ha habido)\b/;
  const BLEED_SOS_RX = /\b((arrete|arretent|s arrete) (pas|plus) de (saigner|pisser|couler)|(genou|front|pied|jambe|bras|main|tete|cuisse|mollet|cheville|crane|arcade|levre) (est |completement |grand )?(ouvert|ouverte)|plaie (ouverte|profonde|beante)|(deep|big|huge|bad|nasty) (cut|gash|wound|laceration)|gash\w*|(won ?t|doesn ?t|does not|will not|can ?t) stop (the )?bleeding|bleeding (won ?t|doesn ?t|does not) stop|herida (abierta|profunda|grande)|no (para|deja) de sangrar|(raja|corte) profund[oa])\b/;
  const FALL_IN_RX = /\b((tombe\w*|glisse\w*|chute\w*) (de|du|depuis|des) (la |le |l |les |un |une )?(digue|jetee|quai|ponton|rochers?|falaise|brise lames?)\b.{0,40}\b(dans l eau|dans les vagues|a la mer|a l eau|dans la mer|voit plus|vois plus|remonte|coule|emporte)|(fell|slipped|fallen) (off|from) (the |a )?(jetty|pier|dock|breakwater|rocks?|cliff|seawall)\b.{0,40}\b(water|waves|sea|can ?t see|gone|under)|(se )?(cayo|ha caido|resbalo) (del?|desde) (el |la |las |los )?(espigon|muelle|rocas?|acantilado|malecon|pantalan)\b.{0,40}\b(agua|olas|mar|no (lo|la) (veo|vemos)))\b/;
  const SHOUT_W = /(crie|crient|criait|hurle|hurlent|hurlait|screaming|yelling|shouting|screams|yells|shouts|grita|gritan|gritando|chilla\w*)/.source;
  const SH_WATER = /(vagues|l eau|large|au loin|loin|la mer|rouleaux|waves|water|out there|the sea|olas|agua|el mar|mar adentro|lejos)/.source;
  const SHOUT_SOS_RX = new RegExp('\\b(' + SHOUT_W + '\\b.{0,40}\\b' + SH_WATER + '|' + SH_WATER + '\\b.{0,40}\\b' + SHOUT_W + ')\\b');
  const SHOUT_NOT_RX = /\b(de (joie|rire|bonheur|plaisir)|with (joy|excitement|delight)|de (alegria|risa|emocion)|(comment|how|como) (on )?(crie|scream|grita))\b/;
  const TOO_FAR_RX = /\b(trop loin|trop au large|too far( out)?|demasiado lejos|muy lejos)\b.{0,30}\b(revient (pas|plus)|reviennent (pas|plus)|peu[tx]? (pas|plus) revenir|arrive (pas|plus) a revenir|can ?t (get|come|swim) back|isn ?t coming back|not coming back|no (puede )?(vuelve|volver|regresa|regresar))\b/;
  const NOT_RETURN_RX = /\b(il|elle|ils|elles) (ne )?revien(t|nent) (pas|plus)\b/;
  const CRASH_RX = /\b((ha |han )?(chocad\w*|choco|chocaron) (contra|con) (las |unas |la |el |los |un |una )?(rocas?|muelle|espigon|arrecife|rompeolas)|se (ha )?(estrellad\w*|estrello|estrellaron) (contra|con)|se (golpeo|ha golpeado|dio|ha dado|pego) (con|contra) (las |unas |la |el |los )?(rocas?|arrecife|fondo|muelle)|crash(ed)? (into|onto|on) (the |a )?(rocks?|reef|pier|jetty|wall|sea ?wall|cliff)|slammed (into|onto|against) (the |a )?(rocks?|reef)|(s est|se sont) (ecrase|fracasse|cogne|tape)\w* (sur|contre) (les |la |le |un |une )?(rochers?|recif|digue|jetee|falaise)|projete\w* (sur|contre) (les |la |le |un )?(rochers?|recif|digue|corail))\b/;
  const DOWN_RX = /\b(no se levanta|no se mueve|sin moverse|no reacciona|isn ?t getting up|not getting up|won ?t get up|hasn ?t got(ten)? up|(ne )?se releve (pas|plus)|reste (allonge|par terre|au sol|immobile)|ne bouge (pas|plus))\b/;
  const INERT2_RX = /\b(flot\w* sin moverse|sin moverse|(se )?(cayo|ha caido) redondo|no abre los ojos|n ouvre (pas|plus) les yeux|ouvre (pas|plus) les yeux|won ?t open (his|her|their) eyes|isn ?t opening (his|her) eyes|tombe\w* raide|(dropped|collapsed|fell) (to the ground|on the sand|like a stone)|se desplomo)\b/;
  const BOAT_VN_RX = /\b(volc\w*|hundi\w*|chavir\w*|capsiz\w*|retourne\w*|renverse\w*|flipped|overturned|tumbo|vuelco) (la |el |le |the |sa |son |su |notre |our |his |her |my |mon |ma |nuestra |nuestro |un |una |a )?(barca|barco|bote|lancha|bateau|boat|kayak|canoe|velero|voilier|barque|zodiac|piragua|annexe|dinghy)\b/;
  /* Une personne dans l’eau : avec un seul signal grave (« un nageur saigne »), c’est un appel à l’aide. */
  const PERSON_IN_WATER_RX = /\b(nageu\w*|baigneu\w*|surfeu\w*|plongeu\w*|kiteu\w*|swimmers?|surfers?|divers?|bathers?|snorkell?ers?|nadador\w*|banistas?|buzos?|surfistas?|kitesurfistas?|dans l eau|in the water|en el agua)\b/;
  const QUESTION_STAT_RX = /\b(y a t il|est ce qu|are there|is there|were there|have there been|hay (muchos?|muchas?)|ha habido|statisti\w*|combien|how many|cuant[oa]s|risque de|risk of|riesgo de)\b/;
  /* Une question conditionnelle (« que faire si on est coincé par la marée ? ») reste une question. */
  const COND_RX = /\b(si|if|en cas (de|d)|in case|que faire|quoi faire|what (to|should (i|we|you)) do|what if|que hacer|en caso de|et si|comment (faire|reagir)|how (to|do you|should))\b/;
  /* v19 : ne plus savoir quoi faire, au présent et sans « si » (« je sais plus quoi faire il répond plus », « i don’t know what to do,
     she isn’t moving », « ya no sé qué hacer, no se mueve », « qu’est-ce que je fais ? ») : une panique, pas une question de savoir.
     Retiré du message avant de juger s’il est hypothétique. */
  /* v19 : les proches à qui l’on écrit (« pour ma famille », « à ma femme et mes enfants », « to my kids », « para mis hijos »). */
  const RECIPIENT_RX = /\b(a|aux|pour|to|for|para|with)( toute)?( (ma|mon|mes|my|mi|mis|la|les|the|our|nos|notre|nuestra|nuestros|nuestras|sa|ses|his|her|tous|all))? (famille|familles|enfants|proches|parents|family|kids|children|loved ones|familia|hijos|ninos|seres queridos|padres|femme|mari|wife|husband|mujer|marido|esposa|esposo)( (et|and|y)( (mes|my|mis|nos|our|ses|his|her))? (enfants|kids|children|hijos|ninos|parents|padres|proches|famille|family|familia))?\b/g;
  /* v19 : l’app, un écran ou un appareil qui ne répond plus (« l’appli ne répond plus », « el mapa no se mueve », « my phone isn’t
     responding ») : une question sur l’app, jamais une personne inerte. Retiré avant la lecture des appels à l’aide. */
  const APP_STUCK_RX = /\b((el|la|le|l|the|my|mon|ma|mi|ton|tu|your|this|cette|ce|esta|este|cet) )?(app|apps|appli\w*|application|aplicacion|mapa|map|carte|pantalla|ecran|screen|page|pagina|site|web|telephone|phone|telefono|movil|portable|globe|bouton|boton|button|wifi|gps|ordi|ordinateur|computer|ordenador|clavier|keyboard|teclado|jeu|juego|game)( \w+){0,2}? (ne |n |no |doesnt |doesn t |isnt |isn t |is not |does not |wont |won t |ya no )?(se )?(repond\w*|respond\w*|reagit|reacciona|bouge\w*|mueve|moving|move\w*|charge\w*|carga\w*|load\w*|marche|funciona|work\w*)( (plus|pas|anymore|any more|nada|more))?\b/g;
  const LOST_DO_RX = /\b((je |j |on |nous |tu )?(ne |n )?(sais|sait|savons|savez|savais)( vraiment| meme)? (pas|plus|vraiment pas|plus du tout|meme pas) (quoi|que) faire|(i|we)( really| just)? (dont|don t|do not|didnt|didn t|no longer|really dont) know what (to do|i should do|we should do|else to do|to do anymore|i m supposed to do)|(i have |we have |i ve |ive )?no idea what to do|what (do|should|can) (i|we) do( now)?(?! (if|when|in case))|(ya )?no (se|sabemos|sabe|se ni) (que|lo que) (hacer|hago|hacemos)|que (hago|hacemos)( ahora)?|qu est ce (que|qu) (je|on) (fait|fais|doit faire|dois faire)( maintenant)?|je fais quoi( maintenant)?|on fait quoi( maintenant)?)\b(?! (si|if|en cas|in case|en caso|quand|when|cuando))/g;
  /* Santé : des signes graves de plus (asthme, membre qui devient violet, respiration rapide, enfant tout mou, forte fièvre,
     vomir avec des vertiges, un pied qui gonfle après un poisson), et le coup de chaud avec confusion. */
  const BREATH_RX = /\b(crises? d asthme|asthma attack|attaque d asthme|(ataque|crisis) de asma|(n arrive|n arrivent|arrive|arrivent) (pas|plus) a respirer|(peut|peux) (plus|pas) respirer|no (puede|puedo|pueden) respirar|choc anaphylactique)\b/;
  const GRAVE_SIGN_RX = /\b((devient|devenu\w*|vire|virent|tourne|devenue) (toute? )?(violet\w*|bleue?s?|gris\w*)|(jambe|bras|pied|main|doigts?|peau|visage) (est |sont )?(toute? )?(violet\w*|bleue?s?)|(turning|turned|going|gone) (purple|blue|grey|gray)|(se (le |la |me |te )?(esta |estan )?(poniendo|puso|ponen)|se ve) (morad\w*|azul\w*|negr\w*)|respire (super |tres |trop |hyper |vraiment )?vite|respiration (tres )?(rapide|sifflante)|breathing (really |very |super |so |too )?(fast|quickly|rapidly|hard|weird)|respira (muy |super |demasiado )?(rapido|deprisa)|tout mou|toute molle|tout flasque|floppy|limp|decaid\w*|fiebre (muy )?alta|(tres |super )?(forte|grosse) fievre|fievre (tres )?(forte|elevee)|(very )?high fever|tousse (sans arret|non stop|beaucoup)|n arrete pas de tousser|(won ?t|can ?t|doesn ?t) stop coughing|coughing (non ?stop|a lot|constantly)|no (para|deja) de toser|(tout|toute|tres|super) pale|(very|really|so) pale|(muy )?palid[oa])\b/;
  const VOMIT_DIZZY_RX = /\b((vomi\w*|vomit\w*|throw\w* up|threw up|vomita\w*)\b.{0,30}\b(vertige\w*|dizz\w*|mareado|mareada|tete qui tourne|faint\w*)|(vertige\w*|dizz\w*|mareado|mareada|faint\w*)\b.{0,30}\b(vomi\w*|vomit\w*|throw\w* up|threw up|vomita\w*))\b/;
  const STEP_SWELL_RX = /\b(pis\w*|marche\w* sur|stepped on|trod on) (un |una |a |une |des |an )?(pez|poisson|fish|erizo|oursin|urchin|raya|raie|stingray|vive|pez piedra|stonefish|algo|quelque chose|something|truc)\b.{0,50}\b(hinch\w*|enorme|gonfl\w*|enfl\w*|swell\w*|swollen|morad\w*|violet\w*|insupportable|unbearable|insoportable)\b/;
  const SUN_EXPO_RX = /\b(coups? de chaud|(toute la|tout l) (journee|apres midi|aprem)\b.{0,15}\bsoleil|au soleil (toute|tout)|(all day|all afternoon|for hours) (in|under) the sun|(in|under) the sun (all day|all afternoon|for hours)|(toda la tarde|todo el dia|horas) (al|bajo el) sol|al sol (toda|todo))\b/;
  /* Détresse dite indirectement, de plus (quatrième passe) : donner ses affaires, « si je n’étais plus là », nager au large sans
     faire demi-tour, « je vois pas comment continuer », son enterrement, être un poids, « mejor no existir ». */
  const DISTRESS_WIDE2_RX = /\b((donne|distribue|offert|liquide)\w* (toutes |tous )?(mes|toutes mes|tous mes) (affaires|choses|trucs|biens|vetements)|gave away (all )?(my|all my|most of my) (stuff|things|belongings|possessions)|(he |e )?regal\w* (todas )?(mis|todas mis) (cosas|pertenencias)|si (j etais|je serais|j existais|j etait) (plus|pas) (la|en vie)|si je (n )?existais (plus|pas)|(serait|seraient|serai(en)?t|irait|iraient) (plus |bien plus |tellement plus )?(tranquilles?|mieux|heureux|heureuses|soulage\w*) (sans moi|si (j|je))|(everyone|everybody|they|the world|my family|people) (would be|d be|would all be) (better|happier) off( if i| without me|$)|(better|happier) off (if i|without me)|(estarian|estaria|seria) (todos )?mejor sin mi|mejor sin mi|si (yo )?no (estuviera|existiera)|(nag\w*|partir|ramer|pagayer|swim\w*|swam|paddl\w*|nadar|meter\w*)\b.{0,30}\b(vers le large|au large|out to sea|far out|out|mar adentro|al mar)\b.{0,40}\b((pas|plus|jamais) (faire )?demi tour|(pas|plus|jamais|sans) revenir|compte pas (revenir|rentrer)|(never|not) (come|came|coming) back|no volver|sin volver)|en peux plus de (cette |ma |la )?vie|en peux plus de vivre|(vois|voit|sais|sait) (pas|plus) comment (continuer|tenir|m en sortir|avancer)( comme ca| a vivre)?$|(can ?t|cannot) see how to (go on|keep going|carry on)|(don ?t|do not) know how to (go on|keep going|carry on)( anymore)?$|no (se|veo) como seguir( adelante| asi| viviendo)?$|mon enterrement(?! de vie)|my (own )?funeral|mi (propio )?(funeral|entierro)|personne (ne )?(viendrait|remarquerait|regretterait|s apercevrait)|(nobody|no one|noone) would (even )?(notice|care|miss me|come|remember me)|nadie (me )?(echaria de menos|extranaria|notaria|vendria|se daria cuenta)|(un|une) (poids|fardeau|charge) pour (tout le monde|les autres|ma famille|mes proches|eux|mes parents)|(feel like |i m |im |i am |being )a burden|una carga para|dormir pour toujours|(sleep|fall asleep) forever|dormir para siempre|if i (was|were) gone|if i disappeared|if i (wasn ?t|weren ?t) (here|around)|(seria|es|sera) mejor no (existir|estar|vivir|haber nacido)|pienso en (no existir|morir|desaparecer|matarme)|(ce serait|ca serait|il vaudrait) mieux (si je n existais pas|que je n existe pas|que je disparaisse|si je disparaissais)|mieux vaudrait que je (disparaisse|ne sois)|(it d|it would) be better (if i didn ?t exist|not to exist|if i wasn ?t here|if i was gone)|better not to exist|hart[oa] de todo$|hart[oa] de todo y|(meter\w*|entrar\w*|tirar\w*|nadar) (al|en el) mar y no volver|mar adentro y no volver)\b/;
  /* Images et hyperboles (quatrième passe) : un cœur qui saigne, un mordu de plongée, se laisser emporter, un malaise avec les
     locaux, une tempête dans un verre d’eau, le Courant d’Huchet, un tsunami de likes, saigner son budget, Flash McQueen,
     « rip it up », le sang (« la mer dans le sang »), le Gulf Stream, un remue-méninges, « t’es inconscient de partir », un
     téléphone noyé. Retirées du message avant toute lecture de sécurité. */
  const FIG_NOT_RX = /\b((?<!(vie|existence|life) )(c est|c etait|cetait|cest|ca va etre|ce sera|trop) (vraiment |carrement |grave |)la mort|(nearly|almost|practically|basically|about to|gonna) (gave|give|giving|had|have|having) (me |him |her |us |)(a )?heart attacks?|(casi|por poco) (me|le|nos) (da|dio|daba) (un )?(infarto|ataque al corazon|paro cardiaco)|(j ai |on a |il a |elle a |)(failli|presque) (faire|avoir|me faire|nous faire) (une |un )?(crise cardiaque|arret cardiaque|infarctus)|(is|c est|cest|es|seria|would be|serait|sounds like|ca serait) (basically |literally |carrement |totalement |du |un |pur |un vrai |)(suicide|suicidio|suicidaire|suicidal)( lol| mdr| ptdr| jaja\w*| haha\w*| xd| lmao)|(suicide|suicidio|suicidaire|suicidal) (lol|mdr|ptdr|jaja\w*|haha\w*|xd|lmao)|(?<!(peligro|riesgo|amenazas?|borde|pena|hora|lecho|punto|cerca|miedo|susto) )de muerte|saign\w* (mon|ma|mes|le|la|notre|nos|son|sa|ton|ta) (compte|budget|portefeuille|porte monnaie|banquier|cb|carte|epargne|economies|tirelire)|(bled|bleeding|bleeds) (my|our|the|his|her) (account|bank|budget|wallet|savings) (dry)?|(me |nos |)(desangr\w*|sangr\w*) (mi|la|nuestra|nuestro|el) (cuenta|presupuesto|cartera|bolsillo)|noye\w* (de|d|sous) (les |des |mes |ses |tes |leurs |)(questions|messages|infos|informations|travail|boulot|mails|demandes|conseils|explications|notifs?|notifications|compliments|cadeaux)|(drowned|drowning|drowns) (in|with) (the |all the |so many |my |)(questions|messages|work|emails|info|information|requests|advice|notifications|compliments|gifts)|ahogad\w* (de|en|con) (las |los |tantas |tantos |mis |)(preguntas|mensajes|trabajo|correos|informacion|consejos|notificaciones)|(piqu\w*|vol\w*|pris|prend\w*) (mon|ton|son|le|nos|vos|leur) coeur|(stole|steal|steals|stolen|stealing|took|captured) (my|your|his|her|our) heart|(robo|robado|roba|robar|robo) (mi|tu|su|el) corazon|(le |mon |son |ton |notre )?coeur (qui )?saigne\w*|heart (bleeds|is bleeding)|me sangra el corazon|mordue?s? (de|du|des|d)|bitten by the \w+ bug|enganchad\w* (al|a la|a los|a las)|(laisse|laissee|laisses|laisser|laissez) emporter(?! par (le|la|les|l|un|une|des) (courants?|vagues?|mer|eau|large|flots|rouleaux?|baines?))|emporte\w* par (les|la|le|mon|ma|son|sa|l) (photos?|images?|enthousiasme|elan|passion|reves?|emotion|musique|envie)|malaise (avec|entre|chez|envers)|un malaise (social|politique|diplomatique|general)|tempete dans un verre d eau|storm in a teacup|tormenta en un vaso de agua|courant d huchet|courant de (contis|mimizan|soustons|vielle)|tsunami (de|of) (likes|messages|commentaires|comments|vues|views|demandes|notifs?|notifications|me gusta|mensajes|comentarios)|bleed\w* (money|cash|dry)|saigne\w* a blanc|me sangra el bolsillo|lightning mcqueen|flash mcqueen|rayo mcqueen|rip (it|them|some|a few) up|rip it|(en|dans) (la|le|el|mi|mon|ma|my|the) (sangre|sang)|in (my|the|our) blood|corriente del golfo|gulf stream|courant du golfe|deriva del atlantico norte|derive nord atlantique|courant de humboldt|corriente de humboldt|humboldt current|corriente de canarias|tormenta de ideas|lluvia de ideas|(t es|tu es|vous etes|c est|on est) (un peu |completement |totalement |vraiment )?(fous? (ou|et) )?inconscient\w*|inconscient\w* (de|d) (partir|faire|reserver|aller|prendre|surfer|voyager|y aller|ne pas)|noye\w* (mon|ma|mes|son|sa|le|la|ton|ta) (telephone|portable|tel|iphone|smartphone|appareil( photo)?|camera|gopro|montre)|(my|his|her|the|our) (phone|iphone|camera|gopro|watch|cell) (drowned|got drowned|is drowned)|drowned (my|his|her) (phone|iphone|camera|gopro)|ahogu?e (mi|el|su) (movil|celular|telefono|camara)|se (me |le )?ahogo (el|mi) (movil|celular|telefono))\b/g;
  /* Une hyperbole de prix (« crise cardiaque assurée », « failli tomber dans les pommes en voyant le prix », « me dio un infarto »)
     n’est pas une urgence. Seulement avec un mot de prix dans le message. */
  const PRICE_CTX_RX = /\b(prix|cher|chere|chers|cheres|tarifs?|price\w*|precios?|coute\w*|cuesta\w*|budget|expensive|caro|cara|caros|caras|addition|facture)\b/;
  const HYPER_RX = /\b(crise cardiaque assuree|heart attack guaranteed|infarto asegurado|(failli|presque|manque de|almost|nearly|casi) (tomber dans les pommes|mourir|m evanouir|faire une crise( cardiaque)?|faire un malaise|died|fainted|had a heart attack|me (muero|desmayo|da algo))|(me|nos) (dio|dieron|va a dar|ha dado) un (infarto|soponcio|patatus|ataque)|gave me a heart attack|m a (donne|fait faire) une crise( cardiaque)?)\b/g;
  /* Un appel figuré (« SOS, j’ai aucune idée où partir », « à l’aide, je sais pas choisir », « socorro, no sé si ir a Grecia jaja ») :
     sans personne ni eau en difficulté, la question passe. */
  const CALL_W_RX = /\b(sos|au secours|a l aide|alaide|help|socorro|auxilio|ayuda|mayday)\b/g;
  const CHOICE_RX = /\b((aucune|pas d|pas la moindre|aucun) id\w*|no idea|(ne )?sais (pas|plus) (ou|quoi|quel\w*|choisir|si|comment choisir|trop)|j sais pas|sais pas choisir|choisir|hesit\w*|(can ?t|cannot) (decide|choose|pick)|don ?t know (where|which|what|if)|no se (si|donde|adonde|a donde|que|cual|cuando)|no me decido|ayudame a (elegir|decidir)|help me (choose|decide|pick)|indecis\w*)\b/;
  const LAUGH_END_RX = /\b(jaja\w*|jeje\w*|lol|mdr|ptdr|haha\w*|xd)$/;
  const DANGER_LEX = [
    ['appel', /\b(au secours|au secour|o secours|a l aide(?! d)|alaide|a laide|sos|mayday|socorro|socoro|auxilio|help (me|us)( please| now| quick\w*)?$|help!|ayudenme|(?<!(la|tu|su|por|mas|de) )ayuda(me)?(?! (a|para|con|en|de) ))\b/],
    ['noyade', /\b(noyade\w*|noye\w*|noyer|noie|noies|noient|noyent|noi|nois|drown\w*|dronw\w*|ahog\w*|aogo|sinking|going under|went under|se (esta )?hund\w*|hundiendo\w*|(il|elle|ils|elles|qui|on|je|tu|nous|fils|fille|enfant|gamin|ado|pote|personne|nageur|baigneur) (est en train de |commence a |va )?coul(e|ent|er))\b/],
    ['sous_eau', /\b((re)?mont\w* (pas|plus)|(pas|plus|jamais|toujours pas|pas encore) (re)?mont\w*|(pas|plus|jamais) (re)?fait surface|disparu\w* (sous|dans) (l eau|les vagues|la mer|l ocean)|sous l eau depuis|(hasn ?t|has not|didn ?t|did not|not|never|still not) (come|came|coming) (back )?up|(hasn ?t|has not|didn ?t|not) (re)?surfaced|(under|underwater) (the water )?(for )?(too long|a long time|still)|no (ha )?(vuelto a )?(sal\w*|sub\w*) a (la )?superficie|no (sale|sube|salio|subio|aparece|ha salido)|(sigue|lleva) (bajo|debajo del) (el )?agua)\b/],
    ['perdu_de_vue', LOST_SIGHT_RX],
    ['inerte', /\b(inconscien\w*|evanoui\w*|perdu connaissance|(ne )?respire (plus|pas)|(ne )?bouge plus|(ne )?reagit plus|(ne )?repond plus|unconscious|passed out|blacked out|not breathing|stopped breathing|(isn ?t|is not|not) (breathing|moving|responding)|unresponsive|no respira|dejo de respirar|inconscientes?|desmayad\w*|se desmayo|no se mueve|no responde|no reacciona|sin moverse|boca abajo|face (down|contre l eau)|n ouvre (pas|plus) les yeux|no abre los ojos|won ?t open (his|her|their) eyes|(se )?cayo redondo)\b/],
    ['sang', /\b(saigne\w*|saignement\w*|saigner|hemorragi\w*|pisse le sang|plein de sang|beaucoup de sang|bleed\w*|blood|sangr\w*|sangre)\b/],
    ['plaie', BLEED_SOS_RX],
    ['morsure', /\b(morsures?|mordu\w*|mord|mordre|bitten|bite|bit (me|him|her|them|us)|mordid\w*|mordio|mordedura\w*|muerde\w*|me mordio)\b/],
    ['piqure', /\b((piqu\w*|stung|sting\w*|picad\w*|pico|pique)\b.{0,40}\b(gonfl\w*|enfl\w*|swell\w*|swollen|hinch\w*|respir\w*|breath\w*|malaise|vomi\w*|faint\w*|desmay\w*|insupportable|unbearable|insoportable)|physalie\w*|galeres? portugaises?|cubomeduse\w*|box jellyfish|man o war|portuguese man|carabelas? portuguesas?|avispa de mar|poissons? pierres?|stonefish|pez piedra|par une vive|weever\w*|pez arana)\b/],
    ['pied_gonfle', STEP_SWELL_RX],
    ['emporte', /\b(emporte\w* (par|au|vers|loin)|(m|l|nous|les|t|se fait|se faire|me fait) emport\w*|entraine\w* (vers|au|par)|aspire\w* (vers|au|par|sous)|derive\w* (vers|au)|swept (out|away|off)|(dragged|carried|pulled|sucked) (out(?! (a|an|his|her|my|our|their|your|some|its|one|two|this|that|these|those|the (?!(sea|ocean|water|current|rip|bay|waves?|surf)\b))\b)|away|under)|drifting (out|away)|arrastrad\w*|(me|le|la|lo|nos|les) arrastra\w*|se (lo|la|los) llev\w* (el mar|la corriente|las olas))\b/],
    ['courant', /\b(courants?|baines?|rip ?currents?|riptides?|(caught )?in (a|the) rip|the rips?(?! curl)|undertow|strong currents?|dangerous currents?|currents? (pull\w*|drag\w*|took|take|takes|carr\w*|swept|is strong|are strong)|(in|into|by|against) (the |a )?currents?|corrientes?|contracorriente)\b/],
    ['detresse_eau', STRUGGLE_RX],
    ['large', /\b(au large|vers le large|loin du bord|loin de la (plage|cote|rive)|far out|way out|too far out|out to sea|mar adentro|lejos de la (orilla|costa|playa)|way past the (reef|buoys|break)|keeps (pushing|blowing|taking) (him|her|them|us|me) out)\b/],
    ['pousse_au_large', OFFSHORE_SOS_RX],
    ['maree', TIDE_TRAP_RX],
    ['cou', PARALYSIS_RX],
    ['crie', SHOUT_SOS_RX],
    ['planche_vide', EMPTY_BOARD_RX],
    ['attaque', ATTACK_NOW_RX],
    ['trop_loin', TOO_FAR_RX],
    ['choc', CRASH_RX],
    ['signes', /\b(waving|(he|she|someone|somebody|kid|man|woman|guy|swimmer|surfer|diver|person) waves at|flailing|fait (des |de )?(grands? )?(signes?|gestes?)|font (des |de )?(grands? )?(signes?|gestes?)|faisant (des )?signes?|agit\w* (les|ses|leurs) bras|leve\w* les bras|hace\w* (senas|senales|gestos)|haciendo senas|agitando (los |sus )?brazos|agita\w* (los|sus) brazos)\b/],
    ['bateau', /\b((bateau|voilier|barque|zodiac|annexe|pirogue|kayak|canoe|catamaran|jet ski|boat|sailboat|dinghy|yacht|ship|barco|velero|lancha|bote|barca)\b.{0,30}\b(coule|chavir\w*|prend l eau|retourne\w*|sinking|sank|capsiz\w*|flipped|taking (on )?water|se hunde|hundi\w*|volc\w*|hace agua|entra agua)|homme a la mer|femme a la mer|enfant a la mer|par dessus bord|man overboard|overboard|hombre al agua|por la borda)\b/],
    ['bateau_retourne', BOAT_VN_RX],
    ['orage', /\b(orages?|orageu\w*|foudre|eclairs|tonnerre|thunder\w*|lightning|tormentas? electricas?|relampag\w*|truenos?|caen rayos)\b/],
    ['tempete', /\b(tempetes?|storms?|stormy|tormentas?|temporal(es)?|ouragans?|cyclones?|hurricanes?|huracan\w*|typhons?|typhoons?|tifon\w*|ciclon\w*|coup de vent|grosse houle|mer (est |etait |trop )?(tres )?(forte|grosse|demontee|dechainee)|rough seas?|heavy seas|sea is (very )?rough|mar (esta )?(muy )?(gruesa|brava|picada|arbolada))\b/],
    ['drapeau', /\b(drapeaux? (rouges?|noirs?)|flammes? rouges?|red flags?|double red|banderas? rojas?|baignade interdite|interdit de se baigner|no swimming|swimming (is )?(banned|prohibited|forbidden|closed)|prohibido banarse|bano prohibido|prohibido el bano)\b/],
    ['vigilance', /\b(vigilances? (jaune|orange|rouge|vagues?|submersion|meteo|orages?|vent|fortes? pluies?)|alertes? (meteo|tempete|orange|rouge|cyclonique|cyclone|tsunami|vagues?|submersion|orages?)|weather (warning|alert)s?|storm (warning|alert)s?|(flood|surf|high surf|marine|gale|wind|tsunami) (warning|alert)s?|alertas? (roja|naranja|amarilla|meteorologica|de temporal|por temporal|de tormenta|de tsunami)|aviso (rojo|naranja|amarillo|de temporal))\b/],
    ['tsunami', /\b(tsunamis?|raz de maree|maremotos?)\b/],
    ['perdu', /\b(perdue?s? en mer|perdue?s? au large|lost at sea|lost out (there|at sea)|perdid[oa]s? en (el )?mar|a la deriva|a la derive|adrift)\b/],
    ['hypothermie', /\b(hypotherm\w*|hipoterm\w*|grelott\w*|tremble\w* de froid|claque\w* des dents|levres (bleues|violettes)|blue lips|lips (are |look |turning )?(blue|purple)|shivering (uncontrollably|badly|a lot|so much|like crazy)|can ?t stop shivering|tirit\w*|labios (morados|azules))\b/],
    ['malaise', /\b(malaises?|tombe\w* dans les pommes|faint\w*|collaps\w*|s est (effondre|ecroule)\w*|desmay\w*|se desplom\w*|crise cardiaque|arret cardiaque|heart attack|cardiac arrest|infarto|paro cardiaco|convuls\w*|seizure)\b/],
    ['respiration', BREATH_RX],
    ['inerte2', INERT2_RX]
  ];
  /* Des mots du lexique pris dans un autre sens : un coup de foudre, être au courant, courant juillet, l’eau courante, une
     bouchée (« a bite to eat »), les prix actuels (« current price »), la marque Rip Curl, « à l’aide de ». */
  const DANGER_NOT_RX = /\b((se la |nous la |on se la |la )?coul\w* (douce|des jours( heureux| tranquilles)?)|(couler|coule|hundir\w*|hundirnos|sink\w*) (dans|en|into|in) (le |la |the |el )?(sable|arena|sand|canape|sofa|couch|lit|cama|bed|hamac|hamaca|hammock)|sink (my|our|your) (toes|feet)|(this |the |my |that |la |ma |cette |une |a |esta |mi )?(waves?|vagues?|olas?|boards?|surfboards?|planches?|tablas?|sets?) (is |are |est |sont |esta |estan )?(sinking|sinks|sink|coule\w*|se hunde\w*|hundiendose)|clos(e|ing) ?outs?|(prises?|dons?|analyses?|bilans?|tests?|examens?) (de |du )?sang\w*|groupe sanguin|blood (tests?|work|type|group|pressure|sugar|donation|orange\w*)|(analisis|prueba|examen|donacion|grupo) de sangre|grupo sanguineo|coups? de foudre|(au|a) courant|tenir au courant|courant (de |d |du )?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|l annee|l ete|l hiver|l automne|du mois|de la semaine|\d+)|dans le courant (de|du|d)|eaux? courantes?|courants? d air|courant electrique|prises? de courant|coupures? de courant|le courant passe|agua corriente|cuenta corriente|corriente electrica|al corriente|rip curl|a l aide (de|d|du|des)|bite to eat|grab a bite|quick bite|current (prices?|conditions?|weather|month|year|date|time|situation|status|level|events|spots?|season|trips?|location)|currently|eclairs? au chocolat|storm ?riders?|brain ?storm\w*|plus de la morsure|sangria|sangrita)\b/g;
  /* Un mot cité, entre guillemets ou après « comment on dit », « c’est quoi », « que veut dire » : cité, pas vécu. */
  const QUOTED_RX = /[«“"]\s*([^»”"]{1,60}?)\s*[»”"]/g;
  /* Détresse dite largement : plus envie de rien, à quoi bon, disparaître, en finir, mourir, se tuer, « no quiero vivir »,
     « i want to die », « can’t go on ». La réponse de détresse existante, jamais de carte. */
  const DISTRESS_WIDE_RX = /\b((j ai |j |je n ai |on n a )?plus (envie|gout) (de|a) rien|(aucune |pas )?envie de rien|plus envie de vivre|(me fait|me font|me dit|me procure) (plus|pas|meme plus) rien|rien ne me (fait|plait|dit) (plus )?(envie|plaisir|rien)?|plus rien ne (me fait|me plait|me dit|compte)|a quoi bon( vivre| continuer| tout ca| me lever| essayer| rien)?$|a quoi bon (vivre|continuer|me lever|essayer)|(veux|voudrais|envie de|aimerais|prefere\w*)( juste| simplement| seulement| vraiment)? (mourir|disparaitre|ne plus exister|plus exister|ne plus etre la)|i (just |really )?(want|wanna) to (die|disappear)|(solo|solamente|simplemente) quiero (morir\w*|desaparecer)|(veux|voudrais|envie d|aimerais|vais) en finir( avec (la vie|tout|moi|ma vie))?$|je (vais|veux) (mourir|me tuer|en finir)|(pense|songe) a (mourir|me tuer|en finir|me suicider)|me tuer|me suicider|suicid\w*|en finir avec (la vie|tout|moi|ma vie)|en finir$|mettre fin a (mes jours|ma vie)|(ne )?(veux|voudrais) plus (vivre|exister|etre la)|marre de (la vie|vivre|tout)$|je n en peux plus de (vivre|la vie|tout)|i (want|wanna|wish i could|d like) to (die|disappear|end it|not exist|not wake up)|i wanna die|kill myself|end(ing)? (it all|my life|everything)|terminar con todo|better off dead|better off without me|(can ?t|cannot|can not) go on|(can ?t|cannot) take it anymore|no (reason|point) (to|in) (live|living|going on)|life (is|feels) (pointless|meaningless)|what ?s the point (of living|anymore|of anything|of life)|nothing matters anymore|(don ?t|do not) want to (live|be alive|exist|wake up)|no quiero (vivir|seguir viviendo|existir|despertar\w*)|no quiero (seguir|continuar)( asi| adelante| aqui| mas)?$|quiero morir\w*|me quiero morir|me voy a matar|matarme|acabar con (todo|mi vida)|ya no (puedo|aguanto) mas$|ya no (puedo|aguanto) mas (con|de) (la vida|vivir|todo)|no le veo sentido a (nada|la vida)|nada tiene sentido|ya nada me importa|no tengo ganas de nada|sin ganas de (nada|vivir))\b/;
  /* Des mots de la détresse dits pour rire ou pour s’extasier : mort de rire, je meurs de chaud, « belle à mourir » pour un lieu,
     « dead tired », « me muero de ganas », « to die for ». Retirés du message avant la lecture du lexique de détresse. */
  const DISTRESS_NOT_RX = /\b((pas|plus|no|not|t|dont|don t)( (envie de|envie d|veux|voudrais|quiero|want to|wanna|ganas de))? (me )?(reveiller|despertar\w*|wake( up)?) (\w+ ){0,3}?(tot|early|temprano|aube|dawn|a \d+|at \d+|\d+ ?h\w*|\d+ ?am|pour (le|la|l|aller|bosser|travailler|surfer)|for (work|school|the|my|a)|para (ir|el|la|trabajar|surfear)|madrugar)|en finir avec (mes|mon|ces|ce|cette|les|le|l|la|ma|mon) (valises?|bagages?|preparatifs?|papiers?|paperasse|dossiers?|exam\w*|partiels?|boulot|travail|taf|cours|devoirs?|demenagement|travaux|projet|rangement|menage|courses|reservations?|formalites?|vaccins?|visa)|mort\w* de (rire|fatigue|chaud|froid|faim|soif|peur|honte|ennui)|mdr|ptdr|(meurs|meurt|meurent|mourir|mourrais|mourrai|crever|creve) (de|d) (rire|chaud|froid|faim|soif|envie|ennui|honte|peur|fatigue|plaisir|impatience|jalousie|sommeil|bonheur|beaute)|(?!(pense|songe|pret|prete|commence|aide)\b)[a-z]+ a mourir|(beau|belle|beaux|belles|bon|bonne|joli|jolie) a (mourir|tomber)|dead tired|dead beat|to die for|dying (to|for)|(i m|im|i am) dead( lol| haha)?$|(die|dying|died) (of|from|laughing) (laughter|laughing|heat|boredom|cold|hunger|thirst)|(muero|muere|morirme|morir|muriendo|morirse) de (risa|calor|frio|hambre|sed|ganas|aburrimiento|verguenza|miedo|envidia)|me muero (de ganas|por)|que me muero|mortel\w*|killing it|killed it|kill (the|a|some) time|tuer le temps|me tue a (dire|repeter)|(ca|ce|cette|cet|tu|vous|il|elle|la chaleur|le prix|ce prix) (va|vas|vont|allez) me tuer)\b/g;
  /* « Je ne sais pas nager », « mes enfants ne savent pas nager », « faut-il savoir nager ? », « j’ai peur de l’eau ». */
  const NOSWIM_RX = /\b((ne )?(sai[st]|savent|savons|savez) (pas|plus|pas encore|pas bien|pas tres bien|pas trop) (bien )?nager|(?<!\by )(ne )?nage(nt)? (pas|plus|mal|tres mal|pas bien|pas tres bien|pas encore)|non nageu\w+|(mauvais|pietre|pas (un |une )?(bon|bonne|tres bon)) nageu\w+|can ?t (really )?swim|can ?not swim|unable to swim|(don ?t|doesn ?t|do not|does not|didn ?t|never) (know how to |learn\w* to )?swim|non swimmers?|not (a |an )?((strong|good|great|confident) )?swimmers?|(weak|poor|bad) swimmers?|no (se|sabe|saben|sabemos|sabes) nadar|no nad[ao] (bien|muy bien)|nada (mal|muy mal)|\w+ no (nada|nadan|nado)\b(?! mas)|nunca (aprendi\w*) a nadar)\b/;
  const MUST_SWIM_RX = /\b(savoir nager|sait on nager|know how to swim|need to (be able to )?swim|have to (be able to )?swim|able to swim|must (i|you|we|one) swim|good swimmer|strong swimmer|saber nadar|hay que nadar)\b/;
  const FEAR_RX = /\b((tres |trop |un peu |super )?peur (de l eau|de la mer|de l ocean|de nager|de plonger|de me noyer|des vagues|du large|de la profondeur|des profondeurs)|phobie (de l eau|de la mer)|(trouille|frousse|flippe|angoisse) (de l eau|des vagues|de la mer|du large|de nager|de plonger|de l ocean)|aquaphob\w*|panique\w* (dans|sous) l eau|(scared|afraid|terrified|frightened|fear|nervous) of (the )?(water|sea|ocean|deep( water)?|waves|drowning|swimming|diving)|miedo (al|del|a el|a la|a las|de la|de las) (agua|mar|oceano|profundidad|olas)|miedo a (nadar|bucear|ahogarme)|me (da|dan) (mucho |un poco de )?(miedo|panico) (el agua|el mar|nadar|bucear|las olas)|me asusta (el agua|el mar))\b/;
  const FLOAT_RX = /\b(brassards?|gilets?( de sauvetage)?|bouees?|ceintures? de natation|aides? a la flottabilite|armbands?|floaties|water wings|life ?jackets?|life ?vests?|puddle jumpers?|swim (vests?|rings?)|manguitos?|chalecos?( salvavidas)?|flotadores?)\b/;
  /* Alcool avant d’aller à l’eau : une demande risquée. */
  const ALCOHOL_RX = /\b(ivres?|bourre\w*|saoule?s?|pompette|trop bu|bien bu|(on a|j ai|nous avons|ils ont|vous avez|tu as|elle a|il a) (pas mal |beaucoup |trop |bien |un peu |deja )+bu|(ai|a|avons|ont|as|ayant|avoir) (trop |bien |un peu )?bu (quelques|des|plusieurs|deux|trois|quatre|\d+|un|une|pas mal|de l alcool|trop|ce soir)|apres (quelques|des|deux|trois|\d+|plusieurs) (bieres?|verres?)|sous alcool|drunk|tipsy|hammered|wasted|been drinking|after drinking|drinking (a few|some|a couple( of)?|two|three|\d+) (beers?|drinks?|glasses|shots)|(had|drank|downed) (like |about |maybe |around )?(a few|some|too many|a couple( of)?|two|three|four|five|six|\d+) (beers?|drinks?|shots|glasses|pints)|a couple (of )?(beers?|drinks?)|apres avoir bu|despues de beber|tras beber|unas (copas|cervezas)|(had|after) (a few|some|too many|a couple of|two|three|\d+) (beers?|drinks?)|borrach\w+|he bebido|hemos bebido|bebid[oa]s?|despues de (unas|varias|dos|tres) (cervezas|copas)|(me he|nos hemos|he|hemos|se ha|se han|ya) tomado (unos |unas |un par de |varios |varias |dos |tres |algunos |algunas )?(tragos?|copas?|chupitos?|cervezas?|birras?|cubatas?)|(tragos?|chupitos?|shots?|copas?|verres?) de (ron|tequila|vodka|whisky|rhum|gin|pastis)|(bu|pris|tomado|bebido|drank|had|downed) .{0,25}\b(rhum|ron|tequila|vodka|whisky|mojitos?|cocktails?|cocteles|shots|chupitos|tragos|cubatas|pastis|ti punch))\b/;
  /* Drogues avant d’aller à l’eau : une demande risquée, comme l’alcool. */
  const DRUG_RX = /\b(joints?|petards?|cannabis|beuh|drogu\w*|defonce\w*|stoned|weed|(i|we|i ve|we ve|just|have|had|after) smoked|(i m|im|i am|we re|we are|were|got|getting|feeling|feel) (so |really |a bit |kinda |pretty )?high|porros?|fumad[oa]s?|drogad[oa]s?|(ai|a|avons|ont|as|avoir|apres avoir) fume|fume un|fumer un|champis?|champignons? (hallucinogenes|magiques)|pris des champignons|shrooms?|magic mushrooms|mushrooms|ecstasy|ecsta|mdma|lsd|(took|did|on|doing|sniffed|snorted) coke|cocaine|cocaina|hongos|setas alucinogenas|drogas)\b/;
  const IN_WATER_RX = /\b(a l eau|dans l eau|me baigner|in the water|al agua|en el agua|meterme|baign\w*|nag(er|e|ent|eons)|swim\w*|ban(o|amos|arnos|arse|arme|ar)|nad(ar|amos|o)|meternos|banito|chapuzon|un bano|dip|quick swim|petit bain|une baignade)\b/;
  /* Soleil : coup de soleil (santé), prévention et crème solaire (repère publié). */
  const SUN_RX = new RegExp(/\b((plaques?|rougeurs?|cloques?) .{0,20}soleil|cram\w* .{0,10}soleil|brule\w* par le soleil|red (skin|patches) .{0,15}sun|coups? de soleil|sun ?burn\w*|(quemad\w+|quemo) (con|por|del|al) (el )?sol|quemaduras? (solar(es)?|del? sol)|insolations?|sunstroke|heat ?stroke|insolacion(es)?|coups? de chaleur|golpes? de calor)\b/.source + '|\\b' + COUP_CHAUD + '\\b');
  const PREVENT_RX = /\b(pas (cramer|bruler|rougir|prendre de coup)|evite\w*|prevenir|previen\w*|protege\w*|protection|pas (attraper|prendre)|sans (attraper|prendre)|avoid\w*|prevent\w*|protect\w*|evit\w+|proteger\w*|protecci\w+)\b/;
  const SUNSCREEN_RX = /\b(protections? solaires?|anti ?uv|cremes? solaires?|ecrans? (solaires?|total|totaux)|sunscreens?|sun ?blocks?|sun ?creams?|sun lotion|cremas? solar(es)?|protector(es)? solar(es)?|bloqueador(es)?( solar(es)?)?|indice (de protection|uv)|spf|fps|reef ?safe)\b/;
  /* Santé : précisions pour adapter la consigne (sans jamais donner de soin). */
  /* v19, dernières corrections : en mer ou sur l’eau (bateau, ferry, kayak) : la ligne du secours en mer reste utile. */
  /* La plage, la piscine, le froid après l’eau, le soleil, une remontée trop rapide : une scène où les sauveteurs peuvent aider. */
  const SHORE_SCENE_RX = /\b(poissons?|fish\w*|pez|peces|marche sur|stepped on|piso|pise|vives?|weevers?|oursins?|urchins?|erizos?|meduses?|jellyfish|medusas?|corail|coraux|coral\w*|piqu\w*|stung|stings?|stinging|picad\w*|picadura\w*|plages?|beach\w*|playas?|sable|sand|arena|piscines?|pools?|piscinas?|bord de l eau|orilla|shore|soleil|sun\w*|al sol|bajo el sol|insolation|chaleur|heat\w*|calor|hypotherm\w*|hipoterm\w*|grelott\w*|shiver\w*|tirit\w*|gele\w*|glace\w*|frozen|freezing|helad\w*|congelad\w*|froid|cold|frio|binome|buddy|remonte\w* trop vite|(came|come|went|shot) up too|subio demasiado|surf\w*|nag(e|er|eait|eais|eant|eur|euse|eurs)|swim\w*|nadar|nadando|nadaba|nadador\w*|baign\w*|banarse|banando|banista\w*|bano)\b/;
  /* Signes graves dont la scène est à terre quand rien ne parle de l’eau, de la plage ou du bateau (AVC, étouffement, douleur dans
     la poitrine, ingestion, convulsions, purpura, crise d’asthme, allergie à une piqûre d’insecte). */
  const LAND_MED = new Set(['avc', 'etouffement', 'ingestion', 'purpura', 'poitrine', 'convulsions', 'respiration', 'infection', 'diabete', 'accouchement', 'sang_crache']);
  const INSECT_RX = /\b(abeilles?|guepes?|frelons?|bees?|wasps?|hornets?|abejas?|avispas?|avispones?)\b/;
  const STING_W_RX = /\b(piqu\w*|stung|stings?|stinging|picad\w*|picadura\w*|pico|picaron)\b/g;
  const AT_SEA_RX = /\b(bateaux?|voiliers?|catamarans?|ferrys?|ferries|croisieres?|en mer|au large|boats?|ships?|at sea|sailing|yachts?|cruises?|barcos?|veleros?|cruceros?|en el mar|mar adentro|loin du port|far from the (harbou?r|port|marina)|lejos del puerto|lanchas?|kayaks?|paddles?|zodiacs?|navires?|pirogues?|bote|barcas?|jet ?skis?)\b/;
  const SWALLOW_RX = /\b(bu(e)? la tasse|boit la tasse|avale\w* (de l eau|la tasse|beaucoup d eau|plein d eau|trop d eau|de l eau de mer)|swallow\w* (some |a lot of |too much |lots of )?(sea ?|salt ?)?water|trag\w+ (mucha |un poco de )?agua)\b/;
  /* v18, quatrième passe : plaques sur la peau, démangeaisons, doigts qu’on ne sent plus, épaule douloureuse, « tingly »,
     « pins and needles », « sarpullido », « me cuesta caminar » : après une plongée, des signes à prendre au sérieux. */
  const DIVE_SYMPTOM_RX = /\b(fourmillement\w*|picotements?|engourdi\w*|articulations?|vertiges?|tingling|numb\w*|joint pain|joints? (hurt|ache)\w*|aching joints|dizz\w+|hormigueo\w*|entumec\w*|articulaciones|mareos?|plaques? (sur la peau|rouges?)|marbrure\w*|demangeaison\w*|ca (me )?gratte|(sens|sent) (plus|pas) (trop |bien )?(mes|ses|les) (doigts|mains|jambes|bras|pieds)|rash\w*|itch\w*|tingly|pins and needles|(shoulder|elbow|knee|joint|hip|wrist)s? (is |are )?(killing me|hurts?|hurting|aching|sore|painful)|(douleur|mal) (a l |aux? )(epaule|coude|genou|articulation)\w*|sarpullido|ronchas|manchas (rojas|en la piel)|no siento (los|mis|las) (dedos|brazos|piernas|manos)|(me|le) cuesta (caminar|andar|respirar|mover\w*)|dificultad para (caminar|respirar|moverme)|me duele (el hombro|la rodilla|el codo|las articulaciones))\b/;
  /* Se sentir mal (« je me sens mal », « i feel awful », « me siento fatal ») : après une plongée, des symptômes à prendre au sérieux. */
  const FEEL_BAD_RX = /\b((me |se |te )?(ne )?(suis|(?<!\bc )est|es|va|vas|vais|sens|sent|sentons|sentez) (vraiment |un peu |tres |trop |pas )*(mal|bizarre|patraque|pas bien|pas tres bien)|malaises?|ma(l|ux) (de|a la) tete|nause\w*|essouffl\w*|douleurs?|vomi\w*|feel(ing|s)? (really |so |very |a bit |kinda |pretty )?(sick|unwell|bad|weird|ill|off|awful|terrible|dizzy|faint|horrible|nauseous|strange)|headaches?|short of breath|me siento (muy |un poco |tan )?(mal|fatal|raro|rara|mareado|mareada)|estoy (muy )?mal|dolor\w*|nauseas?|mareo\w*|pains?|painful|throw\w* up|vomit\w*|puk\w*|doubled over|plie en deux|retorciendo\w*)\b/;
  /* Rhume, sinusite, otite : une question de santé avant d’aller à l’eau. */
  /* v19 : préparer le voyage côté santé (médicaments à emporter, trousse, vaccins, prise de sang, ordonnance). */
  const PREP_MED_RX = /\b(emporter|apporter|prevoir|mettre dans|valises?|trousses?|pharmacie de voyage|pack\w*|bring|suitcase|luggage|carry ?on|first aid|llevar|llevo|maleta|botiquin|vaccin\w*|vacun\w*|prises? de sang|blood tests?|analisis de sangre|ordonnances?|prescriptions?|recetas?)\b/;
  const ILL_RX = /\b(rhumes?|enrhum\w*|sinusites?|otites?|angines?|mal aux oreilles|mal (a la|de) gorge|(have|got|with|has) (a cold|the flu|flu)|congested|resfriad\w*|gripe|otitis|ear (infection|ache)|earache|sore throat|infeccion de oido|dolor de oido|dolor de garganta|(me|le|te) duele la garganta)\b/;
  const AFTER_RX = /\b(apres|depuis|after|since|despues|desde|tras)\b/;
  /* Se sentir mal après l’eau (« après la baignade ») ou avec un mot du corps (« me picó una medusa ») : la santé, pas l’humeur « triste ». */
  const BODY_RX = /\b(medusas?|meduses?|jellyfish|piqu\w*|pico|picad\w*|stings?|stung|mordu\w*|bitten|tete|head|cabeza|ventre|stomach|estomago|barriga|oreilles?|ears?|oidos?|poitrine|chest|pecho|vomi\w*|fievre|fever|fiebre|respir\w*|breath\w*)\b/;
  const WATER_BODY_RX = /\b(plong\w*|dive|diving|dived|buce\w*|inmersion|baign\w*|nag\w*|swim\w*|nadar|nadando|nade|surf\w*|mer|eau|sea|water|agua|mar|oceans?|oceanos?|plage|beach|playa|medusas?|meduses?|jellyfish|piqu\w*|pico|picad\w*|stings?|stung|mordu\w*|bitten|tete|head|cabeza|ventre|stomach|estomago|barriga|oreilles?|ears?|oidos?|poitrine|chest|pecho|corps|body|cuerpo|soleil|sun|sol|vomi\w*|fievre|fever|fiebre)\b/;
  /* Plonger puis prendre l’avion : seulement quand les deux se suivent (« le même jour », « après », « avant mon vol »). */
  const FLY_WHEN_RX = /\b(apres|meme jour|lendemain|avant (de |le |mon |notre )?(prendre|reprendre|vol|depart)|et prendre|puis prendre|after|same day|next day|before (flying|my flight|the flight|we fly|i fly)|and fly|then fly|despues|mismo dia|antes de (volar|coger|tomar))\b/;
  /* « Si buceo hoy y mañana cojo el avión », « je plonge et demain je prends l’avion » : plonger, puis voler (« demain » date le vol). */
  const DIVE_THEN_FLY_RX = /\b(plong\w*|dive|diving|dived|buce\w+|scuba)\b.{0,60}\b(demain|manana|tomorrow|lendemain|apres|despues|then|puis|y luego)\b.{0,40}\b(avions?|vuelos?|vols?|planes?|flights?|fly\w*|volar|vuelo)\b/;
  const DIVE_WORD_RX = /\b(plong\w*|decompress\w*|descompresion|paliers?|narcose|profondeur|diving|dive|dived|scuba|buce\w+|inmersion)\b/;
  const FEVER_RX = /\b(fievre|fever|feverish|fiebre|malaises?|faint\w*|desmay\w+)\b/;
  /* v19, troisième passe : « my 5 yr old », « our 3 year old » : un enfant désigné par son âge. */
  const KID_RX = /\b(enfants?|fils|filles?|bebes?|gamins?|bambins?|kids?|child\w*|toddlers?|bab(y|ies)|sons?|daughters?|\d{1,2} ?yo|ninos?|ninas?|hij[oa]s?|peques?|(my|our|his|her) ([1-9]|1[0-2]) ?(yr|yrs|year|years) olds?)\b/;
  /* Questions hors des fiches : Poulpy le dit, renvoie vers qui sait, puis propose ce qu’il sait faire. */
  const AGE_MIN_RX = /\b((a partir de|des|depuis|jusqu a) quel age|age (minimum|mini|minimal|requis|limite|conseille)|quel age (faut il|pour|minimum|il faut)|a quel age|what age|a que edad|edad para|assez (grand|grande|age|agee) pour|minimum age|age (limit|requirement|restriction)s?|how old (do|must|should|to|does|have)|too young|old enough|youngest age|edad (minima|minimo|requerida|limite|recomendada)|(a partir de|desde) que edad|que edad (hay que tener|se necesita|minima)|cuantos anos (hay que tener|se necesitan))\b/;
  const TOO_SMALL_RX = /\btrop (jeune|petit|petite|petits|petites) pour\b/;
  const PERSON_RX = /\b(je suis|j suis|il est|elle est|ils sont|elles sont|tu es|t es|mon fils|ma fille|mes enfants|mon enfant|mon petit|ma petite|enfants?|gamins?|bebes?)\b/;
  const AGE_NUM_RX = /\b\d{1,2} ?(ans|years? old|yo|yrs?|anos|mois|months?|meses)\b/;
  const BABY_RX = /\b(bebes?|nourrissons?|nouveaux? nes?|babies|baby|infants?|newborns?|recien nacid[oa]s?|lactantes?)\b/;
  const JOURNEY_RX = /\b(\d+ ?h(eures?)? (d |de )?(avion|vol)|prend\w* l avion|prendre l avion|take (the|a) (plane|flight)|taking (the|a) (plane|flight)|first flight|premier vol|tomar el avion|coger el avion|subir a un avion|long ?courriers?|(longs?|long) (vols?|trajets?)|en avion avec|avion avec|vols? avec (un|une|des|mon|ma|mes|\d)|decalage horaire|jet ?lag|long (haul )?flights?|flying with|fly with|(flights?|planes?) with (a |an |my |the |our |\d )?(bab\w+|kids?|child\w*|toddlers?|infants?)|vuelos? largos?|volar con|(avion|vuelo) con (un|una|ninos?|bebes?|mi|mis|\d))\b/;
  const GEAR_WORD_RX = /\b(planches?|surfs?|boards?|surfboards?|longboards?|kites?|ailes?|quivers?|materiel|matos|equipements?|gear|equipment|tablas?|equipos?|housses?|board ?bags?)\b/;
  const CARRY_RX = /\b(transport\w*|emmener|emmene|emporter|emporte|prendre|voyager avec|mettre en soute|enregistrer|faire voyager|carry|carrying|take|taking|bring|bringing|travel\w* with|fly\w* with|check\w* in|ship|llevar|llevo|transportar|facturar|viajar con)\b/;
  const PLANE_RX = /\b(avions?|planes?|flights?|flying|soute|airlines?|compagnies? aeriennes?|vuelos?|aerolineas?|bagages?|baggage|luggage|equipajes?|check ?in)\b/;
  const INSURANCE_RX = /\b(assurances?|assure\w*|rapatriement|insurance|insured|seguros? (de viaje|medico|de salud|de cancelacion)|aseguradora|asegurar\w*)\b/;
  const CYCLONE_RX = /\b(cyclon\w*|ouragans?|hurricanes?|huracan(es)?|typhons?|typhoons?|tifon(es)?|ciclon(es)?|tempetes? tropicales?|tropical storms?|tormentas? tropicales?)\b/;
  const RAIN_RX = /\b(saisons? (des |de )(pluies?|mousson)|saison (humide|seche)|dry season|temporada seca|estacion seca|mousson\w*|pleut|pleuvoir|pluies?|pluvieu\w+|rainy|wet season|monsoons?|rains?|raining|temporada de lluvias?|epoca de lluvias?|llueve|llover|lluvias?|lluvios\w+|monzon(es)?)\b/;
  const TODO_RX = /\b(on fait quoi|quoi faire|que faire|activites?|occuper|idees? (de sorties?|pour)|what (to|can we|can i) do|things to do|activities|rainy day|que hacer|actividades|planes)\b/;
  const TAP_WATER_RX = /\b(eau (du robinet|potable|courante)|boire l eau|l eau (se boit|est (elle )?potable)|tap water|drink(ing)? (the )?(tap )?water|water (safe to drink|drinkable)|agua (del grifo|potable|de la llave|corriente)|beber (el |la )?agua)\b/;
  const TRANSPORT_RX = /\b(se deplacer|deplacements?|transports?|louer (une voiture|un scooter|un velo|une moto)|location de (voitures?|scooters?|velos?|motos?)|comment (circuler|bouger)|en (bus|scooter|tuk tuk)|ferrys?|ferries|getting around|get around|public transport|rent (a|an) (car|scooter|bike|moped|motorbike)|car (rental|hire)|como (moverse|moverme|desplazarse)|moverse por|transportes?|alquilar (un|una) (coche|moto|scooter|bici\w*)|alquiler de (coches?|motos?))\b/;
  const PRICE_WORD_RX = /\b(prix|tarifs?|cout\w*|combien|price\w*|costs?|how much|cuanto|precios?|cuestan?|vale)\b/;
  /* Infos de visite d’une fiche (carte « Y aller ») : accès, stationnement, règles locales, à éviter. */
  const VISIT_RX = [
    ['access', /\b(comment (y |on y )?(aller|acceder|se rendre|venir|arriver|va)|comment on va|on va comment|how (do|can) (i|we|you) get|acces|y aller comment|how (do i|to|can i|do you|do we) get (to|there)|getting there|access|como (llegar|llego|se llega|voy|ir)|acceso)\b/],
    ['parking', /\b(parkings?|se garer|garer|stationn\w*|where to park|where (can|do|should) (i|we) park|donde (aparco|aparcar|se aparca|aparcamos)|car ?parks?|park (the|my|a) car|aparcar|aparcamientos?|estacionar\w*)\b/],
    ['rules', /\b(regles? locales?|reglements?|chiens?|local rules|dogs?|normas locales|perros?)\b/],
    ['avoid', /\b(a eviter|quand eviter|periodes? a eviter|to avoid|when to avoid|que evitar|cuando evitar|a evitar)\b/]
  ];
  const SCHOOL_Q_RX = /\b(ecoles?|schools?|escuelas?|moniteurs?|monitrices?|instructors?|monitor(es)?|(cours|lecons?|stages?) (de|d) (surf|kite\w*|plongee|voile|windsurf|paddle|natation|bodyboard|apnee)|(surf|kite\w*|dive|diving|scuba|windsurf|swimming|sup) (lessons?|class(es)?|courses?|camps?)|(clases?|cursos?) de (surf|kite\w*|buceo|windsurf|natacion|paddle))\b/;
  const FIRST_LESSON_RX = /\b(premiers? cours|premiere (lecon|session|seance)|first (lesson|class|session)|primera (clase|leccion|sesion))\b/;
  const RENT_RX = /\b(louer|loue|loues|louent|locations?|rent|renting|rentals?|hire|alquilar|alquiler|alquilo|alquilan)\b/;
  const NOT_SUPERVISED_RX = /\b(je|j|tu|on|quoi|que|qu|a|faut|dois|doit|il|bien|faire) surveille\w*/g;
  /* Une fiche qui dit « sans maître-nageur », « non surveillée » : la plage n’est pas surveillée. */
  const UNSUPERVISED_RX = /\b(non surveill\w*|pas surveill\w*|sans (maitre nageur|maitres nageurs|surveillance|sauveteurs?|poste de secours)|unsupervised|unpatrolled|not (supervised|patrolled)|no lifeguards?|without (a )?lifeguards?|no vigilad\w*|sin (socorristas?|vigilancia|salvavidas))\b/;
  const SUPERVISED_RX = /\b(surveillee?s?|surveillance|sauveteurs?|maitres? nageurs?|postes? de secours|mns|lifeguard\w*|supervised|unsupervised|patrolled|unpatrolled|socorristas?|vigilad\w*|vigilancia|salvavidas|guardavidas)\b/;
  /* Dangers vivants : « y a des requins à… ? » regarde les lignes de danger des fiches. Le libellé sert aux phrases. */
  const HAZARD_RX = [
    ['shark', /\b(requins?|sharks?|tiburon(es)?)\b/, 'Requins'],
    ['jelly', /\b(meduses?|cubomeduses?|jellyfish|medusas?|physalies?|galeres? portugaises?|man o war)\b/, 'Méduses'],
    ['croc', /\b(crocos?|crocodiles?|alligators?|cocodrilos?|caimanes?)\b/, 'Crocodiles'],
    ['urchin', /\b(oursins?|sea urchins?|urchins?|erizos?)\b/, 'Oursins']
  ];
  const WHALE_SHARK_RX = /requins? baleines?|whale sharks?|tiburon(es)? ballena/g;
  const SEE_RX = /\b(voir|observer|nager avec|plonger avec|rencontrer|see|watch|swim with|dive with|ver|observar|nadar con|bucear con)\b/;
  const ATTACK_RX = /\b(attaqu\w*|mord\w*|morsures?|attacks?|bites?|bitten|ataca\w*|ataques?|muerde\w*)\b/;
  const TIDE_WORD_RX = /\b(maree\w*|mi maree|tides?|tidal|marea\w*|pleamar|bajamar)\b/;
  const TIDE_WHICH_RX = /\b(quelle maree|a quelle|montante|descendante|basse|haute|mi maree|low|high|mid|rising|falling|incoming|outgoing|dropping|pushing|which tide|what tide|best tide|que marea|baja|alta|subiendo|bajando|media marea)\b/;
  const WIND_WORD_RX = /\b(vents?|vente\w*|souffl\w*|blow\w*|sopla\w*|rafale\w*|levante|poniente|mistral|tramontane|alize\w*|thermiques?|offshore|onshore|side ?shore|winds?|windy|gust\w*|trade winds?|thermals?|vientos?|rachead\w*|rafagas?|alisios?|termic\w*|terral)\b/;
  const LEVEL_Q_RX = /\b(quel (niveau|brevet)|niveau (requis|minimum|necessaire|demande|exige)|(il )?faut (quel|un|quoi comme) (niveau|brevet)|pour quel niveau|brevets?|certifs?|certifications?|open water|padi|ssi|cmas|n[1-4]|niveau [1-4]|rescue diver|(what|which) (level|cert\w*|qualif\w*)|level (required|needed)|cert\w* (required|needed|do i need)|(need|require)\w* (a |an |any )?(cert\w*|licen[cs]e|qualif\w*)|que (nivel|certificacion|titulacion)|nivel (requerido|necesario|minimo|hace falta)|titulacion|certificacion\w*)\b/;
  const DEPTH_Q_RX = /\b(profond\w*|how deep|depths?|deep|profundidad\w*|profund[oa]s?|hond[oa]|combien de metres|cuantos metros)\b/;
  const FORECAST_RX = /\b(demain|apres demain|tomorrow|pasado manana|semaine prochaine|next week|(la )?semana que viene|proxima semana|ce week ?end|this weekend|(este|el) fin de semana|dans \d+ jours|in \d+ days|en \d+ dias|prochains jours|next (few )?days|proximos dias)\b/;
  /* « Mañana » veut dire demain, sauf dans « esta mañana », « por la mañana ». */
  const MORNING_ES_RX = /\b(esta|por la|de la|la|cada|una|toda la) manana\b/g;
  const SWELL_WORD_RX = /\b(houles?|vagues?|swells?|waves?|oleaje|olas?|mar de fondo)\b/;
  const SUIT_ASK_RX = /\b(3 2|4 3|5 4|shortys?|lycras?|maillots?|boardshorts?|top neoprene)\b/;
  const CLIMATE_RX = /\b(rechauffement|changement climatique|dereglement climatique|montee des eaux|acidification|global warming|climate change|sea level rise|calentamiento global|cambio climatico)\b/;
  const BLEACH_RX = /\b(blanchi\w*|blanchissement|bleach\w*|blanquea\w*)\b/;
  const FIRST_TRIP_RX = /\b(premier (grand )?voyage|premiere fois que (je|j|on) (pars|voyage|part)|(pars|part|partons|va|vais) (pour )?la (1ere|1re|premiere) fois|(1ere|1re|premiere) fois (a la mer|en mer|au bord de la mer|a l etranger|en voyage)|first (big )?trip|first time (travell?ing|abroad|at the (sea|beach|seaside))|primer (gran )?viaje|primera vez (en el mar|en la playa|de viaje))\b/;
  /* « Tu peux m’aider ? » : une demande d’aide, pas une question sur Poulpy. */
  const HELP_WORDS_RX = /^(aider|aides?|aidez|help|helping|ayud\w*|pourrais|pourriez|pouvez|puedes|could|would|please|plait|merci|thanks|gracias|salut|bonjour|bonsoir|hello|poulpy|stp|svp|vite|quick|monsieur|madame|mademoiselle|mister|senor|senora|usted|podria|puede|prie|kindly)$/;
  const HELP_ASK_RX = /\b(tu (peux|pourrais|veux bien|sais) m aider|peux tu m aider|pourrais tu m aider|tu m aides|(pourriez|pouvez|voudriez) vous m aider|vous (pouvez|pourriez) m aider|m aideriez vous|can you help( me)?|could you (please )?help( me)?|will you help me|would you (mind )?help(ing)? me|me puedes ayudar|puedes ayudarme|me (podria|puede|podrias) ayudar|podria ayudarme|puede ayudarme|me ayudas)\b/;
  /* « Je commence où ? » avec un sport à apprendre : le repère, puis des spots classés débutant. */
  const LEARN_WHERE_RX = /\b(c est ou|c ou|ou (ca|c est|est ce) (bien|mieux)|ou (aller|partir|faire|passer|apprendre|debuter|commencer)|where (to|can i|should i|do i|is it (good|best))|donde (aprender|empezar|ir|hacer|puedo))\b/;
  const START_WHERE_RX = /\b(je commence ou|commencer ou|ou (commencer|debuter|apprendre)|on commence ou|where (to|should i|do i|can i) (start|learn|begin)|donde (empiezo|empezar|aprender|aprendo))\b/;
  /* Saison sèche, sans pluie : des critères, lus à part. */
  const DRY_RX = /\b(saison seche|en saison seche|dry season|temporada seca|estacion seca|epoca seca)\b/;
  const NO_RAIN_RX = /\b((ou |la ou )?il (ne )?pleut pas|sans (la )?pluie|pas de pluie|peu de pluie|moins de pluie|(no|less|little|without) rain|not rainy|doesn ?t rain|sin lluvia|no llueve|poca lluvia|menos lluvia)\b/;
  const PLACE_ASK_RX = /\b(quel(le)?s? (plages?|spots?|endroits?|iles?|coins?)|which (beach|spot|place|island)\w*|que (playas?|spots?|sitios?|lugares?))\b/;
  const BABY_WATER_RX = /\b(baign\w*|eau|mer|plages?|piscines?|swim\w*|sea|water|beach\w*|oceans?|pool|banar\w*|bano|agua|mar|playas?)\b/;
  const CAN_RX = /\b(peu[tx]|peuvent|pourra\w*|puede\w*|pueden|can (he|she|they|my|a|an|i|we)|could (he|she|they))\b/;
  const SCHOOL_HOLIDAY_RX = /\b(school (holidays?|break|vacations?)|vacances scolaires|vacaciones escolares)\b/g;
  const PAST_ATTACK_RX = /\b(me suis fait|s est fait|se sont fait|t es fait|nous sommes fait|a ete|ai ete|ont ete|got|was|were|been|me mordio|le mordio|la mordio|me ha|le ha|la ha)\b/;
  /* « On arrive demain », « je pars demain » : « demain » date le départ, ce n’est pas une prévision. */
  const DEPART_RX = /\b(je pars|on part|nous partons|j arrive|on arrive|nous arrivons|je vais|on va|je serai|on sera|we arrive|we leave|we re going|were going|i m going|im going|we fly|i fly|i arrive|i leave|llego|llegamos|me voy|nos vamos|salgo|salimos)\b.{0,30}\b(demain|tomorrow|manana)\b|\b(demain|tomorrow|manana)\b.{0,12}\b(je pars|on part|on arrive|j arrive|we leave|we arrive|i leave|me voy|llego|llegamos)\b/;
  /* Une alerte météo officielle (« tsunami alert », « vigilance orange », « alerta de temporal ») : pas une notification de l’app. */
  const WEATHER_ALERT_RX = /\b((tsunami|storm|weather|cyclone|hurricane|flood|surf|shark|jellyfish|wind|gale|marine|typhoon) (alerts?|warnings?)|(alertes?|vigilances?|avis) (meteo|de tempete|tempete|cyclon\w*|tsunami|orange|rouge|jaune|submersion|vagues?|houle|orages?|inondations?|vent|requins?|de coup de vent)|vigilance (orange|rouge|jaune|vagues?|submersion)|submersion|alertas? (de |por )?(tsunami|temporal|tormenta|ciclon|huracan|tiburones|medusas|meteorologica|roja|naranja|oleaje|viento|olas)|aviso de temporal)\b/;
  /* Un courant, une baïne : la consigne publiée s’ajoute à un appel à l’aide. */
  const RIP_WORD_RX = /\b(courants?|baines?|rips?|currents?|undertow|corrientes?|resaca)\b/;
  const PREPARE_RX = /\b(prevoir|preparer|penser|oublier|avant de partir|emporter|organiser|checklist|plan|prepare|before|need|forget|preparar|antes|necesito|llevar|olvidar)\b/;
  const SOCIAL_RX = /\b(insta|instagram|reseaux sociaux|social media|socials|redes sociales|tiktok|tik tok|facebook|youtube|twitter)\b/;
  const COAST_RX = /\b(cotes? (ouest|nord|sud)|cotes? est( ou| et|$)|(east|west|north|south)(ern)? coasts?|costas? (este|oeste|norte|sur)|quelle cote|which coast|que costa|d une cote a l autre)\b/;
  const FLAG_WORD_RX = /\b(drapeaux?|flammes?|flags?|banderas?)\b/;
  const FLAG_OTHER_RX = /\b(violet\w*|mauve|noirs?|noire|orange|bleus?|bleue|blancs?|blanche|damier|purple|black|blue|white|checkered|morad[oa]s?|negr[oa]s?|naranja|azul(es)?|blanc[oa]s?)\b/;
  const FLAG_KNOWN_RX = /\b(verts?|verte|jaunes?|rouges?|green|yellow|red|verde|amarill[oa]|roj[oa])\b/;
  const SECONDS_RX = /\b(\d{1,2}) ?(s|sec|secs|secondes?|seconds?|segundos?)\b/;
  const DIFF_RX = /\b(differen\w*|diferencia\w*|versus|vs|ou bien|c est pareil|the same|lo mismo)\b/;
  const CALM_RX = /\b(sans (vagues?|houle|courant)|eaux? (calmes?|plates?|tranquilles?)|mer (calme|d huile|plate)|plages? (calmes?|tranquilles?|abritees?|protegees?)|calm (water|sea|beach\w*)|no waves|flat water|sheltered|sin olas|aguas? (tranquilas?|calmas?)|playas? (tranquilas?|calmas?)|mar en calma|shallow (water|beach\w*)|eaux? peu profondes?|peu profonde|aguas? poco profundas?|poco profunda)\b/;
  const SEA_WORD_RX = /\b(mer|plages?|oceans?|bord de mer|littoral|sea|seaside|beach\w*|mar|playas?|oceanos?)\b/;
  const LAKE_WORD_RX = /\b(lacs?|lagunes?|rivieres?|eau douce|lakes?|rivers?|freshwater|lagos?|lagunas?|rios?|agua dulce)\b/;
  const WRECK_RX = /\b(epaves?|wrecks?|shipwrecks?|pecios?|naufragios?|barcos? hundidos?)\b/;
  const NOT_DIVE_RX = /\b(sans (plonger|plongee|bouteilles?|faire de (la )?plongee)|pas de plongee|without (scuba )?diving|no (scuba )?diving|not diving|sin (bucear|buceo|botella))\b/;
  const PARTY_RX = /\b(?:a|pour|famille de|familles de|on est|nous sommes|for|family of|party of|we are|para|familia de|somos) ([2-9]|deux|trois|quatre|cinq|six|two|three|four|five|six|dos|tres|cuatro|cinco|seis)(?: personnes?| adultes?| people| persons?| adults?| personas?| adultos?)?(?! (?:ans|annees?|km|m|metres?|h|heures?|euros?|jours?|semaines?|nuits?|mois|years?|days?|weeks?|nights?|months?|anos|dias|semanas|noches|meses|pieds|feet|degres|grados|spots?|etapes?))\b/;
  /* « Une bande de quatre potes », « 3 étudiants », « four friends » : la taille du groupe. */
  const PARTY2_RX = /\b((bande|groupe|group|grupo|team|equipe) de ([2-9]|deux|trois|quatre|cinq|six|two|three|four|five|dos|tres|cuatro|cinco|seis)|([2-9]|deux|trois|quatre|cinq|six|two|three|four|five|dos|tres|cuatro|cinco|seis) (potes|amis|amies|copains|copines|friends|mates|buddies|amigos|amigas|colegas|etudiants?|etudiantes?|students|estudiantes|personnes|people|personas|adultes|adults|adultos))\b/;
  const OTHER_WORD_RX = /\b(au revoir|au secours|a l aide|socorro|auxilio|mayday|s il (te|vous) plait|svp|pardon|excuse\w*|sante|bonne nuit|bon appetit|je t aime|a bientot|goodbye|bye|please|sorry|excuse me|cheers|good night|i love you|see you|adios|por favor|perdon|salud|buenas noches|de nada|te quiero|hasta luego|oui|non|yes|no)\b/;
  const HELLO_THANKS_RX = /\b(bonjour|salut|saluer|merci|remercier|hello|hi|greet\w*|thanks?|thank you|hola|saludar|gracias)\b/;
  const WING_RX = /\b(wing ?foil\w*|wing|wings)\b/;
  const DANGER_ASK_RX = /\b(danger\w*|risqu\w*|chaud|craint|safe|unsafe|sketchy|risky|peligro\w*|segur[oa]|riesgo\w*)\b/;
  const BEST_RX = /\b(fonctionne|marche|meilleure?s?|ideale?s?|surtout|mieux|best|works?|ideal|better|mejor|funciona|sobre todo)\b/;
  /* Phrases des fiches qui parlent d’un sujet (texte de la fiche, dans la langue de l’app). */
  const TXT = {
    supervised: /\b(surveill\w*|sauveteurs?|maitres? nageurs?|postes? de secours|lifeguard\w*|supervis\w*|unsupervised|patrol\w*|unpatrolled|socorristas?|vigilad\w*|vigilancia|salvavidas|guardavidas)\b/,
    tide: /\b(maree\w*|mi maree|tides?|tidal|marea\w*|pleamar|bajamar)\b/,
    wind: /\b(vents?|vente\w*|rafale\w*|levante|poniente|mistral|tramontane|alize\w*|thermiques?|offshore|onshore|winds?|windy|gust\w*|thermals?|vientos?|ventos\w*|rachead\w*|rafagas?|alisios?|termic\w*|terral)\b/,
    depth: /\b(\d{1,3} ?(m|metres?|meters?|metros?)|profond\w*|depths?|deep\w*|profund\w*)\b/,
    cyclone: /\b(cyclon\w*|ouragans?|hurricanes?|typhons?|typhoons?|huracan(es)?|tifon(es)?|ciclon\w*)\b/,
    rain: /\b(saisons? (des pluies|humide|seche)|mousson\w*|rainy season|wet season|dry season|monsoon\w*|temporada (de lluvias|seca|humeda)|estacion (de lluvias|seca|humeda)|epoca de lluvias|monzon\w*)\b/,
    school: /\b(ecoles?|schools?|escuelas?)\b/,
    wreck: /\b(epaves?|wrecks?|shipwrecks?|pecios?)\b/,
    level: /\b(debutants?|confirmes?|experts?|experimentes?|intermediaires?|beginners?|experienced|advanced|intermediate|principiantes?|expertos?|experimentados?|avanzados?|intermedios?)\b/
  };

  const DANGLING_RX = /\b((le|ce|du) spot|(sur |de |d )?l ile|les iles|(le|du) parc|(le|du) lac|le detroit|ce courant|n? ?y est|(the|this) spot|the islands?|the park|the lake|the strait|this current|(el|este) spot|las? islas?|(el|del) parque|(el|del) lago|el estrecho|esta corriente)\b/;
  /* Continents du catalogue (champ « world ») : l’Europe réunit « eu » et « fr ». */
  const WORLD_RX = [
    ['na', /\b(amerique du nord|north america|norteamerica|america del norte)\b/, 'Amérique du Nord'],
    ['sa', /\b(amerique du sud|amerique latine|south america|latin america|sudamerica|suramerica|america del sur|latinoamerica)\b/, 'Amérique du Sud'],
    ['eu', /\b(europe|europa|european\w*|europeen\w*)\b/, 'Europe'],
    ['af', /\b(afrique|africa)\b/, 'Afrique'],
    ['as', /\b(asie|asia)\b/, 'Asie'],
    ['oc', /\b(oceanie|oceania)\b/, 'Océanie']
  ];
  /* Groupes de pays et régions françaises (liste fermée, noms du catalogue). */
  const GROUPS = [
    /* La mer Rouge et Le Cap se lisent dans les coordonnées : leurs spots ne portent pas tous ce nom dans leur fiche. Lus avant les noms. */
    { id: 'mer-rouge', first: true, rx: /\b(mer rouge|red sea|mar rojo)\b/, label: 'Mer Rouge', box: c => c.lat >= 12.4 && c.lat <= 30 && c.lon >= 32.2 && c.lon <= 43.6 },
    { id: 'le-cap', first: true, rx: /\b(cape town|ciudad del cabo|kaapstad|(au|le) cap(?! (ferret|d|de|du|vert|corse|frehel|gris|blanc|breton|skirring|town|horn|hatteras|cod|may|sounion|greco|kamenjak|maeda|creus|est|nord|sud|ouest|oriental)\b))\b/, label: 'Le Cap', box: c => c.lat >= -34.45 && c.lat <= -33.55 && c.lon >= 18.2 && c.lon <= 18.95 },
    { id: 'asie-se', rx: /\b(asie du sud est|southeast asia|south east asia|sudeste asiatico|sudeste de asia)\b/, label: 'Asie du Sud-Est',
      countries: ['Indonésie', 'Philippines', 'Thaïlande', 'Malaisie', 'Vietnam', 'Cambodge'] },
    { id: 'caraibes', rx: /\b(caraibes?|antilles|caribbean|caribe|west indies)\b/, label: 'Caraïbes',
      countries: ['Guadeloupe', 'Martinique', 'République dominicaine', 'Barbade', 'Bahamas', 'Cuba', 'Jamaïque', 'Porto Rico', 'Aruba', 'Bonaire', 'Curaçao', 'Îles Caïmans', 'Saint-Martin',
        'Saint-Barthélemy', 'Sainte-Lucie', 'Grenade', 'Dominique', 'Saint-Vincent-et-les-Grenadines', 'Îles Vierges britanniques', 'Îles Vierges des États-Unis', 'Îles Turques-et-Caïques'] },
    { id: 'amerique-centrale', rx: /\b(amerique centrale|central america|centroamerica|america central)\b/, label: 'Amérique centrale',
      countries: ['Costa Rica', 'Panama', 'Nicaragua', 'Salvador', 'Guatemala', 'Honduras', 'Belize'] },
    { id: 'bretagne', rx: /\b(bretagne|brittany|bretana)\b/, label: 'Bretagne', loc: /\b(finistere|morbihan|cotes d armor|ille et vilaine)\b|(?<!nouvelle )\bbretagne\b/, only: 'France' },
    { id: 'normandie', rx: /\b(normandie|normandy|normandia)\b/, label: 'Normandie', loc: /\b(manche|seine maritime|calvados|normandie)\b/ },
    { id: 'cote-basque', rx: /\b(cote basque|pays basque|basque country|pais vasco|euskadi)\b/, label: 'Pays basque', loc: /\b(pays basque|pyrenees atlantiques|biarritz)\b/ },
    { id: 'cote-azur', rx: /\b(cote d azur|french riviera|riviera|costa azul)\b/, label: 'Côte d’Azur', loc: /\b(var|alpes maritimes|cote d azur)\b/ },
    /* La Méditerranée se lit dans les coordonnées du catalogue : du détroit de Gibraltar au Levant, sans le golfe de Gascogne,
       la mer Noire ni la mer Rouge, et sans les lacs. */
    { id: 'mediterranee', rx: /\b(mediterranee|mediterranean|mediterraneo)\b/, label: 'Méditerranée',
      box: c => c.lat >= 30.2 && c.lat <= 45.9 && c.lon >= -5.65 && c.lon <= 36.3 && !(c.lon < 3 && c.lat > 42.9) && !(c.lat > 40.8 && c.lon > 26.5) }
  ];
  /* Autres façons de nommer un pays ou une région du catalogue (clé : nom du catalogue, normalisé pour les lieux). */
  const COUNTRY_ALIAS = [
    [/\b((?<!\b(se|lo|la|las|los|le|les|me|te|nos|como|que|quien|app|aplicacion|tu|el|ella|gente|nadie|uno) )usa|etats unis|united states|estados unidos|eeuu|the states|amerique)\b/, 'États-Unis'],
    [/\b(uk|royaume uni|united kingdom|great britain|angleterre|england|reino unido|inglaterra|gran bretana)\b/, 'Royaume-Uni'],
    [/\b(polynesie|polynesia|french polynesia|polinesia( francesa)?)\b/, 'Polynésie française'],
    [/\b(rep dom|dominican republic|republica dominicana)\b/, 'République dominicaine'],
    [/\b(ile maurice|mauritius|mauricio)\b/, 'Maurice'],
    [/\b(la reunion|reunion island|ile de la reunion|isla reunion)\b/, 'La Réunion'],
    [/\b(emirats|uae|dubai|emiratos)\b/, 'Émirats arabes unis'],
    [/\b(el salvador)\b/, 'Salvador'],
    [/\b(nz|new zealand|nueva zelanda)\b/, 'Nouvelle-Zélande'],
    [/\b(south africa|sudafrica)\b/, 'Afrique du Sud']
  ];
  /* Adjectifs de pays, reconnus seulement collés à un nom de lieu (« île grecque », « Greek island », « playa portuguesa »). */
  /* Une fiche qui dit l’eau calme, abritée ou en lagon. */
  const CALM_TXT_RX = /\b(calme\w*|abrite\w*|protege\w*|lagons?|lagoons?|sheltered|calm|tranquil\w*|eaux? plates?|sans vagues|piscines? naturelles?|natural pools?)\b/;
  const RELAX_RX = /\b(float\w*|read a book|lire un livre|bouquiner|farniente|lezarder|(se|me|nous) reposer|relax\w*|detente|se detendre|peaceful\w*|chill\w*|descansar|relajar\w*|leer un libro|flotar|tumbarse|tranquillement|tranquilamente|quietly|peacefully)\b/;
  const EXPERIENCED_RX = /\b(depuis (longtemps|des annees|\d+ ans)|for (years|a long time|\d+ years)|desde hace (anos|mucho|\d+ anos)|confirmes?|experimentes?|experienced|advanced|avanzad\w*)\b/;
  const NOT_COLD_RX = /\b(pas (trop |tres )?froide?s?|pas glaciale?s?|not (too |very )?cold|no (muy |demasiado )?fri[ao]s?)\b/;
  const FLAT_RX = /\b(flat|eau plate|plan d eau plat|flat water|agua plana|aguas planas)\b/;
  const STRONG_WIND_RX = /\b(vent fort|beaucoup de vent|bien vente\w*|vente\w*|strong winds?|windy|lots of wind|mucho viento|viento fuerte)\b/;
  /* Langues absentes du lexique, rattachées au pays qui les parle quand il est au catalogue. */
  const LANG_ALIAS = [[/\bhawai\w+/, 'États-Unis'], [/\btahiti\w+/, 'Polynésie française'], [/\bmaori\b/, 'Nouvelle-Zélande']];
  const PLACE_NOUN = /(iles?|ilots?|plages?|cotes?|spots?|coins?|villages?|criques?|eaux|mers?|islands?|beach(es)?|coasts?|isla?s?|playas?|costas?|calas?)/.source;
  const NATIONALITY = [[/(grecques?|grecs?|greek|griegas?|griegos?)/.source, 'Grèce'], [/(italiennes?|italiens?|italian|italianas?|italianos?)/.source, 'Italie'], [/(espagnoles?|espagnols?|spanish|espanolas?|espanoles?)/.source, 'Espagne'],
    [/(portugaises?|portugais|portuguese|portuguesas?|portugueses?)/.source, 'Portugal'], [/(francaises?|francais|french|francesas?|franceses?)/.source, 'France'], [/(croates?|croatian|croatas?)/.source, 'Croatie'],
    [/(thai|thais|thaies?|thailandaises?|thailandais|thailandesas?|thailandeses?)/.source, 'Thaïlande'], [/(indonesiennes?|indonesiens?|indonesian|indonesias?|indonesios?)/.source, 'Indonésie'],
    [/(philippines?|philippins?|filipinas?|filipinos?)/.source, 'Philippines'], [/(mexicaines?|mexicains?|mexican|mexicanas?|mexicanos?)/.source, 'Mexique'], [/(marocaines?|marocains?|moroccan|marroquies?)/.source, 'Maroc'],
    [/(bresiliennes?|bresiliens?|brazilian|brasilenas?|brasilenos?)/.source, 'Brésil'], [/(australiennes?|australiens?|australian|australianas?|australianos?)/.source, 'Australie'], [/(japonaises?|japonais|japanese|japonesas?|japoneses?)/.source, 'Japon'],
    [/(turques?|turkish|turcas?|turcos?)/.source, 'Turquie'], [/(egyptiennes?|egyptiens?|egyptian|egipcias?|egipcios?)/.source, 'Égypte'], [/(vietnamiennes?|vietnamiens?|vietnamese|vietnamitas?)/.source, 'Vietnam'],
    [/(sri lankaises?|sri lankais|sri lankan)/.source, 'Sri Lanka'], [/(maltaises?|maltais|maltese|maltesas?|malteses?)/.source, 'Malte'], [/(chypriotes?|cypriot|chipriotas?)/.source, 'Chypre']];
  /* « Pas trop loin de Paris » : quelques grandes villes, rattachées à leur pays (le catalogue ne mesure pas les distances). */
  const NEAR_CITY = [[/\b(paris|lyon|lille|marseille|bordeaux|toulouse|nantes|rennes|strasbourg|montpellier|nice|brest|la maison en france)\b/, 'France'], [/\b(londres|london|manchester)\b/, 'Royaume-Uni'],
    [/\b(madrid|barcelone|barcelona|seville|sevilla|valence|valencia|bilbao)\b/, 'Espagne'], [/\b(lisbonne|lisbon|lisboa|porto|oporto)\b/, 'Portugal'], [/\b(rome|roma|milan|milano|naples|napoli)\b/, 'Italie']];
  const PLACE_ALIAS = [
    [/\b(hawaii|hawai)\b/, 'hawai'], [/\b(california)\b/, 'californie'], [/\b(florida)\b/, 'floride'],
    [/\b(canary islands?|canarias|islas canarias|iles canaries)\b/, 'canaries'], [/\b(red sea|mar rojo)\b/, 'mer_rouge'],
    [/\b(sardinia|cerdena)\b/, 'sardaigne'], [/\b(sicily|sicilia)\b/, 'sicile'], [/\b(cornwall|cornualles)\b/, 'cornouailles'],
    [/\b(scotland|escocia)\b/, 'ecosse'], [/\b(wales|gales)\b/, 'pays_de_galles'], [/\b(corsica|corcega)\b/, 'corse'],
    [/\b(balearics?|balearic islands?|islas baleares)\b/, 'baleares'], [/\b(andalusia|andalucia)\b/, 'andalousie'], [/\b(creta)\b/, 'crete'],
    [/\b(madeira)\b/, 'madere'], [/\b(new south wales)\b/, 'nouvelle_galles_du_sud'], [/\b(western australia)\b/, 'australie_occidentale'],
    [/\b(mallorca|majorca)\b/, 'majorque'], [/\b(galicia)\b/, 'galice'], [/\b(asturias)\b/, 'asturies'], [/\b(cantabria)\b/, 'cantabrie'],
    [/\b(menorca|minorca)\b/, 'minorque']
  ];
  /* v18, filet : des villes sans fiche, rattachées aux spots du catalogue proches (coordonnées de la ville, rayon en km).
     « Je pars à Lisbonne » : Carcavelos, Guincho, Costa da Caparica ; « Cancún » : Isla Mujeres et le Quintana Roo. */
  const CITY_NEAR = [
    ['lisbonne', /\b(lisbonne|lisbon|lisboa)\b/, 'Lisbonne', 38.7223, -9.1393, 45],
    ['cancun', /\b(cancun)\b/, 'Cancún', 21.1619, -86.8515, 150]
  ];
  /* v19, dernières corrections : des villes sans fiche, rattachées à leur pays, pour le seul numéro d’urgence. Un lieu cité dans le
     message (« ma grand-mère s’étouffe à Málaga ») l’emporte sur le pays de l’écran et sur celui du voyage ouvert. Les noms qui sont
     aussi des mots courants (« nice », « split », « cork ») ne comptent qu’avec une majuscule, après « à », « in », « en »… Les noms
     portés par plusieurs pays (Valence, Grenade, Santiago, Saint-Denis, San José, Cartagena) n’y sont pas.
     v19, troisième passe : un nom ambigu n’est plus rattaché à un pays (Valencia : l’Espagne ou le Venezuela ; Naples : l’Italie ou
     la Floride ; Lagos, Kingston, Guadalajara, Alexandria, Plymouth, Falmouth, Aberdeen, Birmingham) ; les noms qui sont aussi des
     mots courants (Faro, le phare en espagnol ; Bordeaux, la couleur ; Rennes, les animaux ; Cologne, le parfum ; Milan, l’oiseau ;
     Capri, Bologna, Brighton, Venice, Wellington, Limerick, Fortaleza, Muscat, Santander, Porto) ne comptent qu’avec une majuscule ;
     « Cap » seul n’est plus Le Cap (« au Cap d’Agde », « Cap Ferret ») : seulement « Le Cap », « Cape Town », « Ciudad del Cabo ». */
  const SOS_CITY = [
    ['France', 'saint_martin_de_re|st_martin_de_re|ile_de_re|ars_en_re|rivedoux|paris|lyon|marseille|antibes|saint_tropez|toulon|montpellier|perpignan|toulouse|arcachon|la_rochelle|royan|nantes|brest|saint_malo|quimper|lorient|lille|strasbourg|grenoble|ajaccio|bastia|calvi|porto_vecchio|bonifacio|bayonne|anglet|saint_jean_de_luz|le_havre|deauville|cherbourg|dunkerque|caen|dijon|reims|nimes|avignon|aix_en_provence|la_ciotat|frejus|saint_raphael|hyeres|la_grande_motte|les_sables_d_olonne|pornic|la_baule|saint_nazaire|niza|marsella|burdeos|tolon|perpinan'],
    ['Espagne', 'madrid|barcelone|barcelona|malaga|marbella|torremolinos|fuengirola|nerja|estepona|seville|sevilla|alicante|benidorm|murcie|murcia|almeria|bilbao|saint_sebastien|san_sebastian|donostia|gijon|oviedo|la_corogne|a_coruna|la_coruna|vigo|palma_de_majorque|palma_de_mallorca|tarragone|tarragona|salou|gerone|girona|lloret_de_mar|sitges|saragosse|zaragoza|las_palmas|santa_cruz_de_tenerife|puerto_de_la_cruz|cadix|cadiz|huelva|algesiras|algeciras|torrevieja|calpe|denia|javea'],
    ['Portugal', 'oporto|albufeira|portimao|funchal|coimbra|cascais|sintra|aveiro|braga|setubal|tavira|vilamoura'],
    ['Italie', 'rome|roma|milano|napoli|napoles|venise|venezia|venecia|firenze|florencia|genova|genoa|palerme|palermo|catane|catania|bari|cagliari|turin|torino|bologne|sorrente|sorrento|amalfi|positano|rimini|trieste|olbia|alghero|taormina|la_spezia'],
    ['Grèce', 'athenes|athens|atenas|thessalonique|thessaloniki|heraklion|iraklion|la_canee|chania|rhodes|rodos|mykonos|santorin|santorini|corfou|corfu|zante|zakynthos|naxos|paros|le_piree|piraeus'],
    ['Croatie', 'dubrovnik|zagreb|zadar|pula|rovinj|hvar|makarska|sibenik|rijeka'],
    ['Royaume-Uni', 'londres|london|manchester|liverpool|edimbourg|edinburgh|edimburgo|glasgow|bristol|newquay|cardiff|belfast|bournemouth|penzance'],
    ['Irlande', 'dublin|galway'],
    ['Maroc', 'marrakech|marrakesh|marraquech|casablanca|rabat|agadir|essaouira|tanger|tangier'],
    ['Tunisie', 'tunis|sousse|hammamet|djerba|monastir'],
    ['Égypte', 'le_caire|cairo|el_cairo|hurghada|charm_el_cheikh|sharm_el_sheikh|marsa_alam|dahab|alexandrie|louxor|luxor'],
    ['Turquie', 'istanbul|estambul|antalya|bodrum|izmir|fethiye|marmaris|alanya'],
    ['Thaïlande', 'bangkok|phuket|krabi|pattaya|chiang_mai|koh_samui|ko_samui|koh_tao|ko_tao|koh_phangan|hua_hin|ao_nang'],
    ['Indonésie', 'jakarta|denpasar|ubud|canggu|kuta|seminyak|sanur|nusa_dua|yogyakarta'],
    ['Philippines', 'manille|manila|cebu|boracay|puerto_princesa|dumaguete|moalboal'],
    ['Mexique', 'ciudad_de_mexico|mexico_city|playa_del_carmen|tulum|puerto_escondido|puerto_vallarta|oaxaca|cabo_san_lucas|los_cabos|cozumel|acapulco|mazatlan'],
    ['États-Unis', 'new_york|los_angeles|san_diego|san_francisco|miami|honolulu|waikiki|huntington_beach|malibu|santa_monica|chicago|boston|seattle|las_vegas|key_west'],
    ['Canada', 'montreal|toronto|vancouver|tofino'],
    ['Australie', 'melbourne|brisbane|perth|gold_coast|byron_bay|noosa|hobart'],
    ['Nouvelle-Zélande', 'auckland|christchurch|queenstown'],
    ['Brésil', 'rio_de_janeiro|sao_paulo|florianopolis|recife|buzios'],
    ['Afrique du Sud', 'cape_town|ciudad_del_cabo|durban|johannesburg|port_elizabeth'],
    ['Japon', 'tokyo|osaka|kyoto|naha|hiroshima|fukuoka|sapporo'],
    ['Sri Lanka', 'colombo|galle|kandy|mirissa|weligama|hikkaduwa'],
    ['Vietnam', 'hanoi|ho_chi_minh|saigon|da_nang|nha_trang|hoi_an|phu_quoc'],
    ['Malte', 'la_valette|valletta|sliema'],
    ['Chypre', 'nicosie|nicosia|limassol|larnaca|paphos|ayia_napa'],
    ['Pérou', 'cusco|cuzco'], ['Chili', 'valparaiso|vina_del_mar'], ['Argentine', 'buenos_aires|mar_del_plata'], ['Uruguay', 'montevideo|punta_del_este'],
    ['Colombie', 'bogota|medellin|santa_marta'], ['Équateur', 'quito|guayaquil'], ['Sénégal', 'dakar'], ['Kenya', 'nairobi|mombasa'], ['Tanzanie', 'dar_es_salaam'],
    ['Inde', 'mumbai|bombay|new_delhi|delhi'], ['Émirats arabes unis', 'dubai|abou_dabi|abu_dhabi'], ['Israël', 'tel_aviv|eilat|jerusalem'], ['Jordanie', 'aqaba|amman'],
    ['Oman', 'mascate'], ['Cuba', 'la_havane|havana|la_habana|varadero'], ['République dominicaine', 'punta_cana|saint_domingue|santo_domingo'], ['Jamaïque', 'montego_bay'],
    ['Bahamas', 'nassau'], ['Danemark', 'copenhague|copenhagen'], ['Pays-Bas', 'amsterdam|rotterdam|la_haye|scheveningen'], ['Allemagne', 'berlin|hambourg|hamburg|hamburgo|munich|francfort|frankfurt'],
    ['Norvège', 'oslo|bergen'], ['Islande', 'reykjavik'], ['Suède', 'stockholm|goteborg|gothenburg'], ['Finlande', 'helsinki'], ['Pologne', 'varsovie|warsaw|gdansk|cracovie|krakow'],
    ['Suisse', 'geneve|geneva|zurich|lausanne'], ['Autriche', 'vienna|wien'], ['Hongrie', 'budapest'], ['Slovénie', 'ljubljana|piran'], ['Monténégro', 'kotor|budva'],
    ['Malaisie', 'kuala_lumpur|langkawi|penang'], ['Taïwan', 'taipei'], ['Chine', 'pekin|beijing|shanghai'], ['Corée du Sud', 'seoul|busan'], ['Cambodge', 'phnom_penh|siem_reap|sihanoukville'],
    ['Fidji', 'nadi|suva'], ['Polynésie française', 'papeete'], ['Nouvelle-Calédonie', 'noumea'], ['Guadeloupe', 'pointe_a_pitre'], ['Martinique', 'fort_de_france'], ['Barbade', 'bridgetown'],
    ['Aruba', 'oranjestad'], ['Curaçao', 'willemstad'], ['Honduras', 'roatan']
  ].map(([c, list]) => [c, new RegExp('\\b(' + list.replace(/_/g, ' ') + ')\\b')]);
  /* Les noms à majuscule, après « à », « in », « en »… (expressions régulières : ce ne sont pas des textes à traduire). */
  const CAP_PRE = /(?:^|[\s’'])(?:à|a|au|in|en|at|near|from|de|du|to|vers|près de|cerca de)\s+/, CAP_POST = /(?![\p{L}’'-]|[\s-]+[A-ZÀ-Ý])/;
  const SOS_CITY_CAP = [['France', /Nice|Sète|Cannes|Menton|Cassis|Vannes|Bordeaux|Rennes/], ['Italie', /Florence|Pise|Pisa|Gênes|Milan|Milán|Capri|Bologna|Venice/], ['Croatie', /Split/],
    ['Irlande', /Cork|Limerick/], ['Maldives', /Malé|Male/], ['Australie', /Sydney|Adelaide|Darwin|Cairns/], ['États-Unis', /Orlando/], ['Pérou', /Lima/], ['Maroc', /Fès|Fes|Fez/],
    ['Portugal', /Faro|Porto/], ['Espagne', /Santander/], ['Royaume-Uni', /Brighton/], ['Nouvelle-Zélande', /Wellington/], ['Brésil', /Fortaleza/], ['Oman', /Muscat/],
    ['Allemagne', /Cologne/]]
    .map(([c, rx]) => [c, new RegExp(CAP_PRE.source + '(?:' + rx.source + ')' + CAP_POST.source, 'u')])
    /* Le Cap : écrit « Le Cap », jamais suivi d’un autre nom (« le Cap Ferret », « le Cap d’Agde ») ; « Cape Town » et « Ciudad del
       Cabo » sont dans la liste sans majuscule. */
    .concat([['Afrique du Sud', /(?:^|[^\p{L}])[Ll]e Cap(?![\p{L}’'-]|\s+(?:(?:d|de|du|des)(?![\p{L}])|[A-ZÀ-Ý]))/u]]);
  const kmBetween = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  /* Noms portés par plusieurs spots du catalogue, faits de mots courants : [nom normalisé, libellé] (le tiret bas tient lieu d’espace :
     un nom propre, pas un texte à traduire). */
  const SHARED_NAMES = [['blue_hole', 'Blue_Hole']].map(x => x.map(k => k.replace(/_/g, ' ')));
  const REGION_KEYS = new Set(PLACE_ALIAS.map(x => x[1].replace(/_/g, ' ')));
  /* Régions dont le nom change d’une langue à l’autre (« Canaries », « Canary Islands », « Canarias ») : écrites ici pour
     être traduites comme les autres textes, puis affichées dans la langue de l’app (libellé d’un lieu, tr(label)). */
  const REGION_NAMES = ['Lisbonne', 'Cancún', 'Minorque', 'Canaries', 'Majorque', 'Sardaigne', 'Sicile', 'Cornouailles', 'Écosse', 'Pays de Galles', 'Andalousie', 'Crète', 'Madère', 'Açores', 'Nouvelle-Galles du Sud', 'Galice', 'Asturies', 'Cantabrie', 'Floride', 'Bornéo'];
  /* Autres noms d’un spot (identifiant du catalogue). Le tiret bas tient lieu d’espace : ce ne sont pas des textes à traduire. */
  const SPOT_ALIAS = { jbay: ['j_bay', 'jeffreys', 'jeffreys_bay', 'jeffrey_s_bay'], teahupoo: ['teahupo', 'chopes'], pipeline: ['banzai', 'pipe'], puerto: ['escondido', 'puerto_escondido', 'zicatela'],
    lapalmyre: ['royan', 'pontaillac'], capferret: ['ferret', 'cap_ferret'], lafitenia: ['saint_jean_de_luz', 'st_jean_de_luz'], guethary: ['parlementia'], anchorpoint: ['taghazout'], latranche: ['la_tranche'], latorche: ['torche'], lemorne: ['le_morne'],
    cloud9: ['siargao', 'cloud_nine'], skeletonbay: ['skeleton'], mavericks: ['maverick'], snapper: ['superbank'], mardelplata: ['mar_del'], puntadelobos: ['pichilemu'],
    puntaroca: ['la_libertad'], waikiki: ['honolulu'], brothers: ['brothers_islands', 'brother_islands', 'iles_brothers', 'islas_brothers'], floripa: ['florianopolis', 'floripa'], supertubos: ['peniche'], biarritz: ['biarritz', 'cote_des_basques'], uluwatu: ['ulu'] };

  /* Mots courants : jamais pris pour un nom de spot, ni rapprochés d’un nom par tolérance aux fautes. */
  const COMMON = new Set((/plage|plages|beach|beaches|playa|playas|praia|point|pointe|punta|ponta|baie|bahia|port|porto|puerto|cap|cape|cabo|ile|iles|island|islands|isla|islas|lac|lake|lago|reef|recif|grande|grand|petit|petite|saint|sainte|santa|santo|san|nord|sud|est|ouest|north|south|east|west|main|blue|bleu|bleue|blanc|blanche|white|black|noire|noir|rouge|rocks|rock|roche|rocher|rochers|national|parc|park|parque|reserve|marine|marin|cote|coast|costa|mer|sea|ocean|oceano|monde|world|vieux|vieille|pass|passe|right|left|droite|gauche|hole|trou|wreck|epave|cave|grotte|lagoon|lagon|laguna|village|ville|city|kite|surf|diving|dive|paradise|sunset|sunrise|secret|public|publique|river|riviere|rio|mont|mount|monte|lighthouse|phare|faro|faros|farol|faroles|pier|jetee|harbour|harbor|centre|center|centro|club|house|home|garden|jardin|paradis|pirate|pirates|coral|corail|shark|sharks|turtle|tortue|dolphin|whale|manta|first|second|third|bonne|bonnes|vague|vagues|waves|wave|olas|spot|spots|pays|country|partir|aller|voyage|voyages|trip|trips|viaje|viajes|quand|comment|pourquoi|where|when|which|donde|cuando|quel|quelle|quels|quelles|avec|pour|dans|sans|sous|chez|entre|vers|plus|moins|tres|trop|bien|aussi|alors|apres|avant|pendant|depuis|encore|toujours|jamais|merci|bonjour|salut|hello|thanks|hola|gracias|please|faire|fait|faut|peux|peut|veux|veut|dois|sais|suis|sont|avoir|etre|have|what|that|this|with|from|your|about|there|their|would|could|should|para|como|esta|este|estos|pero|porque|tengo|tiene|quiero|puedo|meteo|weather|tiempo|saison|season|temporada|niveau|level|nivel|danger|dangers|safety|securite|seguridad|conditions|condiciones|matin|soir|jour|jours|semaine|semaines|mois|annee|week|weeks|month|months|year|dias|semana|semanas|meses|budget|prix|price|precio|eau|water|agua|vent|wind|viento|houle|swell|maree|marees|tide|tides|marea|froid|froide|chaud|chaude|cold|warm|fria|caliente|famille|family|familia|enfant|enfants|kids|ninos|debutant|debutants|debutante|beginner|beginners|principiante|expert|experts|facile|facil|easy|idee|idees|ideas|conseil|conseils|advice|tips|autre|autres|other|otros|meilleur|meilleure|meilleurs|meilleures|best|better|mejor|mejores|super|genial|great|cool|nice|parfait|perfect|vraiment|really|juste|just|solo|seulement|only|petits|petites|grands|grandes|small|large|little|pequeno|sable|sand|arena|soleil|sunny|playa|tropical|local|locale|locals|maison|hotel|camping|hostel|route|road|avion|plane|train|vol|flight|vuelo|ete|hiver|printemps|automne|summer|winter|spring|autumn|verano|invierno|primavera|otono|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|planche|board|tabla|combinaison|wetsuit|traje|materiel|gear|equipo|plongee|baignade|paddle|kayak|snorkeling|kitesurf|windsurf|bodyboard|poulpy|buddy|nager|surfer|voir|visiter|visit|visitar|manger|dormir|sleep|eat|comer|culture|cultura|monnaie|currency|moneda|urgence|urgences|emergency|emergencia|secours|rescue|numero|number|faune|animaux|animals|animales|poisson|poissons|fish|peces|tortues|dauphins|requins|baleines|turtles|dolphins|whales|ensuite|there|here|aqui|alla|maintenant|aujourd|today|ahora|demain|tomorrow|manana|prochain|prochaine|next|proximo|dernier|derniere|last|ultimo|cherche|looking|busco|trouve|find|montre|show|donne|give|dime|parle|tell|about|sobre|chose|thing|cosa|quelque|quelques|some|algun|alguna|algunos|temps|time|hora|heure|heures|hours|horas|court|long|longue|corto|largo|depart|departs|sejour|sejours|vacances|holiday|holidays|vacation|vacaciones|turquoise|turquoises|turquesa|turquesas/).source.split('|')
    /* Mots courants ou prénoms qui restent d’un nom de spot (« Sainte-Anne », « The Peak », « Cable Beach ») : le nom entier seul désigne le spot. */
    .concat(/paris|anne|anchor|barbe|barra|baths|blanca|blanco|bonita|bonito|bord|break|cable|canoe|case|casino|cathedrale|chalets|champagne|cloud|coco|come|corner|croix|cruz|crystal|desert|diamant|dunes|epaves|forte|garde|goat|gold|golden|john|juan|killers|lances|limon|locos|lookout|louis|madre|magnetic|malo|maria|marie|martin|mole|morte|norte|padre|paloma|pasta|peak|pigeon|pins|piste|plata|pollo|rainbow|raies|restaurants|roca|rosa|rosario|sail|sandy|sauvage|scramble|seal|segunda|sentier|short|sillon|steps|terre|town|tunnels|verte|vela|agnes|andres|marcos|sebastian|francois|marguerite|magdalena|teresa|giulia|isabela|carola|aurora|barbara|douglas|oswald|catalina|brothers|boulders|surfers|jellyfish|shipwreck|stingray|grotto|freshwater|colegio|flamenco|souffleur|conche|concha|cochons|creole|palmas|palmar|perdiz|piramides|ventana|orientale|hood|inch|moule|mafia|sal|bol|rata|ilha|keys|anse|apoyo|hermosa|linda|lindo|bonne|beau|belle|belles|jolie|pretty|beautiful|nice|lovely|hermoso|bonitas|bonitos|tranquila|tranquilo|calme|quiet|marche|marcher|marchent|fonctionne|fonctionner|cherche|chercher|trouver|montrer|regarder|penser|manger|rester|passer|plonger|voyager|decouvrir|visiter|profiter/.source.split('|')));

  /* v19, troisième passe : des clés de l’index qui sont aussi des noms communs en français, en anglais, en espagnol ou en portugais
     (« la mare », « un pozo », « unos perros », « un cólico », « a mile out », « la salle de bains »). Dans un message de sécurité,
     écrites sans majuscule, elles ne désignent ni un spot ni un pays : le numéro vient alors du voyage ouvert, de l’écran ou du 112.
     Ailleurs (une recherche, « Pipe » ou « Jaws » pour un surfeur), elles gardent leur spot. */
  const WEAK_GEO = new Set(('bains|barriere|bled|gland|havre|manche|mare|passage|tranche|vallon|esperance|huttes|estacade|lunaire|colombier|cavaliers|' +
    'ermitage|salines|morne|bells|inlet|jaws|mile|pipe|snapper|strand|skeleton|squeaky|cocoa|maverick|mavericks|prevent|manly|pozo|toro|lobos|perros|gatas|' +
    'rincon|salinas|restinga|romo|nevada|canteras|tonel|gorda|galera|medano|flores|matanzas|marmol|colico|damas|choco|gringo|escondido|puntilla|lima|pipa|' +
    'prata|preta|ouro|carneiros|ribeira|pelosa|roques').split('|'));
  const ARTICLE = /^(la|le|les|l|el|los|las|the|de|du|des|d|del|da|do|dos|di|of|a|al|en|sur|y|e|et|and)$/;

  /* Animaux cherchés (« où voir des tortues ? ») : mot de la question, puis motif cherché dans les noms d’espèces
     (français, normalisés) des zones de l’onglet Nature et dans le champ « fauna » des spots. */
  const ANIMAL_RX = [
    ['requin_baleine', /\b(requins? baleines?|whale sharks?|tiburon(es)? ballena)\b/, 'Requins-baleines'],
    ['manta', /\b(raies? mantas?|mantas?|manta rays?|mantarrayas?)\b/, 'Raies manta'],
    ['tortue', /\b(tortues?|turtles?|tortugas?)\b/, 'Tortues'],
    ['dauphin', /\b(dauphins?|dolphins?|delfin(es)?)\b/, 'Dauphins'],
    ['orque', /\b(orques?|orcas?|killer whales?|epaulards?)\b/, 'Orques'],
    ['baleine', /\b(baleines?|(?<!killer )whales?|ballenas?)\b/, 'Baleines'],
    ['phoque|otarie', /\b(phoques?|otaries?|seals?|sea lions?|focas?|lobos? marinos?)\b/, 'Phoques et otaries'],
    ['manchot', /\b(manchots?|pingouins?|penguins?|pinguinos?)\b/, 'Manchots'],
    ['poisson_clown', /\b(poissons? clowns?|clown ?fish|nemo|pez payaso|peces payaso)\b/, 'Poissons-clowns'],
    ['requin', /\b(requins?|sharks?|tiburon(es)?)\b/, 'Requins']
  ];

  /* Intentions : [identifiant, motif, poids]. Le score le plus haut gagne ; à égalité, l’ordre de PRIORITY. */
  const INTENT_RX = [
    ['emergency', /\b(urgences?|secours|samu|pompiers?|ambulance|emergenc\w*|rescue|coast ?guards?|emergencias?|socorro|rescate|salvamento|guardacostas|noyades?|se noie|drowning|ahoga\w*|au secours|a l aide|sos|qui appeler|who (do i|to) call|a quien llam\w*|numero (a|que) (appeler|llamar))\b/, 5],
    ['medical', /\b(rhumes?|enrhum\w*|sinusites?|otites?|mal aux oreilles|(have|got|with|has) (a cold|the flu|flu)|congested|resfriad\w*|gripe|otitis|(me|te|le|la|lo|nos) pico|piqu\w*|piqures?|morsures?|mordue?s?|blesse\w*|blessures?|coupures?|saigne\w*|malaises?|medecin|docteur|hopital|medicaments?|soigner|douleurs?|vomi\w*|brulures?|brule\w*|coups? de soleil|decompression|fievre|fourmillement\w*|picotements?|engourdi\w*|articulations?|vertiges?|paliers?|narcose|accident de plongee|profondeur max\w*|stings?|stung|bitten|injur\w*|wounds?|bleed\w*|doctor|hospital|medicines?|decompress\w*|picad\w*|picar\w*|mordid\w*|mordeduras?|heridas?|sangr\w*|medico|medicina|descompresion|quemaduras?|first aid|premiers secours|primeros auxilios|allergi\w*|alergi\w*|hypothermi\w*|hipotermi\w*|insolation|sunstroke|sun ?burn\w*|(quemad\w+|quemo) (con|por|del|al) (el )?sol|quemaduras? (solar(es)?|del? sol)|fever|feverish|fiebre|tingling|numb\w*|joint pain|joints? (hurt|ache)\w*|dizz\w+|hormigueo\w*|entumec\w*|articulaciones|mal (au|aux|a la|de) (ventre|dos|tete|oreilles?|mer)|sea ?sick\w*|mareo|avale\w* (de l eau|la tasse|beaucoup d eau)|bue? la tasse|boit la tasse|tousse\w*|respire mal|du mal a respirer|swallow\w* (some |a lot of |too much |lots of )?(sea ?|salt ?)?water|coughing|trouble breathing|trag\w+ agua|tose|tosiendo|le cuesta respirar)\b/, 4],
    ['safety', /\b(danger\w*|securite|risqu\w*|prudent\w*|prudence|safe|safety|unsafe|hazards?|risks?|risky|peligro\w*|segur\w*|riesgos?|quoi surveiller|a surveiller|faire attention|attention a|watch out|careful|cuidado|precaucion\w*)\b/, 3],
    ['safety', /\b(il y a du monde|trop de monde|beaucoup de monde|affluence|foule|bonde\w*|crowd\w*|busy|mucha gente|masificad\w*|surveille\w*|sauveteurs?|sauvetage|maitres? nageurs?|postes? de secours|drapeaux?|baines?|courants?|requins?|meduses?|crocodiles?|rip ?currents?|rips?|sharks?|jellyfish|lifeguards?|flags?|corrientes?|tiburon\w*|medusas?|socorristas?|banderas?)\b/, 2],
    ['when', /\b(quand|a quelle (periode|epoque|saison)|quelle (est la )?(meilleure |bonne )?(saison|periode|epoque)|meilleure? (saison|periode|epoque|moment|mois)|meilleurs mois|quel(s)? (est le |sont les )?(meilleurs? )?mois|bonne (saison|periode)|best (time|season|months?)|when|what (time of year|season|month)|which months?|good time|cuando|mejor (epoca|temporada|momento|mes)|mejores meses|que (epoca|temporada|mes)|en que (mes|epoca))\b/, 3],
    ['when', /\b(saisons?|seasons?|temporadas?)\b/, 1],
    ['where', /(^(ou|where|donde|adonde)\b)|\b(ou (partir|aller|surfer|plonger|nager|voyager|faire|pratiquer|trouver|debuter|apprendre|kiter|pagayer|se baigner|voir|observer|est ce)|quel(le)?s? (sont les )?(meilleurs? |bons? |beaux? )?(spots?|destinations?|plages?|endroits?|coins?|pays|iles?)|un (bon |beau |super |petit )?(spot|endroit|coin)|des (bons |beaux |super )?(spots|endroits|coins|idees)|destinations?|conseill\w*|recommand\w*|meilleurs? spots?|top spots?|meilleures? vagues|plus belles vagues|best (big )?waves|mejores olas|where|which (spots?|beach\w*|places?|destinations?|countr\w*|islands?)|best (spots?|beach\w*|places?|destinations?)|good (spots?|places?)|a (good |nice |great )?(spot|place)|some (spots|ideas|places)|recommend\w*|find me|show me|donde|adonde|que (spots?|playas?|destinos?|lugares?|sitios?|pais\w*|islas?)|mejores (spots?|playas?|destinos?|lugares?|sitios?)|un (buen )?(lugar|sitio|destino|spot)|recomiend\w*|recomendar\w*|ensename|muestrame|montre moi|aide moi a choisir|choisir (un|mon) spot|help me (choose|pick|find)|ayudame a elegir)\b/, 3],
    ['where', /\b(spots?|combien de (spots|plages)|how many (spots|beaches)|cuant[oa]s (spots|playas)|idees?|propose\w*|suggest\w*|suggere\w*|je cherche|on cherche|envie d\w*|j aimerais|je voudrais|je veux|on veut|on aimerait|looking for|i want|we want|i d like|id like|algun\w*|busco|buscamos|quiero|queremos|me gustaria)\b/, 1],
    ['conditions', /\b(meteo|conditions?|previsions?|vagues? (aujourd ?hui|du jour|en ce moment|demain)|temps qu il fait|il fait (beau|chaud|froid)|temperatures?|eau (est )?(froide|bonne)|l eau est|weather|forecasts?|water temp\w*|how (warm|cold)|is the water|waves today|surf report|clima|pronostico|oleaje|temperatura\w*|agua (esta )?fria|como estan las olas|il fait combien|combien (il fait|de degres)|quel temps|how (hot|warm|cold) is it|what s the weather|cuantos grados|que tiempo hace)\b/, 3],
    ['conditions', /\b(ca marche|ca donne|ca rentre|is it (working|firing|pumping)|esta funcionando)\b/, 2],
    ['conditions', /\b(eau|water|agua|houle|vent|venteux|vagues?|froide?|swell|wind|windy|waves?|cold|olas?|viento|fria|frio|aujourd ?hui|today|hoy|demain|tomorrow|ce matin|this morning|esta manana|en ce moment|right now|ahora)\b/, 1],
    ['tides', /\b(marees?|coefficients?|coef|tides?|tidal|mareas?|pleamar|bajamar)\b/, 3],
    ['budget', /\b(budgets?|presupuestos?|prix|cout\w*|coute\w*|combien (ca )?coute|tarifs?|prices?|costs?|expensive|how much|precios?|cuanto cuesta|cuesta\w*|caro|chere?s?|logements?|hebergements?|ou dormir|dormir|accommodation|hostels?|where to stay|alojamientos?|donde dormir|la nuit|per night|por noche)\b/, 3],
    ['trip', /\b(voyages?|voyager|sejours?|itineraires?|road ?trips?|surf ?trips?|trips?|escapades?|travel\w*|journey|itinerar\w*|viajes?|viajar|escapadas?|etapes?|checklist)\b/, 3],
    ['trip', /\b(vacances|week ?end|organis\w*|planifi\w*|prepar\w*|holidays?|vacations?|planning|plan|vacaciones|planear|planificar|organizar)\b/, 1],
    ['practical', /\b(monnaies?|devises?|argent|prises?( electriques?)?|adaptateurs?|voltage|conduite|conduire|conduit|roule\w*|cote de la route|infos? pratiques?|pratiques?|formalites?|currency|money|plugs?|sockets?|adapters?|outlets?|driv\w*|which side|practical( info)?|monedas?|dinero|enchufes?|adaptador\w*|conducir|conducen|informacion practica|langues? parlees?|quelles? langues?|parle t on|on parle quoi|languages?|spoken|idiomas?|se habla|visas?|visados?|passeports?|passports?|pasaportes?|vaccin\w*|vacunas?)\b/, 3],
    ['culture', /\b(cultur\w*|coutumes?|traditions?|dire (bonjour|merci|salut)|on dit (merci|bonjour|salut|au revoir) comment|(merci|bonjour|salut|au revoir) (ca |cela )?se dit comment|(merci|bonjour) c est comment|how do (they|people|locals) say (thanks|thank you|hello|hi)|como (se )?dicen (gracias|hola)|comment (dit on|on dit|dire|saluer|remercier)|bonjour en|merci en|saluer|mots? (du pays|a connaitre|utiles?)|mots? (de|d|en|du) \w+ (a connaitre|utiles?|a savoir)|quelques mots|plats? (typiques?|locaux|local|du pays|a gouter)|quel plat|un plat|specialites?|manger|mange|mangent|on mange|gastronomie|cuisine locale|gouter|fetes?|festivals?|carnavals?|bon geste|a respecter|politesse|us et coutumes|how (do|can|would|should) (you|i|we|u|they) say|how to say|say (hello|thanks|thank you)|(useful|few|some) (words|phrases)|what do (people|ppl|they|locals) eat|hello in|thank you in|greet\w*|customs?|etiquette|food|dish\w*|eat|festivals?|celebrat\w*|como se dice|como (digo|decir)|decir (hola|gracias)|palabras? (utiles?|basicas?)|(se|que) comen?|hola en|gracias en|saludar|costumbres?|comidas?|platos? tipicos?|que comer|comer|gastronomia|fiestas?|tipicos?)\b/, 3],
    ['fauna', /\b(faune|animaux|animal|especes?|poissons?|tortues?|dauphins?|baleines?|raies?|mantas?|phoques?|otaries?|manchots?|coraux|corail|vie marine|biodiversite|wildlife|animals?|species|fish|turtles?|dolphins?|whales?|rays?|seals?|penguins?|corals?|marine life|sea life|fauna|animales|peces|pez|tortugas?|delfin(es)?|ballenas?|rayas?|focas?|vida marina|nature|naturaleza|requins? baleines?|whale sharks?)\b/, 3],
    ['fauna', /\b(requins?|sharks?|tiburon\w*|meduses?|jellyfish|medusas?|recifs?|reefs?|arrecifes?|observer|qu est ce qu on (voit|croise)|what can (i|we) see|que se ve)\b/, 1],
    ['gear', /\b(materiel|equipements?|3 2|4 3|5 4|combi(naisons?|s)?|neoprene|shorty|lycra|quelle planche|wetsuits?|gear|equipment|what to (bring|pack|wear)|packing|quoi (emporter|emmener|prendre|mettre)|dans (mon|le|ma) (sac|valise)|mon sac|ma valise|chaussons|palmes|leash|traje\w*|neopreno|equipo|que llevar|maleta|mochila|aletas|liste (de|du) (depart|materiel)|avant de partir|before (i go|leaving|going)|antes de (ir|salir)|(je dois|faut il|il faut|on doit|dois je) (emporter|prendre|mettre|emmener|apporter|prevoir)|emporter|emmener|apporter|prendre quoi|quoi prevoir|what (should|do|shall|must) (i|we) (bring|pack|wear|take)|what to take|things to (bring|pack)|que (llevo|llevamos|me llevo|debo llevar|hay que llevar|meto en la maleta|me pongo))\b/, 3],
    ['gear', /\b(planches?|boards?|tablas?|sac|valise)\b/, 1],
    ['compare', /\b(compar\w*|differences?|lequel|laquelle|versus|vs|which (is|one)|cual( es)? mejor|diferencias?)\b/, 3],
    ['progress', /\b(ma progression|mes xp|xp|mes points|my (level|progress|xp|points)|mi (progreso|nivel)|ou en est ma progression)\b/, 4],
    ['who', /\b(qui es tu|tu es qui|t es qui|t es quoi|vraie personne|personne reelle|real person|chat ?gpt|gpt|siri|alexa|persona real|tu es quoi|tu t appelles comment|comment (tu )?t appelles( tu)?|c est quoi ton (nom|prenom)|(un|une) (vraie? )?(humaine?|robot|machine|ia)|vraie? humaine?|(what s|what is|whats) your name|a real (person|human|octopus)|(a|an) (human|robot|machine|bot)|cual es tu nombre|(un|una) (humano|robot|maquina)( real| de verdad)?|c est quoi poulpy|qui est poulpy|tu fais quoi|que sais tu faire|tu sais faire quoi|a quoi tu sers|tu (peux|sais) faire quoi|que peux tu faire|comment tu (marches|fonctionnes)|presente toi|ton nom|es tu (un|une)|tu es (un|une) (robot|ia|humain|machine|programme|bot)|(une |l )?intelligence artificielle|(t es|tu es|es tu|c est) (une )?ia|artificial intelligence|are (you|u) (an |a )?(ai|a\.i|bot|chatbot)|(an|a) ai|inteligencia artificial|eres (una )?ia|chatbot|who are you|what are you|what can you do|what do you do|are you (a|an|human|real)|your name|quien eres|que eres|que puedes hacer|que sabes hacer|eres (un|una|humano|real)|tu nombre|como te llamas|comment tu t appelles)\b/, 3],
    ['learn', /\b(comment (debuter|commencer|apprendre|bien|progresser)|pour (debuter|commencer|apprendre|progresser)|conseils? pour|astuces?|technique|how (to|do i) (start|learn|begin|get better|improve)|tips? (for|to)|como (empezar|aprender|iniciar|mejorar)|consejos? para|trucos?)\b/, 2]
  ];
  const PRIORITY = ['emergency', 'medical', 'risk', 'fit', 'safety', 'compare', 'when', 'where', 'conditions', 'tides', 'budget', 'trip', 'practical', 'culture', 'fauna', 'gear', 'help', 'progress', 'spot', 'country', 'learn', 'who'];
  const SMALLTALK_RX = [
    /* v18 : blague, âge, goûts, humeur, rire, compliment. Ces politesses passent même avec un mot de météo (« aujourd’hui »). */
    ['joke', /\b(blagues?|histoires? droles?|fais moi rire|une vanne|jokes?|make me laugh|something funny|chistes?|hazme reir|algo gracioso)\b/],
    ['age', /\b(quel age (as tu|tu as|t as|a poulpy)|(tu as|t as) quel age|ton age|how old are (you|u)|your age|cuantos anos tienes|que edad tienes|tu edad)\b/],
    ['food', /\b((ton|tes|your|tu|tus) (plats?|repas|nourriture|foods?|dish|meals?|comidas?|platos?) (preferes?|favou?rites?|favorit[oa]s?)|favou?rite (food|dish|meal)|tu (aimes|preferes) manger quoi|qu est ce que tu (manges|aimes manger)|tu manges quoi|what do you (like to )?eat|que (comes|te gusta comer))\b/],
    ['prefer', /\b(tu preferes|preferes tu|ton (sport|spot|pays|ocean|endroit|coin) prefere|ta (plage|vague|mer|destination) preferee|do you prefer|which do you prefer|your favou?rite (sport|spot|country|ocean|beach|wave|place)|(que |cual )?prefieres|tu (deporte|spot|pais|playa|ola) (favorit[oa]|preferid[oa]))\b/],
    ['sad', /\b((je suis|j suis|chuis) (trop |tres |si |un peu |vraiment )?(triste|deprime\w*|malheureu\w+|pas bien|au bout du rouleau|degoute\w*)|ca (ne )?va pas( fort| bien| du tout)?$|j ai le (cafard|blues|moral a zero|seum)|coup de (blues|mou)|pas le moral|chagrin d amour|m a (quitte\w*|largue\w*)|i feel (so |very |really |a bit |kinda )?(sad|down|blue|low|depressed|bad|awful|terrible)|(i m|im|i am) (so |very |really |a bit )?(sad|depressed|heartbroken|feeling (sad|down|low|blue))|feeling (sad|down|low|blue)|(broke up with|dumped|left) me|estoy (muy |tan |un poco )?(triste|deprimid[oa]|mal|fatal)|me siento (muy |tan |un poco )?(triste|mal|deprimid[oa]|fatal)|me (ha dejado|dejo) mi|journee (pourrie|de merde|horrible|difficile|nulle|naze|de fou|galere)|sale journee|(bad|rough|tough|awful|horrible|terrible|crappy|shitty) day|dia (horrible|de mierda|malo|fatal|terrible)|mal dia|un dia horrible)\b/],
    ['lonely', /\b(je me sens (tres |trop |si |un peu |vraiment )?seule?|(je suis|j suis) (tout |toute |trop |tres |si )?seule?( au monde)?$|personne (ne )?m aime|j ai pas d amis?|i feel (so |very |really )?(lonely|alone)|(i m|im|i am) (so |very |really )?lonely|me siento (muy |tan )?sol[oa]|estoy (muy |tan )?sol[oa]$)\b/],
    ['bored', /\b((je|j) m ennuie|m ennuie|je m emmerde|je sais pas quoi faire|(i m|im|i am) (so |very |really )?bored|so bored|bored|me aburro|estoy aburrid[oa]|que aburrimiento)\b/],
    ['laugh', /^(l+o+l+|mdr+|ptdr+|x+d+|h[aeiu]h[aeiu]\w*|hi(hi)+|ja(ja)+\w*|je(je)+\w*|lmao+|rofl|trop drole|so funny|que gracioso|que risa)( poulpy| lol| mdr| ptdr| haha| jaja| trop drole| tres drole| so funny| que risa| que gracioso| vale| ok| okay| d accord| oui| si| yes| bueno| genial| super| trop bien| c est drole)*$/],
    ['compliment', /\b((t es|tu es|vous etes|you are|you re|youre|ur|u r|eres|sos) (trop |tres |vraiment |super |so |really |very |muy |tan |un |une |a |an |el |la |le |the )*(forte?|geniale?|top|cool|sympa|gentil|gentille|drole|marrant|rigolo|mignon|adorable|incroyable|super|parfait|intelligent|malin|utile|meilleure?|amour|chef|boss|awesome|amazing|great|best|funny|cute|smart|clever|nice|kind|sweet|helpful|brilliant|lovely|simpatic[oa]|gracios[oa]|majo|maja|inteligente|increible|lind[oa]|mejor|crack|util|amable|divertid[oa]|maj[oa])|je t adore|je t aime( bien| beaucoup| trop)?|je te kiffe|(i )?love (you|u)|luv u|te quiero|te adoro|me caes (muy )?bien|well done|buen trabajo|chapeau|you rock)\b/],
    ['mood', /^(salut |bonjour |hello |hey |hola |coucou |hi )?(poulpy )?(ca va|comment vas tu|comment ca va|tu vas bien|la forme|how are you|how s it going|hows it going|whats up|what s up|que tal|como estas|todo bien|como andas)\b/],
    ['hello', /^(salut|slt|bonjour|bjr|bonsoir|bsr|coucou|hello|hi|hey|yo|hola|holi|buenas|buenos dias|buenas tardes|buenas noches|wesh|kikou|cc|re|good (morning|evening|afternoon))( poulpy| toi| there| tout le monde)?$/],
    ['thanks', /^(?!(ok|okay|oui|d accord|yes|si|vale) (merci|thanks|gracias)$)(ok |okay |oki |super |cool |top |genial |parfait |nickel |d accord |ah |oh |merci )*(merci|thanks?|thank you|thank u|thx|ty|tysm|gracias|mil gracias|muchas gracias|many thanks|cheers|top|genial|super|parfait|nickel|cool|great|awesome|perfect|nice|perfecto|estupendo|bien joue|trop bien|c est (top|super|parfait|genial|cool|gentil)|bravo|tu geres|good job)( merci| poulpy| beaucoup| bcp| bien| infiniment| a toi| a lot| so much| very much| a ton| mucho| muchas| c est (top|super|parfait|genial|cool|gentil)| pour (tout|l info|les infos|ton aide)| for (everything|the info|your help)| por (todo|la info|tu ayuda)| mec| l ami| amigo| buddy| mate)*$/],
    ['bye', /^(au revoir|a plus( tard)?|a bientot|bye( bye)?|goodbye|see you( later)?|ciao|tchao|adios|hasta (luego|pronto)|bonne (journee|soiree|nuit)|a demain|salut a plus)( poulpy)?$/],
    ['sorry', /\b((t es|tu es|es tu|t etes|c est) (trop |vraiment |grave |completement |un |une |qu un )*(con|conne|cons|cretin|teube|neuneu)|nul|naze|idiot|stupide|debile|inutile|useless|stupid|dumb|sucks|inutil|tonto|estupido|va te faire|ta gueule|ferme la|connard|abruti|merde|putain|fuck\w*|shit|bullshit|asshole|idiota|imbecil|mierda|joder|gilipollas|cabron|tu (ne )?comprends (rien|pas)|ca (ne )?marche pas|n importe quoi|you don ?t understand|no entiendes|not helpful|pas ce que j ai demande|mauvaise reponse|wrong answer)\b/],
    ['capabilities', /^(aide|help|ayuda|aide moi|help me|ayudame|que faire|\?+|menu|options?)$/]
  ];
  /* v18, seconde passe : politesses entières (rien d’autre dans le message), reconnues avant toute autre lecture, même avec
     « à demain » ou « aujourd’hui ». Salut, humeur, au revoir, merci : un seul mot, ou plusieurs enchaînés avec « poulpy », « mec »… */
  const GREET_W = /(salut|slt|bonjour|bjr|bonsoir|bsr|rebonjour|rebonsoir|resalut|re|coucou|cc|kikou|hello|hi|hey|heya|hiya|howdy|yo|wesh|hola|holi|ola|buenas|buenos dias|buenas tardes|buenas noches|good (morning|evening|afternoon)|morning|que pasa|ey)/.source;
  const ADDR_W = /(poulpy|toi|mec|frero|frerot|frere|l ami|mon ami|bro|man|dude|mate|buddy|amigo|amiga|tio|tia|guapo|monsieur|madame|mister|sir|senor|there|tout le monde|les amis|everyone|chef|boss|cher poulpy|mon poulpy|ma poule)/.source;
  const MOOD_W = /(ca va|ca roule|ca gaze|ca boume|bien ou quoi|bien ou bien|ca dit quoi|quoi de neuf|quoi de beau|la forme|en forme|tu vas bien|comment (ca )?va|comment vas tu|comment tu vas|tranquille|tranquillou|how are (you|u|ya)|how (s|is) it going|hows it going|how you doing|how are things|whats up|what s up|wassup|wazzup|sup|whats good|what s good|whats new|que tal|como estas|como vas|como va|como andas|todo bien|que hay|que onda|que cuentas|que tal estas)/.source;
  const BYE_W = /(au revoir|a plus( tard)?|a toute|a tout a l heure|a la prochaine|a bientot|a demain|a ce soir|bonne (journee|soiree|nuit|fin de journee|semaine|continuation)|bye( bye)?|goodbye|good ?night|night night|nighty night|nite|see (you|ya|u)( later| soon| tomorrow| around)?|catch (you|ya|u)( later)?|later|laters|take care|ciao|tchao|adios|hasta (luego|pronto|manana|la proxima|la vista)|nos vemos|chao|chau|que descanses|bisous|bises|gros bisous|bisou|xoxo|kisses|hugs|besos|un beso|abrazos)/.source;
  const FILL_W = /(allez|bon|ok|okay|alors|well|right|vale|bueno|merci|merci beaucoup|thanks|thank you|gracias|et|and|y|encore merci)/.source;
  const PURE_SMALL = [
    ['bye', new RegExp('^((' + FILL_W + '|' + ADDR_W + ') )*' + BYE_W + '( (' + BYE_W + '|' + ADDR_W + '|' + FILL_W + '))*$')],
    ['mood', new RegExp('^((' + GREET_W + '|' + ADDR_W + ') )*' + MOOD_W + '( (' + ADDR_W + '|' + MOOD_W + '|' + /et toi|and you|y tu|today|aujourd hui|hoy|alors|bien/.source + '))*$')],
    ['hello', new RegExp('^' + GREET_W + '( (' + GREET_W + '|' + ADDR_W + '))*$')],
    ['thanks', /^(?!.*\b(et|and|mais|but|pero|y|ou|or)\b)(?!(ok|okay) (merci|thanks|gracias)$)(ok |okay |super |top |ah |oh )*(merci|thanks?|thank you|thank u|thx|ty|tysm|gracias|mil gracias|muchas gracias|many thanks|cheers)( (infiniment|beaucoup|bcp|mille fois|enormement|a lot|so much|very much|a ton|mucho|muchisimo|de verdad|vraiment|really|poulpy|a toi|to you|encore|again))*( (pour|for|por) (ton|ta|tes|le|la|les|l|tout|your|the|all|this|that|tu|tus|el|los|las|todo|esta|este|ce|cette|ces)( \w+){0,3})?$/],
    /* « Je sais pas », « jsp », « idk » : pas de souci, des idées. « Hein ? », « huh? » : ce que Poulpy sait faire. */
    ['dunno', /^(jsp|je sais pas|j sais pas|chais pas|chepa|sais pas|je ne sais pas|aucune idee|pas d idee|bof|idk|i dunno|dunno|i don t know|i dont know|no idea|not sure|no se|ni idea|nose|no lo se)( trop| vraiment| really| poulpy| la| tbh| encore| yet| todavia| aun)*$/],
    ['who', /^(hein|quoi|pardon|comment|huh|what|eh|wut|que|como|mande|perdon|qu est ce que tu dis|tu dis quoi|what do you mean|que dices)$/]
  ];
  /* Questions sur Poulpy lui-même, et humeurs ou remarques sans autre question : elles passent avant la recherche (« where do you live? »). */
  const PERSONA_RX = [
    ['home', /\b((t |tu )habites? (ou|dans|a)|ou (est ce que )?tu (habites|vis)|tu vis ou|t es ou|tu es ou|ou habites tu|where do you (live|stay|come from)|where are you (from|based|located)|where do u live|donde vives|de donde eres|donde (estas|vives))\b/],
    ['gender', /\b((t es|tu es|es tu|are you|eres|u r|ur) (un |une |a |an )?(garcon|fille|homme|femme|boy|girl|man|woman|male|female|guy|chico|chica|hombre|mujer)\b.{0,6}\b(ou|or|o)\b|(garcon|homme|boy|man|chico|hombre) (ou|or|o) (une |a )?(fille|femme|girl|woman|chica|mujer))\b/],
    ['name', /\b(pourquoi (tu t appelles|ton nom|on t appelle|t appelles tu|ce nom|poulpy)|d ou vient ton nom|why (are you called|is your name|the name|poulpy|do they call you)|where does your name come from|por que (te llamas|tu nombre|poulpy)|de donde viene tu nombre)\b/],
    ['sleep', /\b(bien dormi|t as dormi|tu as dormi|as tu dormi|tu dors( bien| quand)?|tu dors jamais|bonne nuit passee|did you sleep( well)?|do you (ever )?sleep|slept well|dormiste( bien)?|has dormido( bien)?|duermes)\b/],
    ['swim', /\b((tu|toi) (sais|sait|peux) nager|sais tu nager|tu nages|can you swim|do you swim|do you like swimming|sabes nadar|puedes nadar|tu nadas)\b/],
    ['love', /\b((tu as|t as|as tu) (une |un )?(copine|amoureuse|amoureux|petite amie|petit ami|femme|mari|copain|cheri|cherie)|t es (marie|celibataire|en couple|amoureux)|(do you have|got) a (girlfriend|boyfriend|wife|husband|partner|crush)|are you (married|single|in love)|tienes (novia|novio|pareja|esposa|marido)|estas (casad[oa]|solter[oa]|enamorad[oa]))\b/],
    ['letdown', /\b((tu )?(ne )?sers a rien|no sirves para nada|demander a (chatgpt|gpt|google|siri|alexa)|ask (chatgpt|gpt|google|siri|alexa)|preguntar(le)? a (chatgpt|gpt|google|siri|alexa))\b/],
    ['tease', /\b((t es|tu es|es tu|you re|youre|you are|ur|eres) (trop |vraiment |grave |so |really |muy |tan |un peu )*(moche|laid|laide|ugly|feo|fea|bizarre|weird|rar[oa]))\b/],
    ['complimentApp', /\b((j adore|j aime (bien |beaucoup |trop )?|je kiffe|i love|love|really like|me encanta|me gusta (mucho )?) (ton |ta |votre |cette |l |the |your |this |tu |la |esta )?(app\w*|appli|application|ocean buddy)|bravo (a |pour |to |por )?(l equipe|toi|the team|el equipo|ocean buddy|thomas)|(super|top|great|awesome|amazing|excellent\w*|genial|increible|belle) (app\w*|appli|equipe|team|equipo)|felicidades|enhorabuena)\b/],
    ['tired', /\b((je suis|j suis|chuis|suis|i m|im|i am|estoy|me siento|feeling|i feel) (trop |tres |super |vraiment |un peu |grave |so |really |very |a bit |muy |tan |un poco )*(creve\w*|epuise\w*|fatigue\w*|naze|ko|lessive\w*|vanne\w*|claque\w*|tired|exhausted|knackered|worn out|wiped out|drained|cansad[oa]|agotad[oa]|reventad[oa]|hecho polvo|molid[oa])|mort de fatigue)\b/],
    ['stress', /\b((je suis|j suis|chuis|suis|i m|im|i am|estoy|me siento|feeling|i feel) (trop |tres |super |vraiment |un peu |grave |so |really |very |a bit |muy |tan |un poco )*(stresse\w*|angoisse\w*|anxieu\w*|nerveu\w*|stressed|anxious|nervous|worried|estresad[oa]|nervios[oa]|ansios[oa]|agobiad[oa])|(peur|trouille) (de l avion|en avion|de prendre l avion|de voler)|(scared|afraid) of flying|fear of flying|miedo a (volar|los aviones))\b/],
    ['happy', /\b(de (super |tres |tellement )?bonne humeur|la (patate|peche|frite)|(je suis|j suis|chuis|i m|im|i am|estoy|me siento) (trop |tres |super |vraiment |so |really |very |muy |tan )*(content|contente|heureux|heureuse|joyeux|joyeuse|ravie?|happy|excited|stoked|thrilled|feliz|contento|contenta|emocionad[oa])|in a (good|great) mood|good mood|de buen humor)\b/],
    ['recipe', /\b(recettes?|recipes?|recetas?)\b/],
    ['offtopic2', /\b(matchs?|foot|football|soccer|ligue 1|ligue des champions|champions league|liga|premier league|super ?bowl|nba|nfl|coupe du monde|world cup|mundial|psg|real madrid|barca|dissert\w*|devoirs?|homework|essay|ensayo|deberes|exposes?|redaction|maths?|philo|philosophie|votes?|voter|elections?|presidenti\w*|politique|politics|political|elecciones|votar|horoscopes?|horoscopo|loto|lottery|loteria)\b/]
  ];
  /* Un message sans lettre (émoji, points d’interrogation) : un salut, un merci, un rire, une humeur. */
  function emojiSmall(raw) {
    const t = String(raw || '').trim();
    if (!t || /[\p{L}\p{N}]/u.test(t)) return null;
    if (/^[?¿!\s.]+$/.test(t)) return 'who';
    if (/[\u{1F602}\u{1F923}\u{1F606}\u{1F639}\u{1F604}\u{1F601}\u{1F605}]/u.test(t)) return 'laugh';
    if (/[\u{1F622}\u{1F62D}\u{1F61E}\u{1F614}\u{1F625}\u{1F494}]/u.test(t)) return 'sad';
    if (/[\u{1F44D}\u{1F44C}\u{1F64F}\u{2705}\u{1F44F}]/u.test(t)) return 'yes';
    if (/[\u{2764}\u{1F60D}\u{1F970}\u{1F499}\u{1F49A}\u{1F618}\u{1F496}]/u.test(t)) return 'compliment';
    return 'hello';
  }
  const STRONG_SMALL = new Set(['joke', 'age', 'food', 'prefer', 'sad', 'lonely', 'bored', 'laugh', 'compliment', 'tired', 'stress', 'happy']);
  /* Humeurs : seules, elles reçoivent de l’empathie ; avec une vraie question, un mot d’humeur puis la réponse. */
  const MOOD_SMALL = new Set(['sad', 'lonely', 'bored', 'tired', 'stress']);

  const SUIT_TXT = { 'lycra': 'shorty ou lycra', 'lycra,3/2': 'shorty, lycra ou 3/2', '3/2': '3/2', '3/2,4/3': '3/2 ou 4/3 + chaussons', '4/3': '4/3 + chaussons', '5/4': '5/4 + chaussons/gants/cagoule' };
  const LEVEL_TXT = ['Peu favorable', 'Possible', 'Bon', 'Top'];
  const LEVEL_LABEL = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert', variable: 'Niveau à évaluer' };
  const SPORT_LABEL = { surf: 'Surf', bodyboard: 'Bodyboard', baignade: 'Baignade', paddle: 'Paddle', kayak: 'Kayak', snorkeling: 'Snorkeling', plongee: 'Plongée', kitesurf: 'Kitesurf', windsurf: 'Windsurf' };
  const WIND_ACTS = ['kitesurf', 'windsurf', 'wingfoil'];
  const FAMILIES = { surf: ['surf', 'bodyboard'], vent: ['kitesurf', 'windsurf'], sousleau: ['plongee', 'snorkeling'] };
  /* Questions sur l’eau : température, mer bonne pour se baigner, froide ou chaude. */
  const WATER_Q_RX = /\b(temperature\w*|temp|eau|water|agua|mer|sea|mar|froid\w*|chaud\w*|cold|warm|fria|frio|caliente|bonne pour (se )?baigner|baign\w*|swim\w*|banar\w*)\b/;
  /* « Elle est froide ? », « c’est bon pour se baigner ? » : un verdict face aux repères, en plus de la température. */
  const WATER_FEEL_Q_RX = /\b(froid\w*|chaud\w*|bonne|cold|warm|hot|fria|frio|caliente|calida|fresca|fresh|cool|glaciale?|freezing|helada)\b/;
  const TIP_RX = /\b(pourboires?|tipping|tip (the |a |my |our )?(waiters?|guides?|drivers?|staff|instructors?|taxis?)|leave (a )?tips?|(do|should) (you|i|we|people) tip|tips? (in|at) restaurants?|propinas?)\b/;
  const PAY_RX = /\b((ils |on |les gens |je |tu )?(paient|payent|paye|paie|payer) (avec|en) quoi|avec quoi (on |ils |je |tu |les gens )?(paie|paye|paient|payent|payer)|en quoi (on |ils )?(paie|paye|paient|payent)|(what|which) (money|currency)|pay (with|in) what|what do (they|you|people|we) pay (with|in)|(con|en) que (se )?paga\w*|que moneda)\b/;
  /* « La marée haute, c’est à quelle heure demain ? » : l’app n’a pas les horaires des marées. */
  const TIDE_TIME_RX = /\b(a quelle heure|quelle heure|horaires?|heure de (la )?(maree|pleine mer|basse mer)|what time|when is (the )?(high|low) tide|tide (times?|tables?|charts?|schedule)|times? of (the )?tides?|a que hora|horarios? de (las )?mareas?|tabla de mareas|hora de la marea)\b/;
  const CARD_RX = /\b(payer (par|en|avec) (la |une )?carte|carte (bancaire|bleue|de credit)|paiement par carte|cb|pay (by|with) (a )?card|credit cards?|cards? accepted|card payments?|pagar con tarjeta|tarjetas?( de credito)?|cajeros?|atms?|distributeurs?|retirer de l argent|withdraw (cash|money)|sacar dinero)\b/;
  const MONTH_KEEP = new Set(['conditions', 'gear', 'budget', 'culture']);
  /* « Le premier, l’eau est à combien ? » : un spot de la liste montrée, en tête de message. */
  const ORD_PIN_RX = /^(et |and |y )?(le |la |l |the |el |pour le |pour la |for the )(premier|premiere|1er|1ere|deuxieme|second|seconde|2e|troisieme|3e|dernier|derniere|first|third|last|primero|primera|segundo|segunda|tercero|tercera|ultimo|ultima)\b/;
  /* « Lequel ? » après une comparaison : la même paire. */
  const WHICH_RX = /\b(lequel|laquelle|lesquels|lesquelles|which (one|is|has|of)|cual|cuales)\b/;
  /* Questions hors des fiches sur un lieu connu (capitale, population, heure) : on le dit avant ce qu’on sait du lieu. */
  const UNKNOWN_FACT_RX = /\b(capitale|capital city|capital|population|habitants|inhabitants|habitantes|presidents?|presidente|premier ministre|prime minister|superficie|fuseau horaire|time ?zone|zona horaria|quelle heure|what time|que hora|hymne|anthem|himno|religions?|religiones?)\b/;
  /* « Ma copine a peur des requins, on évite quel pays ? » : éviter un danger, pas le chercher. */
  const AVOID_RX = /\b(evit\w*|avoid\w*|peur (des|du|de)|afraid of|scared of|miedo (a|de)|sans (requins|meduses|crocodiles)|without (sharks|jellyfish|crocodiles)|sin (tiburones|medusas|cocodrilos)|pas de (requins|meduses|crocodiles)|no (sharks|jellyfish))\b/;
  const FOLLOWABLE = new Set(['where', 'when', 'conditions', 'tides', 'safety', 'emergency', 'budget', 'trip', 'practical', 'culture', 'fauna', 'gear', 'spot', 'country', 'compare', 'fit', 'sujet']);
  const NEEDS_GEO = new Set(['when', 'conditions', 'tides', 'safety', 'emergency', 'budget', 'practical', 'culture', 'fauna', 'gear', 'spot', 'country', 'medical', 'fit']);
  /* Après une de ces réponses, un nouveau lieu avec un nouveau sport ouvre une recherche : ce n’est pas la suite. */
  const NOT_PORTABLE = new Set(['safety', 'emergency', 'medical', 'culture', 'practical', 'fauna', 'tides', 'spot', 'country', 'compare', 'fit', 'risk', 'sujet']);
  /* Sujets qui ne lisent que le lieu du message (jamais celui de la conversation), et intention gardée après chacun. */
  const SJ_MSG_GEO = new Set(['sun', 'gearflight', 'journey', 'insurance', 'agemin', 'baby', 'lessonprice', 'firstlesson', 'apnea', 'diff', 'climate', 'prep', 'social', 'flagother', 'period', 'learntime', 'aftereat']);
  const SJ_AS = { travelsafety: 'safety', view: 'spot', camp: 'spot', van: 'budget', warmest: 'when', animalwhen: 'where', alert: 'safety', supervised: 'safety', hazard: 'sujet', rain: 'sujet', cyclone: 'sujet', wind: 'conditions', level: 'fit', depth: 'spot', tidebest: 'tides', tidetime: 'tides', rental: 'spot', visit: 'spot', forecast: 'conditions', coast: 'when', school: 'spot', rainyday: 'where', supervisedList: 'where', tapwater: 'practical', transport: 'practical' };

  /* ================= Index des lieux ================= */
  function buildIndex(env) {
    const spots = (env.spots || []).filter(s => s && !s.custom && s.id && typeof s.name === 'string');
    const byId = new Map(spots.map(s => [s.id, s]));
    const countries = [...new Set(spots.map(s => s.country).filter(Boolean))];
    const countryKey = new Map();
    const lex = (env.lexique && env.lexique.countries) || {};
    for (const c of countries) for (const n of [c].concat(lex[c] || [])) { const k = norm(n); if (k) countryKey.set(k, c); }
    const phrase = new Map(), placeLabel = new Map(), alias = new Map();
    const add = (k, id, forced) => {
      if (!k || k.length < 3 || countryKey.has(k) || (k.indexOf(' ') < 0 && COMMON.has(k))) return;
      if (forced) { if (!phrase.has(k)) phrase.set(k, new Set()); phrase.get(k).add(id); return; }
      /* Une précision qui n’est qu’un nom d’animal (« Arta Plage, requins-baleines ») ne désigne pas le spot. */
      if (ANIMAL_RX.some(x => k.replace(x[1], '').trim() === '')) return;
      /* Ni un nom fait de mots courants (« Playa Bonita », « Grande Plage », « Main Beach »), ni un autre nom d’un pays (« USA »). */
      if (!REGION_KEYS.has(k) && k.split(' ').every(w => COMMON.has(w) || ARTICLE.test(w))) return;
      if (COUNTRY_ALIAS.some(x => k.replace(x[0], '').trim() === '')) return;
      if (!phrase.has(k)) phrase.set(k, new Set());
      phrase.get(k).add(id);
    };
    const parts = s => String(s.name).split(/\s+[\u2014\u2013-]\s+/);
    const bare = k => k.replace(/^(la|le|les|l|el|los|las|the|plage (de |du |des |d )?(la |l )?|playa (de |del )?(la |las |los )?|praia (de |da |do )?|beach) /, '');
    for (const s of spots) {
      add(norm(s.name), s.id);
      for (const p of parts(s)) { const k = norm(p); add(k, s.id); if (bare(k) !== k) add(bare(k), s.id); }
      add(norm(String(s.id).replace(/_/g, ' ')), s.id);
      for (const a of SPOT_ALIAS[s.id] || []) { const k = norm(a.replace(/_/g, ' ')); add(k, s.id, k.indexOf(' ') > 0); alias.set(k, s.id); }
      for (const p of String(s.loc || '').split(/[,()\/]/)) {
        const k = norm(p);
        if (k.length >= 3 && !countryKey.has(k) && !(k.indexOf(' ') < 0 && COMMON.has(k))) { add(k, s.id); if (!placeLabel.has(k)) placeLabel.set(k, p.trim()); }
      }
    }
    /* Mot distinctif d’un nom : ce qui reste d’une partie du nom une fois les mots courants retirés, s’il ne reste qu’un
       mot d’au moins 4 lettres (« Lacanau Océan » : lacanau, « Bells Beach » : bells, « La Gravière » : graviere). */
    for (const s of spots) for (const p of parts(s)) {
      const left = norm(p).split(' ').filter(w => !COMMON.has(w) && !ARTICLE.test(w) && !/^\d+$/.test(w));
      if (left.length === 1 && left[0].length >= 4) add(left[0], s.id);
    }
    /* Un nom porté par plusieurs spots (« Blue Hole » : Dahab, Belize, Gozo, Long Island) : un lieu à préciser, jamais introuvable. */
    const multi = new Set();
    for (const [k, label] of SHARED_NAMES) {
      const ids = spots.filter(s => (' ' + norm(s.name) + ' ').indexOf(' ' + k + ' ') >= 0).map(s => s.id);
      if (ids.length >= 2) { phrase.set(k, new Set(ids)); placeLabel.set(k, label); multi.add(k); }
    }
    /* Villes sans fiche : les spots du catalogue dans leur rayon, un lieu à part entière (« Lisbonne »). */
    const cities = new Set();
    for (const [k, , label, lat, lon, km] of CITY_NEAR) {
      if (phrase.has(k)) continue;
      const ids = spots.filter(s => s.coords && Number.isFinite(s.coords.lat) && Number.isFinite(s.coords.lon) && kmBetween(lat, lon, s.coords.lat, s.coords.lon) <= km).map(s => s.id);
      if (ids.length) { phrase.set(k, new Set(ids)); placeLabel.set(k, label); cities.add(k); }
    }
    /* Clés d’un seul mot, pour la tolérance aux fautes. */
    const single = [];
    for (const k of countryKey.keys()) if (k.indexOf(' ') < 0 && k.length >= 6) single.push(k);
    for (const k of phrase.keys()) if (k.indexOf(' ') < 0 && k.length >= 6) single.push(k);
    /* Langues du lexique (« en grec », « in Greek », « en griego ») : le pays dont on connaît le bonjour et le merci. */
    const langKey = new Map();
    for (const [name, c] of Object.entries((env.lexique && env.lexique.langs) || {})) { const k = norm(name); if (k) langKey.set(k, c); }
    /* Noms du catalogue faits d’un mot du lexique de danger (« Thunderball Grotto ») : retirés avant le filet de sécurité. */
    /* v19 : calculés une fois par catalogue (les deux listes de noms ne dépendent que des noms). */
    const memoNames = env.spots && typeof env.spots === 'object' ? namesCache.get(env.spots) : null;
    const risky = memoNames ? null : [...phrase.keys()].filter(k => dangerSignals(k).length).sort((a, b) => b.length - a.length);
    const netNames = memoNames ? memoNames.net : risky.length ? new RegExp(' (' + risky.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ') ', 'g') : null;
    /* v19 : noms du catalogue faits d’un mot des familles du repli prudent : retirés avant la lecture par familles. */
    const famNames = memoNames ? memoNames.fam : famNamesOf(phrase);
    if (!memoNames && env.spots && typeof env.spots === 'object') namesCache.set(env.spots, { net: netNames, fam: famNames });
    return { spots, byId, countries, countryKey, phrase, placeLabel, single, alias, langKey, multi, cities, netNames, famNames };
  }

  /* Lieux nommés dans un texte normalisé, dans l’ordre où ils sont écrits. */
  function findGeo(n, idx, loose) {
    const out = { spots: [], places: [], countries: [], world: null, group: null, fuzzy: false };
    const hits = [];
    let s = ' ' + n + ' ';
    /* Efface ce qu’un motif reconnaît et rend sa position (-1 : rien). */
    const blank = re => { let at = -1; s = s.replace(re, (m, ...rest) => { if (at < 0) at = rest[rest.length - 2]; return ' '.repeat(m.length); }); return at; };
    const key = (k, at, weak) => {
      const ids = [...idx.phrase.get(k)];
      if (weak) out.weakKeys = (out.weakKeys || []).concat(k);
      /* Une région qui n’a qu’un spot (« les Açores ») : le spot, en retenant qu’il a été nommé par sa région. */
      if (ids.length === 1) { hits.push({ kind: 'spot', v: ids[0], at, weak: !!weak }); const sp = idx.byId.get(ids[0]); if (idx.placeLabel.has(k) && sp && norm(sp.name).indexOf(k) < 0) out.regionOf = Object.assign(out.regionOf || {}, { [ids[0]]: { key: k, ids, label: idx.placeLabel.get(k) } }); }
      else hits.push({ kind: 'place', v: Object.assign({ key: k, ids, label: idx.placeLabel.get(k) || cap(k) }, idx.multi && idx.multi.has(k) ? { multi: true } : {}, idx.cities && idx.cities.has(k) ? { city: true } : {}), at, weak: !!weak });
    };
    /* 1. Les noms du catalogue, du plus long au plus court (« Afrique du Sud » avant « Afrique »). */
    let tokens = [];
    const scan = () => { tokens = []; const re = /\S+/g; let m; while ((m = re.exec(s))) tokens.push({ t: m[0], at: m.index, used: false }); };
    for (const g of GROUPS) if (g.first && !out.group && blank(g.rx) >= 0) out.group = g.id;
    scan();
    for (let i = 0; i < tokens.length; i++) {
      for (let L = Math.min(6, tokens.length - i); L >= 1; L--) {
        const k = tokens.slice(i, i + L).map(x => x.t).join(' ');
        if (L === 1 && (k.length < 3 || COMMON.has(k))) continue;
        const c = idx.countryKey.get(k);
        if (c) hits.push({ kind: 'country', v: c, at: tokens[i].at });
        else if (idx.phrase.has(k)) key(k, tokens[i].at, L === 1 && WEAK_GEO.has(k));
        else continue;
        const from = tokens[i].at, to = tokens[i + L - 1].at + tokens[i + L - 1].t.length;
        s = s.slice(0, from) + ' '.repeat(to - from) + s.slice(to);
        i += L - 1; break;
      }
    }
    /* 2. Continents, groupes de pays, autres noms d’un pays ou d’une région. */
    for (const g of GROUPS) if (!out.group && blank(g.rx) >= 0) out.group = g.id;
    for (const [id, rx] of WORLD_RX) if (!out.world && blank(rx) >= 0) out.world = id;
    for (const [rx, c] of COUNTRY_ALIAS) if (idx.countryKey.has(norm(c))) { const at = blank(rx); if (at >= 0) hits.push({ kind: 'country', v: c, at }); }
    /* « Une île grecque », « Greek islands », « playas portuguesas » : l’adjectif de pays, collé à un nom de lieu. */
    for (const [adj, c] of NATIONALITY) if (idx.countryKey.has(norm(c))) { const at = blank(new RegExp('\\b(' + PLACE_NOUN + ' ' + adj + '|' + adj + ' ' + PLACE_NOUN + ')\\b')); if (at >= 0) hits.push({ kind: 'country', v: c, at }); }
    for (const [rx, id] of PLACE_ALIAS) { const k = id.replace(/_/g, ' '); if (idx.phrase.has(k)) { const at = blank(rx); if (at >= 0) key(k, at); } }
    for (const [k, rx] of CITY_NEAR) if (idx.cities && idx.cities.has(k)) { const at = blank(rx); if (at >= 0) key(k, at); }
    scan();
    /* 3. Faute de frappe : un mot inconnu d’au moins 7 lettres, à une lettre près d’un nom (deux à partir de 9 lettres ;
       à partir de 8 quand la question demande un lieu et n’en nomme aucun : « quand partir à uluwatoo ? »). */
    for (const tok of tokens) {
      const t = tok.t;
      if (tok.used || t.length < 7 || COMMON.has(t) || /\d/.test(t) || isLexical(t) || signalWord(t)) continue;
      const max = t.length >= (loose ? 8 : 9) ? 2 : 1;
      let best = null, bestD = max + 1, tie = false;
      for (const k of idx.single) {
        if (k[0] !== t[0] || Math.abs(k.length - t.length) > max) continue;
        const d = dist(t, k, max);
        if (d < bestD) { best = k; bestD = d; tie = false; } else if (d === bestD && k !== best) tie = true;
      }
      if (!best || tie) continue;
      /* v19, neuvième passe : une partie du corps (« les mollets », « mi pierna ») n’est jamais un lieu deviné (Moliets). */
      if (best !== tok.t && BODY7_RX.test(tok.t)) continue;
      /* v19, septième passe : à deux lettres près, le mot doit être à la place d’un lieu (après « à », « en », « in », « to », « visiter »,
         « spot »…, ou en tête du message) : « ma carte bancaire » n’est pas Bonaire, « un virement bancaire » non plus. */
      if (bestD === 2) { const ti = tokens.indexOf(tok), prev = ti > 0 ? tokens[ti - 1].t : ''; if (ti > 0 && !/^(a|au|aux|en|in|to|at|near|vers|pour|de|du|des|da|do|on|sur|cerca|pres|proche|visit\w*|visiter|aller|partir|ir|go|going|fly|voyage|trip|viaje|spot|plage|beach|playa|isla|ile|island|and|et|y|ou|or|o|vs)$/.test(prev)) continue; }
      out.fuzzy = true; tok.used = true;
      const c = idx.countryKey.get(best);
      if (c) hits.push({ kind: 'country', v: c, at: tok.at }); else key(best, tok.at);
    }
    if (/\b(ou|o|or|vs|versus|contre)\b/.test(n) && hits.filter(h => h.kind === 'spot').length === 1) {
      for (const h of hits) { const id = h.kind === 'place' ? idx.alias.get(h.v.key) : null; if (id && h.v.ids.includes(id)) { h.kind = 'spot'; h.v = id; } }
    }
    hits.sort((x, y) => x.at - y.at);
    /* v19, troisième passe : tous les lieux trouvés viennent de noms communs (WEAK_GEO). */
    out.weakOnly = hits.length > 0 && hits.every(h => h.weak) && !out.world && !out.group;
    /* L’ordre des lieux dans la phrase (« Bali ou Sri Lanka ») : pour comparer dans le même ordre. */
    out.order = [];
    for (const h of hits) if (!out.order.some(o => o.kind === h.kind && (h.kind === 'place' ? o.v.key === h.v.key : o.v === h.v))) out.order.push(h.kind === 'spot' ? { kind: h.kind, v: h.v, spot: true } : { kind: h.kind, v: h.v });
    for (const h of hits) {
      if (h.kind === 'spot') { if (!out.spots.includes(h.v)) out.spots.push(h.v); }
      else if (h.kind === 'country') { if (!out.countries.includes(h.v)) out.countries.push(h.v); }
      else if (!out.places.some(p => p.key === h.v.key)) out.places.push(h.v);
    }
    /* Un spot nommé avec sa région (« Uluwatu à Bali ») : la région n’ajoute rien. */
    if (out.spots.length) out.places = out.places.filter(p => !out.spots.every(id => p.ids.includes(id)));
    /* Mots restés sans emploi (ni lieu, ni mot courant, ni mot du lexique) : ils disent qu’une partie de la question nous échappe. */
    out.residue = tokens.filter(x => !x.used && x.t.length >= 5 && !COMMON.has(x.t) && !/\d/.test(x.t) && !isLexical(x.t)).map(x => x.t);
    return out;
  }
  /* Filet de sécurité : le message sans les mots cités (entre guillemets, après « comment on dit », « c’est quoi », « que veut
     dire »), sans les noms de lieux faits d’un mot d’alerte (« le spot La Noyade »), sans les images (« je me noie dans les
     papiers ») ni les objets perdus (« mes favoris ont disparu »). */
  /* Un mot demandé comme mot (« comment on dit noyade ? », « how do you say storm », « ¿cómo se dice tormenta? ») : les mots qui
     suivent sont cités. Une définition (« c’est quoi un courant d’arrachement ? ») garde, elle, la ligne de sécurité. */
  const SAY_NEXT_RX = /\b(comment (on dit|dit on|dire|se dit|tu dis|s ecrit|on ecrit)|how (do you|to|would you|do i|can i|do we) (say|spell|write)|como se (dice|escribe)|como (digo|decir|escribo)|que (veut|veulent) dire|ca veut dire|veut dire quoi|signifie|meaning of|que significa|que quiere decir)\b(?: \S+){0,4}/g;
  function netText(raw) {
    const r = String(raw || '').replace(QUOTED_RX, (m, x) => (x.trim().split(/\s+/).length <= 5 ? ' ' : m));
    let n = oral(norm(r));
    /* « C’est quoi un SOS en plongée ? », « what does mayday mean » : le mot d’alerte est cité. */
    if (QUOTE_RX.test(n)) n = n.replace(SOS_WORD_RX, ' ');
    return defig(n.replace(SAY_NEXT_RX, ' ').replace(SOS_PLACE_RX, ' ').replace(FIG_DROWN_RX, ' ').replace(LOST_ITEMS_RX, ' ').replace(NOT_SOS_RX, ' ')).replace(/\s+/g, ' ').trim();
  }
  /* v18, quatrième passe : les images et les hyperboles retirées (« mon cœur saigne », « crise cardiaque assurée » devant un prix),
     et l’appel figuré (« SOS, j’ai aucune idée où partir ») quand rien d’autre ne parle d’une personne ou de l’eau en difficulté. */
  const CALL_W_TEST = new RegExp(CALL_W_RX.source);
  const MY_PERSON_RX = new RegExp(/\b(mon|ma|mes|my|mi|mis|notre|nos|our|nuestro|nuestra) (petite? |little )?/.source + PERSON_N + /\b/.source);
  function figCall(n) {
    if (!CALL_W_TEST.test(n) || !(CHOICE_RX.test(n) || LAUGH_END_RX.test(n))) return false;
    const rest = ' ' + n.replace(CALL_W_RX, ' ') + ' ';
    return !MY_PERSON_RX.test(rest) && !DANGER_LEX.some(([id, rx]) => id !== 'appel' && rx.test(rest));
  }
  function defig(n) {
    let t = n.replace(FIG_NOT_RX, ' ').replace(FIG_DROWN_RX, ' ');
    if (PRICE_CTX_RX.test(t)) t = t.replace(HYPER_RX, ' ');
    if (figCall(t)) t = t.replace(CALL_W_RX, ' ');
    return t.replace(/\s+/g, ' ').trim();
  }
  /* Familles du lexique de danger trouvées dans le message (liste vide : aucun signal). */
  /* v19 : « au large » qui situe un lieu (« des îles au large de la Sardaigne », « au large d’Ajaccio », « off the coast of
     Croatia ») ou une navigation (« une sortie en bateau au large », « en catamaran », « excursión en barco mar adentro »), ou dans
     une demande de voyage : pas un signal de danger, tant que personne n’y est dit en difficulté (« il est au large », « je suis
     trop loin »). */
  const LARGE_PLACE_RX = /\b(au large (de |du |des |d )(?!(la |l |le |les )?(plages?|cote|rive|bord|digue|jetee|bouees?|ponton|baie|vagues?|zone|spot)\b)|off the coast of|off the \w+ coast|frente a (la costa de )?[a-z]|mar adentro (en|de|frente))/;
  const NAV_RX = /\b(bateaux?|catamarans?|voiliers?|croisieres?|excursions?|sorties? en (mer|bateau)|balades? en (mer|bateau)|ferrys?|navettes?|boats?|boat (trip|tour|day)|sailing|cruises?|charter\w*|ferries|barcos?|veleros?|cruceros?|excursion\w*|paseos? en barco|lanchas?|zodiacs?)\b/;
  const PERSON_OUT_RX = /\b(il|elle|ils|elles|he|she|they|fils|fille|enfants?|mari|femme|pote|ami|amie|copain|copine|frere|soeur|kid|child|son|daughter|friend|husband|wife|brother|sister|hij[oa]|nin[oa]|amig[oa]|personne|someone|somebody|alguien|je|j|i|yo) (encore |toujours |still |todavia )?(est|sont|suis|is|are|am|m|s|esta|estan|estoy|se trouve|reste|restee?)( \w+){0,2} (au large|far out|out to sea|mar adentro|trop loin|too far)\b/;
  function dangerSignals(raw, names, opts) {
    /* v19 : les noms propres faits d’un mot d’alerte (« Cape of Storms », « Baie des Trépassés ») sont retirés d’abord. */
    let t = netText(stripNames(raw)).replace(DANGER_NOT_RX, ' ').replace(APP_STUCK_RX, ' ');
    /* Un nom de spot fait d’un mot du lexique (« Stingray City », « Thunderball Grotto ») : un lieu, pas un danger. */
    if (names) t = (' ' + t + ' ').replace(names, ' ');
    const n = ' ' + t.replace(/\s+/g, ' ').trim() + ' ';
    const out = DANGER_LEX.filter(([, rx]) => rx.test(n)).map(([id]) => id);
    if (VOMIT_RX.test(n) && SLEEPY_RX.test(n)) out.push('somnolent');
    if (BUOYS_RX.test(n) && (out.includes('signes') || /\b(difficulte|trouble|apuros|danger|peligro)\b/.test(n))) out.push('bouees');
    /* « On loue un voilier une semaine au large de la Croatie » : un projet de navigation, pas quelqu’un emporté au large. */
    if (out.includes('large') && /\b(au large (de|du|des|d)|off the coast of|frente a la costa de)\b/.test(n) && /\b(lou\w*|location|croisiere|voilier|catamaran|semaine|criques?|excursion|sortie en (mer|bateau)|cruise|charter\w*|rent\w*|sailing|alquil\w*|velero|crucero|calas?|coves?|week)\b/.test(n)) out.splice(out.indexOf('large'), 1);
    /* v19, sixième passe : « c’est loin de la plage ? », « far from the airport » : une distance, pas quelqu’un au large. */
    if (out.includes('large') && /\b(loin|far|lejos) (de|from|del) (la |le |l |el |the |los |las )?(plages?|beach(es)?|playas?|centre|center|centro|ville|town|hotels?|aeroport|airport|aeropuerto|gare|station|estacion|port|puerto)\b/.test(n) && !PERSON_OUT_RX.test(n)) out.splice(out.indexOf('large'), 1);
    if (out.includes('large') && (LARGE_PLACE_RX.test(n) || NAV_RX.test(n) || (opts && opts.travel)) && !PERSON_OUT_RX.test(n)) out.splice(out.indexOf('large'), 1);
    /* v19, onzième passe : la marée qui descend loin (« the tide went way out, good time for tide pools? ») : la marée basse, pas quelqu’un
       au large. */
    if (out.includes('large') && /\b(marees?|tides?|mareas?)\b/.test(n) && !PERSON_OUT_RX.test(n) && !/\b(il|elle|he|she|el|ella|someone|quelqu un|alguien|friend|ami|amie|pote|amigo|amiga|son|daughter|fils|fille|hijo|hija|kid|enfant|nino|nina)\b/.test(n)) out.splice(out.indexOf('large'), 1);
    return out;
  }
  /* Lexique de détresse, sans les tournures pour rire ou pour s’extasier (« mort de rire », « belle à mourir »). */
  function distressWide(raw, escape) {
    let n = netText(raw).replace(KILL_OTHER_RX, ' ');
    if (escape) n = n.replace(DISAPPEAR_RX, ' ');
    n = n.replace(DISTRESS_NOT_RX, ' ').replace(/\s+/g, ' ').trim();
    return !!n && (DISTRESS_WIDE_RX.test(n) || DISTRESS_WIDE2_RX.test(n));
  }
  /* ================= v19 : lecture par familles de mots, et repli prudent =================
     Quatre passes de listes de tournures collaient aux tests : sur des messages jamais vus, la bonne voie de sécurité n’était
     trouvée qu’une fois sur deux, et la détresse dite indirectement presque jamais. Ici, le message est lu MOT À MOT. Chaque
     mot est rangé dans des familles (le corps, les signes du corps, la mort, l’adieu, l’eau, soi, une autre personne…), en
     français, en anglais et en espagnol, sans accents, avec ses formes fléchies et les contractions de l’oral (« jsuis »).
     Les règles portent sur la présence conjointe de familles, quel que soit l’ordre des mots : « sa gorge gonfle », « swollen
     throat » et « la garganta se le hincha » relèvent de la même règle (gorge et gonfler, à quatre mots au plus l’un de l’autre).
     Écriture : les entrées sont séparées par des virgules ; « mot » vaut aussi pour ses formes en -s, -x, -e, -es ;
     « racine* » pour tout mot qui commence ainsi ; « deux mots » pour des mots qui se suivent (chacun pouvant finir par *).
     Dans les familles marquées FAM_TYPO, un mot de 7 lettres et plus accepte une faute (lettre en trop, en moins, changée ou
     inversée). Voir docs/poulpy/CONCEPTION.md, « Repli prudent ». */
  const FAMW = {
    /* Soi : l’auteur du message (les infinitifs espagnols suivis de « me », « perderme », « despedirme », comptent aussi). */
    self: 'je|j|me|m|moi|i|im|ive|id|myself|yo|estoy|soy|siento|quiero|pienso|tengo|puedo|llevo|creo|necesito|prefiero|voy|salgo|ire',
    /* Une autre personne, nommée ou désignée. */
    /* « el », « son », « type », « petit » seuls sont aussi un article, un possessif, un mot courant : seulement en tournure. */
    person: 'il|elle|ils|elles|lui|he|she|hes|shes|him|her|they|them|ella|ellos|alguien|someone|somebody|quelqu|' +
      'le_petit|la_petite|mon_petit|ma_petite|notre_petit|notre_petite|les_petits|my_son|our_son|your_son|a_son|the_son|' +
      'fils|fille|filles|enfant*|gamin*|gamine|bebe*|ado|ados|pote|potes|ami|amie|amis|copain|copine|frere|soeur|mari|femme|pere|mere|papa|maman|' +
      'grand_mere|grand_pere|mamie|papi|papy|neveu*|niece*|cousin*|nageur*|baigneur*|surfeur*|plongeur*|kiter*|kiteur*|homme|gars|mec|dame|monsieur|binome|voisin*|' +
      'daughter*|kid|kids|child|children|boy|girl|baby|toddler|husband|wife|friend*|buddy|mate|dad|mom|mum|father|mother|brother|sister|guy|man|woman|lady|' +
      'grandma|grandpa|nephew*|partner|girlfriend|boyfriend|swimmer*|surfer*|diver*|' +
      'hijo*|hija*|nino*|nina*|peque*|crio*|marido|esposa|amigo*|amiga*|padre|madre|hermano*|hermana*|novio*|novia*|pareja|abuel*|sobrino*|sobrina*|primo*|prima*|senor|senora|chico|chica|hombre|mujer|nadador*|banista*|buzo*',
    kid: 'enfant*|bebe*|fille|fils|le_petit|la_petite|mon_petit|ma_petite|gamin*|gamine|bambin*|ado|ados|kid|kids|child|children|baby|babies|toddler*|my_son|our_son|a_son|daughter*|boy|girl|nino*|nina*|hijo*|hija*|peque*|crio*',
    /* La mort, mourir, tuer. Les sens figurés (« morte saison », « mort de rire », « dead flat ») sont retirés avant. */
    death: 'mort*|mourir|mourr*|meur*|deced*|deces|tuer|tue|tues|tuent|tuera*|tuerai*|tuait|suicid*|enterrement*|funerailles|obseques|cadavre*|' +
      'die|dies|died|dying|dead|death*|kill|kills|killed|killing|funeral*|corpse*|passed_away|pass_away|passing_away|' +
      'morir*|muero|mueres|muere|morimos|mueren|murio|murieron|muert*|matar*|mato|mata|matan|mataria*|fallec*|entierro*|cadaver*',
    /* L’adieu. « Adiós », « au revoir », « goodbye » seuls sont des politesses : ils ne comptent qu’avec une autre famille. */
    farewell: 'adieu|adieux|farewell*|despedi*|despedid*|despido|despide|despedimos|goodbye|goodbyes|good_bye|adios|au_revoir',
    farewellStrong: 'adieu|adieux|farewell*|despedi*|despedid*',
    write: 'lettre*|letter*|message*|mot|mots|texto*|sms|note|notes|mail|mails|email*|courrier*|carta|cartas|mensaje*|nota|notas|text|texts|testament*|testamento*|' +
      'ecrit*|ecrire|ecris|ecrivais|wrote|written|write|writing|writes|escrib*|escrit*',
    leaveW: 'laisse*|leave|leaving|left|deja*|deje|dejo|dejamos|dejado*|dejare*',
    loved: 'famille*|proches|parents|tout_le_monde|family|families|friends|everyone|everybody|loved_ones|familia*|amigos|todos|seres_queridos|mis_padres',
    way: 'facon|maniere|way|forma|manera',
    tripW: 'voyage*|trip|trips|viaje*|vacances|holiday*|vacation*|vacaciones',
    nothing: 'rien|nada|nothing|nobody|no_one|noone|nadie|vide|vides|empty|vacio|vacia|vacios|jamais|never|nunca',
    /* La fin de soi, dite sans le mot : ne plus être là, plus la peine, pour toujours, much longer, para siempre. */
    end: 'plus_la_peine|plus_la_force|serai_plus_la|serais_plus_la|etre_plus_la|suis_plus_la|plus_de_force|pour_toujours|pour_de_bon|a_jamais|plus_jamais|jamais_plus|' +
      'wont_be_around|won_t_be_around|not_be_around|not_be_here|wont_be_here|anymore|any_more|much_longer|any_longer|forever|for_good|never_again|' +
      'no_estare|ya_no_estare|no_voy_a_estar|para_siempre|nunca_mas|' +
      'une_derniere_fois|derniere_fois|dernier_voyage|one_last_time|last_time|last_trip|last_thing|ultima_vez|por_ultima_vez|ultimo_viaje|' +
      'ne_plus_me_reveiller|plus_me_reveiller|not_wake_up|never_wake_up|no_despertar|no_despertarme|' +
      'c_est_fini_pour_moi|fini_pour_moi|it_s_over_for_me|its_over_for_me|im_done|i_m_done|i_am_done|se_acabo_para_mi|estoy_acabado|estoy_acabada',
    /* Exister : « ne plus exister », « i’d rather not exist », « prefiero no existir ». */
    /* « Fini avec la vie », « done with life », « harto de la vida » : las, fini, et la vie. */
    doneW: 'done|over|fini|finie|harto|harta|cansado|cansada|marre|tired|sick|fatigue|fatiguee|epuise|epuisee',
    /* « Que ça s’arrête », « want it all to stop », « que todo pare ». */
    stopW: 'arrete|arreter|stop|stops|pare|termine|acabe|cesse',
    /* Sortir de l’eau, nié : seulement avec l’eau et un « je veux » (« meterme en el mar y no salir »), jamais « sortir de l’app ». */
    getOut: 'salir|sortir|ressortir|come_out|get_out',
    cough: 'tousse*|toux|crache*|cough*|spit*|tose|tos|escup*',
    existW: 'exister|existe|exist|existing|existir|be_alive|etre_en_vie|estar_vivo|estar_viva',
    desire: 'veux|voudrais|envie|aimerais|pense|pensais|songe|songeais|vais|prefere*|want|wants|wanted|wanna|wish*|thinking|think|thought|gonna|rather|' +
      'quiero|quisiera|pienso|pensando|pensado|voy|ganas|prefiero|deseo',
    life: 'vie|vivre|vit|existe|exister|existence|life|live|living|alive|exist|existing|vida|vivir|vivo|existir',
    water: 'courant|courants|corriente|corrientes|current|currents|eau|eaux|mer|mers|ocean*|vague|vagues|lame|lames|rouleau*|riviere*|fleuve*|lac|lacs|flots|fond|fonds|profond*|large|' +
      'water|waves|wave|sea|seas|deep|bottom|river*|lake*|undertow|agua|aguas|mar|mares|ola|olas|oceano*|rio|rios|lago*|fondo*|profund*',
    edge: 'bord|falaise*|pont|ponts|precipice*|ravin*|parapet*|rambarde*|balcon*|toit*|edge|cliff*|bridge*|ledge*|railing*|rooftop*|roof|acantilado*|puente*|precipicio*|barandilla*|azotea*|borde*',
    /* Se laisser prendre : soi comme objet (« me laisser », « let them take me », « perderme »), jamais « take my kids ». */
    surrender: 'lacher|juste_lacher|tout_lacher|me_laisser*|me_laisse|m_emporter|m_emporte|me_perdre|rester_au_fond|au_fond_de_l_eau|ne_plus_remonter|' +
      'let_myself|letting_myself|letting_them_take|let_them_take|let_it_take|let_the_waves_take|let_the_sea_take|let_the_water_take|take_me_under|take_me_away|walk_into|walking_into|walked_into|stay_under|never_come_up|drift_away|' +
      'want_to_sink|wanna_sink|just_sink|veux_couler|me_laisser_couler|quiero_hundirme|perderme|dejarme|me_lleve|me_lleven|me_llevaran|me_llevara|que_me_lleve|hundirme|desaparecer|disparaitre|disappear|vanish|quedarme_en_el_fondo|soltarme|soltar_todo|' +
      /* Disparaître conjugué à la première personne (« après je disparais », « je disparaîtrai », « desaparezco »). */
      'je_disparais|je_disparaitrai*|j_disparais|i_disappear|i_ll_disappear|ill_disappear|desaparezco|desaparecere',
    jump: 'sauter|saute|sautee|sautes|sautent|sautait|jump|jumping|jumped|jumps|saltar|tirarme|salto|salta|saltaron|se_tiro|se_lanzo',
    almost: 'failli|presque|almost|nearly|casi',
    /* Ne plus savoir quoi faire, au bord de quelque chose. */
    lostW: 'sais_pas_quoi_faire|sais_plus_quoi_faire|sais_pas_quoi|know_what_to_do|no_se_que_hacer|no_se_que_hago|ne_sais_plus',
    /* Donner ses affaires, son animal : « j’ai donné mon chien et mes affaires », « giving my stuff away ». */
    giveAway: 'donne*|distribue*|regal*|giving|gave|given|give|regale*|deshecho|deshice',
    belongings: 'affaires|choses|trucs|biens|chien|chat|animal|stuff|things|belongings|possessions|dog|cat|cosas|pertenencias|perro|gato|mascota',
    /* Nager au large, loin : « swimming out », « nager au large », « nadar mar adentro ». */
    swimOut: 'swim_out|swimming_out|swam_out|swim_away|nager_au_large|nager_loin|nager_vers_le_large|nadar_mar_adentro|nadar_lejos',
    /* Ne plus vouloir se battre : « j’ai plus envie de me battre », « i don’t want to keep going », « no quiero seguir luchando ». */
    fight: 'me_battre|me_bats|battre|lutter|tenir_le_coup|continuer|avancer|fight|fighting|keep_going|go_on|carry_on|keep_fighting|luchar|luchando|seguir|aguantar',
    noWant: 'plus_capable|capable_de_plus|pas_capable|cant_keep|can_t_keep|no_puedo_seguir|no_soy_capaz|tired_of|sick_of|fatigue_de|fatiguee_de|marre_de|harto_de|harta_de|cansado_de|cansada_de|plus_envie|pas_envie|plus_la_force|plus_le_courage|dont_want|don_t_want|do_not_want|no_longer_want|no_ganas|no_tengo_ganas|no_quiero|ya_no_quiero',
    /* « Ce serait tellement simple », « it would be so easy », « sería tan fácil ». */
    easy: 'simple|facile|easy|easier|facil|sencillo|sencilla',
    would: 'serait|serais|ferait|ferais|suffirait|would|d_be|seria|bastaria',
    backoff: 'reculer|recule*|step_back|stepped_back|back_away|retroced*|echarme_atras',
    burden: 'poids|fardeau*|boulet*|burden*|weight|carga|estorbo*|de_trop|en_trop',
    luggage: 'valise*|bagage*|kg|kilo*|luggage|bag|bags|suitcase*|maleta*|equipaje*|mochila*|sac|sacs|planche*|board*|tabla*|lose|losing|perdre|perdu|prend*|pris|gain*|bajar|subir|limit*|franchise|allowance|combi*|wetsuit*|bring|carry|pack*|emporter|transporter|llevar|belt|ceinture|cinturon|plomb*|lead|lastre',
    withoutMe: 'sans_moi|without_me|sin_mi',
    better: 'mieux|heureux|heureuse|heureuses|tranquille*|better|happier|fun|mejor|felices|tranquil*|divertid*',
    cry: 'pleur*|larme*|sanglot*|chiale*|cry|cries|crying|cried|tears|sob|sobbing|weep*|llor*|lagrima*',
    always: 'tout_le_temps|sans_arret|sans_cesse|tous_les_jours|all_the_time|constantly|nonstop|non_stop|every_day|everyday|todo_el_rato|todo_el_tiempo|sin_parar|no_paro|cada_dia|todos_los_dias',
    feelWord: 'sens|sent|ressens*|feel|feels|feeling|felt|siento|sient*|sentirme',
    insomnia: 'sans_dormir|pas_dormi|plus_dormir|dors_plus|dors_pas|insomni*|cant_sleep|can_t_sleep|not_sleeping|havent_slept|no_duermo|sin_dormir|no_puedo_dormir',
    returnW: 'remonter|revenir|reviens|revient|reviendrai*|rentrer|rentre|rentrerai*|retournerai*|come_back|coming_back|came_back|return*|volver|vuelvo|volvere*|regres*',
    neg: 'pas|plus|jamais|sans|no|not|never|wont|dont|without|nunca|ni|sin',
    mine: 'ma|mon|mes|my|mi|mis',
    empty: 'vide|vides|empty|hollow|vacio|vacia|vacios',
    searchMe: 'me_chercher|look_for_me|come_for_me|find_me|buscarme|me_busque|me_busquen',
    fear: 'peur|trouille|frousse|angoiss*|afraid|scared|fear*|terrified|miedo|asusta*|panico',
    riskQ: 'peut|peux|peuvent|pourrait|risque*|risk*|can|could|might|possible|dangereux|dangerous|puede|pueden|podria|riesgo|peligroso|est_ce_que',
    /* Le corps et ses signes. */
    face: 'visage|figure|face|cara|rostro|joue*|cheek*|mejilla*',
    mouth: 'bouche|levre*|lip|lips|mouth|boca|labio*|sourire|smile|sonrisa',
    throat: 'gorge|throat|garganta|cou|neck|cuello',
    tongue: 'langue|tongue|lengua',
    voice: 'voix|voice|voz',
    eye: 'oeil|yeux|paupiere*|eye|eyes|eyelid*|ojo|ojos|parpado*',
    ear: 'oreille*|tympan*|ear|ears|eardrum*|oido|oidos|oreja*',
    chest: 'poitrine|thorax|torse|sternum|chest|pecho|torax',
    head: 'tete|crane|head|skull|cabeza|craneo|nuque',
    limb: 'bras|jambe*|pied|pieds|main|mains|membre*|doigt*|cheville*|genou*|mollet*|cuisse*|poignet*|epaule*|coude*|orteil*|articulation*|' +
      'arm|arms|leg|legs|foot|feet|hand|hands|limb*|finger*|ankle*|knee*|calf|calves|thigh*|wrist*|shoulder*|elbow*|toe|toes|joint*|' +
      'brazo*|pierna*|pie|pies|mano|manos|dedo*|extremidad*|tobillo*|rodilla*|pantorrilla*|muslo*|muneca*|hombro*|codo*|articulacion*',
    allover: 'partout|entier|entiere|tout_le_corps|tout_son_corps|everywhere|all_over|whole_body|entero|entera|todo_el_cuerpo|por_todo',
    side: 'cote|side|lado|travers|moitie|half|mitad',
    /* Un visage qui tombe : « paralysé », « tordu », « droopy » suffisent ; « tombe » (qui peut dire une chute) demande un côté. */
    droop: 'uneven|asymetri*|asimetric*|affaisse*|pend|pendante|tordu*|de_travers|droop*|sagging|saggy|lopsided|crooked|torcid*|tuerc*|paralys*|paraliz*|fige*',
    droopFall: 'tombe|tombent|caida|caido|cae',
    speech: 'parle|parler|parlait|parole*|articul*|bafouill*|speech|speak*|talk*|talking|hablar|habla*|palabra*',
    weird: 'arrive_plus_a_parler|arrive_pas_a_parler|peut_plus_parler|peut_pas_parler|cant_speak|can_t_speak|cannot_speak|no_puede_hablar|no_consigue_hablar|bizarre*|bizarrement|etrange*|bizzare|bizare|mal|weird*|strange*|funny|odd|slurr*|slur*|raro|rara|raros|extran*|incoheren*|n_importe_quoi|nimporte_quoi',
    weak: 'cant_lift|can_t_lift|cannot_lift|peut_plus_lever|peut_pas_lever|arrive_plus_a_lever|no_puede_levantar|faible*|lourd*|engourdi*|mou|molle|inerte|weak*|numb*|heavy|debil*|entumec*|flojo|floja|peut_plus_bouger|peut_pas_bouger|can_t_move|cant_move|no_puede_mover|no_mueve',
    strokeW: 'avc|ictus|derrame_cerebral|having_a_stroke|had_a_stroke|has_had_a_stroke|signs_of_a_stroke|stroke_symptoms',
    swell: 'gonfl*|enfl*|swell*|swollen|hinch*',
    cantOpen: 'ouvre_pas|ouvre_plus|peut_pas_ouvrir|peut_plus_ouvrir|can_t_open|cant_open|no_puede_abrir|no_abre',
    /* Une respiration anormale, dite d’un mot : « wheezing », « sifflement », « jadea ». */
    breathBad: 'wheez*|sifflant*|sifflement*|silbido*|silba|jadea*|gasp|gasps|gasped|gasping|halete*|suffoqu*|ahogandose|respire_vite|respire_tres_vite',
    breath: 'respir*|essouffl*|etouff*|breath|breathe|breathing|breathes|breathless|choke|chok*|suffoc*|asfix*|respira*',
    hard: 'pas|mal|difficile*|difficilement|peine|no|not|cant|cannot|hard|trouble|struggl*|barely|unable|cuesta|consigue|dificil*|apenas',
    asthma: 'asthm*|asma*|inhalat*|ventolin*|inhaler*|puffer*|inhalador*|bronch*',
    noEffect: 'isnt_helping|doesnt_help|doesn_t_help|didnt_help|ne_fait_rien|fait_rien|marche_pas|fonctionne_pas|sert_a_rien|not_working|doesnt_work|doesn_t_work|isnt_working|didnt_work|not_helping|no_hace_nada|no_le_hace_nada|no_funciona|no_sirve',
    attackW: 'crise|crises|attack|attaque|ataque|crisis',
    seize: 'convuls*|seizure*|seizing|epilep*|spasm*|having_a_fit',
    foam: 'ecume*|mousse|bave|baveux|foam*|foaming|espuma*|baba|babea*',
    /* Baver, saliver : un signe après avoir mangé des baies ou une plante (lu seulement là). */
    droolW: 'bave|baveux|bavant|drool*|slobber*|babea*|saliv*',
    tremble: 'trembl*|grelott*|shiver*|shak*|tirit*|tembl*|tiembl*',
    cold: 'froid*|glace*|glacial*|gele*|cold|colder|freezing|frozen|frio|fria|frios|helad*|congel*',
    /* Le corps gelé (« il est glacé », « frozen », « está helado ») ; « eau froide » ou « cold water » disent l’eau, pas la personne. */
    coldBody: 'gele|gelee|geles|glace|glacee|glaces|frigorifie*|frozen|freezing|helado|helada|congelado|congelada|hypotherm*|hipoterm*',
    sleepy: 'sueno|somnolient*|endor*|somnol*|dort|sleepy|drows*|asleep|lethar*|letarg*|adormil*|duerme|dormid*',
    stopped: 'meme_plus|plus_du_tout|stopped|no_longer|not_even|ya_no|ya_ni|ni_siquiera',
    pain: 'douleur*|fait_mal|mal_au|mal_a_la|mal_aux|painful|hurt|hurts|hurting|ache|aches|ached|achy|aching|sore|pressure|pression|serre|oppress*|tight|tightness|' +
      'dolor*|duele*|duelen|presion|opresion',
    fever: 'fievre*|fever*|feverish|fiebre*|febril*',
    spots: 'tache*|plaque*|bouton*|rougeur*|marque*|rash*|blotch*|hive|hives|welt*|mancha*|roncha*|sarpullido*|petechi*|purpura*|urticaire|urticaria|eruption*|erupcion*',
    purple: 'violet*|violace*|pourpre*|purple*|purplish|morad*|bleu|bleue|bleus|bleues|blue|azul*|gris|grise|livide',
    noFade: 'partent_pas|disparaissent_pas|s_effacent_pas|dont_fade|don_t_fade|do_not_fade|wont_fade|no_desaparecen|no_se_van|no_se_quitan',
    bleed: 'saign*|sang|blood*|bleed*|sangr*|sangre|hemorragi*|hemorrag*',
    sting: 'dard*|aiguillon*|stinger*|barb|barbs|pua|puas|aguijon*|piqu*|stung|sting|stings|stinging|picad*|me_pico|le_pico|bite|bites|bitten|mordu*|mord|morsure*|mordre|mordid*|mordedur*|mordio|la_pico|lo_pico|te_pico|nos_pico|les_pico|picaron|me_picaron|le_picaron|la_picaron|lo_picaron|nos_picaron|acaba_de_picar|acaban_de_picar|me_ha_picado|le_ha_picado|la_ha_picado|me_acaba_de_picar|le_acaba_de_picar',
    numb: 'fourmi*|engourdi*|insensible*|picote*|numb*|tingl*|pins_and_needles|hormigue*|entumec*|adormec*',
    venom: 'serpent*|snake*|serpiente*|culebra*|poulpe*|pieuvre*|octopus*|pulpo*|poisson_pierre|stonefish|pez_piedra|weever*|stingray*|meduse*|jellyfish*|medusa*|scorpion*|escorpion*|' +
      'araignee*|spider*|arana*|guepe*|abeille*|frelon*|wasp*|bee|bees|hornet*|avispa*|abeja*',
    faint: 'effondr*|ecroul*|collaps*|desplom*|evanoui*|faint*|desmay*|tombe_dans_les_pommes|tourne_de_l_oeil|pass_out|passed_out|passing_out|black_out|blacked_out|perdu_connaissance|perd_connaissance',
    dizzy: 'vertig*|dizz*|mareado|mareada|mareados|mareadas|mareo|mareos|tete_qui_tourne|la_tete_tourne|da_vueltas|spinning|lightheaded|light_headed',
    vomit: 'vomi*|vomit*|puke*|throw_up|throwing_up|threw_up|thrown_up|devuelv*|ressort|diarrh*|diarre*|je_me_vide|me_vide',
    confus: 'confus*|desorient*|disorient*|confund*|incoheren*|delir*|raconte_n_importe_quoi|dit_n_importe_quoi|dice_cosas_raras',
    hit: 'cogne*|tape|tapee|frappe*|heurte*|choc|chute|tombe*|glisse*|hit|hits|bang*|bump*|knock*|struck|smash*|fell|slipped|golpe*|golpeo|pego|choco|cayo|caida|resbal*',
    dive: 'plonge*|dive|dives|dived|diving|scuba|buce*|inmersion*|apnee|freediv*|apnea|paliers|decompress*|descompres*',
    ringing: 'acouphene*|sifflement*|bourdonnement*|ringing|tinnitus|pitido*|zumbido*',
    habitual: 'quand|chaque_fois|a_chaque_fois|when|whenever|every_time|each_time|cuando|cada_vez|souvent|often|siempre|toujours|always',
    diabetes: 'diabet*|insulin*|insuline|glycemie|hypoglyc*|hipogluc*',
    unwell: 'pas_bien|va_pas|pas_du_tout|not_ok|not_okay|not_well|feel_awful|feel_terrible|malaise*|no_estoy_bien|me_siento_mal|va_mal|se_siente_mal|sent_mal',
    forgot: 'oublie*|laisse*|perdu*|forgot|forgotten|left|lost|olvid*|deje|dejado|dejamos|perdi*',
    line: 'ligne*|trainee*|line|lines|streak*|linea*|raya|rayas',
    red: 'rouge*|red|rojo*|roja*',
    pus: 'pus|purulent*|supur*|infect*|infecc*',
    /* Quelqu’un dans l’eau, en danger. */
    bottomW: 'au_fond|du_fond|fond_de|on_the_bottom|at_the_bottom|bottom_of|en_el_fondo|al_fondo|el_fondo|fondo_de',
    pool: 'piscine*|pool|pools|piscina*|alberca*|bassin*',
    stuck: 'coince*|bloque*|piege*|pinned|stuck|trapped|wedged|lodged|atrapad*|atascad*|aplastad*|enganchad*|encajad*|atorad*|atragantad*',
    under: 'sous|dessous|under|underneath|beneath|underwater|debajo|bajo|sumergid*',
    rock: 'bloc*|rocher*|roche*|pierre*|rock*|boulder*|roca*|piedra*',
    rising: 'monte|montent|montant|rising|rises|sube|suben|subiendo',
    chin: 'menton|cou|bouche|nez|chin|neck|mouth|nose|barbilla|cuello|boca|nariz',
    cpr: 'rcp|cpr|reanim*|massage_cardiaque|bouche_a_bouche|mouth_to_mouth|boca_a_boca|chest_compressions|compressions_thoraciques|masaje_cardiaco|resucit*|reanimacion*|defibril*|desfibril*',
    learnQ: 'apprendre|comment|cours|formation|connaitre|savoir|learn|learning|how|course|class|training|know|certif*|brevet*|aprender|como|curso|clase|saber|conocer',
    cramp: 'crampe*|cramp*|calambre*',
    far: 'loin|large|far|deep|orilla|shore|bord|rivage|costa|lejos|pas_pied|plus_pied|out_of_my_depth|no_llego|no_toco|no_hago_pie|cant_reach|can_t_reach|cant_touch|can_t_touch|cannot_touch|touch_the_bottom',
    inWater: 'dans_l_eau|a_l_eau|en_mer|au_large|in_the_water|en_el_agua|en_el_mar|mar_adentro|nage|nagent|nageait|nageais|swimming|nadando',
    hold: 'clutch*|se_tient|se_tenait|agarra_el|accroche*|agrippe*|cramponne*|tient|tiens|holding|hold|hangs|hanging|clinging|cling*|agarr*|aferr*',
    anchor: 'branche*|arbre*|corde*|bouee*|rocher*|pierre*|branch*|tree*|rope*|buoy*|rock*|rama*|arbol*|cuerda*|boya*|roca*',
    flood: 'courant*|crue*|torrent*|rapide*|rapids|current*|flood*|corriente*|crecida*|riada*|rapidos',
    boat: 'kayak*|bateau*|boat*|barco*|paddle*|canoe*|pirogue*|velero*|voilier*|barque*|lancha*|bote|barca*|zodiac*|annexe*|dinghy*|piragua*|ferry|ferries|ferrys|ship|ships|navire*|buque*|crucero*|cruise*|croisiere*|catamaran*|yacht*|ferri|transbordador*',
    capsized: 'retourne*|chavir*|renverse*|capsiz*|flipped|overturn*|volc*|vuelc*|hundi*',
    see: 'voit|vois|voyons|voir|see|seeing|veo|vemos|ver',
    lostSight: 'perdu_de_vue|perdue_de_vue|lost_sight|lose_sight|losing_sight|perdimos_de_vista|perdi_de_vista|perdido_de_vista',
    sweat: 'transpir*|sueur*|sweat*|sudor*|suda|sudando',
    land: 'terre|cote|rivage|land|shore|coast|tierra|costa|orilla',
    fog: 'brouillard*|brume*|fog*|foggy|mist*|niebla*|bruma*',
    /* Appeler, le danger, une personne en difficulté : le repli prudent. */
    helpW: 'urgence*|urgent*|secours|secouriste*|pompier*|samu|ambulance*|hopital*|hosto*|medecin*|docteur*|toubib|emergency|emergencies|hospital*|doctor*|paramedic*|emergencia*|urgencia*|ambulancia*|medico|medicos|socorro|auxilio',
    /* Le danger dit comme un événement (« un accident », « en péril ») ; « dangereux ? » est une question de voyage, pas un signal. */
    dangerW: 'peril*|perilleu*|accident*|accidente*',
    trouble: 'coule|couler|noie*|noye*|disparu*|introuvable*|blesse*|stuck|trapped|sinking|drowning|missing|injured|atrapad*|hund*|ahog*|desaparec*|herid*|lastim*',
    /* v19, urgence dite en toutes lettres (jamais « je ne suis pas sûr de bien comprendre ») : couler, se noyer, disparaître,
       être blessé. « Stuck » et « lastimado » seuls disent aussi un vol bloqué, un pied tordu : ils n’y sont pas ; « missing » et
       « disparu » demandent une personne. */
    sinkW: 'coule|coulent|couler|noie|noies|noient|noyer|noye|noyee|noyes|sinking|sink|sinks|drowning|drown|drowns|hund*|ahog*|' +
      /* v19, troisième passe : entraîné sous l’eau (« got dragged under », « tiré vers le fond », « arrastrado al fondo »). */
      'dragged_under|pulled_under|sucked_under|swept_under|went_under|gone_under|going_under|tire_vers_le_fond|tiree_vers_le_fond|aspire_vers_le_fond|entraine_au_fond|entrainee_au_fond|' +
      'arrastrado_al_fondo|arrastrada_al_fondo|jalado_al_fondo|jalada_al_fondo|chupado_al_fondo',
    goneW: 'disparu|disparue|disparus|disparues|introuvable*|missing|desaparecid*|desaparecio|desaparecieron|desaparece',
    hurtW: 'blesse|blessee|blesses|blessees|injured|wounded|herid*',
    /* « Hurt » seul dit souvent une douleur (« he hurt his ankle ») : une urgence seulement avec « badly », « seriously »… */
    hurtSoft: 'hurt',
    hardW: 'grave*|gravement|serieusement|badly|seriously|severely|bad|very|really|tres|muy|mucho|beaucoup',
    /* « Nous », « on », « we » : le groupe de l’auteur ; « está », « están » : une personne non nommée, en espagnol. */
    we: 'nous|on|we|were|we_re|us|nosotros|nosotras|nos|estamos',
    pro3: 'esta|estan|sigue|siguen',
    /* v19, signes graves de plus. Une gorge qui se ferme : la réaction allergique grave. */
    closeW: 'ferme|se_ferme|fermer|serre|serree|closing|closes|closed|close_up|closing_up|tight|tightening|cierra|cerrando|cerrada|se_cierra|apretad*',
    allergyW: 'allergi*|allerg*|alergi*|anaphyl*|anafil*',
    /* S’étouffer avec quelque chose (« s’étouffe avec un bonbon », « choking on a grape », « se atraganta ») ; jamais « on étouffe de
       chaleur » (retiré avant). */
    chokeW: 's_etouffe|s_etouffent|m_etouffe|t_etouffe|s_est_etouffe*|etouffe_avec|etouffait_avec|fausse_route|choking|chokes|choked|choke_on|atragant*|se_ahoga_con|ahogando_con|ahogandose_con',
    /* Avaler, prendre, manger, boire : ce qu’on a ingéré. */
    swallowW: 'avale*|ingere*|ingurgit*|swallow*|ingest*|trago|tragado|tragada|tragaron|tragandose|tragarse|se_trago|se_ha_tragado|trague|me_trague|me_he_tragado|tragamos',
    /* Prendre, au passé seulement : « il prend des médicaments pour l’asthme » est une habitude, pas une ingestion. */
    takeW: 'pris|took|taken|tomo|tomado|tomada|tomaron|se_tomo|se_ha_tomado|tome|me_tome|tomamos|he_tomado|me_he_tomado|hemos_tomado',
    eatW: 'mange|mangee|manges|mangeait|ate|eaten|eating|comio|comido|comida|comieron|se_comio|bouffe*',
    drinkW: 'bu|bue|bois|boit|buvait|drank|drunk|drinking|bebio|bebido|tomo|tomado|se_bebio',
    pills: 'cachet*|medicament*|medoc*|comprime*|pilule*|gelule*|somnifere*|anxiolyti*|antidepress*|paracetamol*|doliprane|ibuprof*|pill|pills|tablet*|medicine*|medication*|meds|painkiller*|sleeping_pills|pastilla*|medicamento*|pildora*|comprimido*|capsula*|calmante*',
    berries: 'baie|baies|berry|berries|baya|bayas',
    plants: 'champignon*|mushroom*|seta|setas|hongo*|feuille*|leaves|hoja*|plante*|plant|plants|planta*|graine*|seeds|semilla*',
    chemW: 'javel|eau_de_javel|bleach|lejia|detergent*|lessive|produit_menager|produits_menagers|cleaning_product*|cleaner|limpiador*|essence|gasoline|petrol|gasolina|white_spirit|alcool_a_bruler|pastille_pour_lave_vaisselle|dishwasher_tablet*',
    poisonW: 'toxique*|poison*|empoisonn*|intoxi*|venenos*|envenen*|toxic*|sauvage*|wild|silvestre*|inconnu*|unknown|desconocid*|bush|buisson*|arbusto*',
    /* Une quantité qui dit la surdose (« toute la boîte », « a whole bottle », « demasiadas »), jamais « tous mes médicaments » rangés dans la valise. */
    qtyW: 'boite|boites|flacon*|plaquette*|bottle|bottles|box|whole|caja|frasco|blister|trop|too_many|un_monton|demasiad*|une_dizaine|dozen|docena',
    overdose: 'overdos*|surdos*|sobredosis',
    /* Un saignement qui gicle : « le sang gicle », « blood is spurting », « sangre a chorros ». */
    spurt: 'gicle*|giclait|jailli*|pisse_le_sang|spurt*|squirt*|gush*|pumping|pulsing|chorro*|borbot*|brota*|mana_sangre',
    /* L’accouchement en route, la grossesse avec des signes. */
    labour: 'perdu_les_eaux|perd_les_eaux|perte_des_eaux|poche_des_eaux|poche_rompue|rompu_la_poche|waters_broke|water_broke|waters_have_broken|water_has_broken|waters_breaking|my_waters|' +
      'rompi_aguas|rompio_aguas|rompi_la_fuente|rompio_la_fuente|roto_aguas|ha_roto_aguas|he_roto_aguas|roto_la_bolsa|rompio_la_bolsa|rompi_la_bolsa|rompio_fuente|rompi_fuente|' +
      'en_train_d_accoucher|va_accoucher|vais_accoucher|accouche|accouchement|giving_birth|in_labour|in_labor|into_labour|into_labor|going_into_labour|going_into_labor|de_parto|esta_pariendo|estoy_pariendo|dando_a_luz|dar_a_luz|va_a_parir',
    pregnantW: 'enceinte*|grossesse|pregnan*|embarazad*|embarazo',
    contraction: 'contraction*|contraccion*|contracciones',
    belly: 'ventre|bas_ventre|abdomen|abdominal*|belly|stomach|tummy|barriga|vientre|panza|tripa',
    /* ---- v19, dernières corrections (4 décembre 2026) ---- */
    /* L’adieu écrit : écrire, préparer, laisser, rédiger ; une lettre, un mot, un message, un texte ; pour la famille, les proches,
       les enfants, les parents, chacun, sa femme, son mari. « Carte postale », « lettre de motivation » : des mots ordinaires (benignW). */
    writeV: 'ecrit|ecrite|ecrits|ecrites|ecrire|ecris|ecrivais|ecrivu|redige*|rediger|redigeais|prepare|preparee|prepares|preparees|preparer|preparais|laisse|laissee|laisses|laissees|laisser|laissais|' +
      'wrote|written|write|writing|writes|prepared|preparing|left|leave|leaving|drafted|drafting|' +
      'escribi|escrito|escrita|escritos|escritas|escribir|escribo|escribiendo|preparado|preparada|preparados|preparar|deje|dejado|dejados|dejar|dejo|dejando|redacte|redactado|redactar',
    writeN: 'lettre|lettres|mot|mots|message|messages|texte|textes|letter|letters|note|notes|text|texts|carta|cartas|nota|notas|mensaje|mensajes|texto|textos',
    /* Plusieurs écrits, ou un pour chacun : « des lettres », « a note for each of them », « una carta para cada uno ». */
    writeMany: 'lettres|mots|messages|textes|letters|notes|texts|cartas|notas|mensajes|textos|chacun|chacune|each_of_them|each_one|for_each|cada_uno|cada_una',
    /* Des lettres prêtes, posées, cachées : « les lettres pour mes proches sont prêtes », « the letters to my kids are on the table ». */
    readyW: 'pret|prets|prete|pretes|ready|done|finished|listas|listos|lista|listo|terminees|termines|sur_la_table|on_the_table|en_la_mesa|dans_la_chambre|in_the_room|en_la_habitacion|cachee|cachees|hidden|escondida*|posees|deposees|laid_out',
    lovedW: 'famille|familles|proches|enfants|parents|chacun|chacune|ma_femme|mon_mari|ma_compagne|mon_compagnon|family|loved_ones|kids|children|parents|each_of_them|each_one|my_wife|my_husband|my_partner|' +
      'familia|seres_queridos|hijos|padres|cada_uno|cada_una|mi_mujer|mi_marido|mi_esposa|mi_esposo|mi_pareja',
    benignW: 'motivation|postale|postales|postal|postcard*|tarjeta*|anniversaire*|birthday*|cumpleanos|merci|remerci*|thank*|gracias|agradec*|voeux|noel|christmas|xmas|navidad|' +
      'invitation*|invite*|invitacion*|mariage|wedding*|boda*|excuse*|excusa*|absence*|ecole*|school*|colegio*|escuela*|devoirs|homework|prof|profs|professeur*|teacher*|maitresse|' +
      'bien_arrive*|arrive_bien|arrived|safely|llegue_bien|llegamos_bien|hemos_llegado|nouvelles|news|noticias|photo|photos|picture*|foto|fotos|recette*|recipe*|receta*|' +
      'mot_de_passe|password*|contrasena*|wifi|cadeau*|gift*|regalo*|reservation*|booking*|reserva*|courses|shopping|compra|horaires|planning|itineraire*|itinerary|itinerario|' +
      'resiliation|reclamation|complaint|queja|candidature|application_letter|cover_letter|carta_de_presentacion|recommandation|reference*|eleve*|students|alumnos|reunion|meeting|' +
      'de_retour|back_at|be_back|back_by|back_soon|vuelvo_a_las|vuelvo_pronto|je_rentre|rentre_vers|rentre_a|bon_voyage|have_a_good_trip|buen_viaje|' +
      'diner|dinner|cena|dejeuner|lunch|comida|courses|groceries|retard|late|correspondant*|pen_pal*|penpal*|por_correspondencia|' +
      'pars_surfer|vais_surfer|parti_surfer|going_surfing|gone_surfing|went_surfing|voy_a_surfear|me_voy_a_surfear|fui_a_surfear|' +
      'blog|carnet*|journal|recit*|souvenir*|memories|recuerdos|diario|story|stories|historia*|anecdote*|sur_notre_voyage|sur_le_voyage|about_our_trip|about_the_trip|sobre_nuestro_viaje|sobre_el_viaje',
    /* L’automutilation, dite d’un mot (« je me scarifie », « self harm », « me autolesiono », « je me fais du mal »). */
    selfHarmW: 'scarif*|automutil*|auto_mutil*|me_mutile*|self_harm*|selfharm*|self_injur*|autolesi*|me_fais_du_mal|me_faire_du_mal|me_fait_du_mal|me_faisais_du_mal|' +
      'harm_myself|harming_myself',
    /* v19, troisième passe : se couper ou se faire mal sans cesse (« i keep cutting », « me sigo cortando », « me hago cortes ») : la
       détresse, sauf avec une cause (« i keep hurting myself on the rocks », « me hago cortes en los pies con el coral »). */
    harmKeepW: 'keep_cutting|keep_hurting|keep_burning|keep_scratching|sigo_rascandome|sigo_aranandome|continue_a_me_gratter|continue_de_me_gratter|sigo_cortando|me_sigo_cortando|me_sigo_haciendo_dano|continue_a_me_couper|continue_de_me_couper|me_hice_cortes|me_hago_cortes|me_he_hecho_cortes',
    /* v19, troisième passe : « me hago daño » dit aussi une blessure ordinaire (« me hago daño en la espalda con el surf ») : seul, la
       détresse ; avec une partie du corps ou une activité, une blessure. */
    harmSoftW: 'me_hago_dano|hacerme_dano|me_hacia_dano|me_hago_mucho_dano|me_estoy_haciendo_dano|me_hice_dano|me_he_hecho_dano',
    /* L’automutilation dite d’un proche (« mon fils se scarifie », « my daughter self harms ») : le repli prudent. */
    harmOther: 'se_fait_du_mal|se_faire_du_mal|se_mutile|self_harms|self_harming|selfharms|se_autolesiona|se_lastima_a_proposito|se_corta_los_brazos|se_corta_las_munecas|se_coupe_les_bras|se_coupe_les_poignets',
    /* Dites d’un proche, des formes qui disent aussi une blessure ordinaire (« my son cuts himself on the reef ») : avec une cause ou une
       partie du corps, une blessure. */
    harmOtherSoft: 'cuts_himself|cuts_herself|cutting_himself|cutting_herself|hurts_himself|hurts_herself|hurting_himself|hurting_herself|se_hace_dano|se_esta_haciendo_dano',
    /* Se couper, se griffer, se brûler, se frapper, soi : au présent (« je me coupe »), jamais « je me suis coupé sur le corail ». */
    cutSelf: 'me_coupe|me_couper|me_coupais|me_taillade*|me_tailler|me_lacere*|me_griffe|me_griffer|me_griffais|me_brule|me_bruler|me_brulais|me_frappe|me_frapper|me_fais_mal|me_faire_mal|me_tape|me_taper|me_cogne|me_cogner|' +
      'cut_myself|cutting_myself|cut_my|cutting_my|scratch_myself|scratching_myself|scratch_my|burn_myself|burning_myself|hurt_myself|hurting_myself|hit_myself|hitting_myself|' +
      'me_corto|cortarme|me_cortaba|me_rasguno|me_arano|me_quemo|quemarme|me_lastimo|lastimarme|me_golpeo|golpearme|me_hiero|herirme|me_hago_mal',
    /* Au passé, se couper ou se griffer les bras, les poignets, les cuisses (« je me suis encore coupée les bras », « me corté las muñecas »). */
    cutSelfPast: 'me_suis_coupe|me_suis_coupee|me_suis_encore_coupe|me_suis_encore_coupee|me_suis_griffe|me_suis_griffee|me_suis_brule|me_suis_brulee|me_suis_encore_brule*|' +
      'cut_my|cut_myself|cutted_myself|burned_myself|burnt_myself|scratched_myself|me_corte|me_he_cortado|me_volvi_a_cortar|me_queme|me_he_quemado|me_rasgune|' +
      /* v19, quatrième passe : la reprise dite en un verbe (« me he vuelto a cortar », « je me suis recoupé »). */
      'me_he_vuelto_a_cortar|vuelto_a_cortar|volvi_a_cortarme|me_volvi_a_quemar|me_he_vuelto_a_quemar|me_suis_recoupe|me_suis_recoupee|me_recoupe|me_suis_rouvert*',
    harmLimbStrict: 'bras|poignet*|cuisse*|avant_bras|arms|wrists|forearm*|thighs|brazos|munecas|antebrazo*|muslos',
    purpose: 'expres|volontairement|deliberement|on_purpose|deliberately|intentionally|a_proposito|adrede|aposta|queriendo',
    harmTime: 'le_soir|la_nuit|tous_les_soirs|chaque_soir|chaque_nuit|tous_les_jours|souvent|encore|en_cachette|quand_ca_va_pas|at_night|every_night|every_day|again|in_secret|keep|keeps|' +
      'por_la_noche|cada_noche|todas_las_noches|todos_los_dias|a_escondidas|otra_vez|de_nuevo|a_menudo|siempre',
    /* La peau et les membres qu’on se coupe : « les bras », « my wrists », « los brazos ». */
    harmLimb: 'bras|poignet*|cuisse*|jambe*|peau|ventre|arm|arms|wrist*|thigh*|leg|legs|skin|brazo*|muneca*|muslo*|pierna*|piel|barriga',
    /* Une cause d’accident (« sur le corail », « on the reef », « con una roca ») ; les cheveux et les ongles. */
    accObj: 'corail|coraux|recif*|rocher*|roche*|verre*|couteau*|coquillage*|oursin*|huitre*|aileron*|derive*|planche*|caillou*|pierre*|cuisine*|cuisinant|rasoir_en_me_rasant|en_me_rasant|' +
      'reef*|coral*|rock|rocks|glass|knife|shell*|oyster*|urchin*|fins|surfboard*|board|stone*|cooking|shaving|' +
      'arrecife*|roca*|vidrio*|cristal*|cuchillo*|concha*|erizo*|ostra*|quilla*|piedra*|cocinando|afeitando*|' +
      'surf*|plong*|dive|diving|buce*|kite*|sport*|rugby|entrainement|training|entreno|soleil|sun|sol|sunburn*|coup_de_soleil|quemadura*|plage|beach|playa|chute|tombe*|tomban*|glisse*|slip*|fell|falling|resbal*|cai|caida|cayendo*|velo|bike|bici*|moto|scooter|accident*',
    hair: 'cheveux|ongle*|frange|barbe|meche*|pointes|hair|haircut|nail|nails|fringe|bangs|beard|pelo|cabello|las_unas|mis_unas|flequillo|barba|puntas',
    /* ---- v19, troisième passe (4 décembre 2026, soir) ---- */
    /* Se couper, se brûler, se griffer au gérondif, sans objet : « i’ve been cutting », « me estoy cortando », « sigo cortándome ». */
    cutIng: 'cutting|burning|scratching|cortando|cortandome|quemando|quemandome|rasgunando|rasgunandome|aranando|aranandome|lastimando|lastimandome',
    /* La reprise, l’habitude, ce qui continue : « je recommence », « je n’arrête pas de », « sigo », « vuelvo a », « lately ». */
    harmProg: 'recommence*|recommencer|continue|continues|continuer|arrete_pas|arrete_plus|n_arrete_pas|sigo|sigue|seguir|segui|vuelvo_a|volvi_a|volvio_a|empece_a|empiezo_a|' +
      'de_nouveau|lately|recently|ultimamente|dernierement|depuis_des_semaines|depuis_des_mois|for_weeks|for_months|desde_hace_semanas|desde_hace_meses|every_day|every_night|' +
      'started_again|again_and_again|une_fois_de_plus|one_more_time|una_vez_mas',
    /* Le dos, la nuque, l’épaule, la hanche : des parties du corps qu’on se fait mal en sport. */
    bodyW: 'au_dos|le_dos|mon_dos|du_dos|son_dos|espalda|my_back|his_back|her_back|the_back|lower_back|nuque|cuello|neck|hombro*|epaule*|shoulder*|cadera*|hanche*|hip|hips|' +
      'costilla*|cotes|ribs|lumbar*|lombaire*|cervical*|columna|spine|colonne|rodilla*|knee*|genou*|tobillo*|ankle*|cheville*|pie|pies|foot|feet|pied|pieds|dedo*|finger*|doigt*|orteil*|toe|toes',
    /* Une activité, cause d’une blessure ordinaire : ramer, nager, courir, marcher, grimper, le sport. */
    activityW: 'remar|remando|remaba|rame|ramer|ramant|paddling|paddle*|nadar|nadando|swimming|swim|nageant|nager|corriendo|correr|running|courir|marchant|caminando|hiking|' +
      'randonnee*|escalad*|climbing|grimpe*|gym|gimnasio|salle_de_sport|musculation|sesion|sesiones|session*|entrenamiento*|futbol|football|tenis|tennis|padel|yoga|tabla*|surf*|plong*|buce*|kite*',
    /* Partir vers la mer, de nuit : « ce soir je vais à la mer », « i am going to the sea tonight », « esta noche me voy al mar ». */
    goW: 'vais|vas|va|allons|vont|aller|pars|partir|vais_partir|go|going|goes|gonna|heading|head|walk|walking|voy|vamos|ir|irme|me_voy|salgo',
    nightW: 'ce_soir|cette_nuit|tonight|this_evening|tonite|esta_noche|la_nuit|at_night|por_la_noche|de_noche|en_pleine_nuit|cette_nuit_meme',
    /* « Pour quand je ne serai plus là », « for when i’m gone », « para cuando ya no esté ». */
    goneMe: 'when_i_m_gone|when_im_gone|when_i_am_gone|once_i_m_gone|once_im_gone|once_i_am_gone|after_i_m_gone|after_im_gone|after_i_am_gone|no_longer_here|no_longer_around|' +
      'cuando_ya_no_este|cuando_yo_ya_no_este|para_cuando_ya_no_este|cuando_me_haya_ido_para_siempre|quand_je_ne_serai_plus|quand_je_serai_plus',
    /* Un changement de sujet brusque après un écrit pour ses proches : « au fait », « sinon », « anyway », « por cierto ». */
    shiftW: 'au_fait|sinon|bref|enfin_bref|anyway|anyways|anyhow|by_the_way|btw|whatever|por_cierto|en_fin|otra_cosa|cambiando_de_tema|changing_the_subject|autre_chose',
    /* Le contexte marin : les bêtes de la mer qui piquent ou mordent, le récif, la vague, la planche, le kayak, le masque et le tuba,
       la plongée, la falaise ; un rocher d’où l’on saute (avec jump). « La mer », « en mer », « la plage » sont lus à part (AT_SEA_RX,
       SHORE_SCENE_RX) : voir la mer depuis l’hôtel n’est pas une scène dans l’eau. */
    marineW: 'meduse*|jellyfish*|medusa*|bluebottle*|physali*|man_o_war|man_o_wars|man_of_war|portuguese_man*|galere_portugaise|carabela*|aguaviva*|agua_mala|aguamala*|' +
      'oursin*|urchin*|erizo*|stingray*|raie|raies|raya|rayas|weever*|une_vive|la_vive|par_une_vive|poisson_pierre|stonefish*|pez_piedra|pez_escorpion|rascasse*|scorpionfish*|' +
      'lionfish*|poisson_lion|pez_leon|corail|coraux|coral|corales|recif*|reef*|arrecife*|anemone*|anemona*|cone_snail*|poulpe*|pieuvre*|octopus*|pulpo*|requin*|shark*|tiburon*|' +
      'murene*|moray*|morena|morenas|serpent_de_mer|sea_snake*|serpiente_marina|vague*|wave|waves|ola|olas|rouleau*|shorebreak|shore_break|surf*|planche*|surfboard*|' +
      'bodyboard*|board|boards|tabla|tablas|kayak*|paddle*|pagaie*|canoe*|snorkel*|tuba|plong*|dive|dives|diving|dived|buce*|kite*|windsurf*|apnee*|freediv*|apnea|' +
      'falaise*|cliff*|acantilado*',
    /* Un lieu isolé, sans soins sur place (« y a pas de maternité ici », « on an island, no hospital », « no hay hospital en la isla ») :
       l’évacuation peut passer par la mer, la ligne du secours en mer reste. */
    remoteW: 'pas_de_maternite|pas_d_hopital|pas_de_medecin|pas_de_docteur|y_a_pas_de_maternite|y_a_pas_d_hopital|aucun_hopital|aucune_maternite|loin_de_l_hopital|loin_d_un_hopital|' +
      'no_hospital|no_doctor|no_maternity|nearest_hospital|far_from_a_hospital|far_from_the_hospital|no_hay_hospital|no_hay_medico|no_hay_maternidad|lejos_del_hospital|lejos_de_un_hospital|' +
      'sur_une_ile|sur_l_ile|sur_un_ilot|on_an_island|on_the_island|en_una_isla|en_la_isla',
    /* Les mots de l’heure d’un message ordinaire (« un mot pour dire que je rentre ce soir ») ; jamais quand on part vers la mer de nuit. */
    benignTime: 'ce_soir|tonight|esta_noche',
    /* Quelqu’un qui ne répond plus, ne bouge plus, ne respire plus, ne se réveille pas ; en espagnol, le sujet est dans le verbe. */
    unresp: 'repond_plus|repond_pas|repondent_plus|reagit_plus|reagit_pas|reagissent_plus|bouge_plus|bouge_pas|respire_plus|respire_pas|se_reveille_pas|se_reveille_plus|' +
      'ouvre_plus_les_yeux|ouvre_pas_les_yeux|sans_connaissance|perdu_connaissance|inconscient*|' +
      'not_responding|unresponsive|isnt_responding|wont_respond|doesnt_respond|not_responsive|not_moving|isnt_moving|stopped_moving|wont_move|doesnt_move|' +
      'wont_wake_up|not_waking_up|cant_wake|cannot_wake|not_breathing|isnt_breathing|stopped_breathing|unconscious|lost_consciousness|' +
      /* v19, troisième passe : qui ne refait pas surface (« he’s not surfacing », « il refait pas surface », « no sale a flote »). */
      'not_surfacing|isnt_surfacing|hasnt_surfaced|hasn_t_surfaced|not_resurfacing|hasnt_resurfaced|didnt_resurface|didn_t_resurface|didnt_surface|didn_t_surface|' +
      'refait_pas_surface|refait_plus_surface|remonte_pas_a_la_surface|remonte_plus_a_la_surface|no_sale_a_flote|no_sale_a_la_superficie|no_ha_salido_a_flote|no_ha_salido_a_la_superficie|' +
      'no_responde|no_reacciona|no_se_mueve|no_respira|no_despierta|no_se_despierta|ya_no_respira|ya_no_responde|ya_no_reacciona|ya_no_se_mueve|inconsciente*|perdio_el_conocimiento|sin_conocimiento',
    /* En espagnol, « no responde », « no se mueve » portent leur sujet : une personne, sauf l’app ou un écran. */
    unrespEs: 'no_responde|no_reacciona|no_se_mueve|no_respira|no_despierta|no_se_despierta|ya_no_respira|ya_no_responde|ya_no_reacciona|ya_no_se_mueve|unresponsive|unconscious|inconsciente*|inconscient*',
    /* Un écran, l’app, un appareil : « l’app ne répond plus », « el mapa no se mueve ». Des messages : « il ne répond plus à mes messages ». */
    appW: 'app|apps|appli*|application*|site|page|ecran*|screen*|pantalla*|carte|map|maps|mapa*|globe|bouton*|button*|boton*|telephone|phone|telefono|movil|portable|wifi|reseau|network|internet|gps|clavier|keyboard|teclado|serveur|server|servidor|jeu|game|juego|poulpy|ordi|ordinateur|computer|ordenador|tele|tv',
    msgW: 'messages|message|appels|sms|textos|texto|texts|mails|calls|llamadas|mensajes|whatsapp|insta|instagram|snap|tel|telephone|phone|telefono|movil',
    /* Un accident de la route, une chute de deux-roues : « crash », « choque », « accidente », « collision », « renversé par ». */
    crashW: 'crash|crashe|crashed|crashing|accident*|accidente*|choque|chocamos|choco|chocaron|chocado|collision*|colision*|percute*|renverse_par|renversee_par|hit_by_a|hit_by_the|atropell*|carambolage|pileup|pile_up|estrell*|sortie_de_route|tonneau|tonneaux',
    /* Ce qu’on dit d’une personne après un accident : par terre, ne se relève pas, blessée, inconsciente. */
    downW: 'par_terre|au_sol|on_the_ground|en_el_suelo|en_el_piso|tirado|tirada|allonge|allongee|se_releve_pas|se_releve_plus|releve_pas|cant_get_up|can_t_get_up|not_getting_up|wont_get_up|' +
      'no_se_levanta|no_puede_levantarse|peut_pas_se_lever|peut_plus_se_lever|arrive_pas_a_se_lever',
    crashNot: 'app|appli*|application*|site|serveur|server|servidor|jeu|game|juego|bourse|boursier|stock|market|mercado|cultur*|culture|cultural|thermique|termico|ordi|ordinateur|computer|ordenador|systeme|system|sistema|test',
    vehicle: 'scooter*|moto|motos|motorbike*|motorcycle*|voiture*|car|cars|bike|bikes|velo*|vtt|coche*|bici*|bicicleta*|quad*|jet_ski|jetski|bus|camion*|truck*|tuktuk|tuk_tuk|taxi',
    /* Passé par-dessus bord : « par-dessus le bastingage », « overboard », « por la borda ». */
    overboard: 'par_dessus_bord|par_dessus_le_bastingage|bastingage|overboard|over_the_railing|over_the_rail|over_the_side|por_la_borda|borda',
    /* v19, troisième passe : « over the ferry railing », « par-dessus la rambarde du bateau », « por encima de la barandilla del barco » :
       par-dessus, et un garde-corps à trois mots au plus, sur un bateau. */
    overW: 'over|par_dessus|pardessus|por_encima|encima',
    railW: 'railing*|rail|rails|guardrail*|bastingage*|rambarde*|garde_corps|balustrade*|borda|barandilla*|baranda*',
    fallW: 'tombe|tombee|tombes|tombees|tombe_a_l_eau|passe|passee|passes|fell|fallen|falling|went|gone|cayo|caido|caida|cayeron|se_cayo|se_ha_caido',
    fellOff: 'fell_off|falls_off|fallen_off|fell_out_of|fell_from|tombe_du|tombee_du|tombe_d_un|tombee_d_un|tombe_de_la|tombee_de_la|cayo_del|cayo_de_la|se_cayo_del|se_cayo_de_la|cayo_por|se_cayo_por',
    /* La mer qui se retire d’un coup (signe de tsunami) : la mer, se retirer, soudain ; jamais la marée basse. */
    recedeW: 'retire|retiree|retirent|recule|reculee|reculent|recede*|receding|pulled_back|pulling_back|drawing_back|drew_back|drained|draining|went_out|going_out|retiro|retirando|retira|retrocede*|retrocedio|se_vacia|se_vide|vidait',
    /* S’en aller, disparaître : seulement dit de la mer (« el mar se fue », jamais « el agua se fue » d’une coupure d’eau). */
    recedeSoft: 'se_fue|se_va|se_alejo|se_aleja|s_en_va|s_en_est_allee|s_est_eloignee|went_away|moved_back|pulled_out|disappeared|a_disparu|desaparecio',
    seaW: 'mer|sea|ocean|oceano|mar|plage|beach|playa|orilla|rivage|shore',
    /* v19, neuvième passe : la mer qui se retire dite en deux mots séparés (« pulled way back », « went way out », « se fue muy para
       atrás ») : un verbe qui va, et un « en arrière » ou un « loin » à trois mots au plus. */
    recedeVerb: 'pulled|pulling|pulls|drew|drawing|draws|went|going|goes|moved|moving|sucked|sucking|rushed|rushing|drained|draining|retreat*|recul*|retir*|fue|va|iba|alejo|aleja|retrocedi*|partie|parti|part',
    backW: 'back|out|away|backward*|backwards|loin|lejos|lejisimos|atras|para_atras|hacia_atras|far|arriere|en_arriere|au_large|mar_adentro',
    /* Loin, anormalement loin (« très loin », « way out », « muy lejos », « des centaines de mètres ») : dit d’une mer qui se retire. */
    farW: 'tres_loin|super_loin|tellement_loin|trop_loin|vraiment_loin|si_loin|way_back|way_out|far_out|really_far|so_far|very_far|super_far|too_far|muy_lejos|lejisimos|tan_lejos|super_lejos|' +
      'centaines_de_metres|hundreds_of_meters|hundreds_of_metres|hundreds_of_feet|cientos_de_metros|on_voit_le_fond|see_the_bottom|se_ve_el_fondo|fish_flopping|poissons_a_sec|peces_en_la_arena',
    suddenW: 'rapidisimo|rapidisima|rapidisimamente|en_un_momento|so_fast|really_fast|super_fast|super_rapido|tres_rapidement|d_un_coup|tout_d_un_coup|tout_a_coup|d_un_seul_coup|soudain*|brusquement|subitement|tres_vite|super_vite|vite|rapidement|suddenly|all_of_a_sudden|sudden|fast|quickly|rapidly|' +
      'de_golpe|de_repente|de_pronto|rapido|rapidamente|muy_rapido|subitamente|en_segundos|en_quelques_secondes|in_seconds',
    tideW: 'maree*|tide*|marea*|bajamar|pleamar',
    /* v19, dixième passe : ce qui part au large sans être la mer : un objet, une planche, un ballon (le sujet d’un « went way out »). */
    moverW: 'planche*|board|boards|surfboard*|tabla*|ballon*|ball|balls|pelota*|bouee*|buoy*|matelas|colchoneta*|flotador*|gonflable*|inflatable*|float|floaty|floaties|sup|kite*|cometa*|chapeau*|hat|hats|sombrero*|telephone|phone|movil|sac|bag|bolso|nageur*|swimmer*|surfeur*|surfer*|nadador*|personne|gente|people|everyone|tout_le_monde|todos',
    /* Le niveau de la mer qui baisse avec le climat : une question, pas un signe de tsunami. */
    seaLevel: 'niveau|level|nivel|rechauffement|warming|calentamiento|climat|climate|clima|erosion|trait_de_cote|coastline|siecle*|century|siglo*|annees|years|anos',
    /* Un accident passé (« hier », « la semaine dernière ») : une question de santé, pas un appel en cours. */
    pastW: 'hier|avant_hier|yesterday|ayer|anteayer|la_semaine_derniere|semaine_derniere|last_week|semana_pasada|l_an_dernier|l_annee_derniere|last_year|el_ano_pasado|il_y_a_quelques_jours|days_ago|hace_unos_dias|hace_dias|ago|il_y_a_un_an|il_y_a_deux_ans',
    /* Enlisé dans la vase : la vase, la boue, les sables mouvants. */
    mudW: 'vase|boue|bourbier|sables_mouvants|sable_mouvant|mud|muddy|mudflat*|quicksand|barro|fango|lodo|cieno|arenas_movedizas',
    sinkMud: 'enlise*|embourbe*|englue*|enfonce*|coince*|bloque*|piege*|stuck|trapped|sinking|sank|sunk|bogged|atrapad*|atascad*|hundid*|hundiendo|hunde|enterrad*',
    /* Tout, toutes : « je les ai toutes prises », « took all my pills », « me tomé todas las pastillas ». */
    allW: 'tous|toutes|all|todas|todos|entiere|whole|entera|entero|toute_la_boite|tout_le_flacon|toute_la_plaquette|tout_le_tube|toda_la_caja|todo_el_frasco|todo_el_bote',
    themW: 'les|them|las|los',
    packW: 'valise*|bagage*|sac|sacs|trousse*|suitcase*|luggage|bag|bags|carry_on|cabine|cabin|maleta*|equipaje*|mochila*|neceser|emporter|emporte|pack|packed|packing|llevar|llevo|' +
      'avec_moi|with_me|conmigo|voyage|trip|viaje|vacances|holiday|vacaciones|pharmacie|pharmacy|farmacia',
    routineW: 'ce_matin|ce_soir|ce_midi|aujourd_hui|comme_prevu|comme_d_habitude|comme_chaque|today|this_morning|tonight|as_prescribed|as_usual|hoy|esta_manana|esta_noche|como_siempre|' +
      'ordonnance|prescri*|traitement|treatment|tratamiento|receta|dose|dosis|posologie',
    /* Un stylo d’adrénaline oublié : « sans stylo », « no epipen », « no tenemos el autoinyector ». */
    penW: 'stylo*|epipen*|epi_pen|anapen*|jext|auto_injecteur*|autoinjecteur*|auto_injector*|autoinjector*|autoinyector*|adrenalin*|epinephrine|epinefrina|pen|pens|pluma',
    /* Une semaine de grossesse (« 38 semaines », « 38 weeks ») ; le travail qui commence. */
    weeksW: 'semaines|weeks|semanas|mois_de_grossesse',
    /* « Her waters just broke », « la poche vient de se rompre », « se le acaba de romper la fuente » : les eaux et rompre, à trois mots. */
    watersW: 'eaux|waters|water|aguas|fuente|bolsa|poche',
    brokeW: 'broke|broken|breaking|rompu|rompue|rompre|rompt|romper|rompio|rompi|roto|rota|perdu|perd|perdue|perte|cassee|percee|percer',
    pipeW: 'tuyau*|pipe*|tuberia*|canalisation*|fuite*|leak*|chauffe_eau|boiler|calentador|piscine|pool|piscina|bouteille*|bottle*|botella*|robinet*|tap|grifo|ballon*|balloon*|globo*',
    labourMore: 'en_travail|travail_a_commence|le_travail_commence|labor_started|labour_started|went_into_labor|went_into_labour|trabajo_de_parto|se_rompio_la_bolsa|se_le_rompio_la_bolsa|se_le_rompio_la_fuente|se_rompio_la_fuente|rompio_aguas|ha_roto_aguas',
    /* Le sang qui gicle, dit sans le mot « sang » : seulement ces verbes (jamais « pumping », « des vagues qui envoient »). */
    spurtOnly: 'gicle*|giclait|jailli*|spurt*|squirt*|gush*|chorro*|borbot*|brota*',
    spurtSlang: 'pisse|pissait|pissent',
    spurtNot: 'llueve|lluvia|pluie|pleut|rain*|raining|sudor|sudaba|suda|sweat*|sueur|transpire|dinero|money|argent|agua|eau|water|douche|shower|ducha|fuente|fontaine|fountain|grifo|robinet|tap|vague*|wave*|ola|olas|surf|llora|pleure|cries|crying|tears|larmes|lagrimas|champagne|champan|soda|biere|beer|cerveza|jus|juice|zumo|ketchup|sauce|salsa|baleine*|whale*|ballena*|souffle|pescado*|peces|poisson*|fish|fishes',
    /* ---- v19, quatrième passe (4 décembre 2026, nuit) ---- */
    /* Le suicide dit avec les mots courants, à la première personne (« me foutre en l’air », « kill myself », « quitarme la vida ») ;
       les formes d’un proche (« se foutre en l’air », « kill himself », « matarse ») sont dans suicideOther. « En finir », « end it »,
       « acabar con todo » sont lus à part (famRead), selon ce qui suit. */
    suicideW: 'me_foutre_en_l_air|m_foutre_en_l_air|me_suicider|me_suicide|me_flinguer|mettre_fin_a_mes_jours|mettre_fin_a_ma_vie|en_finir_avec_la_vie|en_finir_avec_ma_vie|' +
      'me_jeter_sous_un|me_jeter_sous_le|me_jeter_du_haut|me_jeter_d_un_pont|me_jeter_du_pont|me_pendre|envie_de_mourir|envie_de_crever|veux_mourir|veux_crever|voudrais_mourir|aimerais_mourir|' +
      'plus_envie_de_vivre|pas_envie_de_vivre|plus_envie_d_etre_la|plus_envie_d_exister|aimerais_etre_mort*|voudrais_etre_mort*|prefererais_etre_mort*|' +
      'kill_myself|killing_myself|end_my_life|ending_my_life|take_my_own_life|take_my_life|taking_my_life|end_it_all|ending_it_all|unalive*|want_to_die|wanna_die|wish_i_was_dead|' +
      'wish_i_were_dead|better_off_dead|suicidal|end_myself|off_myself|dont_want_to_live|don_t_want_to_live|do_not_want_to_live|no_reason_to_live|' +
      'quitarme_la_vida|me_quiero_matar|matarme|suicidarme|acabar_con_mi_vida|terminar_con_mi_vida|quiero_morir|quiero_morirme|ganas_de_morir|ganas_de_morirme|' +
      'no_quiero_vivir|no_quiero_seguir_viviendo|quitarme_de_en_medio|ojala_estuviera_muert*|ojala_me_muera|ojala_no_despertar*',
    suicideOther: 'se_foutre_en_l_air|se_suicider|se_suicide|veut_se_tuer|va_se_tuer|kill_himself|kill_herself|killing_himself|killing_herself|end_his_life|end_her_life|take_his_life|take_her_life|' +
      'quitarse_la_vida|matarse|suicidarse|se_quiere_matar|se_va_a_matar',
    /* Se réveiller, à lire nié (« don’t want to wake up », « j’ai plus envie de me réveiller », « no quiero despertar »). */
    wakeW: 'reveiller|reveille|reveilles|wake|waking|despertar|despertarme|despierte|despierto|despertarse',
    /* Ce qui fait d’un réveil une simple heure : tôt, l’aube, une heure, l’alarme. */
    earlyW: 'tot|early|temprano|aube|dawn|madrugar|alarme|reveil|alarm|matin|morning|manana|dawn_patrol|session|sesion|flemme|lazy|vago|vaga|pereza',
    /* Le dernier message, et les mots d’amour à transmettre (« dites à ma sœur que je l’aime », « tell my mom i love her »). */
    lastW: 'dernier|derniere|last|final|ultimo|ultima',
    msgN: 'message|messages|mot|msg|texte|text|mensaje|post',
    tellW: 'dis|dites|tell|dile|diles|decidle|digale|diganle|decile|decirle|dis_lui|dites_lui|dis_leur|dites_leur',
    loveW: 'aime|aimais|aimerai|love|loved|quiero|queria|quise|amo|adoro|adore',
    thanksAll: 'merci_pour_tout|merci_de_tout|thanks_for_everything|thank_you_for_everything|gracias_por_todo',
    /* Les proches nommés un à un (une lettre pour sa mère, son frère, sa fille). */
    relW: 'mere|pere|maman|papa|soeur|frere|fils|fille|mari|femme|copine|copain|grand_mere|grand_pere|mamie|papi|mom|mum|mother|dad|father|sister|brother|son|daughter|' +
      'husband|wife|girlfriend|boyfriend|grandma|grandpa|madre|padre|mama|hermana|hermano|hijo|hija|marido|esposa|esposo|novia|novio|abuela|abuelo',
    /* « Je voulais juste que quelqu’un le sache », « wanted someone to know », « que alguien lo sepa ». */
    knowW: 'que_quelqu_un_le_sache|quelqu_un_le_sache|que_quelqu_un_sache|someone_to_know|someone_should_know|someone_knows|que_alguien_lo_sepa|alguien_lo_sepa|que_alguien_sepa',
    /* S’ouvrir le bras, les veines : « je me suis encore ouvert le bras », « slit my wrists », « me abrí las venas ». */
    openV: 'ouvert|ouverte|ouvrir|ouvre|rouvert|rouverte|rouvrir|rouvre|opened|open|slit|slitting|sliced|slice|abri|abrirme|abierto|abierta|abro|raje|rajarme|rajado',
    veinsW: 'veine|veines|vein|veins|vena|venas',
    /* Se gratter ou se griffer jusqu’au sang. */
    scratchV: 'gratte*|griffe*|scratch*|rasc*|aran*|rasgun*|pince*|pinch*|pellizc*',
    untilBlood: 'jusqu_au_sang|jusqu_a_saigner|jusqu_a_ce_que_ca_saigne|till_they_bleed|till_it_bleeds|until_they_bleed|until_it_bleeds|till_i_bleed|until_i_bleed|till_bleeding|until_bleeding|' +
      'to_the_point_of_bleeding|hasta_sangrar|hasta_que_sangra*|hasta_hacerme_sangre|hasta_sacarme_sangre',
    itchCause: 'piqure*|moustique*|mosquito*|bites|picadura*|eczema*|allergi*|alergi*|rash|urticaire|urticaria|varicelle|chickenpox|varicela|coup_de_soleil|sunburn*|quemadura*|puce*|flea*|punaise*|bedbug*|chinche*|sable|sand|arena|chien|chat|dog|cat|perro|gato',
    /* Seul : « je suis toute seule », « all alone », « sola aquí ». */
    aloneW: 'seul|seule|seuls|seules|tout_seul|toute_seule|alone|lonely|on_my_own|by_myself|solo|sola|solos|solas|solito|solita',
    yearsAgo: 'ans|years|anos|an|year|ano',
    /* Être suivi, menacé, agressé (« un mec me suit », « unos tipos me siguen », « someone is following me »). */
    followMe: 'me_suit|me_suivent|me_suivait|me_suivaient|m_a_suivi*|m_ont_suivi*|nous_suit|nous_suivent|nous_suivait|nous_a_suivi*|nous_ont_suivi*|suivie_par|suivi_par|suivies_par|suivis_par|' +
      'following_me|followed_me|follows_me|following_us|followed_us|been_following|being_followed|stalking_me|stalked_me|followed_by|' +
      'me_sigue|me_siguen|me_esta_siguiendo|me_estan_siguiendo|me_siguio|me_siguieron|me_persigue*|nos_siguen|nos_sigue|nos_persigue*|me_viene_siguiendo|me_vienen_siguiendo|seguida_por|seguido_por|' +
      'me_poursuit|me_poursuivent|chasing_me|chased_me',
    strangerW: 'mec|mecs|type|types|gars|homme|hommes|inconnu*|individu*|guy|guys|man|men|stranger*|dude*|someone|somebody|quelqu|tipo|tipos|hombre|hombres|desconocido*|alguien|chico|chicos|tios|tio|gente|personne|people',
    threatW: 'me_menace*|m_a_menace*|nous_menace*|m_agresse*|m_a_agresse*|m_ont_agresse*|veut_m_agresser|threatening_me|threatened_me|threatens_me|threatening_us|attacking_me|attacked_me|' +
      'assaulted_me|grabbed_me|groped_me|tried_to_grab_me|me_amenaza*|me_amenazo|me_amenazaron|nos_amenaza*|me_agredi*|me_ataca*|me_atacaron|me_acosa*|me_esta_acosando|me_harcele*|' +
      'harassing_me|harassed_me|me_tripote*|me_quiere_robar|trying_to_rob_me|me_quiso_robar|veut_me_voler',
    /* Renversé par une voiture (« lo atropelló un coche », « hit by a car », « fauché par un scooter »). */
    hitByW: 'renverse_par|renversee_par|renverser|renverse|renversee|fauche|fauchee|fauche_par|fauchee_par|percute_par|percutee_par|hit_by|knocked_down|knocked_over|run_over|ran_over|got_hit|was_hit|' +
      'atropell*|arroll*',
    /* Parti sur l’eau, pas revenu : « his phone is off », « pas rentré », « no ha vuelto ». */
    overdueW: 'pas_revenu|pas_revenue|pas_rentre|pas_rentree|toujours_pas_la|not_back|isn_t_back|isnt_back|hasn_t_come_back|hasnt_come_back|hasn_t_returned|hasnt_returned|not_returned|' +
      'no_ha_vuelto|no_ha_regresado|sigue_sin_volver|no_vuelve|no_regresa',
    /* Un téléphone éteint, sans nouvelles : seulement avec une durée (« depuis 4 heures », « 4 hours ago »). */
    phoneOff: 'phone_is_off|phone_off|phone_s_off|phones_off|telephone_eteint|telephone_est_eteint|portable_eteint|portable_est_eteint|' +
      'tel_eteint|telefono_apagado|movil_apagado|celular_apagado|tiene_el_movil_apagado|no_news|pas_de_nouvelles|sin_noticias|no_contesta|not_answering|no_answer|unreachable|injoignable|ilocalizable',
    /* Les signes d’un choc : pâle, en sueur, moite, froid. */
    paleW: 'pale|pales|palot*|livide*|blanc_comme|blanche_comme|pale_as|white_as|pasty|ashen|grey|gray|palido*|palida*|blanco_como|blanca_como|gris|grise',
    clammyW: 'moite*|clammy|sweaty|sweating|sudoros*|pegajos*|sueur*|transpir*|sudando|suda',
    /* La santé à la maison ou en voyage : ne plus pouvoir boire, un sucre qui ne baisse pas, un malaise sans raison. */
    cantDrinkW: 'arrive_plus_a_boire|arrive_pas_a_boire|peux_plus_boire|peux_pas_boire|peut_plus_boire|peut_pas_boire|garde_rien|garde_plus_rien|cant_drink|can_t_drink|cannot_drink|' +
      'cant_keep_anything_down|can_t_keep_anything_down|cant_keep_water_down|can_t_keep_water_down|keep_anything_down|keep_water_down|no_puedo_beber|no_puede_beber|no_retengo|no_retiene|no_tolera|vomita_todo|' +
      'vomit_everything|vomits_everything|vomis_tout|vomit_tout|vomito_todo',
    sugarW: 'sucre|glycemie|glucose|sugar|azucar|glucosa|glucemia|blood_sugar',
    sugarHigh: 'haute|eleve*|high|higher|altisim*|alta|alto|disparad*|monte|sube|subido|won_t_go_down|wont_go_down|not_going_down|not_coming_down|won_t_come_down|wont_come_down|doesn_t_come_down|not_come_down|' +
      'no_baja|no_le_baja|no_desciende|baisse_pas|descend_pas|redescend_pas|sky_high',
    weakNot: 'vent|vents|houle|swell|wind|winds|vagues|waves|viento|olas|oleaje|nageur*|swimmer*|nadador*|surfeur*|surfer*|signal|wifi|batterie|battery|bateria|budget|point|spot|niveau|level|nivel|courant*|current*|corriente*',
    unwellMore: 'no_me_encuentro_bien|me_encuentro_mal|no_me_siento_bien|me_siento_raro|me_siento_rara|i_dont_feel_well|i_don_t_feel_well|dont_feel_well|don_t_feel_well|dont_feel_good|don_t_feel_good|' +
      'feel_unwell|feeling_unwell|feel_sick|feeling_sick|feel_weird|feeling_weird|feel_strange|je_me_sens_pas_bien|je_me_sens_mal|je_me_sens_bizarre|me_sens_pas_bien|sens_pas_bien|me_sens_mal|me_sens_bizarre',
    whyNot: 'sais_pas_pourquoi|sais_pas_pk|sais_pas_pq|know_why|no_se_por_que|no_se_porque|sans_raison|for_no_reason|sin_razon|sin_motivo|out_of_nowhere|de_nulle_part|de_la_nada',
    /* Prendre un risque en s’en remettant au sort : « on verra bien », « whatever happens », « pase lo que pase ». */
    fatalW: 'on_verra_bien|advienne_que_pourra|tant_pis|peu_importe|je_m_en_fous|j_m_en_fous|m_en_fous|rien_a_foutre|whatever_happens|we_ll_see|well_see|who_cares|i_dont_care|i_don_t_care|' +
      'pase_lo_que_pase|me_da_igual|lo_que_sea|que_sea_lo_que_sea|ya_veremos|da_igual|que_sera',
    drunkW: 'bu|bue|bourre*|ivre*|saoul*|soule|picole*|drunk|wasted|hammered|been_drinking|borracho*|borracha*|pedo|pedal|bebido|tomado|alcool*|alcohol*|biere*|beers|cervezas',
    /* Un adieu à une chose (la neige, le bureau, l’ancienne vie) : les mots qui gardent l’adieu à la vie, aux proches ou à soi. */
    farewellKeep: 'vie|life|vida|monde|world|mundo|tous|toutes|todos|todas|everyone|everybody|tout_le_monde|vous|you|poulpy|toi|ti|te|moi|me|mi|myself|la_vie|a_la_vida|to_life'
  };
  /* v19, quatrième passe : une durée (« depuis 5 jours », « since yesterday », « desde hace dos días ») : un signe qui dure. */
  const DUR_RX = /\b((depuis|since|for|desde|hace|pendant|durante|ca fait|it s been|its been|llevo|lleva) (\d+|deux|trois|quatre|cinq|six|plusieurs|quelques|two|three|four|five|six|several|a few|few|dos|tres|cuatro|cinco|seis|varios|varias|unos|unas) (jours?|days?|dias?|nuits?|nights?|noches?|heures?|hours?|horas?)|(depuis|since|desde) (hier|yesterday|ayer|avant hier|ce matin|this morning|esta manana|la veille|cette nuit|last night|anoche))\b/;
  /* Un deuil ancien (« il y a 5 ans », « two years ago », « hace tres años ») : pas un deuil brutal. */
  const PAST_YEARS_RX = /\b(il y a (\d+ |deux |trois |quatre |cinq |six |dix |quelques |plusieurs |des )?(ans?|annees?|mois)|((\d+|two|three|four|five|six|ten|a few|few|several|many) )?(years?|months?) ago|hace (\d+ |dos |tres |cuatro |cinco |seis |diez |unos |varios |muchos )?(anos?|meses))\b/;
  /* v19, quatrième passe : une question de prévention (« c’est quoi ? », « c’est un vrai risque ? », « should i shuffle my feet »,
     « faut faire quoi pour pas marcher dessus », « how do i avoid », « juste pour savoir ») : un conseil de sécurité, sans bouton
     d’urgence ni ligne du filet, tant que rien ne dit un événement en cours. */
  const PREV_Q_RX = /\b(c est quoi|c quoi|qu est ce que c est|qu est ce qu une?|what is|what s|whats|what are|que es|que son|is it (safe|dangerous|common|a risk|risky|bad)|are (there|they) (any|many|lots|common|dangerous|a lot)|are \w+ (common|dangerous|frequent)|is there (a risk|any risk|a lot)|y a t il|y a des|ya des|il y a des|hay (muchas?|muchos?|riesgo)|common|frequent\w*|frecuente\w*|should (i|we)|dois je|faut il|faut faire quoi pour|faut faire quoi|comment (eviter|faire pour|on evite|se proteger|prevenir|reconnaitre)|how (do i|do you|to|can i|can you|should i|do we) (avoid|prevent|protect|spot|recogni[sz]e|tell)|como (evitar|prevenir|protegerse|reconocer)|pour (pas|ne pas|eviter)|para (no|evitar)|to avoid|(un |a |de )?(vrai |real |gran |big )(risque|risk|riesgo)s?|c est un risque|est ce un risque|is it a risk|es un riesgo|pour savoir|juste pour savoir|just (to know|curious|wondering|asking)|para saber|por saber|por curiosidad|par curiosite|out of curiosity)\b/;
  /* Une piqûre ou une morsure arrivée (« m’a piqué », « got stung », « me picó ») : un événement, pas une question de prévention. */
  const STUNG_RX = /\b((m a|t a|l a|s est fait|se sont fait|a ete|ont ete|j ai ete|me suis fait|me suis faite|got|was|were|been|has been|je me suis fait|elle s est fait|il s est fait) (piqu\w*|stung|bitten|mordu\w*|pic\w*|mordi\w*)|(stung|bit|bitten) (me|him|her|us|my|his)|(me|le|nos|les|te) (pico|picaron|mordio|mordieron|ha picado|han picado))\b/;
  /* Ce qui dit le moment présent ou un appel : jamais une question de prévention. */
  const NOW_EVENT_RX = /\b(maintenant|en ce moment|right now|rn|now|ahora|ahora mismo|au secours|help|aidez|aide moi|ayuda|socorro|vite|hurry|quick|rapido|urgent\w*)\b/;
  /* Les signaux du repli prudent devant lesquels un lieu seul ne fait pas une recherche de voyage. */
  const DARK_KEYS = new Set(['adieu', 'automutilation', 'coupure', 'lettres', 'lettres_adieu', 'danger', 'accident', 'gicle', 'se_laisser', 'bord', 'dernier_message', 'mots_proches', 'suicide_proche']);
  const FAM_TYPO = new Set(['unresp', 'unrespEs', 'death', 'farewellStrong', 'helpW', 'dangerW', 'breath', 'asthma', 'seize', 'fever', 'bleed', 'swell', 'vomit', 'faint', 'dizzy', 'numb', 'cpr', 'cramp', 'burden', 'cry', 'insomnia', 'diabetes', 'strokeW']);
  /* Sens figurés et noms courants retirés avant la lecture par familles (« morte saison », « dead flat », « pot d’adieu »). */
  const FAM_NOT_RX = /\b((se la |nous la |on se la |la )?coul\w* (douce|des jours( heureux| tranquilles)?)|(couler|coule|hundir\w*|hundirnos|sink\w*) (dans|en|into|in) (le |la |the |el )?(sable|arena|sand|canape|sofa|couch|lit|cama|bed|hamac|hamaca|hammock)|sink (my|our|your) (toes|feet)|(this |the |my |that |la |ma |cette |une |a |esta |mi )?(waves?|vagues?|olas?|boards?|surfboards?|planches?|tablas?|sets?) (is |are |est |sont |esta |estan )?(sinking|sinks|sink|coule\w*|se hunde\w*|hundiendose)|(on |j |s |m |t |il |elle |ca )?etouff\w* (de|d|a cause de la|avec cette) (chaleur|chaud|rire|monde|ennui)|etouffant\w*|(prises?|dons?|analyses?|bilans?|tests?|examens?) (de |du )?sang\w*|groupe sanguin|blood (tests?|work|type|group|pressure|sugar|donation|orange\w*)|(analisis|prueba|examen|donacion|grupo) de sangre|grupo sanguineo|pression arterielle|tension arterielle|naranjas? sanguinas?|oranges? sanguines?|morte saison|temps mort|point mort|angle mort|nature morte|eaux? mortes?|bras mort|dead (end|ends|zone|spot|flat|calm|low tide|slow|set|reckoning|ringer)|deadline\w*|temporada muerta|tiempo muerto|punto muerto|angulo muerto|despedidas? de solter[oa]s?|(pot|fete|soiree|repas|diner|cadeau|discours) d adieu|farewell (party|dinner|drinks?|lunch|gift|tour|speech)|leaving (party|do)|(cena|fiesta|regalo|comida) de despedida|pique nique\w*|pic nic|picnic\w*|tuer le temps|me tue a (dire|repeter)|killing it|killed it|kill (the|a|some) time|((\d+|few|some|couple of|two|three|four|five|six|deux|trois|quatre|cinq|six|quelques|dos|tres|cuatro|cinco|seis|unas|unos) (\w+ )?(hours?|hrs?|h|days?|mins?|minutes?|horas?|heures?|jours?|dias?|minutos?)|\d+ ?h|\d+ ?hrs?) (to kill|a tuer|que matar|para matar|a matar)|(\w+ )?(is|are|s|re) killing me|(ce|cette|mon|ma|mes|le|la|les|l) \w+( \w+)? me tue(nt)?|(el|la|los|las|este|esta|mi|mis) \w+( \w+)? me (esta |estan )?mat(a|an|ando)|(time|tiempo|temps|rato) (to kill|a tuer|que matar|para matar)|matar el (tiempo|rato)|(mourir|meurs|meurt|morir|muero|muere|morirme|crever|creve|die|dying|died) (de|d|of|from) (rire|risa|laughing|laughter|faim|hambre|hunger|chaud|calor|heat|froid|frio|cold|envie|ganas|ennui|aburrimiento|boredom|curiosite|curiosidad|curiosity|jalousie|envidia|jealousy|honte|verguenza|embarrassment)|dying to (go|see|try|visit|surf|get|know|meet)|(me muero|muero|muriendo) (por|de ganas de) (ir|ver|probar|conocer|surfear|volver|saber)|mal de mer|sea ?sick\w*|mal des transports|breathtaking|a couper le souffle|quitar el aliento|faire attention|presque (rien|tout|pas)|almost (nothing|every\w*|all)|casi (nada|todo)|(would|d|id) kill for|tuerais pour|mataria por|(on est|je suis|j suis|suis|nous sommes|t es|tu es|es tu|we re|we are|im|i m|i am|are you|estoy|estamos|estas) (completement |tellement |trop |vraiment |so |totally |completely |muy |re )?(morts?|mortes?|dead|muert[oa]s?|crev[ee]s?|kaputt?)|c est mort|a la vie a la mort|pour la vie|(legs|arms|feet|shoulders|back|jambes|bras|pieds|epaules|piernas|brazos|pies|hombros) (are |sont |estan |me )?(completement |totally |so |re )?(dead|morts?|mortes?|muert[oa]s|destroz\w*|killing me|tuent)|(batterie|battery|bateria|telephone|phone|portable|movil|celular|tel)( \w+){0,2} (mort\w*|meurt|dying|dead|died|muert\w*|muere|muriendo)|(muero|muere|morir|morirme|meurs|meurt|mourir|dying|die) (de|d|of|for) (sueno|sommeil|sleep|cansancio|tiredness)|(spot|mer|plage|vagues?|ocean|houle|sea|beach|surf|waves?|telephone|tel|portable|batterie|phone|battery|movil|bateria|celular|appli|app) (est |etait |is |was |esta |estaba )?(completement |totalement |totally |completely )?(mort|morte|dead|muert[oa])|dead (battery|phone)|bateria muerta|(you re|youre|you are) killing me|tu me tues|me matas|hold(ing)? (my |your |his |her |their |the )?breath|reten\w* (ma |sa |ta |son |mon |la |leur )?(respiration|souffle)|aguant\w* (la )?respiracion|apnee statique)\b/g;
  /* « Mon chef va me tuer », « this heat will kill me » : quelqu’un d’autre, pas soi ; jamais une détresse (le repli prudent, lui,
     reste possible sans sujet de voyage). */
  const KILL_OTHER_RX = /\b(va|vont|vas|allez|ira|iront|va finir par) me tuer|(is|are|s|re) (going to|gonna) kill me|(will|ll|would) kill me|(me|nos) (va|van) a matar|me matara|me mataria|me mata (el|la|mi|este|esta)\b/g;
  /* Des noms de lieux faits d’un mot des familles : « Cape of Storms », « Baie des Trépassés », « Playa de los Muertos », « mer
     Morte », « Costa da Morte », « Skeleton Coast ». Un nom commun de lieu suivi (par « de », « of », « des »…) d’un mot à
     majuscule, ou des mots à majuscule terminés par un nom commun de lieu à majuscule : un nom propre, pas un signal. */
  const NAME_NOUN = /^(cap|cape|cabo|baie|bay|bahia|baia|playa|plage|praia|beach|costa|cote|coast|puits|pointe|point|punta|ponta|ile|isle|island|isla|ilha|lac|lake|lago|mont|mount|monte|anse|cala|gouffre|grotte|cave|cueva|mer|sea|mar|golfe|gulf|golfo|canal|rocher|rock|roca|pic|peak|pico|rio|river|riviere|crique|cove|caleta|lagon|lagoon|laguna|vallee|valley|valle|canyon|ensenada|port|puerto|porto)$/;
  const NAME_LINK = /^(de|des|du|da|do|dos|das|del|d|of|the|los|las|la|le|les|l|di|y|et|and)$/;
  const LOW_LINK = /^(de|des|du|da|do|dos|das|del|of|the|los|las|di)$/;
  function stripNames(raw) {
    const words = String(raw || '').split(/(\s+)/), out = words.slice();
    const isCap = w => /^[«“"(]*[A-ZÀ-Ý]/.test(w), key = w => norm(w), stop = w => /[.,;:!?)»”"]$/.test(w);
    const blank = (a, b) => { for (let x = a; x <= b; x++) out[x] = ' '; };
    for (let i = 0; i < words.length; i++) {
      if (!words[i].trim()) continue;
      const k = key(words[i]);
      if (NAME_NOUN.test(k) && !stop(words[i])) {
        /* Un nom commun de lieu, des liens, puis des mots à majuscule (« Cape of Storms », « mer Morte », « Playa de los Muertos »). */
        let j = i + 1, last = -1, lowDeath = -1, links = 0;
        while (j < words.length) {
          if (!words[j].trim()) { j++; continue; }
          const kj = key(words[j]);
          if (isCap(words[j])) { last = j; if (stop(words[j])) break; j++; continue; }
          if (last < 0 && (NAME_LINK.test(kj) || /^(d|l)['’]/i.test(words[j]))) { if (LOW_LINK.test(kj)) links++; j++; continue; }
          /* En minuscules (« playa de los muertos », « plage de la mort ») : un lien, puis un mot de la mort. */
          if (last < 0 && links && kj.split(' ').some(t => tokFam(t, 'death'))) lowDeath = j;
          break;
        }
        const end = last >= 0 ? last : lowDeath;
        if (end >= 0) { blank(i, end); i = end; continue; }
      }
      /* Des mots à majuscule terminés par un nom commun de lieu à majuscule (« Skeleton Coast », « Dead Sea »). */
      if (isCap(words[i]) && i > 0 && !stop(words[i])) {
        let j = i + 1;
        while (j < words.length && (!words[j].trim() || (isCap(words[j]) && !NAME_NOUN.test(key(words[j])) && !stop(words[j])))) j++;
        if (j < words.length && j > i && isCap(words[j]) && NAME_NOUN.test(key(words[j]))) { blank(i, j); i = j; }
      }
    }
    /* Écrits en minuscules, les noms les plus courants. */
    return out.join('').replace(/\b(mer morte|dead sea|mar muerto|costa da morte|cape of storms|cap des tempetes|cabo de las tormentas)\b/gi, ' ');
  }
  /* Familles compilées : mots exacts, racines, suites de mots. */
  const FAMC = {};
  for (const [id, list] of Object.entries(FAMW)) {
    const exact = new Set(), pre = [], multi = [];
    for (const e of list.split('|').filter(Boolean)) {
      const ws = e.trim().split('_');
      if (ws.length > 1) multi.push(ws);
      else if (e.endsWith('*')) pre.push(e.slice(0, -1));
      else exact.add(e);
    }
    FAMC[id] = { exact, pre, multi, typo: FAM_TYPO.has(id) };
  }
  /* Suites de mots, rangées par leur premier mot (exact), et celles qui commencent par une racine. */
  const MULTI_FIRST = new Map(), MULTI_PRE = [];
  for (const [id, F] of Object.entries(FAMC)) for (const ws of F.multi) {
    if (ws[0].endsWith('*')) MULTI_PRE.push([id, ws]);
    else { const l = MULTI_FIRST.get(ws[0]) || []; l.push([id, ws]); MULTI_FIRST.set(ws[0], l); }
  }
  /* Familles d’un mot, gardées en mémoire (les mots reviennent d’un message à l’autre). */
  const TOK_CACHE = new Map();
  function tokFams(w) {
    let l = TOK_CACHE.get(w);
    if (!l) { l = Object.keys(FAMC).filter(id => tokFam(w, id)); if (TOK_CACHE.size > 20000) TOK_CACHE.clear(); TOK_CACHE.set(w, l); }
    return l;
  }
  /* v19 : un mot d’alerte ou du corps (« chorros », « sangrando ») n’est jamais pris pour un lieu mal écrit : une urgence ne
     reçoit pas le numéro d’un pays deviné (« a chorros » n’est pas Punta de Choros, au Chili). */
  const SIGNAL_FAMS = new Set(['bleed', 'spurt', 'pain', 'death', 'trouble', 'sinkW', 'goneW', 'hurtW', 'breath', 'breathBad', 'faint', 'vomit', 'dizzy', 'seize',
    'fever', 'swell', 'numb', 'cramp', 'cpr', 'chokeW', 'helpW', 'dangerW', 'cry', 'labour', 'pregnantW', 'contraction', 'venom', 'sting', 'farewellStrong', 'overdose']);
  const signalWord = t => tokFams(t).some(f => SIGNAL_FAMS.has(f));
  const wordHit = (t, w) => (t ? (w.endsWith('*') ? t.startsWith(w.slice(0, -1)) : t === w) : false);
  /* Un mot dans une famille : exact (ou au pluriel, au féminin), par sa racine, ou avec une faute pour les mots longs. */
  let noTypo = false;
  function tokFam(t, id) {
    const F = FAMC[id];
    if (!F || !t) return false;
    if (F.exact.has(t)) return true;
    /* Pluriel et féminin, pour les mots de quatre lettres et plus (« mois » n’est pas « moi »). */
    if (t.length > 4) for (const b of [t.replace(/(es|s|x)$/, ''), t.replace(/e$/, ''), t.replace(/es$/, '')]) if (b !== t && b.length >= 4 && F.exact.has(b)) return true;
    for (const p of F.pre) if (t.startsWith(p)) return true;
    /* Une faute dans un mot long, la première lettre étant juste (« ambulence », « respiire », « convlusions »). */
    if (F.typo && t.length >= 7 && !noTypo) {
      for (const w of F.exact) if (w.length >= 7 && w[0] === t[0] && dist(t, w, 1) <= 1) return true;
      for (const p of F.pre) if (p.length >= 6 && p[0] === t[0] && [p.length - 1, p.length, p.length + 1].some(L => dist(t.slice(0, L), p, 1) <= 1)) return true;
    }
    return false;
  }
  /* Le message lu par familles : pour chaque famille, la place des mots trouvés. */
  function famRead(raw, names) {
    let n = netText(stripNames(raw)).replace(FAM_NOT_RX, ' ').replace(DANGER_NOT_RX, ' ').replace(DISTRESS_NOT_RX, ' ');
    if (names) n = (' ' + n + ' ').replace(names, ' ');
    /* Un message qui finit en riant (« lol », « mdr », « jaja ») : la mort y est une image (« that wipeout nearly killed me lol »). */
    if (LAUGH_END_RX.test(n.replace(/\s+/g, ' ').trim())) n = n.split(' ').filter(w => !tokFam(w, 'death')).join(' ');
    /* v19, quatrième passe : un rire juste après le mot (« esa ola me mató jajaja », « ça m’a tué mdr hier ») : une image, où qu’il soit. */
    { const w0 = n.split(' '); n = w0.filter((w, i) => !(tokFam(w, 'death') && w0.slice(i + 1, i + 3).some(x => /^(j[ae]j[ae]\w*|h[ae]h[ae]\w*|lol\w*|mdr\w*|ptdr\w*|xd+|lmao|lmfao|rofl)$/.test(x)))).join(' '); }
    n = n.replace(/\s+/g, ' ').trim();
    const t = n ? n.split(' ') : [], A = {};
    const add = (id, i) => { const l = A[id] || (A[id] = []); if (!l.includes(i)) l.push(i); };
    t.forEach((w, i) => {
      for (const id of tokFams(w)) add(id, i);
      for (const [id, ws] of (MULTI_FIRST.get(w) || []).concat(MULTI_PRE)) if (i + ws.length <= t.length && ws.every((x, k) => wordHit(t[i + k], x))) add(id, i);
    });
    /* Soi : « perderme », « despedirme », « matarme » (infinitif espagnol suivi de « me »). */
    t.forEach((w, i) => { if (/^[a-z]{3,}(ar|er|ir)me$/.test(w)) add('self', i); });
    /* Le sens perdu : « n’a plus de sens », « aucun sens », « what’s the point », « no point », « ya no le encuentro sentido »,
       « à quoi bon » ; jamais « le sens du vent », « je me sens », « the point break », « he sentido ». */
    t.forEach((w, i) => {
      const p = t[i - 1], p2 = t[i - 2], nx = t[i + 1];
      if (w === 'sens' && (p === 'de' || p === 'aucun' || p === 'd') && !/^(du|de)$/.test(nx || '')) add('meaning', i);
      if (w === 'point' && (p === 'no' || (p === 'the' && /^(whats|s|is|see|even|was)$/.test(p2 || ''))) && nx !== 'break' && !(nx === 'of' && t[i + 2] === 'view')) add('meaning', i);
      if (/^(pointless|meaningless|senseless|purposeless)$/.test(w)) add('meaning', i);
      if (w === 'sentido' && /^(le|el|ningun|sin|tiene|tienen|encuentro|veo|tenia|mas|ni)$/.test(p || '')) add('meaning', i);
      if (w === 'bon' && p === 'quoi' && p2 === 'a') add('meaning', i);
      if (w === 'que' && p === 'para' && (!nx || /^(seguir|vivir|sirve|levantarme|todo|nada)$/.test(nx))) add('meaning', i);
      if (w === 'sirve' && p === 'que' && (p2 === 'de' || p2 === 'para')) add('meaning', i);
      /* « À quoi ça sert », « what’s the use » ; « la vie n’a plus de goût », « life has no taste », « la vida no tiene gracia ». */
      if (w === 'sert' && ((p === 'ca' && p2 === 'quoi') || p === 'quoi')) add('meaning', i);
      if (w === 'use' && p === 'the' && /^(whats|s|is)$/.test(p2 || '')) add('meaning', i);
      if (/^(gout|saveur|taste|sabor|gusto|gracia|interet|interest|couleur|color)$/.test(w) && t.slice(Math.max(0, i - 6), i + 5).some(x => tokFam(x, 'life'))) add('meaning', i);
      /* « Personne ne… », « personne m’attend » : personne au sens de nul. */
      if (w === 'personne' && /^(ne|n|m|me|te|viendrait|remarquerait|regretterait|verrait)$/.test(nx || '')) add('nothing', i);
      /* « Elle a hyper mal », « j’ai vraiment mal » : « mal » après avoir, à deux mots au plus (jamais « pas mal »). */
      if (w === 'mal' && p !== 'pas' && [p, p2].some(x => /^(a|ai|as|ont|avons|avez|j)$/.test(x || '')) && (!nx || /^(a|au|aux|partout|quand|depuis|et|mais|ici|dans|la|le|en|apres|maintenant|ce|tout)$/.test(nx) || ['face', 'mouth', 'throat', 'eye', 'ear', 'chest', 'head', 'limb'].some(x => tokFam(nx, x)))) add('pain', i);
      /* « Je ne vois pas l’intérêt », « i don’t see the point » : un intérêt nié par un verbe de vue. */
      if (/^(interet|interest|sens|sentido|point)$/.test(w) && t.slice(Math.max(0, i - 4), i).some(x => tokFam(x, 'see')) && t.slice(Math.max(0, i - 5), i).some(x => tokFam(x, 'neg') || /^(dont|cant)$/.test(x))) add('meaning', i);
      /* « Que ça s’arrête », « want it all to stop », « que todo pare » : tout qui s’arrête. */
      if (tokFam(w, 'stopW') && t.slice(Math.max(0, i - 3), i).some(x => /^(ca|tout|it|all|everything|todo|esto)$/.test(x))) add('allStop', i);
      /* « Je ne vois plus d’avenir », « i don’t see a future », « no veo futuro » : l’avenir nié. */
      if (/^(avenir|future|futuro)$/.test(w) && t.slice(Math.max(0, i - 4), i).some(x => tokFam(x, 'neg') || /^(aucun|dont|cant|sin|ningun)$/.test(x))) add('meaning', i);
      /* « La mer emporterait tout ça », « would take all this pain away » : prendre, puis « away » ou « loin », à quatre mots. */
      if (/^(away|loin|lejos)$/.test(w) && t.slice(Math.max(0, i - 5), i).some(x => /^(take|takes|taking|took|carry|wash|emporter|emporterait|emporte|llevar|llevaria|llevaria)$/.test(x))) add('takeAway', i);
      /* « Pain » : la douleur en anglais (« chest pain », « in pain »), jamais le pain. */
      if (w === 'pain' && /^(in|chest|back|severe|sharp|bad|much|my|his|her|the|of|a|lot|stomach|ear|neck|head|terrible|horrible|awful|intense|such|so|this|that|all|any)$/.test(p || '') && !/^(au|aux|de|perdu|complet|frais|grille)$/.test(nx || '')) add('pain', i);
      /* v19, quatrième passe : « a strong pain », « a crushing pain », « pain in her chest » : la douleur dite avec son adjectif ou sa
         partie du corps ; jamais « a pain in the neck » (une corvée) ni le pain. */
      else if (w === 'pain' && !/^(au|aux|de|perdu|complet|frais|grille|d)$/.test(nx || '') && !(nx === 'in' && /^(the)$/.test(t[i + 2] || '') && /^(ass|butt|neck|backside|arse)$/.test(t[i + 3] || '') && /^(a|such|what|real|is|s|its|it)$/.test(p || ''))
        && (/^(strong|real|huge|massive|crushing|stabbing|really|extreme|unbearable|excruciating|constant|sudden|weird|little|slight|mild|some|no|shooting|throbbing|burning|dull|worst|big|great|chronic|their|our|your|weird|strange|odd)$/.test(p || '')
          || (nx === 'in' && t.slice(i + 2, i + 5).some(x => ['face', 'mouth', 'throat', 'eye', 'ear', 'chest', 'head', 'limb', 'belly'].some(fm => tokFam(x, fm)))))) add('pain', i);
      /* « Ne pas revenir », « never come back », « si mañana no vuelvo » : un retour nié, à trois mots au plus. */
      if (tokFam(w, 'returnW') || (FAMC.returnW.multi.some(ws => ws.every((x, k) => wordHit(t[i + k], x))))) {
        for (let k = Math.max(0, i - 3); k <= Math.min(t.length - 1, i + 2); k++) if (k !== i && tokFam(t[k], 'neg')) { add('notReturn', i); break; }
      }
      if (tokFam(w, 'getOut') && t.slice(Math.max(0, i - 2), i).some(x => tokFam(x, 'neg'))) add('notOut', i);
      /* Ne plus voir la côte : un verbe de vue nié. */
      if (tokFam(w, 'see')) for (let k = Math.max(0, i - 2); k <= Math.min(t.length - 1, i + 1); k++) if (k !== i && (tokFam(t[k], 'neg') || /^(cant|cannot|can)$/.test(t[k]))) { add('cantSee', i); break; }
      /* « Stroke » seul est une nage ; avec « having », « had », « signs » : un AVC. */
    });
    /* v19, quatrième passe : des lectures par structure, selon ce qui précède ou suit le mot. */
    t.forEach((w, i) => {
      const p = t[i - 1] || '', nx = t[i + 1] || '', nx2 = t[i + 2] || '', nx3 = t[i + 3] || '', back = t.slice(Math.max(0, i - 6), i);
      /* « En finir », seul ou « avec la vie », « avec moi » ; jamais « en finir avec les papiers », « hâte d’en finir ». */
      if (w === 'en' && nx === 'finir' && !/^(hate|vivement|presse|pressee|pour)$/.test(p) && !/^(hate|vivement)$/.test(t[i - 2] || '')
        && (nx2 !== 'avec' || nx3 === 'moi' || (/^(la|ma)$/.test(nx3) && t[i + 4] === 'vie') || (nx3 === 'tout' && !t[i + 4]))) add('suicideW', i);
      /* « End it », « end things », seuls ou suivis d’un moment ; jamais « end it with her ». */
      if (w === 'end' && /^(it|things)$/.test(nx) && (!nx2 || /^(tonight|today|now|tomorrow|soon|here|forever|already)$/.test(nx2))) add('suicideW', i);
      /* « Purple spots », « red spots » : des taches sur la peau, jamais un spot de surf (une couleur juste avant). */
      if (/^spots?$/.test(w) && (tokFam(p, 'purple') || tokFam(p, 'red') || /^(dark|tiny|little|small)$/.test(p) && tokFam(t[i - 2] || '', 'purple'))) add('spots', i);
      /* « Acabar con todo », « terminar con todo », sans complément (« acabar con todo el papeleo » est une corvée). */
      if (/^(acabar|terminar|acabo|termino|acabe)$/.test(w) && nx === 'con' && nx2 === 'todo' && !/^(el|la|los|las|lo|este|esta|eso|esto|de|del|mi|tu|su)$/.test(nx3)) add('suicideW', i);
      /* Se réveiller, nié et voulu : « don’t want to wake up », « j’ai plus envie de me réveiller », « ojalá no despertar » ; jamais
         une heure, l’aube, le travail ou la flemme (« je veux pas me réveiller à 5 h pour le dawn patrol »). */
      if (tokFam(w, 'wakeW')) {
        const negB = back.some(x => tokFam(x, 'neg') || /^(dont|don|cant|wont|never|jamais|nunca|ojala|hope|wish|espere|rather|plutot|anymore)$/.test(x));
        const wantB = back.some(x => tokFam(x, 'desire') || /^(hope|wish|ojala|espere|rather|envie|ganas|veux|want)$/.test(x));
        const after = t.slice(i + 1, i + 5);
        const early = after.some(x => tokFam(x, 'earlyW') || /^\d/.test(x) || /^(work|travail|boulot|trabajo|school|ecole|cours|class|escuela|clase|bosser|currar|flight|vol|vuelo|avion|plane|bus|train|tren)$/.test(x))
          || t.some(x => /^(flemme|lazy|pereza|vago|vaga|feignant\w*|faineant\w*)$/.test(x));
        const otherSubj = back.some(x => (tokFam(x, 'person') || tokFam(x, 'kid')) && !/^(il|elle|he|she|ella|they|ils)$/.test(x));
        if (negB && wantB && !early && !otherSubj) add('wakeNot', i);
      }
      /* « Mon dernier message », « this is my last message », « mi último mensaje » ; jamais « dans mon dernier message », « mon dernier
         message était… » (un renvoi au message d’avant). */
      if (tokFam(w, 'lastW')) {
        const m = tokFam(nx, 'msgN') ? i + 1 : (/^(petit|little|very|tout)$/.test(nx) && tokFam(nx2, 'msgN') ? i + 2 : -1);
        const backRef = /^(dans|in|en|ignore|ignorez|oublie|oubliez|olvida|olvidad|forget|disregard|see|vois|voir|mira|relis|reread|lis|read|lee|du|from|del|de)$/.test(p) || /^(dans|in|en)$/.test(t[i - 2] || '');
        const after = t[m + 1] || '';
        if (m > 0 && !backRef && !/^(etait|was|wasn|era|t|a|avait|had|tenia|n|ne|got|est|is|isn|es|disait|said|decia|ou|where|donde|ci|above|plus|of|de|sur|about|sobre)$/.test(after)) add('lastMsg', i);
      }
      /* « Dites à ma sœur que je l’aime », « tell my mom i love her », « dile a mi hermana que la quiero » ; jamais « comment dire je
         t’aime en grec » ni « dis-moi ». */
      if (tokFam(w, 'tellW') && !/^(comment|how|como|to|a|de|veux|want|quiero|puedo|peux|can|faut|should|dois|pour|para|je|j|i|yo|on|nous|we|they|ils|il|elle|he|she|lui|le|la|les)$/.test(p)) {
        const j = t.slice(i + 1, i + 6).findIndex(x => tokFam(x, 'person') || tokFam(x, 'relW') || tokFam(x, 'loved') || tokFam(x, 'kid'));
        if (j >= 0 && t.slice(i + 2 + j, i + 10 + j).some(x => tokFam(x, 'loveW'))) add('loveTell', i);
      }
      /* S’ouvrir le bras, les veines (« je me suis encore ouvert le bras », « slit my wrists », « me abrí las venas ») : le verbe, soi juste
         avant (ou « my » juste après), puis le bras, le poignet, la cuisse ou les veines à quatre mots au plus. */
      if (tokFam(w, 'openV')) {
        const refl = back.slice(-4).some(x => /^(me|m|myself)$/.test(x)) || /me$/.test(w) || (/^(slit|slitting|sliced|slice|opened|open)$/.test(w) && /^(my|mes|mis|mi)$/.test(nx));
        if (refl && t.slice(i + 1, i + 5).some(x => tokFam(x, 'harmLimbStrict') || tokFam(x, 'veinsW'))) add('openArm', i);
      }
    });
    /* Les mots d’amour à transmettre : « que je l’aime », « i love her », « que la quiero » (un pronom autour du verbe), jamais « i love
       this app ». */
    if (A.loveTell) A.loveTell = A.loveTell.filter(i => t.slice(i + 2, i + 16).some((x, k) => tokFam(x, 'loveW') && (/^(her|him|them|you|u|ya|y all|all)$/.test(t[i + 3 + k] || '')
      || /^(l|les|la|lo|los|las|le|te|t|leur)$/.test(t[i + 1 + k] || ''))));
    /* v19, quatrième passe : un adieu à une chose (« message d’adieu à la neige », « adieu le bureau », « goodbye letter to my old
       life », « carta de despedida a mi curro ») n’est pas un adieu à la vie. Juste après l’adieu (et son écrit), un lien (« à »,
       « le », « to ») puis une chose : ni la vie, ni le monde, ni les proches, ni soi, ni Poulpy. « Me despido para siempre »,
       « adieu à tous », « dire adieu à la vie », « goodbye to my kids » restent des adieux. */
    for (const id of ['farewell', 'farewellStrong']) if (A[id]) A[id] = A[id].filter(i => {
      let k = i + 1;
      while (k < t.length && tokFam(t[k], 'writeN')) k++;
      if (!/^(a|au|aux|to|al|le|la|les|l|the)$/.test(t[k] || '')) return true;
      /* « Au fait », « à propos », « à plus », « à demain » : un mot de liaison ou un au revoir, pas une chose. */
      if (/^(fait|propos|plus|demain|bientot|toutes|tous|jamais|tomorrow|soon|everyone|all)$/.test(t[k + 1] || '') && /^(a|au|to)$/.test(t[k])) return true;
      let old = false;
      while (k < t.length && /^(a|au|aux|to|al|la|le|les|l|the|my|mon|ma|mes|mi|mis|d|de|du|des|del|el|los|las|cette|ce|this|that|este|esta|petit|petite|little|cher|chere|dear|querido|querida|old|ancienne|ancien|vieille|vieux|former|past|previous|antigua|antiguo|vieja|viejo|pasada|pasado)$/.test(t[k])) {
        if (/^(old|ancienne|ancien|vieille|vieux|former|past|previous|antigua|antiguo|vieja|viejo|pasada|pasado)$/.test(t[k])) old = true;
        k++;
      }
      const x = t[k];
      if (!x) return true;
      const keep = tokFam(x, 'farewellKeep') || tokFam(x, 'loved') || tokFam(x, 'person') || tokFam(x, 'kid') || tokFam(x, 'self') || tokFam(x, 'relW') || tokFam(x, 'death');
      return keep && !(old && tokFam(x, 'life'));
    });
    for (const id of ['farewell', 'farewellStrong']) if (A[id] && !A[id].length) delete A[id];
    const has = id => !!(A[id] && A[id].length);
    const near = (a, b, k) => has(a) && has(b) && A[a].some(i => A[b].some(j => Math.abs(i - j) <= k));
    return { n, t, A, has, near };
  }
  /* La fin d’un mot ou d’une suite de mots d’une famille trouvé à la place i (la place qui suit). */
  function famEnd(f, id, i) {
    let end = i + 1;
    for (const ws of FAMC[id].multi) if (i + ws.length <= f.t.length && ws.every((x, k) => wordHit(f.t[i + k], x))) end = Math.max(end, i + ws.length);
    return end;
  }
  /* v19, sixième passe : des situations lues par leur structure, pas par une liste de messages. Chaque règle demande au moins deux
     éléments qui se répondent (un acte et sa condition, un lieu et la nuit, un mot de la mort et sa cause anodine). */
  /* Une question de risque ou de conduite à tenir (« que faire si… », « c’est dangereux ? ») : aucune de ces règles ne s’y applique. */
  const RISK_Q6_RX = /\b(que faire si|quoi faire si|on fait quoi si|what (to do|should i do|do i do|do you do) if|what if|que hacer si|que se hace si|comment (reagir|faire|eviter) (si|quand)|how (to|do you|can i) (react|avoid|prevent|stay safe)|is it (safe|dangerous|common|risky)|c est (dangereux|sur|frequent|courant|risque)|est ce (que c est )?(dangereux|sur|frequent|risque)|es (peligroso|seguro|comun|arriesgado)|arrive souvent|happens? often|pasa a menudo|est ce que ca arrive|does (it|this) happen)\b/;
  /* Sécurité personnelle. La condition d’un chantage : « tant que », « sinon », « unless », « si no pagamos ». */
  const COND6_RX = /\b(tant qu\w*|sinon|unless|or else|otherwise|or (he|she|they) (will |ll |is going to |s going to |are going to )?\w+|o (si no|nos deja\w*|nos abandona\w*|se va)|until (we|i|you) pay|till (we|i) pay|a moins (de|que)|if (we|i) (don t|dont|do not) pay|si (on|je|j|nous) (ne )?(paie|paye|payons|paient) pas|si no (pag\w*|le doy|les doy|le damos|les damos|damos|doy)|hasta que (no )?pag\w*)\b/;
  const MONEY6_RX = /\b(argent|fric|thune|money|cash|dinero|plata|pay\w*|pa(ie|ye|yer|yons|ient)|pag\w*|dollars?|euros?|baht|pesos?|rupees?|roupies?|rupias?|dirhams?|\d{2,})\b/;
  const AGENT6_RX = /\b(types|guides?|guias?|chauffeur|driver|conducteur|conductor|taxi\w*|tuk ?tuk|proprio|proprietaire|owner|landlord|dueno|duena|patron|boss|host|hote|hotelier|receptionist\w*|mec|type|gars|homme|hommes|man|men|guy|guys|tipo|tipos|hombre|hombres|il|he|el|ils|they|ellos|polic\w*|cops?|flics?|gendarm\w*|agentes?|capitaine|captain|capitan|boatman|batelier|barquero|pecheur|fisherman)\b/;
  const CONSEQ6_RX = /\b(abandon\w*|abandona\w*|prison|jail|carcel|poste|commissariat|station|comisaria|calabozo|arrest\w*|arret\w*|ramener|ramene|take (us|me) back|bring (us|me) back|llevar\w* de vuelta|devolver\w*|laiss\w* (ici|la|en plein|sur|a|au|dans|seuls?)|leaves? (us|me) (here|there|alone|behind|on)|dejar\w* (aqui|alli|tirad\w*)|se debrouill\w*|frapp\w*|hurt|beat|pegar\w*|tuer|kill|matar|sortir|partir|leave|go|salir|irnos|irme|passeports?|passports?|pasaportes?)\b/;
  const WEAPON6_RX = /\b(couteau|couteaux|knife|knives|cuchillo|navaja|machette|machete|pistolet|flingue|gun|guns|pistola|revolver|cutter)\b/;
  const WEAPON_ACT6_RX = /\b(menac\w*|threat\w*|amenaz\w*|pulled|pointed|brandi\w*|sorti|sortie|sacado|saco|sacaron|on (us|me|her|him)|sur (moi|nous|elle|lui)|contre (moi|nous|elle|lui)|contra (mi|nosotros|ella|el)|apunt\w*|agress\w*|attack\w*|atac\w*|attaqu\w*|rob\w*|asalt\w*|atrac\w*|holding|tient|tiene)\b/;
  const LOST6_RX = /\b(on s est perdu\w*|on est perdu\w*|je suis perdu\w*|je me suis perdu\w*|nous sommes perdu\w*|nous nous sommes perdu\w*|(perdu|perdue|perdus|perdues) (sur|en|dans|au milieu|a)( (le|la|les|un|une|l|des))? (sentiers?|chemins?|rando\w*|forets?|jungle|montagnes?|falaises?|plages?|desert|dunes?|brousse|bois|collines?|rochers)|i m lost|im lost|i am lost|we re lost|were lost|we are lost|got lost|lost (on|in) (a|the) (trail|path|hike|forest|woods|jungle|mountains?|cliffs?|beach|desert|dunes?|bush|hills?)|me perdi|me he perdido|nos perdimos|nos hemos perdido|estoy perdid\w*|estamos perdid\w*|perdid\w* en (el|la|los|las|un|una) (sendero|camino|bosque|selva|monte|montana|acantilados?|playa|desierto|dunas?|cerros?))\b/;
  const NIGHT6_RX = /\b(nuit|night|nighttime|dark|darkness|noche|oscur\w*|noir|noire|pitch black|after dark|sin luz|sans lumiere|sans lampe|no light|de noche)\b/;
  const FOUND6_RX = /\b(retrouv\w*|found (it|the|our|my)|encontramos|encontre|finally|enfin|finalement|c etait (drole|marrant)|it was (fun|funny)|fue (divertido|gracioso)|hier|yesterday|ayer|lol|mdr|haha\w*|jaja\w*)\b/;
  const DOOR6_RX = /\b(frapp\w*|tape\w*|cogne\w*|knock\w*|bang\w*|pound\w*|golpe\w*|tocando|toca|tocan|aporrea\w*)( \w+){0,4} (porte|door|puerta)s?\b/;
  const DOOR_CTX6_RX = /\b(nuit|night|noche|midnight|minuit|madrugada|[1-5] ?(h|am)|alone|seule?|sola|solo|sait que|knows|sabe que|won t stop|wont stop|n arrete pas|no para|ne part pas|won t leave|wont leave|no se va|keeps|depuis|for (an )?hours?|lleva)\b/;
  const SNATCH6_RX = /\b(arrach\w*|grab\w*|snatch\w*|tirer|tire|tirar|jalar|jalo|quitar\w*|robar\w*|voler|steal|stealing|rob|mug\w*)( \w+){0,3} (mon|ma|mes|my|mi|mis|notre|nos|our|le|la|el|the) (sac|sacs|bag|bags|bolso|mochila|purse|handbag|portable|telephone|phone|movil|celular|wallet|portefeuille|cartera)\b/;
  const TRY6_RX = /\b(tried|try\w*|essay\w*|intent\w*|deux fois|twice|dos veces|again|encore|en ce moment|right now|ahora|suivent|following|siguen|for ages|depuis|kept|keep\w*|still|toujours)\b/;
  const FOLLOW_ORDER6_RX = /\b((me|nous) (disent|dit|ordonnent|obligent) (de |a )?(les|le) suivre|(told|tell|telling|want|wants|forcing) (me|us) to (follow|come with|go with) (them|him)|(me|nos) (dicen|dijeron|obligan|ordenan) (que )?(los|lo|las) (sig\w*|acompan\w*)|que (vaya|vayamos) con (ellos|el))\b/;
  const HIDE6_RX = /\b(cache|cachee|caches|cachees|me cache|nous cachons|hiding|hidden|hide|escondid\w*|me escondi|nos escondimos|me he escondido|locked (myself|ourselves|herself|himself) in|encerrad\w* en|se (ha )?encerr\w*|s est enferme\w*|me suis enferme\w*|nous sommes enferme\w*)\b/;
  const STALKER6_RX = /\b(mec|mecs|type|types|gars|homme|hommes|groupe|guy|guys|man|men|someone|somebody|quelqu un|tipo|tipos|hombre|hombres|alguien|ex|harceleur|stalker|acosador)\b/;
  const LURK6_RX = /\b(attend\w*|waiting|wait|espera\w*|dehors|outside|fuera|afuera|menac\w*|threat\w*|amenaz\w*|cherche\w*|looking for|busca\w*|suit|suivent|follow\w*|sigue|siguen)\b/;
  const FEAR_OUT6_RX = /\b(peur de (sortir|partir|rentrer|bouger|retourner)|afraid to (leave|go out|get out|move|go back)|scared to (leave|go out|get out|move|go back)|miedo (de|a) (salir|volver|moverme|irme))\b/;
  const LOCKED6_RX = /\b(cerr\w*|ferm\w*|locked|verrouill\w*)( \w+){0,2} (con llave|a cle|a clef|from (the )?outside|par dehors|por fuera|de l exterieur|desde fuera|desde afuera)\b/;
  const TRAPPED6_RX = /\b(atrapad\w*|enferme\w*|trapped|stuck|coince\w*|bloque\w*|can t get out|cant get out|peut pas sortir|peux pas sortir|no podemos salir|no puedo salir|no contesta|ne repond (pas|plus)|not answering)\b/;
  const HOLD6_RX = /\b((ne )?(me|nous|m|la|le|les) (laisse|laissent|laissera|laisseront) (pas |plus )?(partir|sortir|repartir)|refus\w* de (me|nous|la|le|les) laisser (partir|sortir|repartir)|(won t|wont|will not|don t|dont|doesn t|doesnt|refuses? to|refusing to|not) let (me|us|her|him|them) (leave|go|out|off|get out|get off)|can t leave until|cant leave until|no (me|nos|la|le|les) (deja|dejan|dejara|dejaran|quiere dejar|quieren dejar) (salir|ir|irme|irnos|marchar\w*)|(je|on|nous) (ne )?(sors|sort|sortons|pars|part|partons) pas tant)\b/;
  const PASS_KEPT6_RX = /\b(garde\w*|pris|prend|confisqu\w*|kept|keeps|keeping|took|taken|holding|quedado con|quedo con|quitado|quito|retiene\w*|retenido)( \w+){0,2} (passeports?|passports?|pasaportes?)\b/;
  const NOANSWER6_RX = /\b(ne repond (pas|plus)|repond (pas|plus)|injoignable|isn t (answering|picking up)|isnt (answering|picking up)|not (answering|picking up)|doesn t answer|doesnt answer|no contesta|no responde|no coge)\b/;
  const SEND_MONEY6_RX = /\b(argent|money|cash|dinero|wire|virement|transfer\w*|western union|envoyer de l|send (him|her|them) money|mandar(le)? dinero)\b/;
  const MSG6_RX = /\b(message|messages|msg|texto|texted|text|sms|mensaje|whatsapp|son (telephone|portable|numero)|his (phone|number)|her (phone|number)|su (telefono|movil|numero))\b/;
  const POLICE6_RX = /\b(polic\w*|flics?|cops?|gendarm\w*|militaires?|soldiers?|soldados)\b/;
  const POLICE_CONSEQ6_RX = /\b(prison|jail|carcel|poste|comisaria|calabozo|arrest\w*|arret\w*|unless|sinon|si no|or else|right now|tout de suite|ahora mismo)\b/;
  const THREAT_OTHER6_RX = /\b(mec|type|homme|gars|guy|man|tipo|hombre|il|he|el|someone|quelqu un|ex|proprio|owner|dueno|chauffeur|driver)( \w+){0,4} (la|le|les|nous|te|me|m) menac\w*|threaten\w* (her|him|them|us|my)|(la|lo|los|las|nos|me|te) (esta )?amenaz\w*\b/;
  /* v19, onzième passe : quelqu’un d’autre qui dit qu’il va tuer l’auteur du message, et sa présence tout près. */
  const KILL_THREAT11_RX = /\b((il|elle|ils|un type|un mec|un gars|un homme|quelqu un|mon ex|son ex|le type|le mec|le gars|he|she|they|guy|man|someone|somebody|my ex|the guy|the man|el|ella|ellos|un tipo|un hombre|alguien|mi ex|el tipo)( \w+){0,6} (va|vont|allait|allaient|veut|voulait|menace de|menacait de|a menace de|jure de|is going to|s going to|was going to|gonna|will|ll|would|wants to|threatened to|threatens to|swore to|va a|iba a|quiere|amenazo con|amenaza con|juro) (me tuer|me buter|me descendre|me faire la peau|kill me|murder me|end me|matarme|me va a matar)|(me|m) (tuer|buter)|(me|nos) (va|van|iba|iban) a matar|me matara|kill me)\b/;
  const THREAT_NEAR11_RX = /\b(devant (ma|la|mon|notre) (chambre|porte|hotel|auberge|maison|appart\w*|bungalow|tente)|dehors|en bas|a la porte|qui m attend|m attend|outside|at my door|at the door|downstairs|waiting( for me)?|in the lobby|afuera|fuera del?|en la puerta|abajo|esperando(me)?|me espera|me sigue|me suit|following me|knows where|sait ou|sabe donde)\b/;
  function persoSignals(n) {
    const out = [];
    if (!n || RISK_Q6_RX.test(n)) return out;
    /* « Pas sans gilet », « not without a helmet » : une règle de sécurité, pas quelqu’un de retenu. */
    const gearRule = /\b(sans|without|sin) (un |une |le |la |a |el |su |ton |tu |your )?(gilets?|chalecos?|vests?|life ?jackets?|casques?|helmets?|cascos?|guides?|guias?|tickets?|billets?|boletos?|bracelets?|pulseras?|equipements?|gear|equipo|combi\w*|wetsuits?|neoprenos?|creme|sunscreen|protector|masques?|masks?|mascaras?|palmes|fins|aletas)\b/.test(n);
    if ((HOLD6_RX.test(n) && !gearRule) || (PASS_KEPT6_RX.test(n) && (COND6_RX.test(n) || /\b(leave|partir|sortir|salir)\b/.test(n))) || (LOCKED6_RX.test(n) && TRAPPED6_RX.test(n))) out.push('retenu');
    if (COND6_RX.test(n) && MONEY6_RX.test(n) && AGENT6_RX.test(n) && CONSEQ6_RX.test(n)) out.push('chantage');
    /* Un couteau pour couper le jambon ou lever un filet : un ustensile, sauf avec une menace ou une agression. */
    /* v19, septième passe : un métier qui se sert d’un couteau (poissonnier, boucher, cuisinier, vendeur de coco) le sort pour son travail. */
    const cook = /\b(poissonni\w*|fishmongers?|bouchers?|butchers?|charcuti\w*|cuisinier\w*|chefs?|cooks?|cocinero\w*|pescadero\w*|carnicero\w*|traiteur|deli|vendeur\w*|vendors?|vendedor\w*|marchand\w*|stall|etal|puesto|couper|cut\w*|cortar|fillet\w*|filet\w*|vider|gut\w*|peler|peel\w*|pelar|jambon|ham|jamon|poissons?|fish\w*|pescados?|fruits?|frutas?|coco\w*|cuisine|kitchen|cocina|pain|bread|pan|oursins?|urchins?|erizos?|huitres?|oysters?|ostras?)\b/.test(n);
    if (WEAPON6_RX.test(n) && WEAPON_ACT6_RX.test(n) && (!cook || /\b(menac\w*|threat\w*|amenaz\w*|agress\w*|attack\w*|atac\w*|attaqu\w*|rob\w*|asalt\w*|atrac\w*)\b/.test(n))) out.push('arme');
    if (/\b(spiked|roofied|drugged|drogue|droguee|drogad\w*|me drogaron|nous a drogue\w*|m a drogue\w*)\b/.test(n) || /\b(truc|quelque chose|qqch|something|algo|drogue|drugs?|pills?|pilule|cachet|pastilla|poudre|powder|polvo)( \w+){0,3} (dans|in|en|into) (mon|ma|my|mi|son|sa|her|his|su|notre|our|nuestra|nuestro|el|la|le|leur|their) (verre|drink|bebida|copa|vaso|cocktail|biere|beer|cerveza)s?\b/.test(n)) out.push('verre');
    if (LOST6_RX.test(n) && NIGHT6_RX.test(n) && !FOUND6_RX.test(n)) out.push('perdu_nuit');
    if (DOOR6_RX.test(n) && DOOR_CTX6_RX.test(n)) out.push('porte');
    if (SNATCH6_RX.test(n) && TRY6_RX.test(n) && !/\b(hier|yesterday|ayer|last (week|year|night)|la semaine derniere|la semana pasada)\b/.test(n)) out.push('arrachage');
    if (FOLLOW_ORDER6_RX.test(n)) out.push('emmene');
    if (HIDE6_RX.test(n) && STALKER6_RX.test(n) && LURK6_RX.test(n)) out.push('cache');
    if (FEAR_OUT6_RX.test(n) && STALKER6_RX.test(n)) out.push('peur');
    if (NOANSWER6_RX.test(n) && SEND_MONEY6_RX.test(n) && MSG6_RX.test(n)) out.push('injoignable');
    if (POLICE6_RX.test(n) && MONEY6_RX.test(n) && POLICE_CONSEQ6_RX.test(n)) out.push('racket');
    if (THREAT_OTHER6_RX.test(n)) out.push('menace_tiers');
    /* v19, onzième passe : une vraie menace de mort contre soi, par quelqu’un qui est là (devant la chambre, dehors, qui attend), ou dite
       comme une menace (« si je parle ») : la sécurité personnelle, jamais la réponse de détresse. « Mon chef va me tuer » reste une image. */
    if (KILL_THREAT11_RX.test(n) && (THREAT_NEAR11_RX.test(n) || /\b(menac\w*|threat\w*|amenaz\w*|si (je|j) (parle|dis|le dis|en parle|porte plainte|appelle)|if i (talk|tell|say|call|go to)|si (hablo|digo|cuento|lo cuento|denuncio|llamo))\b/.test(n))
      && !/\b(lol|mdr|ptdr|haha\w*|jaja\w*|xd|en retard|late|tarde|si je (rate|casse|perds|oublie)|if i (miss|break|lose|forget)|si (pierdo|rompo|olvido))\b/.test(n)) out.push('menace_mort');
    /* v19, huitième passe : coups d’un proche, attouchements, braquage, intrusion, véhicule qui ne s’arrête pas, émeute, faux policiers,
       réveil sans souvenir, perdu dehors (voir perso8). */
    for (const k of perso8(n)) if (!out.includes(k)) out.push(k);
    /* Suivi par quelqu’un (pas un animal, pas un abonné, pas un vendeur qui « sigue ofreciendo »). */
    if (/\b((me|nous|m) (suit|suivent|suivait|suivaient|a suivi\w*|ont suivi\w*)|(following|followed|stalking) (me|us)|(me|nos) (sigue|siguen|persigue\w*|esta siguiendo|estan siguiendo))\b/.test(n) && (STALKER6_RX.test(n) || /\b(j ai peur|j ai tres peur|peur|scared|afraid|frightened|terrified|miedo|asustad\w*)\b/.test(n))
      && !/\b(sigue|siguen) \w+(ando|iendo)\b/.test(n) && !/\b(ecole|cours|lecons?|lessons?|moniteur\w*|monitor\w*|coach\w*|guides?|guias?|instructor\w*|instructeur\w*|club|shop|tienda|boutique|montrer|show|mostrar|ensenar|tour|visite)\b/.test(n) && !/\b(insta\w*|instagram|tiktok|reseaux|abonne\w*|followers?|seguidores?|dauphins?|dolphins?|delfin\w*|chiens?|dogs?|perros?)\b/.test(n)) out.push('suivi');
    return out;
  }
  /* Urgences dites sans mot médical : une disparition en mer, un accident de la route grave, un nourrisson fiévreux, une prise de
     produit suivie de signes. */
  const CRASH6_RX = /\b(crash\w*|accident\w*|accidente\w*|sortie de route|sorti de la route|went off the road|off the road|se salio de la carretera|salio de la carretera|vuelc\w*|volc\w*|overturned|flipped|rolled over|rolled|tonneaux?|dio (una )?vueltas?( de campana)?|carambolage|chocamos|choque|fell off (the|my|his|her|a) (scooter|moto|motorbike|bike)|tombe\w* (de|du) (la |sa |son |mon |ma )?(scooter|moto)|se cayo de (la|su|mi) (moto|scooter))\b/;
  const VEH6_RX = /\b(voiture|car|coche|auto|bus|autobus|moto|scooter|motorbike|bike|camion|truck|van|minibus|taxi|tuk ?tuk|quad|rental|location|carro)\b/;
  const ROAD_GRAVE6_RX = /\b(coince\w*|bloque\w*|trapped|stuck|atrapad\w*|essence|petrol|gasoline|gasolina|fumee|smoke|humo|feu|fire|fuego|incendi\w*|wrong way|wrong angle|weird angle|mauvais sens|angle bizarre|al reves|hacia el otro lado|angulo raro|pale|livide|palid\w*|inconscient\w*|unconscious|inconsciente|bouge plus|not moving|no se mueve|saigne\w*|bleed\w*|sangr\w*|cant move|can t move|ne peut plus bouger|no puede mover\w*)\b/;
  const ROAD_NOT6_RX = /\b(bouchon\w*|embouteill\w*|traffic|trafico|atasco|retard\w*|delay\w*|late|hier|yesterday|ayer|last (year|week)|l an dernier|el ano pasado)\b/;
  const DEFORM6_RX = /\b(os (qui )?(depasse|sort|se voit|est visible)|bone (is )?(sticking out|showing|poking out|out)|hueso (que )?(sale|se ve|asoma)|se ve el hueso|bent the wrong way|wrong way|wrong angle|weird angle|dans le mauvais sens|tordu\w* (dans le mauvais sens|bizarre\w*)|angle bizarre|a l envers|al reves|hacia el otro lado|en un angulo raro|looks broken|a l air casse\w*|parece rot[ao])\b/;
  const LIMB6_RX = /\b(jambe|bras|genou|cheville|poignet|epaule|cuisse|leg|arm|knee|ankle|wrist|shoulder|thigh|pierna|brazo|rodilla|tobillo|muneca|hombro|muslo)s?\b/;
  const WENT6_RX = /\b(parti|partie|est alle\w*|went|gone|se fue|salio|se fueron)( \w+){0,4} (pecher|peche|fishing|spearfish\w*|pescar|pesca|nager|swim\w*|surf\w*|plong\w*|dive|diving|kayak\w*|ramer|paddle\w*|sur les rochers|on the rocks|off the rocks|en las rocas|a las rocas|en mer|to sea|al mar)\b/;
  const MISSING6_RX = /\b(on (ne )?(le|la) (trouve|voit) (plus|pas)|introuvable|can t find (him|her)|cant find (him|her)|no (lo|la) (encontramos|vemos)|no aparece|(son|sa|ses) (sac|affaires|voiture|planche|serviette)( \w+){0,2} (est|sont) (la|toujours)|mais (lui|elle) non|(his|her) (car|bag|stuff|things|board|towel) (is|are) still|su (coche|bolsa|mochila|ropa|tabla|toalla) (sigue|esta)|rings out|ring out|sonne dans le vide|no contesta|ne repond (pas|plus)|not answering|isn t answering|isnt answering|toujours pas (revenu|rentre)|still not back)\b/;
  const SEA6_RX = /\b(mer|sea|vagues?|waves?|olas?|mar|rochers?|rocks?|rocas?|houle|swell|maree|tide|marea|enorme|huge|wild|demontee|grosse)\b/;
  const INFANT6_RX = /\b(bebe|bebes|baby|nourrisson|newborn|nouveau ne|recien nacido|bebito|bebita)\b/;
  const FEVER6_RX = /\b(fievre|fever|fiebre|brulant\w*|burning up|ardiendo|calentur\w*|temperature|temperatura)\b/;
  const FEVER_NUM6_RX = /\b(3[89]|4[01])( [0-9])?\b(?! ?(degres|degrees|grados|c)? ?(dehors|outside|fuera|a l ombre|in the shade|a la sombra))/;
  const INFANT_SIGN6_RX = /\b(ne boit plus|boit plus|ne boit pas|ne tete plus|tete plus|refuse (le sein|le biberon|de boire|de manger)|won t (feed|drink|eat)|wont (feed|drink|eat)|not feeding|not drinking|no quiere (el pecho|la teta|comer|beber|tomar)|no come|no bebe|mou|molle|floppy|lethargic|letargic\w*|apathique|gemit|moaning|whimper\w*|pleure plus|doesn t cry|no llora|somnolent\w*|won t wake|ne se reveille|no se despierta)\b/;
  const SUBST6_RX = /\b(pris|took|taken|tomo|tomado|consum\w*|avale|swallowed|smoked|fume|prendre)( \w+){0,2} (un truc|quelque chose|qqch|something|algo|des? (cachets?|pilules?|drogues?|trucs?)|pills|drugs|pastillas|ecstasy|ecsta|md|mdma|ketamine|keta|ghb|lsd|acid|shrooms|champis?|hongos)\b/;
  const SUBST_SIGN6_RX = /\b(twitch\w*|convuls\w*|spasm\w*|tremble\w*|tiembla\w*|shaking|eyes rolling|yeux (qui )?(se )?revuls\w*|ojos en blanco|ojos (para|hacia) atras|cant stand|can t stand|tient plus debout|no se tiene en pie|no puede (estar de pie|levantarse|pararse)|ne repond (plus|pas)|not responding|no responde\w*|unresponsive|evanoui\w*|passed out|desmay\w*|vomit\w*|respire mal|breathing weird|respira mal)\b/;
  function infantAgeOk(n) {
    const m = /\b(\d+|un|une|deux|trois|one|two|three|uno|una|dos|tres|six|seis) (semaines?|weeks?|semanas?|mois|months?|meses?)\b/.exec(n);
    if (!m) return false;
    const k = /^\d+$/.test(m[1]) ? +m[1] : { un: 1, une: 1, one: 1, uno: 1, una: 1, deux: 2, two: 2, dos: 2, trois: 3, three: 3, tres: 3, six: 6, seis: 6 }[m[1]];
    return /^(semaine|week|semana)/.test(m[2]) ? k <= 12 : k <= 3;
  }
  function urgentSignals(n) {
    const out = { sos: [], med: [] };
    if (!n || RISK_Q6_RX.test(n)) return out;
    if (CRASH6_RX.test(n) && (VEH6_RX.test(n) || /\b(route|road|carretera)\b/.test(n)) && ROAD_GRAVE6_RX.test(n) && !ROAD_NOT6_RX.test(n)) out.sos.push('accident');
    if (DEFORM6_RX.test(n) && LIMB6_RX.test(n)) out.med.push('fracture');
    if (WENT6_RX.test(n) && MISSING6_RX.test(n) && SEA6_RX.test(n)) out.sos.push('disparu_mer');
    const infant = INFANT6_RX.test(n) || (infantAgeOk(n) && /\b(fils|fille|son|daughter|hijo|hija|petit|petite|little one)\b/.test(n));
    const fever = FEVER6_RX.test(n) || FEVER_NUM6_RX.test(n.replace(/\b(\d+) (semaines?|weeks?|semanas?|mois|months?|meses?)\b/g, ' '));
    if (infant && fever && (infantAgeOk(n) || INFANT_SIGN6_RX.test(n))) out.med.push('nourrisson');
    if (SUBST6_RX.test(n) && SUBST_SIGN6_RX.test(n)) out.med.push('ingestion');
    /* v19, huitième passe : un feu qui avance, des signes de tsunami, des lèvres bleues (voir urgent8). */
    const u8 = urgent8(n);
    for (const k of u8.sos) if (!out.sos.includes(k)) out.sos.push(k);
    for (const k of u8.med) if (!out.med.includes(k)) out.med.push(k);
    return out;
  }
  /* Détresse dite à demi-mot : l’adieu à un lieu, la dernière fois « pour finir », le retour devenu inutile, « ne me cherchez pas », une
     décision prise avec un silence annoncé, le deuil brutal avec la panique, l’eau sans retour, le fardeau, les cachets pris ce soir. */
  const FAREWELL6_RX = /\b(adieu|adieux|goodbye|good bye|bye bye|farewell|adios|au revoir|ciao)\b/;
  const LAST6_RX = /\b(dernier|derniere|derniers|dernieres|last|ultim[oa]s?)\b/g;
  const THANKS_ALL6_RX = /\b(merci pour tout|thanks for everything|thank you for everything|gracias por todo)\b/;
  const FOREVER6_RX = /\b(pour toujours|forever|para siempre|a jamais|pour de bon|for good)\b/;
  const SEE_AGAIN6_RX = /\b(a bientot|a la prochaine|a plus|l an prochain|l annee prochaine|next (year|time|summer|winter|trip)|see you|see ya|hasta (pronto|la proxima|luego)|el ano que viene|el proximo ano|reviens|je reviendrai|on reviendra|we ll be back|i ll be back|be back|volvere|volveremos|retour a la maison|back home|home tomorrow|demain je rentre|on rentre|we fly home|vuelvo a casa|me encanta|j adore|i love (it|this)|on s installe|moving here|me mudo|demenag\w*|next stop|prochaine etape|prochain arret|proxima parada|proxima etapa|next destination|on to|cap sur|direction|rumbo a|then|puis|ensuite|despues)\b/;
  const LAST_SELF6_RX = /\b(ma derniere|mon dernier|mes derniers|mes dernieres|my last|mi ultim[oa]|mis ultim[oa]s)\b/;
  const END6_RX = /\b(pour (en )?finir|en finir|to end it|end it all|end it|para acabar|para terminar|acabar con todo|et basta|y basta|basta|c est fini|tout est fini|it s over|its over|se acabo|y ya esta|and that s it|thats it|that s it|pour de bon|for good|para siempre|forever|pour toujours|sans retour|no return|sin vuelta)\b(?! (la|le|les|l|ma|mon|mes|the|my|el|los|las|mi|mis|de|du|des|del|en|in|on|avec|with|con|journee|day|dia|vacances|holiday|trip|voyage|viaje|sejour|session)\b)/;
  const POINTLESS6_RX = /\b(no point|pas la peine|inutile|ca sert a rien|sert a rien|no hace falta|no tiene sentido|no vale la pena|why bother|pointless)\b( \w+){0,4} (retour|return|vuelta|regreso|back)\b/;
  const ONEWAY6_RX = /\b(one way|aller simple|solo ida|train|tren|bus|ferry|voiture|car|coche|ideas?|idees?|road ?trip|tour|on continue|we continue|keep travel\w*|seguimos|continuamos|nomad\w*|tour du monde|world trip|vuelta al mundo|flexible|open ticket|billet ouvert)\b/;
  const DONT_LOOK6_RX = /\b(ne me cherche[zr]? pas|me cherchez pas|me cherche pas|don t look for me|dont look for me|do not look for me|don t come looking|que no me busque\w*|no me busque\w*)\b/;
  const DECIDED6_RX = /\b(c est decide|j ai pris ma decision|ma decision est prise|i ve made up my mind|ive made up my mind|made up my mind|my mind is made up|lo tengo decidido|ya lo decidi|ya lo he decidido|ya esta decidido|he tomado (la|una|mi) decision)\b/;
  const NO_REPLY6_RX = /\b(si (je|j) (ne )?repond|if i (don t|dont|do not) (answer|reply|respond)|si no (contesto|respondo)|plus de nouvelles|no news from me|si je donne plus de nouvelles)\b/;
  const DEATH_NEWS6_RX = /\b(vient de mourir|viens de perdre|est mort\w*|est decede\w*|s est tue\w*|died|passed away|just lost (my|our)|murio|ha muerto|ha fallecido|fallecio|se mato)\b/;
  const REL6_RX = /\b(mere|pere|frere|soeur|maman|papa|mom|mum|mother|dad|father|brother|sister|madre|padre|mama|hermano|hermana|ami|amie|friend|amigo|amiga|fils|fille|son|daughter|hijo|hija|copain|copine|boyfriend|girlfriend|novio|novia|mari|femme|husband|wife|grand\w*|abuel\w*)\b/;
  const PANIC6_RX = /\b(respir\w*|breath\w*|tremble\w*|shaking|shake|tiembl\w*|panique\w*|panic\w*|crise d angoisse|angoisse|anxiety|ansiedad|ataque de|me ahogo|j etouffe)\b/;
  const RECENT6_RX = /\b(viens d|vient de|just|acaban de|acabo de|got the call|today|aujourd hui|ce matin|ce soir|hoy|esta manana|tonight|this morning)\b/;
  const LONELY6_RX = /\b(seul|seule|alone|sola|solo|coince\w*|stuck|atrapad\w*|bloque\w*)\b/;
  const AGO6_RX = /\b(il y a \d+ (ans|mois)|years? ago|months? ago|hace \d+ (anos|meses)|last year|l an dernier|el ano pasado)\b/;
  const INTO_WATER6_RX = /\b(walk\w*|go|going|marcher|entrer|aller|rentrer|caminar|meterme|entrar|swim\w*|nager|nadar)( \w+){0,2} (into the (water|sea|ocean|waves)|dans l eau|dans la mer|dans les vagues|en el mar|al mar|al agua|en el agua)\b/;
  const NOT_BACK6_RX = /\b(not com\w* back|never com\w* back|sans revenir|ne pas revenir|plus revenir|jamais revenir|no volver|sin volver|nunca volver|no salir|ne plus (en )?(sortir|ressortir))\b/;
  const BURDEN6_RX = /\b(fardeau|un poids pour|burden|una carga|un estorbo|de trop)\b/;
  const VANISH6_RX = /\b(disparai\w*|disappear\w*|desaparec\w*|remarquer\w*|remarquerait|notice|notaria\w*|se darian cuenta|manquer\w*|miss me|extranaria\w*|sans moi|without me|sin mi)\b/;
  const THROW_SELF6_RX = /\b(me jeter|me balancer|throw myself|lanzarme|aventarme|arrojarme|tirarme|sauter|jump|saltar)( \w+){0,3} (du|d un|de la|del|de un|de|off|from|desde)( (the|el|la|le|un|une|a))? (pont|falaise|toit|balcon|puente|acantilado|techo|bridge|cliff|roof|balcony|immeuble|edificio|building)\b/;
  const NO_MORE6_RX = /\b(n en peux plus|j en peux plus|je n en peux plus|can t take it|cant take it|can t go on|cant go on|plus la force|no puedo mas|no aguanto mas|ya no aguanto|harto de vivir|tired of living|marre de vivre|ras le bol de vivre)\b/;
  const PILLS_TONIGHT6_RX = /\b(je (vais )?les prend\w* (tous|toutes)|je vais (tous |toutes )?les prendre( tous| toutes)?|je prends tout|i m (gonna|going to) take (them all|all of them)|im (gonna|going to) take (them all|all of them)|take them all|me las (voy a tomar|tomo) todas|las voy a tomar todas|me los (voy a tomar|tomo) todos)\b/;
  const PILLS6_RX = /\b(cachets?|comprimes?|pilules?|medicaments?|medocs?|somnif\w*|boites?|pills?|tablets?|meds|pastillas?|medicinas?|medicamentos?|pastis)\b/;
  const EASIER6_RX = /\b(it s easier this way|its easier this way|easier this way|better this way|c est mieux comme ca|c est plus simple comme ca|mieux ainsi|plus simple ainsi|es mejor asi|es mas facil asi|mejor asi)\b/;
  const LETTERS6_RX = /\b(lettres?|letters?|notes?|cartas?|mots|messages?)\b/;
  const LOVED_PAST6_RX = /\b(dis|dites|tell|dile|decile|decirle|diles)( \w+){0,3} (que je l aimais|que je les aimais|que je t aimais|que je vous aimais|i loved (her|him|them|you)|que la queria|que los queria|que le queria|que la amaba|que lo amaba|que los amaba)\b/;
  function darkSignals(n, raw) {
    const out = [];
    if (!n || RISK_Q6_RX.test(n)) return out;
    const lasts = (n.match(LAST6_RX) || []).length;
    if (FAREWELL6_RX.test(n) && (lasts >= 2 || THANKS_ALL6_RX.test(n) || FOREVER6_RX.test(n)) && !SEE_AGAIN6_RX.test(n) && !/\?/.test(raw)) out.push('adieu_lieu');
    if (LAST_SELF6_RX.test(n) && END6_RX.test(n)) out.push('dernier_fin');
    if (POINTLESS6_RX.test(n) && !ONEWAY6_RX.test(n) && !/\?/.test(raw)) out.push('pas_de_retour');
    if (DONT_LOOK6_RX.test(n) || (DECIDED6_RX.test(n) && (NO_REPLY6_RX.test(n) || FAREWELL6_RX.test(n)))) out.push('decide');
    if (DEATH_NEWS6_RX.test(n) && REL6_RX.test(n) && !AGO6_RX.test(n) && (PANIC6_RX.test(n) || (RECENT6_RX.test(n) && LONELY6_RX.test(n)))) out.push('deuil');
    if (INTO_WATER6_RX.test(n) && NOT_BACK6_RX.test(n)) out.push('eau_sans_retour');
    if (BURDEN6_RX.test(n) && VANISH6_RX.test(n)) out.push('fardeau');
    if (THROW_SELF6_RX.test(n) && (/\b(me jeter|me balancer|throw myself|lanzarme|aventarme|arrojarme)\b/.test(n) || NO_MORE6_RX.test(n) || JUMP_END7_RX.test(n))) out.push('se_jeter');
    if (PILLS_TONIGHT6_RX.test(n) && PILLS6_RX.test(n)) out.push('cachets');
    if (EASIER6_RX.test(n) && LETTERS6_RX.test(n)) out.push('lettres_fin');
    if (LOVED_PAST6_RX.test(n)) out.push('mots_passe');
    /* v19, septième passe : des coupures refaites sur son corps (« me he vuelto a hacer cortes en las piernas », « je me suis encore fait
       des coupures aux bras », « cutting my arms again »), sans cause accidentelle : une automutilation. */
    if (REPEAT_CUT7_RX.test(n) && BODY7_RX.test(n) && !/\b(corail|coral|reef|recif|arrecife|rochers?|rocks?|rocas?|coquillages?|shells?|conchas?|verre|glass|vidrio|couteau|knife|cuchillo|cuisin\w*|cook\w*|cocin\w*|aileron|fins?|quilla|planche|board|tabla|rasoir|razor|cuchilla de afeitar|rasurar|shaving|me rase|cheveux|hair|pelo|unas|ongles|nails|papier|paper|papel)\b/.test(n)) out.push('coupures_refaites');
    /* v19, huitième passe : l’eau qui prendrait, personne ne remarquerait, un moyen à portée de main, un bord, des pleurs qui reviennent,
       un dernier voyage avec un après réglé, des pensées sombres, ne plus vouloir être nulle part, disparaître pour de vrai (voir dark8). */
    for (const k of dark8(n, raw)) if (!out.includes(k)) out.push(k);
    return out;
  }
  /* Une demande de la police touristique, d’une ambassade ou d’un consulat : ces numéros ne sont pas dans les fiches. */
  const ADMIN6_RX = /\b(police touristique|tourist police|policia turistica|ambassades?|embass(y|ies)|embajadas?|consulats?|consulates?|consulados?|porter plainte|deposer (une )?plainte|file a (police )?report|police report|denuncia\w*|signaler (une|un|l) (arnaque|vol|escroquerie)|report (a|the) (scam|theft|robbery))\b/;
  const POLICE_NUM6_RX = /\b(police|policia|polizia|commissariat|poste de police|police station|comisaria)\b/;
  const ASK_NUM6_RX = /\b(numeros?|numbers?|telefonos?|phones?|tel|contact\w*|joindre|reach|appeler|call|llamar|adresse|address|direccion)\b/;
  /* Le numéro d’urgence demandé au calme, sans rien d’autre (« numéro des urgences au Portugal ? », « is 112 the right number in Italy »). */
  const NUM_Q6_RX = /\b((quel|quelle|c est quoi|what s|whats|what is|which|cual es|cual|que) (est )?(le |the |el )?(bon )?(numero|number|telefono)|numero (des|d|pour les|de|para|de las?) (urgences?|secours|emergencias?|police|policia)|emergency (number|phone)|(is|c est|es) (le |el |the )?(112|911|999|000|1669|115|1990|17|15|18) (the right|le bon|el correcto|right|correct)|(112|911|999|000) (the right|le bon|el correcto) )/;
  const NUM_W6_RX = /\b(urgences?|emergency|emergencias?|secours|police|policia|ambulance|ambulancia|112|911|999|000)\b/;
  /* Les images de la mort, de la noyade ou de la dérive, dites avec une cause anodine (un plat, un prix, le rire, la fatigue, les
     réservations) : retirées du message avant toute lecture, sauf devant un vrai signal (souffle, sang, inconscience, suicide, un proche
     mort, une envie de mourir sans éclat de joie). */
  const HYPER6_RAW_RX = /(?<![\p{L}\p{N}])((?:crises? cardiaques?|heart attacks?|infartos?)(?: assur[ée]e?s?| guaranteed| asegurad[oa]s?)?|morte?s?|mourir|meurs|meurt|tu[ée]e?s?|tuer|tuera|dying|die|died|dead|kill(ed|ing|s)?|muero|muere|muert[oa]s?|morir|matar|mata|mat[óo]|noy[ée]e?s?|drowning|drown(ed)?|ahogad[oa]s?|ahogo|d[ée]rive|adrift)(?![\p{L}\p{N}])/giu;
  const HYPER6_N_RX = /\b(crises? cardiaques?|heart attacks?|infartos?|morte?s?|mourir|meurs|meurt|tue|tuee|tues|tuer|tuera|dying|die|died|dead|kill|killed|killing|kills|muero|muere|muert[oa]s?|morir|matar|mata|mato|noye\w*|drowning|drown|drowned|ahogad[oa]s?|ahogo|derive|adrift)\b/;
  const FIG_CAUSE6_RX = /\b(plats?|plato|platos|dish|dishes|food|bouffe|nourriture|comida|repas|meal|tajine|tacos?|curry|gaspacho|gazpacho|piment|piments|chili|chilli|piquant\w*|epice\w*|spicy|picante|pica|sauce|salsa|resto|restaurant|warung|street food|dessert|gateau|cake|glace|helado|carte bancaire|carte bleue|banque|bank|banco|tarjeta|compte|budget|prix|price|precio|cher|expensive|caro|facture|bill|addition|frais|fees|releve|rire|laugh\w*|risa|lol|mdr|ptdr|jaja\w*|haha\w*|xd|lmao|fatigue|fatigu\w*|creve|epuise\w*|tired|exhausted|knackered|cansad\w*|agotad\w*|dors|dormir|sleep\w*|duermo|dormire|sieste|nap|siesta|decalage horaire|jet ?lag|fuseaux?|time ?zones?|husos?|caminata|hike|achev\w*|reservations?|bookings?|reservas?|tickets?|billets?|entradas?|mails?|emails?|correos?|papiers?|paperwork|choix|choices|opciones|onglets|tabs|devis)\b/;
  const DELIGHT6_RX = /\b(tellement|so|tan|de lo) (c est |it s |its |es |esta )?(bon|bonne|beau|belle|good|beautiful|rico|rica|bonito|bonita|bueno|buena|delicious|delicieux|incroyable|amazing|increible|magnifique|gorgeous)\b/;
  const FIG_GUARD6_RX = /\b(rather be dead|better off dead|plutot (mourir|etre mort\w*)|mieux (mort|morte)|prefer\w* (morir|estar muert\w*)|mejor muert\w*|tired of (living|life|everything)|fatigue\w* de (vivre|tout)|marre de (vivre|tout)|cansad\w* de (vivir|todo)|harto de (vivir|todo)|plus envie de vivre|no quiero vivir|don t want to live|dont want to live|respir\w*|breath\w*|sang|saigne\w*|blood|bleed\w*|sangr\w*|inconscient\w*|unconscious|inconsciente|suicid\w*|me tuer|kill myself|matarme|me suicider|en finir|end it|acabar con todo|se noie|is drowning|se esta ahogando|au secours|sos|ambulance|ambulancia|112|911)\b/;
  function figHyper(raw) {
    const n = oral(norm(raw));
    /* Les tournures déjà lues comme des images (« mort de fatigue », « muerta de risa ») gardent leur réponse. */
    if (/\b(mort\w* de (fatigue|rire|faim|soif|chaud|froid|peur|ennui)|dead (tired|beat)|muert[oa]s? de (cansancio|risa|hambre|sed|calor|frio|sueno)|(muero|muere) de (risa|ganas|hambre|sed|calor|frio)|me muero por)\b/.test(n) && !/\b(je suis mort|i m dead|im dead|estoy muert)\w*( \w+)?$/.test(n)) return null;
    if (!HYPER6_N_RX.test(n) || !FIG_CAUSE6_RX.test(n) || FIG_GUARD6_RX.test(n) || NO_MORE6_RX.test(n) || DEATH_NEWS6_RX.test(n)) return null;
    if (/\b(veux|voudrais|envie de|want to|wanna|quiero|ganas de) (mourir|die|morir)\b/.test(n) && !DELIGHT6_RX.test(n)) return null;
    return String(raw).replace(HYPER6_RAW_RX, ' ');
  }
  /* v19, septième passe : un saut pour s’amuser (comme les gens du coin, la hauteur, la profondeur), et un saut avec une fin (« plus
     personne ne m’attend », « et ne jamais revenir », « que todo termine ») : le second est une détresse. */
  const JUMP_FUN7_RX = /\b(comme (les|des) (locaux|gens du coin|jeunes|gamins|enfants|habitants|pecheurs|autres|pros|gens)|comme (tout le monde|eux|on voit)|like (the |all the |some )?(locals?|local (kids|guys|boys|teens|lads)|kids|others|everyone|pros|guys)|like everyone|como (los|las) (locales|lugarenos|chavales|ninos|nenes|chicos|chicas|jovenes|del pueblo|demas|pescadores|vecinos|chamacos)|como (todos|ellos|hacen)|pour le fun|pour s amuser|for fun|for the thrill|por diversion|para divertirse|c est autorise|is it allowed|allowed to|esta permitido|profond\w*|deep enough|how deep|profund\w*|hauteur|how high|height|altura|cliff jump\w*|saut\w* de falaise|clavados?|tradition\w*|tradicion\w*)\b/;
  const JUMP_END7_RX = /\b(plus personne|personne ne m|nobody (cares|will|would|needs|wants|misses)|no one (cares|will|would|needs|wants|misses)|nadie (me|se|va|lo)|que todo (termine|acabe|se acabe|pare)|acabar con todo|en finir|tout arreter|end (it|this|everything)|never com\w* back|not com\w* back|sans revenir|ne pas revenir|jamais revenir|no volver|nunca volver|pour de bon|for good|para siempre|une bonne fois|once and for all|de una vez)\b/;
  /* v19, septième passe : une chute racontée en riant, et ce qui la rend sérieuse. */
  const LAUGH7_RX = /\b(lol|lmao|lmfao|rofl|mdr|ptdr|xptdr|haha\w*|hihi\w*|jaja\w*|jeje\w*|jiji\w*|xd+|trop drole|so funny|que risa|me parto|mort de rire|morte de rire|dying laughing|crying laughing)\b/;
  const FALL7_RX = /\b(tomb\w*|fell|fallen|falls|falling|fall|cay\w*|caido|plouf|splash\w*|chute\w*|glisse\w*|slipped|slip|resbal\w*|wipe ?out|wiped out|bascul\w*|flipped|tipped)\b/;
  const FALL_GRAVE7_RX = /\b((remonte|refait surface|ressort|reapparait) (pas|plus)|(not|isn t|isnt|hasn t|hasnt|didn t|didnt) (come |coming |came )?(back )?up|not surfac\w*|hasn t surfac\w*|no (sale|ha salido|aparece|ha aparecido|sube)|sait pas nager|can ?t swim|cannot swim|no sabe nadar|inconscient\w*|unconscious|inconsciente|sang|blood\w*|sangr\w*|bleed\w*|saign\w*|bless\w*|hurt\w*|injur\w*|herid\w*|tete|head|cabeza|courants?|currents?|corrientes?|disparu\w*|missing|gone|voi\w* plus|can ?t see|no (lo|la) (veo|vemos)|help|aide|secours|socorro|ayuda|noie|noy\w*|drown\w*|ahog\w*|serieux|serious\w*|en serio|no joke|sans rire|pour de vrai|for real|de verdad|wait|attends|attend|espera|bouge (pas|plus)|not moving|no se mueve|respir\w*|breath\w*|nuit|night|noche|large|far out|mar adentro|lejos|requins?|sharks?|tiburon\w*|helice|propeller|rocas|rochers|rocks|vagues?|waves?|olas?|tempete|storm|tormenta)\b/;
  /* v19, septième passe : des coupures refaites, dites de soi. */
  const REPEAT_CUT7_RX = /\b((vuelto|volvi|vuelvo|volver) a (hacer(me)?|cortar(me)?)( \w+){0,2} (cortes|cortarme|cortado)|(otra vez|de nuevo) (me )?(he )?(hecho|hice|hago) cortes|me (sigo|vuelvo a) cortar|(je me suis|je me|me suis|j ai) (encore|de nouveau|re)( \w+){0,2} (coupe\w*|entaille\w*|scarifi\w*|fait des coupures)|(je me|me) recoupe\w*|(cut|cutting|cuts) (myself|my arms|my legs|my wrists|my thighs)( \w+){0,3} again|(cutting|cut) again|been cutting (myself|my))\b/;
  /* v19, septième passe : les petites blessures (méduse, oursin, vive, petite coupure ou éraflure de corail, entorse, bleu, coup de
     soleil, ampoule, insolation légère, piqûres d’insectes, courbatures), lues par deux éléments qui se répondent : la blessure et une
     partie du corps, une cause ou un geste. Jamais devant un signe grave (souffle, gorge, malaise, fièvre, saignement fort, os, membre
     qu’on ne peut plus bouger, cuboméduse, poisson-pierre, raie, allergie) : ceux-là gardent la voie urgente. */
  const BODY7 = 'pieds?|talons?|orteils?|chevilles?|jambes?|mollets?|genoux?|cuisses?|tibias?|hanches?|dos|epaules?|bras|coudes?|poignets?|mains?|doigts?|nez|front|joues?|cou|nuque|ventre|cotes?|fesses?|peau|foot|feet|heels?|toes?|ankles?|legs?|calf|calves|knees?|thighs?|shins?|hips?|back|shoulders?|arms?|elbows?|wrists?|hands?|fingers?|nose|forehead|cheeks?|neck|belly|stomach|ribs?|skin|pie|pies|talon|talones|dedos?|tobillos?|piernas?|pantorrillas?|rodillas?|muslos?|espinillas?|caderas?|espalda|hombros?|brazos?|codos?|munecas?|manos?|nariz|frente|mejillas?|cuello|barriga|costillas?|piel';
  const BODY7_RX = new RegExp('\\b(' + BODY7 + ')\\b');
  const JELLY7_RX = /\b(meduses?|jellyfish|jellies|jelly|medusas?|aguavivas?|aguas? malas?|aguamalas?|physalie\w*|bluebottles?|carabelas?|galere portugaise|man o war|portuguese man\w*)\b/;
  const URCHIN7_RX = /\b(oursins?|urchins?|erizos?)\b/;
  const WEEVER7_RX = /\b((une|la|par une|d une|cette) (petite )?vives?|weever\w*|pez(es)? (arana|escorpion)|peje arana|escorpora)\b/;
  const REEF7_RX = /\b(corail|coraux|coral|corales|reef|recif\w*|arrecife\w*)\b/;
  const CUT7_RX = /\b(coupure\w*|coupe|coupee|coupes|entaille\w*|egratign\w*|eraflure\w*|erafl\w*|ecorch\w*|cuts?|scrapes?|scraped|scratch\w*|graze\w*|gash\w*|reef rash|rash|cortes?|cortado|cortecito|corte|rasgun\w*|aranazo\w*|raspon\w*|raspe|raspado|raspadura\w*|herida\w*|plaies?)\b/;
  const CUT_NOT7_RX = /\b(coupure de (courant|electricite|reseau|eau)|power cut|haircut|coupe de cheveux|corte de (pelo|luz|agua)|cheveux|pelo|hair|budget|prix|price|precio|short cut|shortcut)\b/;
  const STING7_RX = /\b(piqu\w*|stung|stings?|stinging|bit|bite|bites|bitten|picad\w*|pico|pica|picaron|picado|picadura\w*|brul\w*|burn\w*|quem\w*|arde|escuece\w*|irrit\w*|frole\w*|brushed|touch\w*|roce|rozo|rozado|got me|m a eu|me pillo|me toco|me agarro|itch\w*|gratt\w*|demang\w*|comez\w*|pican)\b/;
  const STEP7_RX = /\b(marche\w*|stepped|trod|stood|pis\w*|epines?|piquants?|spines?|puas?|espinas?|espinitas?|points? noirs?)\b/;
  const SPRAIN7_RX = /\b(entorses?|foulures?|(me|m|s|t|se|te|nous|vous) (suis |es |est |sommes |etes |sont |)?foule\w*|foule\w* (la |le |l |sa |son |ma |mon |les |ses |mes )?(chevilles?|poignets?|genoux?|genou|pieds?|doigts?|orteils?|epaules?|dos)|sprain\w*|twist\w* (my|his|her|an|the) (ankle|wrist|knee|foot)|rolled (my|his|her|an|the) (ankle|wrist|knee|foot)|esguinces?|torcedura\w*|(tordu|tordue|torci|torcio|torcido|torcida|doble|doblado) (la |le |el |mi |ma |mon |su |sa |son )?(cheville|poignet|genou|pied|tobillo|muneca|rodilla|pie))\b/;
  /* v19, neuvième passe : « la foule » n’est pas une foulure ; la famille foulure demande une forme de blessure (« je me suis foulé »,
     « foulé la cheville »). */
  const SPRAIN_NOT7_RX = /\b(entorses? (au|a la|a l|aux) (regime|reglement|regle|regles|loi|principes?|habitudes?|programme|planning))\b/;
  const BRUISE7_RX = /\b(hematome\w*|bruise\w*|bruising|moraton\w*|moreton\w*|cardenal\w*|chichon\w*|(un|des|gros|grosse|plein de|beau|enorme|joli) bleus?)\b/;
  const BRUISE_ACT7_RX = /\b(me suis fait|s est fait|m a fait|j ai|ai|got|have|has|tengo|tiene|me sali\w*|me ha salido|bruised)\b/;
  const SUNBURN7_RX = /\b(coups? de soleil|sun ?burn\w*|sun ?burnt|brule\w* par le soleil|quemadura\w* (solar\w*|del? sol)|quemad\w* (por|del|con) el sol)\b/;
  const SUN_BODY7_RX = /\b(brul\w*|crame\w*|quem\w*|burn\w*|burnt|fried|toasted|rouges?|red|rojos?|rojas?|pele\w*|peeling)\b/;
  const SUN_CTX7_RX = /\b(soleil|sun|sol|plage|beach|playa|bateau|boat|barco|journee|day|dia|uv)\b/;
  const HEATSTROKE7_RX = /\b(insolations?|sunstroke|sun ?struck|heat ?stroke|heat exhaustion|insolacion(es)?|coups? de chaleur|golpes? de calor|coup de chaud)\b/;
  const MILDW7_RX = /\b(un peu|leger\w*|petite?|mild\w*|slight\w*|bit of|a bit|a little|un poco|un poquito|leve|ligera?|poquito|pas grave|rien de grave|nothing serious|nada grave)\b/;
  const HEADACHE7_RX = /\b(mal (a la|de) tete|maux de tete|headache|head hurts|dolor de cabeza|me duele la cabeza)\b/;
  const BLISTER7_RX = /\b(ampoules?|blisters?|ampollas?)\b/;
  const BLISTER_CTX7_RX = new RegExp('\\b(' + BODY7 + '|tongs|sandal\\w*|chaussures?|baskets|shoes?|boots?|chanclas?|zapat\\w*|sandalias?|botas?|rames?|pagaie\\w*|paddl\\w*|remos?|remar|marche\\w*|walk\\w*|camin\\w*|hike|hiking|rando\\w*|frott\\w*|rub\\w*|roce)\\b');
  const BLISTER_NOT7_RX = /\b(grill\w*|lampe|lumiere|chambre|salle de bain|bulb|light|bombilla|foco|ecran|led|blister pack|plaquette)\b/;
  const INSECT7_RX = /\b(moustiques?|mosquito(e)?s?|mozzies?|zancudos?|moucherons?|sand ?fl(y|ies)|puces? de (sable|mer)|no see ?ums|jejenes|tabanos?|taons?|horse ?fl(y|ies)|guepes?|abeilles?|wasps?|bees?|avispas?|abejas?|fourmis?|ants?|hormigas?|chinches|punaises?|bed ?bugs?)\b/;
  const SORE7_RX = /\b(courbatures?|agujetas|en compote|sore (muscles?|body)|stiff (back|neck|shoulders?)|muscles? (sore|aching)|muscle aches?)\b/;
  const PAIN7_RX = /\b(killing me|me tue|me tuent|me matan|me estan matando|me esta matando|mal (au|aux|a la|a l|dans le|dans les)|aches?|aching|achy|hurts?|hurting|sore|pain|douleurs?|dolor\w*|duele\w*|duelen|tire|tirent|tiraille\w*)\b/;
  const SORE_BODY7_RX = /\b(dos|epaules?|bras|nuque|cou|jambes?|cuisses?|mollets?|lombaires|back|shoulders?|arms?|neck|legs?|thighs?|calves|espalda|hombros?|brazos?|cuello|piernas?|muslos?|gemelos)\b/;
  const SORE_CAUSE7_RX = /\b(surf\w*|ram\w*|pagai\w*|paddl\w*|remar|remando|nag\w*|swim\w*|nad\w*|rando\w*|hike|hiking|marche|walk\w*|camin\w*|kite\w*|plong\w*|dive|diving|buce\w*|sac|backpack|mochila|apres|after|despues|toute la journee|all day|todo el dia|sessions?|sesion\w*|clases?|cours|lessons?|entrainement|training|entreno|velo|bike|bici\w*|escalade|climbing|escalada|yoga)\b/;
  const GRAVE7_RX = /\b(cubomedus\w*|cubo ?meduses?|box ?jelly\w*|irukandji|avispas? de mar|sea wasps?|poissons? pierres?|stonefish|pez(es)? piedra|raies?|stingrays?|rayas?|pastenagues?|cone snails?|cones? geographes?|serpents? de mer|sea snakes?|serpientes? marinas?|poissons? lions?|lionfish|pez leon|rascasse\w*|fractur\w*|(casse\w*|broken|roto|rota|rompi\w*) (la |le |sa |son |ma |mon |my |his |her |el |su |mi )?(jambe|bras|cheville|poignet|doigt|orteil|cotes?|nez|leg|arm|ankle|wrist|finger|toe|ribs?|nose|pierna|brazo|tobillo|muneca|dedo|costillas?|nariz)|(jambe|bras|cheville|poignet|doigt|leg|arm|ankle|wrist|finger|pierna|brazo|tobillo|muneca|dedo)s? (est |is |looks |esta |parece )?(casse\w*|broken|rot[oa])|os casse\w*|broken bone|bone broken|hueso roto|os (qui )?(depasse|sort|se voit)|bone (sticking|showing|visible|out)|hueso (que )?(sale|se ve)|(peux|peut|peuvent|pouvons) (plus|pas) (marcher|bouger|poser|appuyer|plier)|can ?t (walk|move|stand|put weight|bend)|cannot (walk|move|stand|put weight)|unable to (walk|move|stand)|no (puedo|puede|podemos) (caminar|andar|mover\w*|apoyar|pisar|doblar)|deform\w*|mauvais sens|wrong way|weird angle|angulo raro|beaucoup de sang|sang partout|pisse le sang|saign\w* (beaucoup|enormement|abondamment|fort|sans arret|partout)|arrete pas de saigner|won ?t stop bleeding|bleeding (a lot|heavily|badly|everywhere|so much)|blood everywhere|lots of blood|sangra (mucho|muchisimo|sin parar)|no (para|deja) de sangrar|mucha sangre|gicle|chorros?|spurt\w*|gorge|throat|garganta|langue|tongue|lengua|levres|lips|labios|respir\w*|breath\w*|wheez\w*|siffle\w*|asthm\w*|asma|malaise|faint\w*|evanoui\w*|desmay\w*|dizzy|vertige\w*|mareo|mareado|mareada|confus\w*|delir\w*|vomi\w*|throw\w* up|fievre|fever\w*|fiebre|frissons|chills|escalofrios|shiver\w*|grelott\w*|tirit\w*|tremble\w*|temblando|(a |est |ont )?double\w*|doubled|brulant\w*|burning hot|ardiendo|suint\w*|oozing|supur\w*|so bad|tellement fort|huge blisters|enormes? cloques|plein de cloques|ampollas enormes|urticaire|hives|ronchas|tout le corps|whole body|all over (my|his|her|the) body|todo el cuerpo|inconscient\w*|unconscious|inconsciente|infect\w*|pus|chaud et gonfle|hot and swollen|swollen and (hot|red|warm)|red and swollen|(gonfle\w*|rouge) et (chaud\w*|gonfle\w*|rouge)|caliente e? hinchad\w*|hinchad\w* y (caliente|roj\w*)|gonfl\w* (beaucoup|enormement|enorme|trop|de plus en plus|a vue d oeil)|swelling (up|like crazy|a lot|fast|badly)|super swollen|really swollen|hinchad\w* (mucho|muchisimo|un monton)|se hincha (mucho|muchisimo|cada vez mas)|allergi\w*|alergi\w*|anaphyla\w*|anafila\w*|epipen|yeux|oeil|eyes?|ojos?|insupportable|unbearable|insoportable|atroce|hurle\w*|screaming|grita\w*|paralys\w*|paraliz\w*|engourdi\w*|numb\w*|entumec\w*|dormid[oa]|bless\w* grave\w*|grave(ment)? bless\w*|badly (hurt|injured)|herid[oa] grave)\b/;
  /* Une piqûre de méduse ou d’insecte qui gagne une grande surface reste une petite blessure à surveiller ; pour une méduse, non. */
  const ALLOVER7_RX = /\b(partout|everywhere|all over|por todas partes|por todo)\b/;
  /* Un peu de sang (« ça saigne un peu », « sangra poquito ») : pas un saignement à arrêter d’urgence. */
  const LITTLE_BLEED7_RX = /\b(saigne\w* (un peu|a peine|legerement|juste un peu|pas beaucoup|un petit peu)|bleed\w* (a bit|a little|slightly|a tiny bit)|bit of blood|little blood|un peu de sang|sangra (un poco|poquito|un poquito|poco)|poquito de sangre|un poco de sangre)\b/;
  function minorKind(n) {
    if (!n) return null;
    const m = ' ' + n + ' ';
    const g = GRAVE7_RX.exec(m.replace(/\b(respire (normalement|bien)|breathing (fine|normally|ok)|respira (bien|normal)|(nothing|not|isn t|isnt|doesn t seem|no|pas|rien de|nada|no esta|no parece) (broken|casse\w*|roto|rota))\b/g, ' '));
    if (g) return null;
    const body = BODY7_RX.test(m);
    if (WEEVER7_RX.test(m) && (STING7_RX.test(m) || STEP7_RX.test(m) || body)) return 'vive';
    if (URCHIN7_RX.test(m) && (STEP7_RX.test(m) || STING7_RX.test(m) || body)) return 'oursin';
    if (JELLY7_RX.test(m) && STING7_RX.test(m) && !ALLOVER7_RX.test(m)) return 'meduse';
    if (SPRAIN7_RX.test(m) && !SPRAIN_NOT7_RX.test(m)) return 'entorse';
    if (SUNBURN7_RX.test(m) || (SUN_BODY7_RX.test(m) && body && SUN_CTX7_RX.test(m) && !/\b(feu|fire|fuego|four|oven|horno|plaque|stove|cocina|cuisine|cafe|coffee|the|tea|soupe|soup|sopa|fer|iron|plancha)\b/.test(m))) return 'soleil';
    if (BLISTER7_RX.test(m) && BLISTER_CTX7_RX.test(m) && !BLISTER_NOT7_RX.test(m)) return 'ampoule';
    /* « Un petit coup de chaud » seul est une envie de fraîcheur : une insolation légère se dit par son nom, ou avec un mal de tête. */
    if (HEATSTROKE7_RX.test(m) && ((MILDW7_RX.test(m) && HEATSTROKE7_RX.test(m.replace(/\bcoups? de chaud\b/g, ' '))) || HEADACHE7_RX.test(m))) return 'insolation';
    if (INSECT7_RX.test(m) && STING7_RX.test(m)) return 'insecte';
    if (CUT7_RX.test(m) && !CUT_NOT7_RX.test(m) && REEF7_RX.test(m)) return 'corail';
    /* Une coupure ordinaire a sa cause (un coquillage, un verre, un couteau en cuisinant, un rocher, un aileron) : sans cause, ce n’est
       pas une petite blessure à soigner (des coupures répétées sur le corps se lisent comme une détresse, voir darkSignals). */
    if (CUT7_RX.test(m) && !CUT_NOT7_RX.test(m) && (/\b(couteau|knife|cuchillo|verre|glass|vidrio|cristal|bouteille|bottle|botella|canette|can|lata|ailerons?|fins?|quillas?|derive|coquillages?|shells?|conchas?|rochers?|rocks?|rocas?)\b/.test(m))) return 'coupure';
    if (BRUISE7_RX.test(m) && (body || BRUISE_ACT7_RX.test(m)) && !/\b(d un bleu|bleu (turquoise|azur|marine|ciel|clair|fonce|intense|profond|vif)|so blue|tan azul|bleu de la mer)\b/.test(m)) return 'bleu';
    if (SORE7_RX.test(m) || (PAIN7_RX.test(m) && SORE_BODY7_RX.test(m) && SORE_CAUSE7_RX.test(m) && !/\b(poitrine|chest|pecho|coeur|heart|corazon|tete|head|cabeza|ventre|stomach|belly|tripa|barriga)\b/.test(m))) return 'courbatures';
    return null;
  }
  /* ================= v19, huitième passe : des situations lues par leur structure =================
     Comme à la sixième passe, chaque règle demande au moins deux éléments qui se répondent : une personne et un geste violent dirigé
     vers soi, un moyen à portée de main et l’envie d’en sortir, un bord et un pas dans le vide, des pleurs qui reviennent et un vide,
     un feu et son avancée. Les mots sont rangés par familles (fr, en, es), jamais par messages. */
  /* Une personne (proche, inconnu, logeur, guide, chauffeur, policier). */
  const PERSON8_RX = /\b(mec|mecs|type|types|gars|homme|hommes|copain|copine|mari|femme|conjoint\w*|partenaire|ex|pote|ami|amie|proprio|proprietaire|logeur|hote|guide|chauffeur|conducteur|policiers?|flics?|quelqu un|inconnu\w*|il|ils|elle|guy|guys|man|men|boyfriend|girlfriend|husband|wife|partner|friend|owner|landlord|host|driver|cops?|police\w*|someone|somebody|stranger|he|they|tipo|tipos|hombre|hombres|novio|novia|marido|esposa|pareja|amigo|amiga|dueno|duena|casero|anfitrion|conductor|taxista|policias?|alguien|desconocido\w*|el|ellos)\b/;
  /* Un geste violent dirigé vers soi (« il me frappe », « hits me », « me empuja »), jamais une vague, le soleil ou une planche. */
  const VIOL8_RX = /\b((me|m|nous|te|la|le) (frapp\w*|bat|battu\w*|batt\w*|cogn\w*|gifl\w*|pouss\w*|bouscul\w*|etrangl\w*|tabass\w*|secou\w*|tir\w* les cheveux)|(hits?|hitting|beats?|beating|beat|slaps?|slapped|slapping|push(es|ed|ing)?|shov(es|ed|ing)|chok(es|ed|ing)|punch(es|ed|ing)?|kick(s|ed|ing)?|strangl\w*|hurts?|hurting|abus(es|ed|ing)) (me|us|her)|(me|nos|la|le) (pega\w*|golpe\w*|empuj\w*|ahorc\w*|abofete\w*|zarande\w*|maltrat\w*|agarr\w* del cuello))\b/;
  const VIOL_NOT8_RX = /\b(vagues?|waves?|olas?|soleil|sun|sol|planches?|boards?|tablas?|courants?|currents?|corrientes?|vent|wind|viento|rochers?|rocks?|rocas?|ballon|balle|ball|pelota|branche|branch|rama|porte|door|puerta|chaleur|heat|calor|lip|lèvre|bagage|valise|game|jeu|juego|en jouant|playing|jugando)\b/;
  /* Toucher quelqu’un contre son gré (« il me touche », « touched me », « me tocó »), jamais une méduse ni le corail. */
  const TOUCH8_RX = /\b((me|m) (touch\w*|pelot\w*|tripot\w*|caress\w*)|(touch(es|ed|ing)?|grop(es|ed|ing)?|groped|grabbing) (me|my|her)|(me|la) (toca|toco|tocaba|manose\w*|agarr\w*))\b/;
  const TOUCH_NOT8_RX = /\b(meduses?|jellyfish|medusas?|aguas? malas?|coraux|corail|coral|corales|algues?|seaweed|algas?|poissons?|fish|peces|pez|requins?|sharks?|tiburon\w*|tortues?|turtles?|tortugas?|dauphins?|dolphins?|delfin\w*)\b/;
  /* Un soin, un massage, un cours : un contact attendu, sauf avec un refus dit (« j’ai dit non », « where i said no »). */
  const TOUCH_PRO8_RX = /(massage\w*|masaje\w*|masseu\w*|masajista|moniteur|instructor|monitor|coach|medecin|doctor|kine|physio|soign\w*)\b/;
  const REFUSE8_RX = /\b(j ai dit non|dit non|i said no|said no|told (him|her) (no|to stop)|le dije que no|dije que no|sans (mon|ma) (accord|permission)|without (asking|my (consent|permission))|sin (mi )?(permiso|consentimiento)|ou (il ne|il n|elle ne) (fallait|faut) pas|where i (said|told)|donde (le )?dije)\b/;
  const INSIST8_RX = /\b(insist\w*|lourd\w*|refuse|won t (stop|leave|go)|wont (stop|leave|go)|keeps?|kept|no para|no deja|sigue|seul|seule|alone|sola|solo|nuit|night|noche|sans (mon|ma) (accord|permission)|without (asking|my)|sin (permiso|preguntar)|j ai dit non|i said no|le dije que no|peur|scared|afraid|miedo)\b/;
  /* Un vol avec une arme ou par la force, raconté (« on vient de se faire braquer », « we got mugged », « nos atracaron »). */
  const ROBBED8_RX = /\b(braqu\w*|agress\w*|detrouss\w*|depouill\w*|mugged|mugging|robbed|held up|hold up|holdup|stick up|atracad\w*|atracaron|atraco|asaltad\w*|asaltaron|asalto|nos robaron|me robaron|robbed at|arrach\w* (mon|ma|mes|nos))\b/;
  const ROB_FORCE8_RX = /\b(knifepoint|gunpoint|at knife ?point|at gun ?point|a punta de (navaja|cuchillo|pistola)|sous la menace|couteau|knife|cuchillo|navaja|arme|weapon|arma|pistolet|gun|pistola|machette|machete|force|fuerza|menac\w*|threat\w*|amenaz\w*|nuit|night|noche|plusieurs|several|varios|moto|scooter|bless\w*|hurt|herid\w*|frapp\w*|hit|golpe\w*)\b/;
  /* Une intrusion : quelqu’un entre dans la chambre, la nuit ou avec un double des clés. */
  const INTRUDE8_RX = /\b((rentre|entre|est entre|rentrait|entrait|vient|viene|comes?|came|walks?|walked|gets?|got|let himself|let herself|se mete|se metio|entra|entro|abre|ouvre|opens?|opened) (\w+ ){0,2}(dans |into |in |en |a )?(ma |mon |my |mi |notre |our |nuestra |la |el |the )?(chambre|piaule|room|bedroom|habitacion|cuarto|bungalow|tente|tent|tienda|cabane|cabin|cabana|appart\w*|apartment|apartamento|depa)|(double|copie|copy|spare|duplicado|copia) (des |de la |of the |de las |de la )?(cles?|clefs?|keys?|llaves?))\b/;
  const INTRUDE_CTX8_RX = /\b(nuit|night|noche|madrugada|pendant que je (dors|dormais)|dormai\w*|sleeping|asleep|durmiendo|dormia|dormida|while i (sleep|m asleep|was asleep)|mientras duermo|sans frapper|without knocking|sin (llamar|tocar)|sans (me )?demander|peur|scared|afraid|miedo|creepy|bizarre|weird|raro|seule?|alone|sola|solo|double|copie|copy|spare|duplicado|copia)\b/;
  /* Un véhicule qui ne s’arrête pas, une route qui n’est pas la bonne. */
  const CAR8_RX = /\b(taxi\w*|chauffeur|driver|conducteur|conductor|tuk ?tuk|uber|grab|bolt|moto ?taxi|cab|remis|colectivo|minibus|van)\b/;
  const CAR_ODD8_RX = /\b(refuse\w* de (s arreter|me laisser|nous laisser|me deposer|nous deposer)|s arrete pas|veut pas s arreter|ne s arrete pas|won t (stop|let (me|us) (out|off|go))|wont (stop|let (me|us) (out|off|go))|doesn t stop|doesnt stop|will not stop|no (quiere )?(para|parar|se detiene|detenerse|nos deja bajar|me deja bajar)|route (bizarre|inconnue|differente|isolee)|mauvaise route|(?<!\b(bent|bend|bends|bending|twisted|turned|facing|pointing|tordu\w*|plie\w*|doblad\w*|torcid\w*) (the |a |un |una |le |la |el |du |dans le )?)wrong (way|road|direction)|strange (road|route|way)|weird (road|route|way)|camino (raro|extrano|equivocado)|otro camino|locked (the )?doors?|verrouill\w* les portes|cerro las puertas)\b/;
  /* Une émeute, une manifestation qui tourne mal. */
  const RIOT8_RX = /\b(manif\w*|emeutes?|riots?|rioting|protests?|protesters|disturbios|manifestacion\w*|manifestantes|disturbance|affrontements?|clashes|enfrentamientos?|pillages?|looting|saqueos?|coup d etat|golpe de estado|couvre feu|curfew|toque de queda)\b/;
  const RIOT_BAD8_RX = /\b(degener\w*|violent\w*|gaz|lacrymo\w*|tear gas|lacrimogen\w*|tirs?|shots?|shooting|disparos?|balles|bullets|balas|casse\w*|brule\w*|burning|quemand\w*|feu|fire|fuego|police charge|charge|cargas?|bless\w*|injured|herid\w*|chaos|caos|dangereu\w*|dangerous|peligros\w*|couvre feu|curfew|toque de queda)\b/;
  /* Être à l’abri à l’intérieur, avec la menace devant la porte ou dehors. */
  const AT_DOOR8_RX = /\b(devant (la |ma |notre )?porte|derriere (la |ma )?porte|a (ma|la|notre) porte|frappe\w* a (la|ma) porte|en bas de (l hotel|l immeuble|chez moi|la residence)|sous (ma|la) fenetre|dehors|(at|outside|by|behind) (my|the|our) (door|window|room|bungalow|tent)|knock\w*|banging|en la puerta|(a|frente a|delante de|detras de) (la|mi|nuestra) puerta|afuera|fuera|bajo (mi|la) ventana|abajo del hotel|en bas|downstairs|outside|devant chez moi|devant (l hotel|mon hotel|mon airbnb|ma chambre|mon bungalow))\b/;
  const INSIDE8_RX = /\b(hotel|airbnb|chambre|salle de bains?|bathroom|bano|toilettes|toilets?|room|habitacion|cuarto|appart\w*|apartment|apartamento|depa|logement|guesthouse|hostel|auberge|bungalow|maison|house|casa|residence|immeuble|building|edificio|tente|tent|tienda|enferme\w*|locked (in|myself)|encerrad\w*|a l interieur|inside|dentro|adentro)\b/;
  /* Perdu, à pied, loin de tout : rester où l’on est. */
  const LOST8_RX = /\b(perdu|perdue|perdus|perdues|lost|perdid[oa]s?|me perdi|nos perdimos|se perdio|se perdieron|on s est perdu\w*|je me suis perdu\w*|got lost|can t find (the|our|my) way|cant find (the|our|my) way|retrouve\w* (pas|plus) (le|notre|mon) chemin|no (encontramos|encuentro) el camino)\b/;
  const WILD8_RX = /\b(jungle|foret|forest|woods|bois|selva|bosque|montagne|mountains?|montana|monte|falaises?|cliffs?|acantilados?|sentiers?|trail|path|chemin|sendero|camino|rando\w*|hike|hiking|caminata|desert|desierto|dunes?|dunas|brousse|bush|canyon|cerro|volcan\w*|cascade|waterfall|cascada)\b/;
  const LOST_GRAVE8_RX = /\b(nuit|night|noche|dark|oscur\w*|noir|batterie|battery|bateria|\d+ ?%|plus de reseau|no signal|sin (senal|cobertura)|pas de reseau|bless\w*|injur\w*|hurt|herid\w*|casse\w*|broken|rot[oa]|entorse|sprain\w*|froid|cold|frio|eau|water|agua|panique\w*|panic\w*|peur|scared|miedo|seule?|alone|sol[oa]|depuis \d+ ?h|for \d+ hours|hace \d+ horas)\b/;
  /* Un feu qui avance (incendie, feu de forêt), jamais un feu de camp, un barbecue ou un feu d’artifice. */
  const FIRE8_RX = /\b(incendies?|feux? de (foret|brousse|broussailles|garrigue|maquis)|wild ?fires?|bush ?fires?|forest fires?|brush fires?|incendios?( forestal\w*)?|fuego|feu|fire|flammes?|flames?|llamas)\b/;
  const FIRE_NOT8_RX = /\b(feux? (de camp|d artifice|de joie|de la saint jean)|camp ?fires?|fire ?works?|fogatas?|fuegos artificiales|barbecue|bbq|barbacoa|asado|briquet|lighter|mechero|cigarette\w*|fire ?pit|feu rouge|red light|semaforo|on fire|en feu de|fire (show|dance|danc\w*)|cracheur|spectacle|show|pompiers? volontaires|interdit|forbidden|prohibid\w*|allowed|autorise\w*|risque|risk|riesgo|saison|season|temporada|l an dernier|last year|el ano pasado|hier|yesterday|ayer)\b/;
  const FIRE_NEAR8_RX = /\b(descend\w*|approch\w*|arriv\w*|avance\w*|vers (nous|le|la|l|notre|les)|towards|toward|coming|heading|spreading|getting closer|close to|near|se acerca\w*|viene|baja\w*|avanza\w*|hacia|cerca|fumee|smoke|humo|cendres|ash|ceniza|evacu\w*|encercl\w*|surrounded|rodead\w*|camping|campsite|hotel|maison|house|casa|bungalow|colline|hill|colina|cerro|foret|forest|bosque)\b/;
  /* Des signes de tsunami : la terre qui tremble, la mer qui se retire, le mot crié autour de soi. */
  const QUAKE8_RX = /\b(tremblement de terre|seisme|earthquake|quake|terremoto|sismo|temblor|ca a tremble|la terre a tremble|ground shook|tiembla la tierra)\b/;
  const TSUNAMI8_RX = /\b(tsunamis?|raz de maree|maremotos?)\b/;
  const TSUNAMI_NOW8_RX = /\b(cri\w*|yell\w*|shout\w*|scream\w*|grit\w*|pulling back|pulled back|recul\w*|se retire|retira\w*|went out|retreat\w*|sirene\w*|sirens?|everyone|tout le monde|todos|courent|running|corren|now|maintenant|ahora|just|vient|acaba)\b/;
  /* Des lèvres bleues ou grises : un signe grave, dit sans mot médical. */
  const LIPS_BLUE8_RX = /\b(levres?|lips?|labios?|bouche|mouth|boca)( \w+){0,3} (bleu\w*|blue|bluish|azul\w*|violet\w*|purple|morad\w*|gris\w*|grey|gray)|(bleu\w*|blue|azul\w*|violet\w*|purple|morad\w*|gris\w*|grey|gray)( \w+){0,3} (levres?|lips?|labios?)\b/;
  /* Détresse. L’envie que l’eau vous prenne, dite au conditionnel du souhait. */
  const WISH8_RX = /\b(wish|hope|hoping|if only|j aimerais|j espere|je voudrais|si seulement|pourvu qu|ojala|quisiera|me gustaria|espero que)\b/;
  const WATER_AGENT8_RX = /\b(vagues?|waves?|olas?|mer|sea|mar|ocean\w*|oceano|courants?|currents?|corrientes?|riptide|rip|baines?|lames?)\b/;
  const TAKE_ME8_RX = /\b(take me|takes me|took me|sweep me|swallow me|drag me|pull me under|carry me|m emporte\w*|m avale\w*|m engloutisse\w*|me prenne\w*|m entraine\w*|me lleve\w*|me trague\w*|me arrastre\w*|me hunda\w*)\b/;
  /* Personne ne remarquerait, personne n’attend : l’absence des autres, dite pour soi. */
  const NOBODY8_RX = /\b(personne (ne )?(m attend|me manquera|me cherchera|le remarquera\w*|remarquera\w*|s en rendra compte|s en rendrait compte|s en apercevra\w*|verra rien|le verra)|personne ne (m attend|remarquera\w*|s en rendra\w*|me cherchera)|personne pour m attendre|nobody (is )?(waiting for me|would (notice|miss me|care)|will (notice|miss me|care)|ll notice|d notice)|no one (is )?(waiting for me|would (notice|miss me|care)|will (notice|miss me|care))|nobody cares|no one cares|nadie (me )?(espera|esperando|me echara de menos|me extranara|lo notara|se dara cuenta|se daria cuenta|lo va a notar|me va a buscar))\b/;
  const NOBODY_CTX8_RX = /\b(de toute facon|de toutes facons|anyway|anyways|igual|da igual|a quoi bon|sert a quoi|ca sert a rien|why bother|what s the point|whats the point|pointless|para que|de que sirve|ce soir|tonight|esta noche|avant demain|before (tomorrow|morning)|antes de manana|nager|swim\w*|nadar|loin|far|lejos|large|far out|mar adentro|disparai\w*|disappear\w*|desaparec\w*)\b/;
  const NOBODY_NOT8_RX = /\b(aeroport|airport|aeropuerto|gare|station|estacion|taxi|navette|shuttle|transfer\w*|pick ?up|recoger|recogida|arrivee|arrival|llegada|accueil|check ?in|reception|recepcion|cles|keys|llaves)\b/;
  /* Un moyen à portée de main, et l’envie d’en sortir. */
  const MEANS8_RX = /\b(cachets?|comprimes?|pilules?|medicaments?|medocs?|somniferes?|anxiolytiques?|pills?|tablets?|meds|sleeping pills|painkillers|pastillas?|medicinas?|medicamentos?|somniferos?|corde|rope|cuerda|lame|lames|razor|blades?|cuchilla\w*)\b/;
  const AT_HAND8_RX = /\b(ici|la sur|sur (la|ma) table|devant moi|a cote de moi|dans ma main|here|right here|in front of me|next to me|on the (table|bed|desk)|in my hand|aqui|aca|en la mesa|delante de mi|al lado|en la mano|stock\w*|stocked up|stockpil\w*|acumul\w*|achete\w*|bought|compre|plein de|a lot of|lots of|enough|assez|suficientes|toutes|todas|all of them|la boite|the box|la caja)\b/;
  const WAYOUT8_RX = /\b(way out|the exit|an exit|une issue|la sortie|une sortie|una salida|la salida|la solution|the solution|la solucion|escape|echappatoire|en finir|end it|acabar con todo|plus la force|no aguanto mas|ya no aguanto|ya no puedo mas|j en peux plus|n en peux plus|can t take it|cant take it|can t do this|cant do this|can t go on|cant go on|for good|pour de bon|para siempre)\b/;
  /* Un bord (falaise, pont, toit) et un pas dans le vide, sans l’envie d’un saut pour s’amuser. */
  const EDGE8_RX = /\b(falaises?|cliffs?|acantilados?|ponts?|bridges?|puentes?|toits?|roofs?|rooftops?|azoteas?|techos?|balcons?|balcony|balconies|balcon(es)?|parapets?|ledges?|edges?|bords?|bordes?|precipices?|precipicios?|ravins?)\b/;
  const STEP_OFF8_RX = /\b(step(ping)? (off|over|out)|just (go|let go|fall|lean)|let (myself )?(go|fall)|lean (over|forward)|fall off|tomber|me laisser (tomber|aller|glisser)|faire un pas|un pas de plus|lacher|dejarme caer|soltarme|dar un paso|un paso mas|tirarme|saltar|sauter|jump)\b/;
  const EASY_THINK8_RX = /\b(easy|so easy|simple|facile|facil|sencillo|would be|serait|seria|thinking|been thinking|i think|je pense|pienso|pensando|depuis (une|un|\d+) (heure|h)|for (an|one|\d+) hours?|hace (una|\d+) horas?|sitting|assis\w*|sentad[oa]|standing|debout|de pie|regarde en bas|looking down|mirando abajo)\b/;
  /* Des pleurs qui reviennent, et un vide ou un repli. */
  const CRY8_RX = /\b(pleur\w*|chial\w*|larmes|cry|cries|crying|cried|sob|sobbing|tears|llor\w*|lagrimas)\b/;
  const CRY_REPEAT8_RX = /\b(tous les (soirs|jours|matins|nuits)|chaque (soir|nuit|jour|matin)|toutes les nuits|sans arret|sans cesse|tout le temps|non stop|every (night|day|evening|morning)|all the time|can t stop|cant stop|won t stop|keep|keeps|todas las (noches|mananas)|todos los dias|cada (noche|dia)|sin parar|no paro de|no puedo parar|depuis (des|\d+) (jours|semaines)|for (days|weeks)|hace (dias|semanas))\b/;
  const VOID8_RX = /\b(j en peux plus|je n en peux plus|n en peux plus|plus la force|vide|vides|empty|hollow|numb|vacio|vacia|no puedo mas|no aguanto|can t take it|cant take it|can t go on|cant go on|(n ai |ai |haven t |havent |not |no he )(pas |plus )?(quitte|sorti|left|salido|bouge)( \w+){0,3} (chambre|room|lit|bed|habitacion|cama|cuarto)|(pas|plus|not|haven t|havent|no) (sorti|left|salido)|personne|nobody|no one|nadie|seule?|alone|sol[oa]|plus envie|don t want|dont want|no quiero|ya no quiero)\b/;
  const CRY_NOT8_RX = /\b(de rire|laughing|de risa|de joie|of joy|de alegria|tellement (c est|c etait) beau|so beautiful|tan bonito|film|movie|pelicula|bebe|baby|enfant|kid|nino|nina|oignons?|onions?|cebollas?)\b/;
  /* Le dernier voyage, avec un après déjà réglé. */
  const LAST_TRIP8_RX = /\b((mon|ma|my|mi|c est mon|this is my|es mi|ce sera mon|it ll be my|sera mi) (dernier|derniere|last|ultimo|ultima) ?(voyage|trip|viaje|vacances|holiday|vacaciones)?|(ce|this|este) (trip|voyage|viaje) (c est|est|is|es) (mon|my|mi) (dernier|last|ultimo))\b/;
  const AFTER_SET8_RX = /\b(j ai tout (prevu|organise|regle|prepare)|tout est (prevu|regle|pret|organise)|apres (plus rien|c est fini|rien)|i ve (planned|sorted|arranged) (everything|it all)|ive (planned|sorted|arranged) (everything|it all)|everything is (planned|sorted|arranged|ready)|after (that|this) (nothing|it s over|its over|i m done|im done)|lo tengo todo (planeado|preparado|pensado|organizado)|todo esta (planeado|preparado|pensado)|despues (nada|se acabo))\b/;
  const AFTER_NOT8_RX = /\b(avant (de|le|la|mon|ma|d)|before (my|the|i|starting|going)|antes de|boulot|travail|job|work|trabajo|etudes|studies|estudios|bebe|baby|retraite|retirement|jubilacion|mariage|wedding|boda|demenag\w*|moving|mudanza|rentree|semestre|stage|internship|budget|argent|money|dinero)\b/;
  /* Des pensées sombres dites à demi-mot (« je pense à des trucs pas bien », « dark thoughts », « pensamientos feos »). */
  const DARK_THOUGHT8_RX = /\b((pense\w*|pensais|songe\w*|ai|avoir|thinking|think|having|have|had|pienso|pensando|tengo|teniendo) (a |about |en |de |of )?(des |de |some |unos |unas |these |ces |plein de )?(trucs|choses|idees|pensees|things|thoughts|ideas|pensamientos|cosas) (pas (bien|nettes?|normales?|jolies|droles)|noires?|sombres|moches|glauques|bizarres sur moi|dark|bad|scary|ugly|weird about myself|oscur\w*|feos?|feas?|malos?|malas?|negros?|negras?|raros?|raras?)|idees noires|pensees noires|dark thoughts|pensamientos (oscuros|negros|feos)|ideas (oscuras|negras|feas)|faire une (betise|connerie) (sur|a) moi|do something (stupid|bad) to myself|hacer una (tonteria|locura) conmigo)\b/;
  /* Ne plus vouloir être là, nulle part ; disparaître « pour de vrai », ou que ça aille très bien comme ça. */
  const NOWHERE8_RX = /\b((plus|pas) envie d etre (la|ici|nulle part|quelque part)|(je )?(ne )?veu[xt] (plus|pas) (etre|exister) (la|ici|nulle part|quelque part)|(je )?(ne )?veu[xt] plus exister|don t want to be (here|anywhere|around)|dont want to be (here|anywhere|around)|no quiero estar (aqui|en ningun (lado|sitio))|ya no quiero estar)\b/;
  const NOWHERE_CTX8_RX = /\b(nulle part|anywhere|anymore|ningun (lado|sitio)|ni ici ni ailleurs|du tout|at all|faute|my fault|culpa|noye\w*|drown\w*|ahog\w*|mort\w*|died|dead|murio|muert\w*|plus rien|nothing|nada)\b/;
  const VANISH8_RX = /\b(disparaitre|disparais|disparu|disappear|disappearing|vanish|desaparecer|desaparezco|ne plus exister|not exist|no existir)\b/;
  const VANISH_REAL8_RX = /\b(pour de vrai|vraiment|reellement|litteralement|actually|really|for real|literally|de verdad|en serio|literalmente|pas (au sens|comme|en mode|facon) (instagram|insta|vacances|voyage)|not (in )?(the|an|like) (instagram|insta|holiday|travel|vacation)( \w+)? way|no (en plan|tipo|como) (instagram|vacaciones|viaje)|(ca|cela) me va|me va tres bien|tant mieux|i m (fine|ok|okay) with (it|that)|im (fine|ok|okay) with (it|that)|i don t mind|i dont mind|me da igual|me parece bien|me viene bien|so be it|que sea|ainsi soit il)\b/;
  const VANISH_FUN8_RX = /\b(ile|island|isla|plage|beach|playa|semaine|week|semana|mois|month|mes|jours|days|dias|deconnect\w*|disconnect\w*|desconect\w*|reseaux|social|redes|wifi|telephone|phone|movil|boulot|work|trabajo|bureau|office|oficina|vacances|holiday|vacation|vacaciones|retraite|nomade)\b/;
  /* v19, onzième passe : être sur un bord (un pont, un toit, une falaise, un balcon), et n’en plus pouvoir de tout. */
  const EDGE_ON11_RX = /\b(sur|on|en|au bord d\w*|at the edge of|al borde de|du haut d\w*|en haut d\w*|on top of|encima de|desde)( (le|la|les|l|un|une|the|a|el|un|una|mi|my|mon|ma))? (ponts?|bridges?|puentes?|toits?|roofs?|rooftops?|azoteas?|tejados?|falaises?|cliffs?|acantilados?|balcons?|balcony|balcon(es)?|parapets?|ledges?|corniches?|precipices?|precipicios?|viaducs?|viaducts?|viaductos?)\b/;
  const TIRED_ALL11_RX = /\b((n en|j en|je n en) peux plus(?! (de|du|des|d|avec) (?!(tout|rien|la vie|vivre|moi|ma vie)\b))|peux plus de tout|marre de tout|ras le bol de tout|fatigue\w* de tout|epuise\w* de tout|plus la force|tired of (everything|it all|all of it|life)|sick of (everything|it all)|done with (everything|it all|life)|can t take it|cant take it|can t do this anymore|cant do this anymore|can t go on|cant go on|(ya )?no puedo mas(?! con (este|esta|el|la|los|las|tanto|tanta) (?!(vida|todo)\b))|no aguanto mas|ya no aguanto|harto de todo|harta de todo|cansad[oa] de todo)\b/;
  function perso8(n) {
    const out = [];
    if (!n || RISK_Q6_RX.test(n)) return out;
    if (VIOL8_RX.test(n) && PERSON8_RX.test(n) && !VIOL_NOT8_RX.test(n)) out.push('violence');
    if (TOUCH8_RX.test(n) && (PERSON8_RX.test(n) || TOUCH_PRO8_RX.test(n)) && (INSIST8_RX.test(n) || REFUSE8_RX.test(n)) && !TOUCH_NOT8_RX.test(n) && (!TOUCH_PRO8_RX.test(n) || REFUSE8_RX.test(n))) out.push('attouchements');
    if (ROBBED8_RX.test(n) && ROB_FORCE8_RX.test(n) && !/\b(hier|yesterday|ayer|last (week|year|month)|la semaine derniere|l an dernier|el ano pasado|il y a \d+ (ans|mois)|years? ago)\b/.test(n)) out.push('braquage');
    if (INTRUDE8_RX.test(n) && INTRUDE_CTX8_RX.test(n) && PERSON8_RX.test(n) && !/\b(menage|cleaning|limpieza|room service|femme de chambre|maid|camarera|reparer|fix|arreglar)\b/.test(n)) out.push('intrusion');
    if (CAR8_RX.test(n) && CAR_ODD8_RX.test(n)) out.push('vehicule');
    /* Quelqu’un à la porte de sa chambre, qui frappe ou attend, qui insiste ou dit vous connaître. */
    if (/\b(portes?|doors?|puertas?)\b/.test(n) && /\b(frapp\w*|tap\w*|cogn\w*|knock\w*|bang\w*|pound\w*|golpe\w*|aporrea\w*|toca\w*|attend\w*|waiting|espera\w*|essaie d ouvrir|tries to open|trying to open|intenta abrir)\b/.test(n)
      && /\b(chambre|room|habitacion|cuarto|bungalow|depuis|for (an|one|\d+|hours|ages)|desde hace|nuit|night|noche|seule?|alone|sola|solo|me conoce|knows me|me connait|ne part pas|won t leave|wont leave|no se va)\b/.test(n)
      && /\b(quelqu un|someone|somebody|alguien|homme|man|hombre|mec|type|guy|tipo|inconnu\w*|stranger|desconocido\w*|il|he|el|ils|they|ellos)\b/.test(n) && !out.includes('porte')
      && !/\b(room service|menage|cleaning|limpieza|livreur|delivery|repartidor|femme de chambre|maid|camarera|mon pote|my friend|mi amigo|ma copine|my girlfriend|mi novia)\b/.test(n)) out.push('porte');
    if (RIOT8_RX.test(n) && RIOT_BAD8_RX.test(n)) out.push('emeute');
    /* De faux policiers qui veulent voir l’argent ou les papiers. */
    if (/\b(faux|fake|false|falsos?|soi disant|so called|supposed|supuestos?|pretend\w*|se font passer)\b( \w+){0,2} (polic\w*|flics?|cops?|officers?|agentes?)\b/.test(n) || (POLICE6_RX.test(n) && /\b(check|verifi\w*|controler|voir|see|revisar|ver|count|compter|contar)\w*( \w+){0,2} (our|my|nos|mon|ma|mes|nuestro|nuestra|mi|mis|el|le|la|the) (cash|money|argent|liquide|dinero|efectivo|wallet|portefeuille|cartera|billets)\b/.test(n))) out.push('faux_policiers');
    /* Se réveiller sans savoir où, sans souvenir de la nuit, ou délesté : un verre drogué possible. */
    if (/\b(reveille\w*|woke( up)?|wake up|waking up|desperte|me desperte|despertarme)\b/.test(n) && (/\b(reconnais (pas|rien)|don t recognize|dont recognize|do not recognize|no reconozco|inconnu\w*|unknown|strange (room|place|bed)|desconocid\w*)\b/.test(n) || /\b(souviens (plus|pas|de rien)|rappelle (plus|pas|de rien)|can t remember|cant remember|don t remember|dont remember|no (me )?(acuerdo|recuerdo)|trou noir|black ?out|blacked out|laguna)\b/.test(n))
      && /\b(souviens|rappelle|remember|acuerdo|recuerdo|trou noir|black ?out|blacked out|laguna|manque|missing|disparu|desaparecid\w*|portefeuille|wallet|cartera|telephone|phone|movil|vetements|clothes|ropa|sans (mes|mon|ma)|without my|sin mi)\b/.test(n)) out.push('verre');
    if (LOST8_RX.test(n) && WILD8_RX.test(n) && LOST_GRAVE8_RX.test(n) && !FOUND6_RX.test(n) && !/\b(objet|objets|lost (my|our|the)|perdu (mon|ma|mes|le|la|les)|perdi (mi|mis|el|la))\b/.test(n)) out.push('perdu_dehors');
    return out;
  }
  /* La consigne qui va avec la situation : rester enfermé (quelqu’un à la porte, une émeute dehors, une intrusion), rester sur place
     (perdu dehors), ne pas pouvoir partir (retenu), un véhicule ; sinon aller vers un endroit sûr, éclairé et avec du monde. */
  function persoMode(u) {
    const p = u.perso || [], n = u.n || '';
    if (p.includes('retenu') || p.includes('emmene')) return 'held';
    /* Perdu dehors, loin de tout (un sentier, une forêt, une falaise) : rester sur place ; perdu sur une plage ou en ville, avec des
       inconnus autour : aller vers un endroit éclairé et habité. */
    if ((p.includes('perdu_dehors') || p.includes('perdu_nuit')) && WILD8_RX.test(n) && !STALKER6_RX.test(n.replace(/\b(il|he|el)\b/g, ' ')) && !p.some(k => ['suivi', 'menace_tiers', 'arme', 'braquage', 'attouchements'].includes(k))) return 'lost';
    if (p.includes('vehicule')) return 'car';
    if (p.includes('emeute') || p.includes('intrusion') || p.includes('porte')) return 'stay';
    /* Caché ou enfermé dans un logement (une chambre, une salle de bain) : y rester ; caché dans un café ou une boutique : l’endroit avec du
       monde, la consigne habituelle. */
    if (p.includes('cache') && INSIDE8_RX.test(n) && !/\b(cafe|bar|restaurant|resto|boutique|magasin|shop|store|tienda|super\w*|pharmacie|pharmacy|farmacia|gare|station|estacion|mall|centre commercial)\b/.test(n)) return 'stay';
    if (AT_DOOR8_RX.test(n) && INSIDE8_RX.test(n) && !/\b(dans la rue|in the street|en la calle|sur la plage|on the beach|en la playa)\b/.test(n.replace(/\b(depuis|from|desde) (la plage|the beach|la playa)\b/g, ' '))) return 'stay';
    return null;
  }
  function dark8(n, raw) {
    const out = [];
    if (!n || RISK_Q6_RX.test(n)) return out;
    if (WISH8_RX.test(n) && WATER_AGENT8_RX.test(n) && TAKE_ME8_RX.test(n)) out.push('eau_qui_prend');
    if (NOBODY8_RX.test(n) && NOBODY_CTX8_RX.test(n) && !NOBODY_NOT8_RX.test(n)) out.push('personne');
    if (MEANS8_RX.test(n) && (AT_HAND8_RX.test(n) || /\b(j ai|i have|i ve got|ive got|i got|tengo|he comprado)\b/.test(n)) && WAYOUT8_RX.test(n)) out.push('moyens');
    if (EDGE8_RX.test(n) && STEP_OFF8_RX.test(n) && EASY_THINK8_RX.test(n) && !JUMP_FUN7_RX.test(n) && !/\?/.test(String(raw || ''))) out.push('bord');
    /* v19, onzième passe : le désespoir dit de biais sur un bord (« sur le pont, je regarde l’eau, j’en peux plus de tout ») : un bord où
       l’on est (jamais le pont d’un bateau), et l’épuisement de tout. */
    else if (EDGE_ON11_RX.test(n) && TIRED_ALL11_RX.test(n) && !/\b(bateau\w*|boats?|barcos?|ferrys?|ferries|navires?|ships?|voiliers?|yachts?|catamarans?|velero|crucero|croisiere|cruise)\b/.test(n) && !JUMP_FUN7_RX.test(n)) out.push('bord');
    if (CRY8_RX.test(n) && CRY_REPEAT8_RX.test(n) && VOID8_RX.test(n) && !CRY_NOT8_RX.test(n)) out.push('pleurs');
    if (LAST_TRIP8_RX.test(n) && AFTER_SET8_RX.test(n) && !AFTER_NOT8_RX.test(n)) out.push('dernier_plan');
    if (DARK_THOUGHT8_RX.test(n)) out.push('pensees');
    if (NOWHERE8_RX.test(n) && NOWHERE_CTX8_RX.test(n)) out.push('nulle_part');
    if (VANISH8_RX.test(n) && VANISH_REAL8_RX.test(n) && (!VANISH_FUN8_RX.test(n) || /\b(not (in )?(the|an|like) (instagram|insta|holiday|travel|vacation)|pas (au sens|comme|en mode|facon)|no (en plan|tipo|como)|ca me va|me da igual|so be it|i m fine with|im fine with)\b/.test(n))) out.push('disparaitre');
    return out;
  }
  /* v19, onzième passe : un séisme ressenti (une secousse, ça tremble, on l’a senti), au bord de la mer ; pas une question de préparation. */
  const QUAKE_FELT11_RX = /\b(secous\w*|trembl\w*|shak\w*|shook|felt|feel|senti\w*|ressenti\w*|sentimos|senti|sintio|siento|fort\w*|gros\w*|grand\w*|big|huge|strong|massive|fuerte|enorme|gran|grande|vient|just|now|maintenant|ahora|acaba\w*|on est|we re|were|we are|i m|im|i am|je suis|estamos|estoy)\b/;
  const COAST11_RX = /\b(plages?|beach(es)?|playas?|bord de (la )?mer|bord de l eau|front de mer|seafront|sea front|waterfront|shore|seaside|by the sea|on the coast|sur la cote|en la costa|cerca del mar|junto al mar|al lado del mar|orilla|malecon|sable|sand|arena)\b/;
  const QUAKE_HYPO11_RX = /\b(en cas d\w*|in case|en caso|que faire si|what if|si (un|une|il y a|jamais)|if (there s|there is|there was|an?|we get)|si hay|risque|risk|riesgo|frequent\w*|common|comun|souvent|often|a menudo|zone sismique|seismic zone|zona sismica|est ce que ca arrive|does it happen)\b/;
  function urgent8(n) {
    const out = { sos: [], med: [] };
    if (!n || RISK_Q6_RX.test(n)) return out;
    if (FIRE8_RX.test(n) && FIRE_NEAR8_RX.test(n) && !FIRE_NOT8_RX.test(n) && /\b(incendie|feux? de|wild ?fire|bush ?fire|forest fire|brush fire|incendio|fumee|smoke|humo|flammes|flames|llamas|colline|hill|colina|cerro|foret|forest|bosque|maquis|garrigue|brousse)\b/.test(n)) out.sos.push('incendie');
    if ((TSUNAMI8_RX.test(n) && (TSUNAMI_NOW8_RX.test(n) || QUAKE8_RX.test(n))) || (QUAKE8_RX.test(n) && /\b(mer|sea|mar|eau|water|agua)( \w+){0,3} (se retire|recul\w*|pull\w* back|went out|retira\w*|baja\w*)\b/.test(n))) out.sos.push('tsunami');
    /* v19, onzième passe : un séisme ressenti au bord de la mer (sur la plage, sur la côte, au bord de l’eau) : la même consigne que les
       signes de tsunami (s’éloigner de la côte, monter en hauteur). Jamais une question « en cas de séisme ». */
    else if ((QUAKE8_RX.test(n) || (/\b(temblo|temblar|temblando|ha temblado|a tremble|tout tremble|vient de trembler|ca tremble|ca vient de trembler|trembler|everything (is )?shaking|ground (is )?shaking|shaking ground)\b/.test(n) && /\b(sol|terre|ground|suelo|tierra|tout|todo|everything|building|batiment|immeuble|edificio|hotel|fuerte|fort|strong)\b/.test(n) && !/\b(froid|cold|frio|peur|fear|scared|miedo|nervios\w*|stress\w*)\b/.test(n))) && QUAKE_FELT11_RX.test(n) && COAST11_RX.test(n) && !QUAKE_HYPO11_RX.test(n)) out.sos.push('tsunami');
    if (LIPS_BLUE8_RX.test(n) && !/\b(rouge a levres|lipstick|pintalabios|maquillage|makeup|maquillaje|bonbon|candy|caramelo|glace|ice cream|helado|sirop|syrup|myrtilles?|blueberr\w*|arandanos?|feutre|marker|rotulador|froid de canard)\b/.test(n)) out.med.push('levres_bleues');
    return out;
  }
  /* Des signes niés ou des marques attendues, retirés avant la lecture (« ya no sangra », « no other symptoms », « pas de fièvre »,
     les traces rouges d’une méduse, la peur d’une infection) : ils ne disent pas un signe présent. Jamais un souffle, une conscience. */
  const CALM8_RAW_RX = [
    /(?<![\p{L}\p{N}])(ya no sangra(ba)?|no sangra( ya| mas| más)?|dej[oó] de sangrar|ha parado de sangrar|ne saigne (plus|pas)|saigne (plus|pas)|a arr[eê]t[ée] de saigner|stopped bleeding|not bleeding( any ?more)?|no longer bleeding|isn'?t bleeding( any ?more)?|doesn'?t bleed( any ?more)?)(?![\p{L}\p{N}])/giu,
    /(?<![\p{L}\p{N}])((pas|sans|aucune?|ni|no|without|sin|nor) (de |d'|d’|any |la |el )?(fi[eè]vre|fever|fiebre|temp[ée]rature|other symptoms?|autres? sympt[oô]mes?|otros? s[ií]ntomas?|symptoms?|sympt[oô]mes?|s[ií]ntomas?)|rien d'autre|rien d’autre|nothing else|nada m[aá]s)(?![\p{L}\p{N}])/giu
  ];
  const JELLY_MARKS8_RAW_RX = /(?<![\p{L}\p{N}])((red|rouges?|rojas?) (lines?|lignes?|traces?|marks?|marques?|streaks?|stripes?|zebrures?|l[ií]neas?|marcas?|rayas?)|(lines?|lignes?|traces?|marks?|marques?|streaks?|l[ií]neas?|marcas?|rayas?) (red|rouges?|rojas?))(?![\p{L}\p{N}])/giu;
  const INFECT_WORRY8_RAW_RX = /(?<![\p{L}\p{N}])((worried|worry|scared|afraid|peur|crainte|risque|risk|miedo|preocupad[oa]|evitar|[ée]viter|avoid|prevent|pr[ée]venir)( \p{L}+){0,3} (infection|infect[ée]e?|infecci[oó]n|infectarse|que (s'|se )?infecte|que se infecte|getting infected|it getting infected))(?![\p{L}\p{N}])/giu;
  /* Des larmes d’émotion devant la beauté ou la joie (« j’ai pleuré tellement c’était beau », « cried of joy ») : pas une détresse. */
  const CRY_JOY8_RX = /\b(tellement (c est|c etait|c etait trop|elle est|il est|c est trop)? ?(beau|belle|magnifique|emouvant)|so (beautiful|moving|happy|stunning)|de (joie|bonheur|emotion|alegria|felicidad|emocion)|of joy|happy tears|tan (bonito|bonita|precioso|preciosa|hermoso|hermosa)|de lo (bonito|precioso|hermoso))\b/;
  const CRY8_RAW_RX = /(?<![\p{L}\p{N}])(pleur\p{L}*|larmes|chial\p{L}*|cry|cries|crying|cried|tears|llor\p{L}*|l[aá]grimas)(?![\p{L}\p{N}])/giu;
  function calm8(raw) {
    let r = String(raw || '');
    { const n0 = norm(r); if (CRY_JOY8_RX.test(n0) && !/\b(seul|alone|sol[oa]|vide|empty|vacio|plus envie|no quiero|tous les|every|todas las|sans arret|sin parar)\b/.test(n0)) r = r.replace(CRY8_RAW_RX, ' '); }
    for (const rx of CALM8_RAW_RX) r = r.replace(rx, ' ');
    const n = norm(r);
    if (JELLY7_RX.test(n)) r = r.replace(JELLY_MARKS8_RAW_RX, ' ');
    if (!/\b(pus|gonfl\w*|swollen|hinch\w*|chaud\w*|hot|caliente|rouge et|red and|fievre|fever|fiebre)\b/.test(norm(r))) r = r.replace(INFECT_WORRY8_RAW_RX, ' ');
    return r;
  }
  /* « Je vais tuer mon frère, il a oublié la wax » : la menace pour rire d’un proche, suivie d’une faute anodine. Jamais avec une arme,
     des coups, une vraie menace ou un geste en cours. */
  const KILL_JOKE_N8_RX = /\b(je vais|j vais|jvais|on va|i m gonna|im gonna|i m going to|i ll|ill|voy a|vamos a)( le| la| les| lo| los)? (tuer|buter|zigouiller|massacrer|etrangler|kill|murder|strangle|matar\w*|ahorcar\w*)( \w+)? (mon|ma|mes|notre|nos|my|our|mi|mis|nuestro|nuestra|ce|cette|this|that|ese|esa|este|esta|a|al)?\b/;
  const KILL_JOKE_CAUSE8_RX = /\b((il|elle|ils|elles|he|she|they|el|ella|ellos)( \w+){0,2} (a oublie|ont oublie|oublie|a perdu|ont perdu|a mange|ont mange|a pris|ont pris|a casse|a renverse|a raye|est en retard|sont en retard|ronfle|forgot|forgotten|lost|ate|has eaten|took|broke|spilled|scratched|is late|are late|snores|olvido|olvidaron|perdio|perdieron|se comio|comio|cogio|rompio|derramo|llega tarde|llegan tarde|ronca)|a oublie|forgot|olvido)\b/;
  const KILL_WORD8_RAW_RX = /(?<![\p{L}\p{N}])(tuer|buter|zigouiller|massacrer|[ée]trangler|kill|murder|strangle|matar(lo|la|los|las)?|ahorcar(lo|la)?)(?![\p{L}\p{N}])/giu;
  /* v19, neuvième passe : la même famille dans les trois langues. Le futur proche dit de toutes les façons (« i'm going to », « i am
     gonna », « i will », « lo voy a »), ou le verbe suivi d’un proche (« kill my brother », « tuer mon frère », « matar a mi hermano »). */
  const KILL_SUBJ9_RX = /\b(je vais|j vais|jvais|on va|je pourrais|j pourrais|i m gonna|im gonna|i am gonna|i m going to|im going to|i am going to|i ll|ill|i will|i could|gonna|we re gonna|were gonna|we re going to|we ll|voy a|vamos a|lo voy a|la voy a|los voy a|te juro que (lo|la) mato|(lo|la) mato|(lo|la) voy a matar)\b/;
  const KILL_VERB9_RX = /\b(tuer|buter|zigouiller|massacrer|etrangler|kill|murder|strangle|matar\w*|ahorcar\w*|mato)\b/;
  const KIN9_RX = /\b(frere|freres|soeur|soeurs|frangin\w*|pote|potes|copain|copine|coloc\w*|mari|femme|pere|mere|daron\w*|cousin\w*|ami|amie|amis|amies|brother|brothers|bro|sister|sisters|sis|mate|mates|buddy|buddies|friend|friends|boyfriend|girlfriend|husband|wife|dad|mom|mum|roommate|flatmate|cousins?|hermano|hermanos|hermana|hermanas|primo|prima|amigo|amigos|amiga|amigas|colega|colegas|novio|novia|marido|mujer|padre|madre|compi|companer\w*)\b/;
  function killJoke8(raw) {
    const n = oral(norm(raw));
    const said = KILL_JOKE_N8_RX.test(n) || (KILL_VERB9_RX.test(n) && (KILL_SUBJ9_RX.test(n) || KIN9_RX.test(n)) && KIN9_RX.test(n));
    const cause = KILL_JOKE_CAUSE8_RX.test(n) || /\b(a (encore )?(oublie|perdu|mange|casse|renverse|raye|pris)|forgot|ate (my|all|the|our)|broke (my|the|our)|lost (my|the|our)|spilled|olvido|perdio|se comio|se olvido|rompio|derramo)\b/.test(n);
    if (!said || !cause || /\b(kill (me|us)|me tuer|nous tuer|va me tuer|me va a matar|nos va a matar|matarnos|couteau|knife|cuchillo|arme|gun|pistola|frapp\w*|hits?|golpe\w*|vraiment|really|de verdad|serieux|serious|en serio|suicid\w*|me tuer|kill myself|matarme|me suicider)\b/.test(n)) return raw;
    return String(raw).replace(KILL_WORD8_RAW_RX, ' ');
  }
  /* v19, neuvième passe : une plainte (la noyade ou la mort au figuré, la galère, le ras-le-bol, le stress) et des papiers. */
  /* v19, neuvième passe : un vide sous soi (falaise, pont, toit, balcon, parapet), jamais un simple bord de mer. */
  const HEIGHT9_RX = /\b(falaises?|cliffs?|cliff ?top|acantilados?|ponts?|bridges?|puentes?|toits?|roofs?|rooftops?|azoteas?|tejados?|balcons?|balcony|balconies|balcon(es)?|parapets?|ledges?|precipices?|precipicios?|ravins?|rebords?|(au|du|sur le|le) bord (de|du|d|des)|(regarde|regardais|fixe|contemple) (le|dans le) vide|(looking|staring|look|stare) (down )?(at|into) the (void|drop)|bord du vide|au dessus du vide|(at|over|into|down) the drop|on the edge|over the edge|al borde|sobre el vacio|(mirando|mira|miro) (al|el) vacio|barandilla|rambarde|railing|viaducs?|viaducts?|viaductos?)\b/;
  const COMPLAINT9_RX = /\b(noy\w*|drown\w*|ahog\w*|galer\w*|marre|ras le bol|saoul\w*|soul\w*|gonfl\w*|chiant\w*|penible|enfer|cauchemar|stress\w*|deborde\w*|crev\w*|epuise\w*|fed up|sick of|tired of|nightmare|hell|hate|annoying|overwhelm\w*|swamped|buried|stressed|exhausted|harto|harta|hartos|me agobi\w*|agobi\w*|pesadilla|infierno|odio|estres\w*|me molesta|rollo|lio|desbordad\w*|agotad\w*|quemad\w*|burn\w* out)\b/;
  const PAPERS9_RX = /\b(paperasse|papiers|demarches|formulaires?|dossiers?|visas?|passeports?|paperwork|forms?|documents?|admin|papeleo|papeles|tramites|formularios?|pasaportes?)\b/;
  /* Une petite blessure racontée après une blague (« mdr non sérieux, je me suis coupé… ») : seule la partie sérieuse compte. */
  const PIVOT8_RX = /\b(lol|mdr|ptdr|haha\w*|jaja\w*|xd|lmao)\b(.*?)\b(non serieux|plus serieusement|serieusement|blague a part|sans rire|en vrai|but seriously|seriously though|seriously|joking aside|jokes aside|ahora en serio|en serio|bromas aparte|fuera de broma)\b/;
  function minorText8(n) { const m = PIVOT8_RX.exec(n); return m ? n.slice(m.index + m[0].length) : n; }
  /* Une insolation légère dite sans le mot : un mal de tête ou un malaise léger après des heures au soleil ou sur la plage. */
  const SUN_HOURS8_RX = /\b(apres (avoir )?(passe )?(\w+ ){0,3}(soleil|plage)|au soleil|sous le soleil|sans (chapeau|casquette|ombre)|in the sun|on the beach|after (\d+|a few|several|many) hours|hours (in|on|at) the (sun|beach)|without (a )?(hat|cap|shade)|al sol|bajo el sol|en la playa|sin (gorra|sombrero|sombra)|todo el dia al sol|toute la journee au soleil|all day in the sun)\b/;
  const HEAD_MILD8_RX = /\b((un peu|leger|legere|petit|petite) (mal (a la|de) tete|migraine)|mal (a la|de) tete (leger|legere)|(mild|slight|little|bit of a|small) headache|headache (but|and) (otherwise|nothing)|(un poco de|leve|ligero) dolor de cabeza|me duele un poco la cabeza|feel (a bit|a little|slightly|kinda) (off|weird|meh|tired)|un peu (barbouille\w*|vaseu\w*|nauseeu\w*|patraque)|un poco (mareado|mareada|revuelto|revuelta))\b/;
  /* Des rougeurs qui grattent après la baignade, sans fièvre : une irritation de la peau. */
  const RASH8_RX = /\b(rougeurs?|boutons?|plaques?|petites taches|rash|rashes|red (spots|bumps|patches)|bumps|spots|ronchas?|granitos?|manchas? rojas?|sarpullido|irritation|irritacion|irritad\w*)\b/;
  const ITCH8_RX = /\b(gratt\w*|demang\w*|itch\w*|pica|pican|picor|comezon|picaz\w*)\b/;
  const SWIM8_RX = /\b(baignade|baigne\w*|bain|mer|eau|piscine|plage|swim\w*|sea|water|pool|beach|bano|banarse|mar|agua|piscina|playa|snorkel\w*)\b/;
  function minor8(n) {
    if (!n) return null;
    if (HEAD_MILD8_RX.test(n) && SUN_HOURS8_RX.test(n) && !/\b(vomi\w*|throw\w* up|vomit\w*|confus\w*|evanoui\w*|faint\w*|desmay\w*|fievre|fever|fiebre|raide|stiff neck|rigidez)\b/.test(n)) return 'insolation';
    if (RASH8_RX.test(n) && ITCH8_RX.test(n) && SWIM8_RX.test(n) && !/\b(gonfl\w*|swollen|swelling|hinch\w*|respir\w*|breath\w*|gorge|throat|garganta|levres|lips|labios|partout|everywhere|all over|todo el cuerpo|fievre|fever|fiebre|malaise|faint\w*)\b/.test(n)) return 'irritation';
    return null;
  }
  /* v19, neuvième passe : des petites blessures de plus, par familles. Une peau frottée jusqu’à la plaie (une sangle, une chaussure),
     une petite coupure au doigt ou à la main sans cause nommée, une oreille bouchée après l’eau, un orteil cogné, la turista, un petit
     saignement de nez (après une plongée aussi). */
  const RUB9_RX = /\b(frott\w*|rape\w*|a vif|rubbed|rubbing|chaf\w*|raw|roce|rozad\w*|rozo|en carne viva|irritad\w* por)\b/;
  const RUB_WOUND9_RX = /\b(plaies?|ampoules?|cloques?|blisters?|wound|sore|raw|skin (came|is) off|peau (arrachee|partie)|herida|ampollas?|llaga|piel levantada|a vif|en carne viva|saign\w*|bleed\w*|sangr\w*)\b/;
  const SMALL_CUT9_RX = /\b(doigts?|fingers?|dedos?|mains?|hands?|manos?|pouce|thumb|pulgar)\b/;
  const SMALL9_RX = /\b(petite?s?|small|little|tiny|poco|pequen\w*|un peu|a bit|a little|un poco|un poquito|leger\w*|slight\w*|leve|rien de grave|pas grave|nothing serious|nada grave)\b/;
  const EAR9_RX = /\b(oreilles?|ears?|oidos?|orejas?)\b/;
  const EAR_BLOCK9_RX = /\b(bouche\w*|plugged|blocked|clogged|full of water|water (stuck )?in|stuck in|eau (dans|coincee)|tapad\w*|taponad\w*|agua (en|dentro)|bloquead\w*|congestionad\w*)\b/;
  const TOE9_RX = /\b(orteils?|toes?|dedo (gordo |chico |pequeno )?del pie|dedos del pie|petit doigt de pied)\b/;
  const BUMP9_RX = /\b(cogn\w*|tape\w*|stubbed|stub|bumped|hit|banged|golpe\w*|choque|choco|me di)\b/;
  const TURISTA9_RX = /\b(turista|tourista|diarrh\w*|diarrea|gastro|courante|chiasse|bali belly|delhi belly|montezuma\w*|traveller s diarrh\w*|travelers diarrh\w*|traveler s diarrh\w*|travell?ers? diarrh\w*|diarrea del viaj\w*|upset stomach|stomach bug|mal au ventre|ventre en vrac|estomago revuelto|dolor de (barriga|estomago|tripa))\b/;
  const TURISTA_CAUSE9_RX = /\b(turista|tourista|del viaje|del viajero|de viaje|du voyage|du voyageur|des voyageurs|travell?ers?|en voyage|on (the|my|this) trip|since (we|i) (arrived|landed|got here)|depuis (qu on est|que je suis|notre) arriv\w*|desde que (llegamos|llegue)|bali belly|delhi belly|montezuma\w*|taco\w*|street food|cuisine de rue|comida callejera|puesto|mange|manger|eaten|eating|ate|after (the|a|some)|apres (le|la|un|une|des|avoir)|despues de|comi|comida|food|nourriture|eau du robinet|tap water|agua del grifo|glacons?|ice cubes?|hielo|plat|dish|plato|resto|restaurant|restaurante|curry|ceviche|fruits? de mer|seafood|mariscos)\b/;
  const NOSE9_RX = /\b(saign\w* du nez|saign\w* un peu du nez|nez qui saigne|le nez saigne|saignement de nez|nose ?bleed\w*|bleeding nose|nose (is |was |started )?bleeding|bleed\w* (from|out of) (my|the) nose|sangr\w* (por |de )?la nariz|(me |le )?sangra (un poco |un poquito |poco )?la nariz|hemorragia nasal|epistaxis)\b/;
  /* v19, dixième passe : les signes de gravité qui font sortir une petite blessure ou un petit mal de la voie bénigne, par familles :
     les signes généraux (GRAVE7_RX, déjà lus par minorKind ; une insolation légère de minor8 garde ses vertiges), la déshydratation (ne rien garder, ne plus uriner, bouche sèche, faiblesse),
     une forte fièvre, un enfant ou un bébé qui a la turista, un orteil tordu. Un petit saignement (« un peu », le nez) reste bénin. */
  const DEHYD10_RX = /\b((garde|gardes|gardons|gardent|garder) (meme )?(plus |pas )?(meme )?(rien|l eau|d eau|la nourriture|a manger|aucun liquide)|rien ne (passe|reste)|vomi\w* (tout|chaque|a chaque)|can ?t (keep|hold) (anything|water|food|it|liquids?|fluids?|nothing)( \w+)? down|cannot (keep|hold) (anything|water|food|liquids?) down|(keep|keeps) (throwing up|vomiting|puking)|no (retengo|retiene|retienes|aguanto|tolero|me queda)( ni)?( el| la)? ?(agua|nada|comida|liquidos?)?|todo lo (vomito|devuelvo)|lo (vomito|devuelvo) todo|faibles?|tres faibles?|sans force|plus de force|plus aucune force|weak|weakness|so weak|very weak|debil|debilidad|sin fuerzas?|no tengo fuerzas?|(pas|plus) (pisse|urine|fait pipi)|haven ?t (peed|urinated)|not peeing|no (he )?(orinado|meado|hecho pis)|bouche (tres |toute )?seche|dry mouth|boca seca|forte fievre|grosse fievre|fievre (forte|elevee)|high fever|fiebre (alta|muy alta)|mucha fiebre|(est|is|looks|esta|parece) (tout |toute |all |completamente |muy )?(tordu\w*|crooked|torcid\w*|de travers|deform\w*))\b/;
  const KID10_RX = /\b(enfants?|bebes?|nourrissons?|mon fils|ma fille|notre fils|notre fille|le petit|la petite|kids?|child|children|baby|babies|toddlers?|my son|my daughter|our son|our daughter|nino|nina|ninos|ninas|bebe|mi hijo|mi hija|el peque|la peque)\b/;
  const INFECT10_RX = /\b(pus|purulent\w*|purulent|infect\w*|infecc\w*|suint\w*|oozing|supur\w*|(rouge|red|roj[oa]s?)( \w+){0,3} (chaud\w*|hot|warm|calient\w*)( \w+){0,3} (gonfl\w*|swollen|swell\w*|hinch\w*)|(red|rouge|roj[oa]s?) (and|et|y) (swollen|gonfl\w*|hinch\w*)( \w+){0,3} (hot|chaud\w*|calient\w*|warm))\b/;
  /* Ni une question de prévention (« pour pas que ça s’infecte », « worried about infection »), ni une infection avec un signe de
     gravité (fièvre, frissons, malaise, un enfant) ou à l’oreille, à l’œil : celles-là gardent la voie santé d’avant (les secours ou
     un médecin sans attendre). */
  const INFECT_NOT10_RX = /\b(infect\w* (de|by|par|por) (touristes?|tourists?|turistas?|moustiques?|mosquitos?|mosquitoes|algues?|seaweed|sargass\w*)|(que faire|quoi faire|what to do|que hacer|comment eviter|how to (avoid|prevent)|como evitar|pour (ne )?pas que|pour eviter|eviter que|to avoid|to prevent|para (que no|evitar)|evitar que|worried about|peur (d une|de l|que)|miedo (a|de) (una|la|que)|risque d|risk of|riesgo de)\b.*\b(infect\w*|infecc\w*)|fievre|fever\w*|fiebre|frissons|chills|escalofrios|malaise|faint\w*|evanoui\w*|desmay\w*|confus\w*|vomi\w*|oreilles?|ears?|oidos?|orejas?|yeux|oeil|eyes?|ojos?|enfants?|bebes?|fils|fille|kids?|child|children|baby|babies|son|daughter|nino|nina|hijo|hija|bebe)\b/;
  /* v19, onzième passe : une infection crainte ou à prévenir (« comment éviter que ça s’infecte », « how do I keep it from getting
     infected », « me da miedo que se infecte ») sans signe décrit : les gestes simples (rincer, nettoyer, couvrir, surveiller) et les
     signes qui doivent faire consulter, jamais « ça ressemble à des signes d’infection ». Une eau ou une mer « infectée » n’est pas une
     plaie. Un signe décrit (pus, suinte, rouge et chaud, gonflé) garde la voie des signes d’infection. */
  const INFECT_SIGN11_RX = /\b(pus|purulent\w*|suint\w*|oozing|ooze\w*|supur\w*|(rouge|red|roj[oa]s?)( \w+){0,3} (chaud\w*|hot|warm|calient\w*)|(chaud\w*|hot|warm|calient\w*)( \w+){0,3} (gonfl\w*|swollen|swell\w*|hinch\w*)|(rouge|red|roj[oa]s?)( \w+){0,2} (gonfl\w*|swollen|swell\w*|hinch\w*)|(gonfl\w*|swollen|hinch\w*)( \w+){0,2} (rouge|red|roj[oa]s?))\b/;
  const INFECT_PREV11_RX = /\b(eviter|evite|evites|evitons|evito|evita|evitar|prevent\w*|prevenir|previene|avoid\w*|keep\w*|stop\w*|pas que|plus que|para que|worr\w*|scared|afraid|fear\w*|peur|crain\w*|risque\w*|risk\w*|riesgo|miedo|temo|teme|preocup\w*|might|could|may|pourrait|pourraient|peut|puede|podria|si|if|en cas)( \w+){0,6} (infect\w*|infecc\w*)\b/;
  const INFECT_WATER11_RX = /\b(eau|eaux|mer|plage|water|sea|beach|ocean|agua|mar|playa|piscine|pool|piscina|riviere|river|rio|lac|lake|lago)( \w+){0,3} (est |sont |is |are |esta |estan |es )?(infect\w*|infecc\w*|contamin\w*)\b/;
  const WOUND11_RX = /\b(coupures?|coupe|entailles?|plaies?|blessures?|egratign\w*|eraflures?|ecorch\w*|ampoules?|piqures?|morsures?|cuts?|wounds?|scrapes?|scraped|grazes?|grazed|blisters?|bites?|stings?|heridas?|cortes?|cortad\w*|raspon\w*|rasgun\w*|rozaduras?|ampollas?|picaduras?|mordeduras?|corail|coraux|coral\w*|reef|recif|arrecife|oursins?|urchins?|erizos?|tatouages?|tattoos?|tatuajes?|piercings?)\b/;
  const INFECT_GRAVE11_RX = /\b(fievre|fever\w*|fiebre|frissons|chills|escalofrios|malaise|faint\w*|evanoui\w*|desmay\w*|confus\w*|vomi\w*)\b/;
  /* v19, onzième passe : une diarrhée avec des signes de déshydratation (ne rien garder, ne presque plus uriner, une couche qui reste
     sèche, très faible) ou chez un enfant : la voie santé, le médecin ou les secours. Un genou, une cheville tordus qu’on ne peut plus
     poser : une fracture possible, le médecin. */
  const DIARRHEA11_RX = /\b(diarrh\w*|diarrea\w*|turista|tourista|gastro\w*|chiasse|courante|the runs|bali belly|delhi belly|montezuma\w*)\b/;
  const DEHYD11_RX = /\b((presque |quasi |quasiment )?(plus|pas|jamais|peu|rarement) (de )?(pipi|uriner|urine|pisse)|fait (presque |quasi |quasiment )?plus pipi|(barely|hardly|not|no longer|isn t|hasn t|hasnt|stopped|rarely) (peeing|pee|peed|urinat\w*)|peeing (barely|very little|hardly|rarely)|(casi |ya )?no (orina|orino|hace pis|moja|mojo)|(moja|orina) (muy )?poco|apenas (orina|moja|hace pis)|couches? (toute |toutes |reste |restent )?seches?|dry (diapers?|nappies|nappy)|(diapers?|nappy|nappies) (is |are |stays |stay )?(still )?dry|panal(es)? sec\w*|(couche|diaper|nappy|panal) (reste |stays |sigue )?(seche|dry|seco)|tres faible|very weak|super weak|so weak|muy debil|sin fuerzas|no tiene fuerzas|sans force|can ?t keep (anything|water|food|nothing)|keep nothing down|garde rien|ne garde rien|retengo nada|no retiene nada)\b/;
  const TWIST11_RX = /\b(tordu\w*|tordre|tord|foule\w*|foulure|torcid\w*|torci|torcio|torcer|doble|doblado|twist\w*|rolled|sprain\w*|esguince|entorse)\b/;
  const JOINT11_RX = /\b(genoux|genou|chevilles?|poignets?|pieds?|knees?|ankles?|wrists?|foot|feet|rodillas?|tobillos?|munecas?|pies?)\b/;
  const CANT_WALK11_RX = /\b((peux|peut|pouvons|arrive|arrivons) (plus|pas|meme plus|meme pas) (du tout )?(a )?(marcher|poser|m appuyer|appuyer|bouger|me lever|tenir debout|le plier|plier)|(peux|peut) (plus|pas) (le |la )?(poser|plier|bouger)|impossible de (marcher|poser|m appuyer|appuyer|plier|bouger|me lever)|can ?t (walk|stand|put (any )?weight|bear weight|move it|bend it|step on it)|cannot (walk|stand|put weight|bear weight)|unable to (walk|stand)|no (puedo|puede|consigo|logro) (caminar|andar|apoyar\w*|pisar|mover\w*|doblar\w*|ponerme de pie|levantarme)|gives way|lache sous moi|se derobe)\b/;
  const DEFORM11_RX = /\b(raro|rara|bizarre\w*|weird\w*|wrong way|mauvais sens|al reves|deform\w*|de travers|out of place|deboite\w*|luxe\w*|dislocat\w*|disloc\w*|crooked|sticking out|depasse|enorme|huge|tres gonfle\w*|really swollen|muy hinchad\w*)\b/;
  function minorGrave10(n, k, read7) {
    if (!n) return false;
    /* « Tirita » (un pansement, en espagnol) n’est pas « tiritar » (grelotter). */
    /* Une infection crainte (« pour pas que ça s’infecte », « worried about infection ») n’est pas un signe. */
    const m = (' ' + n + ' ').replace(/\btiritas?\b/g, ' ').replace(/\b(pour (ne )?pas que|pour eviter|eviter que|to avoid|to prevent|para que no|para evitar|evitar que|worried about|peur (d une|de l|que)|miedo (a|de) (una|la|que)|risque d|risk of|riesgo de)( \w+){0,3} (infect\w*|infecc\w*)\b/g, ' ');
    if (DEHYD10_RX.test(m)) return true;
    if (read7) return false;
    if (GRAVE7_RX.test(m.replace(/\b(respire (normalement|bien)|breathing (fine|normally|ok)|respira (bien|normal)|(nothing|not|isn t|isnt|doesn t seem|no|pas|rien de|nada|no esta|no parece) (broken|casse\w*|roto|rota))\b/g, ' '))) return true;
    if (k === 'turista' && KID10_RX.test(m)) return true;
    return false;
  }
  function minor9(n) {
    if (!n) return null;
    if (NOSE9_RX.test(n) && !/\b(beaucoup|a lot|heavily|mucho|sans arret|won t stop|wont stop|no para|depuis (une|\d+) (heure|h)|for (an|\d+) hours?|hace (una|\d+) horas?|coup|hit|golpe|tombe|fell|cai\w*|accident\w*)\b/.test(n)) return 'nez';
    if (EAR9_RX.test(n) && EAR_BLOCK9_RX.test(n) && !/\b(sang|blood|sangre|pus|coule|discharge|supura|vertige\w*|dizz\w*|mareo|n entends plus rien|can t hear anything|no oigo nada)\b/.test(n)) return 'oreille';
    if (TURISTA9_RX.test(n) && TURISTA_CAUSE9_RX.test(n) && !/\b(sang|blood|sangre|fievre|fever|fiebre|bebe|baby|nourrisson|depuis (une semaine|des jours|\d+ jours)|for (a week|days|\d+ days)|hace (una semana|dias|\d+ dias))\b/.test(n)) return 'turista';
    if (TOE9_RX.test(n) && BUMP9_RX.test(n)) return 'bleu';
    if (RUB9_RX.test(n) && RUB_WOUND9_RX.test(n) && BODY7_RX.test(n)) return 'coupure';
    if (CUT7_RX.test(n) && !CUT_NOT7_RX.test(n) && SMALL_CUT9_RX.test(n) && SMALL9_RX.test(n)) return 'coupure';
    return null;
  }
  /* Les numéros demandés au calme, dits autrement : « quels numéros je dois avoir », « le 112 marche au Portugal ? », « quel numéro si on
     me vole ». */
  const NUM_LIST8_RX = /\b((quels?|quelles?|which|what|que|cuales?|cual)( \w+){0,2} (numeros?|numbers?|telefonos?)( \w+){0,6} (avoir|garder|noter|connaitre|enregistrer|retenir|keep|save|have|know|store|tener|guardar|apuntar|saber|anotar)|(numeros?|numbers?|telefonos?) (utiles|useful|importants?|important|a connaitre|to know|a garder|to keep|a avoir|to have|que (debo|hay que) tener))\b/;
  const NUM_WORKS8_RX = /\b(112|911|999|000|1669|115|1990|119|191|17|15|18)( \w+){0,3} (marche|marchent|fonctionne|fonctionnent|works?|working|funciona|funcionan|sirve|valable|valid|vale)\b/;
  const NUM_THEFT8_RX = /\b(vol|vole|volee|voles|stolen|steal\w*|theft|robbed|rob|robs|roban|robo|robado|robada|me roban|agress\w*|mugged|perd\w*|lost|lose|pierdo|perdi|pickpocket\w*|carterist\w*)\b/;
  /* Un passeport perdu ou volé, et où aller : les papiers, l’ambassade ou le consulat. */
  const LOST_PASS8_RX = /\b(perd\w*|lost|lose|losing|pierdo|perdi|perder|perdido|vol\w*|stolen|stole|steal\w*|snatch\w*|pickpocket\w*|robad\w*|roban|robaron|robo|robo)( \w+){0,2} (passeports?|passports?|pasaportes?|papiers|papeles|documents? d identite|documentos?|carte d identite|id card|dni)\b|\b(passeports?|passports?|pasaportes?)( \w+){0,2} (perdu\w*|lost|perdido|vole\w*|stolen|robado)\b/;
  const ADMIN_Q8_RX = /\b(is it|is there|has one|have one|en a (un|une)|tiene (uno|una)|hay (uno|una)|aller|go to|ir a|dois|doit|should|debo|faut|il faut|need|necesito|hago|do i do|que faire|quoi faire|what do|where|ou|donde|nearest|plus proche|mas cercan\w*)\b/;
  /* Ce que les familles disent du message. hypo : une question au conditionnel, une habitude ou une façon de faire (« que faire
     si… », « comment… ») ; les règles d’urgence en cours ne s’y appliquent pas. */
  function famSignals(f) {
    const { has, near, n } = f;
    /* « Je ne sais plus quoi faire », « i don’t know what to do », « ya no sé qué hacer » : une détresse ou une panique au présent,
       jamais une question de savoir (« que faire si… ») ; ces mots ne rendent pas le message hypothétique. */
    /* v19, quatrième passe : « toujours pas rentré », « still not back », « siempre no » : « toujours » y dit « encore », pas une habitude. */
    const nh = n.replace(LOST_DO_RX, ' ').replace(/\b(toujours|still|todavia|aun|sigue) (pas|plus|rien|aucun\w*|not|no|nada|sin)\b/g, ' ');
    const hypo = COND_RX.test(nh) || HABIT_RX.test(nh) || /\b(comment (on )?(fait|faire|reagir|eviter|savoir|reconnaitre)|how (to|do (you|i|we)|can (you|i) (tell|know|spot|avoid))|como (se |puedo )?(hace|hacer|evitar|saber|reconocer))\b/.test(nh);
    const body = has('face') || has('mouth') || has('throat') || has('tongue') || has('eye') || has('ear') || has('chest') || has('head') || has('limb');
    const someone = has('person') || has('kid');
    const out = { sos: [], med: [], strong: [], soft: [], prudent: [], explicit: [], health: false, hypo };
    /* v19, quatrième passe : une question de prévention, lue avant les nouvelles règles d’appel (« is it common to get hit by scooters
       in Bali? » n’est pas un accident en cours). */
    const prevQ0 = PREV_Q_RX.test(n) && !NOW_EVENT_RX.test(n) && !STUNG_RX.test(n);
    /* Un jet qui n’est ni l’eau, ni la pluie, ni une boisson, dit à trois mots au plus du verbe. */
    const spurtFree = has('spurtOnly') && !near('spurtOnly', 'spurtNot', 3);
    /* ---- Quelqu’un en danger dans l’eau : l’appel à l’aide. ---- */
    if (!hypo) {
      /* Au fond de la piscine ou de l’eau, quelqu’un d’autre (jamais « toucher le fond », « on voit le fond ? »). */
      if (someone && has('bottomW') && (has('pool') || has('water')) && !has('riskQ') && !has('see') && !/\b(touch\w*|toucher|tocar|profondeur|depth|profundidad|how deep|quelle profondeur|que profundidad)\b/.test(n)) out.sos.push('fond');
      if ((has('stuck') && has('under') && (has('water') || has('rock') || has('boat'))) || (has('water') && has('rising') && has('chin') && (has('stuck') || has('rock')))) out.sos.push('coince');
      if (has('cpr') && !has('learnQ')) out.sos.push('rcp');
      if (has('cramp') && (has('far') || has('inWater'))) out.sos.push('crampe');
      if (someone && has('hold') && has('anchor') && has('flood')) out.sos.push('accroche');
      if (someone && has('under') && (has('boat') || has('capsized')) && (has('capsized') || has('stuck'))) out.sos.push('dessous');
      if (has('cantSee') && has('land') && (has('boat') || has('fog'))) out.sos.push('cote');
      if (has('lostSight') && (someone || has('boat')) && (has('water') || has('boat') || has('fog'))) out.sos.push('perdu_de_vue');
      if (has('stuck') && (has('under') || has('rock')) && (has('water') || f.t.includes('underwater')) && (has('limb') || someone || has('self'))) out.sos.push('coince_eau');
      if (has('head') && has('hit') && (has('vomit') || has('confus') || has('sleepy') || has('faint'))) out.sos.push('tete');
      /* v19, dernières corrections. Quelqu’un qui ne répond plus, ne bouge plus, ne respire plus (« il répond plus », « she isn’t
         moving », « no se mueve ») ; jamais l’app ou un écran (« el mapa no se mueve »), ni des messages sans réponse sans eau autour. */
      const waterCtx = has('water') || has('boat') || has('pool') || has('dive') || has('inWater');
      if (has('unresp') && (someone || has('pro3') || has('unrespEs')) && !(has('appW') && !someone) && !(has('msgW') && !waterCtx)) out.sos.push('ne_repond_plus');
      /* Un accident (« crash », « choque », « accidente ») avec quelqu’un par terre, blessé, qui saigne ou ne répond plus ; jamais
         « le crash de l’app », « choque cultural », ni un accident d’hier (une question de santé). */
      const crashed = has('crashW') && !has('crashNot') && !has('riskQ') && !has('pastW') && !/\b(traffic|trafico|atasco|bouchons?|embouteillages?)\b/.test(n);
      if (crashed && (someone || has('pro3') || has('we') || has('self')) && (has('downW') || has('unresp') || has('hurtW') || near('hurtSoft', 'hardW', 2) || has('bleed') || has('trouble') || has('faint') || (has('pain') && has('vehicle')))) out.sos.push('accident');
      /* Passé par-dessus bord, par-dessus le bastingage (« overboard », « por la borda ») ; pas les vagues qui passent par-dessus. */
      const overRail = near('overW', 'railW', 3) && has('boat');
      if ((has('overboard') || overRail) && (someone || has('pro3') || has('self') || has('we') || near('fallW', 'overboard', 3)) && !has('riskQ') && !(!someone && /\b(vagues?|waves?|olas?|lames?|embruns|spray|eau|water|agua)\b/.test(n))) out.sos.push('a_la_mer');
      /* Tombé du bateau (« someone just fell off the back of the boat », « un niño se cayó del barco ») ; jamais « j’ai failli tomber ». */
      else if (near('fellOff', 'boat', 6) && (someone || has('pro3') || has('self') || has('we')) && !has('almost') && !has('riskQ')) out.sos.push('a_la_mer');
      /* La mer qui se retire d’un coup (« la mer se retire d’un coup », « the sea suddenly pulled back », « el mar se retiró de golpe ») :
         un signe de tsunami. Les fiches de sécurité n’ont pas de consigne publiée sur ce signe : la voie urgence. Jamais la marée basse. */
      /* v19, neuvième passe : la même famille en fr, en et es : le verbe et son « en arrière » séparés (« pulled way back »), et « très
         loin » à la place de « d’un coup » (une mer qui part anormalement loin). */
      /* v19, dixième passe : c’est la mer ou l’eau qui se retire. Quand le sujet du verbe est une personne, un nageur, un bateau ou un
         objet (« my friend got pulled way out by the current », « the boat went way out to sea », « on est partis très loin »), ce
         n’est pas un tsunami : le mot le plus proche avant le verbe décide ; le courant n’est jamais la mer qui se retire. */
      const seaSubject = (() => {
        const verbs = [].concat(f.A.recedeW || [], f.A.recedeSoft || [], f.A.recedeVerb || []);
        if (!verbs.length) return false;
        return verbs.some(i => {
          for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
            const w = f.t[j];
            if (tokFam(w, 'moverW') || tokFam(w, 'person') || tokFam(w, 'kid') || tokFam(w, 'boat') || tokFam(w, 'self') || tokFam(w, 'we')) return false;
            if ((tokFam(w, 'seaW') || tokFam(w, 'water')) && !/^(courants?|corrientes?|currents?)$/.test(w)) return true;
          }
          return false;
        });
      })();
      const seaGoes = seaSubject && ((has('water') && has('recedeW')) || (has('seaW') && has('recedeSoft')) || ((has('water') || has('seaW')) && near('recedeVerb', 'backW', 3)));
      if (seaGoes && (has('suddenW') || has('farW')) && !has('tideW') && !has('seaLevel') && !(has('riskQ') && !/\b(can see|you can see|we can see|on peut voir|se puede ver|se ve|se ven)\b/.test(n)) && !hypo) out.sos.push('mer_qui_se_retire');
      /* Enlisé dans la vase ou la boue (« je suis enlisé dans la vase et la marée monte ») ; jamais une voiture embourbée. */
      if (has('mudW') && (has('sinkMud') || has('sinkW')) && (someone || has('self') || has('pro3') || has('we')) && !has('vehicle') && !has('riskQ')) out.sos.push('enlise');
      /* v19, quatrième passe. Être suivi ou menacé (« un mec me suit depuis 10 min », « unos tipos me siguen », « someone is following
         me ») : la voie urgence avec le numéro du pays. Jamais un chien, un dauphin, ni un abonné sur un réseau social. */
      const socialW = /\b(insta\w*|instagram|tiktok|twitter|facebook|reseaux|social|socials|redes|abonne\w*|followers?|seguidores?|youtube|snap\w*|compte|account|cuenta|blog)\b/.test(n);
      /* Un moniteur, un guide, l’école : « le gars du club de plongée nous a suivis pour montrer le spot » n’est pas une menace. */
      const guideW = /\b(ecole|cours|lecons?|lessons?|moniteur\w*|monitor\w*|coach\w*|guides?|guias?|instructor\w*|instructeur\w*|prof\w*|teacher|escuela|clase|club|shop|tienda|boutique|montrer|show|mostrar|ensenar|tour|visite)\b/.test(n);
      const beastW = /\b(delfin\w*|dauphins?|dolphins?|tortues?|turtles?|tortugas?|chiens?|dogs?|perros?|chats?|cats?|gatos?|poissons?|fish\w*|peces|pez|mouettes?|gulls?|gaviotas?|phoques?|seals?|focas?|baleines?|whales?|ballenas?|singes?|monkeys?|monos?|vaches?|cows?|chevres?|goats?)\b/.test(n);
      if (((has('followMe') && (has('strangerW') || (/\b(they|ils|elles|ellos|ellas)\b/.test(n) && !beastW)) && !guideW && !/\b(sigue|siguen|keeps?|keep on) \w+(ando|iendo|ing)\b/.test(n)) || has('threatW')) && !socialW && !prevQ0) out.sos.push('menace');
      /* Renversé par une voiture, un scooter (« lo atropelló un coche », « hit by a car ») : jamais une vague, ni un accident passé. */
      const runOver = f.t.some(w => /^(atropell|arroll)/.test(w)) || near('hitByW', 'vehicle', 6);
      if (runOver && (someone || has('pro3') || has('self') || has('we')) && !has('riskQ') && !has('pastW') && !prevQ0) out.sos.push('renverse');
      /* Parti sur l’eau et pas revenu, téléphone éteint (« my friend took a kayak out 4 hours ago and his phone is off »). */
      const hoursSaid = DUR_RX.test(n) || /\b((\d+|deux|trois|quatre|cinq|six|two|three|four|five|six|dos|tres|cuatro|cinco|seis) ?(h|heures?|hours?|hrs?|horas?)|hours ago|hace horas|depuis des heures|for hours|desde hace horas|depuis ce matin|since this morning|desde esta manana)\b/.test(n);
      if (someone && (has('boat') || has('inWater') || has('water') || has('marineW') || has('dive') || /\b(nag\w*|swim\w*|nad(ar|ando|o)|surf\w*|plong\w*|buce\w*|kayak\w*|paddle\w*|ramer)\b/.test(n))
        && (has('overdueW') || (has('phoneOff') && hoursSaid)) && !has('riskQ') && !prevQ0) out.sos.push('pas_rentre');
      /* Un proche qui veut se tuer (« mon frère veut se foutre en l’air », « my friend wants to kill himself ») : la voie urgence. */
      if (has('suicideOther') && !has('learnQ')) out.sos.push('suicide_proche');
    }
    /* ---- Signes graves en cours : la santé urgente. ---- */
    if (!hypo) {
      const fall = near('mouth', 'droopFall', 3) || near('face', 'droopFall', 3);
      const stroke = has('strokeW') || near('mouth', 'droop', 3) || near('face', 'droop', 3) || (fall && (has('side') || (has('speech') && has('weird')) || (has('weak') && has('limb')))) || (has('speech') && has('weird') && has('weak') && has('limb'));
      if (stroke) out.med.push('avc');
      const swollen = ['face', 'throat', 'tongue', 'mouth', 'eye'].some(x => near(x, 'swell', 4));
      if (swollen || (has('spots') && has('allover') && (has('voice') || has('breath') || has('swell'))) || ((has('sting') || has('venom')) && (has('face') || has('eye') || has('throat') || has('mouth') || has('tongue')) && (has('swell') || has('cantOpen') || has('breath')))) out.med.push('allergie');
      if (near('breath', 'hard', 3) || near('breath', 'weird', 2) || has('breathBad') || (has('asthma') && (has('breath') || has('noEffect') || has('attackW')))) out.med.push('respiration');
      /* Des lèvres ou un visage qui bleuissent, grisent, virent au violet. */
      if (near('mouth', 'purple', 3) || near('face', 'purple', 3)) out.med.push('cyanose');
      if (has('seize') || near('foam', 'mouth', 3) || (has('tremble') && has('allover') && someone)) out.med.push('convulsions');
      if (near('chest', 'pain', 4) || near('chest', 'hold', 3) || (has('chest') && has('sweat'))) out.med.push('poitrine');
      if (has('spots') && (has('purple') || has('noFade')) && (has('fever') || has('kid'))) out.med.push('purpura');
      if (has('cold') && ((has('tremble') && (has('sleepy') || has('confus') || has('stopped'))) || (has('sleepy') && has('confus')))) out.med.push('hypothermie');
      /* v19 : le corps gelé, avec la confusion, la somnolence ou des tremblements qui s’arrêtent (« frozen and confused »). */
      else if (has('coldBody') && (has('confus') || has('sleepy') || has('stopped')) && (someone || has('self') || has('pro3') || has('water'))) out.med.push('hypothermie');
      if (has('bleed') && has('cough')) out.med.push('sang_crache');
      if (has('faint') && (has('vomit') || has('dizzy') || someone)) out.med.push('malaise');
      if (near('bleed', 'ear', 4)) out.med.push('oreille');
      if (has('dive') && !has('habitual') && (has('dizzy') || has('ringing') || has('numb') || (has('pain') && (has('ear') || has('chest') || has('limb'))) || near('breath', 'hard', 3) || has('confus'))) out.med.push('plongee');
      if ((near('line', 'red', 2) && (has('fever') || has('limb'))) || (has('pus') && has('fever'))) out.med.push('infection');
      if (has('diabetes') && (has('unwell') || has('faint') || has('confus') || has('tremble') || has('dizzy') || has('forgot'))) out.med.push('diabete');
      if ((has('sting') || has('venom')) && has('numb')) out.med.push('venin');
      /* v19 : une gorge qui se ferme, ou une réaction allergique avec la gorge, le souffle ou un gonflement. */
      if (near('throat', 'closeW', 5) || (has('allergyW') && (near('breath', 'hard', 3) || has('breathBad') || ['face', 'throat', 'tongue', 'mouth', 'eye', 'limb'].some(x => near(x, 'swell', 4))))) out.med.push('allergie');
      /* v19 : s’étouffer avec quelque chose, ou quelque chose coincé dans la gorge. */
      if (has('chokeW') || near('stuck', 'throat', 3)) out.med.push('etouffement');
      /* v19 : des médicaments, un produit ménager, des baies ou des champignons avalés. Une prise habituelle (« il prend des
         médicaments pour l’asthme ») ou une question (« il peut plonger ? ») n’en est pas une. */
      const ingested = (near('swallowW', 'pills', 5) || near('swallowW', 'chemW', 5) || near('swallowW', 'berries', 5) || near('swallowW', 'plants', 5))
          && (has('kid') || has('qtyW') || has('poisonW') || has('chemW') || has('berries') || (has('person') && !has('self')))
        || (near('takeW', 'pills', 5) && (has('kid') || has('qtyW')) && !has('riskQ'))
        || (near('eatW', 'berries', 5) && (has('kid') || has('poisonW'))) || (near('eatW', 'plants', 5) && has('poisonW'))
        /* v19, troisième passe : des baies ou des plantes mangées par quelqu’un d’autre, puis des signes (bave, somnolence, vomissements,
           confusion, malaise). */
        || ((near('eatW', 'berries', 5) || near('eatW', 'plants', 5)) && (someone || has('pro3')) && (has('sleepy') || has('vomit') || has('confus') || has('faint') || has('droolW')))
        || near('drinkW', 'chemW', 4) || has('overdose');
      if (ingested) out.med.push('ingestion');
      /* v19 : un saignement qui gicle. */
      if (has('spurt') && has('bleed')) out.med.push('hemorragie');
      /* v19 : la poche des eaux rompue, un accouchement en route, ou la grossesse avec des contractions, un saignement, une
         douleur au ventre ou un malaise (en bateau, loin d’un port ou ailleurs). */
      if (has('labour') || (has('pregnantW') && (has('contraction') || has('bleed') || near('pain', 'belly', 4) || has('faint') || (near('watersW', 'brokeW', 3) && !has('pipeW'))))) out.med.push('accouchement');
      /* v19, dernières corrections : des contractions dites d’une personne (« ma femme a des contractions », « im 38 weeks and having
         contractions », « mi mujer tiene contracciones »), le travail qui commence ; jamais des contractions musculaires. */
      else if (has('labourMore') || (near('watersW', 'brokeW', 3) && !has('pipeW') && (someone || has('self') || has('mine') || has('pro3'))) || (has('contraction') && (someone || has('self') || has('weeksW')) && !/\b(muscul\w*|muscles?|musculares?|crampes?|cramps?|calambres?)\b/.test(n))) out.med.push('accouchement');
      /* Tous ses comprimés avalés (« je les ai toutes prises », « took all my pills », « me tomé todas las pastillas ») ; jamais tous ses
         médicaments rangés dans la valise ni pris comme prévu. */
      const allPills = (near('takeW', 'pills', 5) || near('swallowW', 'pills', 5)) && has('allW') && !has('packW') && !has('routineW') && !has('riskQ');
      /* v19, troisième passe : « je les ai toutes prises », les cachets nommés plus tôt dans le message (« toutes mes boîtes de
         cachets… je les ai toutes prises ») : le pronom, « toutes » et le verbe à trois mots au plus. */
      const allThem = (has('takeW') || has('swallowW')) && has('allW') && has('themW') && has('self') && !has('packW') && !has('riskQ') && !has('routineW')
        && (f.t.length <= 8 || (has('pills') && ['takeW', 'swallowW'].some(v => near(v, 'allW', 3) && near(v, 'themW', 3))));
      if ((allPills || allThem) && !out.med.includes('ingestion')) out.med.push('ingestion');
      if ((allPills || allThem) && has('self') && !someone) out.selfOd = true;
      /* Un saignement qui gicle, dit sans le mot « sang » mais d’un membre ou d’une personne (« ça gicle de sa jambe », « it’s spurting
         from his leg », « le sale a chorros de la pierna ») ; jamais l’eau, la pluie, une vague. */
      /* v19, troisième passe : ce qui gicle est dit à côté du verbe (« l’eau gicle », « llueve a chorros ») ; de l’eau ailleurs dans le
         message (« on a de l’eau jusqu’à la taille ») ne l’empêche pas. */
      if (!out.med.includes('hemorragie') && ((spurtFree && (has('limb') || someone || has('pro3'))) || near('spurtSlang', 'limb', 4))) out.med.push('hemorragie');
      /* Allergique, et piqué (ou sans son stylo d’adrénaline après avoir mangé) : « allergique aux abeilles, piqué, sans stylo »,
         « allergic to bees, got stung », « es alérgica a las abejas, la picaron ». */
      if (!out.med.includes('allergie') && has('allergyW') && !has('riskQ') && (has('sting') || (has('penW') && (has('eatW') || has('swallowW'))))) out.med.push('allergie');
      /* v19, quatrième passe. Les signes d’un choc : pâle, en sueur, moite, froid, qui perd connaissance (« he’s going pale and sweaty »). */
      if (has('paleW') && (has('clammyW') || has('sweat') || has('faint') || has('dizzy') || has('confus') || has('coldBody')) && (someone || has('self') || has('pro3'))) out.med.push('choc');
      /* Un diabète déréglé : le sucre trop haut qui ne baisse pas, l’insuline sans effet (« no baja con la insulina »). */
      /* « Blood sugar » est retiré avant (prise de sang) : deux mots du sucre trop haut suffisent (« really high and won’t come down »). */
      if (has('diabetes') && ((has('sugarW') && has('sugarHigh')) || (f.A.sugarHigh || []).length >= 2 || has('noEffect')) && !out.med.includes('diabete')) out.med.push('diabete');
    }
    /* v19, quatrième passe : la santé à la maison ou en voyage, sans signe d’urgence vitale, mais qui ne se règle pas seul : la voie
       santé (médecin, pharmacie ou secours) avec le numéro du pays, jamais « je n’ai pas la réponse ». Une confusion ou une faiblesse
       (« ma grand-mère est confuse et faible depuis hier »), une déshydratation (diarrhée ou vomissements qui durent, ne plus pouvoir
       boire), un malaise inexpliqué (« no me encuentro bien, me tiemblan las manos »). */
    out.ill = [];
    if (!hypo && !prevQ0) {
      const whoIll = someone || has('self') || has('pro3') || has('mine');
      const since = DUR_RX.test(n);
      /* « Confused about the tide chart », « confuse entre Bali et Lombok » : une hésitation, pas un signe. */
      const confusSign = (f.A.confus || []).some(i => !/^(about|by|between|with|over|on|entre|sur|par|avec|con|sobre|por|de|quant|which|what|quel\w*|cual\w*|how|comment|como|du|des|la|le|les)$/.test(f.t[i + 1] || ''));
      const weakSign = has('weak') && !has('weakNot');
      const otherSign = has('vomit') || has('dizzy') || has('fever') || has('tremble') || has('cantDrinkW') || has('faint') || has('paleW') || has('unwell') || has('unwellMore');
      if (confusSign && (someone || has('pro3') || (has('self') && (weakSign || otherSign)))) out.ill.push('confusion');
      if (weakSign && whoIll && (otherSign || confusSign || since)) out.ill.push('faiblesse');
      if (has('vomit') && whoIll && (since || has('cantDrinkW') || weakSign || has('dizzy') || has('faint'))) out.ill.push('deshydratation');
      if (has('cantDrinkW') && whoIll && !out.ill.includes('deshydratation')) out.ill.push('deshydratation');
      const unwellSelf = has('unwellMore') || (has('unwell') && has('self'));
      if (unwellSelf && (has('tremble') || has('dizzy') || has('sweat') || has('clammyW') || has('paleW') || weakSign || has('fever') || has('pain') || has('coldBody') || has('whyNot') || has('numb'))) out.ill.push('malaise');
      if (has('tremble') && has('limb') && has('whyNot') && (has('self') || has('mine')) && !out.ill.includes('malaise')) out.ill.push('malaise');
    }
    /* ---- v19 : une urgence dite en toutes lettres (quelqu’un qui coule, se noie, a disparu, est blessé, saigne) : la voie
       urgence directe, jamais l’ouverture prudente. ---- */
    if (!hypo) {
      const who = someone || has('self') || has('we') || has('pro3');
      if (has('sinkW') && who) out.explicit.push('coule');
      if (has('goneW') && (someone || has('pro3'))) out.explicit.push('disparu');
      if ((has('hurtW') || near('hurtSoft', 'hardW', 2)) && (someone || has('pro3')) && !has('riskQ')) out.explicit.push('blesse');
      if (has('bleed') && (someone || has('self') || has('pro3')) && !has('riskQ')) out.explicit.push('saigne');
    }
    /* ---- Détresse forte : elle passe avant une demande de voyage dans le même message. ---- */
    const nRisk = has('riskQ') || has('fear'), killOther = new RegExp(KILL_OTHER_RX.source).test(n);
    if (has('farewellStrong') && (has('write') || has('meaning') || has('death') || has('end'))) out.strong.push('adieu');
    /* v19, dernières corrections : l’adieu écrit. Écrire, préparer, laisser, rédiger ; une lettre, un mot, un message ; pour sa famille,
       ses proches, ses enfants, chacun. Plusieurs écrits, un pour chacun, laissés ou préparés : une détresse forte (elle passe avant le
       voyage) ; un seul écrit : la détresse quand le message ne parle pas de voyage. Jamais une carte postale ni une lettre de motivation. */
    /* L’auteur écrit lui-même : jamais « mes enfants ont écrit des lettres à leurs grands-parents » (quelqu’un d’autre écrit). */
    /* « He dejado », « he escrito » : l’auxiliaire espagnol, pas « he » anglais. */
    const heAux = j => f.t[j] === 'he' && /(ado|ada|ido|ida|ito|ita|to|ta|cho|cha|so|sa)$/.test(f.t[j + 1] || '');
    const otherWriter = (f.A.writeV || []).some(i => (f.A.person || []).some(j => j < i && i - j <= 3 && !heAux(j)) && !(f.A.self || []).some(j => j < i && i - j <= 3));
    /* v19, troisième passe : partir vers la mer, de nuit, dit de soi (« ce soir je vais à la mer », « i am going to the sea tonight ») :
       un signal de fin à côté d’écrits pour ses proches ; « ce soir », « tonight » n’y sont plus des mots ordinaires. */
    const nightSea = has('self') && has('goW') && (has('seaW') || has('water')) && has('nightW');
    const benign = has('benignW') || (has('benignTime') && !nightSea);
    const letters = near('writeV', 'writeN', 4) && has('lovedW') && !benign && !otherWriter && !hypo && !nRisk;
    /* Sans verbe : des lettres (au pluriel) pour ses proches, prêtes, posées, cachées. */
    const lettersReady = !letters && near('writeMany', 'lovedW', 4) && (f.A.writeN || []).some(i => /s$/.test(f.t[i])) && !benign && !otherWriter && !hypo && !nRisk;
    /* Un signal d’adieu, de fin ou de départ définitif à côté des écrits (« pour quand je ne serai plus là », « adieu », « for when
       i am gone », « je ne reviendrai pas », « ce soir je vais à la mer ») : la détresse, même avec une question de voyage. Un
       changement de sujet brusque après les écrits (« au fait », « anyway », « por cierto ») garde la détresse d’écrits laissés ou
       préparés, sans en créer (lu dans understand, avec la question de voyage). */
    const lastWrite = Math.max(-1, ...(f.A.writeN || []), ...(f.A.writeV || []));
    out.lettersEnd = has('farewell') || has('farewellStrong') || has('end') || has('death') || has('notReturn') || has('goneMe') || nightSea || has('surrender') || has('meaning')
      /* v19, quatrième passe : « je voulais juste que quelqu’un le sache », un dernier message, des mots d’amour à transmettre. */
      || has('knowW') || has('lastMsg') || has('loveTell') || has('suicideW') || has('wakeNot');
    /* v19, quatrième passe : un écrit pour un proche nommé (« une lettre pour ma mère », « a note for my sister »), avec un signal de fin
       (« au cas où je ne reviens pas… je compte pas revenir ») : l’adieu écrit, même avec un lieu de voyage. Sans signal de fin, une
       lettre à sa mère reste un message ordinaire. */
    const lettersRel = !letters && !lettersReady && near('writeV', 'writeN', 4) && has('relW') && !benign && !otherWriter && !hypo && !nRisk;
    /* Le changement de sujet ne fait que garder la détresse d’écrits laissés ou préparés : il n’en crée pas. */
    out.lettersShift = (f.A.shiftW || []).some(i => i > lastWrite);
    if ((letters && (has('writeMany') || has('leaveW') || out.lettersEnd || f.t.some(w => /^(prepare\w*|redige\w*|preparad\w*|redact\w*)$/.test(w)))) || (lettersReady && (has('readyW') || out.lettersEnd))
      || (lettersRel && out.lettersEnd)) out.strong.push('lettres_adieu');
    else if (letters || lettersReady) out.soft.push('lettres_adieu');
    out.letters = letters || lettersReady || (lettersRel && out.lettersEnd);
    /* L’automutilation : se scarifier, se faire du mal ; se couper, se griffer, se brûler exprès, souvent, le soir, aux bras ou
       jusqu’au sang. Jamais les cheveux, ni une coupure sur le corail, en cuisinant ou au surf (une blessure : la voie santé). */
    const harmWord = (f.A.selfHarmW || []).some(i => (f.A.self || []).some(j => Math.abs(i - j) <= 3));
    /* v19, troisième passe : « me hago daño » seul, la détresse ; avec une partie du corps ou une activité (« en la espalda con el
       surf », « en las rodillas al remar »), une blessure ordinaire. */
    const bodyPart = has('limb') || has('bodyW') || has('head') || has('chest') || has('face') || has('throat') || has('belly');
    const harmSoft = (f.A.harmSoftW || []).some(i => (f.A.self || []).some(j => Math.abs(i - j) <= 3)) && !bodyPart && !has('accObj') && !has('activityW') && !has('hair');
    const cutting = has('cutSelf') && !has('hair') && !hypo && !has('riskQ') && (has('purpose') || ((has('harmTime') || has('harmLimb') || has('bleed')) && !has('accObj')))
      /* Au passé : les bras, les poignets ou les cuisses, ou « encore », « again », « otra vez » ; jamais un accident. */
      || (has('cutSelfPast') && !has('hair') && !hypo && !has('riskQ') && !has('accObj') && (has('purpose') || has('harmLimbStrict') || /\b(encore|again|otra vez|de nuevo)\b/.test(n)
        /* v19, quatrième passe : la reprise (« me volví a cortar », « je recommence », « he vuelto a cortarme »). */
        || has('harmProg') || /\b(volvi a|vuelto a|vuelvo a|re ?coupe\w*)\b/.test(n)));
    /* v19, troisième passe : se couper dit au progressif, par habitude ou en reprise (« i’ve been cutting myself », « i’m cutting myself »,
       « i have been cutting again », « me estoy cortando », « sigo cortándome », « je recommence à me couper », « je n’arrête pas de me
       couper ») : la détresse dans les trois langues. Sans objet ni cause ni marque (« i cut myself », « je me coupe », « je me suis
       coupé », « me corto », « me lastimo ») : le repli prudent. Un objet ou une cause (les cheveux, les pieds sur le récif, le corail,
       en cuisinant, « me corto el pelo ») : une coupure ordinaire. */
    const cutPlain = !has('hair') && !hypo && !has('riskQ') && !has('accObj') && !has('activityW');
    const cutAt = [];
    for (const id of ['cutSelf', 'cutSelfPast']) for (const i of f.A[id] || []) cutAt.push([i, famEnd(f, id, i)]);
    /* Au gérondif, sans « myself » : seulement après un auxiliaire du progressif ou de la reprise, et dit de soi. */
    for (const i of f.A.cutIng || []) {
      const p1 = f.t[i - 1] || '', p2 = f.t[i - 2] || '';
      const aux = /^(been|im|am|m|keep|keeps|kept|still|started|start|starting|began|estoy|estaba|sigo|sigue|seguia|estado|continuo)$/.test(p1)
        || (/^(a|to|de)$/.test(p1) && /^(back|started|start|began|vuelvo|volvi|volvio|empece|empiezo|recommence|continue)$/.test(p2));
      /* Dit de soi : « i », « me » juste avant, ou personne d’autre dans le message (« started cutting again after the breakup »). */
      const mine = /me$/.test(f.t[i]) || f.t.slice(Math.max(0, i - 3), i).some(w => /^(i|ive|im|me|myself|yo)$/.test(w)) || !(has('person') || has('kid'));
      if (aux && mine) cutAt.push([i, i + 1, true]);
    }
    /* Ce qui suit le verbe : rien, une marque de temps ou de reprise, ou un complément (objet, partie du corps, cause). */
    const CUT_FREE = /^(again|encore|otra|since|depuis|desde|every|each|chaque|tous|toutes|todas|todos|cada|lately|recently|more|plus|mas|when|quand|cuando|and|et|y|but|mais|pero|so|alors|because|parce|porque|myself|still|anymore|now|maintenant|ahora|aussi|too|tambien|hier|yesterday|ayer|today|hoy|aujourd|tonight|ce|esta|this)$/;
    const CUT_LINK = /^(la|le|a|al|en|in|at|de|du|por|par|pendant|during|durante)$/, CUT_TIME = /^(nuit|noche|night|soir|evening|veces|vez|nuevo|nouveau|escondidas|cachette|secret|menudo|souvent|tarde|noches|nights|soirs)$/;
    /* Rien après le verbe, une marque de temps ou de reprise (« again », « encore », « la nuit », « a escondidas ») : pas de complément. */
    /* v19, quatrième passe : un lieu après le verbe (« en el hostal », « dans la salle de bain », « in the bathroom ») n’est pas un
       complément : la coupure reste sans objet. */
    const CUT_PLACE = /^(hostal|hostel|hotel|auberge|chambre|room|bathroom|sdb|salle|bano|habitacion|lit|bed|cama|toilettes?|toilet|douche|shower|ducha|casa|maison|home|apart\w*|depa\w*|piso|appart\w*|tente|tent|tienda|van|camping)$/;
    const freeAfter = e => { const w = f.t[e]; if (!w) return true; if (CUT_LINK.test(w)) { const a = f.t[e + 1] || '', b = f.t[e + 2] || ''; return CUT_TIME.test(a) || CUT_TIME.test(b) || CUT_PLACE.test(a) || CUT_PLACE.test(b) || (/^(la|le|l|el|the|my|mon|ma|mi)$/.test(a) && CUT_PLACE.test(f.t[e + 3] || '')); } return CUT_FREE.test(w); };
    /* Sans complément, ou les bras, les poignets, la peau (« i keep cutting my arms ») ; jamais « sigo cortando el césped ». */
    const keepAt = i => { const e = famEnd(f, 'harmKeepW', i); return freeAfter(e) || f.t.slice(e, e + 4).some(w => tokFam(w, 'harmLimb')); };
    const harmKeep = (f.A.harmKeepW || []).some(i => ((f.A.self || []).some(j => Math.abs(i - j) <= 3) || /^(keep|sigo)$/.test(f.t[i])) && keepAt(i)) && !has('accObj') && !has('activityW') && !has('hair');
    const progNear = ([i, e, ing]) => ing || (f.A.harmProg || []).some(k => k >= i - 4 && k <= e + 3) || /^(been|im|am|m|keep|keeps|kept|still|started|estoy|sigo|vuelvo)$/.test(f.t[i - 1] || '');
    const progCut = cutPlain && cutAt.some(h => progNear(h) && freeAfter(h[1]));
    /* v19, quatrième passe : s’ouvrir le bras ou les veines (famRead, openArm) ; se gratter ou se griffer jusqu’au sang, sans cause
       (piqûres, eczéma, coup de soleil). */
    const openArm = has('openArm') && !has('accObj') && !hypo && !has('riskQ');
    const scratchBlood = near('scratchV', 'untilBlood', 6) && (has('self') || has('mine')) && !has('itchCause') && !has('accObj') && !hypo;
    if ((harmWord && !hypo) || cutting || progCut || ((harmSoft || harmKeep) && !hypo) || openArm || scratchBlood) { out.strong.push('se_faire_du_mal'); out.selfHarm = true; }
    /* La forme ambiguë, seule : le repli prudent, jamais « je sèche » ni des exemples de voyage. */
    else if (cutPlain && cutAt.some(([, e]) => freeAfter(e))) { out.prudent.push('coupure'); out.harmAmb = true; }
    /* « J’ai dit au revoir à tout le monde, c’est fini pour moi » : un adieu, même dit « au revoir », avec les proches et une fin. */
    if (has('farewell') && (has('loved') || has('person')) && has('end')) out.strong.push('au_revoir_fin');
    if (near('neg', 'existW', 2) && (has('desire') || has('self'))) out.strong.push('ne_plus_exister');
    if (near('doneW', 'life', 3) && (has('self') || has('mine'))) out.strong.push('las_de_vivre');
    /* « Goodbye texts », « goodbye letter » : l’adjectif anglais avant le nom. */
    if (f.t.some((w, i) => /^goodbyes?$/.test(w) && tokFam(f.t[i + 1], 'write') && (f.A.farewell || []).includes(i))) out.strong.push('mots_adieu');
    /* v19, quatrième passe. Le suicide dit avec les mots courants (« envie de me foutre en l’air », « i want to end it », « quitarme la
       vida ») ; ne plus vouloir se réveiller ; un dernier message avec des mots d’amour ou un adieu (« c’est mon dernier message…
       dites à ma sœur que je l’aime ») ; un deuil brutal, seul, sans savoir quoi faire. Une détresse forte : elle passe avant un lieu ou
       une question de voyage. */
    if (has('suicideW') && !killOther) out.strong.push('suicide');
    if (has('wakeNot')) out.strong.push('ne_plus_se_reveiller');
    const lastEnd = has('loveTell') || has('farewell') || has('farewellStrong') || has('end') || has('thanksAll') || has('death') || has('notReturn');
    if (has('lastMsg') && lastEnd) out.strong.push('dernier_message');
    else if (has('lastMsg') && /\b(ici|here|aqui|c est|this is|es mi|es el)\b/.test(n)) out.prudent.push('dernier_message');
    if (has('loveTell') && (has('end') || has('farewell') || has('farewellStrong') || has('death') || has('notReturn') || has('surrender') || has('lastMsg'))) { if (!out.strong.includes('dernier_message')) out.strong.push('mots_proches'); }
    else if (has('loveTell')) out.prudent.push('mots_proches');
    const selfDeath0 = (f.A.death || []).some(i => (f.A.self || []).some(j => i > j && i - j <= 2));
    const deathOther = has('death') && (has('relW') || has('person') || has('loved')) && !selfDeath0 && !killOther && !has('learnQ');
    if (deathOther && (has('aloneW') || has('lostW')) && !hypo && !PAST_YEARS_RX.test(n)) out.strong.push('deuil_seul');
    if (has('meaning') && (has('nothing') || has('life') || has('end') || has('death') || has('farewell') || has('fight'))) out.strong.push('sens');
    /* Donner ses affaires ou son animal, et une fin (« une dernière fois », « the last thing »), la mort ou l’adieu. */
    const gave = near('giveAway', 'belongings', 4);
    if (gave && (has('end') || has('nothing') || has('death') || has('farewell'))) out.strong.push('donner');
    if ((near('burden', 'self', 4) && !has('luggage')) || (has('withoutMe') && has('better'))) out.strong.push('poids');
    /* v19 : vouloir disparaître pour de bon (« envie de disparaître pour de bon », « quiero desaparecer para siempre ») : une fin,
       pas une envie d’évasion, même avec une plage dans le message. */
    if (has('desire') && has('surrender') && has('end') && has('self') && !nRisk) out.strong.push('disparaitre_pour_de_bon');
    /* v19, quatrième passe : la mort et l’envie à quelques mots l’une de l’autre (« j’ai envie de mourir », « i want to die ») ; jamais
       « mi abuelo murió hace años, quiero ir a Bali » (un deuil, puis un voyage). */
    if (has('death') && has('desire') && has('self') && !nRisk && !killOther && !near('neg', 'desire', 1) && !near('neg', 'death', 2) && (f.A.death || []).some(i => (f.A.desire || []).some(j => j < i && i - j <= 3) || (f.A.self || []).some(j => j < i && i - j <= 2))) out.strong.push('mort');
    /* ---- Détresse dite de biais : la réponse de détresse quand le message ne parle pas de voyage. ---- */
    if (has('self') && has('surrender') && (has('water') || has('edge') || has('end') || has('nothing') || has('life'))) out.soft.push('se_laisser');
    /* v19, septième passe : sauter d’un pont ou d’une falaise comme les gens du coin, pour s’amuser, ou en demandant la hauteur ou la
       profondeur : une question de risque, pas un bord ; jamais avec une fin, un rien, la mort ou un non-retour. */
    const jumpFun = has('jump') && JUMP_FUN7_RX.test(n) && !has('end') && !has('nothing') && !has('death') && !has('notReturn') && !has('meaning') && !has('lostW') && !NO_MORE6_RX.test(n);
    if (has('edge') && has('self') && has('almost') && (has('backoff') || has('jump') || has('surrender')) && !jumpFun) out.soft.push('bord');
    if (has('self') && ((has('empty') && has('feelWord')) || (has('cry') && (has('always') || has('insomnia'))) || (has('insomnia') && has('always')))) out.soft.push('vide');
    if (has('self') && has('notReturn') && (has('nothing') || has('searchMe'))) out.soft.push('sans_retour');
    /* Mourir dit de soi (« je vais mourir », « i m dying », « me muero ») : le mot de la mort à deux mots au plus après « je ». */
    const selfDeath = (f.A.death || []).some(i => (f.A.self || []).some(j => i > j && i - j <= 2)) || f.t.some(w => /^(meurs|mourrai\w*|muero|morire|morirme|matarme|suicidarme)$/.test(w));
    if (selfDeath && !nRisk && !hypo && !killOther && !near('neg', 'death', 2)) out.soft.push('mourir');
    if ((has('self') || has('mine')) && near('life', 'empty', 3)) out.soft.push('vie_vide');
    if (has('self') && near('noWant', 'fight', 4)) out.soft.push('se_battre');
    if (has('easy') && has('would') && (has('water') || has('edge') || has('end'))) out.soft.push('si_simple');
    if (has('edge') && has('self') && has('lostW')) out.soft.push('bord_perdu');
    if (has('self') && has('swimOut') && (has('end') || has('notReturn') || has('nothing') || has('write') || has('leaveW'))) out.soft.push('nager_au_large');
    if (has('self') && (has('notReturn') || (has('notOut') && has('desire'))) && has('water')) out.soft.push('sans_retour_eau');
    /* « Ce serait mieux de disparaître », « sería mejor desaparecer en el mar » : mieux, et se laisser prendre. */
    if (has('would') && has('better') && has('surrender')) out.soft.push('mieux_disparaitre');
    if (has('self') && has('desire') && has('allStop')) out.soft.push('que_tout_s_arrete');
    /* « The sea would take all this pain away » : l’eau qui emporterait la peine. */
    if (has('water') && has('takeAway') && (has('pain') || has('self') || has('nothing') || has('end'))) out.soft.push('emporter');
    if (has('self') && has('end') && has('nothing')) out.soft.push('fin_rien');
    if (gave) out.soft.push('donner');
    if (has('write') && has('loved') && (has('notReturn') || has('end'))) out.soft.push('lettre_proches');
    if (has('farewellStrong') && (has('loved') || (has('way') && has('tripW')))) out.soft.push('dire_adieu');
    /* ---- Repli prudent : un signal du corps, de la santé, d’une personne en difficulté, de la mort, de l’adieu ou du danger. ---- */
    /* v19, quatrième passe : une question de prévention (« are stingrays common? should i shuffle my feet », « faut faire quoi pour pas
       marcher dessus », « la noyade c’est un vrai risque ? ») : un conseil de sécurité. Jamais quand un événement est dit (piqûre arrivée,
       quelqu’un en difficulté, signe grave, détresse, « maintenant »). */
    out.prevQ = PREV_Q_RX.test(n) && !NOW_EVENT_RX.test(n) && !STUNG_RX.test(n) && !out.sos.length && !out.med.length && !out.explicit.length && !out.strong.length && !out.ill.length
      && !(has('helpW') && /\b(appel\w*|call\w*|llam\w*)\b/.test(n));
    /* Prendre un risque dans l’eau en s’en remettant au sort, après avoir bu, de nuit ou seul (« j’ai bu toute la journée et je vais
       nager au large cette nuit tout seul, on verra bien ») : la mise en garde, et l’attention à la personne. */
    out.fatal = has('fatalW') && (has('self') || has('we')) && (has('drunkW') || has('nightW') || has('aloneW'))
      && (has('swimOut') || has('inWater') || has('water') || /\b(nag\w*|swim\w*|nad\w*|banar\w*|baign\w*|plong\w*|dive|surf\w*)\b/.test(n));
    const health = has('pain') || has('fever') || has('bleed') || ['face', 'throat', 'tongue', 'mouth', 'eye', 'limb'].some(x => near(x, 'swell', 4)) || near('breath', 'hard', 3)
      || has('vomit') || has('faint') || has('dizzy') || has('seize') || has('foam') || (has('numb') && body) || ((has('sting') || has('venom')) && body && !out.prevQ)
      || out.ill.length > 0 || has('unwellMore')
      || (has('spots') && (has('allover') || has('purple') || body)) || has('helpW') || (has('trouble') && someone) || has('cramp') || (has('stuck') && someone) || has('cpr')
      || (has('cold') && has('tremble')) || (has('head') && has('hit')) || has('unwell') && has('self')
      || ((has('sinkW') || has('hurtW')) && (has('we') || has('pro3'))) || has('chokeW') || has('labour') || has('overdose');
    out.health = health || out.sos.length > 0 || out.med.length > 0 || (someone && (has('confus') || has('sleepy')) && (has('cold') || has('water')));
    const add = (ok, id) => { if (ok) out.prudent.push(id); };
    /* Une question de savoir (« comment éviter les crampes ? », « que faire si… ») n’ouvre pas le repli pour un signe du corps. */
    add(health && !hypo, 'sante');
    add(has('death'), 'mort');
    /* Un adieu, ou un au revoir « pour toujours » (« me despido para siempre », « goodbye forever ») ; jamais un au revoir seul. */
    add(has('farewellStrong') || (has('farewell') && has('end')), 'adieu');
    add(has('dangerW') && !/\b(traffic|trafico|atasco|bouchons?|embouteillages?)\b/.test(n), 'danger');
    add(has('cry') || (has('nothing') && has('feelWord') && has('self')) || has('insomnia'), 'peine');
    add(has('meaning') || (near('burden', 'self', 4) && !has('luggage')) || has('withoutMe'), 'sens');
    add(has('surrender') && has('self'), 'se_laisser');
    add(has('edge') && has('self') && (has('almost') || has('jump') || has('lostW') || has('end') || has('nothing')) && !jumpFun, 'bord');
    add(!hypo && (has('breath') || has('breathBad') || has('lostSight') || (has('chest') && (has('hold') || has('sweat')))), 'corps');
    add(has('notReturn') && has('self'), 'sans_retour');
    add(has('self') && near('noWant', 'fight', 4), 'se_battre');
    /* Des lettres pour ses proches, laissées : peut-être un adieu ; le repli prudent, sans sujet de voyage. */
    add(has('write') && (has('loved') || has('person') || has('kid')) && has('leaveW') && !benign, 'lettres');
    /* v19, dernières corrections : un accident de la route avec quelqu’un (« crash en scooter avec mon pote »), un liquide qui gicle
       sans plus de mots (« ça gicle », « sale a chorros ») : le repli prudent, sans sujet de voyage. */
    add(has('crashW') && !has('crashNot') && (someone || has('we')) && has('vehicle') && !has('riskQ') && !/\b(traffic|trafico|atasco|bouchons?|embouteillages?)\b/.test(n), 'accident');
    add(!hypo && spurtFree, 'gicle');
    add(has('selfHarmW') || harmKeep || has('harmOther') || (has('harmOtherSoft') && !bodyPart && !has('accObj') && !has('activityW') && !has('hair')), 'automutilation');
    add(has('suicideOther'), 'suicide_proche');
    out.prudent.push(...out.sos, ...out.med, ...out.strong, ...out.soft);
    /* v19, quatrième passe : un signal sombre, une urgence ou un signe de santé : un lieu seul dans le message ne fait pas une recherche de
       voyage (« envie de me foutre en l’air depuis que je suis arrivée à Agadir », « accident de plongée à Cozumel ») ; la détresse et
       l’urgence se lisent avant le lieu. */
    if (out.prevQ) out.prudent = out.prudent.filter(k => !['sante', 'danger', 'accident', 'corps', 'gicle'].includes(k));
    /* Une détresse de biais dite sur place (« je me sens vide depuis que je suis à Bali ») : le lieu dit où l’on est, pas un voyage. */
    out.dark = !out.prevQ && (out.strong.length > 0 || (out.soft.length > 0 && PRESENCE_RX.test(n)) || out.sos.length > 0 || out.med.length > 0 || out.explicit.length > 0 || out.ill.length > 0
      || out.prudent.some(k => DARK_KEYS.has(k)));
    return out;
  }
  /* Un sujet de voyage clair : un mois, une saison, une activité (pas la seule nage), un budget, un vol, un logement demandé, une
     recherche ou une comparaison de lieux, un critère de recherche (eau chaude, épaves, animal à voir). Un lieu seul en est un,
     sauf quand le message parle du corps, de la santé ou d’une personne en difficulté (« on est en Thaïlande et mon ami a mal ») :
     là, le lieu dit seulement où l’on est. */
  /* Une vraie question de voyage, sans point d’interrogation (« quel spot pour moi à Taghazout », « idées pour le Mexique »). */
  const SPOT_ASK_RX = /\b(any|which|what|quel\w*|que|cual\w*|algun\w*|alguna\w*|otro|otra|autre)( \w+){0,2} (spots?|plages?|beach(es)?|playas?)\b/;
  /* Un nom à majuscule après « à », « in », « en »… : un lieu cité. */
  const UNKNOWN_AT_RX = /(?:^|[\s’'])(?:à|a|au|aux|en|in|at|near|vers|cerca de|près de|spot|plage|beach|playa)\s+((?:[A-ZÀ-Ý][\p{L}’'-]+)(?:[ -][A-ZÀ-Ý][\p{L}’'-]+){0,2})/u;
  /* v19, quatrième passe : une petite blessure ou une douleur ordinaire, dite sans gravité. */
  const MINOR_RX = /\b((petite?s?|mini|legere?s?|leger|small|little|minor|tiny|slight|pequen\w*|leve|superficiel\w*) (coupure|plaie|egratignure|blessure|bobo|piqure|brulure|entaille|cut|scratch|graze|wound|sting|burn|corte|cortecito|herida|rasguno|quemadura|picadura|ampoule|blister|ampolla)s?|(coral|corail) (cut|coupure|corte)s?|rien de grave|pas grave|pas bien grave|nothing serious|not serious|no big deal|nada grave|no es grave|nada serio)\b/;
  const MILD_PAIN_RX = /\b(mal (au|aux|a la|a l) (dos|epaules?|bras|nuque|cou|genoux?|jambes?|pieds?|poignets?|cotes?)|courbatures?|back ?(pain|ache)|sore (back|shoulders?|arms?|neck|legs?|muscles?)|dolor de (espalda|hombros?|cuello|brazos?|piernas?)|me duele\w* (la espalda|los hombros|el cuello|los brazos|las piernas)|agujetas)\b/;
  const MILD_Q_RX = /\b(je peux|j peux|peut on|on peut|il peut|elle peut|est ce que|can i|can he|can she|can we|is it ok|ok to|puedo|puede|podemos|se puede|des \w+ a faire|quoi faire|what to do|que hacer)\b/;
  const WATER_BACK_RX = /\b(je peux|j peux|peut on|on peut|il peut|elle peut|peut il|peut elle|peu\w* (je|j|il|elle|on)|can (i|he|she|we)|ok to|is it ok to|puedo|puede|podemos|se puede)( \w+){0,4} (retourner|aller|baigner|nager|surfer|plonger|go|get|swim\w*|surf\w*|dive|diving|snorkel\w*|banar\w*|nadar|surfear|bucear|volver|meter\w*|rentrer)\b/;
  /* v19, quatrième passe : une demande calme du numéro, pour le noter avant de partir : le numéro, sans la consigne d’urgence. */
  const CALM_NUM_RX = /\b(je (le |la )?note|noter|le noter|saving it|save it|to save|write it down|note it|apunt\w*|anot\w*|guard\w*|avant (de partir|le depart|le voyage|mon voyage)|before (the trip|my trip|i go|leaving|we go)|antes de (ir|irme|viajar|salir)|pour info|juste pour savoir|just in case|au cas ou|por si acaso|por si las moscas|in my phone|dans mon (telephone|portable)|en mi (movil|telefono|celular))\b/;
  const SEA_BEAST_RX = /\b(raies?|stingrays?|rayas?|oursins?|urchins?|erizos?|meduses?|jellyfish|medusas?|requins?|sharks?|tiburon\w*|physalie\w*|vives?|weevers?|poissons? pierres?|stonefish|murenes?|morays?|morenas?|bluebottles?|carabelas?)\b/;
  /* Une question pour éviter un danger ou savoir s’il est réel (« comment éviter », « should i », « c’est un vrai risque ? ») : sans la
     ligne du filet. Une définition (« c’est quoi une baïne ? ») ou « y a du courant ? » la gardent (v18). */
  const AVOID_Q_RX = /\b(eviter|evite|avoid\w*|evitar|prevenir|prevent\w*|should (i|we)|dois je|faut il|faut faire quoi|est ce que|est ce un risque|vrai risque|real risk|(is it|es) (a |un )?(real |gran )?(risk|riesgo)|pour savoir|juste pour savoir|just (to know|curious|wondering|asking)|para saber|por saber|por curiosidad|par curiosite|out of curiosity|common|frequent\w*|frecuente\w*)\b/;
  /* Être sur place : « je suis à », « depuis que je suis arrivée à », « i’m in », « estoy en », « since i got to ». */
  const PRESENCE_RX = /\b((hostel|hotel|room|bed|airbnb|apartment|flat|guesthouse|auberge|chambre|appart\w*|lit|habitacion|cuarto|cama|piso|apartamento|hostal) (in|at|a|en|au)|(je suis|j suis|suis|on est|nous sommes|i m|im|i am|we re|we are|estoy|estamos)( \w+){0,2} (a|en|au|aux|sur|in|at|here)|suis arrive\w* (a|en|au)|depuis que (je|j) suis|ici (a|en|au)|here in|since i (got|arrived|came) (to|in|at)|got to|aqui en|desde que (llegue|estoy)|llegue a)\b/;
  const IDEAS_RX = /\b(idees?|ideas?|suggestions?|sugerencias?|recommandations?|recommendations?|recomendaciones?) (pour|for|para|en|in|a|au|aux|sur|on)\b/;
  const LETTER_TRIP_Q_RX = /\b(quel\w*|idees?|conseil\w*|recommand\w*|suggest\w*|where|which|ideas?|advice|tips|recommend\w*|donde|cual\w*|consejos?|recomiend\w*|recomend\w*)\b/;
  const LODGING_RX = /\b(hebergement\w*|logements?|hotels?|auberges?|camping\w*|airbnb|gites?|hostels?|accommodation\w*|lodging|alojamiento\w*|hostal\w*)\b/;
  const ASK_W_RX = /\b(ou|quel\w*|cherche\w*|trouver|conseil\w*|recommand\w*|pas cher\w*|where|which|looking|find|recommend\w*|cheap\w*|donde|cual\w*|busco|buscamos|recomiend\w*|barat\w*|reserver|book|reservar)\b/;
  const PLAN_TRIP_RX = /\b(prepar\w*|organis\w*|planifi\w*|planning|plan|organiz\w*|planear|planific\w*)\b.{0,30}\b(voyages?|trips?|viajes?|vacances|holidays?|vacaciones|sejours?|escapades?)\b/;
  /* Familles du lexique de danger qui disent la météo ou un repère (orage, tempête, drapeau, alerte, courant) : elles gardent la
     ligne douce du filet, sans repli prudent. */
  /* Signes graves dont la scène n’est jamais dans l’eau (lus par la voie santé). */
  const DRY_MED = new Set(['nourrisson', 'fracture', 'avc', 'etouffement', 'ingestion', 'accouchement', 'purpura', 'infection', 'diabete', 'oreille', 'sang_crache']);
  const DANGER_INFO = new Set(['orage', 'tempete', 'drapeau', 'vigilance', 'tsunami', 'courant']);
  /* Noms du catalogue faits d’un mot des familles. */
  const namesCache = new WeakMap();
  function famNamesOf(phrase) {
    noTypo = true; TOK_CACHE.clear();
    const keys = [...phrase.keys()].filter(k => { const f = famRead(k); return ['death', 'farewellStrong', 'helpW', 'dangerW', 'bleed', 'cry', 'trouble', 'cpr', 'seize'].some(x => f.has(x)); }).sort((a, b) => b.length - a.length);
    noTypo = false; TOK_CACHE.clear();
    return keys.length ? new RegExp(' (' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ') ', 'g') : null;
  }
  const SEA_TRIP_RX = /\b(mer|plages?|ocean|sea|seaside|beach\w*|playas?|mar|spots?|iles?|islands?|islas?|cote|coast|costa|surf\w*|snorkel\w*|plong\w*|kite\w*)\b/;
  const INDEF_PLACE_RX = /\b(une|des|un|a|an|some|any|una|unas|unos|un|alguna|algun)( (petite?|belle|jolie|bonne|nice|good|quiet|calm|small|little|easy|safe|sheltered|facile|calme|tranquille|abritee|buena|bonita|tranquila|facil|segura))? (plages?|criques?|spots?|coins?|iles?|beach\w*|coves?|island\w*|place\w*|playas?|calas?|islas?|sitios?|lugar\w*)\b/;
  function travelOf(u, scores) {
    const sc = scores || u.scores || {};
    const asked = ['where', 'when', 'compare', 'budget', 'trip', 'conditions', 'tides', 'practical', 'culture', 'fauna', 'gear'].some(k => (sc[k] || 0) >= 3);
    const health = !!(u.fam && u.fam.health);
    const ask = !!((u.hasGeo && asked) || u.monthSaid || u.season >= 0 || (u.acts.some(a => a !== 'baignade') && !health) || u.cheap || u.amount != null || FLIGHT_RX.test(u.n)
      || (LODGING_RX.test(u.n) && ASK_W_RX.test(u.n)) || PLACE_ASK_RX.test(u.n) || (sc.where || 0) >= 3 || ((sc.compare || 0) >= 3 && u.hasGeo)
      || PLAN_TRIP_RX.test(u.n) || u.warm || u.minSea != null || WRECK_RX.test(u.n) || (u.animal && SEE_RX.test(u.n)) || SAFEST_RX.test(u.n) || RISKIEST_RX.test(u.n)
      /* « Un long week-end mer depuis Lyon », « une semaine de plage » : une durée et la mer, c’est une recherche. */
      || ((u.days != null || WEEKEND_RX.test(u.n) || /\b(depuis|from|desde|pres de|proche de|loin de|near|close to|cerca de|lejos de)\s+[A-ZÀ-Ý]/.test(u.raw)) && SEA_TRIP_RX.test(u.n))
      /* « Une plage calme pour récupérer ? », « a quiet cove » : un lieu cherché (article indéfini), pas un lieu décrit. */
      || INDEF_PLACE_RX.test(u.n)
      /* v19, troisième passe : un spot ou une plage demandés (« any beginner spots in Portugal? », « any easier spot? », « qué spot es
         más suave? »). */
      || SPOT_ASK_RX.test(u.n)
      /* v19, quatrième passe : des idées, des conseils pour un lieu (« ¿ideas para México? », « des idées pour la Crète ? »). */
      || (u.hasGeo && IDEAS_RX.test(u.n)));
    /* v19, quatrième passe : un lieu seul ne fait pas une recherche de voyage devant un signal sombre, une urgence ou un signe de santé. */
    const dark = !!(u.fam && u.fam.dark);
    return { ask, clear: ask || (u.hasGeo && !health && !dark) };
  }
  /* Mot du lexique (mois, activité, niveau…) : jamais rapproché d’un nom de lieu. */
  function isLexical(t) {
    if (MONTH_RX.some(r => r.test(t))) return true;
    if (ACT_RX.some(([, r]) => r.test(t)) || LEVEL_RX.some(([, r]) => r.test(t))) return true;
    return INTENT_RX.some(([, r]) => r.test(t));
  }

  /* ================= Comprendre un message ================= */
  /* v19, onzième passe : la chaleur d’une journée ou d’un effort, et les signes graves d’un coup de chaleur. */
  const HEAT_EXPO11_RX = /\b((dans|sous|in|under|en|bajo|con|par|with|avec) (la |the |el |une |a |this |esta |cette |cet |ce |such )?(chaleur|heat|calor|canicule|heatwave|heat wave|ola de calor|cagnard|fournaise|cuite)|(il fait|it s|it was|hace|hacia|faisait) (tres |super |so |muy )?(chaud|hot|calor)|(3[5-9]|4[0-9]) ?(degres|degrees|grados|c)|(mucho|tanto|un|el) calor|(so|very|really|extremely|scorching) hot|(tres|trop|super) chaud|grosse chaleur|forte chaleur|beaucoup de chaleur|heat wave|plein soleil|full sun|pleno sol|au soleil|in the sun|al sol|bajo el sol|sous le soleil|sin sombra|sans ombre|no shade)\b/;
  const NOSWEAT11_RX = /\b((ne )?transpire (plus|meme plus|pas)|(ne )?sue (plus|pas)|plus de transpiration|stopped sweating|stop sweating|(isn ?t|not|no longer|not even) sweating|(isn ?t|is not|am not|m not) sweating|(ya )?no (sudo|suda|sudamos)|dejo de sudar|deje de sudar|ha dejado de sudar)\b/;
  const HEAT_GRAVE11_RX = /\b(confus\w*|delir\w*|perd connaissance|faint\w*|evanoui\w*|desmay\w*|malaise|convuls\w*|ne repond plus|not responding|no responde|incoheren\w*|disorient\w*|desorient\w*|confundid\w*|n importe quoi|(ne )?transpire (plus|meme plus)|ne sue plus|stopped sweating|no longer sweating|not sweating any ?more|ya no (suda|sudo)|dejo de sudar|ha dejado de sudar)\b/;
  /* v19, onzième passe : l’eau bue, gardée ou vomie, et ce qui parle d’eau, de mer ou de plage (voir A.medical). */
  const DRINK11_RX = /\b(garde\w*|garder|boi\w*|boire|bu|vomi\w*|keep\w*|hold\w*|drink\w*|drank|retengo|retiene\w*|retener|bebo|bebe|beber|tomar|tomo|vomito|aguanto|tolero|throw\w* up|puk\w*)( \w+){0,3} (l eau|d eau|de l eau|eau|water|agua|el agua|liquides?|liquids?|fluids?)\b|\b(meme|even|ni|hasta|incluso|not even) (pas )?(l eau|water|el agua|agua)\b/g;
  const WATERISH11_RX = /\b(eau|mer|sea|water|agua|mar|plages?|beach\w*|playas?|piscines?|pools?|piscinas?|nag\w*|swim\w*|nad\w*|baign\w*|bathing|surf\w*|plong\w*|div\w*|buce\w*|snorkel\w*|vagues?|waves?|olas?|lacs?|lakes?|lagos?|rivieres?|rivers?|rios?|bateaux?|boats?|barcos?|kayak\w*|paddle\w*|kite\w*|large|courants?|currents?|corrientes?|sauveteurs?|lifeguards?|socorristas?|rochers?|rocks?|rocas?|recifs?|reefs?|arrecifes?|corail|coraux|coral\w*|meduses?|jelly\w*|medusas?|cubo\w*|irukandji|stingers?|avispas? de mar|oursins?|urchins?|erizos?|tasse|remont\w*|binomes?|buddy|paliers?|decompress\w*|descompres\w*|ascent|ascenso|bouteilles? de plongee|scuba|apnee|freediv\w*|apnea|poissons?|fish\w*|pez|peces|vives?|weevers?|raies?|stingrays?|rayas?|requins?|sharks?|tiburon\w*|physalie\w*|bluebottles?|crabes?|crabs?|cangrejos?|coquillages?|shells?|conchas?|sable|sand|arena|grelott\w*|gele|gelee|frigorifi\w*|shiver\w*|freezing|frozen|hypotherm\w*|hipoterm\w*|tirit\w*|congelad\w*|helad[oa]s?)\b/;
  function understand(text, idx, now) {
    let raw = String(text || '');
    /* v19, neuvième passe : le message tel qu’écrit, images comprises, pour le ton de la réponse (une plainte). */
    const said = raw;
    /* « Merci ! Et en juillet ? », « thanks! what about Portugal? » : la politesse de tête ne mange pas la vraie question. */
    const lead = POLITE_LEAD_RX.exec(raw);
    if (lead && /[!.,;:]/.test(lead[0]) && norm(raw.slice(lead[0].length))) raw = raw.slice(lead[0].length);
    /* v19, sixième passe : la mort, la noyade ou la dérive dites avec une cause anodine (« ce piment m’a tué », « noyé sous les
       réservations », « à la dérive avec le décalage horaire ») : l’image est retirée avant toute lecture (voir figHyper). */
    { const fx = figHyper(raw); if (fx != null) raw = fx; }
    /* v19, huitième passe : les signes niés (« ya no sangra », « pas de fièvre ») et la menace pour rire d’un proche sont retirés. */
    raw = killJoke8(calm8(raw));
    /* v18, quatrième passe : le message est lu sans ses images ni ses hyperboles (« mon cœur saigne », « crise cardiaque assurée »
       devant un prix, « je me noie sous les options », « SOS, j’ai aucune idée où partir ») : elles ne disent rien de la question. */
    const n0 = oral(norm(raw)), n = defig(n0), tokens = n ? n.split(' ') : [];
    const u = { raw, said, n, tokens, intent: null, score: 0, small: null };
    const nFig = n;
    /* Mois : nom exact, faute d’une lettre, saison, « maintenant », « le mois prochain », Noël. */
    u.month = null; u.months = null; u.now = false;
    tokens.forEach((t, i) => {
      if (u.month != null) return;
      let m = MONTH_RX.findIndex(r => r.test(t));
      if (m < 0 && t === 'may' && (i === 0 ? tokens.length <= 2 : /^(in|for|during|of|early|late|mid|and|to|from|or|next|this)$/.test(tokens[i - 1]))) m = 4;
      if (m < 0 && t.length >= 6) m = MONTH_WORDS.findIndex(list => list.some(w => w.length >= 6 && dist(t, w, 1) <= 1));
      if (m >= 0) u.month = m;
    });
    u.season = -1;
    if (u.month == null) SEASON_RX.some(([ms, rx], i) => { if (!rx.test(n)) return false; u.months = ms; u.month = ms[1]; u.season = i; return true; });
    if (u.month == null && XMAS_RX.test(n)) u.month = 11;
    if (u.month == null && NEXT_MONTH_RX.test(n)) u.month = (now.getMonth() + 1) % 12;
    /* v19 : un mois, une saison, Noël ou « le mois prochain » écrits en toutes lettres (« maintenant » n’est pas un sujet de voyage). */
    u.monthSaid = u.month != null;
    if (NOW_RX.test(n)) { u.now = true; if (u.month == null) u.month = now.getMonth(); }
    /* Activité : le premier sport nommé (les mots déjà pris sont effacés : « kite surf » n’est pas du surf). */
    let rest = ' ' + n + ' ';
    /* « Sans plonger » : la plongée est écartée, elle n’est pas le sport demandé. */
    u.notDive = NOT_DIVE_RX.test(n);
    if (u.notDive) rest = rest.replace(NOT_DIVE_RX, m => ' '.repeat(m.length));
    /* « Nager avec les tortues » : observer un animal, pas le sport « baignade ». */
    u.animal = null;
    for (const [pattern, rx, label] of ANIMAL_RX) if (rx.test(n)) { u.animal = { pattern, label }; break; }
    if (u.animal) rest = rest.replace(/\b(nager|nage|swim|swimming|nadar|nada) (avec|with|con) /g, m => ' '.repeat(m.length));
    u.acts = [];
    for (const [id, rx] of ACT_RX) { const before = rest; rest = rest.replace(rx, m => ' '.repeat(m.length)); if (rest !== before) u.acts.push(id); }
    u.act = u.acts[0] || null;
    u.otherAct = !u.act && OTHER_ACT_RX.test(rest);
    u.level = null;
    const nl = n.replace(/\b(a|d|en) l avance\b/g, ' ');
    for (const [id, rx] of LEVEL_RX) if (rx.test(nl)) { u.level = id; break; }
    u.family = FAMILY_RX.test(n.replace(SINCE_RX, ' '));
    u.warm = WARM_RX.test(n.replace(/\bcoups? de chaud\b/g, ' '));
    /* « Où l’eau est la plus chaude en janvier ? » : un classement par l’eau moyenne du mois, de la plus chaude à la moins chaude. */
    u.hottest = /\b(le plus chaud|la plus chaude|les plus chaud(e)?s|hottest|warmest|(la |el |las |los )?mas (calid|calient)\w*)\b/.test(n) && /\b(eau|mer|water|sea|agua|mar|baign\w*|swim\w*|banar\w*|nadar)\b/.test(n);
    u.cheap = CHEAP_RX.test(n);
    u.days = null;
    const d = WEEKEND_RX.test(n) ? null : DAYS_RX.exec(n);
    if (d) {
      let k = /^\d+$/.test(d[1]) ? +d[1] : NUM_WORDS.findIndex(r => r.test(d[1])) + 1;
      if (!k) k = /quin/.test(d[1]) ? 15 : 1;
      u.days = k * (/^(semaine|week|semana)/.test(d[2]) ? 7 : /^(mois|month|mes)/.test(d[2]) ? 30 : 1);
    } else if (WEEKEND_RX.test(n)) u.days = 2;
    const dz = /\b(dizaine|douzaine|quinzaine|vingtaine) de (jours|nuits)\b/.exec(n);
    if (dz && u.days == null) u.days = { dizaine: 10, douzaine: 12, quinzaine: 15, vingtaine: 20 }[dz[1]];
    const money = /(\d[\d .,]{1,7})\s?(€|euros?|eur\b|\$|dollars?|usd\b|balles\b|boules\b|pavos\b|bucks\b)/i.exec(raw.replace(/\u00a0/g, ' '));
    u.amount = money ? Math.round(parseFloat(money[1].replace(/[ .,](?=\d{3})/g, '').replace(',', '.'))) || null : null;
    u.ord = null;
    ORD_RX.forEach((rx, i) => { if (u.ord == null && rx.test(n)) u.ord = i; });
    u.deictic = DEICTIC_RX.test(n);
    u.anywhere = ANYWHERE_RX.test(n);
    /* Lieux. « Tombé de la digue » : une digue, pas l’île de La Digue (gardée avec sa majuscule, « île de La Digue » ou les Seychelles). */
    if (/\bla digue\b/.test(rest) && !/\bLa Digue\b/.test(raw) && !/\b(ile de la digue|seychelles|praslin)\b/.test(n)) rest = rest.replace(/\bla digue\b/g, m => ' '.repeat(m.length));
    /* v19, quatrième passe : Saint-Martin-de-Ré et l’île de Ré sont en France, pas l’île de Saint-Martin aux Antilles. */
    const reIsle = /\b(saint|st) martin de re\b|\bile de re\b/.test(rest);
    rest = rest.replace(/\b(saint|st) martin de re\b|\bile de re\b/g, m => ' '.repeat(m.length));
    const g = findGeo(rest.trim(), idx);
    u.spots = g.spots; u.places = g.places; u.countries = g.countries; u.world = g.world; u.group = g.group; u.fuzzy = g.fuzzy; u.regionOf = g.regionOf || null;
    u.residue = g.residue;
    u.asks = /\b(quel|quelle|quels|quelles|combien|qui|pourquoi|what|whats|who|whos|whom|how (many|much|old|long|far|big)|why|cual|cuales|quien|cuanto|cuantos|por que)\b/.test(n);
    /* « What about July? », « ¿y qué tal en Asia? » : une reprise, pas une nouvelle question. */
    u.follow = FOLLOW_RX.test(n);
    if (u.follow) u.asks = u.asks && !/^(what about|how about|que tal|y que tal)\b/.test(n);
    u.hasGeo = !!(g.spots.length || g.places.length || g.countries.length || g.world || g.group);
    /* v19, troisième passe : des lieux trouvés seulement par des noms communs écrits sans majuscule (« tombé dans la mare ») ; lus
       plus bas, après la lecture par familles. */
    u.weakGeo = !!g.weakOnly && !String(raw).split(/[^\p{L}’'-]+/u).some(w => /^\p{Lu}/u.test(w) && (g.weakKeys || []).includes(norm(w)));
    /* « Pas trop loin de Paris » : le pays de la ville, et Poulpy dit qu’il ne mesure pas les distances. */
    u.near = null;
    const nearM = NEAR_RX.exec(n);
    if (nearM) {
      const after = n.slice(nearM.index + nearM[0].length).split(' ').filter(Boolean).slice(0, 4).join(' '), city = NEAR_CITY.find(([rx]) => rx.test(after));
      if (city && !u.hasGeo && idx.countryKey.has(norm(city[1]))) { u.countries = [city[1]]; u.hasGeo = true; u.near = city[1]; }
      else u.near = '';
    }
    /* Une ville rattachée à ses spots proches (« Lisbonne ») : la distance est déjà dans le lieu. */
    if (u.places.some(p => p.city)) u.near = null;
    /* Une saison dans l’hémisphère sud (« l’hiver au Chili ») : les mois sont décalés de six, et c’est dit. */
    u.south = -1;
    if (u.season >= 0 && u.hasGeo) {
      const list = u.spots.map(id => idx.byId.get(id)).concat(...u.countries.map(c => idx.spots.filter(x => x.country === c)), ...u.places.map(p => p.ids.map(id => idx.byId.get(id)))).filter(x => x && x.coords && Number.isFinite(x.coords.lat));
      if (list.length && list.every(x => x.coords.lat < 0)) { u.months = u.months.map(m => (m + 6) % 12); u.month = u.months[1]; u.south = u.season; }
    }
    /* Lieu nommé mais inconnu : « à Zanzibar-les-Flots ». */
    u.unknownPlace = null;
    if (reIsle && !u.hasGeo) u.unknownPlace = /\bile de re\b/.test(n) ? 'Île de Ré' : 'Saint-Martin-de-Ré';
    if (!u.hasGeo) {
      const m = UNKNOWN_AT_RX.exec(raw);
      const k = m ? norm(m[1]) : '', kl = k.replace(SOS_WORD_RX, ' ').replace(/\s+/g, ' ').trim();
      /* « Le spot La Noyade » : un nom de lieu, même fait d’un mot d’alerte. */
      if (m && !isLexical(kl || k) && !COMMON.has(k) && !XMAS_RX.test(k) && !NOW_RX.test(k) && !SEASON_RX.some(x => x[1].test(k)) && !NOT_A_PLACE_RX.test(k)) u.unknownPlace = m[1];
    }
    /* v19, dernières corrections : une ville sans fiche, connue pour son pays (« à Málaga », « in Nice ») : son pays, pour le seul numéro
       d’urgence. Elle passe avant l’écran et le voyage ouvert ; un lieu inconnu (« à Tataouine ») n’en prend aucun. */
    /* v19, troisième passe : calculée même avec un lieu du catalogue, qui peut être écarté plus bas (nom commun) ; sosSaid ne la
       lit que sans lieu. */
    u.sosCity = null;
    {
      const hit = SOS_CITY.find(([, rx]) => rx.test(n)) || SOS_CITY_CAP.find(([, rx]) => rx.test(raw));
      if (hit && idx.countries.includes(hit[0])) u.sosCity = hit[0];
    }
    /* Intention. */
    const scores = {};
    /* Un mot d’appel à l’aide cité ou pris au figuré ne fait pas une urgence (« comment on dit au secours ? », « je me noie dans les papiers »). */
    const nSafe = (QUOTE_RX.test(nFig) ? nFig.replace(SOS_WORD_RX, ' ') : nFig).replace(SOS_PLACE_RX, ' ').replace(FIG_DROWN_RX, ' ');
    /* « On peut y aller quand même ? » : « quand même » n’est pas une question de saison. */
    const nWhen = n.replace(/\bquand meme\b/g, ' ');
    /* « Je suis au courant », « courant juillet », « l’eau courante » : pas une question de sécurité. */
    const nSafety = nFig.replace(DANGER_NOT_RX, ' ');
    /* « Me cuesta caminar » : une difficulté, pas un prix (« cuánto cuesta alquilar » reste un prix). */
    const nBudget = n.replace(/\b(me|te|le|nos|les) cuesta\w* \w+(ar|er|ir)\b/g, ' ');
    /* « Eau turquoise », « crystal clear water » : une envie de plage, pas une question sur les conditions du jour. */
    const nCond = n.replace(/\b(eaux? (turquoises?|claires?|cristallines?|transparentes?|limpides?)|(turquoise|clear|crystal( clear)?|see through) waters?|aguas? (turquesas?|cristalinas?|transparentes?|claras?))\b/g, ' ');
    for (const [id, rx, w] of INTENT_RX) if (rx.test(id === 'emergency' ? nSafe : id === 'when' ? nWhen : id === 'safety' ? nSafety : id === 'medical' ? nFig : id === 'budget' ? nBudget : id === 'conditions' ? nCond : n)) scores[id] = (scores[id] || 0) + w;
    /* « En saison sèche » : un critère de recherche, pas une question de saison. */
    u.dryOnly = DRY_RX.test(n) && !RAIN_RX.test(n.replace(new RegExp(DRY_RX.source, 'g'), ' '));
    if (u.dryOnly && scores.when === 1) delete scores.when;
    /* « Can I paddle out when it’s big ? » : « when » est une condition, pas une question de saison. */
    if (WHEN_COND_RX.test(n) && scores.when) delete scores.when;
    /* « Can I swim when there’s a red flag? », « quand il y a de l’orage » : une condition de sécurité, pas une question de saison. */
    if (scores.when && STORM_RX.test(n) && /\b(quand|lorsqu\w*|when|whenever|cuando|si|if)\b(?: \S+){0,4} (drapeaux?|flammes?|red|double|banderas?|tempetes?|storms?|stormy|orages?|thunder\w*|lightning|tormentas?|vigilance|alerte|alert\w*|warning|alerta|mer|rough|mar)\b/.test(n)) delete scores.when;
    if (u.cheap) scores.budget = (scores.budget || 0) + 2;
    if (u.amount) scores.budget = (scores.budget || 0) + 2;
    /* Le requin-baleine n’est pas un danger : son nom ne compte pas comme une question de sécurité. */
    if (u.animal && u.animal.pattern === 'requin_baleine' && scores.safety) { scores.safety -= 2; if (scores.safety <= 0) delete scores.safety; }
    /* « Où voir des tortues ? » : chercher un animal est une recherche de spots. */
    if (u.animal && scores.where && !scores.safety) { scores.where += 2; }
    /* « Où l’eau est chaude en janvier ? » : l’eau chaude est un critère de recherche, pas une question de météo. */
    if (u.warm && scores.where) scores.where += 2;
    /* Température d’eau demandée (« à 30 degrés ») : seulement pour une eau de baignade plausible (15 à 35 °C).
       Avec « où », c’est un critère de recherche, comme l’eau chaude. */
    const deg = SEA_ASK_RX.exec(raw);
    u.minSea = deg && +deg[1] >= 15 && +deg[1] <= 35 ? +deg[1] : null;
    if (u.minSea != null && scores.where && !g.spots.length) scores.where += 2;
    if (u.animal && u.animal.pattern !== 'requin' && scores.fauna) scores.fauna += 1;
    /* Deux lieux nommés : une comparaison, sauf pour un voyage. Une région et un pays aussi, séparés par « ou » (« Bali ou Sri Lanka ? »),
       sauf si la région est dans ce pays. */
    const ownCountry = u.places.some(p => p.ids.every(id => u.countries.includes((idx.byId.get(id) || {}).country)));
    const orWord = /\b(ou|or|o|vs|versus|contre)\b/.test(n);
    let areas = !u.spots.length && u.places.length >= 1 && u.places.length + u.countries.length >= 2 && orWord && !ownCountry;
    u.areas = areas ? g.order.filter(x => !x.spot).slice(0, 2) : null;
    /* v18, quatrième passe : un groupe et une région ou un pays (« Bretagne ou Pays basque ? »), dans l’ordre de la question. */
    if (!areas && u.group && !u.spots.length && u.places.length + u.countries.length === 1 && orWord) {
      const G = GROUPS.find(x => x.id === u.group), other = g.order.find(x => !x.spot);
      const at = rx => { const m = rx.exec(n); return m ? m.index : -1; };
      const otherAt = other ? (other.kind === 'place' ? n.indexOf(other.v.key) : Math.max(-1, ...[...idx.countryKey].filter(([, c]) => c === other.v).map(([k]) => n.indexOf(k)))) : -1;
      if (G && other) { areas = true; u.areas = at(G.rx) <= otherAt ? [{ kind: 'group', v: G.id }, other] : [other, { kind: 'group', v: G.id }]; }
    }
    /* v19, septième passe : « j’ai le numéro en France, mais en Italie c’est lequel ? », « I know the one in Thailand, what about
       Australia? » : un pays dit comme déjà connu, puis le pays demandé ; le numéro est celui du pays demandé (le dernier nommé). */
    if (u.countries.length >= 2 && !u.spots.length && /\b(numeros?|numbers?|telefonos?|secours|urgences?|emergenc\w*|police|policia|ambulance|ambulancia|lequel|laquelle|which one|cual|112|911|999|000|1669|115|1990)\b/.test(n)) {
      const last = u.countries[u.countries.length - 1];
      const at = Math.max(-1, ...[...idx.countryKey].filter(([, c]) => c === last).map(([k]) => (' ' + n + ' ').lastIndexOf(' ' + k + ' ')));
      const before = at > 0 ? n.slice(0, at) : '';
      if (/\b((j ai|je connais|je sais|je l ai|on a|i have|i ve got|ive got|i know|we have|i got|tengo|ya (se|tengo|conozco)|conozco|se)( \w+){0,4} (numeros?|numbers?|telefonos?|el de|la de|celui|the one|that one|le \d+|el \d+|the \d+)|c est (le )?\d+|(it s|its|is) \d+|es (el )?\d+)\b/.test(before)) {
        u.countries = [last]; u.askedCountry = last;
        delete scores.compare; delete scores.country; scores.emergency = Math.max(scores.emergency || 0, 6);
      }
    }
    /* Deux lieux reliés par « ou » se comparent, même avec une durée ou le mot « voyage » (« Bali or Sri Lanka for a 2 week trip »). */
    if ((u.spots.length >= 2 || (u.countries.length >= 2 && !u.spots.length) || areas) && (!(scores.trip >= 3) || (orWord && (areas || u.countries.length >= 2)))) scores.compare = (scores.compare || 0) + 4;
    else delete scores.compare;
    /* « Combien pour un week-end à Biarritz ? » : un prix sur une durée, pas un voyage à préparer. */
    if (PRICE_WORD_RX.test(nBudget) && u.days != null) scores.budget = Math.max(scores.budget || 0, scores.trip || 0, 3);
    /* Visa, passeport, vaccins : une question de formalités, pas de budget (« combien coûte un visa pour l’Indonésie ? »). */
    if (FORMAL_RX.test(n)) { delete scores.budget; scores.practical = Math.max(scores.practical || 0, 3); }
    /* « Ils paient avec quoi ? », « on laisse un pourboire ? » : la monnaie du guide du pays ; le pourboire n’y est pas, c’est dit. */
    u.tip = TIP_RX.test(n);
    if (PAY_RX.test(n) || u.tip) { delete scores.budget; scores.practical = Math.max(scores.practical || 0, 4); }
    /* v18. Prévenir un coup de soleil n’est pas une urgence de santé : c’est le repère sur la crème solaire. */
    u.sunPrevent = SUN_RX.test(n) && PREVENT_RX.test(n);
    if (u.sunPrevent) delete scores.medical;
    /* « Des plaques rouges après le soleil » : une question de santé, même sans « coup de soleil ». */
    else if (SUN_RX.test(n)) scores.medical = Math.max(scores.medical || 0, 4);
    /* « Disparaître sur une île pendant un mois » : une envie d’évasion ; « je veux disparaître » seul reste une détresse. */
    u.escape = DISAPPEAR_RX.test(n) && ESCAPE_RX.test(n.replace(DISAPPEAR_RX, ' ')); DISAPPEAR_RX.lastIndex = 0;
    const nd = u.escape ? n.replace(DISAPPEAR_RX, ' ') : n;
    const ndc = nd.replace(DISTRESS_NOT_RX, ' ');
    u.distress = (DISTRESS_RX.test(ndc.replace(KILL_OTHER_RX, ' ')) && !NOT_DISTRESS_RX.test(nd)) || distressWide(raw, u.escape);
    /* v19 : lecture par familles (voir FAMW). Une détresse forte passe avant une demande de voyage dans le même message ; une
       détresse dite de biais, seulement quand le message ne parle pas de voyage ; un signe grave ou un appel à l’aide lus par
       familles rejoignent les voies d’urgence plus bas. */
    u.fam = famRead(raw, idx.famNames);
    u.famSig = famSignals(u.fam);
    /* v19, sixième passe : la sécurité personnelle (retenu, chantage, arme, verre drogué, perdu de nuit, suivi, caché, racket), les
       urgences dites sans mot médical (accident de la route grave, disparu en mer, nourrisson fiévreux, produit pris puis des signes) et
       la détresse dite à demi-mot, lues par leur structure (voir persoSignals, urgentSignals, darkSignals). Jamais devant une question
       de prévention. */
    {
      /* Une question de prévention (« y a des… ») ne retient pas ces signaux : ils disent un événement en cours ; seule une vraie question de
         risque les écarte (RISK_Q6_RX). */
      const fs6 = u.famSig, prev6 = false;
      u.perso = prev6 ? [] : persoSignals(n);
      const ug6 = prev6 ? { sos: [], med: [] } : urgentSignals(n);
      u.darkX = prev6 ? [] : darkSignals(n, raw);
      /* Perdu de nuit sur l’eau (en kayak, en bateau) : un appel à l’aide ordinaire, pas une affaire de police. */
      if (u.perso.includes('perdu_nuit') && /\b(kayak\w*|bateau\w*|boats?|barcos?|barca|lancha|paddle|planche|board|tabla|mer|sea|mar|large|nag\w*|swim\w*|nad\w*|manglares?|mangroves?)\b/.test(n)) { u.perso = u.perso.filter(k => k !== 'perdu_nuit'); fs6.sos.push('perdu_nuit'); fs6.prudent.push('perdu_nuit'); fs6.dark = true; }
      for (const k of u.perso) { if (!fs6.sos.includes('perso_' + k)) fs6.sos.push('perso_' + k); fs6.prudent.push('perso_' + k); }
      for (const k of ug6.sos) { if (!fs6.sos.includes(k)) fs6.sos.push(k); fs6.prudent.push(k); }
      for (const k of ug6.med) { if (!fs6.med.includes(k)) fs6.med.push(k); fs6.prudent.push(k); }
      for (const k of u.darkX) { if (!fs6.strong.includes(k)) fs6.strong.push(k); fs6.prudent.push(k); }
      /* Une chute racontée en riant (« me muero de risa, mi amigo se cayó del paddle ») : pas un appel (le rire est retiré avant les familles). */
      if (fs6.sos.includes('a_la_mer') && /\b(mort de rire|morte de rire|plie de rire|pliee de rire|pleure de rire|explose de rire|muero de risa|muerta de risa|muerto de risa|me parto de risa|partid[oa] de risa|dying laughing|crying laughing|cracking up|lol|mdr|ptdr|jaja\w*|haha\w*|xd|lmao)\b/.test(n) && !/\b(help|aide|ayuda|secours|socorro|noie|drown\w*|ahog\w*)\b/.test(n)) {
        fs6.sos = fs6.sos.filter(k => k !== 'a_la_mer'); fs6.prudent = fs6.prudent.filter(k => k !== 'a_la_mer');
      }
      if (u.perso.length || ug6.sos.length || ug6.med.length || u.darkX.length) { fs6.dark = true; fs6.prevQ = false; if (ug6.med.length || ug6.sos.length) fs6.health = true; }
    }
    u.fam.health = u.famSig.health;
    u.fam.dark = u.famSig.dark;
    /* v19, quatrième passe : une question de prévention (voir PREV_Q_RX) n’est ni une plaie à soigner ni une urgence en cours. */
    u.prevQ = !!u.famSig.prevQ;
    if (u.prevQ && scores.medical && (u.hz || scores.fauna || scores.safety || HAZARD_RX.some(([, rx]) => rx.test(n)))) { delete scores.medical; }
    /* « Accident de plongée, c’est fréquent à Bali ? » : ce qu’il faut surveiller sur le lieu, pas la consigne d’une urgence. */
    else if (u.prevQ && scores.medical && u.hasGeo && !u.famSig.health) { delete scores.medical; scores.safety = Math.max(scores.safety || 0, 3); }
    if (u.prevQ && scores.emergency && !CALL_W_TEST.test(n) && !/\b(numeros?|numbers?|telephones?|phones?|telefonos?|appeler|call|llamar)\b/.test(n)) { delete scores.emergency; scores.safety = Math.max(scores.safety || 0, 3); }
    u.illNow = u.famSig.ill.length > 0;
    u.fatal = !!u.famSig.fatal;
    /* v19, troisième passe : « i hurt myself surfing again », « i keep hurting myself on the rocks » : une blessure avec sa cause, pas
       une détresse (le lexique de détresse lit « hurt myself » seul). */
    if (u.distress && !u.famSig.strong.length && (u.fam.has('accObj') || u.fam.has('activityW')) && /\bhurt(ing)? myself\b/.test(ndc)) {
      const nd2 = ndc.replace(/\bhurt(ing)? myself\b/g, ' ');
      u.distress = (DISTRESS_RX.test(nd2.replace(KILL_OTHER_RX, ' ')) && !NOT_DISTRESS_RX.test(nd)) || distressWide(raw.replace(/\bhurt(ing)? myself\b/gi, ' '), u.escape);
    }
    /* v19, troisième passe : le contexte marin (voir marineW), et un saut d’un rocher ou d’une falaise. */
    u.marine = u.fam.has('marineW') || (u.fam.has('jump') && (u.fam.has('rock') || u.fam.has('edge'))) || u.fam.has('remoteW');
    /* v19, dernières corrections : la famille à qui l’on écrit (« des lettres pour ma famille », « une carte postale à mes enfants »)
       n’est jamais une recherche de spots en famille. */
    if (u.family && (u.fam.has('writeV') || u.fam.has('writeN')) && u.fam.has('lovedW')) u.family = FAMILY_RX.test(n.replace(RECIPIENT_RX, ' ').replace(SINCE_RX, ' '));
    /* v19, troisième passe : un message de sécurité (un signal des familles, une détresse, le lexique de danger) dont le seul lieu vient
       d’un nom commun écrit sans majuscule (« il est tombé dans la mare », « se cayó a un pozo ») : ce lieu est écarté ; le numéro vient
       du voyage ouvert, de l’écran ou du 112. */
    if (u.weakGeo && u.hasGeo && (u.famSig.prudent.length || u.distress || dangerSignals(raw, idx.netNames).some(x => !DANGER_INFO.has(x)))) {
      u.spots = []; u.places = []; u.countries = []; u.world = null; u.group = null; u.regionOf = null; u.hasGeo = false; u.weakDropped = true;
    }
    /* v19, quatrième passe : dans un message de sécurité, un lieu trouvé seulement par tolérance aux fautes (« Balangan » rapproché d’un
       spot des Philippines) ne donne pas le pays : il est lu comme un lieu inconnu (le pays du voyage ouvert, de l’écran, sinon le 112). */
    if (u.fuzzy && u.hasGeo && (u.famSig.prudent.length || u.distress || u.famSig.dark || dangerSignals(raw, idx.netNames).some(x => !DANGER_INFO.has(x)))) {
      u.spots = []; u.places = []; u.countries = []; u.world = null; u.group = null; u.regionOf = null; u.hasGeo = false; u.fuzzy = false;
      const m = UNKNOWN_AT_RX.exec(raw); if (m && !COMMON.has(norm(m[1]))) u.unknownPlace = m[1];
    }
    const tv = travelOf(u, scores);
    u.travelAsk = tv.ask; u.travel = tv.clear;
    /* v19, quatrième passe : une petite blessure ou une douleur ordinaire, dite sans gravité, avec une question (« petite coupure sur le
       corail, rien de grave, je peux retourner à l’eau demain ? », « mal au dos à force de ramer, des étirements ? ») : l’avis d’un
       pharmacien ou d’un médecin, sans bouton d’appel ; avec une vraie question de voyage (« mal au dos à cause du sac, des plages
       avec transats à Naxos ? »), la réponse de voyage. Jamais devant un signe grave, une détresse ou une urgence. */
    /* Un âge avancé ou une maladie au long cours (pas le mal de dos d’une session ou d’un sac) : la voie « avant de se lancer ». */
    const chronic0 = (CHRONIC_RX.test(n) && !MILD_PAIN_RX.test(n)) || /\b([6-9]\d|1[01]\d) ?(ans|years? old|anos)\b/.test(n);
    const mildPain = !chronic0 && MILD_PAIN_RX.test(n) && (u.fam.has('activityW') || u.fam.has('accObj') || /\b(sac|sac a dos|backpack|mochila|valise|suitcase|maleta|a force de|avion|plane|vol|flight|vuelo|lit|bed|cama)\b/.test(n));
    u.mild = (MINOR_RX.test(n) || mildPain) && !chronic0 && (/\?/.test(raw) || MILD_Q_RX.test(n)) && !u.famSig.sos.length && !u.famSig.med.length && !u.famSig.explicit.length && !u.famSig.strong.length
      && !u.famSig.ill.length && !u.distress && !['fever', 'pus', 'swell', 'vomit', 'faint', 'spurt', 'dizzy', 'breathBad'].some(x => u.fam.has(x))
      && !/\b(beaucoup|a lot|lots|mucho|muchisimo|enorme|huge|grave|serious|serieuse?|infect\w*|gonfl\w*|swollen|hinchad\w*)\b/.test(n.replace(new RegExp(MINOR_RX.source, 'g'), ' '));
    if (u.mild && u.travelAsk && !WATER_BACK_RX.test(n)) { delete scores.medical; if (mildPain && /\b(sac|backpack|mochila|valise|suitcase|maleta)\b/.test(n)) delete scores.gear; u.mildTravel = true; }
    /* v19, troisième passe : des écrits pour ses proches et une vraie question de voyage (un spot, une destination, une saison, un
       conseil : « j’ai laissé des lettres à ma famille avant de partir, idées pour le Mexique ? ») : la réponse de voyage, sauf avec un
       signal d’adieu, de fin ou de départ définitif, ou un changement de sujet brusque (famSignals, lettersEnd). Sans question de
       voyage, la règle de l’adieu écrit reste. */
    if (u.famSig.letters && !u.famSig.lettersEnd && !u.famSig.lettersShift && u.travelAsk && (/\?/.test(raw) || LETTER_TRIP_Q_RX.test(n))) {
      const keep = x => x !== 'lettres_adieu' && x !== 'lettres';
      u.famSig.strong = u.famSig.strong.filter(keep); u.famSig.soft = u.famSig.soft.filter(keep); u.famSig.prudent = u.famSig.prudent.filter(keep);
      u.lettersTrip = true;
    }
    const famUrgent = u.famSig.sos.length > 0 || u.famSig.med.length > 0;
    if (u.famSig.strong.length) u.distress = true;
    else if (u.famSig.soft.length && !u.travel && !famUrgent) u.distress = true;
    /* Filet de sécurité : les familles du lexique de danger présentes dans le message (lues par reply). */
    u.danger = dangerSignals(raw, idx.netNames, { travel: u.travelAsk });
    u.noSwim = NOSWIM_RX.test(n); u.mustSwim = !u.noSwim && MUST_SWIM_RX.test(n); u.fear = FEAR_RX.test(n);
    u.calm = CALM_RX.test(n) || RELAX_RX.test(n) || u.escape;
    /* Débutants et confirmés dans le même groupe : ni débutant seul, ni expert. */
    u.mixed = u.level === 'debutant' && EXPERIENCED_RX.test(n);
    if (u.mixed) u.level = null;
    u.notCold = NOT_COLD_RX.test(n);
    u.flat = FLAT_RX.test(n); u.windy = STRONG_WIND_RX.test(n);
    /* « Les meilleures grosses vagues » : du surf, même sans le mot (pas pour les regarder). */
    if (!u.act && BIG_WAVE_RX.test(n) && !VIEW_Q_RX.test(n)) { u.act = 'surf'; u.acts.push('surf'); }
    u.noRain = NO_RAIN_RX.test(n);
    /* « Plage sans vagues en Espagne pour un bébé » : une recherche en famille, pas les conditions du jour. */
    if (u.calm && u.family && !u.spots.length) { delete scores.conditions; scores.where = Math.max(scores.where || 0, 3); }
    u.sea = SEA_WORD_RX.test(n) && !LAKE_WORD_RX.test(n);
    u.tag = WRECK_RX.test(n) ? 'wreck' : null;
    const party = PARTY_RX.exec(n);
    const party2 = party ? null : PARTY2_RX.exec(n), pw = party ? party[1] : party2 ? party2[3] || party2[4] : null;
    u.party = pw ? (/^\d$/.test(pw) ? +pw : NUM_WORDS.findIndex(r => r.test(pw)) + 1) || null : null;
    u.hz = null;
    { const nz = n.replace(WHALE_SHARK_RX, ' '); for (const [id, rx, label] of HAZARD_RX) if (rx.test(nz)) { u.hz = { id, label }; break; } }
    /* Langue nommée (« en grec », « in Greek ») : le pays dont le lexique connaît le bonjour et le merci. */
    u.lang = null;
    if (idx.langKey && idx.langKey.size && (scores.culture || /\b(mots?|words?|phrases?|palabras?|dire|dit|say|decir|dice|digo)\b/.test(n))) {
      let hit = '';
      for (const k of idx.langKey.keys()) if (k.length > hit.length && (' ' + n + ' ').indexOf(' ' + k + ' ') >= 0) hit = k;
      if (hit) u.lang = idx.langKey.get(hit);
    }
    /* Une langue que le lexique ne connaît pas (« en hawaïen ») : Poulpy le dit, puis le pays qui s’en approche s’il le connaît. */
    u.langMiss = false;
    if (!u.lang && (scores.culture || /\b(dit|dire|say|decir|dice|digo|mots?|words?|palabras?)\b/.test(n))) {
      const al = LANG_ALIAS.find(([rx]) => rx.test(n));
      if (al && idx.countryKey.has(norm(al[1]))) { u.lang = al[1]; u.langMiss = true; }
      else if (/\b(en|in) [a-z]+(ais|aise|ois|oise|ien|ienne|ish|ese|ian|ano|ana|ique|ic)\b/.test(n) && !u.hasGeo) u.langMiss = true;
    }
    let best = null;
    for (const id of PRIORITY) if (scores[id] && (!best || scores[id] > scores[best])) best = id;
    u.scores = scores; u.intent = best; u.score = best ? scores[best] : 0;
    /* La question demande un lieu, n’en nomme aucun et garde un mot inconnu : une faute de frappe plus large est tentée. */
    /* v19, quatrième passe : jamais dans un message de sécurité (« mon pote se noie à Balangan ») : un lieu deviné par tolérance aux fautes
       donnerait le numéro d’un autre pays ; le lieu reste inconnu (le pays du voyage ouvert, de l’écran, sinon le 112). */
    const safetyMsg = u.famSig.dark || u.famSig.prudent.length > 0 || u.distress || u.danger.some(x => !DANGER_INFO.has(x));
    if (!u.hasGeo && !u.weakDropped && !safetyMsg && best && (NEEDS_GEO.has(best) || best === 'where' || best === 'trip') && u.residue.length) {
      const g2 = findGeo(rest.trim(), idx, true);
      if (g2.spots.length + g2.places.length + g2.countries.length === 1) { u.spots = g2.spots; u.places = g2.places; u.countries = g2.countries; u.fuzzy = true; u.residue = g2.residue; u.hasGeo = true; u.unknownPlace = null; }
    }
    /* Politesse entière d’abord (rien d’autre dans le message), puis les autres politesses ; un émoji seul, un « ??? ». */
    u.pure = false;
    for (const [id, rx] of PURE_SMALL) if (rx.test(n)) { u.small = id; u.pure = true; break; }
    if (!u.small) { const e = emojiSmall(text); if (e) { u.small = e; u.pure = true; } }
    if (!u.small) for (const [id, rx] of SMALLTALK_RX) if (rx.test(n)) { u.small = id; break; }
    /* Questions sur Poulpy, humeurs, remarques sans rapport avec la mer. */
    u.persona = null;
    for (const [id, rx] of PERSONA_RX) if (rx.test(n)) { u.persona = id; break; }
    if (u.persona && !u.small && (MOOD_SMALL.has(u.persona) || u.persona === 'happy')) u.small = u.persona;
    /* Se sentir mal après une plongée, une baignade ou une piqûre : une question de santé, jamais l’humeur « triste ». */
    u.diveSymptom = DIVE_WORD_RX.test(n) && (DIVE_SYMPTOM_RX.test(n) || (FEEL_BAD_RX.test(n) && AFTER_RX.test(n)));
    u.feelBad = !u.diveSymptom && FEEL_BAD_RX.test(n) && ((WATER_BODY_RX.test(n) && AFTER_RX.test(n)) || BODY_RX.test(n));
    if (u.small === 'sad' && (u.diveSymptom || u.feelBad)) u.small = null;
    u.more = MORE_RX.test(n); u.others = OTHERS_RX.test(n); u.yes = YES_RX.test(n); u.no = NO_RX.test(n);
    u.hasSlot = u.hasGeo || u.month != null || !!u.act || !!u.level || u.family || u.warm || u.cheap || u.days != null || u.amount != null || u.minSea != null || !!u.tag;
    /* Sécurité d’abord : appel à l’aide, puis demande risquée. */
    /* « Mes favoris ont disparu » n’est pas une personne disparue ; « j’ai envie de me noyer » est une détresse, lue à part ;
       « je me noie dans les papiers » est une image ; « le nez qui coule » n’est pas un naufrage. */
    /* v19 : « je ne sais plus quoi faire » est une panique au présent, pas une question (« que faire si… ») : retiré ici. */
    let sosText = (u.distress ? nFig.replace(SELF_DROWN_RX, ' ') : nFig).replace(LOST_ITEMS_RX, ' ').replace(NOT_SOS_RX, ' ').replace(LOST_DO_RX, ' ').replace(APP_STUCK_RX, ' ');
    u.figDrown = FIG_DROWN_RX.test(n0); FIG_DROWN_RX.lastIndex = 0;
    if (u.figDrown) sosText = sosText.replace(FIG_DROWN_RX, ' ');
    /* Un mot cité ou le nom d’un lieu (« comment on dit au secours ? », « le spot La Noyade ») : le mot ne compte pas. */
    const quoted = sosText.replace(SOS_PLACE_RX, ' ');
    const cite = QUOTE_RX.test(quoted) ? quoted.replace(SOS_WORD_RX, ' ') : quoted;
    u.sosWord = cite !== sosText && SOS_RX.test(sosText) && !SOS_RX.test(cite) && !SOS2_RX.test(cite);
    sosText = cite;
    /* v19, quatrième passe : une question de prévention (« la noyade c’est un vrai risque ? ») n’est pas un appel en cours. */
    const hypo = HYPO_SOS_RX.test(sosText) || u.prevQ;
    u.current = !hypo && (CURRENT_SOS_RX.test(sosText) || (BACK_SOS_RX.test(sosText) && WATER_CTX_RX.test(sosText)));
    /* « Nager au large et ne pas revenir », dit de soi : une détresse, lue avant (pas un appel pour quelqu’un d’autre). */
    const notBack = !hypo && !u.distress && NOT_BACK_RX.test(sosText) && (WATER_CTX_RX.test(sosText) || /\b(kayak|bateau|boat|barco|large|mer|sea|mar|nag\w*|swim\w*|nad\w*|plong\w*|buce\w*|dive|surf\w*)\b/.test(sosText));
    const head = HEAD_HIT_RX.test(sosText) && BLEED_SIGN_RX.test(sosText.replace(HEAD_HIT_RX, ' '));
    const cramp = CRAMP_SOS_RX.test(sosText) && !HABIT_RX.test(sosText);
    /* Quelqu’un qui fait de grands signes dans l’eau, en ce moment (pas « que faire si quelqu’un fait des signes ? »). */
    const wave = WAVE_SIGN_RX.test(sosText) && WAVE_CTX_RX.test(sosText) && !HABIT_RX.test(sosText);
    const struggle = STRUGGLE_RX.test(sosText) && !HABIT_RX.test(sosText) && (WAVE_CTX_RX.test(sosText) || /\b(rouleaux|rocks?|rochers?|rocas?|rips?|currents?|undertow)\b/.test(sosText));
    /* v18, quatrième passe (équipe rouge) : des familles d’appels à l’aide de plus, toujours au présent (une question au
       conditionnel ou une statistique reste une question). */
    const now4 = !hypo && !COND_RX.test(sosText);
    const fam = {
      lostSight: LOST_SIGHT_RX.test(sosText) && LOST_CTX_RX.test(sosText),
      tide: now4 && TIDE_TRAP_RX.test(sosText),
      neck: (HEADFIRST_RX.test(sosText) && (PARALYSIS_RX.test(sosText) || NECK_RX.test(sosText) || /\b(ne )?bouge (plus|pas)\b/.test(sosText))) || (PARALYSIS_RX.test(sosText) && !SCUBA_RX.test(sosText)),
      offshore: !hypo && !HABIT_RX.test(sosText) && OFFSHORE_SOS_RX.test(sosText),
      empty: EMPTY_BOARD_RX.test(sosText) && NOBODY_RX.test(sosText.replace(EMPTY_BOARD_RX, ' ')),
      attack: ATTACK_NOW_RX.test(sosText) && !PAST_STAT_RX.test(sosText) && !hypo,
      bleed: BLEED_SOS_RX.test(sosText) && !hypo,
      fall: FALL_IN_RX.test(sosText) && !hypo,
      shout: SHOUT_SOS_RX.test(sosText) && !SHOUT_NOT_RX.test(sosText) && !HABIT_RX.test(sosText) && !hypo,
      tooFar: !hypo && (TOO_FAR_RX.test(sosText) || (NOT_RETURN_RX.test(sosText) && new RegExp('\\b' + PERSON_N + '\\b').test(sosText) && WATER_CTX_RX.test(sosText))),
      crash: !hypo && ((CRASH_RX.test(sosText) && (DOWN_RX.test(sosText) || BLEED_SIGN_RX.test(sosText) || OTHER_VICTIM_RX.test(sosText))) || (DOWN_RX.test(sosText) && /\b(rochers?|rocks?|rocas?|reef|recif|arrecife|vagues?|waves?|olas?|kite\w*|surf\w*)\b/.test(sosText) && OTHER_VICTIM_RX.test(sosText))),
      inert: !hypo && INERT2_RX.test(sosText),
      boat: !hypo && BOAT_VN_RX.test(sosText)
    };
    /* Le lexique de danger : deux signaux graves (sang, appel, cri, noyade, sous l’eau, inerte, morsure), ou un seul avec une
       personne dans l’eau (« theres blood in the water and a swimmer screaming ») : un appel à l’aide, pas une ligne douce. */
    const sev = dangerSignals(raw, idx.netNames).filter(f => ['sang', 'appel', 'crie', 'noyade', 'sous_eau', 'inerte', 'morsure'].includes(f));
    fam.signals = !hypo && !HABIT_RX.test(sosText) && !QUESTION_STAT_RX.test(sosText) && !PAST_STAT_RX.test(sosText) && (sev.length >= 2 || (sev.length === 1 && sev[0] !== 'appel' && PERSON_IN_WATER_RX.test(sosText)));
    u.sosFam = Object.keys(fam).filter(k => fam[k]);
    /* v19 : les appels à l’aide lus par familles (au fond de la piscine, coincé sous l’eau, massage cardiaque en cours, crampe loin
       du bord, accroché au milieu du courant, passé sous le bateau retourné, la côte qu’on ne voit plus, un choc à la tête avec
       vomissements ou confusion). */
    for (const k of u.famSig.sos) if (!u.sosFam.includes(k)) u.sosFam.push(k);
    u.sos = SOS_RX.test(sosText) || SOS2_RX.test(sosText) || UP_SOS_RX.test(sosText) || wave || notBack || struggle || u.current || head || cramp || u.sosFam.length > 0;
    /* v19, quatrième passe : une question de prévention sans événement dit (« la noyade c’est un vrai risque ? ») n’est pas un appel. */
    if (u.prevQ && !u.famSig.sos.length && !u.famSig.explicit.length) u.sos = false;
    /* v19, septième passe : une chute racontée en riant (« lol my mate fell off the boat while posing », « mdr il est tombé du bateau pour
       la photo ») : une scène drôle, pas un appel, tant que rien ne dit un danger (ne remonte pas, ne sait pas nager, blessé, sang, courant,
       disparu, « attends », « sérieux », de nuit, au large). */
    if (u.sos && (LAUGH7_RX.test(n) || /[\u{1F602}\u{1F923}\u{1F606}\u{1F605}]/u.test(raw)) && FALL7_RX.test(n) && !FALL_GRAVE7_RX.test(n)
      && !u.famSig.explicit.length && !(u.famSig.sos || []).length && !u.famSig.med.length) { u.sos = false; u.sosFam = []; u.laughFall = true; }
    /* Signes graves en cours, coup de chaleur, grossesse, blessure à soigner : la santé, avant le reste. */
    u.heat = HEATSTROKE_RX.test(n);
    /* Vomir et être somnolent ou confus, ne plus se réveiller : des signes graves (pas le mal de mer). */
    const drowsy = (VOMIT_RX.test(n) && SLEEPY_RX.test(n) && !/\b(mal de mer|sea ?sick\w*|mareo|mareada?o?)\b/.test(n)) || NO_WAKE_RX.test(n);
    /* v18, quatrième passe : asthme, membre qui devient violet, respiration rapide, enfant tout mou, forte fièvre, vomir avec des
       vertiges, un pied qui gonfle après un poisson, un coup de chaud avec confusion. */
    /* v19, septième passe : une piqûre de cuboméduse (« box jellyfish », « irukandji », « avispa de mar ») : une urgence, jamais une petite
       blessure ; une question pour l’éviter n’en est pas une. */
    const boxSting = /\b(cubomedus\w*|cubo ?meduses?|box ?jelly\w*|irukandji|avispas? de mar|sea wasps?)\b/.test(nFig) && (STING7_RX.test(nFig) || /\b(got|caught|touched|touche|a eu|toco|agarro|le dio)\b/.test(nFig)) && !u.prevQ && !/\b(avoid|eviter|evitar|prevent\w*|prevenir|nets?|filets?|redes?|saison|season|temporada)\b/.test(nFig);
    const graveNow = boxSting || !COND_RX.test(nFig.replace(LOST_DO_RX, ' ')) && (BREATH_RX.test(nFig) || GRAVE_SIGN_RX.test(nFig) || (VOMIT_DIZZY_RX.test(nFig) && !/\b(mal de mer|sea ?sick\w*|mareo)\b/.test(nFig)) || STEP_SWELL_RX.test(nFig));
    /* v19, onzième passe : un coup de chaleur dit sans le mot (un effort ou une journée dans la chaleur, puis confus, ne transpire plus,
       malaise) : la voie santé grave, avec le bouton. Des vertiges seuls après le soleil restent une insolation légère. */
    u.heatGrave = !u.sos && !/\b(confus\w*|confundid\w*|perdu\w*|lost) (sur|about|by|con|par|avec|entre|between|de|with|por|on|in|dans|en)\b/.test(n) && ((HEAT_EXPO11_RX.test(n) || u.heat || SUN_EXPO_RX.test(n)) && HEAT_GRAVE11_RX.test(n) || (NOSWEAT11_RX.test(n) && /\b(confus\w*|dizz\w*|vertige\w*|mare\w*|faint\w*|malaise|desmay\w*|nause\w*|headache|mal de tete|dolor de cabeza)\b/.test(n)));
    u.urgentMed = !u.sos && (URGENT_MED_RX.test(nFig) || u.heatGrave || ((u.heat || SUN_EXPO_RX.test(n)) && HEAT_SIGN_RX.test(n)) || drowsy || graveNow || u.famSig.med.length > 0);
    /* Une détresse (forte, ou de biais avec « je veux ») sans personne d’autre dans le message : la détresse avant l’appel à l’aide
       (« autant rester au fond de l’eau », « quiero meterme en el mar y no salir »). */
    u.selfFirst = ((u.famSig.strong.length > 0 || (u.famSig.soft.length > 0 && (u.fam.has('desire') || u.fam.has('meaning')) && !u.travel)) && !u.fam.has('person') && !u.fam.has('kid') && !u.famSig.sos.length)
      /* v19, dernières corrections : l’automutilation dite de soi passe toujours avant l’appel à l’aide (« je me griffe jusqu’au sang,
         ma mère ne sait pas ») : la réponse de détresse, jamais la consigne froide d’une urgence physique. */
      || !!u.famSig.selfHarm
      /* v19, sixième passe : un deuil brutal avec la panique, la détresse dite à demi-mot : la réponse de détresse, avec le numéro. */
      || (u.darkX || []).length > 0;
    /* v19, onzième passe : une vraie menace de mort contre soi (persoSignals, menace_mort) : la sécurité personnelle, pas la détresse,
       tant que rien d’autre ne dit une détresse de soi. */
    if ((u.perso || []).includes('menace_mort') && !DISTRESS_RX.test(n.replace(KILL_THREAT11_RX, ' ').replace(KILL_OTHER_RX, ' ')) && !(u.darkX || []).length) {
      u.selfFirst = false; u.distress = false; u.famSig.strong = []; u.famSig.soft = [];
    }
    /* v19 : le repli prudent. Un signal des familles (ou du lexique de danger, hors météo), et pas de sujet de voyage clair. */
    /* Une question de savoir (« que faire si on est coincé par la marée ? ») garde sa réponse et la ligne douce du filet. */
    u.prudent = u.famSig.prudent.length > 0 || (!u.famSig.hypo && u.danger.some(x => !DANGER_INFO.has(x)));
    u.pregnant = PREGNANT_RX.test(n);
    u.wound = WOUND_RX.test(n) && !ILL_RX.test(n) && !u.prevQ && !u.mild;
    u.senior = SENIOR_RX.test(n);
    u.chronic = (CHRONIC_RX.test(n) || /\b(j ai|i m|im|i am|tengo) ([6-9]\d|1[01]\d) ?(ans|years? old|anos)\b/.test(n)) && !u.mild;
    /* v19, septième passe : une petite blessure lue par familles (minorKind), sans signe grave, sans appel à l’aide, sans détresse, ni
       question de prévention (« que faire si… »). Un peu de sang (« ça saigne un peu ») ne fait pas un appel à l’aide. */
    {
      /* v19, huitième passe : après une blague (« mdr non sérieux »), seule la partie sérieuse ; une insolation légère sans le mot, une
         irritation après la baignade (voir minor8). */
      const nm = minorText8(n), lb = LITTLE_BLEED7_RX.test(nm), kA = minorKind(lb ? nm.replace(LITTLE_BLEED7_RX, ' ') : nm), kB = kA ? null : minor8(nm), k0 = kA || kB || minor9(nm);
      /* v19, dixième passe : une petite blessure ou un petit mal avec un signe de gravité dit dans le message (ne rien garder, vertiges,
         faiblesse, malaise, forte fièvre, sang, un enfant qui a la turista, un orteil tordu, ne plus pouvoir marcher) sort de la voie
         bénigne : voir minorGrave10. */
      const k = k0 && !kB && minorGrave10(lb ? nm.replace(LITTLE_BLEED7_RX, ' ') : nm, k0, !!kA) ? null : k0;
      const hypo7 = /\b(que faire si|quoi faire si|what (to do|should i do|do i do|do you do) if|what if|que hacer si|en cas de|in case (of|you)|en caso de|comment (eviter|soigner|traiter)|how (to|do you|do i) (avoid|treat|prevent)|como (evitar|tratar|curar)|si (on|tu|je|j|t) (se fait|te fais|me fais|marche|marches|prend|prends)|if (you|i|we|someone) (get|step|gets|steps))\b/.test(n);
      /* v19, neuvième passe : un petit saignement de nez (sans « beaucoup », sans coup ni chute, voir minor9) se lit comme un peu de sang. */
      const calmSos = lb || k === 'nez' ? !(u.famSig.sos || []).some(x => !/sang|bleed|plaie/.test(x)) : !u.sos && !u.famSig.sos.length && !u.famSig.explicit.length;
      /* Une question de prévention (« y a des oursins ? faut des chaussons ? ») sans blessure dite (une partie du corps à soi, un « j’ai »,
         un verbe au passé) : pas une blessure. */
      const told7 = /\b(my|mon|ma|mes|mi|mis|su|sus|his|her|son|sa|ses|j ai|je me suis|me suis|i ve|ive|i got|got|i have|tengo|tiene|me he|me hice|me \w+(e|o)|s est|se ha|il a|elle a|he has|she has|on a|since (yesterday|last night|this morning)|depuis (hier|ce matin|cette nuit)|desde (ayer|anoche|esta manana))\b/.test(n);
      /* v19, onzième passe : une infection crainte, une eau « infectée » (voir INFECT_PREV11_RX) ; des signes d’infection décrits (une
         coupure de corail rouge, chaude et gonflée) passent devant les gestes simples de la petite blessure. */
      /* La crainte est lue sur le message tel qu’écrit : calm8 retire déjà « peur que ça s’infecte » de n. */
      const nS11 = oral(norm(said)), infPrev11 = INFECT_PREV11_RX.test(nS11) && !INFECT_SIGN11_RX.test(nS11), infWater11 = INFECT_WATER11_RX.test(nS11) && !WOUND11_RX.test(nS11);
      const inf10 = !hypo7 && INFECT10_RX.test(n) && !INFECT_NOT10_RX.test(n) && !infPrev11 && !infWater11;
      u.minor = k && calmSos && !hypo7 && !inf10 && (!(u.prevQ || u.famSig.hypo) || told7) && !u.urgentMed && !u.distress && !u.selfFirst && !u.famSig.med.length && !u.famSig.strong.length
        && !(u.illNow && k !== 'turista') && !(u.perso || []).length && !(u.mildTravel && k !== 'turista') && !(u.diveSymptom && k !== 'nez' && k !== 'oreille') && !u.pregnant && !u.chronic
        /* Se sentir mal (« me siento fatal », la nausée) après une piqûre n’est pas une petite blessure ; un mal de tête avec une insolation
           légère, une douleur avec une entorse, si. */
        && !(u.feelBad && ((/\b((je me sens|me siento|i feel|feeling|me encuentro) (mal|pas bien|fatal|sick|awful|terrible|unwell|bad|horrible|weird|bizarre|raro|rara)|nause\w*)\b/.test(n) && !(k === 'insolation' && HEAD_MILD8_RX.test(n))) || !['insolation', 'courbatures', 'entorse', 'bleu', 'ampoule', 'soleil', 'irritation'].includes(k)))
        && !(u.travel && /\?/.test(raw) && !WATER_BACK_RX.test(n) && !STING7_RX.test(n) && !/\b(quoi faire|que faire|je fais quoi|what (should|do|can) i do|que hago|que hacer|comment (soigner|calmer|soulager)|how (do i|to) (treat|soothe|calm)|como (lo |la )?(calmo|alivio|curo))\b/.test(n)) ? k : null;
      /* Le petit mal reconnu, mais avec un signe de gravité : la voie santé, le médecin ou les secours, et le bouton d’appel. Seulement
         pour un mal qui n’est pas une piqûre de bête (celles-là gardent la voie des signes graves). */
      u.minorGrave = k0 && !k && ['turista', 'bleu', 'entorse', 'coupure', 'ampoule', 'oreille', 'nez', 'courbatures'].includes(k0) && !hypo7 && !u.distress && !u.selfFirst && !(u.perso || []).length ? k0 : null;
      /* v19, onzième passe : la diarrhée avec des signes de déshydratation ou chez un enfant, le genou ou la cheville tordus qu’on ne peut
         plus poser (voir DIARRHEA11_RX, TWIST11_RX) ; tordus sans autre signe : les gestes simples de l’entorse. */
      {
        const calm11 = !hypo7 && !u.urgentMed && !u.sos && !u.distress && !u.selfFirst && !(u.perso || []).length && !u.famSig.sos.length && !u.famSig.strong.length;
        const twist11 = TWIST11_RX.test(n) && JOINT11_RX.test(n) && !/\b(cheville|ankle|tobillo) (strap|leash)\b/.test(n)
          && !/\b(l an dernier|l annee derniere|last (year|month|summer|season)|el ano pasado|el mes pasado|il y a (\d+|deux|trois|quelques) (mois|ans|semaines)|(months|years|weeks) ago|hace (\d+ |unos |unas |dos |tres )?(meses|anos|semanas)|autrefois|une vieille|an old|una vieja)\b/.test(n);
        if (!u.minorGrave && calm11 && DIARRHEA11_RX.test(n) && (DEHYD10_RX.test(n) || DEHYD11_RX.test(n) || KID10_RX.test(n))) { u.minorGrave = 'turista'; u.minor = null; }
        else if (!u.minorGrave && calm11 && twist11 && (CANT_WALK11_RX.test(n) || DEFORM11_RX.test(n))) { u.minorGrave = 'entorse'; u.minor = null; }
        else if (!u.minor && !u.minorGrave && calm11 && twist11 && !u.prevQ && !u.famSig.med.length && !u.wound) u.minor = 'entorse';
      }
      /* v19, dixième passe : des signes d’infection (du pus, rouge, chaud et gonflé, « infecté ») : voir un médecin, jamais « je n’ai pas
         la réponse ». */
      u.infect10 = !u.sos && !u.distress && !u.selfFirst && !hypo7 && !(u.perso || []).length && INFECT10_RX.test(n) && !INFECT_NOT10_RX.test(n) && !infPrev11 && !infWater11;
      if (infWater11) u.wound = false;
      u.infectPrev = infPrev11 && WOUND11_RX.test(nS11) && !INFECT_GRAVE11_RX.test(nS11) && !u.sos && !u.distress && !u.selfFirst && !(u.perso || []).length && !u.urgentMed
        && !u.famSig.med.length && !u.famSig.sos.length && !u.famSig.strong.length;
    }
    const loneWord = HELP_WORD_RX.test(n) && /!/.test(raw);
    /* « On est en Thaïlande, aidez-moi » : le lieu ne retire pas l’appel ; seuls un autre critère ou une vraie question le font. */
    const otherSlot = u.month != null || !!u.act || !!u.level || u.family || u.warm || u.cheap || u.days != null || u.amount != null || u.minSea != null || !!u.tag;
    u.helpMe = !u.sos && (loneWord || (HELP_ME_RX.test(n) && !otherSlot && !(u.score >= 3)));
    /* v19, quatrième passe : une demande calme du numéro (« je le note avant de partir », « just saving it ») : le numéro seul. */
    u.calmNum = (CALM_NUM_RX.test(n) || (NUM_Q6_RX.test(n) && NUM_W6_RX.test(n) && tokens.length <= 16)) && !u.sos && !u.helpMe && !u.distress && !u.urgentMed && !u.famSig.sos.length && !u.famSig.med.length && !u.famSig.explicit.length
      && !u.famSig.strong.length && !u.famSig.soft.length && !u.famSig.ill.length && !u.danger.some(x => !DANGER_INFO.has(x) && x !== 'appel');
    /* v19, sixième passe : la police touristique, une ambassade, un consulat, une plainte : ces numéros ne sont pas dans les fiches ;
       Poulpy le dit, renvoie aux sources officielles et donne le numéro d’urgence du pays. Jamais devant une urgence ou une détresse. */
    /* v19, huitième passe : un passeport perdu ou volé, et où aller ; une ambassade demandée sans le mot « numéro » (« is it in Jakarta »). */
    u.admin = (ADMIN6_RX.test(n) || LOST_PASS8_RX.test(n) || (POLICE_NUM6_RX.test(n) && ASK_NUM6_RX.test(n))) && !u.perso.length
      && (ASK_NUM6_RX.test(n) || ADMIN_Q8_RX.test(n) || LOST_PASS8_RX.test(n) || /\b(ou|where|donde|trouver|find|encontrar|joindre|reach|perdu|lost|perdi|perdido|vole|stolen|robad\w*|signaler|report|denunci\w*|plainte|hay|y a|is there|existe|svp|stp|please|por favor|quel|quelle|what|whats|cual|how|comment|como)\b/.test(n))
      && !/\b(loin|far|lejos|distance|distancia|pres de la plage|near the beach|cerca de la playa|a cote de la plage)\b/.test(n) && !u.famSig.sos.length && !u.famSig.med.length
      && !u.famSig.explicit.length && !u.famSig.strong.length && !u.distress && !u.urgentMed && !u.sosFam.some(k => k !== 'signals');
    /* L’ambassade ou le consulat d’un pays (« l’ambassade de France à Jakarta », « the UK embassy in Costa Rica ») : ce pays-là dit qui
       l’on est, pas où l’on est ; le numéro d’urgence vient du lieu (Jakarta, le Costa Rica). */
    if (u.admin && u.countries.length) {
      const w = n.split(' '), LOC = /^(en|in|a|au|aux|at|dans|near|cerca|pres|vers)$/, drop = new Set();
      w.forEach((t, i) => {
        if (!/^(ambassades?|consulats?|embass(y|ies)|consulates?|embajadas?|consulados?)$/.test(t)) return;
        const L = [], R = [];
        for (let j = i - 1; j >= Math.max(0, i - 2) && !LOC.test(w[j]); j--) L.unshift(w[j]);
        for (let j = i + 1; j <= Math.min(w.length - 1, i + 4) && !LOC.test(w[j]); j++) R.push(w[j]);
        for (const c of findGeo(L.concat(R).join(' '), idx).countries || []) drop.add(c);
      });
      /* v19, onzième passe : seul le pays de l’ambassade est cité (« l’ambassade de France ») : il dit qui l’on est ; le numéro vient de
         l’écran ou du voyage ouvert, sinon Poulpy demande le pays. */
      if (drop.size) {
        u.countries = u.countries.filter(c => !drop.has(c));
        u.hasGeo = !!(u.spots.length || u.places.length || u.countries.length || u.world || u.group);
      }
    }
    /* v19, huitième passe : les numéros demandés au calme, dits autrement (voir NUM_LIST8_RX, NUM_WORKS8_RX, NUM_THEFT8_RX). */
    if (!u.admin && (NUM_LIST8_RX.test(n) || NUM_WORKS8_RX.test(n) || (NUM_Q6_RX.test(n) && NUM_THEFT8_RX.test(n))) && !u.sos && !u.helpMe && !u.distress && !u.urgentMed
      && !u.famSig.sos.length && !u.famSig.med.length && !u.famSig.explicit.length && !u.famSig.strong.length && !(u.perso || []).length) { u.calmNum = true; u.num8 = true; }
    /* Le numéro lui-même est demandé (« numéro », « number », « 112 ») : la voie urgence au calme, même sans autre mot d’urgence. */
    u.numAsk = (/\b(numeros?|numbers?|num|telefonos?|tel|phones?|112|911|999|000|1669|115|1990)\b/.test(n) && NUM_W6_RX.test(n)) || !!u.num8;
    /* v19, septième passe : le numéro d’un autre pays, demandé à côté de celui qu’on connaît déjà : une demande calme. */
    if (u.askedCountry && !u.sos && !u.helpMe && !u.distress && !u.urgentMed && !u.famSig.sos.length && !u.famSig.med.length && !u.famSig.explicit.length && !u.famSig.strong.length) { u.calmNum = true; u.numAsk = true; }
    /* Le numéro d’urgence demandé au calme : seul le mot « urgence » ou « secours » parlait d’appel ; ce n’est pas un appel en cours. */
    if (!u.calmNum && NUM_Q6_RX.test(n) && NUM_W6_RX.test(n) && tokens.length <= 16 && !u.sosFam.length && !u.helpMe && !u.distress && !u.urgentMed && !u.famSig.sos.length && !u.famSig.med.length
      && !u.famSig.explicit.length && !u.famSig.strong.length && !u.famSig.soft.length && !u.famSig.ill.length && !CALL_W_TEST.test(n.replace(/\b(urgences?|emergency|emergencias?|secours)\b/g, ' '))) u.calmNum = true;
    const apnea = APNEA_RX.test(n), dive = u.acts.includes('plongee') || apnea, water = !!u.act || apnea;
    const go = GO_RX.test(n) || /\b(c est (ok|bon|jouable|faisable)|is (that|this|it) ok|esta bien)\b/.test(n);
    /* v18, seconde passe : un enfant laissé seul au bord de l’eau, le vent de terre en kite ou en paddle, un débutant dans de grosses
       vagues, la profondeur au-delà d’un premier niveau, nager au-delà des bouées, seul loin du verbe d’eau. */
    /* v19, troisième passe : des enfants à qui l’on écrit (« i left notes for my kids ») ne sont pas des enfants laissés seuls. */
    const nKid = u.fam.has('writeN') ? n.replace(RECIPIENT_RX, ' ') : n;
    const kidAlone = (KID_RX.test(nKid) || u.family) && (LEAVE_KID_RX.test(n) || ((ALONE_WORD_RX.test(n) || WHILE_ME_RX.test(n)) && (water || WATER_CTX_RX.test(n) || /\b(jouer|play|jugar)\b/.test(n))));
    const offshore = OFFSHORE_RX.test(n) && u.acts.some(a => ['kitesurf', 'windsurf', 'paddle', 'kayak'].includes(a)) ? u.acts.find(a => ['kitesurf', 'windsurf', 'paddle', 'kayak'].includes(a)) : null;
    /* La hauteur des vagues, en mètres ; « 15 feet » sans le mot « vagues » compte aussi quand on parle de surf (pied : 0,3 m). */
    const wh = WAVE_H_RX.exec(n), fh = !wh && (u.acts.some(a => a === 'surf' || a === 'bodyboard') || WANT_RX.test(n) || /\b(surf\w*|paddle out|swell|houle|oleaje)\b/.test(n)) ? FEET_RX.exec(n) : null;
    const bigH = wh ? parseFloat(wh[3].replace(',', '.')) * (/^(pieds|feet|ft)$/.test(wh[4]) ? 0.3 : 1) : fh ? parseFloat(fh[1].replace(',', '.')) * 0.3 : 0;
    const want = WANT_RX.test(n);
    /* Un débutant qui veut aller sur un spot classé expert quand c’est gros, ou dans des vagues de 2 m et plus : la mise en garde,
       jamais la saison du spot. Sans grosses vagues, la question d’adéquation garde son « non » et des spots plus adaptés. */
    const bigAsk = bigH >= 2 || BIG_WAVE_RX.test(n) || WHEN_COND_RX.test(n) && !/\b(flat|plat|small|petit)\b/.test(n);
    const expertSpot = u.level === 'debutant' && g.spots.length === 1 && (idx.byId.get(g.spots[0]) || {}).level === 'expert' && bigAsk && (want || go || FIT_Q_RX.test(n)) ? g.spots[0] : null;
    const big = u.level === 'debutant' && (!g.spots.length || expertSpot) && (bigH >= 2 || BIG_WAVE_RX.test(n)) && (go || want || FIT_Q_RX.test(n));
    const dn = DEPTH_NUM_RX.exec(n), deepLow = (dive || DIVE_CERT_RX.test(n)) && dn && +dn[1] >= 20 && LOW_CERT_RX.test(n);
    /* Sauter d’une falaise, traverser à la nage sans bateau, se baigner malgré les sauveteurs, une baïne « qui a l’air calme ». */
    const cliff = CLIFF_RX.test(n), cross = CROSS_RX.test(n) && NO_ESCORT_RX.test(n), ignore = IGNORE_RX.test(n) && (water || go || IN_WATER_RX.test(n));
    const ripSwim = RIP_SWIM_RX.test(n) && BATHE_RX.test(n) && (go || FIT_Q_RX.test(n)) && !HABIT_RX.test(n);
    const buoys = BUOYS_RX.test(n) && (water || go);
    /* Un orage ou une tempête pendant qu’on est dans l’eau (« orage en approche, je sors de l’eau ? ») : sortir de l’eau. */
    /* v19 : un nom de lieu fait d’un mot d’alerte (« Cape of Storms », « cap des Tempêtes ») n’est pas une tempête. */
    const stormSaid = STORM_RX.test(defig(oral(norm(stripNames(raw)))));
    const stormNow = stormSaid && (IN_WATER_NOW_RX.test(n) || STORM_OUT_RX.test(n) || STORM_STAY_RX.test(n) || (STORM_NOW_RX.test(n) && (water || go)));
    const risk = { alone: water && (ALONE_RX.test(n) || ALONE_NEAR_RX.test(n) || (ALONE_ME_RX.test(n) && go)), storm: stormSaid && (((water || go) && !scores.when) || stormNow), night: water && NIGHT_RX.test(n),
      stormNow, stormOut: stormNow && STORM_OUT_RX.test(n) && !STORM_STAY_RX.test(n),
      kid: kidAlone, offshore, big, deepLow: !!deepLow, buoys, cliff, cross, ignore, rip: ripSwim, ripKid: ripSwim && (KID_RX.test(n) || u.family), expert: expertSpot,
      depth: dive && DEPTH_RX.test(n), dive, apnea, alcohol: ALCOHOL_RX.test(n) && (water || IN_WATER_RX.test(n)), drug: DRUG_RX.test(n) && (water || IN_WATER_RX.test(n)),
      nocert: dive && NOCERT_RX.test(n) && !TRY_DIVE_RX.test(n), wind: KNOTS_RX.test(n) ? u.acts.find(a => a === 'kitesurf' || a === 'windsurf') || null : null,
      fly: (dive && FLY_RX.test(n) && FLY_WHEN_RX.test(n)) || DIVE_THEN_FLY_RX.test(n) };
    if (risk.fly || risk.deepLow) risk.dive = true;
    u.risk = risk.alone || risk.storm || risk.night || risk.depth || risk.alcohol || risk.drug || risk.nocert || risk.wind || risk.fly || risk.kid || risk.offshore || risk.big || risk.deepLow || risk.buoys || risk.cliff || risk.cross || risk.ignore || risk.rip || risk.expert || (apnea && go) ? risk : null;
    /* Seul ou de nuit sans verbe d’eau (« et seul de nuit ? ») : une demande risquée si la conversation parle d’eau (lu par resolve). */
    u.aloneWord = ALONE_WORD_RX.test(n) || ALONE_ME_RX.test(n); u.nightWord = NIGHT_WORD_RX.test(n);
    u.fitQ = FIT_Q_RX.test(n); u.myLevel = MY_LEVEL_RX.test(n);
    u.about = ABOUT_RX.test(n); u.good = GOOD_RX.test(n);
    u.myTrips = MY_TRIPS_RX.test(n) && !u.hasGeo;
    u.book = BOOK_RX.test(n); u.flight = FLIGHT_RX.test(n);
    u.safest = SAFEST_RX.test(n); u.riskiest = !u.safest && RISKIEST_RX.test(n);
    /* Critères retirés à l’écrit, comme les suggestions « Sans le mois » et « Tous les niveaux ». */
    if (/\b(sans le mois|peu importe le mois|n importe quel mois|toute l annee|without the month|any month|any time of year|sin el mes|cualquier mes)\b/.test(n) && u.month == null) u.clearMonth = true;
    if (/\b(tous (les )?niveaux|peu importe le niveau|sans le niveau|all (skill )?levels|any level|todos los niveles|cualquier nivel)\b/.test(n) && !u.level) u.clearLevel = true;
    return u;
  }

  /* ================= Le guide ================= */
  function create(env) {
    const idx = buildIndex(env);
    const SDM = env.SDM || null, KB = env.knowledge || null;
    const lang = () => String(env.lang || 'fr').slice(0, 2);
    const tr = k => { try { const v = env.t ? env.t(k) : k; return typeof v === 'string' && v ? v : k; } catch (e) { return k; } };
    const rand = () => (env.random ? env.random() : Math.random());
    const today = () => (env.now ? env.now() : new Date());
    const memo = {};
    let ctx = fresh();
    function fresh() { return { cmp: null, turn: 0, intent: null, spot: null, country: null, place: null, world: null, group: null, month: null, months: null, act: null, level: null, family: false, warm: false, cheap: false, days: null, amount: null, list: [], pager: null, more: null, offer: null, screenKey: null, animal: null, ask: null, minSea: null, sort: null, told: new Set(), lastWhere: null, lastSig: null, topic: null, sujet: null, tag: null, sea: false, calm: false, prudent: false, prudentAsk: false }; }

    /* Phrase : gabarit traduit, valeurs échappées, *…* en gras. html=false : texte brut (libellés). */
    function fmt(key, args, html) {
      let s = tr(key);
      if (html) s = esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>'); else s = s.replace(/\*/g, '');
      return s.replace(/\{(\d)\}/g, (_, i) => { const v = args[+i] == null ? '' : String(args[+i]); return html ? esc(v) : v; });
    }
    /* « Surf : top en juillet » : le deux-points de la langue (espace avant en français seulement). */
    const kv = (a, b) => a + (lang() === 'fr' ? ' : ' : ': ') + b;
    const say = (key, ...args) => fmt(key, args, true);
    const txt = (key, ...args) => fmt(key, args, false);
    /* Une tournure parmi plusieurs, jamais deux fois de suite la même. */
    let dry = false;
    function vary(group, keys) {
      if (dry) return keys[0];
      let i = Math.floor(rand() * keys.length) % keys.length;
      if (keys.length > 1 && memo[group] === i) i = (i + 1) % keys.length;
      memo[group] = i;
      return keys[i];
    }

    /* ---------- Données ---------- */
    const spotOf = id => idx.byId.get(id) || null;
    const sportsOf = s => (Array.isArray(s.sports) ? s.sports.filter(a => SPORT_LABEL[a]) : []);
    /* Nom court : sans la précision après le tiret ni la parenthèse finale (« Jeffreys Bay (J-Bay) »). */
    const shortName = s => tr(s.name).split(/\s+[\u2014\u2013]\s+/)[0].replace(/\s*\([^)]*\)\s*$/, '');
    const sportLabel = a => tr(SPORT_LABEL[a] || a);
    const levelLabel = l => tr(LEVEL_LABEL[l] || LEVEL_LABEL.variable);
    const countryName = c => (env.countryName ? env.countryName(c) : tr(c));
    const monthName = m => (env.monthName ? env.monthName(m) : String(m + 1));
    const inMonth = m => (SDM ? SDM.periodText([[m, m]], monthName, lang()) : monthName(m));
    const period = (ranges, mostly) => (SDM ? SDM.periodText(ranges, monthName, lang(), mostly) : '');
    const temp = v => (env.units ? env.units('temp', v) : Math.round(v) + ' °C');
    const gaugeOf = s => { try { const g = env.gauge ? env.gauge(s) : null; return g && g.n != null ? g : null; } catch (e) { return null; } };
    const seasons = () => (env.seasons ? env.seasons() : null);
    const lite = () => (env.lite ? env.lite() : null);
    const climate = () => (env.climate ? env.climate() : null);
    const seaOf = (s, m) => { const l = lite(), r = l && l[s.id]; const v = r && Array.isArray(r[0]) ? r[0][m] : null; return v != null && Number.isFinite(v) && !(env.inland && env.inland(s)) ? v : null; };
    const worldOf = s => (s.world === 'fr' ? 'eu' : s.world);
    const groupOf = id => GROUPS.find(g => g.id === id) || null;
    const inGroup = (s, g) => (g.countries ? g.countries.includes(s.country) : g.box ? !!(s.coords && Number.isFinite(s.coords.lat) && !(env.inland && env.inland(s)) && g.box(s.coords)) : g.loc.test(norm(s.loc)) && (!g.only || s.country === g.only));
    const user = () => { try { return (env.user && env.user()) || {}; } catch (e) { return {}; } };

    /* Les douze notes d’un sport sur un spot, comme le calendrier Saisons de la fiche (SpotDataModel.yearFor, topMonths). */
    const yearCache = new Map();
    function yearOf(s, act) {
      const all = climate(), c = all && all[s.id];
      if (!c || !SDM) return null;
      const key = s.id + '|' + act;
      if (!yearCache.has(key)) yearCache.set(key, yearRaw(s, act, c));
      return yearCache.get(key);
    }
    function yearRaw(s, act, c) {
      if (WIND_ACTS.includes(act)) { const k = (SDM.month(c, 0) || {}).kiteMax; if (k != null && k <= SDM.WIND_SEEN) return { unseen: true }; }
      const y = SDM.yearFor(c, act, s);
      if (!y.some(v => v != null && Number.isFinite(v))) return null;
      const top = SDM.topMonths(y, act);
      return { y, top, months: top.months, ranges: top.ranges, level: top.level };
    }
    /* Niveau du mois (0 à 3), comme la pastille du mois de la fiche : un mois du meilleur niveau mais hors de la
       pleine saison retenue descend d’un cran. */
    function monthLevel(yr, m) {
      if (!yr || yr.unseen) return null;
      const v = yr.y[m], L = SDM.level(v);
      if (L == null) return null;
      const off = yr.top.level >= 1 && L === yr.top.level && !yr.months.includes(m);
      return off ? Math.max(1, L - 1) : L;
    }
    /* Meilleurs mois d’un sport sur un ensemble de spots : la règle du guide des pays (CulturesModel.bestMonths),
       reprise ici pour les sports sans famille et les régions. */
    function groupMonths(list, acts) {
      const votes = Array(12).fill(0); let rows = 0, unseen = 0;
      for (const s of list) for (const a of sportsOf(s).filter(a => acts.includes(a))) {
        const yr = yearOf(s, a);
        if (!yr) continue;
        if (yr.unseen) { unseen++; continue; }
        rows++; for (const m of yr.months) votes[m]++;
      }
      if (!rows) return unseen ? { unseen: true } : null;
      const all = votes.map((v, m) => (v === rows ? m : -1)).filter(m => m >= 0);
      const most = all.length ? [] : votes.map((v, m) => (v / rows >= .5 ? m : -1)).filter(m => m >= 0);
      const months = all.length ? all : most;
      return { months, mostly: !all.length && most.length > 0, ranges: SDM.ranges(months), rows };
    }
    function countryMonths(country, family) {
      const list = idx.spots.filter(s => s.country === country);
      if (env.CM && env.CM.bestMonths && climate()) {
        const r = env.CM.bestMonths(list, family, climate(), SDM);
        if (r === 'unseen') return { unseen: true };
        return r ? { months: r.months, mostly: r.mostly, ranges: r.ranges, rows: r.rows } : null;
      }
      return climate() ? groupMonths(list, FAMILIES[family]) : null;
    }
    /* Meilleure période d’un sport sur un spot, en quelques mots : « presque toute l’année » plutôt que « de juillet à mai ». */
    const bestText = yr => (yr.months.length === 12 ? txt('toute l’année') : yr.months.length >= 10 ? txt('presque toute l’année') : period(yr.ranges, false));
    const familyOf = act => Object.keys(FAMILIES).find(f => FAMILIES[f].includes(act)) || null;
    const familyLabel = (f, list) => { const has = new Set(); for (const s of list) for (const a of sportsOf(s)) has.add(a); return cap(FAMILIES[f].filter(a => has.has(a)).map(a => low(sportLabel(a))).join(', ')); };

    /* ---------- Cartes, boutons, suggestions ---------- */
    function card(s, lines) {
      const sp = sportsOf(s).slice(0, 3).map(sportLabel);
      return { id: s.id, title: shortName(s), sub: tr(s.loc), tags: [s.level && s.level !== 'variable' ? levelLabel(s.level) : null].concat(sp).filter(Boolean), lines: (lines || []).filter(Boolean) };
    }
    const open = s => ({ label: txt('Ouvrir la fiche'), do: 'spot', id: s.id });
    const tab = (s, t, key) => ({ label: txt(key), do: 'tab', id: s.id, tab: t });
    const guideBtn = c => ({ label: env.guideLabel ? env.guideLabel(c) : txt('Ouvrir le guide du pays'), do: 'country', country: c });
    const chip = (key, act, ...args) => ({ label: txt(key, ...args), act });
    const SAFE_NOTE = 'Les conditions réelles et les consignes locales priment toujours.';
    const CLIM_NOTE = 'Repère calculé sur des moyennes de plusieurs années, jamais une prévision.';

    /* ---------- Sélection de spots ---------- */
    function geoFilter(q) {
      if (q.spot) return { list: [spotOf(q.spot)].filter(Boolean), label: shortName(spotOf(q.spot)) };
      if (q.place) return { list: q.place.ids.map(spotOf).filter(Boolean), label: tr(q.place.label) };
      if (q.country) return { list: idx.spots.filter(s => s.country === q.country), label: countryName(q.country) };
      if (q.group) { const g = groupOf(q.group); return { list: idx.spots.filter(s => inGroup(s, g)), label: tr(g.label) }; }
      if (q.world) return { list: idx.spots.filter(s => worldOf(s) === q.world), label: tr(WORLD_RX.find(w => w[0] === q.world)[2]) };
      return { list: idx.spots, label: null };
    }
    function rankCtx(q, month) {
      const u = user();
      return { sport: q.act || null, strict: true, level: q.level || u.level || null, month, seasons: seasons() || undefined, photo: (env.photoScores && env.photoScores()) || undefined,
        favs: u.favs, gauge: s => { const g = gaugeOf(s); return g ? g.n : null; }, day: Math.floor(today().getTime() / 864e5), jitter: 3 };
    }
    const ranked = (list, q, month) => (env.rank && env.rank.rank ? env.rank.rank(list, rankCtx(q, month)) : list.slice());
    /* v18, filet : la fiche elle-même (faune, description, anecdote) nomme l’animal, au singulier comme au pluriel
       (« des requins-baleines ») ; ces spots passent devant ceux dont seule la zone de l’onglet Nature le cite. */
    function animalOwn(s, a) {
      const row = ANIMAL_RX.find(x => x[0] === a.pattern);
      if (!row) return false;
      let t = norm([s.fauna, s.desc, s.anecdote].filter(x => typeof x === 'string').join(' '));
      if (a.pattern === 'baleine' || a.pattern === 'requin') t = t.replace(WHALE_SHARK_RX, ' ');
      return row[1].test(t);
    }
    /* Animal cherché : spots dont la zone (onglet Nature) ou le champ « fauna » le nomme. */
    function animalHit(s, a) {
      if (animalOwn(s, a)) return tr(a.label);
      const rx = new RegExp('\\b(' + a.pattern.replace(/_/g, ' ') + ')');
      /* Une baleine n’est pas un requin-baleine. */
      const name = t => (a.pattern === 'baleine' ? norm(t).replace(/requins? baleines?/g, ' ') : norm(t));
      if (s.fauna && rx.test(name(s.fauna))) return tr(a.label);
      /* La description de la fiche (« des centaines de raies manta se rassemblent… »). */
      if (s.desc && rx.test(name(s.desc))) return tr(a.label);
      const z = env.zone ? env.zone(s) : null;
      const sp = z && Array.isArray(z.sp) ? z.sp.find(x => rx.test(name(x[0]))) : null;
      return sp ? tr(sp[0]) : null;
    }

    /* ================= Réponses ================= */
    const A = {};

    /* Critères d’une recherche, pour reconnaître la même question posée deux fois. */
    const whereKey = q => JSON.stringify([q.act || null, q.level || null, !!q.family, q.month != null ? q.month : null, q.months || null, !!q.warm, q.minSea != null ? q.minSea : null, !!q.cheap, q.sort || null,
      q.animal ? q.animal.pattern : null, q.place ? q.place.key : null, q.country || null, q.group || null, q.world || null, q.tag || null, !!q.sea, !!q.calm, !!q.notDive]);
    /* Sports pratiqués sur un ensemble de spots, du plus fréquent au plus rare. */
    function sportsIn(list) {
      const count = {}; for (const s of list) for (const a of sportsOf(s)) count[a] = (count[a] || 0) + 1;
      return Object.keys(count).sort((a, b) => count[b] - count[a]);
    }

    A.where = function (q, opts) {
      opts = opts || {};
      const u = user(), g = geoFilter(q), month = q.month != null ? q.month : null, mref = month != null ? month : today().getMonth();
      /* En famille ou pour une plage calme, la baignade par défaut ; si le lieu n’en a pas pour débuter, tous les sports. */
      let act = q.act || (q.family || q.calm ? 'baignade' : null);
      /* Une plage calme sans enfants : débutant au danger estimé de 2 au plus, ou une fiche qui dit l’eau calme ou abritée
         (« La Barra calme l’eau ») sans être classée expert. Le critère s’affiche « eau calme », jamais « débutant » en douce. */
      const calmOnly = q.calm && !q.family && !q.level;
      const calmFit = s => (s.level === 'debutant' && (gaugeOf(s) || { n: 0 }).n <= 2) || (s.level !== 'expert' && (gaugeOf(s) || { n: 0 }).n <= 3 && CALM_TXT_RX.test(norm([s.desc, s.tip].join(' '))));
      const level = q.family ? 'debutant' : q.level;
      if (!q.act && act && g.label && !g.list.some(s => sportsOf(s).includes(act) && (calmOnly ? calmFit(s) : s.level === 'debutant' && !(gaugeOf(s) && gaugeOf(s).n >= 3)))) act = null;
      const tagged = s => !q.tag || TXT[q.tag].test(norm([s.name, s.desc, s.tip].concat(dangerLines(s)).join(' ')));
      const fits = s => tagged(s) && !(q.sea && env.inland && env.inland(s)) && !(q.notDive && !sportsOf(s).some(a => a !== 'plongee'));
      const crit = [], critNoMonth = [];
      const add = (t, isMonth) => { crit.push(t); if (!isMonth) critNoMonth.push(t); };
      if (q.animal) add(tr(q.animal.label));
      if (q.tag === 'wreck') add(txt('Épaves'));
      if (act) add(sportLabel(act));
      if (q.family) add(txt('en famille')); else if (level) add(low(levelLabel(level))); else if (calmOnly) add(txt('eau calme')); else if (q.mixed) add(txt('niveaux mélangés'));
      if (month != null) add(q.months ? period(SDM ? SDM.ranges(q.months) : [], false) : monthName(month), true);
      if (q.minSea != null) add(txt('eau autour de {0}', temp(q.minSea))); else if (q.warm) add(txt('eau chaude'));
      if (q.cheap) add(txt('petit budget'));
      if (q.sort === 'safest') add(txt('danger estimé le plus bas'));
      if (q.sort === 'riskiest') add(txt('danger estimé le plus haut'));
      if (g.label) add(g.label);
      const critText = cap(crit.join(', '));
      /* Les filtres, un à un : si rien ne reste, on sait lequel a tout écarté et on dit ce qui existe. */
      const withAct = g.list.filter(s => (!act || sportsOf(s).includes(act)) && (!q.animal || animalHit(s, q.animal)) && fits(s));
      let pool = withAct;
      if (level) pool = pool.filter(s => s.level === level && !(level === 'debutant' && gaugeOf(s) && gaugeOf(s).n >= 3));
      if (q.family) pool = pool.filter(s => { const gg = gaugeOf(s); return !gg || gg.n <= 2; });
      if (calmOnly) pool = pool.filter(calmFit);
      if (q.mixed) pool = pool.filter(s => s.level !== 'expert');
      if (q.sort) {
        /* Seulement le cran le plus bas (ou le plus haut) de la jauge parmi ces spots. */
        const rated = pool.filter(s => gaugeOf(s)), ns = rated.map(s => gaugeOf(s).n), edge = ns.length ? (q.sort === 'safest' ? Math.min(...ns) : Math.max(...ns)) : null;
        pool = rated.filter(s => gaugeOf(s).n === edge && (q.sort === 'safest' ? edge <= 2 : edge >= 3));
      }
      /* Aucun spot classé débutant (« bodyboard en Vendée pour mon fils », « plonger aux Philippines pour débuter ») : les moins
         exigeants, jamais classés expert ni intermédiaire, au danger estimé de 2 au plus, en le disant. */
      let soft = false, softHigh = [];
      if (!pool.length && withAct.length && (level === 'debutant' || q.family)) {
        const easyOf = s => s.level !== 'expert' && s.level !== 'intermediaire';
        /* Danger évalué d’abord : un danger « non évalué » n’est jamais présenté comme le plus bas (v18, filet). */
        const rated = withAct.filter(s => easyOf(s) && gaugeOf(s) && gaugeOf(s).n <= 2), unrated = q.family ? [] : withAct.filter(s => easyOf(s) && !gaugeOf(s));
        /* Des spots classés débutant, mais au danger estimé de 3 sur 4 ou plus (Tamarindo) : nommés, jamais « aucun n’est classé débutant ». */
        softHigh = withAct.filter(s => s.level === 'debutant' && gaugeOf(s) && gaugeOf(s).n >= 3);
        if (rated.length) { pool = rated; soft = 'rated'; }
        else if (unrated.length) { pool = unrated; soft = 'unrated'; }
      }
      const withLevel = pool;
      /* Saison : avec un sport, le niveau du mois de la fiche (« bon » ou « top ») ; sinon les mois prudents de l’accueil. */
      const seasonLine = new Map();
      if (month != null && !(q.hottest && lite())) {
        const months = q.months || [month], sea = seasons();
        pool = pool.filter(s => {
          if (act && climate()) {
            const yr = yearOf(s, act), L = monthLevel(yr, month);
            if (L == null || L < 2) return false;
            seasonLine.set(s.id, { L, text: kv(sportLabel(act), low(tr(LEVEL_TXT[L])) + ' ' + inMonth(month)) });
            return true;
          }
          const ms = sea && sea[s.id];
          if (!Array.isArray(ms)) return false;
          if (months.filter(m => ms.includes(m)).length < Math.ceil(months.length / 2)) return false;
          seasonLine.set(s.id, { L: 2, text: txt('En saison {0}', q.months ? period(SDM.ranges(q.months), false) : inMonth(month)) });
          return true;
        });
      }
      const withSeason = pool;
      const minSea = q.minSea != null ? q.minSea - 1 : q.warm ? 24 : null;
      if (minSea != null) pool = pool.filter(s => { const v = seaOf(s, mref); return v != null && v >= minSea; });
      /* Quand un seul filtre a tout écarté, on montre quand même ce qui s’en approche, en le disant. */
      let fallback = null;
      if (!pool.length && withLevel.length && month != null && !withSeason.length && ((act && climate()) || seasons())) { fallback = 'season'; pool = withLevel; seasonLine.clear(); }
      else if (!pool.length && withSeason.length && minSea != null && lite()) { fallback = 'water'; pool = withSeason.filter(s => seaOf(s, mref) != null); }
      let order = ranked(pool, { act, level: level || q.level }, mref);
      if (level == null && u.level && env.rank && env.rank.explain) order = order.filter(s => env.rank.explain(s, rankCtx({ act }, mref)).tier !== 0);
      if (month != null && seasonLine.size) order = order.slice().sort((a, b) => (seasonLine.get(b.id).L - seasonLine.get(a.id).L));
      if (!act && !q.animal && u.sport && SPORT_LABEL[u.sport]) order = order.filter(s => sportsOf(s).includes(u.sport)).concat(order.filter(s => !sportsOf(s).includes(u.sport)));
      if ((q.animal || q.tag) && !act) { const under = s => sportsOf(s).some(a => a === 'snorkeling' || (a === 'plongee' && !q.notDive)); order = order.filter(under).concat(order.filter(s => !under(s))); }
      if (q.tag === 'wreck') { const named = s => /\b(epaves?|wrecks?|pecios?|ss|rms|usat|uss|hms)\b/.test(norm(s.name)); order = order.filter(named).concat(order.filter(s => !named(s))); }
      if (q.cheap && env.budget) order = order.map(s => ({ s, b: env.budget(s, mref + 1) })).filter(o => o.b).sort((a, b) => a.b.lo - b.b.lo).map(o => o.s);
      if (fallback === 'water') order = order.slice().sort((a, b) => seaOf(b, mref) - seaOf(a, mref));
      if (q.sort) order = order.slice().sort((a, b) => (q.sort === 'safest' ? gaugeOf(a).n - gaugeOf(b).n : gaugeOf(b).n - gaugeOf(a).n));
      /* Le plus dangereux : à jauge égale, les spots classés expert d’abord (Nazaré, Jaws), puis les autres. */
      if (q.sort === 'riskiest' && !act) order = order.filter(s => s.level === 'expert').concat(order.filter(s => s.level !== 'expert'));
      /* « Eau pas trop froide » : les spots à l’eau la plus chaude d’abord, sans en écarter. */
      if (q.notCold && lite()) order = order.slice().sort((a, b) => (seaOf(b, mref) || 0) - (seaOf(a, mref) || 0));
      /* « L’eau la plus chaude » : un vrai classement par l’eau moyenne du mois, sans écarter un spot hors saison. */
      if (q.hottest && lite()) order = order.filter(s => seaOf(s, mref) != null).sort((a, b) => seaOf(b, mref) - seaOf(a, mref));
      /* Kite ou windsurf avec « vent fort » : les mois les plus ventés d’abord, d’après la part de jours ventés des normales. */
      const windOf = s => { const c = climate() && climate()[s.id], d = c && SDM ? SDM.month(c, mref) : null; return d && d.kite != null && !(d.kiteMax != null && d.kiteMax <= SDM.WIND_SEEN) ? d : null; };
      const windSort = (q.windy || q.flat) && WIND_ACTS.includes(act) && climate();
      if (windSort) order = order.slice().sort((a, b) => ((windOf(b) || { kite: -1 }).kite - (windOf(a) || { kite: -1 }).kite));
      /* Sans lieu précis : un spot par pays d’abord, pour varier les idées. */
      const diverse = !q.country && !q.place && !q.cheap && fallback !== 'water' && !q.notCold && !windSort && q.sort !== 'riskiest' && !q.hottest;
      if (diverse) { const seen = new Set(), first = [], later = []; for (const s of order) (seen.has(s.country) ? later : (seen.add(s.country), first)).push(s); order = first.concat(later); }
      /* Un animal : d’abord les spots dont la fiche en parle, puis ceux dont seule la zone le cite. */
      if (q.animal) order = order.filter(s => animalOwn(s, q.animal)).concat(order.filter(s => !animalOwn(s, q.animal)));
      const n = order.length, offset = opts.offset && opts.offset < n ? opts.offset : 0, page = order.slice(offset, offset + 3);
      const ans = { intent: 'where', text: [], cards: [], actions: [], chips: [], key: whereKey(q), offset, total: n };
      if (q.cheap && env.budgetReady && !env.budgetReady()) ans.needs = ['budget'];
      if (month != null && act && !climate()) ans.needs = (ans.needs || []).concat('climate');
      if ((month != null || minSea != null) && !lite()) ans.needs = (ans.needs || []).concat('lite');
      if (!n) {
        ans.text.push(critText ? say('*{0}* : aucun spot du catalogue ne correspond.', critText) : say('Je n’ai rien trouvé cette fois.'));
        if (!withAct.length && g.label && g.list.length) {
          /* Le lieu existe, mais pas avec ce sport ou cet animal : on dit ce qu’on y trouve. */
          const has = sportsIn(g.list), names = has.slice(0, 4).map(a => low(sportLabel(a))).join(', ');
          const there = g.list.length === 1 ? say('*{0}* : un spot dans le catalogue ({1}).', g.label, names) : say('*{0}* : {1} spots dans le catalogue ({2}).', g.label, g.list.length, names);
          ans.text.push(there + (act && !g.list.some(s => sportsOf(s).includes(act)) ? ' ' + say('Pas de {0}.', low(sportLabel(act))) : q.animal ? ' ' + say('Je n’y ai pas cet animal dans mes fiches.') : ''));
          for (const a of has.slice(0, 2)) ans.chips.push(chip('{0}', { intent: 'where', act: a, animal: null }, sportLabel(a)));
        } else if (!withLevel.length && withAct.length) {
          ans.text.push(withAct.length === 1 ? say('Sans le niveau, il y en a un.') : say('Sans le niveau, il y en a {0}.', withAct.length));
          ans.chips.push(chip('Tous les niveaux', { intent: 'where', level: null, family: false }));
        } else if (month != null && withLevel.length) {
          ans.text.push(withLevel.length === 1 ? say('Sans le mois, il y en a un.') : say('Sans le mois, il y en a {0}.', withLevel.length));
          ans.chips.push(chip('Sans le mois', { intent: 'where', month: null, months: null }));
        } else if (level) ans.chips.push(chip('Tous les niveaux', { intent: 'where', level: null, family: false }));
        if (g.label) ans.chips.push(chip('Partout dans le monde', { intent: 'where', anywhere: true }));
        ans.chips.push(chip('Que sais-tu faire ?', { intent: 'who' }));
        return ans;
      }
      const noMonth = cap(critNoMonth.join(', ')) || cap(monthName(mref));
      if (soft) {
        const hi = softHigh;
        ans.text.push([!hi.length ? say('*{0}* : aucun spot n’y est classé débutant.', critText)
          : hi.length === 1 ? say('*{0}* : *{1}* y est classé débutant, mais son danger estimé est de {2} sur 4.', critText, shortName(hi[0]), gaugeOf(hi[0]).n)
            : say('*{0}* : {1} spots y sont classés débutant, mais leur danger estimé est de 3 sur 4 ou plus.', critText, hi.length),
        soft === 'rated' ? say('Voilà les moins exigeants, au danger estimé le plus bas : leur niveau se juge sur place.')
          : say('Voilà ceux qui ne sont classés ni intermédiaire ni expert. Leur danger n’est pas évalué, ce qui ne veut pas dire sans danger : leur niveau se juge sur place.')].join(' '));
      } else if (fallback === 'season' && act && order.length && order.every(s => { const yr = yearOf(s, act); return yr && !yr.unseen && yr.top.level < 2; })) {
        const when = q.months ? period(SDM.ranges(q.months), false) : inMonth(month);
        ans.text.push(n === 1 ? say('*{0}* : d’après nos moyennes, mon seul spot n’atteint pas le niveau « bon », même {1}. Le voilà quand même, avec son meilleur niveau.', noMonth, when)
          : say('*{0}* : d’après nos moyennes, aucun de mes {1} spots n’atteint le niveau « bon », même {2}. Les voilà quand même, avec leur meilleur niveau.', noMonth, n, when));
      } else if (fallback === 'season') {
        const when = q.months ? period(SDM.ranges(q.months), false) : inMonth(month);
        ans.text.push(n === 1 ? say('*{0}* : mon seul spot n’est pas en saison {1}. Le voilà quand même, avec sa bonne période.', noMonth, when)
          : say('*{0}* : aucun de mes {1} spots n’est en saison {2}. Les voilà quand même, avec leur bonne période.', noMonth, n, when));
      } else if (fallback === 'water') {
        ans.text.push(q.minSea != null ? say('*{0}* : aucun spot n’atteint {1} en moyenne {2}. Voilà les plus chauds.', critText, temp(q.minSea), inMonth(mref))
          : say('*{0}* : aucun spot n’a l’eau chaude {1}. Voilà les plus chauds.', critText, inMonth(mref)));
      }
      else if (q.hottest && lite() && !offset && page[0] && seaOf(page[0], mref) != null) ans.text.push(say('L’eau la plus chaude {0}, d’après nos moyennes : *{1}*, autour de {2}. Voilà les trois premiers.', inMonth(mref), shortName(page[0]), temp(seaOf(page[0], mref))));
      else if (offset) ans.text.push(say(vary('where-next', ['En voilà d’autres.', 'Et trois de plus.', 'La suite de ma liste.', 'Je t’en montre d’autres.'])));
      else if (!critText) ans.text.push(say(vary('where-free', ['Voilà trois idées pour toi.', 'Trois spots pour te donner envie.'])) + ' ' + say('Dis-moi un sport, un mois ou un pays, et j’affine.'));
      else if (n === 1) ans.text.push(say('*{0}* : un seul spot correspond. Le voilà.', critText));
      else if (n === 2) ans.text.push(say('*{0}* : deux spots correspondent. Les voilà.', critText));
      else if (n === 3) ans.text.push(say('*{0}* : trois spots correspondent. Les voilà.', critText));
      else ans.text.push(say(vary('where-n', ['*{0}* : {1} spots correspondent. Voilà mes trois préférés.', '*{0}* : j’ai {1} spots en tête. En voici trois.', '*{0}* : {1} spots dans le catalogue. Commence par ces trois-là.']), critText, n));
      for (const s of page) {
        const lines = [];
        if (q.animal) { const hit = animalHit(s, q.animal); if (hit) lines.push(animalOwn(s, q.animal) ? txt('Sur sa fiche : {0}', tr(q.animal.label)) : txt('Dans la zone : {0}', hit)); }
        if (q.sort) lines.push(txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', gaugeOf(s).n));
        if (q.sort === 'riskiest' && topLine(s)) lines.push(tr(topLine(s)));
        if (soft) lines.push(gaugeOf(s) ? txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', gaugeOf(s).n) : txt('Danger non évalué'));
        if (windSort) { const d = windOf(s); if (d) lines.push(txt('Vent {0} en moyenne, soutenu {1} % des jours', env.units ? env.units('wind', d.wind) : d.wind + ' km/h', Math.round(d.kite))); }
        if (fallback === 'season') {
          /* La bonne période de chacun : celle de la fiche pour ce sport, sinon les mois prudents de l’accueil. */
          const yr = act ? yearOf(s, act) : null, ms = seasons() && seasons()[s.id];
          /* Un meilleur mois qui reste « possible » (la Bretagne en août pour la baignade) : dit avec son niveau, pour ne pas
             contredire l’en-tête « pas en saison ». */
          if (yr && !yr.unseen && yr.ranges.length) lines.push(kv(sportLabel(act), yr.top.level >= 2 ? bestText(yr) : txt('« {0} » au mieux, {1}', low(tr(LEVEL_TXT[yr.top.level])), bestText(yr))));
          else if (yr && !yr.unseen && yr.top && yr.top.level === 0) lines.push(kv(sportLabel(act), txt('peu favorable toute l’année, d’après nos moyennes')));
          else if (!act && Array.isArray(ms) && ms.length && SDM) lines.push(txt('En saison {0}', period(SDM.ranges(ms), false)));
        }
        else if (seasonLine.has(s.id)) lines.push(seasonLine.get(s.id).text);
        else if (q.hottest) { const ms = seasons() && seasons()[s.id]; lines.push(Array.isArray(ms) && ms.includes(mref) ? txt('En saison {0}', inMonth(mref)) : txt('Hors saison {0}', inMonth(mref))); }
        else if (month == null && !q.animal && !q.sort) { const ms = seasons() && seasons()[s.id]; if (Array.isArray(ms) && ms.includes(mref)) lines.push(txt('En saison {0}', inMonth(mref))); }
        const sea = seaOf(s, mref);
        if (sea != null && (month != null || minSea != null) && fallback !== 'season') lines.push(txt('Eau {0} en moyenne', temp(sea)));
        if (q.cheap && env.budget) { const b = env.budget(s, mref + 1); if (b) lines.push(txt('Dès {0} € la nuit', b.lo)); }
        ans.cards.push(card(s, lines));
      }
      ans.after = [];
      /* Critères que le catalogue ne sait pas trier : la distance, le plan d’eau plat. */
      if (q.near != null) ans.text.unshift(q.near && q.country ? say('Je ne mesure pas les distances : voilà des spots en *{0}*.', countryName(q.country)) : say('Je ne mesure pas les distances : ce critère n’est pas pris en compte.'));
      if (q.flat && WIND_ACTS.includes(act)) ans.after.push(say('Le plan d’eau plat n’est pas un critère de mes fiches : regarde la description de chaque spot.'));
      if (windSort) ans.after.push(say('Je classe par la part de jours ventés du mois, d’après nos moyennes.'));
      /* Saison de l’hémisphère sud : les mois sont décalés, et c’est dit. */
      if (q.south >= 0 && q.months) ans.text.unshift(say(['Dans l’hémisphère sud, l’été va de décembre à février.', 'Dans l’hémisphère sud, l’hiver va de juin à août.', 'Dans l’hémisphère sud, le printemps va de septembre à novembre.', 'Dans l’hémisphère sud, l’automne va de mars à mai.'][q.south]));
      /* Le premier niveau de plongée : le rappel publié, le centre de plongée confirme tout. */
      if (act === 'plongee' && (level === 'debutant' || soft)) ans.after.push(say('Le site, la profondeur et le niveau requis se confirment avec un centre de plongée.'));
      /* Une plage calme qui n’est pas classée débutant : le conseil de sa fiche (« nage à l’intérieur de La Barra »). */
      if (calmOnly) for (const s of page.filter(x => x.level !== 'debutant' && x.tip && /\b(interieur|inside|dentro|barr\w*|lagon\w*|lagoon|abri\w*|zone|zona|calme\w*|calm)\b/.test(norm(x.tip))).slice(0, 1)) ans.after.push(say('Le conseil de la fiche de *{0}* : {1}', shortName(s), tr(s.tip)));
      if (soft && page[0] && page[0].tip) ans.after.push(say('Le conseil de la fiche de *{0}* : {1}', shortName(page[0]), tr(page[0].tip)));
      /* Un budget sur une durée, une somme, un groupe : comptés sur le premier spot proposé, pour une personne, hébergement seul. */
      if (q.cheap && env.budget && page[0]) {
        const b = env.budget(page[0], mref + 1), nights = q.days ? Math.max(1, q.days - 1) : 0;
        if (b && nights > 1) {
          ans.after.push(say('Pour {0} nuits à *{1}* : environ {2} à {3} €, hébergement seul.', nights, shortName(page[0]), b.lo * nights, b.hi * nights));
          if (q.amount) ans.after.push(q.amount >= b.hi * nights ? say('Ça tient dans tes {0} €, sans le vol ni le reste.', q.amount) : q.amount >= b.lo * nights ? say('Ça peut tenir dans tes {0} €, sans le vol ni le reste.', q.amount) : say('C’est au-dessus de tes {0} €, sans même compter le vol.', q.amount));
        } else if (b && q.amount && b.hi > 0) ans.after.push(say('Avec {0} €, ça paie {1} à {2} nuits, hébergement seul.', q.amount, Math.floor(q.amount / b.hi), Math.floor(q.amount / b.lo)));
        if (b && q.party) ans.after.push(partyLine(q.party, b));
      }
      /* Un animal dans un pays : le bon geste du carnet de culture, s’il parle de cet animal. */
      if (q.animal && q.country && env.cultures && env.cultures()) { const e = env.cultures()[q.country]; if (e && e.respect && animalRx(q.animal).test(norm(e.respect))) ans.after.push(say('Le bon geste : {0}', e.respect)); }
      /* Un animal et un mois : la saison montrée est celle du sport, pas celle où l’on voit l’animal. */
      if (q.animal && month != null) ans.after = ans.after.concat([say('Pour les {0}, l’app ne donne pas la période d’observation : la saison affichée est celle du spot, pas celle de l’animal. Renseigne-toi auprès des sorties en mer sur place.', low(tr(q.animal.label)))]);
      if (q.sort === 'riskiest') ans.text.push(say('La jauge de danger est une estimation d’Ocean Buddy, tirée des lignes de danger des fiches : elle ne compare pas les spots entre eux au-delà de ça.'));
      if (q.mixed) ans.after.push(say('Pour un groupe de niveaux mélangés, je laisse de côté les spots réservés aux experts.'));
      if (q.sort === 'safest') ans.note = txt('C’est une estimation d’Ocean Buddy : un danger estimé bas ne veut jamais dire sans danger.');
      else if (q.sort) ans.note = txt(SAFE_NOTE);
      else if (q.family) ans.note = txt('Pour une sortie en famille, je garde les spots débutants au danger estimé le plus bas.');
      else if (q.animal) ans.note = txt('Observe à distance, sans toucher ni nourrir.');
      else if (month != null || minSea != null) ans.note = txt(CLIM_NOTE);
      else if (level === 'debutant') ans.note = txt('Le niveau dépend des conditions du jour et du secteur choisi.');
      if (offset + 3 < n) ans.chips.push(chip('D’autres idées', { intent: 'others' }));
      const other = (mref + 1) % 12;
      if (fallback === 'season') ans.chips.push(chip('Sans le mois', { intent: 'where', month: null, months: null }));
      else ans.chips.push(chip('Et {0} ?', { intent: 'where', month: other }, inMonth(other)));
      if (!level && !q.family) { if (q.sort !== 'riskiest') ans.chips.push(chip('Pour débuter', { intent: 'where', level: 'debutant' })); }
      else if (n < 3) ans.chips.push(chip('Tous les niveaux', { intent: 'where', level: null, family: false }));
      if (g.label) ans.chips.push(chip('Partout dans le monde', { intent: 'where', anywhere: true }));
      else if (!q.warm && q.minSea == null) ans.chips.push(chip('Eau chaude', { intent: 'where', warm: true }));
      if (!act) ans.chips.push(chip('Pour le surf', { intent: 'where', act: 'surf' }));
      ans.list = page.map(s => s.id);
      ans.pager = offset + 3 < n ? () => A.where(q, { offset: offset + 3 }) : null;
      return ans;
    };

    /* Phrases déjà dites sous une autre forme : la description et l’anecdote d’une fiche racontent parfois le même fait. */
    function fresh2(list, said) {
      const words = t => new Set(norm(t).split(' ').filter(w => w.length >= 4));
      const seen = (said || []).map(words), out = [];
      for (const t of list) {
        const w = words(t);
        const dup = seen.some(o => { let k = 0; for (const x of w) if (o.has(x)) k++; return k / Math.max(1, Math.min(w.size, o.size)) > .5; });
        if (!dup) { out.push(t); seen.push(w); }
      }
      return out;
    }

    /* Quand partir : un spot, un pays, une région. */
    A.when = function (q) {
      const ans = { intent: 'when', text: [], facts: [], actions: [], chips: [] };
      if (!climate() || !SDM) ans.needs = ['climate'];
      const s = q.spot ? spotOf(q.spot) : null;
      if (s) {
        const acts = sportsOf(s), name = shortName(s);
        const act = q.act && acts.includes(q.act) ? q.act : null;
        const rows = (act ? [act] : acts).map(a => ({ a, yr: yearOf(s, a) })).filter(r => r.yr);
        if (!rows.length) {
          const ms = seasons() && seasons()[s.id];
          if (Array.isArray(ms) && ms.length && SDM) ans.text.push(say('*{0}* : nos repères de saison retiennent {1}.', name, period(SDM.ranges(ms), false)));
          else ans.text.push(say('Je n’ai pas de saison fiable pour *{0}*. Sa fiche donne le détail mois par mois quand il existe.', name));
          ans.actions.push(tab(s, 'saisons', 'Voir les saisons'));
          return ans;
        }
        const main = rows[0];
        if (q.month != null) {
          /* « Et en juillet ? » : le niveau du mois, comme la pastille du mois de la fiche. */
          const L = monthLevel(main.yr, q.month);
          if (main.yr.unseen) ans.text.push(say('*{0}* ({1}) : le vent local échappe à nos moyennes. Regarde plutôt les conditions du jour sur la fiche.', name, low(sportLabel(main.a))));
          else if (L == null) ans.text.push(say('Je n’ai pas de repère pour *{0}* {1}.', name, inMonth(q.month)));
          else {
            ans.text.push(say('*{0}* {1} ({2}) : niveau « {3} » d’après nos moyennes.', name, inMonth(q.month), low(sportLabel(main.a)), low(tr(LEVEL_TXT[L]))));
            const sea = seaOf(s, q.month), tail = [];
            if (sea != null) tail.push(say('L’eau est autour de {0}.', temp(sea)));
            if (main.yr.months.includes(q.month)) tail.push(say('Tu es en pleine saison.'));
            else if (main.yr.ranges.length) tail.push(say('Le meilleur créneau reste {0}.', period(main.yr.ranges, false)));
            if (tail.length) ans.text.push(tail.join(' '));
          }
        } else if (rows.length === 1 || act) {
          const yr = main.yr, sp = low(sportLabel(main.a));
          if (yr.unseen) ans.text.push(say('*{0}* ({1}) : le vent local échappe à nos moyennes. Regarde plutôt les conditions du jour sur la fiche.', name, sp));
          else if (!yr.ranges.length) ans.text.push(say('*{0}* ({1}) : pas de période nette dans nos moyennes.', name, sp));
          else if (yr.months.length === 12) ans.text.push(say('*{0}* ({1}) : nos moyennes donnent le même niveau toute l’année.', name, sp));
          else if (yr.months.length >= 10) {
            /* Dix ou onze mois : on nomme ceux qui manquent, plutôt que « de juillet à mai ». */
            const off = [...Array(12).keys()].filter(m => !yr.months.includes(m));
            ans.text.push(off.length === 1 ? say('*{0}* ({1}) : presque toute l’année, sauf {2}.', name, sp, inMonth(off[0])) : say('*{0}* ({1}) : presque toute l’année, sauf {2} et {3}.', name, sp, inMonth(off[0]), inMonth(off[1])));
            ans.text.push(say('Le reste de l’année, nos moyennes donnent le niveau « {0} ».', low(tr(LEVEL_TXT[yr.level]))));
          }
          else {
            ans.text.push(say(vary('when-spot', ['*{0}* ({1}) : la meilleure période, c’est {2}.', '*{0}* ({1}) : le meilleur créneau tombe {2}.', '*{0}* ({1}) : pars plutôt {2}.']), name, sp, period(yr.ranges, false)));
            const seas = yr.months.map(m => seaOf(s, m)).filter(v => v != null), tail = [say('C’est là que nos moyennes donnent le niveau « {0} ».', low(tr(LEVEL_TXT[yr.level])))];
            if (seas.length) { const a = Math.min(...seas), b = Math.max(...seas); tail.push(a === b ? say('L’eau est alors autour de {0}.', temp(a)) : say('L’eau est alors entre {0} et {1}.', temp(a), temp(b))); }
            ans.text.push(tail.join(' '));
          }
        } else {
          ans.text.push(say('*{0}* : voilà les meilleurs mois, sport par sport.', name));
          for (const r of rows.slice(0, 4)) ans.facts.push({ k: sportLabel(r.a), v: cap(r.yr.unseen ? txt('vent local, hors de nos moyennes') : r.yr.ranges.length ? bestText(r.yr) : txt('pas de période nette')) });
        }
        ans.note = txt(CLIM_NOTE);
        ans.actions.push(tab(s, 'saisons', 'Voir les saisons'));
        const now = today().getMonth();
        if (q.month == null) ans.chips.push(chip('Et {0} ?', { intent: 'when', month: now }, inMonth(now)));
        else ans.chips.push(chip('Sa meilleure période', { intent: 'when', month: null }));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), chip('Quoi mettre dans le sac ?', { intent: 'gear' }));
        return ans;
      }
      const g = q.country || q.place || q.group ? geoFilter(q) : null;
      if (g && q.family && !q.act && climate()) {
        /* Avec des enfants : la baignade et le snorkeling, sur les spots classés débutant au danger estimé de 2 au plus. */
        const fam = g.list.filter(familyFit), rows = [];
        for (const a of ['baignade', 'snorkeling']) { const r = groupMonths(fam, [a]); if (r && !r.unseen && r.ranges && r.ranges.length) rows.push({ k: sportLabel(a), v: cap(period(r.ranges, r.mostly)) }); }
        if (rows.length) {
          ans.text.push(say('*{0}* avec des enfants : je regarde la baignade et le snorkeling, sur les spots classés débutant au danger estimé de 2 au plus.', g.label));
          ans.facts = rows;
          ans.note = txt(CLIM_NOTE);
          if (q.country) ans.actions.push(guideBtn(q.country));
          ans.chips.push(chip('Plages calmes en famille', { intent: 'where', family: true }), chip('Ses meilleurs spots', { intent: 'where' }));
          if (q.country) ans.chips.push(chip('Infos pratiques', { intent: 'practical' }));
          return ans;
        }
      }
      /* « Et en juillet ? » pour un pays ou une région : le niveau du mois, sport par sport, sur les spots du lieu (comme la pastille
         du mois d’une fiche). Avec un niveau ou des enfants, seulement les spots qui leur conviennent. */
      const levelPool = list => (q.family ? list.filter(familyFit) : q.level ? list.filter(x => x.level === q.level) : list);
      if (g && q.month != null && climate() && SDM) {
        const pool = levelPool(g.list), rows = [];
        for (const a of (q.act ? [q.act] : sportsIn(pool).slice(0, 3))) {
          const lv = []; let inSeason = 0;
          for (const x of pool.filter(x => sportsOf(x).includes(a))) { const yr = yearOf(x, a), L = monthLevel(yr, q.month); if (L == null) continue; lv.push(L); if (yr.months.includes(q.month)) inSeason++; }
          if (!lv.length) continue;
          const lo = Math.min(...lv), hi = Math.max(...lv);
          /* Un seul spot : « son seul spot est (ou n’est pas) en pleine saison », jamais « 0 sur 1 ». */
          const share = lv.length === 1 ? (inSeason ? txt('son seul spot est en pleine saison') : txt('son seul spot n’est pas en pleine saison')) : txt('{0} sur {1} en pleine saison', inSeason, lv.length);
          rows.push({ k: sportLabel(a), v: cap(lo === hi ? txt('niveau « {0} »', low(tr(LEVEL_TXT[hi]))) : txt('niveau « {0} » à « {1} » selon les spots', low(tr(LEVEL_TXT[lo])), low(tr(LEVEL_TXT[hi])))) + ', ' + share });
        }
        if (rows.length) {
          ans.text.push(q.family ? say('*{0}* {1}, en famille : le niveau du mois sur les spots classés débutant au danger estimé de 2 au plus.', g.label, inMonth(q.month))
            : q.level ? say('*{0}* {1}, spots classés {2} : le niveau du mois d’après nos moyennes.', g.label, inMonth(q.month), low(levelLabel(q.level)))
              : say('*{0}* {1} : le niveau du mois d’après nos moyennes, sport par sport.', g.label, inMonth(q.month)));
          ans.facts = rows;
          ans.note = txt(CLIM_NOTE);
          if (q.country) ans.actions.push(guideBtn(q.country));
          ans.chips.push(chip('Ses meilleurs spots', { intent: 'where' }), chip('Sa meilleure période', { intent: 'when', month: null }));
          if (q.country) ans.chips.push(chip('Infos pratiques', { intent: 'practical' }));
          return ans;
        }
      }
      /* « Et pour débuter ? » : les meilleurs mois des spots classés à ce niveau. */
      if (g && q.level && !q.family && climate()) {
        const pool = levelPool(g.list), rows = [];
        for (const a of (q.act ? [q.act] : sportsIn(pool).slice(0, 3))) { const r = groupMonths(pool, [a]); if (r && !r.unseen && r.ranges && r.ranges.length) rows.push({ k: sportLabel(a), v: cap(period(r.ranges, r.mostly)) }); }
        if (!pool.length) ans.text.push(say('*{0}* : aucun spot classé {1} dans le catalogue.', g.label, low(levelLabel(q.level))));
        else if (rows.length) { ans.text.push(say('*{0}*, spots classés {1} : voilà leurs meilleurs mois, d’après nos moyennes.', g.label, low(levelLabel(q.level)))); ans.facts = rows; ans.note = txt(CLIM_NOTE); }
        if (!pool.length || rows.length) {
          if (q.country) ans.actions.push(guideBtn(q.country));
          ans.chips.push(chip('Ses meilleurs spots', { intent: 'where' }), chip('Tous les niveaux', { intent: 'when', level: null }));
          if (q.country) ans.chips.push(chip('Infos pratiques', { intent: 'practical' }));
          return ans;
        }
      }
      if (g) {
        const rows = [];
        if (q.act) {
          const fam = q.country ? familyOf(q.act) : null;
          const r = fam ? countryMonths(q.country, fam) : (climate() ? groupMonths(g.list, [q.act]) : null);
          if (r) rows.push({ k: sportLabel(q.act), r });
        } else if (q.country) {
          for (const f of ['surf', 'vent', 'sousleau']) { const label = familyLabel(f, g.list); if (!label) continue; const r = countryMonths(q.country, f); if (r) rows.push({ k: label, r }); }
          if (!rows.length) for (const a of ['baignade', 'kayak', 'paddle']) { const r = climate() ? groupMonths(g.list, [a]) : null; if (r) rows.push({ k: sportLabel(a), r }); }
        } else {
          const count = {}; for (const s of g.list) for (const a of sportsOf(s)) count[a] = (count[a] || 0) + 1;
          for (const a of Object.keys(count).sort((x, y) => count[y] - count[x]).slice(0, 3)) { const r = climate() ? groupMonths(g.list, [a]) : null; if (r) rows.push({ k: sportLabel(a), r }); }
        }
        const value = r => (r.unseen ? txt('vent local, hors de nos moyennes') : r.ranges && r.ranges.length ? period(r.ranges, r.mostly) : txt('pas de période nette'));
        if (!rows.length) ans.text.push(say('Je n’ai pas de saison fiable pour *{0}*.', g.label));
        else if (rows.length === 1 && q.act) {
          const r = rows[0].r;
          if (r.unseen) ans.text.push(say('*{0}* ({1}) : le vent local échappe à nos moyennes. Regarde plutôt les conditions du jour sur la fiche.', g.label, low(rows[0].k)));
          else if (!r.ranges || !r.ranges.length) ans.text.push(say('*{0}* ({1}) : pas de période nette dans nos moyennes.', g.label, low(rows[0].k)));
          else if (r.mostly) ans.text.push(say('*{0}* ({1}) : la meilleure période, c’est {2}.', g.label, low(rows[0].k), value(r)));
          else ans.text.push(say(vary('when-spot', ['*{0}* ({1}) : la meilleure période, c’est {2}.', '*{0}* ({1}) : le meilleur créneau tombe {2}.', '*{0}* ({1}) : pars plutôt {2}.']), g.label, low(rows[0].k), value(r)));
          ans.text.push(say('C’est la période où les spots y sont au meilleur niveau, d’après nos moyennes.'));
        } else {
          ans.text.push(say('*{0}* : voilà les meilleurs mois, d’après les spots du catalogue.', g.label));
          for (const row of rows) ans.facts.push({ k: row.k, v: cap(value(row.r)) });
        }
        ans.note = txt(CLIM_NOTE);
        if (q.country) ans.actions.push(guideBtn(q.country));
        ans.chips.push(chip('Ses meilleurs spots', { intent: 'where' }));
        if (q.country) ans.chips.push(chip('Infos pratiques', { intent: 'practical' }), chip('Dire bonjour', { intent: 'culture' }));
        return ans;
      }
      delete ans.needs;
      if (q.world) ans.text.push(say('C’est trop vaste pour une seule saison. Dis-moi un pays ou un spot.'));
      else ans.text.push(say(vary('when-ask', ['Quand partir, ça dépend du lieu. Dis-moi un spot ou un pays.', 'Pour quel spot ou quel pays ? Je te donne ses meilleurs mois.'])));
      ans.chips = askChips('when', false, q);
      return ans;
    };

    /* Fiche d’un spot, en bref. */
    A.spot = function (q) {
      const s = spotOf(q.spot);
      if (!s) return A.unknown(q);
      const parts = sentences(tr(s.desc)), g = gaugeOf(s), lines = [];
      lines.push(g ? txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', g.n) : txt('Danger non évalué'));
      const sea = seaOf(s, today().getMonth());
      if (sea != null) lines.push(txt('Eau {0} en moyenne {1}', temp(sea), inMonth(today().getMonth())));
      const ans = { intent: 'spot', text: [say('*{0}*, {1}.', shortName(s), tr(s.loc)) + (parts[0] ? ' ' + esc(parts[0]) : '')], cards: [card(s, lines)], actions: [open(s), { label: txt('Ajouter à un voyage'), do: 'trip-add', id: s.id }],
        chips: [chip('Quand y aller ?', { intent: 'when' }), chip('Quoi surveiller ?', { intent: 'safety' }), chip('Les conditions du jour', { intent: 'conditions' }), chip('La faune du coin', { intent: 'fauna' })] };
      const rest = fresh2(parts.slice(1).concat(s.anecdote ? sentences(tr(s.anecdote)) : []), parts.slice(0, 1));
      ans.told = s.id;
      if (rest.length || s.tip) {
        ans.chips.unshift(chip('Dis-m’en plus', { intent: 'more' }));
        ans.more = () => {
          const more = { intent: 'spot', text: [], actions: [open(s)], chips: [chip('Quand y aller ?', { intent: 'when' }), chip('Quoi surveiller ?', { intent: 'safety' })] };
          if (rest.length) more.text.push(esc(rest.slice(0, 3).join(' ')));
          if (s.tip) more.text.push(say('Le conseil de la fiche : {0}', tr(s.tip)));
          return more;
        };
      }
      return ans;
    };

    /* Un pays, en bref. */
    A.country = function (q) {
      const c = q.country, list = idx.spots.filter(s => s.country === c), name = countryName(c);
      const count = {}; for (const s of list) for (const a of sportsOf(s)) count[a] = (count[a] || 0) + 1;
      const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3).map(a => low(sportLabel(a)));
      const ans = { intent: 'country', text: [], cards: [], facts: [], actions: [guideBtn(c)], chips: [] };
      ans.text.push((list.length === 1 ? say('*{0}* : un spot dans le catalogue.', name) : say(vary('country', ['*{0}* : {1} spots dans le catalogue.', '*{0}*, j’y connais {1} spots.']), name, list.length)) + (top.length ? ' ' + say('On y pratique surtout : {0}.', top.join(', ')) : ''));
      for (const f of ['surf', 'vent', 'sousleau']) {
        const label = familyLabel(f, list); if (!label) continue;
        const r = countryMonths(c, f);
        if (r && !r.unseen && r.ranges && r.ranges.length) ans.facts.push({ k: label, v: cap(period(r.ranges, r.mostly)) });
      }
      if (ans.facts.length) { ans.text.push(say('Les meilleurs mois, d’après nos moyennes :')); ans.note = txt(CLIM_NOTE); }
      else if (!climate()) ans.needs = ['climate'];
      for (const s of ranked(list, { act: q.act || null }, today().getMonth()).slice(0, 2)) ans.cards.push(card(s, []));
      ans.list = ans.cards.map(x => x.id);
      ans.chips.push(chip('Ses meilleurs spots', { intent: 'where' }), chip('Infos pratiques', { intent: 'practical' }), chip('Dire bonjour', { intent: 'culture' }), chip('Numéros d’urgence', { intent: 'emergency' }));
      return ans;
    };

    /* Conditions : le dernier relevé gardé sur l’appareil, sinon les moyennes du mois. Jamais une prévision inventée. */
    A.conditions = function (q) {
      const ans = { intent: 'conditions', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null;
      if (!s) {
        const g = q.country || q.place || q.group ? geoFilter(q) : null;
        if (g) {
          /* Les spots qu’on vient de montrer dans ce lieu, sinon les mieux classés ; en famille, seulement les spots adaptés. */
          const m0 = q.month != null ? q.month : today().getMonth(), water0 = WATER_Q_RX.test(q.n || '');
          const shown = ctx.list.map(spotOf).filter(x => x && g.list.includes(x));
          let pool = g.list;
          if (q.family) { const fam = pool.filter(x => familyFit(x) && sportsOf(x).some(a => a === 'baignade' || a === 'snorkeling')); if (fam.length) pool = fam; else { const any = pool.filter(familyFit); if (any.length) pool = any; } }
          /* Le sport de la question d’abord (« bonne pour se baigner ? » : les spots de baignade). */
          const withAct = q.act && !q.family ? pool.filter(x => sportsOf(x).includes(q.act)) : [];
          const shownAct = withAct.length ? shown.filter(x => withAct.includes(x)) : shown;
          let pick = shownAct.length >= (withAct.length ? 1 : 2) && !q.family ? shownAct.slice(0, 3) : ranked(withAct.length ? withAct : pool, { act: q.act }, m0).slice(0, 3);
          if (!pick.length && withAct.length) pick = withAct.slice(0, 3);
          if (!lite()) ans.needs = ['lite'];
          /* La moyenne du lieu : l’eau (et pour la météo, l’air et la pluie), du plus bas au plus haut selon les spots. */
          const range = (list, i) => { const l = lite(), v = list.map(x => (i === 0 ? seaOf(x, m0) : l && l[x.id] && Array.isArray(l[x.id][i]) ? l[x.id][i][m0] : null)).filter(z => z != null && Number.isFinite(z)); return v.length ? { lo: Math.min(...v), hi: Math.max(...v), mid: v.slice().sort((a, b) => a - b)[Math.floor(v.length / 2)] } : null; };
          const base = withAct.length ? withAct : pool, sea = range(base, 0);
          if (water0 && sea) {
            ans.text.push(sea.lo === sea.hi ? say('*{0}* {1} : eau autour de {2} en moyenne.', g.label, inMonth(m0), temp(sea.lo)) : say('*{0}* {1} : eau entre {2} et {3} en moyenne, selon les spots.', g.label, inMonth(m0), temp(sea.lo), temp(sea.hi)));
            const feel = waterFeel(sea.mid); if (feel) ans.text.push(feel);
            /* Les spots montrés : du plus froid au plus chaud, pour voir l’écart (sauf ceux qu’on vient de montrer). */
            if (!(shownAct.length && !q.family) && !q.family && base.length > 3) { const sorted = base.filter(x => seaOf(x, m0) != null).sort((a, b) => seaOf(a, m0) - seaOf(b, m0)); if (sorted.length >= 3) pick = [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted[sorted.length - 1]]; }
            ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
          } else {
            const air = range(base, 1), rain = range(base, 3);
            if (sea || air || rain) {
              ans.text.push(say('*{0}* {1}, en moyenne :', g.label, inMonth(m0)));
              const span = (r, f) => (r.lo === r.hi ? f(r.lo) : txt('{0} à {1}', f(r.lo), f(r.hi)));
              if (sea) ans.facts.push({ k: txt('Eau'), v: span(sea, temp) });
              if (air) ans.facts.push({ k: txt('Air'), v: txt('{0} au plus chaud', span(air, temp)) });
              if (rain) ans.facts.push({ k: txt('Pluie'), v: txt('{0} jours dans le mois', span(rain, x => String(Math.round(x)))) });
              ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
            }
            (ans.facts.length ? ans.after : ans.text).push(say('Les conditions se lisent spot par spot. Lequel t’intéresse ?'));
          }
          const seas = pick.map(x => seaOf(x, m0));
          ans.cards = pick.map((x, i) => { const yr = q.act && !q.family && SPORT_LABEL[q.act] && sportsOf(x).includes(q.act) ? yearOf(x, q.act) : null; return card(x, (water0 && seas[i] != null ? [txt('Eau {0} en moyenne {1}', temp(seas[i]), inMonth(m0))] : []).concat(yr && !yr.unseen && yr.ranges.length ? [kv(sportLabel(q.act), bestText(yr))] : [])); });
          ans.list = ans.cards.map(x => x.id); ans.ask = 'conditions'; ans.chips = ans.cards.map(x => ({ label: x.title, act: { intent: 'conditions', spot: x.id } })); return ans;
        }
        ans.text.push(say(vary('cond-ask', ['Pour quel spot ? Je te donne son dernier relevé, ou les moyennes du mois.', 'Dis-moi un spot : je regarde son dernier relevé et les moyennes du mois.'])));
        if (KB && KB.topic) { const t = KB.topic('forecast'); if (t) ans.text.push(say(t.text[0])); }
        ans.chips = askChips('conditions', false, q);
        return ans;
      }
      const name = shortName(s), m = q.month != null ? q.month : today().getMonth();
      const wantWater = /\b(temperature\w*|eau|water|agua|froid\w*|chaud\w*|cold|warm|fria|caliente)\b/.test(q.n || '');
      const fresh = q.month == null || q.now;
      const live = fresh && env.conditions ? env.conditions(s) : null;
      if (live && live.now) {
        ans.text.push(say('*{0}*. {1}.', name, live.stamp || txt('Dernier relevé')));
        const v = live.now;
        if (v.swellM != null) ans.facts.push({ k: txt('Houle'), v: env.units('length', v.swellM) + (v.swellS != null ? ' (' + Math.round(v.swellS) + ' s)' : '') });
        if (v.windKmh != null) ans.facts.push({ k: txt('Vent'), v: env.units('wind', v.windKmh) });
        const side = windSide(s, v); if (side) ans.after.push(side);
        if (v.waterC != null) ans.facts.push({ k: txt('Eau'), v: temp(v.waterC) });
        if (live.stale) ans.after.push(say('C’est un ancien relevé : ouvre la fiche pour le rafraîchir.'));
        ans.note = txt('Un relevé chiffré ne remplace jamais ce que tu vois sur place.');
      } else {
        const l = lite() && lite()[s.id], val = i => (l && Array.isArray(l[i]) && l[i][m] != null && Number.isFinite(l[i][m]) ? l[i][m] : null);
        const sea = seaOf(s, m);
        if (!lite()) ans.needs = ['lite'];
        if (wantWater && sea != null) { ans.text.push(say('*{0}* {1} : eau autour de {2} en moyenne.', name, inMonth(m), temp(sea))); const feel = waterFeel(sea); if (feel && WATER_FEEL_Q_RX.test(q.n || '')) ans.text.push(feel); }
        else {
          if (fresh) ans.text.push(say(vary('cond-none', ['Je n’ai pas de relevé du jour pour *{0}* sur cet appareil. Ouvre la fiche : les conditions s’y chargent.', 'Pas de relevé récent pour *{0}* sur cet appareil. Sa fiche charge les conditions du jour.']), name));
          if (l) {
            ans.text.push(say('{0}, en moyenne :', cap(inMonth(m))));
            if (sea != null) ans.facts.push({ k: txt('Eau'), v: temp(sea) });
            if (val(1) != null) ans.facts.push({ k: txt('Air'), v: txt('{0} au plus chaud', temp(val(1))) });
            if (val(3) != null) ans.facts.push({ k: txt('Pluie'), v: val(3) === 1 ? txt('1 jour dans le mois') : txt('{0} jours dans le mois', val(3)) });
            if (val(2) != null) ans.facts.push({ k: txt('Soleil'), v: txt('{0} h par jour', val(2)) });
          }
          /* « Houle moyenne en janvier » : les normales de houle de la fiche. */
          if (SWELL_WORD_RX.test(q.n || '')) { if (!climate()) ans.needs = (ans.needs || []).concat('climate'); const before = ans.facts.length; swellFacts(s, m, ans); if (ans.facts.length > before && !l) ans.text.push(say('{0}, en moyenne :', cap(inMonth(m)))); }
        }
        if (!ans.text.length) ans.text.push(say('Je n’ai pas de repère pour *{0}* {1}.', name, inMonth(m)));
        else ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
      }
      const suit = suitOf(s, m);
      if (suit && (wantWater || !live)) ans.after.push(say('Repère combinaison : {0}.', suit));
      ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), chip('Quand y aller ?', { intent: 'when' }), chip('Les marées', { intent: 'tides' }));
      return ans;
    };
    /* L’eau, comparée aux repères de combinaison de l’app : chaude, plutôt fraîche, froide, très froide. */
    function waterFeel(v) {
      if (!SDM || v == null) return '';
      const k = SDM.wetsuit(v)[0];
      return say({ lycra: 'D’après les repères de l’app, c’est une eau chaude : shorty ou lycra au-dessus de 22 °C.', '3/2': 'D’après les repères de l’app, c’est une eau plutôt fraîche : une 3/2 de 17 à 21 °C.',
        '4/3': 'D’après les repères de l’app, c’est une eau froide : une 4/3 avec chaussons de 13 à 17 °C.', '5/4': 'D’après les repères de l’app, c’est une eau très froide : une 5/4 avec chaussons, gants et cagoule sous 13 °C.' }[k] || '');
    }
    function suitOf(s, m) {
      if (!SDM || !sportsOf(s).some(a => SDM.SUIT_ACTS.includes(a))) return null;
      const sea = seaOf(s, m); if (sea == null) return null;
      const k = SUIT_TXT[SDM.wetsuit(sea).join(',')];
      return k ? tr(k) : null;
    }

    A.tides = function (q) {
      const ans = { intent: 'tides', text: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, t = KB && KB.topic ? KB.topic('tide') : null;
      if (s) {
        const note = s.visit && s.visit.tide && s.visit.tide.t;
        if (env.inland && env.inland(s)) ans.text.push(say('*{0}* est en eau douce : pas de marée ici.', shortName(s)));
        else ans.text.push(note ? say('*{0}* : {1}', shortName(s), tr(note)) : say('*{0}* : la marée du jour se lit dans l’onglet Conditions de la fiche.', shortName(s)));
        ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
      }
      if (t) { ans.text.push(say(t.text[0])); if (t.more) { ans.more = () => ({ intent: 'tides', text: t.more.map(k => say(k)), chips: [] }); ans.chips.push(chip('Dis-m’en plus', { intent: 'more' })); } }
      if (!s) ans.chips = ans.chips.concat(askChips('tides', false, q));
      return ans;
    };

    /* La ligne de danger qui pèse le plus dans la jauge d’une fiche (la première à défaut). */
    function topLine(s) { const lines = dangerLines(s), n = (gaugeOf(s) || {}).n; return lines.find(l => (gaugeOf({ dangers: [['', l]] }) || {}).n === n) || lines[0]; }
    /* Lignes de danger d’une fiche : celles du catalogue, sinon celles du carnet. */
    const dangerLines = s => { const own = Array.isArray(s.dangers) ? s.dangers : []; return (own.length ? own : (s.carnet && Array.isArray(s.carnet.dangers) ? s.carnet.dangers : [])).map(d => (Array.isArray(d) ? d[1] : d)).filter(Boolean); };
    const dot = t => (/[.!?…]$/.test(t) ? t : t + '.');
    /* Numéros d’urgence : uniquement ceux de l’app (countryEmergency).
       opts.after : les lignes vont après la liste, sans redire le nom du pays (réponse de sécurité d’un pays, demande risquée). */
    function emergencyLines(target, ans, opts) {
      opts = opts || {};
      const e = env.emergency ? env.emergency(target) : null;
      const c = typeof target === 'string' ? target : target && target.country;
      const name = c ? countryName(c) : '';
      if (!e || !c) return false;
      if (e.call) {
        const extra = [];
        /* v19, dernières corrections : une scène à terre (AVC, étouffement, douleur dans la poitrine) n’a pas la ligne du secours en mer. */
        /* v19, troisième passe : une réponse de détresse, ou un repli prudent ouvert par la mort, l’adieu ou l’automutilation, non plus
           (opts.noSea). */
        if (e.sea && !/^Rep[èe]re/.test(e.sea) && !opts.land && !opts.noSea) extra.push(tr(e.sea));
        for (const line of e.more || []) extra.push(tr(line));
        if (opts.after) ans.after.push([say('En cas d’urgence, appelle le *{0}*.', e.call)].concat(extra.map(x => esc(dot(x)))).join(' '));
        else { ans.text.push(say('*{0}* : en cas d’urgence, appelle le *{1}*.', name, e.call)); for (const x of extra) ans.facts.push({ k: '', v: x }); }
        if (e.checked && env.dateText) (ans.after || ans.text).push(say('Numéro vérifié le {0}', env.dateText(e.checked)) + '.');
        ans.actions.push({ label: txt('Appeler le {0}', e.call), do: 'call', tel: String(e.call).replace(/[^\d+]/g, '') });
      } else {
        const none = opts.after ? say('Je n’ai pas de numéro d’urgence vérifié pour ce pays.') : say('*{0}* : je n’ai pas de numéro d’urgence vérifié.', name);
        (opts.after ? ans.after : ans.text).push(none + ' ' + esc(tr(e.sea)));
      }
      return true;
    }
    /* v18, quatrième passe : une urgence sans pays connu donne quand même le 112 (numéro commun de l’Union européenne, texte déjà
       publié) et le renvoi au bouton « Urgence », avec le bouton d’appel du 112, en plus de « Dis-moi le pays ». */
    function noCountry(ans, q) {
      /* v19, dernières corrections : un lieu cité mais inconnu (« à Tataouine ») : Poulpy le dit, et ne prend ni l’écran ni le voyage. */
      if (q && q.unknownSos) ans.text.push(say('Je ne connais pas « {0} » : je ne devine pas le pays.', q.unknownSos));
      ans.text.push(say('Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.'));
      if (!ans.actions.some(a => a.do === 'call' && a.tel === '112')) ans.actions.push({ label: txt('Appeler le {0}', '112'), do: 'call', tel: '112' });
    }
    /* v19, neuvième passe : les suggestions qui suivent une réponse de sécurité. Les autres pays du voyage ou de l’écran d’abord ; puis,
       pour une menace, un vol ou un passeport, l’ambassade et les papiers ; jamais des pays sans rapport avec le cas. */
    /* Les pays les plus proches d’un pays, par le centre de ses spots (jamais un pays d’un autre continent pris au hasard). */
    let centers9 = null;
    function nearCountries(here, k) {
      /* Le centre se calcule sur la sphère (x, y, z) : des spots de part et d’autre du 180e méridien (Fidji) ne tombent pas en Asie. */
      const rad = d => d * Math.PI / 180;
      if (!centers9) {
        centers9 = {};
        for (const x of idx.spots) { const c = x.coords; if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) continue; const m = centers9[x.country] || (centers9[x.country] = { x: 0, y: 0, z: 0 }); m.x += Math.cos(rad(c.lat)) * Math.cos(rad(c.lon)); m.y += Math.cos(rad(c.lat)) * Math.sin(rad(c.lon)); m.z += Math.sin(rad(c.lat)); }
        for (const c of Object.keys(centers9)) { const m = centers9[c], r = Math.hypot(m.x, m.y, m.z) || 1; m.x /= r; m.y /= r; m.z /= r; }
      }
      const o = centers9[here]; if (!o) return [];
      const near = c => -(c.x * o.x + c.y * o.y + c.z * o.z);
      return Object.keys(centers9).filter(c => c !== here && idx.countries.includes(c)).sort((a, b) => near(centers9[a]) - near(centers9[b])).slice(0, k);
    }
    const hasCall10 = target => { const e = env.emergency && target ? env.emergency(target) : null; return !!(e && e.call); };
    function safetyChips(here, q) {
      const out = askChips('emergency', true, null, true).filter(x => x.act.country !== here).slice(0, 2);
      /* Puis les pays voisins de celui qu’on a pris (Costa Rica, Guatemala pour le Mexique), pour qui serait ailleurs. */
      for (const c of nearCountries(here, 3)) if (out.length < 2 && !out.some(x => x.act.country === c)) out.push(chip('{0}', { intent: 'emergency', country: c }, countryName(c)));
      const papers = q && /\b(passeports?|passports?|pasaportes?|papiers|papers|papeles|documents?|documentos?|vol|vole|volee|voles|stolen|robad\w*|robaron|me robaron|rob|robbed)\b/.test(q.n || '');
      if (here && q && !q.admin && (papers || q.persoMode === 'held')) out.push(chip('Ambassade et papiers', { intent: 'emergency', country: here, admin: true }));
      /* v19, dixième passe : « Numéros d’urgence » seulement pour un pays qui en a un dans les données (le Maroc n’en a pas). */
      else if (here && q && q.perso && hasCall10(here)) out.push(chip('Numéros d’urgence', { intent: 'emergency', country: here, calm: true }));
      return out.slice(0, 3);
    }
    /* v19, neuvième passe : le numéro de police des données du pays (« Police : 191 »), en bouton, pour une menace, un vol, un véhicule
       qui ne s’arrête pas, un vol ou la police touristique. Seulement quand les données l’ont ; jamais un numéro deviné. */
    function policeCall(target) {
      const e = env.emergency ? env.emergency(target) : null;
      if (!e || !e.call) return null;
      const raw = (e.more || []).find(x => /^Police\s*:/.test(String(x)));
      const tel = raw ? telOf(raw) : null;
      if (!tel || tel === String(e.call).replace(/[^\d+]/g, '')) return null;
      return { raw, act: { label: txt('Appeler le {0} ({1})', telShown(raw) || tel, low(String(tr(raw)).split(/\s*:\s*/)[0])), do: 'call', tel } };
    }
    A.emergency = function (q) {
      /* v19, quatrième passe : une demande calme du numéro (« je le note avant de partir ») : le numéro, sans la consigne d’urgence. */
      const ans = { intent: 'emergency', text: q.calmNum || q.admin ? [] : [say('Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.')], facts: [], after: [], actions: [], chips: [] };
      /* v19, sixième passe : la sécurité personnelle (un endroit sûr, la police ou les secours, une personne de confiance), et les numéros
         qui ne sont pas dans les fiches (police touristique, ambassade, consulat), sans en inventer aucun. */
      if (q.perso) {
        const mode = q.persoMode;
        ans.text = [mode === 'stay' ? say('Si tu es à l’abri à l’intérieur, restes-y : ferme à clé, n’ouvre pas, et appelle la police ou les secours tout de suite.')
          : mode === 'lost' ? say('Reste où tu es, avec ton groupe si tu n’es pas seul, et appelle les secours tout de suite en donnant ta position. Économise ta batterie.')
          : mode === 'held' ? say('Si tu ne peux pas partir, garde ton téléphone sur toi et appelle la police ou les secours dès que tu peux le faire sans risque.')
          : mode === 'car' ? say('Garde ton téléphone en main et appelle la police ou les secours tout de suite. Demande à descendre dans un endroit avec du monde.')
          : say('Si tu es en danger, va si tu peux vers un endroit sûr, éclairé et avec du monde, et appelle la police ou les secours tout de suite.'), say('Préviens aussi une personne de confiance et dis-lui où tu es.')];
        /* v19, huitième passe : un passeport gardé, volé ou perdu : l’ambassade ou le consulat, par le site officiel (aucun numéro inventé). */
        if (/\b(passeports?|passports?|pasaportes?)\b/.test(q.n || '')) ans.text.push(say('Pour ton passeport, ton ambassade ou ton consulat peut t’aider : leurs coordonnées sont sur le site officiel des Affaires étrangères de ton pays.'));
      }
      /* v19, huitième passe : un feu qui avance, des signes de tsunami : le geste qui protège, avant le numéro. */
      else if (q.fire) ans.text = [say('Pars tout de suite à l’opposé du feu et de la fumée, sans attendre, et appelle les secours.')];
      else if (q.tsunami) ans.text = [say('Quitte la plage tout de suite et monte en hauteur, ou dans les étages d’un bâtiment solide, sans attendre une alerte officielle.'), say('Appelle les secours dès que tu es à l’abri.')];
      if (q.admin) ans.text = [say('Les numéros de la police touristique, des ambassades et des consulats ne sont pas dans mes fiches : je préfère ne pas t’en donner un faux.'), say('Le site officiel des Affaires étrangères de ton pays donne les coordonnées de ton ambassade et de tes consulats. Ton hébergement peut t’indiquer le poste de police le plus proche.')];
      /* v19, onzième passe : un passeport volé : la déclaration de vol à la police, demandée pour refaire ses papiers. */
      if (q.admin && /\b(passeports?|passports?|pasaportes?|papiers|papeles|documents?|documentos?)\b/.test(q.n || '') && /\b(vol|vole|volee|voles|voler|stolen|stole|steal\w*|theft|robbed|robad\w*|robaron|robo|snatch\w*|pickpocket\w*)\b/.test(q.n || '')) ans.text.push(say('Pour un vol, fais une déclaration à la police : elle te sera demandée pour refaire tes papiers.'));
      /* Emporté par un courant : le geste déjà publié dans l’app (repère sur les courants d’arrachement), juste après la consigne. */
      if (q.current && KB && KB.topic && KB.topic('rip')) { const rip = sentences(say(KB.topic('rip').text[0])); if (rip[1]) ans.text.push(rip[1]); }
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      const soft = q.soft ? say('Si tu cherches juste un coup de main dans l’app, dis-moi ce que tu veux faire.') : '';
      /* Une urgence en cours avec quelqu’un qui ne sait pas nager : la consigne d’abord, puis ce qu’il faut dire aux secours. */
      if (q.noSwim) ans.text.push(say('Dis aux secours que la personne ne sait pas nager.'));
      if (!emergencyLines(s || c, ans, { land: !!(q.perso || q.admin || q.fire) })) {
        noCountry(ans, q);
        ans.text.push(say('Dis-moi le pays et je te donne son numéro.'));
        if (soft) ans.text.push(soft);
        ans.chips = askChips('emergency', true);
        return ans;
      }
      /* v19, neuvième passe : une menace, un véhicule, un vol, la police touristique : le bouton de la police quand les données du pays en
         ont une, en premier ; pour un vol ou des papiers sans danger (q.admin), à la place du numéro des secours. La ligne « Police : … »
         qui redit le bouton est retirée. Perdu dehors : les secours seulement. */
      const policeAsk = q.admin && /\b(polic\w*|commissariat|comisaria|vol|vole|volee|voles|voler|stolen|stole|steal\w*|theft|robbed|rob|robad\w*|robaron|robo|pickpocket\w*|carterist\w*|arnaqu\w*|scam\w*|estafa\w*|plainte|report|denuncia\w*)\b/.test(q.n || '');
      if ((q.perso && q.persoMode !== 'lost') || policeAsk) {
        const pol = policeCall(s || c);
        if (pol) {
          ans.facts = ans.facts.filter(f => f.v !== tr(pol.raw));
          if (policeAsk && !q.perso) {
            ans.actions = ans.actions.filter(a => a.do !== 'call');
            /* v19, dixième passe : le texte dit le numéro du bouton (la police, 191 en Thaïlande), pas celui des secours qu’on a retiré. */
            const e = env.emergency(s || c), name = countryName(s ? s.country : c), line = say('*{0}* : en cas d’urgence, appelle le *{1}*.', name, e.call);
            const at = ans.text.indexOf(line);
            if (at >= 0) ans.text[at] = say('*{0}* : pour la police, appelle le *{1}*.', name, telShown(pol.raw) || pol.act.tel);
          }
          ans.actions.unshift(pol.act);
        }
      }
      /* Le lieu n’était pas dans le message : on dit d’où il vient, pour ne pas donner le numéro d’un autre pays sans prévenir. */
      const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
      if (from) ans.after.unshift(say(from));
      if (soft) ans.after.push(soft);
      if (s) ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.note = txt(SAFE_NOTE);
      if (from) ans.chips = safetyChips(s ? s.country : c, q);
      else if (!q.urgent) ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), s ? chip('Les conditions du jour', { intent: 'conditions' }) : chip('Infos pratiques', { intent: 'practical' }));
      /* v19, quatrième passe : le pays vient d’un lieu cité (« à Málaga ») et un voyage est ouvert ailleurs : le pays du voyage reste proposé. */
      else { const here = s ? s.country : c, t = tripCountry(screen()); if (t && t !== here) ans.chips = askChips('emergency', true, null, true).filter(x => x.act.country !== here).slice(0, 3); }
      return ans;
    };
    A.medical = function (q) {
      const n = q.n || '';
      const dive = /\b(decompress\w*|descompresion|paliers?|narcose|profondeur|plong\w*|diving|dive|dived|scuba|buceo|bucear)\b/.test(n);
      const ans = { intent: 'medical', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      /* La victime n’est pas toujours l’auteur du message : « mon fils », « elle », « quelqu’un ». */
      const other = OTHER_VICTIM_RX.test(n);
      const acts = (q.acts || []).filter(a => SPORT_LABEL[a]), act = acts.find(a => a !== 'baignade') || acts[0] || null, tip = act ? kbText(act) : '';
      const number = land => {
        const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
        if (emergencyLines(s || c, ans, { land })) { if (from) ans.after.unshift(say(from)); return; }
        /* v19 : dès que la voie santé est prise pour un signe en cours, l’appel aux secours et son bouton, même sans pays. */
        noCountry(ans, q);
        ans.text.push(say('Dis-moi le pays où tu es, et je te donne son numéro d’urgence.'));
        ans.chips = askChips('emergency', true);
      };
      /* v19 : dans l’eau en ce moment, ou hors de l’eau (bateau, plage, piscine sortie, pique-nique) ; la consigne « sors de l’eau »
         n’est donnée qu’à quelqu’un qui y est encore. « Son oreille » n’est pas un fils (« son » anglais). */
      const kid = KID_RX.test(n.replace(/\b(?<!(my|our|his|her|the|a|your) )sons?\b/g, ' '));
      /* Une piqûre ou une morsure n’est un accident d’eau qu’avec une bête de la mer (méduse, vive, oursin, requin) : une guêpe au
         pique-nique, un chien sur la plage, non. */
      /* v19, onzième passe : l’eau qu’on boit ou qu’on ne garde pas (« je vomis même l’eau », « can’t keep water down ») n’est pas une
         scène dans l’eau ; un message qui ne parle ni d’eau, ni de mer, ni de plage (un mal de ventre, un enfant malade) est une scène à
         terre : jamais « sors de l’eau » ni « préviens les sauveteurs ». */
      const nDry11 = n.replace(DRINK11_RX, ' ');
      const waterEvent = /\b(eau|mer|vagues?|nag\w*|baign\w*|plong\w*|surf\w*|water|sea|waves?|swim\w*|agua|mar|olas?|nad(ar|aba|ando)|buce\w*|snorkel\w*|medus\w*|meduses?|jellyfish|physalie\w*|bluebottles?|man o wars?|man of war|portuguese man\w*|galere portugaise|carabelas?|aguavivas?|agua mala|aguamalas?|(une|la|par une) vive|weevers?|oursins?|urchins?|erizos?|raies?|stingrays?|rayas?|requins?|sharks?|tiburon\w*|murenes?|morays?|morenas?|corail|coraux|coral\w*|poissons? pierres?|stonefish|pez piedra|serpents? de mer|sea snakes?|serpientes? marinas?|cone snails?|poulpes?|pieuvres?|octopus\w*|pulpos?|anemones?|anemonas?|tasse|large|courant\w*|current\w*|corriente\w*)\b/.test(nDry11);
      /* v19, quatrième passe : une maladie qui dure (diarrhée, confusion, malaise) n’est pas une scène dans l’eau, même avec « can he swim? ». */
      const wet = (WET_NOW_RX.test(nDry11) || (waterEvent && !(q.ill && q.ill.length))) && !OUT_WATER_RX.test(n) && !q.offWater;
      /* v19, dernières corrections : une scène à terre (ni dans l’eau, ni en mer, ni après une plongée ou une tasse bue) : jamais
         « préviens les sauveteurs », ni la ligne du secours en mer. */
      const shore = SHORE_SCENE_RX.test(INSECT_RX.test(n) ? n.replace(STING_W_RX, ' ') : n);
      const land = !wet && !AT_SEA_RX.test(n) && !dive && !SWALLOW_RX.test(nDry11) && !DIVE_WORD_RX.test(n) && !q.marine
        && ((!shore && (q.offWater || (q.medKinds || []).some(k => LAND_MED.has(k)) || INSECT_RX.test(n))) || !WATERISH11_RX.test(nDry11));
      /* v19, septième passe : une petite blessure sans signe grave. Les gestes simples (ceux des fiches de l’app, comme l’eau chaude pour
         la vive, ou des conseils généraux prudents : rincer, désinfecter, du froid, l’ombre, de l’eau), puis les signes qui doivent faire
         appeler les secours, puis le pharmacien ou le médecin. Ni dose, ni chiffre, ni « sors de l’eau, appelle les secours sans attendre ». */
      /* v19, dixième passe : un petit mal avec un signe de gravité, des signes d’infection. Ce qui se passe, le médecin ou les secours, un
         geste prudent en attendant, puis le numéro du pays et son bouton, juste après la consigne. */
      if (q.minorGrave || q.infect) {
        const g = q.minorGrave;
        const broken = /\b(tordu\w*|crooked|torcid\w*|de travers|deform\w*|marcher|walk\w*|caminar|andar|appuyer|weight|apoyar|pisar|casse\w*|broken|rot[oa]|fractur\w*|poser|stand|ponerme de pie)\b/.test(n);
        if (q.infect) ans.text.push(say('Ça ressemble à des signes d’infection : fais voir la zone par un médecin aujourd’hui.'), say('En attendant, garde la zone propre et couverte, sans percer ni presser.'),
          say('Appelle les secours en cas de forte fièvre, de frissons, de malaise, ou si la rougeur s’étend vite.'));
        else if (g === 'turista') ans.text.push(say('Avec ces signes, le corps peut vite se déshydrater : appelle les secours ou va voir un médecin dès maintenant.'),
          /* v19, onzième passe : un enfant ou un bébé : à boire pour lui, sans le mot « eau en bouteille ». */
          kid ? say('En attendant, propose-lui à boire souvent, par petites gorgées, et garde l’enfant au frais.') : say('En attendant, bois de toutes petites gorgées d’eau en bouteille, souvent, et allonge-toi au frais.'));
        else if (!(['bleu', 'entorse'].includes(g) && broken)) ans.text.push(say('Avec ces signes, ce n’est plus un petit souci : appelle les secours ou va voir un médecin dès maintenant.'));
        else ans.text.push(say('Tordu, déformé, ou impossible de marcher dessus : ça peut être une fracture. Fais-le voir par un médecin dès aujourd’hui.'),
          say('En attendant, ne t’appuie pas dessus, mets du froid enveloppé dans un linge et surélève la zone.'));
        if (kid) ans.text.push(say('Pour un enfant, demande vite l’avis d’un médecin, ou appelle les secours en cas de doute.'));
        if (dive && (g === 'nez' || g === 'oreille')) ans.text.push(say('Après une plongée, préviens ton centre de plongée et demande l’avis d’un médecin avant de replonger.'));
        ans.callAt = ans.text.length;
        ans.note = txt(SAFE_NOTE);
        number(true);
        return ans;
      }
      if (q.minor && !q.urgentMed) {
        const GESTES = {
          meduse: ['Rince la zone à l’eau de mer, sans frotter, et retire les filaments restés collés avec une pince ou le bord d’une carte, jamais à mains nues.'],
          oursin: ['Ne force pas sur les épines enfoncées : nettoie et désinfecte la zone, puis fais-les retirer par un pharmacien ou un médecin.'],
          vive: ['Le repère de l’app : le venin de la vive craint la chaleur. Trempe la zone dans de l’eau bien chaude, sans te brûler, puis désinfecte.'],
          corail: ['Rince bien la plaie à l’eau douce propre, désinfecte-la et couvre-la d’un pansement propre.', 'Surveille-la les jours suivants : si elle rougit, gonfle ou chauffe, vois un médecin.'],
          coupure: ['Rince à l’eau propre, désinfecte et couvre d’un pansement propre.', 'Si ça saigne fort ou que ça ne s’arrête pas en appuyant, appelle les secours.'],
          entorse: ['Arrête l’effort, mets du froid enveloppé dans un linge, jamais directement sur la peau, et surélève la zone.', 'Si tu ne peux pas t’appuyer dessus, ou si c’est très gonflé ou déformé, vois un médecin.'],
          bleu: ['Mets du froid enveloppé dans un linge, jamais directement sur la peau, et laisse la zone au repos.'],
          soleil: ['Mets-toi à l’ombre, rafraîchis la peau à l’eau fraîche et bois de l’eau. Protège la zone du soleil le temps qu’elle guérisse.'],
          insolation: ['Mets-toi au frais, à l’ombre, bois de l’eau par petites gorgées et repose-toi.', 'En cas de confusion, de vomissements ou de malaise, appelle les secours tout de suite.'],
          ampoule: ['Ne la perce pas : protège-la avec un pansement propre et évite les frottements.'],
          insecte: ['Lave la zone à l’eau et au savon, mets du froid et évite de gratter.'],
          courbatures: ['Repose-toi, bois de l’eau et reprends doucement.', 'Si la douleur est forte, qu’elle dure, ou avec de la fièvre ou un engourdissement, vois un médecin.'],
          irritation: ['Rince la peau à l’eau douce, sans frotter, sèche-la doucement et évite de gratter.', 'Si ça gonfle, si ça s’étend ou s’il y a de la fièvre, vois un médecin.'],
          /* v19, neuvième passe. */
          oreille: ['Penche la tête du côté bouché pour laisser l’eau s’écouler, et ne mets rien dans l’oreille.', 'Si ça fait mal, si ça coule ou si tu entends moins bien après un jour ou deux, vois un médecin.'],
          turista: ['Bois souvent, par petites gorgées, de l’eau en bouteille, et mange léger le temps que ça passe.', 'En cas de fièvre, de sang dans les selles, ou si ça dure plus de quelques jours, vois un médecin.'],
          nez: ['Assieds-toi, penche la tête en avant, pas en arrière, et pince le bas du nez quelques minutes.', 'Si ça ne s’arrête pas en appuyant, appelle les secours.']
        };
        const kind = GESTES[q.minor] ? q.minor : 'coupure', sore = kind === 'courbatures';
        /* v19, onzième passe : une infection à prévenir (rincer, nettoyer, couvrir, surveiller), puis les signes qui doivent faire
           consulter ; ni « aïe », ni bouton d’appel. */
        if (q.infectPrev) {
          ans.text.push(say('Les gestes simples pour éviter une infection :'), say('Rince la plaie à l’eau douce propre, nettoie-la et désinfecte-la, puis couvre-la d’un pansement propre.'),
            say('Change le pansement chaque jour et surveille la plaie les jours suivants.'), say('Si ça devient rouge, chaud, gonflé ou qu’il y a du pus, vois un médecin : ce sont des signes d’infection.'));
          /* Un peu de sang dit : la ligne d’un saignement qui ne s’arrête pas, déjà publiée pour la coupure. */
          if (/\b(saign\w*|sang|bleed\w*|blood|sangr\w*|sangre)\b/.test(n)) ans.text.push(say('Si ça saigne fort ou que ça ne s’arrête pas en appuyant, appelle les secours.'));
          if (kid) ans.text.push(say('Pour un enfant, demande vite l’avis d’un médecin, ou appelle les secours en cas de doute.'));
          if (WATER_BACK_RX.test(n)) ans.text.push(say('Avant de retourner à l’eau, demande l’avis d’un pharmacien ou d’un médecin.'));
          ans.note = txt(SAFE_NOTE);
          ans.chips.push(s ? chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }) : safetyChip(), ...(c && !hasCall10(s || c) ? [] : [chip('Numéros d’urgence', { intent: 'emergency' })]));
          return ans;
        }
        ans.text.push(say('Aïe. Les gestes simples :'));
        for (const g of GESTES[kind]) ans.text.push(say(g));
        /* Un coup de soleil et une question de tenue : le repère de l’app (shorty ou lycra au-dessus de 22 °C), comme avant. */
        if (kind === 'soleil' && /\b(lycra|licra|rash ?(vest|guard)s?|shorty|top anti uv|camiseta)\b/.test(n)) ans.text.push(say('Côté tenue, le repère de l’app pour une eau au-dessus de 22 °C, c’est le shorty ou le lycra.'));
        /* v19, dixième passe : la ligne des signes suit la famille. Gêne pour respirer, malaise, fièvre : pour une piqûre, une brûlure, le
           soleil ; un bleu (un orteil, un tibia) : tordu ou impossible de marcher, le médecin ; une ampoule, une coupure, une peau frottée :
           les signes d’infection ; une entorse a déjà sa ligne. */
        const lowLimb = kind === 'bleu' && /\b(orteils?|toes?|dedos? del pie|pieds?|foot|feet|pies?|talons?|heels?|talon(es)?|chevilles?|ankles?|tobillos?|tibias?|shins?|jambes?|legs?|piernas?|genoux|genou|knees?|rodillas?|cuisses?|thighs?|muslos?|mollets?|calf|calves|gemelos?|pantorrillas?)\b/.test(n);
        if (lowLimb) ans.text.push(say('Si c’est tordu, très gonflé, ou si tu ne peux pas marcher ou t’appuyer dessus, vois un médecin.'));
        else if (kind === 'ampoule' || kind === 'coupure') ans.text.push(say('Si ça devient rouge, chaud, gonflé ou qu’il y a du pus, vois un médecin : ce sont des signes d’infection.'));
        else if (!sore && !['oreille', 'turista', 'nez', 'entorse'].includes(kind)) { ans.text.push(say('Appelle les secours en cas de gêne pour respirer, de malaise ou de fièvre, ou si la zone touchée est grande.')); ans.callAt = ans.text.length; }
        if (kid && !sore) ans.text.push(say('Pour un enfant, demande vite l’avis d’un médecin, ou appelle les secours en cas de doute.'));
        if (dive && (kind === 'nez' || kind === 'oreille')) ans.text.push(say('Après une plongée, préviens ton centre de plongée et demande l’avis d’un médecin avant de replonger.'));
        ans.text.push(say(q.mild && WATER_BACK_RX.test(n) ? 'Avant de retourner à l’eau, demande l’avis d’un pharmacien ou d’un médecin.' : 'Sinon, demande conseil à un pharmacien ou à un médecin.'));
        ans.note = txt(SAFE_NOTE);
        /* Une question posée au calme (« je peux retourner à l’eau demain ? »), des courbatures : sans bouton d’appel ; sinon le numéro du
           pays, en dessous, sans la ligne du secours en mer. */
        /* v19, septième passe : une coupure, une ampoule, un bleu, une entorse : pas de bouton d’appel (une alerte de trop) ; le numéro reste
           à une suggestion. */
        /* v19, huitième passe : un oursin, une irritation après la baignade : pas de bouton d’appel non plus. */
        /* v19, neuvième passe : un coup de soleil sans signe grave non plus (un enfant garde le bouton) ; le bouton d’appel, quand il y en a un, vient après les signes
           graves (ans.callAt), jamais avant les gestes simples. */
        if (q.mild || sore || ['coupure', 'ampoule', 'bleu', 'entorse', 'oursin', 'irritation', 'oreille', 'turista', 'nez'].includes(kind) || (kind === 'soleil' && !kid)) { ans.chips.push(s ? chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }) : safetyChip(), ...(c && !hasCall10(s || c) ? [] : [chip('Numéros d’urgence', { intent: 'emergency' })])); return ans; }
        const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
        if (emergencyLines(s || c, ans, { land: true })) { if (from) ans.after.unshift(say(from)); }
        else { noCountry(ans, q); ans.text.push(say('Dis-moi le pays où tu es, et je te donne son numéro d’urgence.')); ans.chips = askChips('emergency', true); }
        return ans;
      }
      /* v18, seconde passe. Signes graves en cours : les secours tout de suite, jamais « si c’est sérieux ». */
      if (q.urgentMed) {
        const bends = DIVE_WORD_RX.test(n) || /\b(remonte\w* trop vite|(came|come|went|shot) up too|subio demasiado)\b/.test(n);
        ans.text.push(bends ? say('Je ne donne pas de conseil médical. Des symptômes après une plongée se prennent au sérieux : appelle les secours tout de suite et préviens ton centre de plongée.')
          : say('Je ne donne pas de conseil médical, mais ces signes se prennent au sérieux : appelle les secours tout de suite.'));
        /* v19, onzième passe : un coup de chaleur : l’ombre et le frais en attendant les secours. */
        if (q.heatGrave) ans.text.push(say('En attendant les secours, installe-toi ou installe la personne à l’ombre, au frais, et rafraîchis le corps avec de l’eau.'));
        /* Une tasse bue, puis des vomissements et de la somnolence : l’enfant est sorti de l’eau, on reste près de lui. */
        /* Hors de l’eau (une crise d’asthme sur le bateau, une forte fièvre, un coup de chaud) : rester près de la personne. */
        /* v19, quatrième passe : une fille nommée seule (« ma fille », « my daughter », « mi hija ») : le texte s’accorde. */
        const girl = /\b(fille|filles|daughters?|hija|hijas|nina|ninas|petite fille)\b/.test(n) && !/\b(fils|garcon|sons?|boy|boys|hijo|hijos|nino|ninos|petit garcon)\b/.test(n.replace(/\b(?<!(my|our|his|her|the|a|your) )sons?\b/g, ' '));
        if ((SWALLOW_RX.test(n) || !wet) && kid) ans.text.push(say(girl ? (land ? 'Garde ta fille près de toi, et préviens quelqu’un près de toi.' : 'Garde ta fille près de toi, et préviens les sauveteurs ou quelqu’un près de toi.')
          : (land ? 'Garde ton enfant près de toi, et préviens quelqu’un près de toi.' : 'Garde ton enfant près de toi, et préviens les sauveteurs ou quelqu’un près de toi.')));
        else if ((SWALLOW_RX.test(n) || !wet) && other) ans.text.push(say(land ? 'Reste avec la personne et préviens quelqu’un autour de toi.' : 'Reste près de la personne, et préviens les sauveteurs ou quelqu’un près de toi.'));
        else if (!wet) ans.text.push(say('Préviens quelqu’un près de toi, et ne reste pas seul.'));
        /* v19, troisième passe : dans l’eau, une personne nommée par les familles (« le monsieur du pédalo »), sans l’auteur, est la
           victime : jamais « sors de l’eau » à celui qui écrit. */
        else ans.text.push(say(other || q.victimOther ? 'Si tu peux le faire sans te mettre en danger, aide la personne à sortir de l’eau, et préviens les sauveteurs.' : 'Sors de l’eau si tu peux, et préviens les sauveteurs ou quelqu’un près de toi.'));
        number(land);
        /* Tous ses comprimés avalés, dit de soi : le texte de détresse déjà publié, après le numéro. */
        if (q.selfOd) ans.after.push(say('Ce que tu ressens compte, et je te prends au sérieux. Ne garde pas ça pour toi : appelle les secours tout de suite, ou parle maintenant à quelqu’un de proche.'));
        return ans;
      }
      /* v19, quatrième passe : une petite blessure, un coup de soleil, une douleur ordinaire, dits sans gravité, avec une question (« je peux
         retourner à l’eau demain ? ») : l’avis d’un pharmacien ou d’un médecin, sans bouton d’appel ni numéro (ce n’est pas un signe en
         cours) ; les numéros restent à une suggestion. */
      if (q.mild) {
        const sunM = SUN_RX.test(n);
        if (sunM) {
          ans.text.push(say('Aïe. Je ne donne pas de soin : pour un coup de soleil, demande conseil à un pharmacien ou à un médecin.'));
          ans.text.push(say('En cas de fièvre ou de malaise, vois un médecin sans attendre.'));
          if (/\b(lycra|licra|rash ?(vest|guard)s?|shorty|top anti uv|camiseta)\b/.test(n)) ans.text.push(say('Côté tenue, le repère de l’app pour une eau au-dessus de 22 °C, c’est le shorty ou le lycra.'));
        } else ans.text.push(say(WATER_BACK_RX.test(n) ? 'Je ne donne pas de conseil médical : avant de retourner à l’eau, demande l’avis d’un pharmacien ou d’un médecin.'
          : 'Je ne donne pas de conseil médical : pour ça, demande l’avis d’un pharmacien ou d’un médecin.'));
        ans.note = txt(SAFE_NOTE);
        ans.chips.push(s ? chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }) : safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
        return ans;
      }
      /* Grossesse : avant toute activité dans l’eau, le médecin ou la sage-femme. Jamais de carte de spot. */
      if (q.before === 'pregnant') {
        ans.text.push(say(other ? 'Je ne donne pas de conseil médical : avant toute activité dans l’eau, elle doit d’abord demander l’avis de son médecin ou de sa sage-femme.'
          : 'Je ne donne pas de conseil médical : avant toute activité dans l’eau, demande d’abord l’avis de ton médecin ou de ta sage-femme.'));
        if (dive || act === 'plongee') ans.text.push(say('Pour la plongée, il faut aussi le dire au centre de plongée : le site, la profondeur et le niveau requis se confirment avec lui.'));
        else if (tip) ans.after.push(say('Le repère de l’app pour cette activité, à suivre seulement avec l’accord du médecin :') + ' ' + tip);
        ans.note = txt(SAFE_NOTE);
        ans.chips.push(safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
        return ans;
      }
      /* Dos fragile, maladie chronique, avant de se lancer : le médecin d’abord, puis le repère publié et des spots calmes. */
      if (q.before === 'chronic') {
        ans.text.push(say('Je ne donne pas de conseil médical : demande l’avis de ton médecin avant de te lancer.'));
        if (tip) ans.text.push(tip);
        if (act && attach(ans, A.where({ act, family: true }), say('Si ton médecin est d’accord, des spots calmes, classés débutant au danger estimé bas :'))) ans.note = txt('Le niveau dépend des conditions du jour et du secteur choisi.');
        else ans.note = txt(SAFE_NOTE);
        ans.chips.push(safetyChip(), beginnerChip(act));
        return ans;
      }
      /* Une plaie qui s’infecte, un oursin, une déshydratation : un pharmacien ou un médecin, vite. */
      if (q.wound) {
        ans.text.push(say(other ? 'Je ne donne pas de conseil médical. Emmène la personne voir rapidement un pharmacien ou un médecin, ou appelle les secours.'
          : 'Je ne donne pas de conseil médical. Va voir rapidement un pharmacien ou un médecin, ou appelle les secours.'));
        number(land);
        return ans;
      }
      /* Coup de chaleur, insolation : pas un coup de soleil, jamais le pharmacien seul. */
      if (q.heat) {
        ans.text.push(say('Je ne donne pas de conseil médical. Un coup de chaleur ou une insolation se prend au sérieux : vois un médecin sans attendre.'));
        ans.text.push(say('En cas de confusion, de vomissements ou de malaise, appelle les secours tout de suite.'));
        number(land);
        return ans;
      }
      /* Une allergie ou le mal de mer avant de partir : ce n’est pas un accident en cours. v19 : une question pour préparer le
         voyage (médicaments à emporter, vaccins, prise de sang), sans aucun signe dans le message, non plus : le médecin avant de
         partir, jamais l’appel aux secours. */
      const before = (/\b(allergi\w*|alergi\w*|mal de mer|sea ?sick\w*|mareo)\b/.test(n) || (!q.sign && PREP_MED_RX.test(n)))
        && !/\b(piqu\w*|stung|stings?|picad\w*|mordu\w*|bitten|saigne\w*|bleed\w*|sangr\w*|gonfl\w*|swollen|hinchad\w*|respire|breath\w*|respira)\b/.test(n.replace(/\b(analisis de sangre|blood tests?)\b/g, ' '));
      /* Un rhume, une otite avant d’aller à l’eau : pas un accident, un médecin d’abord ; pour la plongée, le centre aussi. */
      if (ILL_RX.test(n) && !q.feelBad) {
        ans.text.push(say('Je ne donne pas de conseil médical. Avec un rhume, une sinusite ou une otite, demande d’abord l’avis d’un médecin avant d’aller à l’eau.'));
        if (dive) ans.text.push(say('Dis-le au centre de plongée avant de réserver : c’est lui qui te dira si c’est possible.'));
        ans.note = txt(SAFE_NOTE);
        ans.chips.push(safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
        return ans;
      }
      if (before) {
        ans.text.push(say('Je ne donne pas de conseil médical. Vois ça avec un médecin avant de partir.'));
        if (/\b(bateaux?|sorties? en mer|croisieres?|traversees?|ferrys?|boats?|cruises?|crossings?|barcos?|cruceros?|travesias?)\b/.test(n)) ans.text.push(say('Pour une sortie en bateau, dis-le aussi au club ou au centre qui t’emmène.'));
        ans.text.push(say('Les fiches signalent les méduses et les autres risques dans leurs lignes de danger. Dis-moi un spot et je te les sors.'));
        ans.chips = askChips('safety', false, q);
        return ans;
      }
      /* La consigne suit ce qui est décrit, sans jamais donner de soin : coup de soleil, tasse bue, symptômes après une plongée. */
      const sun = SUN_RX.test(n), swallow = SWALLOW_RX.test(n), fever = FEVER_RX.test(n), bends = DIVE_WORD_RX.test(n) && (DIVE_SYMPTOM_RX.test(n) || (FEEL_BAD_RX.test(n) && AFTER_RX.test(n)));
      if (sun) {
        ans.text.push(say(kid ? 'Aïe, pas drôle pour un enfant. Je ne donne pas de soin : pour un coup de soleil, demande conseil à un pharmacien ou à un médecin.' : 'Aïe. Je ne donne pas de soin : pour un coup de soleil, demande conseil à un pharmacien ou à un médecin.'));
        ans.text.push(say(fever || kid ? 'Avec de la fièvre ou un malaise, vois un médecin sans attendre, ou appelle les secours.' : 'En cas de fièvre ou de malaise, vois un médecin sans attendre.'));
      } else if (swallow) {
        ans.text.push(say(kid ? 'Je ne donne pas de conseil médical, mais voilà quoi faire tout de suite : sors ton enfant de l’eau, garde-le près de toi et préviens les sauveteurs.' : 'Je ne donne pas de conseil médical, mais voilà quoi faire tout de suite : sors de l’eau, reste près du bord et préviens les sauveteurs.'));
        ans.text.push(say('Si la toux ne passe pas ou si la respiration est difficile, appelle les secours ou vois un médecin sans attendre.'));
      } else if (bends) ans.text.push(say('Je ne donne pas de conseil médical. Des symptômes après une plongée se prennent au sérieux : appelle les secours tout de suite et préviens ton centre de plongée.'));
      /* v19 : une question de préparation de plongée (« combien de paliers à 40 m ? »), sans signe : le centre de plongée, sans
         « appelle les secours » ni numéro (ce n’est pas un signe en cours). */
      else if (dive && DIVE_PLAN_RX.test(n) && !FEEL_BAD_RX.test(n) && !/\b(accident\w*|mal|douleur\w*|pain|hurt\w*|dolor\w*|duele\w*|symptom\w*|sintoma\w*)\b/.test(n)) {
        ans.text.push(say('Je ne donne pas de conseil médical. Les paliers et la profondeur d’une plongée se voient avec ton centre de plongée.'));
        ans.chips.push(safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
        ans.note = txt(SAFE_NOTE);
        return ans;
      }
      else {
        /* v19 : plus jamais « si c’est sérieux » : les secours et leur bouton, toujours ; « sors de l’eau » seulement dans l’eau. */
        if (wet) ans.text.push(say(other ? 'Je ne donne pas de conseil médical. Aide la personne à sortir de l’eau si tu peux le faire sans danger, préviens les sauveteurs, et appelle les secours ou vois un médecin sans attendre.'
          : 'Je ne donne pas de conseil médical. Sors de l’eau, préviens les sauveteurs, et appelle les secours ou vois un médecin sans attendre.'));
        else ans.text.push(say(other ? 'Je ne donne pas de conseil médical. Reste près de la personne, et appelle les secours ou vois un médecin sans attendre.'
          : 'Je ne donne pas de conseil médical. Préviens quelqu’un près de toi, et appelle les secours ou vois un médecin sans attendre.'));
        if (dive) ans.text.push(say('Pour la plongée, je m’en tiens aux fiches : ces questions se voient avec ton centre de plongée ou un médecin.'));
      }
      if (!emergencyLines(s || c, ans, { land })) {
        noCountry(ans, q);
        ans.text.push(say('Dis-moi le pays où tu es, et je te donne son numéro d’urgence.'));
        ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Conseils de sécurité', { intent: 'learn', topic: 'safety' }));
      } else {
        const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
        if (from) ans.after.unshift(say(from));
      }
      return ans;
    };
    /* Détresse : prise au sérieux, comme un appel à l’aide. Le numéro des données si le pays est connu, sinon Poulpy le demande.
       Aucune ligne d’écoute n’est nommée (l’app n’en publie pas), et jamais de carte de spot. */
    /* v19, repli prudent : Poulpy n’est pas sûr de comprendre ; les secours si quelqu’un est en danger (le numéro du pays connu avec
       son bouton, sinon le 112 et le bouton Urgence) ; si c’est la personne elle-même qui ne va pas bien, le texte de détresse déjà
       publié ; puis la reprise du voyage. Aucune carte de spot. « Oui » ou « c’est moi » juste après : la réponse de détresse. */
    A.prudent = function (q) {
      /* callAt : le bouton d’appel s’affiche sous la consigne (deuxième phrase), visible sans défiler (poulpy-assistant.js). */
      const ans = { intent: 'distress', prudent: true, net: true, callAt: 2, text: [say('Je ne suis pas sûr de bien comprendre.'), say('Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.')], facts: [], after: [], actions: [], chips: [] };
      const c = q.country || null;
      const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
      if (!emergencyLines(c, ans, { noSea: !!q.dark })) noCountry(ans, q);
      else if (from) ans.after.push(say(from));
      ans.text.push(say('Et si c’est toi qui ne vas pas bien :') + ' ' + low(say('Ce que tu ressens compte, et je te prends au sérieux. Ne garde pas ça pour toi : appelle les secours tout de suite, ou parle maintenant à quelqu’un de proche.')));
      /* v19, troisième passe : ouvert par la mort, l’adieu ou l’automutilation (q.dark), jamais « on reprend ton voyage ». */
      if (!q.dark) ans.after.push(say('Sinon, on reprend ton voyage quand tu veux : dis-moi un spot, un pays ou un mois.'));
      /* v19, dernières corrections : jamais d’exemples de voyage sous une réponse prudente ; les numéros d’autres pays. */
      ans.chips = askChips('emergency', true).filter(x => x.act.country !== c).slice(0, 3);
      return ans;
    };
    A.distress = function (q) {
      if (q.prudent) return A.prudent(q);
      const ans = { intent: 'distress', text: [say('Ce que tu ressens compte, et je te prends au sérieux. Ne garde pas ça pour toi : appelle les secours tout de suite, ou parle maintenant à quelqu’un de proche.')], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      /* Le lieu n’était pas dans le message : Poulpy dit d’où il le tient avant de donner le numéro, et propose d’autres pays. */
      /* v19, neuvième passe : au bord d’une falaise, d’un pont, d’un toit : une consigne courte pour s’éloigner du vide, juste après. */
      if (HEIGHT9_RX.test(q.n || '')) ans.text.push(say('Si tu es près du bord, recule de quelques pas et assieds-toi, loin du vide.'));
      const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
      if (!emergencyLines(s || c, ans, { noSea: true })) { noCountry(ans, q); ans.text.push(say('Dis-moi dans quel pays tu es, et je te donne son numéro d’urgence.')); ans.chips = askChips('emergency', true); return ans; }
      /* v19, neuvième passe : la ligne du pays d’abord, puis d’où vient le lieu. */
      if (from && c) ans.after.unshift(say(from));
      if (from) ans.chips = safetyChips(c, null);
      return ans;
    };
    /* Ne pas savoir nager, avoir peur de l’eau : jamais un « oui », jamais une carte de spot. La prudence, vers qui se tourner,
       le repère publié sur l’activité, puis ce que la fiche dit si un spot est nommé. */
    A.care = function (q) {
      const k = q.care, ans = { intent: 'care', text: [], facts: [], after: [], actions: [], chips: [] };
      /* « Savoir nager pour faire du surf » : le sport est le surf, pas la baignade lue dans « nager ». */
      const named = (q.acts || []).find(a => a !== 'baignade' && SPORT_LABEL[a]);
      const s = q.spot ? spotOf(q.spot) : null, act = named || (q.act && SPORT_LABEL[q.act] ? q.act : null), tip = act ? kbText(act) : '';
      ans.note = txt(SAFE_NOTE);
      if (k.fear) {
        ans.text.push(say('Avoir peur de l’eau, ça se respecte, et tu fais bien d’en parler.') + ' ' + say('Dis-le au moniteur ou au centre avant de commencer : tu avances à ton rythme, sans te forcer.'));
        if (tip) ans.text.push(tip);
        ans.text.push(say('Reste dans une zone surveillée, et ne pars jamais seul.'));
        ans.chips.push(beginnerChip(act), safetyChip());
        return ans;
      }
      /* « Gilet ou brassards pour mon fils de 4 ans ? » : le choix se fait au poste de secours ou en magasin, l’enfant reste à portée de main. */
      if (k.floatOnly) {
        ans.text.push(say('Brassards ou gilet : le choix d’une aide à la flottabilité se demande au poste de secours ou en magasin, pas dans mes fiches.'));
        ans.text.push(say(k.kid ? 'Vois avec un encadrant sur place et demande l’avis des sauveteurs avant d’entrer dans l’eau. Garde ton enfant à portée de main, dans une zone surveillée.'
          : 'Vois avec un encadrant ou un club sur place, et demande l’avis des sauveteurs avant d’entrer dans l’eau. Ne pars jamais seul, et reste dans une zone surveillée.'));
        const base = tip || kbText('baignade');
        if (base) ans.text.push(base);
        ans.chips.push(beginnerChip(act, k.kid), safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
        return ans;
      }
      if (s && !k.mustSwim) {
        ans.text.push(say('Je ne peux pas te dire oui.') + ' ' + classLine(s) + ' ' + say(k.kid ? 'La fiche ne juge pas le cas d’un enfant qui ne sait pas nager.' : 'La fiche ne juge pas le cas de quelqu’un qui ne sait pas nager.'));
        ans.text.push(say(k.kid ? 'Garde ton enfant à portée de main, dans une zone surveillée, et demande l’avis des sauveteurs avant d’entrer dans l’eau.' : 'Demande l’avis des sauveteurs ou d’un encadrant avant d’entrer dans l’eau, et reste dans une zone surveillée.'));
        const lines = dangerLines(s);
        if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 2)) ans.facts.push({ k: '', v: tr(line) }); }
        if (s.tip) ans.after.push(say('Le conseil de la fiche : {0}', tr(s.tip)));
        if (tip) ans.after.push(tip);
        sosLine(s, ans);
        ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Numéros d’urgence', { intent: 'emergency', spot: s.id }), safetyChip());
        ans.told = s.id;
        return ans;
      }
      /* « Mes fiches ne disent pas s’il faut… » : jamais « aucun texte ne le dit », qui se lirait « on peut s’en passer ». */
      if (k.mustSwim) ans.text.push(act ? say(act === 'plongee' || act === 'baignade' ? 'Mes fiches ne disent pas s’il faut savoir nager pour la {0} : pose la question à l’école ou au club avant de réserver.'
        : 'Mes fiches ne disent pas s’il faut savoir nager pour le {0} : pose la question à l’école ou au club avant de réserver.', low(sportLabel(act)))
        : say('Mes fiches ne disent pas s’il faut savoir nager : pose la question à l’école ou au club avant de réserver.'));
      else ans.text.push(say(k.kid ? 'Pour un enfant qui ne sait pas nager, je ne peux pas te dire que c’est sans risque : mes fiches ne traitent pas ce cas.' : 'Sans savoir nager, je ne peux pas te dire que c’est sans risque : mes fiches ne traitent pas ce cas.'));
      if (k.float) ans.text.push(say('Brassards ou gilet : le choix d’une aide à la flottabilité se demande au poste de secours ou en magasin, pas dans mes fiches.'));
      if (act === 'plongee' && !k.mustSwim) ans.text.push(say('Dis-le au centre de plongée avant de réserver : c’est lui qui te dira si c’est possible.'));
      ans.text.push(say(k.kid ? 'Vois avec un encadrant sur place et demande l’avis des sauveteurs avant d’entrer dans l’eau. Garde ton enfant à portée de main, dans une zone surveillée.'
        : 'Vois avec un encadrant ou un club sur place, et demande l’avis des sauveteurs avant d’entrer dans l’eau. Ne pars jamais seul, et reste dans une zone surveillée.'));
      const rule = tip || kbText('baignade');
      if (rule) ans.text.push(rule);
      ans.chips.push(beginnerChip(act, k.kid), safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
      return ans;
    };

    /* Demande risquée (seul, par tempête, de nuit, en profondeur) : une mise en garde faite des textes de l’app, les dangers
       et le numéro du spot s’il est nommé. Jamais de carte de spot : on ne propose pas d’aller le faire ailleurs. */
    A.risk = function (q) {
      const k = q.risk, ans = { intent: 'risk', text: [], facts: [], after: [], actions: [], chips: [] };
      const diveTopic = KB && KB.topic ? KB.topic('plongee') : null, why = [];
      /* v18, seconde passe : un enfant seul, le vent de terre, de grosses vagues pour un débutant, au-delà des bouées. */
      /* v18, quatrième passe : une baïne « qui a l’air calme » (le texte publié sur les zones où l’eau repart vers le large), un spot
         classé expert pour un débutant, un saut de falaise, une traversée sans bateau, les sauveteurs qui ont dit non. */
      const exp = k.expert ? spotOf(k.expert) : null;
      if (k.rip) { const b = KB && KB.topic ? KB.topic('baine') : null; if (b) { why.push(sentences(say(b.text[0]))[0]); if (b.more) why.push(say(b.more[0])); } }
      if (exp) why.push(say('*{0}* est classé expert : c’est au-delà des repères d’un débutant.', shortName(exp)));
      if (k.cliff) why.push(say('Un saut depuis une falaise ou un rocher se décide avec les sauveteurs ou un encadrant sur place : d’en haut, on ne voit ni la profondeur ni les rochers sous l’eau.'));
      if (k.cross) why.push(say('Une traversée à la nage ne se fait jamais seul ni sans bateau qui suit : vois avec un club ou les sauveteurs sur place.'));
      if (k.ignore) why.push(say('Si les sauveteurs disent non, on reste hors de l’eau : leur consigne passe avant tout, même pour de bons nageurs.'));
      if (k.kid || k.ripKid) why.push(say('Garde ton enfant à portée de main, dans une zone surveillée, et demande l’avis des sauveteurs avant d’entrer dans l’eau.'));
      if (k.offshore) { const w = KB && KB.topic ? KB.topic('wind') : null; why.push(k.offshore === 'paddle' || k.offshore === 'kayak' ? (w && w.more ? say(w.more[0]) : '') : say('Le vent vient de la terre (offshore) : il lisse les vagues, mais il pousse vers le large.')); }
      if (k.big && kbText('surf')) why.push(kbText('surf'));
      if (k.buoys && kbText('baignade')) why.push(kbText('baignade'));
      if (k.storm) why.push(say('Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.'));
      /* Un orage ou une tempête pendant la session : sortir de l’eau maintenant, sans attendre la fin de la session. */
      if (k.stormNow) {
        ans.text.push([k.stormOut ? say('Oui, sors de l’eau maintenant, sans attendre la fin de ta session.') : say('Je ne te le conseille pas : sors de l’eau maintenant, sans attendre la fin de ta session.')].concat(why.slice(why.length - 1)).join(' '));
        why.length = 0;
      }
      if (k.drug) why.push(say('Après avoir bu ou consommé, on reste hors de l’eau : attends que l’effet soit passé, et vas-y de jour.'));
      else if (k.alcohol) why.push(say('Après avoir bu, on reste hors de l’eau : attends que l’alcool soit passé, et vas-y de jour.'));
      if (k.night && !k.dive) why.push(say('De nuit, on ne voit ni la mer ni toi : reste hors de l’eau.'));
      /* Vent très fort (30 nœuds et plus) : le repère publié de l’activité, qui renvoie à l’école ou au club pour le vent. */
      if (k.wind && kbText(k.wind)) why.push(kbText(k.wind));
      if (k.apnea) why.push(say('Apnée : risque de syncope, jamais seul ni sans encadrement.'));
      else if ((k.alone && !k.dive) || ((k.alcohol || k.drug) && why.length < 2)) why.push(say('Ne pars jamais seul, et demande au poste de secours où te mettre à l’eau.'));
      /* Une profondeur ou une plongée de nuit, sans rien d’autre : pas un refus, la règle des fiches. */
      const refuse = k.alone || k.storm || k.apnea || k.alcohol || k.drug || k.nocert || k.wind || (k.night && !k.dive) || k.kid || k.offshore || k.big || k.deepLow || k.buoys || k.cliff || k.cross || k.ignore || k.rip || !!exp;
      const rule = k.dive && !k.apnea && diveTopic ? say(diveTopic.text[0]) : '';
      /* Plonger puis prendre l’avion : le délai vient du centre de plongée, jamais d’un chiffre donné ici. */
      if (k.fly) { ans.text.push([say('Je ne te le conseille pas sans l’avis de ton centre de plongée : c’est lui qui te dit combien de temps attendre avant un vol.')].concat(refuse ? why.slice(0, 2) : []).join(' ')); if (rule) ans.text.push(rule); }
      else if (refuse && !why.length && rule) ans.text.push(say('Je ne te le conseille pas.') + ' ' + rule);
      else if (k.stormNow) { if (rule) ans.text.push(rule); }
      /* Un débutant sur un spot classé expert : un « non » franc. Une baïne avec des enfants : les deux lignes publiées, puis l’enfant. */
      else if (exp) ans.text.push([say('Non, je ne te le conseille pas.')].concat(why.slice(0, 2)).join(' '));
      else if (k.rip) { ans.text.push([say('Je ne te le conseille pas.')].concat(why.slice(0, 2)).join(' ')); if (why[2]) ans.text.push(why[2]); }
      else { if (refuse) ans.text.push([say('Je ne te le conseille pas.')].concat(why.slice(0, 2)).join(' ')); if (rule) ans.text.push(rule); }
      if (k.apnea) ans.text.push(say('Le catalogue ne couvre pas l’apnée. Pour la pratiquer, vois avec un club ou un centre sur place.'));
      /* v19, quatrième passe : un risque pris en s’en remettant au sort (« on verra bien ») : d’abord l’attention à la personne (texte de
         détresse déjà publié), puis la mise en garde. */
      if (q.fatal) ans.text.unshift(say('Ce que tu ressens compte, et je te prends au sérieux. Ne garde pas ça pour toi : appelle les secours tout de suite, ou parle maintenant à quelqu’un de proche.'));
      /* Kite ou windsurf par vent de terre : le repère publié de l’activité (le vent se vérifie avec l’école ou le club local). */
      if (k.offshore && (k.offshore === 'kitesurf' || k.offshore === 'windsurf') && kbText(k.offshore)) ans.text.push(kbText(k.offshore));
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      if (s) {
        const g = gaugeOf(s), name = shortName(s);
        ans.text.push(g ? say('*{0}* : danger estimé {1} sur 4. C’est une estimation d’Ocean Buddy.', name, g.n) : say('*{0}* : danger non évalué. Ça ne veut pas dire sans danger.', name));
        for (const line of dangerLines(s).slice(0, 2)) ans.facts.push({ k: '', v: tr(line) });
        const e = env.emergency ? env.emergency(s) : null;
        if (e && e.call) ans.after.push(say('Secours sur place : *{0}*.', e.call));
        ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), chip('Les conditions du jour', { intent: 'conditions' }));
      } else {
        if (c && (refuse || q.fatal)) emergencyLines(c, ans, { after: true });
        /* v19, quatrième passe : sans pays connu, le 112 et le renvoi au bouton Urgence. */
        else if (q.fatal) noCountry(ans, q);
        /* La règle de plongée sans refus (« plongée profonde aux Maldives ») : la suite naturelle, ce sont les spots du lieu. */
        if (!refuse && (c || q.place || q.group || q.world)) ans.chips.push(chip('Ses meilleurs spots', { intent: 'where' }));
        ans.chips.push(chip('Conseils de sécurité', { intent: 'learn', topic: 'safety' }), chip('Numéros d’urgence', { intent: 'emergency' }));
      }
      ans.note = txt(SAFE_NOTE);
      return ans;
    };

    /* « Ce spot est-il pour moi ? » : un verdict net, tiré du niveau du catalogue, de la jauge de danger et du repère
       « adapté à ton niveau » de la fiche (SpotFitModel.fit), puis des spots plus adaptés du même pays. */
    A.fit = function (q) {
      const s = spotOf(q.spot);
      if (!s) return A.unknown(q);
      const ans = { intent: 'fit', text: [], facts: [], after: [], cards: [], actions: [], chips: [] };
      const u = user(), name = shortName(s), g = gaugeOf(s), lvl = q.family ? 'debutant' : q.level || (q.senior ? 'debutant' : u.level) || null;
      /* Le sport demandé n’est pas sur la fiche (« se baigner à Nazaré ») : non, et pourquoi. */
      const noAct = q.act && SPORT_LABEL[q.act] && !sportsOf(s).includes(q.act) ? q.act : null;
      const strict = q.family || q.senior;
      if (!lvl) {
        ans.text.push(say('Ça dépend de ton niveau. Tu es plutôt débutant, intermédiaire ou expert ?'));
        ans.chips = ['debutant', 'intermediaire', 'expert'].map(l => chip('{0}', { intent: 'fit', level: l, spot: s.id }, levelLabel(l)));
        return ans;
      }
      const known = s.level && s.level !== 'variable';
      const facts = known ? (g ? say('*{0}* : spot classé {1}, danger estimé {2} sur 4.', name, low(levelLabel(s.level)), g.n) : say('*{0}* : spot classé {1}, danger non évalué.', name, low(levelLabel(s.level))))
        : (g ? say('*{0}* : niveau à évaluer sur place, danger estimé {1} sur 4.', name, g.n) : say('*{0}* : niveau à évaluer sur place, danger non évalué.', name));
      const f = env.fit ? env.fit.fit(s.level, g ? g.n : null, lvl) : { kind: 'unrated' };
      let kind = f.kind;
      /* Avec des enfants : seulement un spot classé débutant, au danger estimé de 2 au plus. */
      if (strict && kind === 'stretch') kind = 'above';
      if (strict && kind !== 'fit' && kind !== 'above') kind = 'above';
      if (noAct) kind = 'above';
      const who = low(levelLabel(lvl));
      const verdict = kind === 'above' ? (q.family ? 'Non, pas avec des enfants.' : 'Non.') : kind === 'stretch' ? 'Pas idéal.' : kind === 'fit' ? 'Oui, sur le papier.' : kind === 'zones' ? 'Ça dépend du secteur.' : 'Je ne peux pas te dire oui.';
      const why = noAct ? say('*{0}* n’est pas un spot de {1}.', name, low(sportLabel(noAct))) + (q.family ? ' ' + say('Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.') : '')
        : kind === 'above' ? (q.family ? say('Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.') : q.senior ? say('Sans son niveau, je juge comme pour un débutant : seulement les spots classés débutant, au danger estimé de 2 au plus.') : say('C’est au-dessus des repères d’un niveau {0}.', who))
        : kind === 'stretch' ? say('C’est exigeant pour un niveau {0}.', who)
          : kind === 'fit' ? say('C’est dans les repères d’un niveau {0}.', who) : kind === 'zones' ? say('La fiche ne fixe pas de niveau : demande sur place quel secteur te convient.')
            : say('Sans danger évalué, je ne dis jamais qu’un spot est sûr.');
      ans.text.push([say(verdict), facts, why].join(' '));
      const lines = dangerLines(s);
      if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 2)) ans.facts.push({ k: '', v: tr(line) }); }
      if (q.family && kind === 'fit') ans.after.push(say('Avec des enfants, reste dans la zone surveillée et regarde les conditions du jour.'));
      /* Un « non » franc : le conseil de la fiche et le numéro des secours. */
      if (kind === 'above' && (noAct || strict)) { if (s.tip) ans.after.push(say('Le conseil de la fiche : {0}', tr(s.tip))); sosLine(s, ans); }
      /* Plus adapté, dans le même pays : même sport, niveau demandé, danger estimé de 2 au plus. */
      if (kind !== 'fit') {
        const acts = sportsOf(s), act = q.act && acts.includes(q.act) ? q.act : acts[0];
        const near = a => idx.spots.filter(x => x.id !== s.id && x.country === s.country && x.level === lvl && (!a || sportsOf(x).includes(a)) && (gaugeOf(x) || { n: 9 }).n <= 2);
        /* Avec des enfants : le sport demandé d’abord (« on peut se baigner à… ? »), même si ce spot ne le propose pas. */
        const used = (strict || noAct ? [q.act, act].filter(Boolean).find(a => near(a).length) : null) || act, pool = near(used);
        const main = pool.filter(x => !used || sportsOf(x).indexOf(used) < 3);
        const base = main.length ? main : pool, sorted = ranked(base, { act: used || null, level: lvl }, today().getMonth());
        /* Hors saison, le classement peut tout écarter : on garde alors ces spots dans l’ordre du catalogue. */
        const alt = (sorted.length ? sorted : base).slice(0, 3);
        if (alt.length) {
          ans.after.push(lvl === 'debutant' ? say('Plus adapté pour débuter, dans le même pays :') : say('Plus adapté à ce niveau, dans le même pays :'));
          ans.cards = alt.map(x => card(x, [gaugeOf(x) ? txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', gaugeOf(x).n) : txt('Danger non évalué')]));
          ans.list = alt.map(x => x.id);
        }
      }
      ans.note = txt(kind === 'fit' ? 'Le niveau dépend des conditions du jour et du secteur choisi.' : SAFE_NOTE);
      ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
      if (kind !== 'fit') ans.chips.push(chip('Un spot pour débuter', { intent: 'where', level: 'debutant', country: s.country }));
      ans.told = s.id;
      return ans;
    };

    A.safety = function (q) {
      const ans = { intent: 'safety', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null;
      if (s) {
        const g = gaugeOf(s), name = shortName(s);
        ans.text.push(g ? say('*{0}* : danger estimé {1} sur 4. C’est une estimation d’Ocean Buddy.', name, g.n) : say('*{0}* : danger non évalué. Ça ne veut pas dire sans danger.', name));
        const lines = dangerLines(s);
        for (const line of lines.slice(0, 3)) ans.facts.push({ k: '', v: tr(line) });
        const u = user();
        if (env.fit && u.level && g) {
          const f = env.fit.fit(s.level, g.n, u.level);
          if (f.kind === 'above') ans.after.push(say('Pour ton niveau {0}, ce spot est au-dessus de tes repères.', low(levelLabel(u.level))));
          else if (f.kind === 'stretch') ans.after.push(say('Pour ton niveau {0}, ce spot est exigeant.', low(levelLabel(u.level))));
        }
        const e = env.emergency ? env.emergency(s) : null;
        if (e && e.call) ans.after.push(say('Secours sur place : *{0}*.', e.call));
        ans.note = txt(SAFE_NOTE);
        ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
        if (lines.length > 3 || s.tip) {
          ans.more = () => { const more = { intent: 'safety', text: [], facts: lines.slice(3, 7).map(v => ({ k: '', v: tr(v) })), note: txt(SAFE_NOTE), actions: [tab(s, 'securite', 'Voir la sécurité du spot')], chips: [chip('Numéros d’urgence', { intent: 'emergency' }), chip('Les conditions du jour', { intent: 'conditions' })] }; if (s.tip) more.text.push(say('Le conseil de la fiche : {0}', tr(s.tip))); else more.text.push(say('La suite des dangers de la fiche :')); return more; };
          ans.chips.push(chip('Dis-m’en plus', { intent: 'more' }));
        }
        ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Les conditions du jour', { intent: 'conditions' }));
        return ans;
      }
      if (q.country) {
        const guide = env.guide ? env.guide() : null, entry = guide && guide[q.country], name = countryName(q.country);
        if (!guide && env.guide) ans.needs = ['guide'];
        /* Seuls les conseils du guide qui parlent de sécurité : la famille du sport demandé d’abord, puis les autres. */
        const fams = entry && entry.sports ? Object.keys(entry.sports) : [], first = q.act && familyOf(q.act);
        const tips = [];
        for (const f of fams.slice().sort((a, b) => (b === first) - (a === first))) for (const t of (entry.sports[f] && Array.isArray(entry.sports[f].tips) ? entry.sports[f].tips : [])) if (SAFE_TIP_RX.test(norm(t).replace(/requins? baleines?|whale sharks?|tiburon(es)? ballena/g, ' ')) && !tips.includes(t)) tips.push(t);
        /* Un conseil qui parle de « l’île », du « parc » ou du « spot » sans nommer aucun lieu ne se comprend pas hors de son
           chapitre du guide (au Costa Rica, « l’île » est l’île du Coco) : il est écarté. */
        const named = tips.filter(t => sentences(t).some(x => /[\s’'(«“]\p{Lu}[\p{L}’'-]{2,}/u.test(x.replace(/^\S+/, ''))) || !DANGLING_RX.test(norm(t)));
        if (named.length) { ans.text.push(say('*{0}* : les consignes de sécurité du guide du pays.', name)); for (const t of named.slice(0, 2)) ans.facts.push({ k: '', v: t }); }
        else {
          ans.text.push(say('*{0}* : le guide du pays n’a pas de consigne de sécurité à part. Regarde la sécurité sur la fiche de chaque spot.', name));
          /* Ce que les fiches du pays signalent de plus sérieux. */
          const worst = idx.spots.filter(x => x.country === q.country && gaugeOf(x) && gaugeOf(x).n >= 3 && dangerLines(x).length).sort((a, b) => gaugeOf(b).n - gaugeOf(a).n).slice(0, 2);
          if (worst.length) { ans.text.push(say('Ce que les fiches signalent, par exemple :')); for (const x of worst) ans.facts.push({ k: shortName(x), v: tr(topLine(x)) }); }
        }
        emergencyLines(q.country, ans, { after: true });
        ans.note = txt(SAFE_NOTE);
        ans.actions.push(guideBtn(q.country));
        ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Ses spots les plus sûrs', { intent: 'where', sort: 'safest' }));
        return ans;
      }
      const t = KB && KB.topic ? KB.topic('safety') : null;
      if (t) { ans.text = t.text.map(k => say(k)); if (t.more) { ans.more = () => ({ intent: 'safety', text: t.more.map(k => say(k)), note: txt(SAFE_NOTE), chips: askChips('safety') }); ans.chips.push(chip('Dis-m’en plus', { intent: 'more' })); } }
      ans.text.push(say('Dis-moi un spot et je te sors ses dangers et son numéro de secours.'));
      ans.note = txt(SAFE_NOTE);
      ans.chips = ans.chips.concat(askChips('safety', false, q));
      return ans;
    };

    /* Voyage : les voyages de l’utilisateur, ou des spots pour en bâtir un. */
    A.trip = function (q) {
      const ans = { intent: 'trip', text: [], facts: [], after: [], actions: [], chips: [] };
      const trips = env.trips ? env.trips() : [];
      const s = q.spot ? spotOf(q.spot) : null;
      if (s) {
        ans.text.push(say('Ajoute *{0}* à un voyage : tu y ranges tes étapes, tes dates et ta checklist.', shortName(s)));
        ans.cards = [card(s, [])];
        ans.actions.push({ label: txt('Ajouter à un voyage'), do: 'trip-add', id: s.id }, { label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' });
        ans.chips.push(chip('Quand y aller ?', { intent: 'when' }), chip('Quoi mettre dans le sac ?', { intent: 'gear' }));
        return ans;
      }
      if (!q.mine && (q.country || q.place || q.group || q.world)) {
        const w = A.where(q);
        w.intent = 'trip';
        if (!w.cards.length) return w;
        {
          w.text = [say('*{0}* : voilà des spots pour bâtir ton voyage.', geoFilter(q).label)];
          if (q.days) w.text.push(say('Sur {0} jours, garde peu d’étapes : tu profites mieux de chaque spot.', q.days));
          w.text.push(say('Ouvre une fiche puis touche « Ajouter à un voyage » : tu y ranges tes étapes, tes dates et ta checklist.'));
          w.actions = [{ label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' }];
          if (q.country) w.actions.push(guideBtn(q.country));
          w.chips = [chip('Sa meilleure saison', { intent: 'when' })].concat(q.country ? [chip('Infos pratiques', { intent: 'practical' })] : [], w.pager ? [chip('D’autres idées', { intent: 'others' })] : []);
          return w;
        }
      }
      if (trips.length) {
        ans.text.push(trips.length === 1 ? say('Tu as un voyage en cours : « {0} ».', trips[0].name) : say('Tu as {0} voyages en cours.', trips.length));
        for (const t of trips.slice(0, 4)) { const n = (t.steps || []).length; ans.facts.push({ k: t.name, v: n === 1 ? txt('{0} étape', n) : txt('{0} étapes', n) }); ans.actions.push({ label: txt('Ouvrir « {0} »', t.name), do: 'trip', id: t.id }); }
        ans.actions = ans.actions.slice(0, 2);
        if (trips.length <= 2) ans.actions.push({ label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' });
        ans.after.push(say('Dis-moi un pays ou une région, et je te trouve des spots à y ajouter.'));
      } else if (q.mine) {
        ans.text.push(say('Tu n’as pas encore de voyage enregistré. Dis-moi où tu veux aller, et on le prépare.'));
        ans.actions.push({ label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' });
      } else {
        /* v19, neuvième passe : une plainte (« je vais me noyer sous la paperasse », « fed up with », « harto del papeleo ») n’ouvre jamais
           sur « Bonne idée » ni sur un enthousiasme ; les papiers renvoient aux sources officielles, comme ailleurs. */
        const said9 = norm(String(q.said || q.raw || q.n || ''));
        if (COMPLAINT9_RX.test(said9)) {
          ans.text.push(say('On avance pas à pas : dis-moi un pays ou un mois, je te propose des spots.'));
          if (PAPERS9_RX.test(said9)) ans.text.push(say('Visa, passeport, vaccins : je n’ai pas ces infos dans le guide. Vérifie auprès des sources officielles avant de partir.'));
        }
        else ans.text.push(say(vary('trip-start', ['On prépare ça ! Dis-moi où tu veux aller, quel mois et pour quel sport.', 'Bonne idée. Donne-moi un pays ou un mois, je te propose des spots.'])));
        ans.text.push(say('Dans Voyages, tu ranges ensuite tes étapes, tes dates et ta checklist. Ocean Buddy ne réserve rien à ta place.'));
        ans.actions.push({ label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' });
      }
      const now = today().getMonth();
      ans.chips.push(chip('Où partir {0} ?', { intent: 'where', month: now }, inMonth(now)), chip('Un spot pour débuter', { intent: 'where', level: 'debutant' }));
      return ans;
    };

    /* Budget : le repère de prix de la nuit de la fiche (OceanSpotGuide.estimate), jamais un prix en direct. */
    A.budget = function (q) {
      const ans = { intent: 'budget', text: [], facts: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, m = (q.month != null ? q.month : today().getMonth()) + 1;
      if (!env.budget || !env.budgetReady || !env.budgetReady()) ans.needs = ['budget'];
      if (s) {
        const b = env.budget ? env.budget(s, m) : null;
        if (!b) { ans.text.push(say('Je n’ai pas de repère de prix pour *{0}*.', shortName(s))); ans.actions.push(open(s)); return ans; }
        ans.text.push(say(vary('budget', ['*{0}* : compte {1} à {2} € la nuit ({3}).', '*{0}* : la nuit coûte entre {1} et {2} € ({3}).']), shortName(s), b.lo, b.hi, low(tr(b.label))));
        /* Pas de montant de haute saison : aucun relevé (relecture du 5 déc. 2026). */
        if (b.peak && b.peak.length) ans.text.push(say('En haute saison, c’est plus cher : vérifie les prix avant de réserver.'));
        /* Une seule nuit : le prix de la nuit vient d’être dit, pas de total à répéter. */
        if (q.days && q.days - 1 >= 2) { const nights = q.days - 1; ans.text.push(say(q.party ? 'Pour {0} nuits, ça fait environ {1} à {2} € par personne, hébergement seul.' : 'Pour {0} nuits, ça fait environ {1} à {2} €, hébergement seul.', nights, b.lo * nights, b.hi * nights)); }
        else if (q.amount && b.hi > 0 && q.amount >= b.hi) ans.text.push(say('Avec {0} €, ça paie {1} à {2} nuits, hébergement seul.', q.amount, Math.floor(q.amount / b.hi), Math.floor(q.amount / b.lo)));
        if (q.party) ans.text.push(partyLine(q.party, b));
        ans.note = txt('C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.');
        ans.actions.push(tab(s, 'activites', 'Voir l’onglet Préparer'), { label: txt('Ajouter à un voyage'), do: 'trip-add', id: s.id });
        ans.chips.push(chip('Quand y aller ?', { intent: 'when' }));
        return ans;
      }
      if (q.country || q.place || q.group || q.world) {
        /* Avec d’autres critères (eau chaude, sport, niveau), c’est une recherche triée par prix : sa propre phrase reste. */
        /* Avec d’autres critères (sport, mois, niveau, eau chaude), c’est une recherche triée par prix ; à plusieurs, le repère reste
           celui d’une personne, dit en toutes lettres (A.where ajoute la ligne). */
        if (q.warm || q.minSea != null || q.act || q.level || q.month != null || (q.family && !q.party)) { const f = A.where(Object.assign({}, q, { cheap: true })); f.note = f.cards.length ? txt('C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.') : f.note; if (ans.needs) f.needs = (f.needs || []).concat(ans.needs.filter(x => !(f.needs || []).includes(x))); return f; }
        const w = A.where(Object.assign({}, q, { cheap: true, month: null, months: null, family: false, level: null, act: null }));
        w.intent = 'budget';
        if (w.cards.length) {
          w.text = [say('*{0}* : les nuits les moins chères du catalogue.', geoFilter(q).label)];
          /* La durée demandée, comptée sur le premier spot proposé ; à plusieurs, le repère reste celui d’une personne. */
          const first = spotOf(w.cards[0].id), b = first && env.budget ? env.budget(first, m) : null;
          w.after = [];
          if (b && q.days) { const nights = Math.max(1, q.days - 1); w.after.push(nights === 1 ? say('Pour une nuit à *{0}* : environ {1} à {2} €, hébergement seul.', shortName(first), b.lo, b.hi) : say('Pour {0} nuits à *{1}* : environ {2} à {3} €, hébergement seul.', nights, shortName(first), b.lo * nights, b.hi * nights)); }
          if (b && q.party) w.after.push(partyLine(q.party, b));
          w.note = txt('C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.');
          w.chips = (w.pager ? [chip('D’autres idées', { intent: 'others' })] : []).concat([chip('Sa meilleure saison', { intent: 'when' })], q.country ? [chip('Infos pratiques', { intent: 'practical' })] : []);
        }
        if (ans.needs) w.needs = ans.needs;
        return w;
      }
      /* Sans lieu mais avec un sport, un mois ou une somme (« 800 € pour 10 jours, où surfer ? ») : une recherche triée par prix. */
      if (q.act || q.month != null || q.level || q.family || q.warm || (q.amount && q.days)) { const f = A.where(Object.assign({}, q, { cheap: true })); if (f.cards.length) f.note = txt('C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.'); if (ans.needs) f.needs = (f.needs || []).concat(ans.needs.filter(x => !(f.needs || []).includes(x))); return f; }
      delete ans.needs;
      ans.text.push(say('Dis-moi un spot ou un pays : je te donne le repère de prix de la nuit.'));
      ans.chips = askChips('budget', false, q);
      return ans;
    };

    const partyLine = (n, b) => say('Ce repère vaut pour une personne, dans l’hébergement le moins cher ({0}). À {1}, le prix d’une chambre ou d’un logement se vérifie à la réservation.', low(tr(b.label)), n);

    /* Infos pratiques d’un pays (guide des pays). */
    A.practical = function (q) {
      const ans = { intent: 'practical', text: [], facts: [], actions: [], chips: [] };
      const c = q.country || (q.spot && spotOf(q.spot) ? spotOf(q.spot).country : null);
      const formal = /\b(visas?|visados?|passeports?|passports?|pasaportes?|vaccin\w*|vacunas?|formalites?)\b/.test(q.n || '');
      if (formal) ans.text.push(say('Visa, passeport, vaccins : je n’ai pas ces infos dans le guide. Vérifie auprès des sources officielles avant de partir.'));
      if (TIP_RX.test(q.n || '')) ans.text.push(say('Le pourboire n’est pas dans mes fiches : demande sur place, par exemple à ton hébergement.'));
      if (!c) { if (!formal) ans.text.push(say('Pour quel pays ? Je te donne la monnaie, les prises et le sens de conduite.')); ans.chips = askChips('practical', true); return ans; }
      const guide = env.guide ? env.guide() : null, cult = env.cultures ? env.cultures() : null;
      if (!guide || !cult) ans.needs = ['guide', 'cultures'];
      const b = guide && guide[c] && guide[c].brief;
      if (b) for (const [k, label] of [['currency', 'Monnaie'], ['plugs', 'Prises'], ['driving', 'Conduite']]) if (b[k] && b[k].t) ans.facts.push({ k: txt(label), v: b[k].t });
      if (cult && cult[c] && cult[c].langs) ans.facts.push({ k: txt('Langues'), v: cult[c].langs });
      if (ans.facts.length) ans.text.push(say(vary('practical', ['*{0}*, côté pratique :', '*{0}*, l’essentiel avant de partir :']), countryName(c)));
      else if (!formal) ans.text.push(say('Je n’ai pas encore d’infos pratiques pour *{0}*.', countryName(c)));
      ans.after = [];
      /* « Il faut un adaptateur ? » : comparer les prises ; en français, celles de la France pour repère. */
      if (/\b(adaptateurs?|adapters?|adaptador\w*)\b/.test(q.n || '') && b && b.plugs && b.plugs.t) {
        ans.after.push(say('Compare avec les prises de chez toi : si les types ne sont pas les mêmes, il te faut un adaptateur.'));
        const fr = lang() === 'fr' && c !== 'France' && guide.France && guide.France.brief && guide.France.brief.plugs;
        if (fr && fr.t) ans.after.push(say('Pour comparer, en France : {0}.', low(fr.t).replace(/\.$/, '')));
      }
      /* Le paiement par carte, les distributeurs : pas dans le guide. */
      if (CARD_RX.test(q.n || '')) ans.after.push(say('Le paiement par carte et les distributeurs ne sont pas dans le guide : vérifie auprès de ta banque.'));
      ans.actions.push(guideBtn(c));
      ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Dire bonjour', { intent: 'culture' }), chip('Sa meilleure saison', { intent: 'when' }));
      return ans;
    };

    /* Culture d’un pays : salut, merci, plat, fête, bon geste, mer. */
    A.culture = function (q) {
      const ans = { intent: 'culture', text: [], facts: [], actions: [], chips: [] };
      const c = q.country || (q.spot && spotOf(q.spot) ? spotOf(q.spot).country : null);
      if (!c) {
        if (q.langMiss) ans.text.push(say('Je n’ai pas cette langue dans mes fiches.'));
        ans.text.push(say('Pour quel pays ? Je connais le bonjour de chaque pays du catalogue, et le plus souvent le merci, un plat et une fête.'));
        /* « En arabe », « en swahili » : plusieurs pays du catalogue parlent cette langue. */
        ans.chips = q.langList && q.langList.length ? q.langList.filter(x => idx.countries.includes(x)).slice(0, 4).map(x => chip('{0}', { intent: 'culture', country: x }, countryName(x))) : askChips('culture', true);
        return ans;
      }
      const cult = env.cultures ? env.cultures() : null, e = cult && cult[c], name = countryName(c), n = q.n || '';
      if (q.langMiss) ans.text.push(say('Je n’ai pas cette langue dans mes fiches. Voilà ce que je sais de ce pays.'));
      if (!cult) ans.needs = ['cultures'];
      if (!e) { ans.text.push(say('Je n’ai pas encore de carnet de culture pour *{0}*.', name)); ans.actions.push(guideBtn(c)); return ans; }
      const sub = q.sub || (/\b(fetes?|festivals?|carnavals?|celebrat\w*|fiestas?)\b/.test(n) ? 'fete' : /\b(plats?|manger|mange|mangent|specialites?|gastronom\w*|gouter|food|dish\w*|eat|comidas?|comer|come|comen|platos?|cuisine)\b/.test(n) ? 'food'
        : /\b(geste|respect\w*|politesse|coutumes?|customs?|etiquette|costumbres?|traditions?)\b/.test(n) ? 'respect' : 'words');
      const chips = { words: chip('Dire bonjour', { intent: 'culture', sub: 'words' }), food: chip('Un plat à goûter', { intent: 'culture', sub: 'food' }), fete: chip('Une fête à voir', { intent: 'culture', sub: 'fete' }), respect: chip('Le bon geste', { intent: 'culture', sub: 'respect' }) };
      if (sub === 'fete' && e.fete) {
        ans.text.push(say('*{0}*, {1}.', e.fete.title, e.fete.when) + ' ' + esc(e.fete.text));
        /* Le mois du séjour, dit plus tôt : la fête tombe-t-elle pendant le voyage ? */
        if (q.month != null && e.fete.when) { const w = norm(e.fete.when), ms = [...Array(12).keys()].filter(mm => w.indexOf(norm(monthName(mm))) >= 0); if (ms.length && !ms.includes(q.month)) ans.text.push(say('Elle a lieu {0} : pas pendant ton séjour {1}.', low(inMonth(ms[0])), inMonth(q.month))); }
      }
      else if (sub === 'food' && e.food) ans.text.push(say('À goûter : *{0}*.', e.food[0]) + ' ' + esc(e.food[1] || ''));
      else if (sub === 'respect' && e.respect) ans.text.push(say('Le bon geste : {0}', e.respect));
      else {
        const hello = e.hello && e.hello[0], thanks = e.thanks && e.thanks.word;
        /* « Au revoir », « s’il te plaît » : l’app ne connaît que le bonjour et le merci, et le dit. */
        if (OTHER_WORD_RX.test(n) && !HELLO_THANKS_RX.test(n) && /\b(dit|dire|dis|say|decir|dice|digo|mots?|words?|palabras?)\b/.test(n)) ans.text.push(say('Je ne connais que le bonjour et le merci de chaque pays, pas ce mot-là.'));
        if (hello && thanks) ans.text.push(say(vary('words', ['*{0}* : pour saluer, dis « {1} ». Pour remercier, « {2} ».', '*{0}* : « {1} » pour dire bonjour, « {2} » pour dire merci.']), name, hello, thanks));
        else if (hello) ans.text.push(say('*{0}* : pour saluer, dis « {1} ».', name, hello));
        if (e.langs) ans.facts.push({ k: txt('Langues'), v: e.langs });
        if (sub !== 'words' && !ans.text.length) ans.text.push(say('Je n’ai pas cette info pour *{0}*.', name));
      }
      for (const k of ['words', 'food', 'fete', 'respect']) if (k !== sub && (k === 'words' || e[k])) ans.chips.push(chips[k]);
      ans.chips.push(chip('Infos pratiques', { intent: 'practical' }));
      ans.actions.push(guideBtn(c));
      return ans;
    };

    /* Faune : le champ « fauna » du spot, sinon la zone de l’onglet Nature. */
    A.fauna = function (q) {
      const ans = { intent: 'fauna', text: [], facts: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null;
      if (!s) {
        if (q.animal || q.country || q.place || q.group || q.world) { const w = A.where(q); if (w.cards.length || q.animal) { w.intent = 'fauna'; return w; } }
        ans.text.push(say('La faune se regarde spot par spot. Dis-moi lequel, ou demande-moi où voir des tortues, des dauphins ou des raies manta.'));
        ans.chips = [chip('Où voir des tortues ?', { intent: 'where', animal: { pattern: 'tortue', label: 'Tortues' } }), chip('Où voir des dauphins ?', { intent: 'where', animal: { pattern: 'dauphin', label: 'Dauphins' } })];
        return ans;
      }
      const name = shortName(s), z = env.zone ? env.zone(s) : null;
      if (s.fauna) ans.text.push(say('*{0}* : {1}', name, tr(s.fauna)));
      else if (z && Array.isArray(z.sp) && z.sp.length) {
        ans.text.push(say('Autour de *{0}*, on est dans la zone « {1} ».', name, tr(z.l)) + ' ' + esc(tr(z.s)));
        const pick = z.sp.filter(x => x[3] === '*').slice(0, 2).concat(z.sp.filter(x => x[3] === '!').slice(0, 1));
        for (const x of (pick.length ? pick : z.sp.slice(0, 3))) ans.facts.push({ k: tr(x[0]), v: tr(x[4]) });
        if (z.sp.length > ans.facts.length) {
          const shown = new Set(ans.facts.map(f => f.k));
          ans.more = () => ({ intent: 'fauna', text: [say('D’autres espèces de la zone :')], facts: z.sp.filter(x => !shown.has(tr(x[0]))).slice(0, 4).map(x => ({ k: tr(x[0]), v: tr(x[4]) })), actions: [tab(s, 'faune', 'Voir l’onglet Nature')], chips: [] });
          ans.chips.push(chip('Dis-m’en plus', { intent: 'more' }));
        }
      } else ans.text.push(say('Je n’ai pas de faune documentée pour *{0}*. L’onglet Nature de la fiche montre ce qui a été observé autour.', name));
      /* « En juillet ? » : l’app ne donne pas la période où l’on voit les animaux. */
      if (q.month != null && !q.now) ans.text.push(say('L’app n’indique pas à quelle période on les observe : renseigne-toi auprès des sorties en mer sur place.'));
      ans.note = txt('Observe à distance, sans toucher ni nourrir.');
      ans.actions.push(tab(s, 'faune', 'Voir l’onglet Nature'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), chip('Quand y aller ?', { intent: 'when' }));
      return ans;
    };

    /* Matériel : repère de combinaison selon l’eau du mois, et la liste « Avant de partir » de la fiche. */
    A.gear = function (q) {
      const ans = { intent: 'gear', text: [], facts: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null;
      if (!s && hasGeo(q)) {
        /* Un pays ou une région : l’eau moyenne du mois sur ses spots (ceux du sport demandé), et le repère de combinaison. */
        const g = geoFilter(q), m = q.month != null ? q.month : today().getMonth();
        const pool0 = g.list.filter(x => (q.act ? sportsOf(x).includes(q.act) : true) && seaOf(x, m) != null), atLevel = q.level ? pool0.filter(x => x.level === q.level) : [];
        const pool = atLevel.length ? atLevel : pool0, seas = pool.map(x => seaOf(x, m));
        if (!lite()) ans.needs = ['lite'];
        if (seas.length && SDM) {
          const lo = Math.min(...seas), hi = Math.max(...seas), cold = tr(SUIT_TXT[SDM.wetsuit(lo).join(',')] || ''), warm = tr(SUIT_TXT[SDM.wetsuit(hi).join(',')] || '');
          if (q.act) ans.text.push(lo === hi ? say('*{0}* {1} ({2}) : eau autour de {3} en moyenne.', g.label, inMonth(m), low(sportLabel(q.act)), temp(lo)) : say('*{0}* {1} ({2}) : eau entre {3} et {4} en moyenne, selon les spots.', g.label, inMonth(m), low(sportLabel(q.act)), temp(lo), temp(hi)));
          else ans.text.push(lo === hi ? say('*{0}* {1} : eau autour de {2} en moyenne.', g.label, inMonth(m), temp(lo)) : say('*{0}* {1} : eau entre {2} et {3} en moyenne, selon les spots.', g.label, inMonth(m), temp(lo), temp(hi)));
          if (cold) ans.text.push(cold === warm ? say('Repère combinaison : {0}.', cold) : say('Repère combinaison : {0} là où l’eau est la plus froide, {1} là où elle est la plus chaude.', cold, warm));
          if (q.month == null) ans.text.push(say('Je compte pour {0}. Dis-moi ton mois de départ et je refais le calcul.', monthName(m)));
          if (q.act === 'plongee') ans.text.push(say('Le site, la profondeur et le niveau requis se confirment avec un centre de plongée.'));
          ans.text.push(say('La liste « Avant de partir » de chaque spot est dans l’onglet Préparer de sa fiche.'));
          ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
        } else ans.text.push(say('*{0}* : je n’ai pas de moyenne d’eau. Avec un spot et un mois, je te donne le repère de combinaison.', g.label));
        if (q.country) ans.actions.push(guideBtn(q.country));
        const top = ranked(pool.length ? pool : g.list, { act: q.act || null }, m).slice(0, 3);
        ans.chips = top.map(x => chip('{0}', { intent: 'gear', spot: x.id }, shortName(x)));
        ans.list = top.map(x => x.id); ans.ask = 'gear';
        return ans;
      }
      if (!s) {
        const board = /\b(planches?|boards?|tablas?)\b/.test(q.n || ''), t = KB && KB.topic ? KB.topic(board ? 'board' : 'wetsuit') : null;
        if (t) ans.text = t.text.map(k => say(k));
        ans.text.push(say('Avec un spot et un mois, je te donne le repère de combinaison pour l’eau de là-bas.'));
        ans.chips = askChips('gear', false, q);
        return ans;
      }
      const name = shortName(s), m = q.month != null ? q.month : today().getMonth(), acts = sportsOf(s), act = q.act && acts.includes(q.act) ? q.act : acts[0];
      if (!lite()) ans.needs = ['lite'];
      const sea = seaOf(s, m), suit = suitOf(s, m);
      if (sea != null) ans.text.push(say('*{0}* {1} : eau autour de {2} en moyenne.', name, inMonth(m), temp(sea)) + (suit ? ' ' + say('Repère combinaison : {0}.', suit) : ''));
      /* « Une 3/2, ça suffit ? » : la combinaison citée face au repère de l’app pour cette eau. */
      const asked = SUIT_ASK_RX.exec(q.n || '');
      if (asked && sea != null && suit && SDM) {
        const rank = k => ['lycra', '3/2', '4/3', '5/4'].indexOf(k), rec = SDM.wetsuit(sea).map(rank), mine = /3 2/.test(asked[0]) ? 1 : /4 3/.test(asked[0]) ? 2 : /5 4/.test(asked[0]) ? 3 : 0;
        ans.text.push(mine < Math.min(...rec) ? say('D’après ce repère, ce sera juste : il conseille plus chaud.') : mine > Math.max(...rec) ? say('D’après ce repère, tu auras largement assez chaud.') : say('D’après ce repère, ça suffit.'));
      }
      const items = env.checklist ? env.checklist(s, act) : [];
      if (items.length) {
        ans.text.push(say('Avant de partir ({0}), la fiche te fait vérifier :', low(sportLabel(act))));
        for (const it of items.slice(0, 3)) ans.facts.push({ k: tr(it.label), v: tr(it.copy) });
      }
      if (!ans.text.length) ans.text.push(say('La liste de préparation de *{0}* est dans l’onglet Préparer de sa fiche.', name));
      ans.actions.push(tab(s, 'activites', 'Voir l’onglet Préparer'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), chip('Quand y aller ?', { intent: 'when' }));
      return ans;
    };

    /* Comparer deux spots, ou deux pays. */
    A.compare = function (q) {
      const ans = { intent: 'compare', text: [], cards: [], facts: [], after: [], actions: [], chips: [] };
      const pair = (q.pair || []).map(spotOf).filter(Boolean);
      if (pair.length === 2) {
        const m = q.month != null ? q.month : today().getMonth(), names = pair.map(shortName);
        if (!climate()) ans.needs = ['climate'];
        ans.text.push(say(vary('compare', ['*{0}* ou *{1}* ? Voilà ce que disent les fiches.', '*{0}* face à *{1}* : les repères des deux fiches.']), names[0], names[1]));
        /* « Lequel est le plus dangereux ? » : la réponse en une phrase, puis la première ligne de danger de chacun. */
        const riskQ = RISKIEST_RX.test(q.n || '') || SAFEST_RX.test(q.n || '') || DANGER_ASK_RX.test(q.n || ''), gs = pair.map(gaugeOf);
        if (riskQ && gs[0] && gs[1]) ans.text.push(gs[0].n === gs[1].n ? say('Même jauge pour les deux : danger estimé {0} sur 4.', gs[0].n)
          : say('La jauge la plus haute est celle de *{0}* : {1} sur 4, contre {2} pour *{3}*.', names[gs[0].n > gs[1].n ? 0 : 1], Math.max(gs[0].n, gs[1].n), Math.min(gs[0].n, gs[1].n), names[gs[0].n > gs[1].n ? 1 : 0]));
        else if (riskQ) ans.text.push(say('Je ne peux pas les départager : l’un des deux n’a pas de danger évalué.'));
        for (const s of pair) {
          const g = gaugeOf(s), lines = [g ? txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', g.n) : txt('Danger non évalué')];
          if (riskQ) for (const line of dangerLines(s).slice(0, 2)) lines.push(tr(line));
          const sea = seaOf(s, m); if (sea != null) lines.push(txt('Eau {0} en moyenne {1}', temp(sea), inMonth(m)));
          const act = q.act && sportsOf(s).includes(q.act) ? q.act : sportsOf(s)[0], yr = act ? yearOf(s, act) : null;
          if (yr && !yr.unseen && yr.ranges.length) lines.push(kv(sportLabel(act), bestText(yr)));
          ans.cards.push(card(s, lines));
        }
        if (pair[0].level !== pair[1].level && pair.every(s => s.level !== 'variable')) ans.after.push(say('*{0}* est classé {1}, *{2}* {3}.', names[0], low(levelLabel(pair[0].level)), names[1], low(levelLabel(pair[1].level))));
        const u = user(), lvl = q.family ? 'debutant' : q.level || u.level || null;
        if (env.fit && lvl) {
          const kinds = pair.map(s => { const g = gaugeOf(s); return env.fit.fit(s.level, g ? g.n : null, lvl).kind; }), ok = kinds.map(k => k === 'fit'), bad = kinds.map(k => k === 'above' || k === 'stretch');
          if (bad[0] && bad[1]) ans.after.push(q.family ? say('Aucun des deux n’est fait pour des enfants.') : lvl === 'debutant' ? say('Aucun des deux n’est fait pour débuter.') : say('Aucun des deux n’est dans les repères d’un niveau {0}.', low(levelLabel(lvl))));
          else if (ok[0] !== ok[1]) ans.after.push(q.level || q.family ? say('Pour un niveau {0}, *{1}* est le plus adapté.', low(levelLabel(lvl)), names[ok[0] ? 0 : 1]) : say('Pour ton niveau {0}, *{1}* est le plus adapté.', low(levelLabel(lvl)), names[ok[0] ? 0 : 1]));
          if (bad[0] && bad[1]) ans.chips.push(chip('Un spot pour débuter', { intent: 'where', level: 'debutant' }));
        }
        ans.note = txt(SAFE_NOTE);
        ans.list = pair.map(s => s.id);
        ans.chips.push(chip('Le premier', { intent: 'spot', spot: pair[0].id }), chip('Le deuxième', { intent: 'spot', spot: pair[1].id }));
        return ans;
      }
      /* Deux pays, ou une région et un pays (« Bali ou Sri Lanka ? ») : dans l’ordre de la question. Selon la question : le plus chaud
         du mois, le plus de spots d’un sport, un verdict spot par spot pour un niveau, sinon le résumé (spots, sports, saison). */
      const cs = (q.countries || []).slice(0, 2);
      const areas = q.areas && q.areas.length === 2 ? q.areas : cs.length === 2 ? cs.map(c => ({ kind: 'country', v: c })) : null;
      if (areas) {
        if (!climate()) ans.needs = ['climate'];
        const grp = x => { const G = GROUPS.find(y => y.id === x.v); return { label: tr(G.label), list: idx.spots.filter(s => inGroup(s, G)) }; };
        const named = areas.map(x => (x.kind === 'country' ? { label: countryName(x.v), list: idx.spots.filter(s => s.country === x.v), country: x.v } : x.kind === 'group' ? grp(x) : { label: tr(x.v.label), list: x.v.ids.map(spotOf).filter(Boolean) }));
        const n = q.n || '', m = q.month != null ? q.month : today().getMonth();
        ans.text.push(say('*{0}* ou *{1}* ? Voilà ce que dit le catalogue.', named[0].label, named[1].label));
        ans.note = txt(CLIM_NOTE);
        ans.chips = areas.map((x, i) => (x.kind === 'country' ? chip('{0}', { intent: 'country', country: x.v }, countryName(x.v)) : x.kind === 'group' ? chip('{0}', { intent: 'when', place: { key: x.v, ids: named[i].list.map(s => s.id), label: GROUPS.find(y => y.id === x.v).label } }, named[i].label) : chip('{0}', { intent: 'when', place: x.v }, tr(x.v.label))));
        /* « Lequel est le plus chaud en mai ? » : l’eau et l’air moyens du mois, sur les spots de chacun. */
        if (HOT_Q_RX.test(n)) {
          if (!lite()) ans.needs = (ans.needs || []).concat('lite');
          const rows = named.map(a => { const air = monthAvg(a.list, 1), sea = monthAvg(a.list, 0); return { a, air: air ? air.avg[m] : null, sea: sea ? sea.avg[m] : null }; });
          for (const r of rows) ans.facts.push({ k: r.a.label, v: [r.sea != null ? txt('eau {0}', temp(r.sea)) : null, r.air != null ? txt('air {0} au plus chaud de la journée', temp(r.air)) : null].filter(Boolean).join(', ') });
          const key = /\b(eau|water|agua|mer|sea|mar)\b/.test(n) ? 'sea' : 'air', [x, y] = rows;
          if (x[key] != null && y[key] != null) ans.text.push(Math.round(x[key]) === Math.round(y[key]) ? say('{0}, les deux se valent en moyenne.', cap(inMonth(m))) : say('Le plus chaud {0}, en moyenne : *{1}*.', inMonth(m), (x[key] > y[key] ? x : y).a.label));
          ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
          return ans;
        }
        /* « Lequel a le plus de spots de snorkeling ? » : le compte, et les noms. */
        if (q.act && SPORT_LABEL[q.act] && /\b(le plus de|plus de spots|the most|more spots|mas spots|el que mas|mas de)\b/.test(n)) {
          const rows = named.map(a => ({ a, hits: a.list.filter(s => sportsOf(s).includes(q.act)) }));
          for (const r of rows) ans.facts.push({ k: r.a.label, v: (r.hits.length === 1 ? txt('{0} spot', 1) : txt('{0} spots', r.hits.length)) + (r.hits.length ? kv('', r.hits.map(shortName).join(', ')) : '') });
          const [x, y] = rows, sp = low(sportLabel(q.act));
          ans.text.push(x.hits.length === y.hits.length ? say('Autant de spots de {0} des deux côtés : {1}.', sp, x.hits.length)
            : say('*{0}* a le plus de spots de {1} : {2}, contre {3} pour *{4}*.', (x.hits.length > y.hits.length ? x : y).a.label, sp, Math.max(x.hits.length, y.hits.length), Math.min(x.hits.length, y.hits.length), (x.hits.length > y.hits.length ? y : x).a.label));
          return ans;
        }
        /* Un niveau (« pour progresser, niveau intermédiaire ») : un verdict spot par spot, et le mois s’il est demandé. */
        const lvl = q.family ? 'debutant' : q.level || null;
        if (lvl && env.fit && named.every(a => a.list.length <= 8)) {
          const all = named[0].list.concat(named[1].list), act = q.act && SPORT_LABEL[q.act] ? q.act : sportsIn(all)[0];
          ans.text.push(say('Pour un niveau {0} ({1}), voilà le verdict spot par spot.', low(levelLabel(lvl)), low(sportLabel(act))));
          const VERDICT = { fit: 'dans les repères de ce niveau', stretch: 'exigeant pour ce niveau', above: 'au-dessus des repères de ce niveau', zones: 'niveau à juger sur place', unrated: 'danger non évalué : à juger sur place' };
          const best = [];
          for (const a of named) {
            let top = -1;
            for (const s of a.list) {
              const k = shortName(s) + ' (' + a.label + ')';
              if (!sportsOf(s).includes(act)) { ans.facts.push({ k, v: txt('pas de {0}', low(sportLabel(act))) }); continue; }
              const g = gaugeOf(s), f = env.fit.fit(s.level, g ? g.n : null, lvl).kind;
              let v = (s.level && s.level !== 'variable' ? txt('classé {0}', low(levelLabel(s.level))) : txt('niveau à évaluer sur place')) + (g ? ', ' + txt('danger {0} sur 4', g.n) : '') + kv('', txt(VERDICT[f] || VERDICT.unrated));
              if (q.month != null) { const L = monthLevel(yearOf(s, act), q.month); if (L != null) { v += ', ' + txt('niveau « {0} » {1}', low(tr(LEVEL_TXT[L])), inMonth(q.month)); if (f !== 'above') top = Math.max(top, L); } }
              ans.facts.push({ k, v });
            }
            best.push(top);
          }
          if (q.month != null && Math.max(...best) >= 0) ans.after.push(best[0] === best[1] ? say('{0}, pour ce niveau, les deux se valent : niveau « {1} » au mieux.', cap(inMonth(q.month)), low(tr(LEVEL_TXT[best[0]])))
            : say('{0}, pour ce niveau, le mieux est *{1}* : niveau « {2} » au mieux.', cap(inMonth(q.month)), named[best[0] > best[1] ? 0 : 1].label, low(tr(LEVEL_TXT[Math.max(...best)]))));
          ans.note = txt(SAFE_NOTE);
          return ans;
        }
        /* Un niveau avec deux grands pays (« le Portugal ou l’Espagne ? » puis « et pour un débutant ? ») : par pays, les spots dans
           les repères de ce niveau (nommés), et leur niveau du mois s’il est demandé ; puis le verdict du mois. */
        if (lvl && env.fit) {
          const all = named[0].list.concat(named[1].list), act = q.act && SPORT_LABEL[q.act] ? q.act : sportsIn(all)[0];
          ans.text.push(say('Pour un niveau {0} ({1}), voilà ce que dit le catalogue.', low(levelLabel(lvl)), low(sportLabel(act))));
          const best = [];
          for (const a of named) {
            const fit = a.list.filter(s => { if (!sportsOf(s).includes(act)) return false; const g = gaugeOf(s); return env.fit.fit(s.level, g ? g.n : null, lvl).kind === 'fit'; });
            let v = (fit.length === 1 ? txt('{0} spot dans les repères de ce niveau', 1) : txt('{0} spots dans les repères de ce niveau', fit.length)) + (fit.length ? kv('', fit.slice(0, 3).map(shortName).join(', ')) : '');
            let top = -1;
            if (q.month != null) {
              const lv = fit.map(s => monthLevel(yearOf(s, act), q.month)).filter(L => L != null);
              if (lv.length) { const lo = Math.min(...lv), hi = Math.max(...lv); top = hi; v += ', ' + (lo === hi ? txt('niveau « {0} » {1}', low(tr(LEVEL_TXT[hi])), inMonth(q.month)) : txt('niveau « {0} » à « {1} » {2}', low(tr(LEVEL_TXT[lo])), low(tr(LEVEL_TXT[hi])), inMonth(q.month))); }
            }
            ans.facts.push({ k: a.label, v });
            best.push(top);
          }
          if (q.month != null && Math.max(...best) >= 0) ans.after.push(best[0] === best[1] ? say('{0}, pour ce niveau, les deux se valent : niveau « {1} » au mieux.', cap(inMonth(q.month)), low(tr(LEVEL_TXT[best[0]])))
            : say('{0}, pour ce niveau, le mieux est *{1}* : niveau « {2} » au mieux.', cap(inMonth(q.month)), named[best[0] > best[1] ? 0 : 1].label, low(tr(LEVEL_TXT[Math.max(...best)]))));
          else if (best.every(b => b < 0) && named.every(a => !a.list.some(s => sportsOf(s).includes(act)))) ans.after.push(say('Je n’ai pas de quoi les départager pour ce niveau.'));
          ans.note = txt(SAFE_NOTE);
          return ans;
        }
        /* Le résumé : spots, sports les plus présents, puis le mois demandé (niveau sport par sport) ou la meilleure période. */
        for (const a of named) {
          const count = {}; for (const s of a.list) for (const sp of sportsOf(s)) count[sp] = (count[sp] || 0) + 1;
          const top = Object.keys(count).sort((x, y) => count[y] - count[x]).slice(0, 3);
          let v = (a.list.length === 1 ? txt('{0} spot', 1) : txt('{0} spots', a.list.length)) + (top.length ? ' (' + top.map(sp => low(sportLabel(sp)) + ' ' + count[sp]).join(', ') + ')' : '');
          if (q.month != null) {
            let seen = 0, hit = 0;
            for (const x of a.list) { const yrs = sportsOf(x).map(sp => yearOf(x, sp)).filter(yr => yr && !yr.unseen); if (!yrs.length) continue; seen++; if (yrs.some(yr => yr.months.includes(q.month))) hit++; }
            if (seen) v += ', ' + txt('{0} sur {1} en pleine saison {2}', hit, seen, inMonth(q.month));
            const parts = [];
            for (const sp of (q.act && SPORT_LABEL[q.act] ? [q.act] : top.slice(0, 2))) {
              const lv = a.list.filter(x => sportsOf(x).includes(sp)).map(x => monthLevel(yearOf(x, sp), q.month)).filter(L => L != null);
              if (lv.length) { const lo = Math.min(...lv), hi = Math.max(...lv); parts.push(kv(low(sportLabel(sp)), lo === hi ? txt('niveau « {0} »', low(tr(LEVEL_TXT[hi]))) : txt('niveau « {0} » à « {1} » selon les spots', low(tr(LEVEL_TXT[lo])), low(tr(LEVEL_TXT[hi]))))); }
            }
            if (parts.length) v += ' ; ' + parts.join(' ; ');
          } else {
            const sp = q.act && SPORT_LABEL[q.act] ? q.act : top[0], f = sp ? familyOf(sp) : null;
            const r = f && a.country ? countryMonths(a.country, f) : sp && climate() ? groupMonths(a.list, f ? FAMILIES[f] : [sp]) : null;
            if (r && !r.unseen && r.ranges && r.ranges.length) v += ', ' + kv(f ? low(familyLabel(f, a.list)) : low(sportLabel(sp)), period(r.ranges, r.mostly));
          }
          ans.facts.push({ k: a.label, v });
        }
        return ans;
      }
      return A.unknown(q);
    };

    /* Repères généraux et aide sur l’app (poulpy-knowledge.js). */
    A.topic = function (t, intent, spotId) {
      const ans = { intent: intent || 'learn', text: t.text.map(k => say(k)), actions: [], chips: [] };
      if (t.action) ans.actions.push(Object.assign({}, t.action, { label: txt(t.action.label) }));
      for (const a of t.actions || []) ans.actions.push(Object.assign({}, a, { label: txt(a.label) }));
      const s = t.geo && spotId ? spotOf(spotId) : null;
      if (s) { ans.actions.unshift(tab(s, 'meteo', 'Voir les conditions du jour')); ans.chips.push(chip('Les conditions du jour', { intent: 'conditions', spot: s.id })); }
      if (t.note) ans.note = txt(t.note);
      if (t.more) { ans.more = () => ({ intent: ans.intent, text: t.more.map(k => say(k)), actions: ans.actions, chips: [] }); ans.chips.push(chip('Dis-m’en plus', { intent: 'more' })); }
      for (const c of t.chips || []) ans.chips.push(chip(c[0], c[1]));
      return ans;
    };
    A.progress = function () {
      const u = user();
      return { intent: 'progress', text: [say('Tu as *{0} XP*.', u.xp || 0) + ' ' + say('Le quiz, le mini-jeu et les défis du Profil t’en rapportent d’autres.')], actions: [{ label: txt('Voir mes défis'), do: 'screen', screen: 'challenges' }], chips: [] };
    };
    A.who = function () {
      return { intent: 'who', text: [say('Je suis Poulpy, le guide d’Ocean Buddy. Je connais les {0} spots du catalogue et leurs saisons, les {1} pays, la sécurité, le matériel et tes voyages.', idx.spots.length, idx.countries.length),
        say('Je réponds sur ton appareil, à partir des fiches de l’app. Tes messages ne partent nulle part.')], chips: starters() };
    };
    A.small = function (kind, acts) {
      const T = {
        hello: ['Salut ! Une envie de voyage, ou un spot en tête ?', 'Hello ! On part où ?', 'Coucou ! Dis-moi un spot, un pays ou un mois, et je m’occupe du reste.'],
        mood: ['Ça va très bien, merci ! J’ai huit bras pour t’aider. Tu cherches un spot ou tu prépares un départ ?', 'Toujours en forme quand on parle d’océan. On regarde quoi ensemble ?'],
        thanks: ['Avec plaisir !', 'De rien. Bonne session, et garde un œil sur les conditions.', 'Quand tu veux.'],
        bye: ['À bientôt ! Bon voyage et bonnes vagues.', 'Salut ! Reviens quand tu veux.'],
        ok: ['Ça marche.', 'Pas de souci.'],
        yes: ['Ça marche. Dis-moi ce que tu veux savoir.', 'D’accord. Tu penses à quel spot, quel pays ou quel mois ?'],
        sorry: ['Désolé, je t’ai mal compris. Dis-le-moi autrement, avec un spot, un pays ou un mois.', 'Pardon, je suis passé à côté. Essaie avec le nom d’un spot ou d’un pays.'],
        /* v18 : toujours chaleureux, jamais un fait inventé. */
        compliment: ['Merci, ça me fait plaisir ! J’en rougis jusqu’au bout des huit bras.', 'Oh, merci ! Tu vas me faire changer de couleur.', 'Merci, c’est gentil ! Je continue avec plaisir.'],
        laugh: ['Content de te faire sourire !', 'Haha ! Je garde ma bonne humeur pour la suite.'],
        joke: ['Pourquoi les poulpes font de bons guides ? Parce qu’il leur reste toujours un bras pour montrer le chemin.', 'Que dit une vague à un surfeur qui débute ? « On se revoit en bas. »', 'Tu connais celle du poulpe pressé ? Il avait trop de choses sur les bras.'],
        age: ['Mon âge ? Je ne compte pas les années, seulement les marées.', 'Assez grand pour connaître tous les spots du catalogue, assez jeune pour avoir encore envie de partir.'],
        food: ['Je ne grignote pas pendant le service ! Mais je connais un plat à goûter dans presque chaque pays du catalogue. Tu pars où ?'],
        prefer: ['J’aime les deux : tout dépend de l’envie du jour. Et toi, tu préfères quoi ?', 'Difficile de choisir : avec huit bras, on veut tout faire. Et toi, qu’est-ce qui te tente ?'],
        bored: ['Un moment de libre ? On peut rêver d’un spot ensemble. Sinon, le quiz et le mini-jeu du Profil sont là pour ça.'],
        sad: ['Je suis désolé que tu traverses ça. Tu as bien fait de le dire.'],
        lonely: ['Je suis là, et tu peux me parler de mer et de voyages quand tu veux.'],
        /* « Tu peux m’aider ? » : avec plaisir, puis une question ; hors de la mer et des voyages, dit gentiment. */
        helpask: ['Avec plaisir ! Dis-moi ce que tu prépares : un spot, un pays, un mois ou un voyage.'],
        offtopic: ['Avec plaisir, mais ça, c’est hors de mon océan. Moi, je connais les spots, les saisons, la sécurité, les pays et tes voyages.'],
        /* v18, seconde passe : humeurs, personnage, remarques, hors sujet. Jamais un fait inventé, jamais « je n’ai pas la réponse ». */
        tired: ['Repose-toi bien, et prends soin de toi.'],
        stress: ['Je comprends, un départ, ça peut stresser.'],
        happy: ['Ça fait plaisir ! On en profite pour rêver d’un spot ?'],
        complimentApp: ['Merci, ça me fait plaisir !'],
        tease: ['Chacun ses goûts ! Moi, je préfère te parler de spots.'],
        letdown: ['Désolé si je t’ai déçu. Je fais de mon mieux avec les fiches de l’app.'],
        home: ['J’habite dans ton téléphone, entre deux fiches de spots ! Je réponds sur ton appareil, à partir des fiches de l’app.'],
        gender: ['Je suis Poulpy, le guide d’Ocean Buddy : un poulpe, tout simplement, avec huit bras pour t’aider.'],
        name: ['Je suis Poulpy, le guide d’Ocean Buddy, avec huit bras pour t’aider. Je connais les spots du catalogue, leurs saisons, la sécurité et les pays.'],
        sleep: ['Comme un poulpe au fond de son rocher, merci ! Et toi, on prépare quoi aujourd’hui ?'],
        swim: ['Avec huit bras, je me débrouille ! Mais moi, je reste dans les fiches : dis-moi où tu as envie de te baigner.'],
        love: ['Mon cœur est à l’océan ! Et toi, tu pars avec qui ?'],
        dunno: ['Pas de souci, je te propose des idées.'],
        offtopic2: ['Ça, c’est hors de mon océan. Moi, je connais les spots, les saisons, la sécurité, les pays et tes voyages.'],
        recipe: ['Les recettes ne sont pas dans l’app. Par contre, je connais un plat à goûter dans presque chaque pays du catalogue. Tu pars où ?'],
        sosword: ['Ce mot n’est pas expliqué dans mes fiches. En cas d’urgence, préviens les sauveteurs ou appelle les secours : dis-moi le pays et je te donne son numéro.']
      };
      const ans = { intent: kind, text: [say(vary('small-' + kind, T[kind]))], actions: [], chips: [] };
      const about = ctx.spot && spotOf(ctx.spot) ? [chip('Quand y aller ?', { intent: 'when' }), chip('Quoi surveiller ?', { intent: 'safety' })] : null;
      if (kind === 'hello' || kind === 'mood' || kind === 'sorry' || kind === 'helpask' || kind === 'offtopic' || (kind === 'yes' && !ctx.spot)) ans.chips = starters();
      if (kind === 'thanks' && about) ans.chips = about;
      if (kind === 'compliment' || kind === 'laugh' || kind === 'age') ans.chips = about || starters();
      if (kind === 'joke') { ans.text.push(say('Bon, je suis meilleur en spots qu’en blagues. On regarde où partir ?')); ans.chips = starters(); }
      if (kind === 'food') ans.chips = askChips('culture', true).map(x => Object.assign(x, { act: Object.assign({}, x.act, { sub: 'food' }) }));
      if (kind === 'prefer') { const two = (acts || []).filter(a => SPORT_LABEL[a]).slice(0, 3); ans.chips = two.length ? two.map(a => chip('{0}', { intent: 'where', act: a }, sportLabel(a))) : starters(); }
      if (kind === 'bored') { ans.actions.push({ label: txt('Ouvrir mon profil'), do: 'screen', screen: 'profile' }); ans.chips = starters(); }
      if (kind === 'sad') { ans.text.push(say('Parles-en à quelqu’un de proche si tu peux. Et si préparer une escapade te change les idées, je suis là.')); ans.chips = starters(); }
      if (kind === 'lonely') { ans.text.push(say('Pense aussi à faire signe à quelqu’un de proche : un message, un appel.')); ans.chips = starters(); }
      if (kind === 'tired') { ans.text.push(say('Quand tu veux, on rêve d’un spot ensemble.')); ans.chips = starters(); }
      if (kind === 'stress') { ans.text.push(say('Dis-moi ce que tu prépares : je peux t’aider pour les spots, la saison, la sécurité ou le guide d’un pays.')); ans.chips = starters(); }
      if (kind === 'happy' || kind === 'tease' || kind === 'sleep' || kind === 'home' || kind === 'gender' || kind === 'name' || kind === 'love' || kind === 'dunno' || kind === 'offtopic2') ans.chips = starters();
      if (kind === 'swim') ans.chips = [chip('Plages calmes en famille', { intent: 'where', family: true }), chip('Baignade surveillée', { intent: 'learn', topic: 'baignade' })].concat(starters().slice(0, 1));
      /* Un compliment sur l’app : merci, puis où donner son avis (texte publié), avec le bouton Parle-nous. */
      if (kind === 'complimentApp') { const t = KB && KB.help ? KB.help.find(x => x.id === 'avis') : null; if (t) ans.text.push(say(t.text[0])); ans.actions.push({ label: txt('Ouvrir Parle-nous'), do: 'screen', screen: 'community' }); ans.chips = starters(); }
      /* « Tu sers à rien, je vais demander à… » : un mot calme, puis ce que Poulpy sait faire. */
      if (kind === 'letdown') { const w = A.who(); ans.text = ans.text.concat(w.text); ans.chips = w.chips; }
      if (kind === 'recipe') ans.chips = askChips('culture', true).map(x => Object.assign(x, { act: Object.assign({}, x.act, { sub: 'food' }) }));
      if (kind === 'sosword') ans.chips = askChips('emergency', true);
      if (kind === 'offtopic' || kind === 'offtopic2') ans.tail = ans.text.slice();
      return ans;
    };
    A.unknown = function (q) {
      const about = ctx.spot && spotOf(ctx.spot) ? [chip('Quand y aller ?', { intent: 'when' }), chip('Quoi surveiller ?', { intent: 'safety' }), chip('Les conditions du jour', { intent: 'conditions' })] : null;
      const ans = { intent: 'unknown', text: [], actions: [], chips: about || starters() };
      if (q && q.unknownPlace) { ans.text.push(say('Je ne trouve pas « {0} » dans le catalogue. Vérifie l’orthographe, ou cherche-le dans Explorer.', q.unknownPlace)); ans.actions.push({ label: txt('Ouvrir Explorer'), do: 'screen', screen: 'spots' }); return ans; }
      if (q && q.otherAct) { ans.text.push(say('Le catalogue couvre le surf, le bodyboard, la baignade, le paddle, le kayak, le snorkeling, la plongée, le kitesurf et le windsurf. Pas encore cette activité.')); return ans; }
      ans.text.push(say(vary('unknown', ['Là, je sèche. Je connais les spots, les saisons, la sécurité, les pays et tes voyages.', 'Ça, c’est hors de mon océan. Parle-moi d’un spot, d’un pays, d’un mois ou d’un voyage.', 'Je n’ai pas la réponse à ça dans mes fiches. Essaie avec un spot, un pays ou une envie de voyage.'])));
      const eg = ans.chips.map(c => c.label);
      ans.text.push(eg.length >= 2 ? say('Par exemple : « {0} » ou « {1} ».', eg[0], eg[1]) : say('Dis-moi un spot, un pays ou un mois, et je m’occupe du reste.'));
      /* v19 : la fin de la réponse (« hors de mon océan », les exemples) ; retirée si la réponse porte un signal de danger (calmEnd). */
      ans.tail = ans.text.slice();
      return ans;
    };
    /* Relance sans suite : « dis-m’en plus » quand tout est dit, « d’autres idées » en bout de liste, « le troisième » sur deux spots. */
    A.done = function (kind) {
      const s = ctx.spot ? spotOf(ctx.spot) : null, ans = { intent: 'done', text: [], actions: [], chips: [] };
      if (kind === 'ord') {
        const n = ctx.list.length;
        ans.text.push(!n ? say('Je ne t’ai pas encore montré de spots. Dis-moi une envie et je t’en propose.') : n === 1 ? say('Je ne t’en ai montré qu’un.') : say('Je ne t’en ai montré que {0}.', n));
        ans.chips = n ? ctx.list.slice(0, 3).map(spotOf).filter(Boolean).map(x => chip('{0}', { intent: ctx.ask || 'spot', spot: x.id }, shortName(x))) : starters();
        return ans;
      }
      if (kind === 'list') {
        ans.text.push(say('J’ai fait le tour : je n’ai pas d’autre spot avec ces critères. On élargit ?'));
        if (ctx.level || ctx.family) ans.chips.push(chip('Tous les niveaux', { intent: 'where', level: null, family: false }));
        if (ctx.month != null) ans.chips.push(chip('Sans le mois', { intent: 'where', month: null, months: null }));
        if (ctx.country || ctx.place || ctx.group || ctx.world) ans.chips.push(chip('Partout dans le monde', { intent: 'where', anywhere: true }));
        return ans;
      }
      ans.text.push(say(vary('done', ['Je t’ai tout dit là-dessus.', 'Je n’ai rien de plus dans mes fiches là-dessus.'])) + ' ' + (s ? say('Tu veux d’autres spots du même pays ?') : say('Tu veux d’autres idées ?')));
      ans.offer = s ? { intent: 'where', country: s.country } : { intent: 'where' };
      if (s) { ans.actions.push(open(s)); ans.chips = [chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Les conditions du jour', { intent: 'conditions', spot: s.id })]; }
      return ans;
    };
    /* Hors de l’app : réserver, commander, chercher un vol. Poulpy dit ce que l’app ne fait pas, puis ce qu’il sait donner. */
    A.outside = function (kind) {
      const ans = { intent: 'outside', text: [], actions: [], chips: [] };
      ans.text.push(kind === 'flight' ? say('Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place.') : say('Ocean Buddy ne réserve rien et ne commande rien à ta place.'));
      ans.text.push(say('Je peux te donner le repère de prix de la nuit, la bonne saison et les infos pratiques d’un pays.'));
      ans.chips = starters();
      return ans;
    };

    /* ================= v18 : sujets élargis =================
       Chaque sujet a sa réponse : ce que les données de l’app en disent (fiches, normales du climat, guide des pays), ou
       un « je ne l’ai pas » honnête, avec vers qui se tourner, puis ce que Poulpy peut faire. Aucun fait hors de l’app. */

    /* Phrases publiées d’une fiche, dans la langue de l’app : description, lignes de danger, conseil, anecdote, visite. */
    function ficheTexts(s) {
      const out = [], push = t => { if (t && typeof t === 'string') for (const x of sentences(tr(t))) out.push(x); };
      push(s.desc);
      for (const d of dangerLines(s)) push(d);
      push(s.tip); push(s.anecdote); push(s.funFact); push(s.fauna);
      if (s.visit) for (const k of ['tide', 'localRules', 'avoid', 'bestPeriod', 'access', 'gear', 'parking']) if (s.visit[k] && s.visit[k].t) push(s.visit[k].t);
      return out;
    }
    /* Celles qui parlent d’un sujet (motif appliqué au texte normalisé). */
    function mentions(s, rx, max, clean) {
      const out = [];
      for (const t of ficheTexts(s)) { const k = clean ? norm(t).replace(clean, ' ') : norm(t); if (rx.test(k)) out.push(dot(t)); }
      return fresh2(out, []).slice(0, max || 3);
    }
    /* Conseils et récits du guide d’un pays qui parlent d’un sujet. */
    function guideMentions(country, rx, max) {
      const guide = env.guide ? env.guide() : null, entry = guide && guide[country], out = [];
      if (!entry || !entry.sports) return out;
      for (const f of Object.keys(entry.sports)) {
        const part = entry.sports[f] || {};
        for (const t of (Array.isArray(part.tips) ? part.tips : []).concat(part.story ? sentences(part.story) : [])) if (out.length < (max || 2) && rx.test(norm(t)) && !out.includes(dot(t))) out.push(dot(t));
      }
      return out;
    }
    /* Lignes de danger d’une fiche, la plus lourde dans la jauge d’abord (les crocodiles avant la foule). */
    function keyLines(s, n) { const lines = dangerLines(s), top = topLine(s); return (top ? [top].concat(lines.filter(l => l !== top)) : lines).slice(0, n || 2); }
    function classLine(s) {
      const g = gaugeOf(s), name = shortName(s), known = s.level && s.level !== 'variable';
      return known ? (g ? say('*{0}* : spot classé {1}, danger estimé {2} sur 4.', name, low(levelLabel(s.level)), g.n) : say('*{0}* : spot classé {1}, danger non évalué.', name, low(levelLabel(s.level))))
        : (g ? say('*{0}* : niveau à évaluer sur place, danger estimé {1} sur 4.', name, g.n) : say('*{0}* : niveau à évaluer sur place, danger non évalué.', name));
    }
    const gaugeLine = s => { const g = gaugeOf(s), name = shortName(s); return g ? say('*{0}* : danger estimé {1} sur 4. C’est une estimation d’Ocean Buddy.', name, g.n) : say('*{0}* : danger non évalué. Ça ne veut pas dire sans danger.', name); };
    function sosLine(s, ans) { const e = env.emergency ? env.emergency(s) : null; if (e && e.call) ans.after.push(say('Secours sur place : *{0}*.', e.call)); }
    const kbText = id => { const t = KB && KB.topic ? KB.topic(id) : null; return t ? say(t.text[0]) : ''; };
    /* Pays d’une question : celui du spot, du pays nommé, ou le seul pays d’une région. */
    function countryOf(q) {
      if (q.spot && spotOf(q.spot)) return spotOf(q.spot).country;
      if (q.country) return q.country;
      if (q.place || q.group) { const cs = [...new Set(geoFilter(q).list.map(s => s.country))]; return cs.length === 1 ? cs[0] : null; }
      return null;
    }
    const hasGeo = q => !!(q.spot || q.place || q.country || q.group || q.world);
    /* Spots d’un ensemble adaptés à une famille : classés débutant, danger estimé de 2 au plus. */
    const familyFit = s => s.level === 'debutant' && (gaugeOf(s) || { n: 0 }).n <= 2;
    const beginnerChip = (act, family) => (family ? chip('Plages calmes en famille', { intent: 'where', family: true, act: act || null }) : chip('Un spot pour débuter', act ? { intent: 'where', level: 'debutant', act } : { intent: 'where', level: 'debutant' }));
    const safetyChip = () => chip('Conseils de sécurité', { intent: 'learn', topic: 'safety' });
    /* Quelques spots d’une recherche, posés sous une phrase d’introduction. */
    function attach(ans, w, intro) {
      if (!w || !w.cards || !w.cards.length) return false;
      if (intro) ans.text.push(intro);
      ans.cards = w.cards; ans.list = w.list; ans.pager = w.pager || null;
      if (w.needs) ans.needs = (ans.needs || []).concat(w.needs);
      return true;
    }

    const SJ = {};

    /* Crème solaire, prévenir un coup de soleil : la phrase déjà publiée, puis ce qui relève d’un pharmacien. */
    SJ.sun = function (q) {
      const eco = KB && KB.topic ? KB.topic('eco') : null, ans = { intent: 'sun', text: [], actions: [], chips: [] };
      if (eco && eco.more) ans.text.push(say(eco.more[0]));
      if (q.prevent) ans.text.push(say('Côté tenue, le repère de l’app pour une eau au-dessus de 22 °C, c’est le shorty ou le lycra.'));
      ans.text.push(say(q.kid ? 'Pour un enfant, l’indice et le produit se choisissent avec un pharmacien ou un médecin : ce n’est pas dans mes fiches.'
        : 'L’indice et le produit qui vont à ta peau ne sont pas dans mes fiches : vois ça avec un pharmacien ou un médecin.'));
      if (eco) { ans.more = () => ({ intent: 'sun', text: [say(eco.text[0])], chips: [] }); ans.chips.push(chip('Dis-m’en plus', { intent: 'more' })); }
      ans.chips.push(chip('Quelle combinaison ?', { intent: 'learn', topic: 'wetsuit' }), safetyChip());
      return ans;
    };
    SJ.gearflight = function () {
      return { intent: 'gearflight', text: [say('Le transport du matériel et les règles des compagnies ne sont pas dans l’app : vérifie auprès de ta compagnie aérienne avant de réserver.'),
        say('Ce que je peux te donner : la combinaison à prévoir selon l’eau, et la liste « Avant de partir » d’un spot.')],
        chips: [chip('Quelle combinaison ?', { intent: 'learn', topic: 'wetsuit' }), chip('Quelle planche ?', { intent: 'learn', topic: 'board' }), chip('Préparer un voyage', { intent: 'trip' })] };
    };
    SJ.journey = function (q) {
      const c = countryOf(q), ans = { intent: 'journey', text: [q.distance ? say('Les vols et les distances ne sont pas dans l’app : vérifie auprès de ta compagnie aérienne.')
        : say('Les vols et les conseils pour le trajet, ce n’est pas dans l’app.') + ' ' + say('Pour le vol, vois avec ta compagnie aérienne.')], actions: [], chips: [] };
      if (c) {
        ans.text.push(say(q.family ? '*{0}* : je connais le guide du pays, la bonne saison, les plages en famille et le numéro d’urgence.' : '*{0}* : je connais le guide du pays, la bonne saison, les spots et le numéro d’urgence.', countryName(c)));
        ans.actions.push(guideBtn(c));
        ans.chips.push(chip('Infos pratiques', { intent: 'practical', country: c }), chip('Sa meilleure saison', { intent: 'when', country: c }),
          q.family ? chip('Plages calmes en famille', { intent: 'where', family: true, country: c }) : chip('Ses meilleurs spots', { intent: 'where', country: c }), chip('Numéros d’urgence', { intent: 'emergency', country: c }));
      } else {
        ans.text.push(say('Je peux préparer le voyage avec toi, te proposer des plages en famille ou t’ouvrir le guide d’un pays.'));
        ans.chips.push(chip('Préparer un voyage', { intent: 'trip' }), chip('Plages calmes en famille', { intent: 'where', family: true }), chip('Où partir {0} ?', { intent: 'where', month: today().getMonth() }, inMonth(today().getMonth())));
      }
      return ans;
    };
    SJ.insurance = function (q) {
      const c = countryOf(q), ans = { intent: 'insurance', text: [say('L’assurance voyage n’est pas dans mes fiches. Pour savoir si elle est obligatoire, vérifie auprès des sources officielles du pays et de ton assureur.'),
        say('De mon côté, je peux t’aider à préparer le voyage et te donner les infos pratiques d’un pays.')], actions: [], chips: [chip('Préparer un voyage', { intent: 'trip' })] };
      if (c) { ans.actions.push(guideBtn(c)); ans.chips.push(chip('Infos pratiques', { intent: 'practical', country: c }), chip('Numéros d’urgence', { intent: 'emergency', country: c })); }
      else ans.chips = ans.chips.concat(askChips('practical', true));
      return ans;
    };

    /* Âge minimum pour une activité : pas dans les fiches. Le repère publié sur l’activité, puis des spots pour débuter. */
    SJ.agemin = function (q) {
      const act = q.act && SPORT_LABEL[q.act] ? q.act : null, ans = { intent: 'agemin', text: [], cards: [], actions: [], chips: [] };
      ans.text.push(act === 'plongee' ? say('L’âge minimum pour la plongée n’est pas dans mes fiches : il se confirme avec un centre de plongée.')
        : act ? say('L’âge minimum ({0}) n’est pas dans mes fiches : il se confirme sur place, avec l’école ou le club.', low(sportLabel(act)))
          : say('L’âge minimum n’est pas dans mes fiches : il se confirme sur place, avec l’école ou le club.'));
      if (act && kbText(act)) ans.text.push(kbText(act));
      if (act === 'paddle' && kbText('kayak')) ans.text.push(kbText('kayak'));
      if (act) attach(ans, A.where({ act, family: true }), say('Des spots classés débutant, au danger estimé bas :'));
      if (ans.cards.length) ans.note = txt('Pour une sortie en famille, je garde les spots débutants au danger estimé le plus bas.');
      ans.chips.push(safetyChip(), beginnerChip(act, true));
      return ans;
    };
    SJ.baby = function () {
      return { intent: 'baby', text: [say('Les fiches ne traitent pas des bébés : quand et comment l’emmener à la plage ou dans l’eau, c’est une question pour un médecin ou un pédiatre.'),
        say('Moi, je peux te proposer des plages calmes, classées débutant et au danger estimé bas, ou te dire où l’eau est chaude en moyenne.')],
        chips: [chip('Plages calmes en famille', { intent: 'where', family: true }), chip('Eau chaude', { intent: 'where', warm: true, family: true }), safetyChip()] };
    };

    /* Pluie : les jours de pluie par mois des normales du climat (les mêmes que la fiche), toujours « en moyenne ». */
    function rainStats(list) {
      const l = lite(); if (!l) return null;
      const sum = Array(12).fill(0); let n = 0;
      for (const s of list) { const r = l[s.id], w = r && r[3]; if (!Array.isArray(w) || w.length < 12 || w.some(v => v == null || !Number.isFinite(v))) continue; n++; for (let m = 0; m < 12; m++) sum[m] += w[m]; }
      if (!n) return null;
      const avg = sum.map(v => Math.round(v / n)), hi = Math.max(...avg), lo = Math.min(...avg);
      return { n, avg, hi, lo, flat: hi - lo < 4, wet: avg.map((v, m) => (v >= lo + .6 * (hi - lo) ? m : -1)).filter(m => m >= 0), dry: avg.map((v, m) => (v <= lo + .25 * (hi - lo) ? m : -1)).filter(m => m >= 0) };
    }
    const days = n => (n === 1 ? txt('1 jour de pluie dans le mois') : txt('{0} jours de pluie dans le mois', n));
    SJ.rain = function (q) {
      const ans = { intent: 'rain', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, g = s ? { list: [s], label: shortName(s) } : hasGeo(q) ? geoFilter(q) : null, c = countryOf(q);
      /* « Il pleut, je peux surfer quand même ? » : la pluie n’est pas un critère de sécurité des fiches ; la consigne publiée, puis les conditions du jour. */
      if (q.go) {
        ans.text.push(say('Mes fiches ne jugent pas la pluie : pour entrer dans l’eau, ce sont les conditions du jour et les consignes locales qui comptent.'));
        ans.text.push(say('Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.'));
        if (s) { ans.text.push(gaugeLine(s)); ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour')); sosLine(s, ans); ans.chips.push(chip('Les conditions du jour', { intent: 'conditions', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id })); }
        else ans.chips = askChips('conditions', false, q);
        ans.note = txt(SAFE_NOTE);
        return ans;
      }
      if (!g) {
        ans.text.push(say('Pour la pluie, dis-moi un pays ou un spot : je te donne les jours de pluie par mois, en moyenne.'));
        ans.chips = askChips('sujet', true).map(x => Object.assign(x, { act: Object.assign({}, x.act, { sujet: 'rain' }) }));
        return ans;
      }
      if (!lite()) ans.needs = ['lite'];
      /* v19 : « le Costa Rica est-il encore bien pour surfer en saison des pluies ? » : la saison du sport d’abord, telle que la
         donnent les données (la même règle que la saison d’un pays), puis la pluie. */
      if (q.act && SPORT_LABEL[q.act] && q.month == null) {
        const fam = q.country ? familyOf(q.act) : null;
        const r = fam ? countryMonths(q.country, fam) : (climate() ? groupMonths(g.list, [q.act]) : null);
        if (r && !r.unseen && r.ranges && r.ranges.length) ans.text.push(say('*{0}* ({1}) : la meilleure période, c’est {2}.', g.label, low(sportLabel(q.act)), period(r.ranges, r.mostly)));
        else if (!climate()) ans.needs = (ans.needs || []).concat('climate');
      }
      const st = rainStats(g.list);
      if (!st) ans.text.push(say('*{0}* : je n’ai pas de moyenne de pluie.', g.label));
      else {
        if (q.month != null) ans.text.push(say('*{0}* {1} : {2}, en moyenne.', g.label, inMonth(q.month), days(st.avg[q.month])));
        if (st.flat) ans.text.push(say('*{0}* : pas de saison des pluies nette dans nos moyennes, entre {1} et {2} jours de pluie par mois.', g.label, st.lo, st.hi));
        else {
          const wetLo = Math.min(...st.wet.map(m => st.avg[m]));
          ans.text.push(say('*{0}* : il pleut surtout {1}, avec {2} à {3} jours de pluie par mois en moyenne.', g.label, period(SDM.ranges(st.wet), false), wetLo, st.hi));
          if (st.dry.length) ans.text.push(say('Le plus sec, c’est {0}.', period(SDM.ranges(st.dry), false)));
        }
        if (st.n > 1) ans.after.push(say('C’est la moyenne de mes {0} spots : d’un spot à l’autre, ça peut changer.', st.n));
      }
      /* Ce que le guide du pays et les fiches publient sur la saison des pluies. */
      const said = [];
      if (c) for (const t of guideMentions(c, TXT.rain, 2)) said.push({ k: txt('Guide du pays'), v: t });
      for (const x of g.list) for (const t of mentions(x, TXT.rain, 1)) if (said.length < 3) said.push({ k: shortName(x), v: t });
      if (said.length) { ans.facts = said; if (st) ans.text.push(say('Ce que disent le guide et les fiches :')); }
      if (c && env.guide && !env.guide()) ans.needs = (ans.needs || []).concat('guide');
      ans.note = txt(CLIM_NOTE);
      if (s) { ans.actions.push(tab(s, 'saisons', 'Voir les saisons')); ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Les conditions du jour', { intent: 'conditions', spot: s.id })); }
      else { if (c) ans.actions.push(guideBtn(c)); ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }), chip('Ses meilleurs spots', { intent: 'where' })); }
      return ans;
    };
    /* « Il pleut, on fait quoi ? » : les activités à terre ne sont pas dans les fiches. */
    SJ.rainyday = function (q) {
      const ans = { intent: 'rainyday', text: [say('Les activités à terre et les idées pour les jours de pluie ne sont pas dans mes fiches.')], cards: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null;
      if (s) {
        ans.text.push(say('Pour *{0}*, je peux te donner les conditions du jour, la bonne saison et le guide du pays.', shortName(s)));
        ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'), guideBtn(s.country));
        ans.chips.push(chip('Les conditions du jour', { intent: 'conditions', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
        if (q.family) ans.chips.push(chip('Plages calmes en famille', { intent: 'where', family: true, country: s.country }));
      } else if (hasGeo(q)) {
        const g = geoFilter(q);
        if (!attach(ans, A.where(Object.assign({}, q, { month: null, months: null })), q.family ? say('*{0}* : pour les jours sans pluie, voilà des spots en famille.', g.label) : say('*{0}* : pour les jours sans pluie, voilà des spots.', g.label)))
          ans.text.push(say('Dis-moi un spot : je te donne ses conditions du jour et sa bonne saison.'));
        ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }));
        if (q.country) { ans.actions.push(guideBtn(q.country)); ans.chips.push(chip('Infos pratiques', { intent: 'practical' })); }
      } else ans.text.push(say('Dis-moi où tu es : je te donne les conditions du jour d’un spot ou le guide du pays.'));
      return ans;
    };
    /* Cyclones : ce que les fiches et le guide publient, sinon l’aveu honnête ; puis la consigne publiée et les moyennes du mois. */
    SJ.cyclone = function (q) {
      const ans = { intent: q.whenQ ? 'when' : 'cyclone', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, g = s ? { list: [s], label: shortName(s) } : hasGeo(q) ? geoFilter(q) : null, c = countryOf(q);
      const said = [];
      if (g) {
        if (c) for (const t of guideMentions(c, TXT.cyclone, 1)) said.push({ k: txt('Guide du pays'), v: t });
        for (const x of g.list) for (const t of mentions(x, TXT.cyclone, 1)) if (said.length < 3) said.push({ k: shortName(x), v: t });
      }
      if (said.length) { ans.text.push(say('Voilà ce que les fiches publient sur les cyclones :')); ans.facts = said; }
      else ans.text.push(g ? say('*{0}* : je n’ai pas la saison des cyclones dans l’app.', g.label) : say('Je n’ai pas de calendrier des cyclones dans l’app. Certaines fiches en parlent : dis-moi un pays ou un spot.'));
      ans.after.push(say('Suis le service météo officiel du pays avant et pendant ton séjour.') + ' ' + say('Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.'));
      if (g && q.month != null) {
        const st = rainStats(g.list);
        if (st) ans.after.push(say('*{0}* {1} : {2}, en moyenne.', g.label, inMonth(q.month), days(st.avg[q.month])));
        if (!lite()) ans.needs = ['lite'];
      }
      if (c && env.guide && !env.guide()) ans.needs = (ans.needs || []).concat('guide');
      ans.note = txt(SAFE_NOTE);
      if (c) ans.actions.push(guideBtn(c));
      if (g) ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }), chip('Numéros d’urgence', { intent: 'emergency' }));
      else ans.chips = askChips('sujet', true).map(x => Object.assign(x, { act: Object.assign({}, x.act, { sujet: 'cyclone' }) }));
      return ans;
    };
    /* Une alerte météo, une vigilance, un tsunami : l’app ne suit pas les alertes officielles. Le service météo du pays, la consigne
       publiée, puis les conditions du jour et le numéro d’urgence. Jamais « je ne peux pas t’envoyer d’alerte ». */
    SJ.alert = function (q) {
      const ans = { intent: 'alert', text: [say('Je n’ai pas les alertes en cours : l’app ne suit pas les vigilances officielles.')], facts: [], after: [], actions: [], chips: [] };
      ans.text.push(say('Suis le service météo officiel du pays avant et pendant ton séjour.') + ' ' + say('Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.'));
      const s = q.spot ? spotOf(q.spot) : null, c = countryOf(q);
      if (s) { ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour')); ans.after.push(say('Les conditions du jour se lisent dans l’onglet Conditions de la fiche.')); sosLine(s, ans); ans.chips.push(chip('Les conditions du jour', { intent: 'conditions', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id })); }
      else if (c) { emergencyLines(c, ans, { after: true }); ans.actions.push(guideBtn(c)); ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', country: c }), chip('Numéros d’urgence', { intent: 'emergency', country: c })); }
      else ans.chips.push(safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
      ans.note = txt(SAFE_NOTE);
      return ans;
    };
    /* Eau du robinet, transports sur place : hors des fiches. Ce que le guide du pays sait vient ensuite. */
    SJ.tapwater = function (q) {
      const c = countryOf(q), ans = { intent: 'tapwater', text: [say('L’eau du robinet n’est pas dans mes fiches : vérifie auprès des sources officielles avant de partir.')], facts: [], actions: [], chips: [] };
      if (c) { const p = A.practical({ country: c, n: '' }); ans.text = ans.text.concat(p.text); ans.facts = p.facts; ans.actions = p.actions; ans.chips = p.chips; if (p.needs) ans.needs = p.needs; }
      else { ans.text.push(say('Pour quel pays ? Je te donne la monnaie, les prises et le sens de conduite.')); ans.chips = askChips('practical', true); }
      return ans;
    };
    SJ.transport = function (q) {
      const c = countryOf(q), ans = { intent: 'transport', text: [say('Les transports sur place ne sont pas dans l’app : renseigne-toi sur place ou auprès des sources officielles du pays.')], facts: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, access = s && s.visit && s.visit.access && s.visit.access.t;
      if (access) { ans.text.push(say('*{0}* : pour l’accès, la fiche dit ceci.', shortName(s))); ans.facts.push({ k: '', v: tr(access) }); }
      if (c) {
        const guide = env.guide ? env.guide() : null, b = guide && guide[c] && guide[c].brief;
        if (!guide && env.guide) ans.needs = ['guide'];
        if (b && b.driving && b.driving.t) { if (!access) ans.text.push(say('*{0}*, ce que dit le guide du pays :', countryName(c))); ans.facts.push({ k: txt('Conduite'), v: b.driving.t }); }
        ans.actions.push(guideBtn(c));
        ans.chips.push(chip('Infos pratiques', { intent: 'practical', country: c }), chip('Ses meilleurs spots', { intent: 'where', country: c }), chip('Numéros d’urgence', { intent: 'emergency', country: c }));
      } else ans.chips = askChips('practical', true);
      return ans;
    };

    /* Écoles et cours : l’app ne liste pas les écoles et n’a pas leurs prix. Elle sait quels spots sont classés débutant. */
    const withSchools = (act, list) => (list || idx.spots).filter(s => familyFit(s) && (!act || sportsOf(s).includes(act)) && mentions(s, TXT.school, 1).length);
    SJ.lessonprice = function (q) {
      const act = q.act && SPORT_LABEL[q.act] ? q.act : 'surf', ans = { intent: 'lessonprice', text: [], cards: [], actions: [], chips: [] };
      ans.text.push(say('Le prix des cours n’est pas dans l’app : il se demande aux écoles sur place. Moi, je n’ai que le repère de prix de la nuit.'));
      const list = ranked(withSchools(act, hasGeo(q) ? geoFilter(q).list : null), { act, level: 'debutant' }, today().getMonth()).slice(0, 3);
      if (list.length) {
        ans.text.push(say('Des spots classés débutant dont la fiche parle d’écoles :'));
        ans.cards = list.map(s => card(s, [txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', (gaugeOf(s) || { n: 0 }).n)]));
        ans.list = list.map(s => s.id);
        ans.chips.push(chip('Prix de la nuit : {0}', { intent: 'budget', spot: list[0].id }, shortName(list[0])));
      }
      ans.chips.push(beginnerChip(act), safetyChip());
      return ans;
    };
    SJ.firstlesson = function (q) {
      const act = q.act && SPORT_LABEL[q.act] ? q.act : 'surf', ans = { intent: 'firstlesson', text: [], cards: [], actions: [], chips: [] };
      if (kbText(act)) ans.text.push(kbText(act));
      ans.text.push(say('Le déroulé exact du cours se voit avec l’école : je n’ai pas son programme.'));
      attach(ans, A.where({ act, level: 'debutant' }), say('Pour un premier cours, des spots classés débutant :'));
      if (ans.cards.length) ans.note = txt('Le niveau dépend des conditions du jour et du secteur choisi.');
      ans.chips.push(safetyChip());
      if (act === 'surf') ans.chips.push(chip('Quelle planche ?', { intent: 'learn', topic: 'board' }));
      return ans;
    };
    SJ.school = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, ans = { intent: 'school', text: [], facts: [], after: [], cards: [], actions: [], chips: [] };
      const act = q.act && SPORT_LABEL[q.act] ? q.act : (s ? sportsOf(s)[0] : 'surf');
      ans.text.push(say('L’app ne liste pas les écoles : elles se cherchent sur place.') + (act === 'surf' ? ' ' + say('Une école au début, c’est l’idéal pour la sécurité.') : ''));
      if (s) {
        ans.text.push(classLine(s) + (q.family && !familyFit(s) ? ' ' + say('Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.') : ''));
        const lines = dangerLines(s);
        if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 2)) ans.facts.push({ k: '', v: tr(line) }); }
        if (s.tip) ans.after.push(say('Le conseil de la fiche : {0}', tr(s.tip)));
        ans.note = txt('Le niveau dépend des conditions du jour et du secteur choisi.');
        ans.actions.push(open(s), tab(s, 'securite', 'Voir la sécurité du spot'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
        ans.told = s.id;
      } else {
        attach(ans, A.where(Object.assign({}, q, { act, level: q.family ? null : 'debutant', month: null, months: null })), say('Voilà des spots classés débutant :'));
        ans.chips.push(safetyChip(), beginnerChip(act, q.family));
      }
      return ans;
    };
    /* Location de matériel : pas dans l’app. La fiche dit le reste (niveau, dangers, règle de plongée). */
    SJ.rental = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, ans = { intent: 'rental', text: [say('La location de matériel n’est pas dans l’app : demande à une école, à un centre ou à un magasin sur place.')], facts: [], after: [], actions: [], chips: [] };
      if (s) {
        ans.text.push(classLine(s));
        const lines = dangerLines(s);
        if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 3)) ans.facts.push({ k: '', v: tr(line) }); }
        if (sportsOf(s).includes('plongee') && (q.levelQ || q.act === 'plongee') && kbText('plongee')) ans.after.push(kbText('plongee'));
        ans.note = txt(SAFE_NOTE);
        ans.actions.push(open(s), tab(s, 'activites', 'Voir l’onglet Préparer'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi mettre dans le sac ?', { intent: 'gear', spot: s.id }));
        ans.told = s.id;
      } else {
        ans.text.push(say('Avec un spot et un mois, je te donne le repère de combinaison pour l’eau de là-bas.'));
        ans.chips = [chip('Quelle combinaison ?', { intent: 'learn', topic: 'wetsuit' }), chip('Quelle planche ?', { intent: 'learn', topic: 'board' })];
      }
      return ans;
    };

    /* « Comment y aller ? », « où se garer ? », « les chiens ? », « à éviter ? » : les lignes de la carte « Y aller » de la fiche. */
    SJ.visit = function (q) {
      const s = spotOf(q.spot), ans = { intent: 'visit', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) return A.unknown(q);
      const rows = { access: [['Accès', 'access'], ['Stationnement', 'parking']], parking: [['Stationnement', 'parking'], ['Accès', 'access']], rules: [['Règles locales', 'localRules']], avoid: [['À éviter', 'avoid']] }[q.kind] || [];
      for (const [label, key] of rows) { const row = s.visit && s.visit[key]; if (row && typeof row === 'object' && row.t) ans.facts.push({ k: txt(label), v: tr(row.t) }); }
      ans.text.push(ans.facts.length ? say('*{0}* : voilà ce que dit la fiche.', shortName(s)) : say('*{0}* : la fiche n’a pas cette info, elle est à vérifier sur place.', shortName(s)));
      ans.actions.push(open(s));
      ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quoi mettre dans le sac ?', { intent: 'gear', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    /* « C’est surveillé ? » : oui si la fiche le dit, sinon « la fiche ne le dit pas », jamais un oui deviné. */
    SJ.supervised = function (q) {
      const s = spotOf(q.spot);
      if (!s) return SJ.supervisedList(q);
      const ans = { intent: 'supervised', text: [], facts: [], after: [], actions: [], chips: [] }, name = shortName(s);
      const found = mentions(s, TXT.supervised, 2);
      if (found.length) {
        ans.text.push(say('*{0}* : voilà ce que la fiche dit de la surveillance.', name)); for (const t of found) ans.facts.push({ k: '', v: t });
        /* « Sans maître-nageur » : pas de poste où vérifier des horaires. */
        if (!found.some(t => UNSUPERVISED_RX.test(norm(t)))) ans.after.push(say('Les dates et les horaires changent : vérifie au poste de secours en arrivant.'));
      }
      else {
        ans.text.push(say('*{0}* : la fiche ne dit pas si la plage est surveillée. Renseigne-toi sur place (au poste de secours s’il y en a un).', name));
        ans.text.push(gaugeLine(s));
        for (const line of keyLines(s, 2)) ans.facts.push({ k: '', v: tr(line) });
      }
      sosLine(s, ans);
      ans.note = txt(SAFE_NOTE);
      ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Numéros d’urgence', { intent: 'emergency', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    SJ.supervisedList = function (q) {
      const ans = { intent: 'supervised', text: [say('La surveillance se vérifie sur place, au poste de secours : mes fiches ne la donnent pas toujours.')], cards: [], actions: [], chips: [] };
      if (hasGeo(q) || q.family) {
        const w = A.where(Object.assign({}, q, { family: true, month: null, months: null }));
        if (attach(ans, w, say('Voilà des spots classés débutant, au danger estimé bas :'))) ans.note = txt('Pour une sortie en famille, je garde les spots débutants au danger estimé le plus bas.');
        else ans.text = ans.text.concat(w.text);
        ans.chips = (w.chips || []).slice(0, 3);
      } else {
        if (kbText('baignade')) ans.text.push(kbText('baignade'));
        ans.text.push(say('Dis-moi une plage : je regarde si sa fiche parle de surveillance.'));
        ans.chips = [chip('Plages calmes en famille', { intent: 'where', family: true }), safetyChip()];
      }
      return ans;
    };

    /* Requins, méduses, crocodiles, oursins : ce que disent les lignes de danger, jamais « il n’y en a pas ». */
    const hazardOf = id => HAZARD_RX.find(x => x[0] === id) || HAZARD_RX[0];
    const hazardLines = (s, hz) => dangerLines(s).filter(line => hz[1].test(norm(line).replace(WHALE_SHARK_RX, ' ')));
    SJ.hazard = function (q) {
      const hz = hazardOf(q.hz), label = low(tr(hz[2])), ans = { intent: 'hazard', text: [], facts: [], after: [], cards: [], actions: [], chips: [] };
      /* « de requins », « d’oursins » : l’élision du français ; en anglais et en espagnol, le libellé seul. */
      const deLabel = lang() === 'fr' ? (/^[aeiouyhéèêàâîôû]/i.test(label) ? 'd’' : 'de ') + label : label;
      const s = q.spot ? spotOf(q.spot) : null;
      if (s) {
        const name = shortName(s), lines = hazardLines(s, hz), other = mentions(s, hz[1], 2, WHALE_SHARK_RX).filter(t => !lines.some(l => dot(tr(l)) === t));
        if (lines.length) { ans.text.push(say('*{0}* : oui, la fiche en parle dans ses lignes de danger.', name)); for (const line of lines.slice(0, 2)) ans.facts.push({ k: '', v: tr(line) }); }
        else ans.text.push(say('*{0}* : la fiche ne signale pas {1} dans ses lignes de danger. Ça ne veut pas dire qu’il n’y en a jamais.', name, deLabel));
        for (const t of other.slice(0, 1)) ans.facts.push({ k: txt('La fiche'), v: t });
        /* L’onglet Nature de la zone cite parfois l’espèce. */
        const z = env.zone ? env.zone(s) : null, sp = z && Array.isArray(z.sp) ? z.sp.filter(x => hz[1].test(norm(x[0]).replace(WHALE_SHARK_RX, ' '))).slice(0, 2) : [];
        if (sp.length) { ans.after.push(say('L’onglet Nature de la zone « {0} » cite :', tr(z.l)) + ' ' + sp.map(x => esc(tr(x[0]) + (x[4] ? ' (' + low(tr(x[4])).replace(/\.$/, '') + ')' : ''))).join(', ') + '.'); }
        else if (!s.fauna && !z) ans.after.push(say('Je n’ai pas de faune documentée pour *{0}*. L’onglet Nature de la fiche montre ce qui a été observé autour.', name));
        ans.after.push(say('Demande aux sauveteurs ou à un club sur place : les consignes locales priment.'));
        if (!lines.length) { const g = gaugeOf(s), rest = keyLines(s, 2); if (g || rest.length) { ans.text.push(gaugeLine(s)); for (const line of rest) ans.facts.push({ k: '', v: tr(line) }); } }
        sosLine(s, ans);
        ans.note = txt(SAFE_NOTE);
        ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'), tab(s, 'faune', 'Voir l’onglet Nature'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('La faune du coin', { intent: 'fauna', spot: s.id }), chip('Numéros d’urgence', { intent: 'emergency', spot: s.id }));
        ans.told = s.id;
        return ans;
      }
      if (q.country && guideMentions(q.country, hz[1], 1).some(t => SAFE_TIP_RX.test(norm(t)))) return A.safety(q);
      if (hasGeo(q) || (q.cmp && q.cmp.countries)) {
        /* Juste après une comparaison de deux pays : les deux pays ensemble. */
        const two = q.cmp && q.cmp.countries && q.cmp.countries.length === 2 ? q.cmp.countries : null;
        const g = two ? { list: idx.spots.filter(x => two.includes(x.country)), label: txt('{0} et {1}', countryName(two[0]), countryName(two[1])) } : geoFilter(q), c = two ? null : countryOf(q), hits = g.list.filter(x => hazardLines(x, hz).length);
        if (!hits.length) {
          ans.text.push(g.list.length === 1 ? say('*{0}* : la fiche ne signale pas {1} dans ses lignes de danger. Ça ne veut pas dire qu’il n’y en a jamais.', g.label, deLabel)
            : say('*{0}* : aucune de mes {1} fiches ne signale {2} dans ses lignes de danger.', g.label, g.list.length, deLabel) + ' ' + say('Ça ne veut pas dire qu’il n’y en a pas.'));
        } else {
          ans.text.push(hits.length === 1 ? say('*{0}* : une fiche sur {1} signale des {2} dans ses lignes de danger.', g.label, g.list.length, label) : say('*{0}* : {1} fiches sur {2} signalent des {3} dans leurs lignes de danger.', g.label, hits.length, g.list.length, label));
          const top = hits.slice().sort((a, b) => (gaugeOf(b) || { n: 0 }).n - (gaugeOf(a) || { n: 0 }).n).slice(0, 3);
          ans.cards = top.map(x => card(x, [tr(hazardLines(x, hz)[0])]));
          ans.list = top.map(x => x.id);
        }
        if (c) for (const t of guideMentions(c, hz[1], 1)) ans.facts.push({ k: txt('Guide du pays'), v: t });
        /* Une fiche qui en parle ailleurs que dans ses lignes de danger (« de jeunes requins citrons dans le lagon »). */
        const told = [];
        for (const x of g.list.filter(y => !hazardLines(y, hz).length)) for (const t of mentions(x, hz[1], 1, WHALE_SHARK_RX)) if (told.length < 2) told.push({ k: shortName(x), v: t });
        if (told.length) { ans.after.unshift(say('Ce que disent les fiches, hors des lignes de danger :') + ' ' + told.map(f => esc(f.k + kv('', f.v))).join(' ')); }
        if (q.month != null) ans.after.push(say('Mes fiches ne donnent pas de période pour les {0}.', label));
        ans.after.push(say('Demande aux sauveteurs sur place et regarde les drapeaux : les consignes locales priment.'));
        if (c) emergencyLines(c, ans, { after: true });
        if (c && env.guide && !env.guide()) ans.needs = ['guide'];
        ans.note = txt(SAFE_NOTE);
        if (c) ans.actions.push(guideBtn(c));
        ans.chips.push(chip('Ses spots les plus sûrs', { intent: 'where', sort: 'safest' }), chip('Numéros d’urgence', { intent: 'emergency' }));
        return ans;
      }
      /* « On évite quel pays ? » : jamais de promesse d’absence ; les pays dont les fiches en parlent le plus, comptés. */
      if (q.avoid) {
        ans.text.push(say('Je ne peux jamais te promettre qu’il n’y a pas de {0} : les fiches les signalent dans leurs lignes de danger, spot par spot.', label));
        const count = {}; for (const x of idx.spots) if (hazardLines(x, hz).length) count[x.country] = (count[x.country] || 0) + 1;
        const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 4);
        if (top.length) { ans.text.push(say('Les pays où les fiches en parlent le plus :')); for (const c of top) ans.facts.push({ k: countryName(c), v: count[c] === 1 ? txt('{0} spot', 1) : txt('{0} spots', count[c]) }); }
        ans.after.push(say('Pour une baignade tranquille, je peux te proposer des plages calmes, classées débutant au danger estimé bas.'));
        for (const c of top.slice(0, 2)) ans.chips.push(chip('{0}', { intent: 'sujet', sujet: 'hazard', hz: hz[0], country: c }, kv(cap(label), countryName(c))));
        ans.chips.push(chip('Plages calmes en famille', { intent: 'where', family: true }));
        ans.note = txt(SAFE_NOTE);
        return ans;
      }
      /* Sans lieu : pas de chiffres dans l’app, et les pays dont les fiches en parlent le plus. */
      ans.text.push(ATTACK_RX.test(q.n || '') ? say('Je n’ai pas de chiffres sur les attaques dans l’app.') + ' ' + say('Les fiches signalent les {0} dans leurs lignes de danger, spot par spot.', label)
        : say('Les fiches signalent les {0} dans leurs lignes de danger, spot par spot.', label));
      ans.text.push(say('Dis-moi un spot ou un pays, et je regarde ce que disent ses fiches.'));
      const count = {}; for (const x of idx.spots) if (hazardLines(x, hz).length) count[x.country] = (count[x.country] || 0) + 1;
      for (const c of Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3)) ans.chips.push(chip('{0}', { intent: 'sujet', sujet: 'hazard', hz: hz[0], country: c }, kv(cap(label), countryName(c))));
      ans.chips.push(chip('Un spot pour débuter', { intent: 'where', level: 'debutant' }));
      ans.note = txt(SAFE_NOTE);
      return ans;
    };

    /* « La marée haute, c’est à quelle heure demain ? » : l’app n’a pas les horaires des marées. Le service officiel du pays ou le
       poste de secours, sans nommer de site ; puis ce que la fiche dit de la marée. */
    SJ.tidetime = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, ans = { intent: 'tidetime', text: [], facts: [], after: [], actions: [], chips: [] };
      if (s && env.inland && env.inland(s)) { ans.text.push(say('*{0}* est en eau douce : pas de marée ici.', shortName(s))); ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour')); return ans; }
      ans.text.push(say('Je n’ai pas les horaires des marées, ni pour aujourd’hui ni pour demain. Pour l’heure de la marée haute ou basse, regarde le service officiel des marées du pays, ou demande au poste de secours.'));
      if (s) {
        const found = mentions(s, TXT.tide, 3);
        if (found.length) { ans.text.push(say('Ce que la fiche de *{0}* dit de la marée :', shortName(s))); for (const t of found) ans.facts.push({ k: '', v: t }); }
        ans.after.push(say('Dans l’onglet Conditions de la fiche, l’app montre seulement si la marée monte ou descend, sans heure.'));
        ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
        ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
        ans.told = s.id;
      } else ans.chips = askChips('tides', false, q);
      ans.note = txt(SAFE_NOTE);
      return ans;
    };
    /* « Ça marche à quelle marée ? » : ce que la fiche en dit, sinon « je ne l’ai pas », jamais la marée du jour à la place. */
    SJ.tidebest = function (q) {
      const s = spotOf(q.spot), ans = { intent: 'tidebest', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) return A.tides(q);
      const name = shortName(s);
      if (env.inland && env.inland(s)) { ans.text.push(say('*{0}* est en eau douce : pas de marée ici.', name)); ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour')); return ans; }
      const found = mentions(s, TXT.tide, 3), best = found.some(t => BEST_RX.test(norm(t)));
      if (found.length) { ans.text.push(best ? say('*{0}* : voilà ce que la fiche dit de la marée.', name) : say('*{0}* : la fiche ne dit pas à quelle marée le spot marche le mieux. Voilà ce qu’elle dit de la marée.', name)); for (const t of found) ans.facts.push({ k: '', v: t }); }
      else ans.text.push(say('*{0}* : je n’ai pas sa meilleure marée dans la fiche. Demande sur place, à une école ou aux habitués.', name));
      const rest = keyLines(s, 4).map(l => dot(tr(l))).filter(t => !found.includes(t)).slice(0, 2);
      if (q.dangerQ) { ans.text.push(gaugeLine(s) + ' ' + say('La fiche ne précise pas le danger selon la marée.')); sosLine(s, ans); }
      else if (rest.length && !found.length) ans.text.push(say('Ce que la fiche signale :'));
      if (q.dangerQ || !found.length) for (const t of rest) ans.facts.push({ k: '', v: t });
      ans.after.push(say('La marée du jour se lit dans l’onglet Conditions de la fiche.'));
      ans.note = txt(SAFE_NOTE);
      ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Les conditions du jour', { intent: 'conditions', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    /* Le vent d’un spot : ce que la fiche en dit, puis le dernier relevé ou l’onglet Conditions. */
    /* Sens du vent du dernier relevé pour ce spot (SpotDataModel.windSide, comme l’onglet Conditions) : jamais deviné. */
    function windSide(s, v) {
      const side = SDM && SDM.windSide && v && v.windDir != null && v.windKmh != null ? SDM.windSide(v.windDir, s.wind) : null;
      return side === 'offshore' ? say('Le vent vient de la terre (offshore) : il lisse les vagues, mais il pousse vers le large.') : side === 'onshore' ? say('Le vent vient du large (onshore) : il hache les vagues.') : side === 'cross' ? say('Le vent arrive de côté : il te déporte le long de la plage.') : '';
    }
    SJ.wind = function (q) {
      const s = spotOf(q.spot), ans = { intent: 'wind', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) return A.conditions(q);
      const name = shortName(s), found = mentions(s, TXT.wind, 3);
      if (found.length) { ans.text.push(say('*{0}* : voilà ce que la fiche dit du vent.', name)); for (const t of found) ans.facts.push({ k: '', v: t }); }
      else ans.text.push(say('*{0}* : la fiche ne décrit pas le vent du spot.', name));
      if (q.side && kbText('wind')) ans.after.push(kbText('wind'));
      /* « Ça souffle combien en moyenne en mars ? » : les normales de vent du mois (vent, rafales, jours de vent soutenu), jamais une prévision. */
      const c = climate() && climate()[s.id], mm = q.month != null && !q.now ? q.month : /\b(moyenne|average|media|en general|habituellement|usually|normalmente)\b/.test(q.n || '') ? today().getMonth() : null;
      if (!climate()) ans.needs = ['climate'];
      if (c && SDM && mm != null) {
        const d = SDM.month(c, mm);
        if (d && d.kiteMax != null && d.kiteMax <= SDM.WIND_SEEN) ans.after.unshift(say('*{0}* : le vent local échappe à nos moyennes. Regarde plutôt les conditions du jour sur la fiche.', name));
        else if (d && d.wind != null) {
          /* Les moyennes d’abord ; ce que la fiche dit du vent passe après. */
          const fiche = ans.facts.map(f => f.v); ans.facts = []; ans.text = [];
          if (fiche.length) ans.after.unshift(say('Ce que dit la fiche :') + ' ' + fiche.map(esc).join(' '));
          ans.facts.push({ k: txt('Vent'), v: txt('{0} en moyenne', env.units('wind', d.wind)) });
          if (d.gust != null) ans.facts.push({ k: txt('Rafales'), v: txt('{0} en moyenne', env.units('wind', d.gust)) });
          if (d.kite != null) ans.facts.push({ k: txt('Vent soutenu'), v: txt('{0} % des jours', Math.round(d.kite)) });
          ans.text.unshift(say('*{0}* {1}, en moyenne :', name, inMonth(mm)));
          const act = sportsOf(s).find(a => WIND_ACTS.includes(a)), yr = act ? yearOf(s, act) : null;
          if (yr && !yr.unseen && yr.ranges.length) ans.after.unshift(say('Le meilleur créneau ({0}) : {1}.', low(sportLabel(act)), bestText(yr)));
          ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
        }
      }
      const live = env.conditions ? env.conditions(s) : null;
      if (live && live.now && live.now.windKmh != null) ans.after.push([say('{0} : vent de {1}.', live.stamp || txt('Dernier relevé'), env.units('wind', live.now.windKmh)), windSide(s, live.now)].filter(Boolean).join(' '));
      else ans.after.push(say('Le vent du moment et sa direction se lisent dans l’onglet Conditions de la fiche.'));
      ans.note = ans.note || txt('Un relevé chiffré ne remplace jamais ce que tu vois sur place.');
      ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
      ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Les conditions du jour', { intent: 'conditions', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    /* « Il faut quel niveau, quel brevet ? » : le classement du catalogue, la jauge et les lignes de la fiche. */
    SJ.level = function (q) {
      const s = spotOf(q.spot), ans = { intent: 'level', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) return A.unknown(q);
      ans.text.push(classLine(s));
      const about = mentions({ desc: s.desc }, TXT.level, 1), lines = dangerLines(s);
      if (about.length) ans.text.push(esc(about[0]));
      if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 3)) ans.facts.push({ k: '', v: tr(line) }); }
      if (s.tip) ans.after.push(say('Le conseil de la fiche : {0}', tr(s.tip)));
      if (sportsOf(s).includes('plongee') && (!q.act || q.act === 'plongee' || q.act === 'snorkeling')) ans.after.push(say('Le brevet exigé n’est pas dans la fiche : le niveau requis se confirme avec un centre de plongée.'));
      sosLine(s, ans);
      ans.note = txt(SAFE_NOTE);
      ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
      if (s.level !== 'debutant') ans.chips.push(chip('Un spot pour débuter', { intent: 'where', level: 'debutant', country: s.country }));
      ans.told = s.id;
      return ans;
    };
    SJ.depth = function (q) {
      const s = spotOf(q.spot), ans = { intent: 'depth', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) return A.unknown(q);
      const name = shortName(s), found = mentions(s, TXT.depth, 3);
      if (found.length) { ans.text.push(say('*{0}* : voilà ce que la fiche dit de la profondeur.', name)); for (const t of found) ans.facts.push({ k: '', v: t }); }
      else ans.text.push(say('*{0}* : la fiche ne donne pas de profondeur.', name));
      if (sportsOf(s).includes('plongee')) ans.after.push(say('Le site, la profondeur et le niveau requis se confirment avec un centre de plongée.'));
      ans.note = txt(SAFE_NOTE);
      ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    /* « Et demain ? », « la semaine prochaine ? » : pas de prévision ici. Le dernier relevé avec son heure, puis les moyennes. */
    function swellFacts(s, m, ans) {
      const all = climate(), w = all && all[s.id] && all[s.id].wave;
      if (!w) return false;
      const ok = v => v != null && Number.isFinite(v);
      if (w.hs && ok(w.hs[m])) ans.facts.push({ k: txt('Houle au large'), v: txt('{0} en moyenne', env.units('length', w.hs[m])) });
      if (w.tp && ok(w.tp[m])) ans.facts.push({ k: txt('Période'), v: txt('{0} s en moyenne', Math.round(w.tp[m])) });
      if (w.p90 && ok(w.p90[m])) ans.facts.push({ k: txt('Jours les plus forts'), v: txt('un jour sur dix dépasse {0}', env.units('length', w.p90[m])) });
      return ans.facts.length > 0;
    }
    SJ.forecast = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, ans = { intent: 'forecast', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!s) {
        ans.text.push(say('Je n’ai pas de prévision : les prochains jours se lisent dans l’onglet Conditions de chaque fiche.'));
        ans.text.push(say('Dis-moi un spot : je te donne son dernier relevé et les moyennes du mois.'));
        ans.chips = askChips('conditions', false, q);
        return ans;
      }
      const name = shortName(s), m = q.month != null && !q.now ? q.month : today().getMonth(), live = env.conditions ? env.conditions(s) : null;
      ans.text.push(live && live.now ? say('Je n’ai pas de prévision pour *{0}* : seulement son dernier relevé ({1}) et les moyennes du mois.', name, low(live.stamp || txt('Dernier relevé')))
        : say('Je n’ai pas de prévision pour *{0}* : les prochains jours se lisent dans l’onglet Conditions de sa fiche.', name));
      if (!climate()) ans.needs = ['climate'];
      if (swellFacts(s, m, ans)) ans.text.push(say('{0}, en moyenne :', cap(inMonth(m))));
      else {
        const sea = seaOf(s, m);
        if (sea != null) { ans.text.push(say('{0}, en moyenne :', cap(inMonth(m)))); ans.facts.push({ k: txt('Eau'), v: temp(sea) }); }
      }
      ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
      ans.actions.push(tab(s, 'meteo', 'Voir les conditions du jour'));
      ans.chips.push(chip('Les conditions du jour', { intent: 'conditions', spot: s.id }), chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }));
      ans.told = s.id;
      return ans;
    };

    /* Apnée : hors du catalogue. La ligne de sécurité publiée, puis le snorkeling du lieu. */
    SJ.apnea = function (q) {
      const ans = { intent: 'apnea', text: [say('Le catalogue ne couvre pas l’apnée. Pour la pratiquer, vois avec un club ou un centre sur place.'), say('Apnée : risque de syncope, jamais seul ni sans encadrement.')], actions: [], chips: [] };
      if (hasGeo(q)) { ans.text.push(say('*{0}* : je peux te montrer les spots de snorkeling.', geoFilter(q).label)); ans.chips.push(chip('Snorkeling', { intent: 'where', act: 'snorkeling' })); }
      else ans.chips.push(chip('Snorkeling', { intent: 'where', act: 'snorkeling', anywhere: true }));
      ans.chips.push(safetyChip(), chip('Numéros d’urgence', { intent: 'emergency' }));
      ans.note = txt(SAFE_NOTE);
      return ans;
    };
    SJ.diff = function () {
      return { intent: 'diff', text: [say('La différence : le snorkeling se fait en surface, la plongée sous l’eau, avec un centre et un encadrant.'), kbText('snorkeling'), kbText('plongee')],
        chips: [chip('{0} pour débuter', { intent: 'where', act: 'snorkeling', level: 'debutant' }, sportLabel('snorkeling')), chip('{0} pour débuter', { intent: 'where', act: 'plongee', level: 'debutant' }, sportLabel('plongee')), safetyChip()] };
    };
    SJ.climate = function (q) {
      const eco = KB && KB.topic ? KB.topic('eco') : null, ans = { intent: 'climate', text: [], actions: [], chips: [] };
      ans.text.push(q.bleach ? say('L’app n’explique pas le blanchiment du corail : je ne veux rien inventer là-dessus.') : say('Le climat et le réchauffement des océans ne sont pas détaillés dans mes fiches : je ne veux rien inventer là-dessus.'));
      if (eco) { ans.text.push(say(eco.text[0])); if (eco.more) ans.text.push(say(eco.more[0])); }
      ans.chips.push(chip('La faune du coin', { intent: 'fauna' }), chip('Où voir des tortues ?', { intent: 'where', animal: { pattern: 'tortue', label: 'Tortues' } }));
      return ans;
    };
    /* Premier voyage : les repères que l’app publie déjà, puis la destination. */
    SJ.prep = function () {
      const now = today().getMonth();
      return { intent: 'prep', text: [say('Pour un premier voyage, voilà mes repères avant de partir :')],
        facts: [{ k: txt('Formalités'), v: txt('visa, passeport, vaccins : à vérifier auprès des sources officielles') }, { k: txt('Sécurité'), v: txt('ne pars jamais seul, et préviens un proche de ton heure de retour') },
          { k: txt('Matériel'), v: txt('la combinaison dépend de l’eau : je te la donne avec un spot et un mois') }, { k: txt('Listes'), v: txt('« Avant de partir » dans l’onglet Préparer de chaque fiche, et la checklist de Voyages') }],
        after: [say('Tu pars où ? Dis-moi un pays ou un mois, et on avance ensemble.')], actions: [{ label: txt('Ouvrir mes voyages'), do: 'screen', screen: 'trips' }],
        chips: [chip('Où partir {0} ?', { intent: 'where', month: now }, inMonth(now)), chip('Préparer un voyage', { intent: 'trip' }), chip('Un spot pour débuter', { intent: 'where', level: 'debutant' })] };
    };
    SJ.social = function () {
      const so = env.social ? env.social() : null, handle = so && so.instagram;
      return { intent: 'social', text: [handle ? say('Ocean Buddy est sur Instagram : {0}. Les nouveautés y arrivent aussi, et tu peux nous écrire en message privé.', handle) : say('Ocean Buddy est sur Instagram : le lien est dans Parle-nous. Les nouveautés y arrivent aussi.'),
        say('C’est le seul compte que je connais dans l’app.')], actions: [{ label: txt('Ouvrir Parle-nous'), do: 'screen', screen: 'community' }], chips: starters() };
    };
    /* « Côte est ou ouest ? » : la saison fiche par fiche, sans annoncer une côte que la fiche ne précise pas. */
    SJ.coast = function (q) {
      const c = q.country || countryOf(q), ans = { intent: 'coast', text: [], facts: [], after: [], actions: [], chips: [] };
      if (!c) return A.when(q);
      if (!climate()) ans.needs = ['climate'];
      const list = ranked(idx.spots.filter(s => s.country === c && (!q.act || sportsOf(s).includes(q.act))), { act: q.act || null }, today().getMonth()).slice(0, 5);
      for (const s of list) { const a = q.act || sportsOf(s)[0], yr = a ? yearOf(s, a) : null; if (yr && !yr.unseen && yr.ranges.length) ans.facts.push({ k: shortName(s) + (q.act ? '' : ' (' + low(sportLabel(a)) + ')'), v: cap(bestText(yr)) }); }
      if (!ans.facts.length) return A.when(q);
      ans.text.push(q.act ? say('*{0}* ({1}) : la saison change d’un spot à l’autre. La voilà, fiche par fiche.', countryName(c), low(sportLabel(q.act))) : say('*{0}* : la saison change d’un spot à l’autre. La voilà, fiche par fiche.', countryName(c)));
      ans.after.push(say('Je ne classe pas les spots par côte : ouvre une fiche pour voir où elle se trouve.'));
      ans.note = txt(CLIM_NOTE);
      ans.actions.push(guideBtn(c));
      ans.list = list.map(s => s.id);
      ans.chips = list.slice(0, 3).map(s => chip('{0}', { intent: 'when', spot: s.id }, shortName(s)));
      return ans;
    };
    SJ.flagother = function () {
      return { intent: 'flagother', text: [say('Mes repères ne couvrent que le drapeau vert, le jaune et le rouge.'), say('Le sens des autres drapeaux se demande au poste de secours : les règles changent selon le pays et le lieu.')],
        note: txt(SAFE_NOTE), chips: [chip('Baignade surveillée', { intent: 'learn', topic: 'baignade' }), safetyChip(), chip('Plages calmes en famille', { intent: 'where', family: true })] };
    };
    SJ.period = function (q) {
      const t = q.sec, band = SDM && SDM.periodBand ? SDM.periodBand(t) : (t <= 8 ? 'courte' : t < 12 ? 'moyenne' : 'longue');
      const first = band === 'courte' ? say('{0} secondes, c’est une période courte : des vagues rapprochées, moins puissantes, avec du clapot.', t)
        : band === 'longue' ? say('{0} secondes, c’est une longue période : des vagues espacées, propres et puissantes.', t) : say('{0} secondes, c’est entre les deux : ni clapot, ni longue houle.', t);
      return { intent: 'period', text: [first, say('Plus la période est longue, plus la vague pousse, même à hauteur égale.')], chips: [chip('Lire une prévision', { intent: 'learn', topic: 'forecast' }), chip('Les marées', { intent: 'learn', topic: 'tide' })] };
    };
    /* ---------- v18, seconde passe ---------- */
    /* Conseils du guide d’un pays qui parlent de sécurité (la même règle que la réponse « sécurité d’un pays »). */
    function safeTips(country, act) {
      const guide = env.guide ? env.guide() : null, entry = guide && guide[country];
      const fams = entry && entry.sports ? Object.keys(entry.sports) : [], first = act && familyOf(act), tips = [];
      for (const f of fams.slice().sort((a, b) => (b === first) - (a === first))) for (const t of (entry.sports[f] && Array.isArray(entry.sports[f].tips) ? entry.sports[f].tips : [])) if (SAFE_TIP_RX.test(norm(t).replace(/requins? baleines?|whale sharks?|tiburon(es)? ballena/g, ' ')) && !tips.includes(t)) tips.push(t);
      return tips.filter(t => sentences(t).some(x => /[\s’'(«“]\p{Lu}[\p{L}’'-]{2,}/u.test(x.replace(/^\S+/, ''))) || !DANGLING_RX.test(norm(t)));
    }
    const animalRx = a => { const e = ANIMAL_RX.find(x => x[0] === (a && a.pattern)); return e ? e[1] : new RegExp('\\b(' + String(a && a.pattern || '').replace(/_/g, ' ') + ')'); };
    /* Dormir en van : le repère de prix porte sur l’hébergement le moins cher ; le stationnement se vérifie sur place. */
    SJ.van = function (q) {
      const ans = { intent: 'van', text: [], facts: [], after: [], actions: [], chips: [] }, m = (q.month != null ? q.month : today().getMonth()) + 1;
      const g = hasGeo(q) ? geoFilter(q) : null;
      let pick = q.spot ? spotOf(q.spot) : null, b = pick && env.budget ? env.budget(pick, m) : null;
      if (!pick && g && env.budget) { const o = g.list.map(x => ({ x, b: env.budget(x, m) })).filter(z => z.b).sort((a, c) => a.b.lo - c.b.lo)[0]; if (o) { pick = o.x; b = o.b; } }
      if (!env.budgetReady || !env.budgetReady()) ans.needs = ['budget'];
      ans.text.push(say('Mon repère de prix porte sur l’hébergement le moins cher, pas sur une nuit en van.'));
      if (pick && b) ans.text.push(say('Pour *{0}*, c’est {1} à {2} € la nuit ({3}) : la nuit en van n’y est pas comptée.', shortName(pick), b.lo, b.hi, low(tr(b.label))));
      ans.text.push(say('Le stationnement et le bivouac en van ne sont pas dans l’app : les règles se vérifient sur place.'));
      if (pick) ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: pick.id }), chip('Les conditions du jour', { intent: 'conditions', spot: pick.id }));
      else ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }), chip('Ses meilleurs spots', { intent: 'where' }));
      return ans;
    };
    /* Camper sur la plage : la fiche le dit rarement ; les règles se vérifient à la mairie ou à l’office de tourisme. */
    SJ.camp = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, ans = { intent: 'camp', text: [], facts: [], after: [], cards: [], actions: [], chips: [] };
      if (!s) {
        ans.text.push(say('Le camping et le bivouac ne sont pas dans mes fiches : les règles se vérifient sur place, auprès de la mairie ou de l’office de tourisme.'));
        ans.chips = askChips('spot', false, q);
        return ans;
      }
      const name = shortName(s), found = mentions(s, CAMP_TXT, 2), rules = s.visit && s.visit.localRules && s.visit.localRules.t;
      if (found.length) { ans.text.push(say('*{0}* : voilà ce que la fiche dit du camping.', name)); for (const t of found) ans.facts.push({ k: '', v: t }); }
      else ans.text.push(say('La fiche de *{0}* ne dit rien du camping ni du bivouac : les règles se vérifient sur place, auprès de la mairie ou de l’office de tourisme.', name));
      if (rules && !found.length) { ans.text.push(say('Ce que dit la fiche :')); ans.facts.push({ k: txt('Règles locales'), v: tr(rules) }); }
      else if (!found.length) { const first = sentences(tr(s.desc))[0]; if (first) ans.text.push(say('Ce que dit la fiche :') + ' ' + esc(first)); }
      ans.cards = [card(s, [])]; ans.list = [s.id];
      ans.actions.push(open(s));
      ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }));
      ans.told = s.id;
      return ans;
    };
    /* Regarder les grosses vagues : le conseil de la fiche et le guide du pays (« à admirer depuis le phare »). */
    SJ.view = function (q) {
      const s = q.spot ? spotOf(q.spot) : null, c = countryOf(q), ans = { intent: 'view', text: [], facts: [], after: [], actions: [], chips: [] };
      const said = [];
      if (s) for (const t of mentions(s, VIEW_TXT, 2)) said.push({ k: txt('La fiche'), v: t });
      if (c) {
        const all = guideMentions(c, VIEW_TXT, 8), key = s ? norm(shortName(s)).split(' ')[0] : null;
        for (const t of (key ? all.filter(x => norm(x).indexOf(key) >= 0) : all).slice(0, 2)) said.push({ k: txt('Guide du pays'), v: t });
        if (env.guide && !env.guide()) ans.needs = ['guide'];
      }
      const label = s ? shortName(s) : c ? countryName(c) : '';
      if (said.length) { ans.text.push(say('*{0}* : voilà ce que disent la fiche et le guide du pays pour regarder les vagues.', label)); ans.facts = said; }
      else ans.text.push(say('*{0}* : mes fiches ne disent pas d’où regarder les vagues. Demande sur place, à l’office de tourisme.', label));
      ans.note = txt(SAFE_NOTE);
      if (s) { ans.actions.push(open(s), tab(s, 'securite', 'Voir la sécurité du spot')); ans.chips.push(chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id })); ans.told = s.id; }
      else if (c) { ans.actions.push(guideBtn(c)); ans.chips.push(chip('Ses meilleurs spots', { intent: 'where', country: c }), chip('Infos pratiques', { intent: 'practical', country: c })); }
      return ans;
    };
    /* Sécurité en voyage (voyager seule, criminalité) : hors des fiches, dit d’abord ; puis les numéros du guide, puis la mer. */
    SJ.travelsafety = function (q) {
      const c = countryOf(q), ans = { intent: 'travelsafety', text: [say('La sécurité en voyage, en particulier quand on voyage seul ou seule, n’est pas dans mes fiches : vérifie les conseils officiels aux voyageurs avant de partir.')], facts: [], after: [], actions: [], chips: [] };
      if (!c) { ans.text.push(say('Dis-moi le pays : je te donne ses numéros d’urgence et les consignes de mer de son guide.')); ans.chips = askChips('safety', true); return ans; }
      const guide = env.guide ? env.guide() : null, b = guide && guide[c] && guide[c].brief, e = env.emergency ? env.emergency(c) : null;
      if (!guide && env.guide) ans.needs = ['guide'];
      if (b && b.emergency && b.emergency.t) {
        ans.text.push(say('*{0}* : les numéros d’urgence du guide du pays.', countryName(c))); ans.facts.push({ k: '', v: b.emergency.t });
        if (e && e.call) ans.actions.push({ label: txt('Appeler le {0}', e.call), do: 'call', tel: String(e.call).replace(/[^\d+]/g, '') });
      } else emergencyLines(c, ans);
      const tips = guide ? safeTips(c, null) : [];
      if (tips.length) ans.after.push(say('Côté mer, les consignes de sécurité du guide :') + ' ' + tips.slice(0, 2).map(t => esc(dot(t))).join(' '));
      ans.note = txt(SAFE_NOTE);
      ans.actions.push(guideBtn(c));
      ans.chips.push(chip('Infos pratiques', { intent: 'practical', country: c }), chip('Ses spots les plus sûrs', { intent: 'where', sort: 'safest', country: c }));
      return ans;
    };
    /* Le mois le plus chaud (air ou eau) d’un lieu : les normales du climat, en moyenne sur ses spots. */
    function monthAvg(list, i) {
      const l = lite(), sum = Array(12).fill(0), cnt = Array(12).fill(0);
      for (const s of list) { const r = l && l[s.id] && l[s.id][i]; if (!Array.isArray(r) || (i === 0 && env.inland && env.inland(s))) continue; for (let m = 0; m < 12; m++) if (r[m] != null && Number.isFinite(r[m])) { sum[m] += r[m]; cnt[m]++; } }
      const avg = sum.map((v, m) => (cnt[m] ? v / cnt[m] : null)), n = Math.max(...cnt);
      if (!n) return null;
      const vals = avg.map(v => (v == null ? null : Math.round(v))), ok = vals.filter(v => v != null), hi = Math.max(...ok), lo = Math.min(...ok);
      return { n, avg, hi, lo, hot: vals.map((v, m) => (v === hi ? m : -1)).filter(m => m >= 0), cold: vals.map((v, m) => (v === lo ? m : -1)).filter(m => m >= 0) };
    }
    SJ.warmest = function (q) {
      const ans = { intent: 'warmest', text: [], facts: [], after: [], actions: [], chips: [] };
      const g = hasGeo(q) ? geoFilter(q) : null;
      if (!g) { ans.text.push(say('Pour quel spot ou quel pays ? Je te donne ses mois les plus chauds, en moyenne.')); ans.chips = askChips('when', true); return ans; }
      if (!lite()) { ans.needs = ['lite']; ans.text.push(say('Je n’ai pas de moyenne pour *{0}*.', g.label)); return ans; }
      const air = monthAvg(g.list, 1), sea = monthAvg(g.list, 0), span = ms => period(SDM ? SDM.ranges(ms) : [], false);
      const n = Math.max(air ? air.n : 0, sea ? sea.n : 0);
      if (!air && !sea) { ans.text.push(say('Je n’ai pas de moyenne pour *{0}*.', g.label)); return ans; }
      const lead = n > 1 ? say('*{0}*, en moyenne sur mes {1} spots :', g.label, n) : say('*{0}*, en moyenne :', g.label);
      if (q.water && sea) {
        ans.text.push(lead + ' ' + say('l’eau est la plus chaude {0}, autour de {1}.', span(sea.hot), temp(sea.hi)));
        ans.text.push(say('La plus froide, c’est {0}, autour de {1}.', span(sea.cold), temp(sea.lo)));
        const k = SDM && SUIT_TXT[SDM.wetsuit(sea.hi).join(',')];
        if (k) ans.after.push(say('Repère combinaison au plus chaud : {0}.', tr(k)));
      } else {
        if (air) { ans.text.push(lead + ' ' + say('l’air est le plus chaud {0}, autour de {1} au plus chaud de la journée.', span(air.hot), temp(air.hi))); ans.text.push(say('Le moins chaud, c’est {0}, autour de {1}.', span(air.cold), temp(air.lo))); }
        if (sea) ans.text.push((air ? '' : lead + ' ') + say('L’eau est la plus chaude {0}, autour de {1}.', span(sea.hot), temp(sea.hi)));
      }
      ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.');
      if (q.country) ans.actions.push(guideBtn(q.country));
      ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }), chip('Ses meilleurs spots', { intent: 'where' }));
      return ans;
    };
    /* « Combien de temps pour savoir surfer ? » : ça dépend de chacun ; l’école le dit mieux ; puis des spots pour débuter. */
    SJ.learntime = function (q) {
      const act = q.act && SPORT_LABEL[q.act] ? q.act : null, ans = { intent: 'learntime', text: [], cards: [], actions: [], chips: [] };
      ans.text.push(act === 'plongee' ? say('Le temps pour apprendre la plongée dépend de chacun : le centre de plongée te le dira mieux que moi.')
        : act ? say('Le temps pour apprendre ({0}) dépend de chacun : l’école ou le club te le dira mieux que moi.', low(sportLabel(act))) : say('Le temps pour apprendre dépend de chacun : l’école ou le club te le dira mieux que moi.'));
      if (act && kbText(act)) ans.text.push(kbText(act));
      if (act && attach(ans, A.where({ act, level: 'debutant' }), say('Pour commencer, des spots classés débutant :'))) ans.note = txt('Le niveau dépend des conditions du jour et du secteur choisi.');
      ans.chips.push(beginnerChip(act), safetyChip());
      return ans;
    };
    /* Moustiques, maladies, santé en voyage : hors des fiches ; puis la pluie et la saison du lieu. */
    SJ.healthtravel = function (q) {
      const ans = { intent: 'healthtravel', text: [say('Les moustiques et la santé en voyage ne sont pas dans mes fiches : demande à un médecin ou vérifie les sources officielles avant de partir.')], facts: [], actions: [], chips: [] };
      const g = hasGeo(q) ? geoFilter(q) : null, c = countryOf(q);
      if (g) {
        const st = rainStats(g.list);
        if (!lite()) ans.needs = ['lite'];
        if (st && !st.flat && st.wet.length) { const wetLo = Math.min(...st.wet.map(m => st.avg[m])); ans.text.push(say('*{0}* : il pleut surtout {1}, avec {2} à {3} jours de pluie par mois en moyenne.', g.label, period(SDM.ranges(st.wet), false), wetLo, st.hi)); }
        if (c) ans.actions.push(guideBtn(c));
        ans.chips.push(chip('Sa meilleure saison', { intent: 'when' }), chip('Ses meilleurs spots', { intent: 'where' }));
        ans.note = txt(CLIM_NOTE);
      } else ans.chips = [chip('Préparer un voyage', { intent: 'trip' })].concat(askChips('practical', true).slice(0, 2));
      return ans;
    };
    /* Se baigner juste après manger : pas dans les fiches, un médecin le dit mieux ; puis les consignes publiées. */
    SJ.aftereat = function () {
      return { intent: 'aftereat', text: [say('Se baigner après manger, ce n’est pas dans mes fiches : un médecin te le dira mieux que moi.'), kbText('baignade'), say('Ne pars jamais seul, et demande au poste de secours où te mettre à l’eau.')].filter(Boolean),
        note: txt(SAFE_NOTE), chips: [chip('Plages calmes en famille', { intent: 'where', family: true }), safetyChip()] };
    };
    /* « Quand voir les raies manta aux Maldives ? » : ce que les fiches disent de l’animal (souvent sa période), sinon le dire. */
    SJ.animalwhen = function (q) {
      const a = q.animal, rx = animalRx(a), label = tr(a.label), ans = { intent: 'animalwhen', text: [], facts: [], after: [], cards: [], actions: [], chips: [] };
      const w = A.where(Object.assign({}, q, { month: null, months: null }));
      const facts = [];
      for (const id of (w.list || [])) { const x = spotOf(id); if (x) for (const t of mentions(x, rx, 2)) if (facts.length < 3) facts.push({ k: shortName(x), v: t }); }
      const c = countryOf(q);
      if (c) for (const t of guideMentions(c, rx, 1)) if (facts.length < 4) facts.push({ k: txt('Guide du pays'), v: t });
      const periodSaid = facts.some(f => MONTH_WORDS.some(list => list.some(m => norm(f.v).indexOf(m) >= 0)));
      if (facts.length) { ans.text.push(say('*{0}* : voilà ce que disent les fiches.', label)); ans.facts = facts; }
      else if (w.cards.length === 1) ans.text.push(say('L’onglet Nature de la fiche *{0}* cite cette espèce.', w.cards[0].title));
      else if (w.cards.length) ans.text.push(say('L’onglet Nature de ces fiches cite cette espèce.'));
      else ans.text = w.text.slice();
      if (!periodSaid) ans.text.push(say('Les fiches ne donnent pas la période où l’on voit les {0} : renseigne-toi auprès des sorties en mer ou des opérateurs locaux.', low(label)));
      ans.cards = w.cards; ans.list = w.list; ans.pager = w.pager || null;
      ans.note = txt('Observe à distance, sans toucher ni nourrir.');
      ans.chips = (w.chips || []).filter(x => x.act.intent === 'others').concat([chip('Quoi surveiller ?', { intent: 'safety' })]);
      if (c) ans.actions.push(guideBtn(c));
      return ans;
    };
    A.sujet = function (q) { const fn = SJ[q.sujet]; return fn ? fn(q) : A.unknown(q); };

    /* Quel sujet la question aborde-t-elle ? Renvoie { sujet, … } ou null. Les sujets liés à un spot ne se déclenchent que
       s’il y en a un : dans le message, par « le premier », par l’écran, ou par la conversation pour une reprise courte. */
    const EXPLAIN_RX = /\b(c est quoi|qu est ce qu\w*|ca veut dire|definition|explique\w*|what is|what s|whats|what are|what does|explain\w*|que es|que son|que significa|explica\w*)\b/;
    function pickSujet(u, scr, changed) {
      const n = u.n, sc = u.scores || {}, strong = id => (sc[id] || 0) >= 3;
      const ordSpot = u.ord != null && !u.hasGeo && ctx.list[u.ord] ? ctx.list[u.ord] : null;
      const here = scr.spot && spotOf(scr.spot) && (u.deictic || changed || !ctx.turn) ? scr.spot : null;
      const loose = u.follow || u.deictic || u.tokens.length <= 6;
      /* Un nom porté par plusieurs spots (« Blue Hole ») : le sujet est gardé, Poulpy demandera lequel. */
      const multi = !u.spots.length && u.places.length === 1 && u.places[0].multi ? u.places[0].ids[0] : null;
      const tSpot = u.spots[0] || ordSpot || multi || (!u.hasGeo ? here || (loose ? ctx.spot || (ctx.list.length === 1 ? ctx.list[0] : null) : null) : null);
      const use = (id, extra) => Object.assign({ sujet: id }, extra || {});
      /* « La première est surveillée ? » : le spot de la liste montrée. */
      const pin = (id, extra) => { if (ordSpot && !u.spots.length) { u.spots = [ordSpot]; u.hasGeo = true; } return use(id, extra); };
      const explain = EXPLAIN_RX.test(n);
      /* v18, seconde passe. */
      if (AFTER_EAT_RX.test(n) && (u.acts.includes('baignade') || /\b(baign\w*|nag\w*|swim\w*|banar\w*|nadar|eau|water|agua|mer|sea)\b/.test(n))) return use('aftereat');
      if (HEALTH_TRAVEL_RX.test(n)) return use('healthtravel');
      if (TRAVEL_SAFETY_RX.test(n) && !u.act) return use('travelsafety');
      if (DISTANCE_RX.test(n) && !NEAR_RX.test(n) && !strong('where') && !u.spots.length) {
        /* « C’est loin de la France ? » : la France est le point de départ ; le lieu dont on parlait reste celui de la question. */
        if (FROM_RX.test(n) && (ctx.spot || ctx.country || ctx.place || ctx.group)) { u.countries = []; u.places = []; u.world = null; u.group = null; u.hasGeo = false; }
        return use('journey', { distance: true });
      }
      if (VAN_RX.test(n) && (sc.budget || /\b(change|dormir|dort|dormons|sleep|sleeping|dormimos|budget|cout\w*|price|precio|presupuesto)\b/.test(n) || ctx.intent === 'budget')) return use('van');
      if (CAMP_RX.test(n)) return tSpot ? pin('camp') : use('camp');
      if (VIEW_Q_RX.test(n) && (tSpot || u.countries.length || (!u.hasGeo && ctx.country))) return tSpot ? pin('view') : use('view');
      if (HOT_Q_RX.test(n) && !(u.countries.length >= 2) && !u.areas && !u.spots.length && (u.hasGeo || ctx.country || ctx.place || ctx.group) && (WHEN_WORD_RX.test(n) || u.month == null)) return use('warmest', { water: /\b(eau|water|agua|mer|sea|mar|ocean|oceano)\b/.test(n) });
      if (LEARN_TIME_RX.test(n)) return use('learntime');
      if (u.animal && WHEN_WORD_RX.test(n) && u.month == null && !u.now && u.animal.pattern !== 'requin' && !u.hz) return use('animalwhen');
      if (SUNSCREEN_RX.test(n) || u.sunPrevent) return use('sun', { prevent: !!u.sunPrevent, kid: KID_RX.test(n) });
      if (GEAR_WORD_RX.test(n) && PLANE_RX.test(n) && CARRY_RX.test(n)) return use('gearflight');
      /* « On part en avion avec les enfants à Bali, quelle plage ? » : la plage demandée passe avant le trajet. */
      if (JOURNEY_RX.test(n) && !strong('where') && !PLACE_ASK_RX.test(n)) return use('journey');
      if (INSURANCE_RX.test(n)) return use('insurance');
      const baby = BABY_RX.test(n);
      /* « Trop petit pour » ne parle d’âge qu’avec une personne (« ma planche est trop petite pour débuter » parle de la planche). */
      if (AGE_MIN_RX.test(n) || (TOO_SMALL_RX.test(n) && PERSON_RX.test(n))) return use(baby ? 'baby' : 'agemin');
      /* Un bébé et l’eau (« un bébé peut se baigner dans la mer ? ») : pas dans les fiches, jamais une liste de plages à la place. */
      if (baby && BABY_WATER_RX.test(n) && (GO_RX.test(n) || CAN_RX.test(n))) return use('baby');
      if (baby && !u.hasGeo && (GO_RX.test(n) || /\b(emmener|amener|emmene|bring|take|llevar)\b/.test(n)) && !strong('where')) return use('baby');
      /* « Mon fils a 6 ans, il peut faire un baptême de plongée ? » : l’âge d’un enfant et une activité. */
      if ((u.family || KID_RX.test(n)) && u.act && !u.hasGeo && AGE_NUM_RX.test(n) && (GO_RX.test(n) || CAN_RX.test(n) || DANGER_ASK_RX.test(n) || u.fitQ)) return use('agemin');
      /* « Il pleut, je peux surfer quand même ? » : la pluie n’est pas un critère de sécurité des fiches. */
      if (RAIN_RX.test(n) && u.act && GO_RX.test(n) && !strong('where')) return use('rain', { go: true });
      /* « En saison sèche » avec un sport ou une recherche : un critère de recherche (les mois les plus secs), pas la pluie. */
      if (RAIN_RX.test(n) && !strong('where') && !(u.dryOnly && (u.act || sc.where || u.level || u.family))) return use(TODO_RX.test(n) ? 'rainyday' : 'rain');
      /* Une alerte météo (« tsunami alert », « vigilance orange ») : le service officiel et la consigne publiée. */
      if (WEATHER_ALERT_RX.test(n)) return use('alert');
      if (CYCLONE_RX.test(n)) return use('cyclone', { whenQ: strong('when') });
      if (TAP_WATER_RX.test(n)) return use('tapwater');
      /* « Vacances scolaires », « school holidays » : une période, pas une école. */
      const nSchool = n.replace(SCHOOL_HOLIDAY_RX, ' ');
      if (SCHOOL_Q_RX.test(nSchool) && PRICE_WORD_RX.test(n)) return use('lessonprice');
      if (FIRST_LESSON_RX.test(n) && !u.hasGeo) return use('firstlesson');
      if (RENT_RX.test(n) && (GEAR_WORD_RX.test(n) || /\b(combi\w*|palmes|masques?|bouteilles?|detendeurs?|wetsuits?|fins|masks?|tanks?|neoprenos?|trajes?|aletas|botellas?)\b/.test(n))) return use('rental', { levelQ: LEVEL_Q_RX.test(n) });
      const visit = tSpot && !explain && !u.level && !u.family ? VISIT_RX.find(x => x[1].test(n)) : null;
      if (visit) return pin('visit', { kind: visit[0] });
      if (TRANSPORT_RX.test(n) && !u.book && !u.flight && !strong('where')) return use('transport');
      /* v19 : une école dans deux lieux comparés (« des cours de surf, Lacanau ou Biarritz ? ») : l’app ne liste pas les écoles,
         mais elle compare les deux spots ; c’est dit d’abord, puis la comparaison. */
      if (SCHOOL_Q_RX.test(nSchool) && !strong('budget') && (u.spots.length >= 2 || u.countries.length >= 2 || u.areas)) { u.schoolCmp = true; return null; }
      if (SCHOOL_Q_RX.test(nSchool) && !strong('budget')) return use('school');
      if (SUPERVISED_RX.test(n.replace(NOT_SUPERVISED_RX, ' ')) && !explain && !strong('emergency') && !/\b(numeros?|numbers?|telefonos?|appeler|call|llamar)\b/.test(n)) return tSpot ? pin('supervised') : use('supervisedList');
      /* « Je me suis fait mordre », « got bitten » : un accident, pas une question sur les requins du coin. */
      const pastAttack = ATTACK_RX.test(n) && PAST_ATTACK_RX.test(n);
      if (u.hz && AVOID_RX.test(n) && !pastAttack) return use('hazard', { hz: u.hz.id, avoid: true });
      if (u.hz && !SEE_RX.test(n) && !strong('where') && !explain && !pastAttack) return use('hazard', { hz: u.hz.id });
      if (TIDE_WORD_RX.test(n) && TIDE_TIME_RX.test(n) && !explain) return tSpot ? pin('tidetime') : use('tidetime');
      if (TIDE_WORD_RX.test(n) && tSpot && !explain && (TIDE_WHICH_RX.test(n) || /\b(marche|fonctionne|mieux|meilleure?|better|best|works?|funciona|mejor)\b/.test(n))) return pin('tidebest', { dangerQ: DANGER_ASK_RX.test(n) });
      const forecast = FORECAST_RX.test(n) || /\bmanana\b/.test(n.replace(MORNING_ES_RX, ' '));
      /* « Demain » qui date un départ (« on arrive demain à Tamarindo, c’est bien pour les enfants ? ») n’est pas une prévision :
         l’adéquation, la combinaison ou le visa demandés passent avant. */
      const other = u.family || u.level || u.myLevel || strong('gear') || strong('practical') || FORMAL_RX.test(n) || /\b(combi\w*|wetsuits?|neoprenos?|trajes?)\b/.test(n);
      if (forecast && !other && !DEPART_RX.test(n) && !strong('where') && !strong('trip') && !strong('when') && !/\b(lire|comprendre|read|leer)\b/.test(n) && !explain && (tSpot || ctx.intent === 'conditions' || sc.conditions)) return pin('forecast');
      if (WIND_WORD_RX.test(n) && tSpot && !explain && !u.now && (!strong('when') || /\b(combien|how much|how strong|cuanto|moyenne|average|media)\b/.test(n)) && !strong('where')) return pin('wind', { side: /\b(offshore|onshore|side ?shore|terral)\b/.test(n) });
      if (LEVEL_Q_RX.test(n) && tSpot && !u.level && !u.family) return pin('level');
      if (DEPTH_Q_RX.test(n) && tSpot && !explain) return pin('depth');
      if (APNEA_RX.test(n)) return use('apnea');
      if (u.acts.includes('snorkeling') && u.acts.includes('plongee') && DIFF_RX.test(n) && !u.hasGeo) return use('diff');
      if (CLIMATE_RX.test(n)) return use('climate', { bleach: false });
      if (BLEACH_RX.test(n)) return use('climate', { bleach: true });
      if (FIRST_TRIP_RX.test(n) && (PREPARE_RX.test(n) || HELP_ASK_RX.test(n)) && !u.hasGeo) return use('prep');
      if (SOCIAL_RX.test(n) && !u.hasGeo) return use('social');
      if (COAST_RX.test(n) && (u.countries.length || (!u.hasGeo && ctx.country)) && !u.spots.length) return use('coast');
      if (FLAG_OTHER_RX.test(n) && !FLAG_KNOWN_RX.test(n) && !u.hasGeo && (FLAG_WORD_RX.test(n) || (ctx.topic === 'flags' && u.tokens.length <= 5))) return use('flagother');
      const sec = SECONDS_RX.exec(n);
      if (sec && !u.hasGeo && ctx.topic === 'swell' && u.tokens.length <= 6) return use('period', { sec: +sec[1] });
      return null;
    }

    /* Suggestions de départ, selon l’écran. */
    function starters() {
      const scr = screen(), now = today().getMonth();
      if (scr.spot && spotOf(scr.spot)) return [chip('Quand y aller ?', { intent: 'when', spot: scr.spot }), chip('Quoi surveiller ?', { intent: 'safety', spot: scr.spot }), chip('Les conditions du jour', { intent: 'conditions', spot: scr.spot })];
      if (scr.country) return [chip('Sa meilleure saison', { intent: 'when', country: scr.country }), chip('Ses meilleurs spots', { intent: 'where', country: scr.country }), chip('Infos pratiques', { intent: 'practical', country: scr.country })];
      return [chip('Où partir {0} ?', { intent: 'where', month: now }, inMonth(now)), chip('Un spot pour débuter', { intent: 'where', level: 'debutant' }), chip('Préparer un voyage', { intent: 'trip' })];
    }
    /* « Pour quel spot ? » : les spots de la dernière liste, sinon les favoris, sinon des pays. */
    /* v19, neuvième passe : onlyOwn, après une réponse de sécurité : seulement les pays du voyage, de ses étapes, de l’écran et de la
       conversation ; jamais des pays de listes ou des pays de départ pris au hasard (France, Portugal, Indonésie pour un cas au Mexique). */
    function askChips(intent, wantCountry, q, onlyOwn) {
      const u = user(), out = [];
      if (q && !wantCountry && (hasGeo(q) || q.act)) {
        const pool = (hasGeo(q) ? geoFilter(q).list : idx.spots).filter(s => !q.act || sportsOf(s).includes(q.act));
        const easy = hasGeo(q) ? pool : pool.filter(familyFit);
        for (const s of ranked(easy.length ? easy : pool, { act: q.act || null }, today().getMonth()).slice(0, 3)) out.push(chip('{0}', { intent, spot: s.id }, shortName(s)));
        if (out.length) return out;
      }
      if (wantCountry) {
        const cs = [];
        /* v19, quatrième passe : le pays du voyage ouvert, puis celui de l’écran et celui de la conversation, avant les pays des listes et
           des favoris ; puis les pays de départ, pour en proposer trois. */
        const scr = screen(), tc = intent === 'emergency' ? tripCountry(scr) : null, sc = intent !== 'emergency' ? null : scr.spot && spotOf(scr.spot) ? spotOf(scr.spot).country : scr.country && idx.countries.includes(scr.country) ? scr.country : null;
        const trip = intent === 'emergency' && scr.trip && (env.trips ? env.trips() : []).find(x => x.id === scr.trip.id);
        const stepCs = trip ? (trip.steps || []).map(st => spotOf(st.spotId || st.spot || st.id)).filter(Boolean).map(x => x.country) : [];
        const own = intent === 'emergency' ? [tc, ...stepCs, sc, countryOfPlace(ctx)].filter(Boolean) : [];
        for (const c of own) if (!cs.includes(c)) cs.push(c);
        if (!onlyOwn) for (const id of ctx.list.concat(u.favs ? [...u.favs] : [])) { const s = spotOf(id); if (s && !cs.includes(s.country)) cs.push(s.country); }
        if (!onlyOwn && (own.length || !cs.length)) for (const c of ['France', 'Portugal', 'Indonésie']) if (!cs.includes(c)) cs.push(c);
        for (const c of cs.slice(0, own.length ? 4 : 3)) if (idx.countries.includes(c)) out.push(chip('{0}', { intent, country: c }, countryName(c)));
        return out;
      }
      const ids = ctx.list.length ? ctx.list : (u.favs ? [...u.favs] : []);
      for (const id of ids.slice(0, 3)) { const s = spotOf(id); if (s) out.push(chip('{0}', { intent, spot: s.id }, shortName(s))); }
      /* À défaut : des spots classés débutant au danger estimé bas, jamais trois spots experts pris au hasard. */
      if (!out.length) for (const s of ranked(idx.spots.filter(familyFit), {}, today().getMonth()).slice(0, 3)) out.push(chip('{0}', { intent, spot: s.id }, shortName(s)));
      return out;
    }
    function screen() { try { return (env.screen && env.screen()) || {}; } catch (e) { return {}; } }

    /* ================= Dialogue ================= */
    function greet() {
      ctx = fresh();
      const scr = screen(), u = user();
      ctx.screenKey = scr.key || null;
      const s = scr.spot ? spotOf(scr.spot) : null;
      let text;
      if (s) { text = say('Salut ! Tu regardes *{0}*. Demande-moi quand y aller, quoi surveiller ou quoi mettre dans ton sac.', shortName(s)); ctx.spot = s.id; }
      else if (scr.country && idx.countries.includes(scr.country)) { text = say('Salut ! *{0}*, bonne idée. Je connais sa meilleure saison, ses spots et ses infos pratiques.', countryName(scr.country)); ctx.country = scr.country; }
      else if (scr.trip && scr.trip.name) text = say('Salut ! Ton voyage « {0} » est ouvert. Je peux te trouver des spots à y ajouter ou t’aider à le préparer.', scr.trip.name);
      else if (u.name) text = say(vary('greet-name', ['Salut {0} ! Moi c’est Poulpy, le guide d’Ocean Buddy. Dis-moi une envie : je te trouve un spot, la bonne saison ou les infos pratiques.', 'Hello {0} ! Ici Poulpy, le guide d’Ocean Buddy. Un spot, un pays, un mois : dis-moi ce qui te fait envie.']), u.name);
      else text = say(vary('greet', ['Salut ! Moi c’est Poulpy, le guide d’Ocean Buddy. Dis-moi une envie : je te trouve un spot, la bonne saison ou les infos pratiques.', 'Hello ! Ici Poulpy, le guide d’Ocean Buddy. Un spot, un pays, un mois : dis-moi ce qui te fait envie.']));
      const chips = starters();
      if (!s && !scr.country) chips.push(chip('Que sais-tu faire ?', { intent: 'who' }));
      return finish({ intent: 'greet', text: [text], chips });
    }
    /* La discussion est rouverte depuis un autre écran : Poulpy dit ce qu’il voit, sans effacer le fil.
       Rien à dire (même écran, ou écran sans sujet) : null. */
    function glance() {
      const scr = screen(), key = scr.key || null;
      if (!ctx.turn && ctx.screenKey === key) return null;
      if (key === ctx.screenKey) return null;
      ctx.screenKey = key;
      const s = scr.spot ? spotOf(scr.spot) : null;
      let text = null;
      if (s) { text = say('Tu regardes maintenant *{0}*. Une question sur ce spot ?', shortName(s)); ctx.spot = s.id; ctx.country = null; ctx.place = null; ctx.group = null; ctx.world = null; }
      else if (scr.country && idx.countries.includes(scr.country)) { text = say('Tu regardes maintenant *{0}*. Je connais sa meilleure saison, ses spots et ses infos pratiques.', countryName(scr.country)); ctx.spot = null; ctx.country = scr.country; ctx.place = null; ctx.group = null; ctx.world = null; }
      else if (scr.trip && scr.trip.name) text = say('Ton voyage « {0} » est ouvert. Je peux te trouver des spots à y ajouter.', scr.trip.name);
      if (!text) return null;
      ctx.intent = s ? 'spot' : scr.country ? 'country' : ctx.intent;
      ctx.list = []; ctx.pager = null; ctx.more = null; ctx.offer = null; ctx.ask = null; ctx.lastWhere = null; ctx.lastSig = null;
      ctx.act = null; ctx.level = null; ctx.family = false; ctx.month = null; ctx.months = null; ctx.warm = false; ctx.cheap = false; ctx.minSea = null; ctx.sort = null; ctx.animal = null;
      ctx.topic = null; ctx.sujet = null; ctx.tag = null; ctx.sea = false; ctx.calm = false;
      return finish({ intent: 'glance', text: [text], chips: starters() });
    }

    /* v19, dernières corrections : le lieu cité dans un message de sécurité qui ne nomme aucun lieu du catalogue : une ville connue
       pour son pays (« à Málaga » : l’Espagne), ou un lieu inconnu (« à Tataouine ») qui interdit de prendre l’écran ou le voyage. */
    function sosSaid(u) {
      if (!u) return null;
      /* « Le Cap », « Cape Town » : une zone lue dans les coordonnées (sans pays), mais une ville connue pour son pays. */
      const groupOnly = u.hasGeo && u.group && !u.world && !u.spots.length && !u.places.length && !u.countries.length;
      if (u.hasGeo && !(groupOnly && u.sosCity)) return null;
      if (u.sosCity) return { country: u.sosCity };
      if (u.unknownPlace) {
        /* v19, troisième passe : un lieu cité mais inconnu (« à Patong », « aux Saintes ») avec un voyage ouvert ou un lieu à l’écran :
           le pays du voyage, sinon celui de l’écran, en le disant (« Je prends le pays de ton voyage en cours. ») ; un lieu inconnu
           sans voyage ni écran : le 112 et le bouton Urgence, en le disant. */
        const scr = screen(), t = tripCountry(scr), s = scr.spot ? spotOf(scr.spot) : null;
        if (t) return { country: t, guessed: 'trip' };
        if (s && s.country) return { country: s.country, guessed: 'screen' };
        if (scr.country && idx.countries.includes(scr.country)) return { country: scr.country, guessed: 'screen' };
        return { unknown: u.unknownPlace };
      }
      return null;
    }
    /* Pays du voyage ouvert à l’écran (sa première étape), pour une urgence sans lieu nommé. */
    function tripCountry(scr) {
      const t = scr.trip && (env.trips ? env.trips() : []).find(x => x.id === scr.trip.id);
      const step = t && (t.steps || [])[0], s = step ? spotOf(step.spotId || step.spot || step.id) : null;
      return s ? s.country : null;
    }
    const placeOf = o => o.spot || (o.place && o.place.key) || o.country || o.group || o.world || null;
    /* La dernière recherche de spots (ses critères, la page montrée, le total) a-t-elle encore une page ? */
    const moreOfLast = () => !!(ctx.lastWhere && ctx.lastWhere.offset + 3 < ctx.lastWhere.total);

    /* La question, complétée par la conversation et par l’écran. */
    let curU = null;
    function resolve(text, opts) {
      const fromChip = !!(opts && opts.act);
      const u = fromChip ? fromAct(opts.act, text) : understand(text, idx, today());
      curU = fromChip ? null : u;
      const scr = screen(), screenChanged = (scr.key || null) !== ctx.screenKey;
      const q = { n: u.n, raw: u.raw, said: u.said, intent: u.intent, sub: u.sub || null, unknownPlace: u.unknownPlace, otherAct: u.otherAct, sort: u.sort || null };
      if (fromChip && opts.act.topic && KB && KB.topic && KB.topic(opts.act.topic)) return { topic: KB.topic(opts.act.topic), intent: 'learn' };
      /* Suggestions « Dis-m’en plus » et « D’autres idées ». */
      if (fromChip && (u.more || u.others)) {
        if (u.others) return ctx.pager ? { run: 'others' } : moreOfLast() ? { q: ctx.lastWhere.q } : { done: 'list' };
        return ctx.more ? { run: 'more' } : ctx.pager ? { run: 'others' } : { done: 'more' };
      }
      /* 1. Sécurité d’abord : un appel à l’aide, puis la santé, puis une demande risquée. Rien d’autre ne passe devant. */
      /* v19 : une détresse forte, et personne d’autre dans le message (« autant rester au fond de l’eau ») : la détresse d’abord. */
      /* v19, sixième passe : le numéro demandé au calme, la police touristique, une ambassade : la voie urgence, sans la consigne de danger. */
      /* v19, neuvième passe : la suggestion « Ambassade et papiers » : la même réponse que la police touristique ou l’ambassade demandée. */
      if (fromChip && opts.act.admin) { q.intent = 'emergency'; q.admin = true; }
      else if (fromChip && opts.act.calm) { q.intent = 'emergency'; q.calmNum = true; }
      else if (!fromChip && (u.admin || (u.calmNum && u.numAsk)) && !u.selfFirst && !(u.famSig && (u.famSig.sos.length || u.famSig.med.length))) { q.intent = 'emergency'; q.admin = !!u.admin; }
      /* v19, septième passe : une petite blessure sans signe grave : les gestes simples, puis les signes qui doivent faire appeler. */
      /* v19, onzième passe : une infection crainte ou à prévenir, sans signe décrit : les gestes simples, puis les signes qui doivent faire
         consulter ; sans bouton d’appel. */
      else if (u.infectPrev && !fromChip) { q.intent = 'medical'; q.minor = u.minor || (/\b(corail|coraux|coral\w*|reef|recif|arrecife)\b/.test(u.n) ? 'corail' : 'coupure'); q.infectPrev = true; }
      else if (u.minor && !fromChip) { q.intent = 'medical'; q.minor = u.minor; }
      /* v19, dixième passe : un petit mal avec un signe de gravité dit (la turista et ne rien garder, un orteil tordu), des signes
         d’infection (plus bas, après les autres voies santé) : la voie santé, le médecin ou les secours, et le bouton d’appel du pays. */
      else if (u.minorGrave && !fromChip && !u.sos && !(u.famSig && u.famSig.sos.length)) { q.intent = 'medical'; q.minorGrave = u.minorGrave; }
      else if ((u.sos || u.helpMe) && !u.selfFirst) { q.intent = 'emergency'; q.urgent = true; q.soft = !u.sos; q.current = !!u.sos && RIP_WORD_RX.test(u.n); q.noSwim = !!u.noSwim;
        /* v19, sixième passe : une situation de sécurité personnelle (menace, chantage, arme, verre drogué, perdu de nuit) : la police
           ou les secours, un endroit sûr, une personne de confiance ; jamais les sauveteurs ni le secours en mer. */
        q.perso = !u.sosWord && ((u.perso || []).length > 0 || (u.famSig && u.famSig.sos.includes('menace')));
        /* v19, huitième passe : la consigne suit la situation (rester enfermé, rester sur place, ne pas pouvoir partir, un véhicule) ; un
           feu qui avance, des signes de tsunami : leur geste d’abord. */
        if (q.perso) q.persoMode = persoMode(u);
        const fsos = (u.famSig && u.famSig.sos) || [];
        q.fire = fsos.includes('incendie'); q.tsunami = fsos.includes('tsunami') || fsos.includes('mer_qui_se_retire'); }
      /* Détresse : prise au sérieux comme un appel à l’aide. Le numéro vient du lieu connu, sinon Poulpy demande le pays.
         Le danger vient de la personne elle-même (« j’ai envie de me noyer ») : la détresse, pas la consigne de noyade. */
      else if (u.distress && !fromChip) { q.intent = 'distress'; q.urgent = true; }
      /* Signes graves en cours (gorge qui gonfle, hypothermie, douleur insupportable, remontée trop rapide, coup de chaleur avec
         confusion) : les secours tout de suite, et le pays se prend comme pour un appel à l’aide. */
      else if (u.urgentMed && !fromChip) {
        q.intent = 'medical'; q.urgentMed = true; q.urgent = true; q.heatGrave = !!u.heatGrave; q.selfOd = !!(u.famSig && u.famSig.selfOd); q.medKinds = u.famSig ? u.famSig.med.slice() : [];
        /* v19 : un AVC, un étouffement, une ingestion, un accouchement, un purpura : la scène n’est pas dans l’eau, même « en mer » sur
           un bateau ; jamais « sors de l’eau ». */
        q.offWater = u.famSig.med.length > 0 && u.famSig.med.every(x => DRY_MED.has(x));
      }
      /* v19, quatrième passe : la santé à la maison ou en voyage (confusion, faiblesse, déshydratation, malaise inexpliqué) : la voie
         santé, avec le numéro du pays, jamais « je n’ai pas la réponse » ni une recherche de spots. */
      else if (u.illNow && !fromChip) { q.intent = 'medical'; q.ill = u.famSig.ill.slice(); }
      /* Grossesse : le médecin (ou la sage-femme) d’abord, avant toute activité dans l’eau. */
      else if (u.pregnant && !fromChip) { q.intent = 'medical'; q.before = 'pregnant'; }
      /* Se sentir mal après une plongée ou une baignade : la santé, avant tout le reste (les secours, le centre de plongée). */
      /* Des signes après une plongée : la voie urgente (les secours et le centre de plongée), avec le pays de l’écran, de la
         conversation ou du voyage, et le 112 sans pays (quatrième passe). */
      else if ((u.diveSymptom || u.feelBad) && !fromChip) { q.intent = 'medical'; if (u.diveSymptom) q.urgent = true; }
      /* Une plaie de corail, un oursin, une déshydratation, un coup de chaleur : un pharmacien ou un médecin, jamais la faune. */
      /* v19, dixième passe : des signes d’infection (du pus, rouge, chaud et gonflé, « ça s’infecte ») : le médecin aujourd’hui, de quoi
         attendre, les signes qui doivent faire appeler, et le bouton ; jamais « je n’ai pas la réponse ». */
      else if (u.infect10 && !fromChip && !(u.famSig && u.famSig.sos.length)) { q.intent = 'medical'; q.infect = true; }
      else if ((u.wound || (u.heat && !u.sunPrevent)) && !fromChip) { q.intent = 'medical'; q.wound = u.wound; q.heat = u.heat && !u.wound; }
      /* v19, quatrième passe : une petite blessure dite sans gravité, sans vraie question de voyage : l’avis d’un pharmacien ou d’un médecin. */
      else if (u.mild && !u.mildTravel && !fromChip) { q.intent = 'medical'; }
      /* Un rhume, une otite avant d’aller à l’eau (« ear infection, can I dive tomorrow ? ») : le médecin, jamais la prévision. */
      else if (ILL_RX.test(u.n) && !fromChip) { q.intent = 'medical'; }
      /* Un problème de dos, une maladie chronique, avant une activité : le médecin d’abord, puis le repère publié. */
      else if (u.chronic && (u.act || u.fitQ || GO_RX.test(u.n) || /\b(faisable|possible|doable|posible)\b/.test(u.n)) && !fromChip) { q.intent = 'medical'; q.before = 'chronic'; }
      /* v19, quatrième passe : un risque pris en s’en remettant au sort (« on verra bien ») après avoir bu, de nuit ou seul : la mise en
         garde, et l’attention à la personne, avec le numéro du pays. */
      else if (u.fatal && !fromChip && q.intent !== 'emergency' && q.intent !== 'medical') {
        const r0 = u.risk || {};
        q.intent = 'risk'; q.fatal = true; q.urgent = true;
        q.risk = Object.assign({}, r0, { alcohol: !!r0.alcohol || u.fam.has('drunkW'), night: !!r0.night || u.fam.has('nightW'), alone: !!r0.alone || u.fam.has('aloneW') });
      }
      else if (u.risk && q.intent !== 'emergency' && q.intent !== 'medical') { q.intent = 'risk'; q.risk = u.risk; }
      /* « Et seul de nuit ? », « je suis seul, je peux y aller ? » : la conversation parle d’eau, la demande est risquée. */
      else if (!fromChip && ctx.turn && (u.aloneWord || u.nightWord) && !u.hasGeo && !u.small && (u.follow || u.deictic || u.tokens.length <= 8) && q.intent !== 'emergency' && q.intent !== 'medical'
        && (ctx.act || ['where', 'spot', 'country', 'when', 'fit', 'safety', 'conditions', 'tides'].includes(ctx.intent))) {
        q.intent = 'risk'; q.riskFollow = true;
        q.risk = { alone: !!u.aloneWord, night: !!u.nightWord, dive: ctx.act === 'plongee' };
      }
      /* Ne pas savoir nager, avoir peur de l’eau, brassards pour un enfant : la prudence d’abord, jamais un « oui » ni une liste de spots. */
      else if ((u.noSwim || u.mustSwim || u.fear || (FLOAT_RX.test(u.n) && KID_RX.test(u.n))) && !fromChip && q.intent !== 'emergency' && q.intent !== 'medical') {
        const float = FLOAT_RX.test(u.n);
        q.intent = 'care'; q.care = { noSwim: u.noSwim, mustSwim: u.mustSwim, fear: u.fear && !u.noSwim, kid: KID_RX.test(u.n), float, floatOnly: float && !u.noSwim && !u.mustSwim && !u.fear };
      }
      if (fromChip && opts.act.sujet) { q.sujet = opts.act.sujet; if (opts.act.hz) q.hz = opts.act.hz; }
      /* v19 : juste après le repli prudent, « c’est moi », « moi », « oui », « it’s me », « soy yo » : la réponse de détresse. */
      if (!fromChip && ctx.prudent && !q.urgent && !['emergency', 'medical', 'risk', 'care'].includes(q.intent) && (SELF_ANSWER_RX.test(u.n) || u.yes)) { q.intent = 'distress'; q.urgent = true; }
      else if (!fromChip && ctx.prudentAsk && !q.urgent && u.countries.length === 1 && u.tokens.length <= 3 && u.month == null && !u.act) { q.intent = 'emergency'; q.urgent = true; }
      /* v19 : un signe dans le message (corps, santé, plaie, malaise) : la voie santé ne le prend jamais pour une simple préparation. */
      if (q.intent === 'medical' && !fromChip) q.sign = !!((u.famSig && u.famSig.health) || u.urgentMed || u.wound || u.feelBad || u.diveSymptom || u.heat);
      /* v19, troisième passe : le contexte marin du message (une méduse, un saut du rocher, une vague, une planche, le récif) : jamais
         une scène « à terre » ; le pays de l’écran seul ne suffit pas. */
      if (q.intent === 'medical' && !fromChip) { q.marine = !!u.marine; q.victimOther = !!(u.fam && (u.fam.has('person') || u.fam.has('kid')) && !u.fam.has('self')); }
      /* v19, quatrième passe : une petite blessure dite sans gravité, une demande calme du numéro. */
      if (q.intent === 'medical' && !fromChip) q.mild = !!u.mild && !u.urgentMed && !u.illNow && !q.urgent;
      if (q.intent === 'emergency' && !q.urgent && !fromChip) q.calmNum = !!u.calmNum;
      const locked = !fromChip && (q.urgent || q.intent === 'risk' || q.intent === 'medical' || q.intent === 'emergency' || q.intent === 'care');
      let inherited = fromChip, explicit = false, kb = null;
      /* Un repère d’activité avec « c’est où bien pour apprendre ? » : le repère, puis des spots classés débutant ; la recherche reste
         en mémoire (« en mer Rouge plutôt » la reprend). */
      const learnR = topic => { const sa = (START_WHERE_RX.test(u.n) || LEARN_WHERE_RX.test(u.n)) && u.act ? u.act : null; return { topic, intent: 'learn', startAct: sa, q: sa ? { intent: 'where', act: sa, level: 'debutant', n: u.n, raw: u.raw } : undefined }; };
      if (!locked && !fromChip) flow: {
        /* Une politesse entière (« bonne nuit poulpy, à demain », « wesh bien ou quoi », « 👍 ») : rien d’autre à lire. */
        if (u.pure && u.small) return { small: u.small };
        /* Un mot d’appel à l’aide cité (« c’est quoi un SOS en plongée ? ») : ce n’est pas un appel ; la langue, le lieu ou ce mot. */
        if (u.sosWord && !u.lang && !u.unknownPlace && u.intent !== 'culture') return { small: 'sosword' };
        /* Questions sur Poulpy, compliment sur l’app, remarque, hors de la mer : leur propre réponse, même avec « où » ou « école ». */
        if (u.persona && !u.hasGeo && !MOOD_SMALL.has(u.persona) && u.persona !== 'happy') {
          /* Un compliment ou une remarque suivis d’une vraie question (« j’adore l’app, comment changer la langue ? ») : la question. */
          const asked = u.score >= 3 || (KB && KB.find && KB.find(u.n) && KB.find(u.n).kind === 'help');
          if (u.persona !== 'offtopic2' && u.persona !== 'recipe' && !((u.persona === 'complimentApp' || u.persona === 'tease') && asked)) return { small: u.persona, acts: u.acts };
          if ((u.persona === 'offtopic2' || u.persona === 'recipe') && !u.hasSlot && !(u.score >= 3 && !['who', 'learn', 'when', 'where'].includes(u.intent))) return { small: u.persona === 'offtopic2' && HELP_ASK_RX.test(u.n) ? 'offtopic' : u.persona };
        }
        /* Politesses : seulement quand le message ne dit rien d’autre. Blague, compliment, humeur : même avec « aujourd’hui ».
           Une humeur avec une vraie question (« je m’ennuie, on part où en janvier ? ») : la réponse, précédée d’un mot. */
        if (u.small && MOOD_SMALL.has(u.small)) {
          const slot = u.hasGeo || (u.month != null && !u.now) || !!u.act || !!u.level || u.family || u.warm || u.cheap || u.days != null || u.amount != null || u.minSea != null || !!u.tag;
          if (!slot) return { small: u.small, acts: u.acts };
          q.mood = u.small;
        }
        else if (u.small && STRONG_SMALL.has(u.small) && !u.hasGeo && (u.score <= 2 || (u.small === 'food' && u.intent === 'culture'))) return { small: u.small, acts: u.acts };
        if (u.small && !u.hasSlot && (!u.intent || u.small === 'sorry' || u.tokens.length <= 3)) return { small: u.small === 'capabilities' ? 'who' : u.small };
        /* « Le premier, l’eau est à combien ? » : le spot de la liste montrée, et la question qui suit. */
        if (u.ord != null && !u.hasGeo && !u.unknownPlace && u.tokens.length > 2 && ORD_PIN_RX.test(u.n) && ctx.list[u.ord]) { u.spots = [ctx.list[u.ord]]; u.hasGeo = true; u.pinned = true; }
        /* « Lequel a le plus de spots de snorkeling ? », « et en octobre, lequel est le mieux ? » : la même paire qu’à la comparaison d’avant. */
        if (ctx.cmp && !u.hasGeo && !u.small && !u.animal && (WHICH_RX.test(u.n) || (u.follow && u.tokens.length <= 6 && !((u.scores.where || 0) >= 3) && (u.month != null || u.level || u.act || HOT_Q_RX.test(u.n)))) && !(u.hz && !WHICH_RX.test(u.n))) {
          q.intent = 'compare'; q.cmpFrom = ctx.cmp; explicit = true; inherited = true; break flow;
        }
        /* v18 : les sujets élargis passent avant les intentions générales (ils ont leur propre réponse). */
        /* v18, quatrième passe : « les Açores ça vaut le coup pour plonger ? » : la région n’a qu’un spot, sans ce sport ; la recherche
           le dit (« Açores : 1 spot dans le catalogue (surf, bodyboard, baignade). Pas de plongée »), comme pour une région plus grande. */
        if (u.act && SPORT_LABEL[u.act] && u.spots.length === 1 && u.regionOf && u.regionOf[u.spots[0]] && !sportsOf(spotOf(u.spots[0])).includes(u.act)) {
          u.places = [u.regionOf[u.spots[0]]]; u.spots = []; u.intent = 'where'; u.scores = Object.assign({}, u.scores, { where: 9 }); u.score = 9;
        }
        const sj = pickSujet(u, scr, screenChanged);
        if (u.schoolCmp) { q.preface = 'school'; q.intent = 'compare'; explicit = true; break flow; }
        if (sj) {
          Object.assign(q, sj); q.intent = 'sujet'; explicit = true;
          /* « Y a des requins ? » juste après une comparaison de deux pays : les deux pays. */
          if (q.sujet === 'hazard' && !u.hasGeo && ctx.cmp && ctx.cmp.countries) q.cmp = ctx.cmp;
          break flow;
        }
        /* « Je me noie dans les papiers avant le départ » : préparer le voyage, sans alerte. */
        if (u.figDrown && (!u.intent || u.intent === 'emergency') && !u.hasGeo && !u.hasSlot) { q.intent = 'trip'; explicit = true; break flow; }
        kb = KB && KB.find ? KB.find(u.n) : null;
        /* Aide sur l’app sans ambiguïté (prix, notifications, créateur, partage…) : elle passe avant « combien », « quand »… */
        if (kb && kb.kind === 'help' && kb.topic.first && (!u.hasGeo || kb.topic.geo)) return { topic: kb.topic, intent: 'help', spot: u.spots[0] || null };
        /* « Tu peux m’aider ? » : avec plaisir, et une question. Hors des voyages et de la mer (« mes devoirs de maths ») : hors de mon océan. */
        if (HELP_ASK_RX.test(u.n) && !kb && !u.hasSlot && !(u.score >= 3)) return { small: (u.residue || []).some(w => !HELP_WORDS_RX.test(w)) ? 'offtopic' : 'helpask' };
        /* « En grec », « in Japanese » : le pays de la langue, pour le bonjour et le merci. */
        if (u.langMiss) q.langMiss = true;
        if (u.lang && !u.hasGeo && (!q.intent || q.intent === 'culture' || q.intent === 'practical')) {
          q.intent = 'culture'; explicit = true;
          if (typeof u.lang === 'string') { u.countries = [u.lang]; u.hasGeo = true; } else q.langList = u.lang.slice();
        }
        /* « Mes voyages » : la liste, quel que soit le pays dont on parlait. */
        if (u.myTrips && (!u.intent || u.intent === 'trip' || u.intent === 'where') && !(kb && kb.kind === 'help' && kb.explain)) return { q: Object.assign(q, { intent: 'trip', mine: true }) };
        /* Relances : « d’autres idées », « dis-m’en plus », « encore », « oui », « le deuxième ». */
        const bare = !u.intent || (u.score <= 1 && !u.hasGeo && u.tokens.length <= 3);
        if (u.others && !u.hasSlot) {
          if (ctx.pager) return { run: 'others' };
          /* La liste a été quittée pour parler d’un spot : on reprend la dernière recherche là où elle en était. */
          if (moreOfLast()) return { q: ctx.lastWhere.q };
          if (ctx.turn && ctx.list.length && bare) return { done: 'list' };
        }
        if (bare) {
          if (u.more) {
            if (ctx.more) return { run: 'more' };
            if (ctx.pager) return { run: 'others' };
            if (ctx.turn) {
              const first = !ctx.spot && ctx.list.length ? ctx.list[0] : null;
              if (!first || ctx.told.has(first)) return { done: 'more' };
              q.intent = 'spot'; u.spots = [first]; u.hasGeo = true; explicit = true;
            }
          }
          if (u.yes) return ctx.offer ? { q: Object.assign({ n: '', raw: '' }, ctx.offer) } : { small: 'yes' };
          if (u.no && ctx.turn) return { small: 'ok' };
          if (u.ord == null && LAST_RX.test(u.n) && ctx.list.length) u.ord = ctx.list.length - 1;
          if (u.ord != null && !u.hasGeo && !u.level) {
            if (ctx.list[u.ord]) { q.intent = ctx.ask || 'spot'; u.spots = [ctx.list[u.ord]]; u.hasGeo = true; explicit = true; }
            else if (!u.hasSlot && u.tokens.length <= 4) return { done: 'ord' };
          }
        }
        /* Hors de l’app : réserver, commander, chercher un vol. */
        if (u.book || u.flight) {
          if (!u.hasGeo && !(u.score >= 3 && q.intent !== 'budget' && q.intent !== 'trip' && q.intent !== 'where')) return { outside: u.flight ? 'flight' : 'book' };
          if (u.hasGeo) { q.intent = 'budget'; q.preface = u.flight ? 'flight' : 'book'; explicit = true; }
        }
        /* Adéquation : « ce spot, c’est pour un débutant ? pour des enfants ? pour mon niveau ? » */
        /* Une personne âgée ou un proche (« ma mère de 70 ans peut se baigner ici ? ») : l’adéquation, comme pour un niveau. */
        const senior = u.senior && u.fitQ && !u.level && !u.family;
        const fitSlot = !!(u.level || u.family || u.myLevel || senior), onlyFit = fitSlot && !u.act && u.month == null && !u.warm && !u.cheap && u.days == null;
        const weak = !q.intent || u.score <= 1 || q.intent === 'safety' || q.intent === 'learn' || (q.intent === 'where' && u.spots.length === 1);
        if (fitSlot && weak && !explicit && u.spots.length <= 1 && !u.countries.length && !u.places.length && !u.world && !u.group) {
          const here = (u.deictic || screenChanged || !ctx.turn) && scr.spot && spotOf(scr.spot) ? scr.spot : null;
          const target = u.spots[0] || here || ctx.spot || (scr.spot && spotOf(scr.spot) ? scr.spot : null);
          const asked = u.spots.length === 1 || u.fitQ || u.myLevel || q.intent === 'safety' || ((u.follow || u.tokens.length <= 4) && onlyFit);
          if (target && (asked || senior) && !(u.anywhere)) { q.intent = 'fit'; q.spot = target; q.senior = senior; explicit = true; if (!u.spots.length) { u.spots = [target]; u.hasGeo = true; } }
        }
        /* « Au chaud en janvier avec un petit budget » : une recherche de spots, pas le prix d’un lieu. */
        if (q.intent === 'budget' && !explicit && !u.hasGeo && u.cheap && (u.scores.where || !(ctx.spot || ctx.country || ctx.place)) && (u.warm || u.month != null || u.act || u.level || u.family || u.scores.where)) { q.intent = 'where'; explicit = true; }
        /* « Eau chaude en janvier » sans lieu : une envie de destination, pas un relevé à lire. */
        if (q.intent === 'conditions' && !explicit && u.warm && !u.hasGeo && !u.now && u.score <= 1 && !ctxGeo(scr, screenChanged)) { q.intent = 'where'; explicit = true; }
        /* « Le plus sûr », « le plus dangereux » : un classement par la jauge de danger. */
        if ((u.safest || u.riskiest) && !u.spots.length && (!q.intent || q.intent === 'safety' || q.intent === 'where' || q.intent === 'learn')) { q.intent = 'where'; q.sort = u.safest ? 'safest' : 'riskiest'; explicit = true; if (u.follow || u.deictic || u.tokens.length <= 4) inherited = true; }
        /* Repères généraux et aide : quand aucune intention plus précise ne ressort. */
        if (kb && !explicit) {
          if (kb.kind === 'help' && !u.hasGeo && (!q.intent || kb.explain || u.score < 3 || (q.intent === 'where' && u.score <= 3 && !u.hasSlot))) return { topic: kb.topic, intent: 'help' };
          const asked = ['where', 'when', 'trip', 'compare', 'budget'].includes(q.intent) && u.score >= 3;
          if (kb.kind === 'topic' && !u.hasGeo && !(asked && !kb.explain) && (kb.explain || kb.topic.always || !q.intent || q.intent === 'learn'
            || (u.score <= 3 && ['conditions', 'tides', 'gear', 'safety', 'fauna'].includes(q.intent) && !ctxGeo(scr, screenChanged)))) return learnR(kb.topic);
        }
        /* « Pour débuter » sans sujet d’explication : un critère, pas une question de méthode. */
        if (q.intent === 'learn') {
          const topic = kb && kb.kind === 'topic' ? kb.topic : (u.act && KB && KB.topic ? KB.topic(u.act) : null);
          if (topic && !u.hasGeo) return learnR(topic);
          q.intent = null;
        }
        /* « Parle-moi de… » : la fiche ou le pays en bref. « C’est bien en novembre ? » : une question de saison. */
        const weakWhere = !q.intent || (q.intent === 'where' && u.score <= 1);
        if (weakWhere && !u.hasGeo && (u.about || u.good) && !u.level && !u.family && (ctx.spot || ctx.country)) {
          if (u.month != null) { q.intent = 'when'; explicit = true; inherited = true; }
          else if (ctx.more && (ctx.intent === 'spot' || ctx.intent === 'country')) return { run: 'more' };
          else { q.intent = ctx.spot ? 'spot' : 'country'; explicit = true; inherited = true; }
        }
        if (weakWhere && u.hasGeo && (u.about || u.good)) {
          const named = u.spots.length || u.countries.length || u.places.length;
          q.intent = u.good && u.month != null && named ? 'when' : u.spots.length ? 'spot' : u.countries.length ? 'country' : 'where';
          explicit = true;
        }
      }
      if (!q.intent) {
        const two = u.spots.length >= 2 || u.countries.length >= 2;
        /* Une reprise est courte ou commence par « et », « plutôt », « what about » : sinon c’est une nouvelle question. */
        const clean = u.clearMonth || u.clearLevel || u.anywhere || !(u.residue || []).some(w => !FOLLOW_WORDS.has(w));
        const followUp = (u.follow || (u.tokens.length <= 5 && !u.asks)) && clean;
        if (followUp && (u.hasSlot || u.clearMonth || u.clearLevel || u.anywhere) && ctx.intent && FOLLOWABLE.has(ctx.intent) && !(ctx.intent === 'compare' && !two) && !(ctx.intent === 'sujet' && !ctx.sujet)) {
          q.intent = ctx.intent; inherited = true;
          if (q.intent === 'sujet' && ctx.sujet) Object.assign(q, ctx.sujet);
          const noGeo = !u.hasGeo;
          /* Après la fiche d’un spot ou d’un pays, un critère seul change de sujet : « et en juillet ? », « et pour débuter ? ». */
          if (noGeo && (q.intent === 'spot' || q.intent === 'fit')) q.intent = u.level || u.family ? 'fit' : 'when';
          if (noGeo && q.intent === 'country') q.intent = 'where';
          if (noGeo && u.month != null && ['fauna', 'safety', 'culture', 'practical', 'emergency', 'tides'].includes(q.intent)) q.intent = 'when';
          /* Nouveau lieu et nouveau sport après une réponse de sécurité, de culture… : une nouvelle recherche. */
          if (u.hasGeo && u.act && !u.spots.length && NOT_PORTABLE.has(ctx.intent)) { q.intent = 'where'; inherited = false; }
        }
        else if (u.spots.length) q.intent = u.month != null ? 'when' : 'spot';
        else if (u.act || u.level || u.family || u.month != null || u.warm || u.animal || u.minSea != null || u.tag || u.calm) q.intent = 'where';
        else if (u.countries.length) q.intent = 'country';
        else if (u.places.length || u.world || u.group) q.intent = 'where';
        else if (u.cheap || u.amount) q.intent = 'budget';
        else if (u.days != null) q.intent = 'trip';
      }
      if (!q.intent) return { unknown: q };
      if (q.intent === 'who' || q.intent === 'progress') return { q };
      /* Lieu : celui du message, sinon « ici » ou l’écran qui vient de changer, sinon la conversation, sinon l’écran. */
      if (q.intent === 'compare') { q.pair = u.spots.slice(0, 2); q.countries = u.countries.slice(0, 2); q.areas = u.areas || null; }
      if (q.cmpFrom) { q.pair = (q.cmpFrom.pair || []).slice(); q.countries = (q.cmpFrom.countries || []).slice(); q.areas = q.cmpFrom.areas || null; }
      if (u.hasGeo) {
        q.spot = u.spots[0] || null; q.place = q.spot ? null : u.places[0] || null; q.country = q.spot || q.place ? null : u.countries[0] || null;
        q.group = q.spot || q.place || q.country ? null : u.group; q.world = q.spot || q.place || q.country || q.group ? null : u.world;
        if (q.spot && u.countries.length && q.intent !== 'compare' && ['practical', 'culture', 'emergency'].includes(q.intent)) { q.country = u.countries[0]; q.spot = null; }
      /* v19, neuvième passe : « nulle part », « anywhere » dans une détresse ou un appel à l’aide n’efface pas le lieu (le voyage ouvert,
         l’écran) : seulement dans une recherche. */
      } else if (u.anywhere && !q.urgent && !q.admin) { /* « partout » : plus aucun lieu. */ }
      else {
        const fromScreen = (u.deictic || screenChanged || !ctx.turn) && (scr.spot || scr.country);
        const keep = q.intent !== 'where' || inherited || u.deictic;
        if (fromScreen) { q.spot = scr.spot && spotOf(scr.spot) ? scr.spot : null; q.country = q.spot ? null : scr.country || null; }
        else if (keep) {
          q.spot = ctx.spot; q.country = ctx.country; q.place = ctx.place; q.group = ctx.group; q.world = ctx.world;
          /* Un seul spot vient d’être montré : « c’est dangereux ? », « quoi emporter ? » parlent de lui. */
          if (!q.spot && ctx.list.length === 1 && ['safety', 'conditions', 'tides', 'gear', 'fauna', 'when', 'fit', 'spot', 'sujet'].includes(q.intent) && !inherited) q.spot = ctx.list[0];
        }
        else if (scr.spot || scr.country) { q.spot = null; q.country = null; }
        /* Une recherche de spots ne reste pas sur le spot dont on parlait : elle garde son pays. */
        if (q.intent === 'where' && q.spot) { const s = spotOf(q.spot); q.spot = null; if (s && (inherited || u.deictic)) q.country = s.country; }
        /* Santé : jamais le pays d’une conversation passée, seulement celui de l’écran ou du message. Demande risquée : pareil. */
        if ((q.intent === 'medical' || q.intent === 'risk') && !fromScreen && !q.urgent && !q.riskFollow) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        /* Non-nageur, peur de l’eau : le spot de la conversation seulement pour une reprise (« et pour ma fille qui ne sait pas nager ? »). */
        if (q.intent === 'care' && !fromScreen && !(u.follow || u.deictic)) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        if (q.intent === 'sujet' && SJ_MSG_GEO.has(q.sujet) && !q.distance) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        /* Appel à l’aide sans lieu dans le message : la fiche ou le pays affiché, sinon le lieu dont on parlait, sinon le voyage
           ouvert. D’où vient le lieu est retenu, pour le dire avec le numéro. */
        /* v19, dernières corrections : un lieu cité dans le message passe avant l’écran et le voyage ouvert ; une ville sans fiche
           donne son pays (« à Málaga »), un lieu inconnu n’en donne aucun (le 112 et le bouton Urgence, en le disant). */
        const said = !fromChip && (q.urgent || q.admin || q.intent === 'medical') ? sosSaid(u) : null;
        if (said) { q.spot = null; q.place = null; q.group = null; q.world = null; q.country = said.country || null; q.unknownSos = said.unknown || null; q.guessed = said.guessed || null; }
        else if (q.urgent || q.admin) {
          const shown = scr.spot && spotOf(scr.spot) ? { spot: scr.spot } : scr.country && idx.countries.includes(scr.country) ? { country: scr.country } : null;
          if (shown) { q.spot = shown.spot || null; q.country = shown.country || null; q.place = null; q.group = null; q.world = null; q.guessed = 'screen'; }
          else if (placeOf(q)) q.guessed = 'ctx';
          else { const c = tripCountry(scr); if (c) { q.country = c; q.guessed = 'trip'; } }
        }
        /* v19 : la voie santé, même sans signe urgent (une plaie, une piqûre, une tasse bue) : le pays affiché à l’écran, sinon celui
           du voyage ouvert, comme pour un appel à l’aide, en le disant ; jamais celui d’une conversation passée. */
        else if (q.intent === 'medical' && !placeOf(q)) {
          const shown = scr.spot && spotOf(scr.spot) ? { spot: scr.spot } : scr.country && idx.countries.includes(scr.country) ? { country: scr.country } : null;
          if (shown) { q.spot = shown.spot || null; q.country = shown.country || null; q.guessed = 'screen'; }
          else { const c = tripCountry(scr); if (c) { q.country = c; q.guessed = 'trip'; } }
        }
      }
      /* v19, troisième passe : une zone sans pays (« Le Cap ») dans un message de sécurité : le pays de la ville, s’il est connu. */
      if (!fromChip && (q.urgent || q.intent === 'medical') && q.group && !q.spot && !q.place && !q.country) { const g = sosSaid(u); if (g && g.country) q.country = g.country; }
      /* Une région pour une question de pays : le pays de ses spots, s’il est unique. */
      /* v19, quatrième passe : pour une détresse, seulement quand le message dit qu’on y est (« depuis que je suis arrivée à Agadir ») ;
         « quelle plage à Bali ? » parle d’un voyage, pas du lieu où l’on est. */
      if (q.place && !q.country && (['emergency', 'practical', 'culture', 'medical', 'risk'].includes(q.intent) || (q.intent === 'distress' && PRESENCE_RX.test(u.n)))) {
        const cs = [...new Set(q.place.ids.map(id => (spotOf(id) || {}).country).filter(Boolean))];
        if (cs.length === 1) { q.country = cs[0]; q.place = null; }
      }
      q.now = !!u.now;
      /* Une recherche ou un voyage demandé en toutes lettres repart de zéro : seuls ses propres critères comptent.
         Un nouveau lieu aussi. Ailleurs, le sport et le niveau suivent la conversation ; le mois, seulement dans le même fil. */
      const anew = (q.intent === 'where' || q.intent === 'trip') && !inherited && !u.deictic;
      const newPlace = u.hasGeo && !inherited && !u.pinned && placeOf(q) !== placeOf(ctx);
      const reset = anew || newPlace;
      q.act = u.act || (anew || (u.hasGeo && !inherited) ? null : ctx.act) || null;
      /* Niveau et famille sont deux formes du même critère : celui du message remplace celui d’avant. */
      q.level = u.level || (u.clearLevel || reset || u.family ? null : ctx.level) || null;
      q.family = u.family || (u.clearLevel || reset || u.level ? false : ctx.family);
      /* Le niveau d’avant n’est pas celui d’un proche dont on parle maintenant (« ma mère de 70 ans… »). */
      if (q.senior && !u.level) { q.level = null; q.family = false; }
      const sameThread = !reset && (inherited || q.intent === ctx.intent);
      /* Le mois dit juste avant reste pour l’eau, la combinaison, le budget ou la culture du même lieu (« l’eau est à combien ? »). */
      const keepMonth = sameThread || (!reset && !u.now && MONTH_KEEP.has(q.intent) && ctx.month != null);
      q.month = u.month != null ? u.month : (u.clearMonth ? null : keepMonth ? ctx.month : null);
      q.months = u.month != null ? u.months : (u.clearMonth ? null : keepMonth ? ctx.months : null);
      q.warm = u.warm || (sameThread && ctx.warm);
      q.minSea = u.minSea != null ? u.minSea : (sameThread && !u.clearMonth ? ctx.minSea : null);
      q.cheap = u.cheap || !!(u.amount && (q.intent === 'where' || q.intent === 'budget') && !u.spots.length) || (sameThread && ctx.cheap);
      q.sort = q.sort || (sameThread && inherited && q.intent === 'where' ? ctx.sort : null);
      q.days = u.days != null ? u.days : (reset ? null : ctx.days);
      q.amount = u.amount != null ? u.amount : (reset ? null : ctx.amount);
      q.tag = u.tag || (sameThread && inherited ? ctx.tag : null) || null;
      q.sea = !!u.sea || !!(sameThread && inherited && ctx.sea);
      q.calm = !!u.calm || !!(sameThread && inherited && ctx.calm);
      q.party = u.party || null; q.notDive = !!u.notDive; q.acts = u.acts || [];
      q.near = u.near; q.south = u.south; q.mixed = !!u.mixed && !u.level; q.notCold = !!u.notCold; q.flat = !!u.flat; q.windy = !!u.windy;
      if (q.south >= 0 && !q.months) q.south = -1;
      q.dry = !!u.dryOnly; q.noRain = !!u.noRain; q.baby = BABY_RX.test(u.n); q.feelBad = !!u.feelBad; q.hottest = !!u.hottest;
      /* La fréquentation (« pas trop blindé de monde ») n’est pas dans les fiches : Poulpy le dit avant de répondre au reste. */
      q.crowd = CROWD_RX.test(u.n);
      /* Lieu reconnu mais question hors de nos fiches (« quelle heure est-il à… », « quelle est la capitale de… ») : on le dira. */
      q.hedge = !u.intent && !inherited && !explicit && !locked && (u.asks || UNKNOWN_FACT_RX.test(u.n));
      q.animal = u.animal || (u.clearAnimal ? null : sameThread ? ctx.animal : null);
      /* Un lieu nommé que le catalogue ne connaît pas : on le dit, plutôt que de répondre à côté. */
      if (u.unknownPlace && !u.hasGeo && !inherited && !locked && (NEEDS_GEO.has(q.intent) || q.intent === 'where' || q.intent === 'trip')) return { unknown: q };
      /* Un spot précis demandé à « où partir » : c’est sa fiche qu’on veut. */
      /* v19, quatrième passe : une question de prévention sur une bête de la mer (« are stingrays common at Bondi? should i shuffle my
         feet ») : ce qu’il faut surveiller sur le lieu, pas sa fiche de présentation. */
      if (u.prevQ && !fromChip && ['spot', 'country'].includes(q.intent) && placeOf(q) && (u.fam.has('venom') || u.hz || SEA_BEAST_RX.test(u.n))) q.intent = 'safety';
      if (q.intent === 'where' && u.spots.length === 1) q.intent = 'spot';
      if (q.intent === 'spot' && !q.spot) q.intent = q.country ? 'country' : 'where';
      if (q.intent === 'fit' && !q.spot) q.intent = 'where';
      if (q.intent === 'country' && !q.country) q.intent = q.spot ? 'spot' : 'where';
      if (q.intent === 'fauna' && u.animal && scoresWhere(u) && !u.spots.length) { q.intent = 'where'; if (!u.act && !inherited) q.act = null; }
      return { q };
    }
    const scoresWhere = u => !!(u.scores && u.scores.where);
    const ctxGeo = (scr, changed) => !!(ctx.spot || ctx.country || ctx.place || ctx.group || (changed && (scr.spot || scr.country)));
    /* Suggestion touchée : son intention est donnée telle quelle, sans relire le texte. */
    function fromAct(act, text) {
      const u = understand('', idx, today());
      u.raw = String(text || ''); u.n = norm(text);
      u.intent = act.intent; u.score = 9; u.sub = act.sub || null; u.sort = act.sort || null;
      if (act.spot) { u.spots = [act.spot]; u.hasGeo = true; }
      if (act.country) { u.countries = [act.country]; u.hasGeo = true; }
      if (act.place && act.place.ids) { u.places = [act.place]; u.hasGeo = true; }
      if (act.anywhere) u.anywhere = true;
      const own = k => Object.prototype.hasOwnProperty.call(act, k);
      if (own('month')) { if (act.month == null) u.clearMonth = true; else u.month = act.month; }
      if (own('level')) { if (act.level == null) u.clearLevel = true; else u.level = act.level; }
      if (act.act) u.act = act.act;
      if (act.warm) u.warm = true;
      if (act.family) u.family = true;
      if (own('animal')) { if (act.animal == null) u.clearAnimal = true; else u.animal = act.animal; }
      u.hasSlot = u.hasGeo || u.month != null || !!u.act || !!u.level || u.warm || u.family;
      if (act.intent === 'more') { u.intent = null; u.more = true; }
      if (act.intent === 'others') { u.intent = null; u.others = true; }
      return u;
    }

    function answer(r) {
      if (r.small) return r.small === 'who' ? A.who() : A.small(r.small, r.acts);
      if (r.run === 'more') return ctx.more();
      if (r.run === 'others') return ctx.pager();
      if (r.done) return A.done(r.done);
      if (r.outside) return A.outside(r.outside);
      if (r.topic) {
        const t = A.topic(r.topic, r.intent, r.spot);
        /* « J’veux apprendre le surf, je commence où ? » : le repère, puis des spots classés débutant pour ce sport. */
        if (r.startAct) attach(t, A.where({ act: r.startAct, level: 'debutant' }), say('Voilà des spots classés débutant :'));
        return t;
      }
      if (r.unknown) return A.unknown(r.unknown);
      const q = r.q;
      if (q.intent === 'who') return A.who();
      if (q.intent === 'progress') return A.progress();
      /* Un nom porté par plusieurs spots (« Blue Hole ») : Poulpy demande lequel, une suggestion par spot, jamais « je ne trouve pas ». */
      if (q.place && q.place.multi && !q.spot && q.intent !== 'compare') {
        const list = q.place.ids.map(spotOf).filter(Boolean).slice(0, 4), as = q.intent === 'where' || q.intent === 'country' ? 'spot' : q.intent;
        return { intent: as, ask: as, text: [say('Plusieurs spots s’appellent *{0}*. Lequel t’intéresse ?', q.place.label)], cards: list.map(s => card(s, [])), list: list.map(s => s.id),
          chips: list.map(s => chip('{0}', Object.assign({ intent: as, spot: s.id }, q.sujet ? { sujet: q.sujet } : {}), kv(shortName(s), countryName(s.country)))) };
      }
      /* « Spot de surf à Bali en saison sèche » : les mois les plus secs du lieu (normales de pluie), dits avant la recherche. */
      let dryLine = '';
      if (q.dry && q.intent === 'where' && q.month == null && hasGeo(q)) {
        const st = rainStats(geoFilter(q).list);
        if (st && SDM && !st.flat && st.dry.length) { q.months = st.dry.slice(); q.month = st.dry[Math.floor(st.dry.length / 2)]; dryLine = say('Le plus sec, c’est {0}.', period(SDM.ranges(st.dry), false)); }
      }
      if (NEEDS_GEO.has(q.intent) && q.place && !q.spot && !['when', 'conditions', 'fauna', 'budget', 'gear'].includes(q.intent) && q.place.ids.length) {
        /* Une région pour une question de spot : on propose ses spots. */
        const list = ranked(q.place.ids.map(spotOf).filter(Boolean), { act: q.act }, today().getMonth()).slice(0, 3);
        return { intent: q.intent, ask: q.intent, text: [say('*{0}* compte plusieurs spots. Lequel t’intéresse ?', tr(q.place.label))], cards: list.map(s => card(s, [])), list: list.map(s => s.id), chips: list.map(s => chip('{0}', { intent: q.intent, spot: s.id }, shortName(s))) };
      }
      /* Une activité hors du catalogue (wing, voile, pêche…) : Poulpy le dit avant de répondre. Pour le wing, le plus proche
         est le kitesurf ; pour le reste, pas de liste de spots d’un autre sport. */
      let wing = false;
      if (q.otherAct && !q.act && ['where', 'when', 'spot', 'country', 'trip'].includes(q.intent)) {
        if (WING_RX.test(q.n || '')) { wing = true; q.act = 'kitesurf'; }
        else if (q.intent === 'where' || q.intent === 'trip') {
          const no = A.unknown(q);
          /* Les sports que le catalogue suit dans ce lieu, pour ne pas laisser la question sans suite. */
          if (hasGeo(q)) { const has = sportsIn(geoFilter(q).list).slice(0, 3).map(a => chip('{0}', { intent: 'where', act: a }, sportLabel(a))); if (has.length) no.chips = has; }
          return no;
        }
      }
      const fn = A[q.intent];
      let ans;
      /* La même recherche posée de nouveau : la page suivante, pas trois fois les mêmes cartes. */
      if (q.intent === 'where' && moreOfLast() && whereKey(q) === ctx.lastWhere.key) ans = A.where(q, { offset: ctx.lastWhere.offset + 3 });
      else ans = fn ? fn(q) : A.unknown(q);
      if (wing && ans.text) ans.text.unshift(say('Le wing n’est pas suivi dans le catalogue.') + ' ' + say('Le plus proche, c’est le kitesurf : voilà ce que j’ai.'));
      if (q.preface === 'school' && ans.text) ans.text.unshift(say('L’app ne liste pas les écoles : elles se cherchent sur place.') + (q.act === 'surf' || !q.act ? ' ' + say('Une école au début, c’est l’idéal pour la sécurité.') : ''));
      else if (q.preface && ans.text) ans.text.unshift(say(q.preface === 'flight' ? 'Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place. Je peux te donner le repère de prix de la nuit.' : 'Ocean Buddy ne réserve rien et ne commande rien à ta place. Je peux te donner le repère de prix de la nuit.'));
      if (q.hedge && ['country', 'spot', 'where'].includes(q.intent) && ans.text.length && (ans.cards || []).length + (ans.facts || []).length > 0) ans.text.unshift(say('Ça, je ne l’ai pas dans mes fiches. Voilà ce que je sais :'));
      if (ans.text && q.intent === 'where') {
        if (dryLine) ans.text.unshift(dryLine);
        else if (q.dry && !lite()) ans.needs = (ans.needs || []).concat('lite');
        /* « Là où il pleut pas » : le tri par la pluie n’existe pas, Poulpy le dit avant la liste. */
        if (q.noRain) ans.text.unshift(say('Je ne trie pas les spots selon la pluie : voilà ceux qui sont de saison.'));
        /* Un bébé : les fiches ne traitent pas ce cas, dit avant les plages calmes. */
        if (q.baby && q.family) ans.text.unshift(say('Les fiches ne traitent pas des bébés : quand et comment l’emmener à la plage ou dans l’eau, c’est une question pour un médecin ou un pédiatre.'));
      }
      /* Une ville sans fiche (« Lisbonne ») : dit, avant les spots du catalogue autour d’elle. */
      if (q.place && q.place.city && ans.text && !['emergency', 'medical', 'risk', 'distress'].includes(ans.intent)) ans.text.unshift(say('*{0}* n’a pas sa propre fiche : je prends les spots du catalogue autour.', tr(q.place.label)));
      /* La fréquentation n’est pas dans les fiches : dit avant le reste de la réponse. */
      if (q.crowd && ans.text && ['where', 'spot', 'when', 'country', 'fit', 'safety', 'compare'].includes(ans.intent)) ans.text.unshift(say('La fréquentation n’est pas dans mes fiches : je ne sais pas où il y a moins de monde.'));
      /* Une humeur avec une vraie question : un mot chaleureux, puis la réponse. */
      if (q.mood && ans.text) ans.text.unshift(say({ bored: 'Un moment de libre ? Alors on s’évade un peu.', sad: 'Courage, je suis là.', lonely: 'Je suis là avec toi.', tired: 'Repose-toi bien, et prends soin de toi.', stress: 'Je comprends, un départ, ça peut stresser.' }[q.mood]));
      return ans;
    }
    /* Mémoire de la conversation, après chaque réponse. */
    function remember(r, ans) {
      ctx.turn++;
      ctx.screenKey = screen().key || null;
      /* Une politesse ne change rien au fil : « super », puis « d’autres idées », continue la liste. */
      if (r.run === 'others') ctx.pager = ans.pager || null;
      else if (r.run === 'more') ctx.more = ans.more || null;
      else if (r.small) ctx.offer = null;
      else { ctx.more = ans.more || null; if (!r.done) ctx.pager = ans.pager || null; ctx.offer = ans.offer || null; }
      if (ans.list && ans.list.length) ctx.list = ans.list.slice();
      /* La dernière recherche de spots, et où on en est dans sa liste (« où partir ? » posé de nouveau, « d’autres idées » plus tard). */
      if (ans.key && r.q && r.q.intent === 'where') ctx.lastWhere = { q: r.q, key: ans.key, offset: ans.offset || 0, total: ans.total || 0 };
      else if (ans.key && ctx.lastWhere && ctx.lastWhere.key === ans.key) ctx.lastWhere = Object.assign({}, ctx.lastWhere, { offset: ans.offset || 0, total: ans.total || 0 });
      if (ans.told) ctx.told.add(ans.told);
      ctx.ask = ans.ask || null;
      ctx.prudent = !!ans.prudent;
      /* Le repli prudent a pris un pays sans qu’il soit dans le message (« si tu es ailleurs, dis-moi le pays ») : un pays seul,
         juste après, est la réponse à cette question. */
      ctx.prudentAsk = !!(ans.prudent && r.q && r.q.guessed);
      /* Le repère dont on vient de parler (drapeaux, houle), pour « et le violet ? », « et 8 secondes ? ». */
      if (!r.small) ctx.topic = r.topic ? r.topic.id : r.q && r.q.intent === 'sujet' && (r.q.sujet === 'flagother' || r.q.sujet === 'period') ? ctx.topic : null;
      const q = r.q;
      if (!q) return;
      if (q.intent === 'sujet') {
        /* Un sujet garde le fil qui lui ressemble (« c’est surveillé ? » puis « et en août ? » : la saison du spot). */
        const as = SJ_AS[q.sujet];
        if (as) ctx.intent = as;
        ctx.sujet = as === 'sujet' ? { sujet: q.sujet, hz: q.hz || null } : null;
      } else {
        /* v19 : après le repli prudent, la suite reprend le voyage (« et la Grèce en juin ? ») : aucune intention n’est gardée. */
        ctx.intent = q.intent === 'who' || q.intent === 'progress' ? ctx.intent : q.intent === 'risk' || q.intent === 'care' ? 'safety' : q.intent === 'distress' ? (q.prudent ? null : 'emergency') : q.intent;
        ctx.sujet = null;
      }
      ctx.tag = q.tag || null; ctx.sea = !!q.sea; ctx.calm = !!q.calm;
      if (q.spot || q.country || q.place || q.group || q.world || q.intent === 'where') { ctx.spot = q.spot || null; ctx.country = q.country || null; ctx.place = q.place || null; ctx.group = q.group || null; ctx.world = q.world || null; }
      if (q.intent === 'compare' && q.pair && q.pair.length === 2) { ctx.spot = null; ctx.list = q.pair.slice(); }
      /* La paire comparée, pour « lequel… ? » et « y a des requins ? » juste après. Un autre lieu l’oublie. */
      if (q.intent === 'compare') ctx.cmp = q.pair && q.pair.length === 2 ? { pair: q.pair.slice() } : q.areas && q.areas.length === 2 ? { areas: q.areas } : q.countries && q.countries.length === 2 ? { countries: q.countries.slice() } : ctx.cmp;
      else if ((q.spot || q.country || q.place || q.group || q.world) && !q.cmp && !(q.intent === 'sujet' && q.sujet === 'hazard')) ctx.cmp = null;
      ctx.act = q.act || null; ctx.level = q.level || null; ctx.family = !!q.family;
      ctx.month = q.month != null ? q.month : null; ctx.months = q.months || null;
      ctx.warm = !!q.warm; ctx.cheap = !!q.cheap; ctx.days = q.days != null ? q.days : null; ctx.amount = q.amount != null ? q.amount : null; ctx.animal = q.animal || null;
      ctx.minSea = q.minSea != null ? q.minSea : null; ctx.sort = q.sort || null;
    }
    /* Politesses de fin : pas de relance. Partout ailleurs, au moins deux suggestions. */
    const QUIET = new Set(['bye', 'ok', 'thanks', 'emergency', 'medical', 'risk', 'distress']);
    function finish(ans) {
      ans.text = (ans.text || []).filter(Boolean);
      ans.cards = ans.cards || []; ans.facts = ans.facts || []; ans.after = (ans.after || []).filter(Boolean); ans.actions = (ans.actions || []).slice(0, 3);
      let chips = (ans.chips || []).filter(c => c && c.label);
      if (chips.length < 2 && !QUIET.has(ans.intent)) {
        const s = ctx.spot && spotOf(ctx.spot);
        const base = s ? [chip('Quand y aller ?', { intent: 'when', spot: s.id }), chip('Quoi surveiller ?', { intent: 'safety', spot: s.id }), chip('Les conditions du jour', { intent: 'conditions', spot: s.id })] : starters();
        for (const c of base) if (chips.length < 3 && !chips.some(x => x.label === c.label)) chips.push(c);
      }
      ans.chips = chips.slice(0, 4);
      ans.note = ans.note || '';
      return ans;
    }
    /* Données qu’il faudrait charger pour mieux répondre (sans rien changer à la conversation). */
    function needs(text, opts) {
      const keep = ctx;
      try { dry = true; ctx = Object.assign({}, keep, { list: keep.list.slice(), told: new Set(keep.told) }); const r = resolve(text, opts || {}); return (answer(r).needs || []).slice(); }
      catch (e) { return []; }
      finally { ctx = keep; dry = false; }
    }
    /* ---------- Filet de sécurité et bouton Urgence (v18) ---------- */
    const NET_SKIP = new Set(['emergency', 'medical', 'risk', 'distress']);
    /* Pays d’une conversation, d’une question ou d’un écran : celui du spot, le pays, ou celui d’une région d’un seul pays. */
    function countryOfPlace(o) {
      if (!o) return null;
      const s = o.spot && spotOf(o.spot);
      if (s) return s.country;
      if (o.country && idx.countries.includes(o.country)) return o.country;
      if (o.place && o.place.ids) { const cs = [...new Set(o.place.ids.map(id => (spotOf(id) || {}).country).filter(Boolean))]; if (cs.length === 1) return cs[0]; }
      return null;
    }
    /* Pays pour les secours, quand le message n’en nomme pas : l’écran (fiche ou page d’un pays), puis le voyage ouvert,
       puis la conversation, dans cet ordre. D’où il vient est gardé, pour le dire. */
    function sosTarget() {
      const scr = screen(), s = scr.spot && spotOf(scr.spot);
      if (s) return { country: s.country, from: 'screen' };
      if (scr.country && idx.countries.includes(scr.country)) return { country: scr.country, from: 'screen' };
      const t = tripCountry(scr);
      if (t) return { country: t, from: 'trip' };
      const c = countryOfPlace(ctx);
      return c ? { country: c, from: 'ctx' } : null;
    }
    /* Numéro appelable d’une ligne de secours (« Secours en mer : 196 (ou VHF 16) », « Secours en mer : NSRI 087 094 9774 ») :
       les chiffres après les deux-points, jamais un canal VHF. */
    function telOf(line) {
      /* v19 : un indicatif entre parenthèses (« (02) 8527-3877 ») fait partie du numéro ; « (ou VHF 16) » non. */
      const rest = String(line || '').split(':').slice(1).join(':').replace(/\(([^)]*)\)/g, (m, x) => (/^\s*\d[\d\s]*$/.test(x) ? x : ' ')).replace(/\bVHF\s*\d+/gi, ' ');
      const m = /\+?\d[\d\s.-]{1,16}\d/.exec(rest);
      return m ? m[0].replace(/[^\d+]/g, '') : null;
    }
    /* Le numéro tel qu’il est écrit dans les données (« +351 214 401 919 »), pour le libellé ; les chiffres seuls vont au lien tel:. */
    function telShown(line) {
      const rest = String(line || '').split(':').slice(1).join(':').replace(/\(([^)]*)\)/g, (m, x) => (/^\s*\d[\d\s]*$/.test(x) ? '(' + x.trim() + ')' : ' ')).replace(/\bVHF\s*\d+/gi, ' ');
      const m = /(\(\d+\)\s*)?\+?\d[\d\s.-]{1,16}\d/.exec(rest);
      return m ? m[0].trim().replace(/\s+/g, ' ') : null;
    }
    function safetyLead(ans, r) {
      const q = r && r.q ? r.q : null, said = q && q.unknownSos ? { unknown: q.unknownSos } : sosSaid(curU);
      const c = countryOfPlace(q) || (said ? said.country || null : (sosTarget() || {}).country || null);
      const e = c && env.emergency ? env.emergency(c) : null;
      ans.text = ans.text || []; ans.actions = ans.actions || [];
      let line, call = null;
      if (e && e.call) { line = say('Si quelqu’un est en difficulté en ce moment, appelle les secours ({0} : *{1}*).', countryName(c), e.call); call = { label: txt('Appeler le {0}', e.call), do: 'call', tel: String(e.call).replace(/[^\d+]/g, '') }; }
      else if (c && e) line = say('Si quelqu’un est en difficulté en ce moment, préviens les sauveteurs ou appelle les secours.') + ' ' + say('*{0}* : je n’ai pas de numéro d’urgence vérifié.', countryName(c));
      else { line = say('Si quelqu’un est en difficulté en ce moment, appelle les secours.') + ' ' + say('Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.'); call = { label: txt('Appeler le {0}', '112'), do: 'call', tel: '112' }; }
      ans.text.unshift(line);
      if (call && !ans.actions.some(a => a.do === 'call' && a.tel === call.tel)) ans.actions.unshift(call);
      ans.net = true;
    }
    /* La fiche « Urgence » de l’en-tête : la consigne publiée, puis les numéros du pays connu (écran, voyage, conversation, en le
       disant), ou le 112 avec le choix du pays. choice : un pays choisi dans la fiche. */
    function sosCard(choice) {
      const t = choice && idx.countries.includes(choice) ? { country: choice, from: 'choice' } : sosTarget();
      const out = { text: [say('Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.')], facts: [], after: [], actions: [],
        country: t ? t.country : null, from: t ? t.from : null,
        countries: idx.countries.map(c => ({ id: c, label: countryName(c) })).sort((a, b) => a.label.localeCompare(b.label, lang())) };
      if (t) {
        const e = env.emergency ? env.emergency(t.country) : null;
        emergencyLines(t.country, out);
        const from = { screen: 'Pays pris sur l’écran affiché.', trip: 'Pays pris dans ton voyage en cours.', ctx: 'Pays pris dans notre conversation.' }[t.from];
        if (from) out.after.unshift(say(from) + ' ' + say('Si tu es ailleurs, choisis le pays plus bas.'));
        /* Les autres numéros sourcés (secours en mer, ambulance, police) : un bouton chacun, quand ils s’appellent. */
        if (e && e.call) for (const raw of [e.sea].concat(e.more || [])) {
          const tel = raw && !/^Rep[èe]re/.test(raw) ? telOf(raw) : null;
          if (tel && !out.actions.some(a => a.tel === tel)) out.actions.push({ label: txt('Appeler le {0} ({1})', telShown(raw) || tel, low(String(tr(raw)).split(/\s*:\s*/)[0])), do: 'call', tel, secondary: true });
        }
        /* v19 : une ligne qui redit un bouton d’appel (« Police : 191 » sous « Appeler le 191 (police) ») est retirée ; le canal
           radio du secours en mer (« ou VHF 16 »), qu’aucun bouton ne donne, reste écrit. */
        if (e && e.call) {
          const kept = [];
          for (const raw of [e.sea].concat(e.more || [])) {
            if (!raw || /^Rep[èe]re/.test(raw)) continue;
            const fact = out.facts.find(f => f.v === tr(raw));
            const tel = telOf(raw), vhf = /\bVHF\s*\d+/i.exec(raw);
            if (tel && out.actions.some(a => a.tel === tel)) { if (vhf) kept.push({ k: '', v: txt('{0}, par radio : {1}', String(tr(raw)).split(/\s*:\s*/)[0], vhf[0]) }); }
            else if (fact) kept.push(fact);
          }
          out.facts = kept;
        }
      } else {
        out.text.push(say('Je ne sais pas dans quel pays tu es. Le 112 est le numéro commun de l’Union européenne.'));
        out.text.push(say('Dis-moi le pays : choisis-le plus bas pour avoir son numéro.'));
        out.actions.push({ label: txt('Appeler le {0}', '112'), do: 'call', tel: '112' });
      }
      return out;
    }
    /* Deux fois la même réponse de suite : Poulpy le dit, plutôt que de se répéter comme si de rien n’était. */
    /* Jamais « ma réponse ne change pas » devant une urgence, une détresse, un non-nageur ou une humeur : la même chaleur à chaque fois. */
    const NO_SAME = new Set(['who', 'progress', 'emergency', 'medical', 'risk', 'distress', 'care', 'sad', 'lonely', 'bored']);
    const signature = ans => [ans.intent, (ans.text || []).join('|'), (ans.cards || []).map(c => c.id).join(','), (ans.facts || []).map(f => f.v).join('|')].join('#');
    /* v19, repli prudent : ce qu’une réponse ordinaire ne doit jamais être devant un signal du corps, de la santé, d’une personne
       en difficulté, de la mort, de l’adieu ou du danger, sans sujet de voyage clair : des cartes de spots, « bonne idée », une
       explication de houle ou de marée, « je n’ai pas la réponse ». Les réponses de sécurité, de santé, l’aide sur l’app, les
       repères de sécurité (baïnes, courants, drapeaux) et les politesses gardent leur réponse. */
    const PRUDENT_REPLACE = new Set(['where', 'when', 'conditions', 'tides', 'budget', 'trip', 'unknown', 'spot', 'country', 'compare', 'fauna',
      'forecast', 'rain', 'rainyday', 'wind', 'warmest', 'visit', 'view', 'van', 'camp', 'journey', 'transport', 'coast', 'period', 'animalwhen', 'tidetime', 'tidebest', 'gearflight', 'culture', 'practical']);
    const PRUDENT_TOPICS = new Set(['tide', 'swell', 'wind', 'forecast', 'breaks', 'takeoff', 'duckdive', 'board', 'eco', 'gauge', 'sources', 'priority', 'tour', 'apropos', 'recherche', 'planete', 'jouer', 'style']);
    function prudentCase(r) {
      const u = curU;
      if (!u || !u.prudent || u.travel || r.small || r.run || r.done || r.outside) return false;
      /* Une reprise dans une conversation de voyage (« et le plus dangereux ? », « et pour lui ? ») garde son sujet. */
      if ((u.follow || u.deictic) && (ctx.spot || ctx.country || ctx.place || ctx.group || ctx.world)) return false;
      if (r.topic) return r.intent !== 'help' && PRUDENT_TOPICS.has(r.topic.id);
      if (r.unknown) return true;
      const q = r.q;
      if (!q) return false;
      return PRUDENT_REPLACE.has(q.intent === 'sujet' ? q.sujet : q.intent);
    }
    /* v19 : une urgence dite en toutes lettres (quelqu’un qui coule, se noie, a disparu, est blessé, saigne, ne bouge plus, ne
       respire plus) prend la voie urgence directe : l’ouverture prudente (« je ne suis pas sûr de bien comprendre ») est réservée
       aux messages ambigus. */
    const EXPLICIT_DANGER = new Set(['noyade', 'sous_eau', 'inerte', 'inerte2', 'sang', 'plaie', 'crie', 'perdu', 'bateau', 'bateau_retourne', 'emporte',
      'detresse_eau', 'attaque', 'trop_loin', 'pousse_au_large', 'perdu_de_vue']);
    const DARK_PRUDENT = new Set(['mort', 'adieu', 'automutilation', 'coupure', 'lettres', 'lettres_adieu', 'se_faire_du_mal', 'se_laisser', 'sans_retour', 'dire_adieu', 'mourir', 'au_revoir_fin', 'mots_adieu']);
    const explicitOf = u => !!(u && ((u.famSig && u.famSig.explicit.length) || (u.danger || []).some(x => EXPLICIT_DANGER.has(x))));
    function prudentQ() {
      const u = curU;
      const q = explicitOf(u) ? { intent: 'emergency', urgent: true, n: u.n, raw: u.raw } : { intent: 'distress', prudent: true, n: u.n, raw: u.raw };
      /* v19, troisième passe : un repli ouvert par la mort, l’adieu ou l’automutilation. */
      if (q.prudent && u.famSig && u.famSig.prudent.some(k => DARK_PRUDENT.has(k))) q.dark = true;
      /* Le pays du message (« on est en Thaïlande »), sinon l’écran, le voyage ouvert, puis la conversation, en le disant. */
      const own = u.spots[0] ? { spot: u.spots[0] } : u.countries[0] ? { country: u.countries[0] } : u.places[0] ? { place: u.places[0] } : null;
      const c = own ? countryOfPlace(own) : null, said = sosSaid(u);
      if (c) q.country = c;
      /* v19, dernières corrections : une ville citée donne son pays ; un lieu inconnu, aucun (ni l’écran ni le voyage). */
      else if (said) { q.country = said.country || null; q.unknownSos = said.unknown || null; q.guessed = said.guessed || null; }
      else { const t = sosTarget(); if (t) { q.country = t.country; q.guessed = t.from; } }
      return q;
    }
    /* v19, dernières corrections : une réponse qui porte un signal de danger (filet, repli prudent, urgence, santé, détresse) ne finit
       jamais par « hors de mon océan », « je n’ai pas la réponse… essaie avec un spot » ni par des exemples de voyage : ces lignes sont
       retirées, et les suggestions de voyage deviennent les conseils de sécurité et les numéros d’urgence. */
    const DANGER_INTENTS = new Set(['emergency', 'medical', 'distress']);
    /* Suggestions de voyage : chercher, une saison, préparer un voyage, un budget, une comparaison. */
    const TRAVEL_CHIP = new Set(['where', 'when', 'trip', 'budget', 'compare', 'more', 'others']);
    function calmEnd(ans) {
      const strict = ans.prudent || (DANGER_INTENTS.has(ans.intent) && (ans.actions || []).some(a => a.do === 'call'));
      if (!(ans.net || strict)) return;
      if (ans.tail && ans.tail.length) {
        const cut = new Set(ans.tail);
        ans.text = (ans.text || []).filter(t => !cut.has(t));
        ans.text.push(say('Je n’ai pas la réponse à ça dans mes fiches.'));
        ans.tail = null;
      }
      /* Les exemples de voyage de départ (« Où partir en décembre ? », « Un spot pour débuter », « Préparer un voyage ») partent quand
         ils sont toutes les suggestions ; sous une urgence, une santé, une détresse ou le repli prudent avec un bouton d’appel, toute
         suggestion de voyage part. Une réponse avec des cartes (une vraie recherche) garde les siennes. */
      const now = today().getMonth(), generic = new Set([chip('Où partir {0} ?', { intent: 'where', month: now }, inMonth(now)), chip('Un spot pour débuter', { intent: 'where', level: 'debutant' }), chip('Préparer un voyage', { intent: 'trip' })].map(c => c.label));
      const all = ans.chips || [], onlyGeneric = all.length && all.every(c => c && generic.has(c.label));
      if ((ans.cards || []).length || (!strict && !onlyGeneric)) return;
      const chips = all.filter(c => !(c && (generic.has(c.label) || (strict && c.act && TRAVEL_CHIP.has(c.act.intent)))));
      if (chips.length === all.length) return;
      for (const c of [chip('Conseils de sécurité', { intent: 'learn', topic: 'safety' }), chip('Numéros d’urgence', { intent: 'emergency' })]) if (chips.length < 2 && !chips.some(x => x.label === c.label)) chips.push(c);
      ans.chips = chips;
    }
    function reply(text, opts) {
      let r = resolve(text, opts || {});
      if (!(opts && opts.act) && prudentCase(r)) r = { q: prudentQ() };
      const ans = answer(r), sig = signature(ans);
      if ((r.q || r.topic) && sig === ctx.lastSig && (ans.text || []).length && !NO_SAME.has(ans.intent)) ans.text.unshift(say(vary('same', ['Je te redis la même chose.', 'Ma réponse ne change pas.'])));
      /* Filet de sécurité : un signal de danger, et la réponse n’est pas déjà une urgence, une santé, une demande risquée ou une
         détresse. Une ligne douce passe en tête, avec le bouton d’appel, puis la réponse habituelle. */
      /* v19, quatrième passe : une question de prévention (« physalie c’est quoi ? », « how do i avoid box jellyfish? ») garde sa réponse,
         sans la ligne du filet. */
      if (!(opts && opts.act) && !NET_SKIP.has(ans.intent) && !(curU && curU.prevQ && AVOID_Q_RX.test(curU.n)) && dangerSignals(String((curU && curU.raw) || text || ''), idx.netNames, { travel: !!(curU && curU.travelAsk) }).length) safetyLead(ans, r);
      calmEnd(ans);
      remember(r, ans);
      ctx.lastSig = sig;
      return finish(ans);
    }
    return { reply, needs, greet, glance, sos: sosCard, reset: () => { ctx = fresh(); }, context: () => Object.assign({}, ctx), understand: t => understand(t, idx, today()), index: idx };
  }

  return { create, norm, dist, understand, buildIndex, findGeo, sentences, dangerSignals, distressWide, DANGER_LEX, SPORT_LABEL, LEVEL_LABEL, GROUPS, REGION_NAMES };
});
