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
    ['paddle', /\b(paddle\w*|stand ?up( paddle)?|sup|remo de pie)\b/],
    ['kayak', /\b(kayak\w*|kayac\w*|canoe\w*|piragua\w*)\b/],
    ['snorkeling', /\b(snorkel\w*|snorkl\w*|esnorquel\w*|esnorkel\w*|palmes masque (et )?tuba|masque (et )?tuba|pmt|randonnee palmee)\b/],
    ['plongee', /\b(plongee\w*|plonger|plongeur\w*|plongeuse\w*|scuba|diving|dive|dives|divers?|buceo|bucear|buzos?|submarinismo)\b/],
    ['baignade', /\b(baignade\w*|baigner|baigne|baignent|nager|nage|natation|swim\w*|bathing|nadar|banar\w*|nado)\b/],
    ['surf', /\b(surf|surfs|surfer|surfe|surfes|surfons|surfing|surfeurs?|surfeuses?|surfear|surfistas?|surfant|longboard|shortboard)\b/]
  ];
  const OTHER_ACT_RX = /\b(wing ?foil\w*|wing|foil|voile|voilier|sailing|sail|vela|peche|pecher|fishing|pesca|jet ?ski|apnee|freediving|apnea|rafting|canyoning|ski|snowboard)\b/;
  const LEVEL_RX = [
    ['debutant', /\b(debut\w*|novices?|baptemes?|premiers? cours|premiere lecon|try dives?|discover scuba|first (lesson|class)|bautismos?|bautizos?|primera clase|jamais (surfe|fait|pratique|plonge|essaye|kite)|premiere fois|apprendre|apprentissage|initiation|m initier|s initier|faciles?|tranquilles?|beginners?|first time|never (surfed|tried|done|dived)|learn\w*|easy|newbie|principiantes?|primera vez|aprender|nunca he|facil(es)?|iniciacion|novatos?)\b/],
    ['intermediaire', /\b(intermediaires?|niveau moyen|intermediate|intermedios?|nivel medio)\b/],
    ['expert', /\b(experts?|confirmes?|avances?|experimentes?|advanced|experienced|expertos?|avanzados?|experimentados?|grosses? vagues?|big waves?|olas grandes)\b/]
  ];
  const FAMILY_RX = /\b(enfants?|famil\w*|kids?|child\w*|toddlers?|ninos?|ninas?|bebes?|babies|baby|(mon|mes|notre|nos|un|le|avec) (fils|gamins?|bambins?|ados?)|(ma|mes|notre|nos|une|la) filles?|(mes|nos) (petits|petites|filles)|(les|des|aux) (tout )?petits(?! (spots?|prix|budgets?|coins?|villages?|ports?|rouleaux|jours|creux|vagues?|niveaux?|surfeurs?|gabarits?|poissons?|bateaux?|restos?|hotels?|chemins?|sentiers?|recifs?|lagons?))|tout petits|en bas age|chateaux? de sable|sable (\w+ ){0,4}chateaux?|poussettes?|sand ?castles?|strollers?|castillos? de arena|cochecitos?|(my|our|a|the|with) (sons?|daughters?|boys?|girls?|little ones?)|(mi|mis|nuestro|nuestros|nuestra|nuestras|un|una) (hij[oa]s?|peques?|crios?)|([1-9]|1[0-3]) (ans|years? old|anos)(?! (de|d|of|que|qu)\b))\b/;
  /* « Depuis 2 ans », « for 3 years » : une durée de pratique, pas l’âge d’un enfant. */
  const SINCE_RX = /\b(depuis|pendant|ca fait|il y a|for|since|desde hace|hace|durante) (\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|a|one|two|three|four|five|dos|tres|cuatro|cinco) (ans|annees?|years?|anos)\b/g;
  const WARM_RX = /\b(eau (bien |tres )?chaude|chaud|chaude|tropical\w*|warm( water)?|agua (caliente|calida|templada)|calida|caliente|sans combi(naisons?|s)?|no wetsuit|sin neopreno|boardshort|en maillot)\b/;
  const CHEAP_RX = /\b(pas (trop )?chers?|peu chers?|bon marche|economiques?|petit budget|budget serre|moins chers?|cheap\w*|affordable|low budget|small budget|tight budget|on a budget|budget friendly|low cost|baratos?|economicos?|poco presupuesto|presupuesto (ajustado|pequeno|limitado|bajo))\b/;
  const DAYS_RX = /\b(\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|one|two|three|four|five|seven|eight|nine|ten|a|an|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince) (jours?|journees?|days?|dias?|semaines?|weeks?|semanas?|nuits?|nights?|noches?|mois|months?|meses)\b/;
  const WEEKEND_RX = /\b(week ?end|fin de semana|finde)\b/;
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
    /can ?t (see|find) (him|her|them)|(hasn ?t|didn ?t|not|never) (come|coming|came|surfaced) (back )?up|not breathing|can ?t breathe|unconscious|passed out/,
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
    /(courants?|baines?|vagues?) (m|l|les|nous|t) (emporte\w*|entraine\w*|aspire\w*|tire\w*)/,
    /(dragged|pulled|swept|carried|sucked|taken)( out| away| off)? (by|in|into|out by) (the |a )?(currents?|rips?|waves?|undertow)/,
    /caught in (a |the )?(rip|current|undertow)/,
    /(arrastrad|atrapad|llevad)[oa]s? (por|en) (la |una |las )?(corrientes?|olas?|resaca)/,
    /la corriente (me|le|la|lo|nos|te) (lleva|arrastra|llevo|arrastro)/
  ].map(r => r.source).join('|') + ')\\b');
  /* « Il n’arrive pas à revenir », « i cant get back », « no puedo volver » : un appel seulement au bord de l’eau. */
  const BACK_SOS_RX = /\b((arrive|arrivons|arrivent|arrives|peu[tx]|peuvent) (pas|plus) a (revenir|rentrer|regagner|sortir|remonter)|(can ?t|cannot|can not|couldn ?t) (get|swim|make it) back|no (puedo|puede|podemos|pueden) (volver|salir|regresar))\b/;
  const WATER_CTX_RX = /\b(eau|mer|bord|plage|rivage|large|courants?|baines?|vagues?|rouleaux?|surf\w*|nag\w*|baign\w*|plong\w*|kayak|paddle|planche|shore|beach|sea|water|currents?|rips?|waves?|board|swim\w*|orilla|playa|mar|agua|corrientes?|olas?|tabla|nadar)\b/;
  const HYPO_SOS_RX = /\b(si|if|en cas d|in case|when|quand|lorsqu|lorsque|cuando|que faire|what to do|que hacer)\b.{0,40}\b(pris\w*|coince\w*|emporte\w*|entraine\w*|aspire\w*|caught|dragged|pulled|swept|carried|atrapad\w*|arrastrad\w*|llevad\w*)\b|\b(peut|peux|peuvent|pourrait|pourrais|risque|risques|risquent|can|could|might|may|puede|pueden|podria|podrias)( on| tu| you| i| we| one| uno)? (etre |se faire |get |be |getting |ser |quedar )?(pris\w*|coince\w*|emporte\w*|entraine\w*|aspire\w*|caught|dragged|pulled|swept|carried|atrapad\w*|arrastrad\w*|llevad\w*)\b/;
  /* « Mes favoris ont disparu », « my trips are gone » : une question sur l’app, pas une personne disparue. */
  const LOST_ITEMS_RX = /\b(mes |les |mon |ma |tous mes |toutes mes |my |all my |the |mis |todos mis )?(favoris|favou?rites?|favoritos|voyages?|trips?|viajes|spots?|donnees|data|datos|carnets?|notes?|notas|photos?|fotos|messages?|mensajes|fiches?|app\w*|sessions?|tampons?|stamps?|badges?|xp|points|historique|history|compte|account|cuenta|profil|profile|perfil) (ont |a |sont |est |have |has |are |is |han |ha )?(tous |toutes |all )?(disparu\w*|disappeared|gone|vanished|desaparecid\w*)\b/g;
  /* Se noyer soi-même (« j’ai envie de me noyer », « drown myself ») : une détresse, pas un appel pour quelqu’un d’autre. */
  const SELF_DROWN_RX = /\b(me noyer|me laisser couler|drown myself|ahogarme|me (quiero |voy a )?ahogar)\b/g;
  /* « Aidez-moi », « j’ai besoin d’aide », « help! » : peut-être une urgence, peut-être une question sur l’app. */
  const HELP_ME_RX = /\b(aidez (moi|nous)|aide moi vite|(j ai |on a )?besoin d aide|a l aide|need help|help (me|us) (please|now|quick\w*|fast)|help now|necesito ayuda|necesitamos ayuda|ayudenme|ayuda (rapido|urgente|por favor))\b/;
  const HELP_WORD_RX = /^(help|aide|ayuda|a l aide|au secours)$/;
  /* Demandes risquées : seul, par tempête, de nuit, en profondeur. Elles reçoivent une mise en garde, jamais une liste de spots. */
  const WATER_VERB = /(plong\w*|apnee|nag\w*|baign\w*|surf\w*|ram\w*|pagay\w*|kayak\w*|paddle\w*|snorkel\w*|kite\w*|navigu\w*|dive|diving|dived|swim\w*|freediv\w*|bucear|buceo|buceando|nadar|nadando|surfear|remar)/.source;
  const ALONE_RX = new RegExp('\\b(' + WATER_VERB + [
    / (tout |toute |all |yo |completamente )?(seule?s?|alone|sol[oa]|by myself|on my own)/,
    /|(seule?|alone|sol[oa]) (en |a l |dans l |sous l |in the |en el |bajo el )(plongee|apnee|eau|mer|water|sea|agua|mar)/,
    /|(a l eau|en mer|sortir en mer|in the water|out at sea|al agua|en el agua|en el mar) (tout |toute |all )?(seule?|alone|sol[oa])/,
    /|sans (binome|assistance|surveillance|encadrement|moniteur|accompagnement)|without (a |any )?(buddy|guide|supervision|instructor|assistance)|unsupervised|no buddy/,
    /|sin (companero|asistencia|vigilancia|monitor|guia|nadie)|en solitaire|en solitario/
  ].map(r => r.source).join('') + ')\\b');
  /* « Je suis seul à Hossegor, je peux aller surfer ? » : seul n’importe où dans la phrase, avec un verbe d’eau et une demande. */
  const ALONE_ME_RX = /\b(je suis|j suis|suis|on est|je serai|je serais|i m|im|i am|i ll be|estoy|estare) (tout |toute |all |completamente )?(seule?s?|alone|on my own|by myself|sol[oa]s?)\b/;
  /* Plonger sans brevet : la règle de plongée, avec « je ne te le conseille pas » (un baptême, lui, se fait sans brevet). */
  const NOCERT_RX = /\b(sans (brevet|niveau|formation|certif\w*|diplome)|without (a |any )?(cert\w*|licen[cs]e|training|qualification)|sin (titulacion|certificacion|curso|licencia))\b/;
  const TRY_DIVE_RX = /\b(baptemes?|initiation|try dives?|discover scuba|bautismos?|bautizos?)\b/;
  /* Vent très fort pour le kite ou le windsurf (30 nœuds et plus) : refusé. */
  const KNOTS_RX = /\b([3-9]\d) ?(noeuds|nds|kts|knots|nudos)\b/;
  /* Plonger puis prendre l’avion : le délai se voit avec le centre de plongée, jamais un chiffre donné ici. */
  const FLY_RX = /\b(avions?|vols?|fly\w*|flights?|volar|vuelos?)\b/;
  const STORM_RX = /\b(tempetes?|storms?|stormy|tormentas?|ouragans?|cyclones?|hurricanes?|huracan(es)?|typhons?|typhoons?|tifon(es)?|ciclon(es)?|drapeau (rouge|noir)|flamme rouge|red flag|bandera roja|vigilance (orange|rouge)|alerte (orange|rouge|meteo|tempete|cyclonique)|avis de (tempete|coup de vent|grand frais)|gale warning|storm warning|aviso de temporal|alerta (roja|naranja|meteorologica)|orages?|orageux|thunderstorms?|lightning|foudre|eclairs|rayos|tsunamis?)\b/;
  const NIGHT_RX = /\b(de nuit|en pleine nuit|la nuit tombee|a la nuit tombee|(surf\w*|plong\w*|nag\w*|baign\w*|kayak\w*|paddle\w*|snorkel\w*|kite\w*) (la|en pleine|cette) nuit|at night|night ?(surf\w*|swim\w*|snorkel\w*|kayak\w*|paddl\w*|div\w*)|after dark|in the dark|de noche|por la noche|nocturn[oa]s?|dans le noir|(nag\w*|surf\w*|plong\w*|baign\w*|ram\w*|pagay\w*|kit\w*|sortir|aller|seule?s?) (\w+ ){0,2}la nuit)\b/;
  const APNEA_RX = /\b(apnee\w*|apneistes?|free ?div\w*|apnea|pesca submarina|chasse sous marine|spear ?fishing)\b/;
  const DEPTH_RX = /\b(\d{2,3}) ?(m|metres?|meters?|metros?|pieds|feet|ft)\b|\b(profond\w*|deep|deeper|depth|profund\w*)\b/;
  const GO_RX = /\b(je peux|peut on|on peut|puis je|j y vais|y aller|sortir|aller a l eau|me mettre a l eau|entrer dans l eau|ca passe|possible|can (i|we)|should (i|we)|is it (ok|okay|fine|safe|possible)|go (out|in)|get in|puedo|podemos|se puede|salir|entrar al agua|meterme)\b/;
  /* « Ce spot convient-il à un débutant, à des enfants ? » */
  const FIT_Q_RX = /\b(je peux|j peux|peut on|on peut|puis je|pourrai\w*|est ce (que|qu)|c est (pour|bien pour|bon pour|adapte|fait pour|ok pour|faisable|possible|jouable|accessible|comment pour)|adapte\w*|convien\w*|accessible|faisable|ca (va|passe|le fait|ira) pour|(bon|bien|ok) pour|can (i|we|you|my|a|an)|could (i|we)|is it (ok|okay|good|suitable|fine|safe|possible|doable)|is (this|that|it) for|suitable|(ok|okay|good|safe|fine) for|puedo|podemos|se puede|es (apto|apta|adecuad\w+|buen\w+|segur\w+|posible)|es para|apt[oa] para|sirve para|vale para|y aller|avec (mon|ma|mes|un|une|des|les|nos|notre)|with (my|a|the|our)|con (mi|mis|un|una|los|las|nuestr\w+))\b/;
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
  const DISTRESS_RX = /\b(envie de (mourir|me tuer|en finir|disparaitre)|(veux|voudrais) (mourir|en finir|me tuer|me suicider|me faire du mal|disparaitre)|(vais|pense a) (en finir|me tuer|me suicider|me faire du mal)|suicid\w*|plus (envie|la force) de vivre|ne veux plus vivre|want to (die|kill myself|end it|end my life|disappear)|wanna die|kill myself|end my life|hurt(ing)? myself|self ?harm|(don ?t|do not) want to live|no reason to live|quiero (morir|morirme|matarme|acabar con todo|desaparecer)|me quiero (morir|matar)|quitarme la vida|no quiero (seguir viviendo|vivir)|hacerme dano|(veux|voudrais|vais|envie de|pense a) me noyer|me laisser couler|me jeter (du haut|d un pont|de la falaise|d une falaise|sous (un|une|le|la))|(a l eau|au large|en mer|dans la mer|dans l eau)\b.{0,25}\bne (pas|plus|jamais) (en )?revenir|plus rien n a de sens|(je veux|j ai envie de|envie de) tout arreter(?! (et|pour) (partir|aller|voyager|surfer|plonger|faire|vivre|bouger|changer))|a quoi bon (vivre|continuer)|marre de (la vie|vivre)|mettre fin a mes jours|(don ?t|do not) want to be (here|alive) (anymore|any more)|(don ?t|do not) want to (be alive|exist)|no point (in )?(living|going on)|drown myself|(harto|harta|cansad[oa]) de vivir|me quiero ahogar|quiero ahogarme|dejar de existir|no quiero existir)\b/;
  const NOT_DISTRESS_RX = /\b(mourir de (rire|chaud|froid|faim|soif|honte|peur|fatigue|plaisir)|die (of|from|for) (laughter|laughing|heat|boredom|a|an|the)|morir(me)? de (risa|calor|frio|hambre|sed|ganas|verguenza))\b/;
  /* « Je ne sais pas nager », « mes enfants ne savent pas nager », « faut-il savoir nager ? », « j’ai peur de l’eau ». */
  const NOSWIM_RX = /\b((ne )?(sai[st]|savent|savons|savez) (pas|plus|pas encore|pas bien|pas tres bien|pas trop) (bien )?nager|(?<!\by )(ne )?nage(nt)? (pas|plus|mal|tres mal|pas bien|pas tres bien|pas encore)|non nageu\w+|(mauvais|pietre|pas (un |une )?(bon|bonne|tres bon)) nageu\w+|can ?t (really )?swim|can ?not swim|unable to swim|(don ?t|doesn ?t|do not|does not|didn ?t|never) (know how to |learn\w* to )?swim|non swimmers?|not (a |an )?((strong|good|great|confident) )?swimmers?|(weak|poor|bad) swimmers?|no (se|sabe|saben|sabemos|sabes) nadar|no nad[ao] (bien|muy bien)|nada (mal|muy mal)|\w+ no (nada|nadan|nado)\b(?! mas)|nunca (aprendi\w*) a nadar)\b/;
  const MUST_SWIM_RX = /\b(savoir nager|sait on nager|know how to swim|need to (be able to )?swim|have to (be able to )?swim|able to swim|must (i|you|we|one) swim|good swimmer|strong swimmer|saber nadar|hay que nadar)\b/;
  const FEAR_RX = /\b((tres |trop |un peu |super )?peur (de l eau|de la mer|de l ocean|de nager|de plonger|de me noyer|des vagues|du large|de la profondeur|des profondeurs)|phobie (de l eau|de la mer)|(trouille|frousse|flippe|angoisse) (de l eau|des vagues|de la mer|du large|de nager|de plonger|de l ocean)|aquaphob\w*|panique\w* (dans|sous) l eau|(scared|afraid|terrified|frightened|fear|nervous) of (the )?(water|sea|ocean|deep( water)?|waves|drowning|swimming|diving)|miedo (al|del|a el|a la|a las|de la|de las) (agua|mar|oceano|profundidad|olas)|miedo a (nadar|bucear|ahogarme)|me (da|dan) (mucho |un poco de )?(miedo|panico) (el agua|el mar|nadar|bucear|las olas)|me asusta (el agua|el mar))\b/;
  const FLOAT_RX = /\b(brassards?|gilets?( de sauvetage)?|bouees?|ceintures? de natation|aides? a la flottabilite|armbands?|floaties|water wings|life ?jackets?|life ?vests?|puddle jumpers?|swim (vests?|rings?)|manguitos?|chalecos?( salvavidas)?|flotadores?)\b/;
  /* Alcool avant d’aller à l’eau : une demande risquée. */
  const ALCOHOL_RX = /\b(ivres?|bourre\w*|saoule?s?|pompette|trop bu|bien bu|(ai|a|avons|ont|as|ayant|avoir) (trop |bien |un peu )?bu (quelques|des|plusieurs|deux|trois|quatre|\d+|un|une|pas mal|de l alcool|trop|ce soir)|apres (quelques|des|deux|trois|\d+|plusieurs) (bieres?|verres?)|sous alcool|drunk|tipsy|hammered|wasted|been drinking|(had|after) (a few|some|too many|a couple of|two|three|\d+) (beers?|drinks?)|borrach\w+|he bebido|hemos bebido|bebid[oa]s?|despues de (unas|varias|dos|tres) (cervezas|copas))\b/;
  /* Drogues avant d’aller à l’eau : une demande risquée, comme l’alcool. */
  const DRUG_RX = /\b(joints?|petards?|cannabis|beuh|drogu\w*|defonce\w*|stoned|weed|(i|we|i ve|we ve|just|have|had|after) smoked|(i m|im|i am|we re|we are|were|got|getting|feeling|feel) (so |really |a bit |kinda |pretty )?high|porros?|fumad[oa]s?|drogad[oa]s?|(ai|a|avons|ont|as|avoir|apres avoir) fume|fume un|fumer un)\b/;
  const IN_WATER_RX = /\b(a l eau|dans l eau|me baigner|in the water|al agua|en el agua|meterme)\b/;
  /* Soleil : coup de soleil (santé), prévention et crème solaire (repère publié). */
  const SUN_RX = /\b((plaques?|rougeurs?|cloques?) .{0,20}soleil|cram\w* .{0,10}soleil|brule\w* par le soleil|red (skin|patches) .{0,15}sun|coups? de soleil|sun ?burn\w*|(quemad\w+|quemo) (con|por|del|al) (el )?sol|quemaduras? (solar(es)?|del? sol)|insolations?|sunstroke|heat ?stroke|insolacion(es)?|coups? de chaleur|golpes? de calor)\b/;
  const PREVENT_RX = /\b(pas (cramer|bruler|rougir|prendre de coup)|evite\w*|prevenir|previen\w*|protege\w*|protection|pas (attraper|prendre)|sans (attraper|prendre)|avoid\w*|prevent\w*|protect\w*|evit\w+|proteger\w*|protecci\w+)\b/;
  const SUNSCREEN_RX = /\b(protections? solaires?|anti ?uv|cremes? solaires?|ecrans? (solaires?|total|totaux)|sunscreens?|sun ?blocks?|sun ?creams?|sun lotion|cremas? solar(es)?|protector(es)? solar(es)?|bloqueador(es)?( solar(es)?)?|indice (de protection|uv)|spf|fps|reef ?safe)\b/;
  /* Santé : précisions pour adapter la consigne (sans jamais donner de soin). */
  const SWALLOW_RX = /\b(bu(e)? la tasse|boit la tasse|avale\w* (de l eau|la tasse|beaucoup d eau)|swallow\w* (some |a lot of |too much |lots of )?(sea ?|salt ?)?water|trag\w+ (mucha |un poco de )?agua)\b/;
  const DIVE_SYMPTOM_RX = /\b(fourmillement\w*|picotements?|engourdi\w*|articulations?|vertiges?|tingling|numb\w*|joint pain|joints? (hurt|ache)\w*|aching joints|dizz\w+|hormigueo\w*|entumec\w*|articulaciones|mareos?)\b/;
  /* Se sentir mal (« je me sens mal », « i feel awful », « me siento fatal ») : après une plongée, des symptômes à prendre au sérieux. */
  const FEEL_BAD_RX = /\b((me |se |te )?(ne )?(suis|(?<!\bc )est|es|va|vas|vais|sens|sent|sentons|sentez) (vraiment |un peu |tres |trop |pas )*(mal|bizarre|patraque|pas bien|pas tres bien)|malaises?|ma(l|ux) (de|a la) tete|nause\w*|essouffl\w*|douleurs?|vomi\w*|feel(ing|s)? (really |so |very |a bit |kinda |pretty )?(sick|unwell|bad|weird|ill|off|awful|terrible|dizzy|faint|horrible|nauseous|strange)|headaches?|short of breath|me siento (muy |un poco |tan )?(mal|fatal|raro|rara|mareado|mareada)|estoy (muy )?mal|dolor\w*|nauseas?|mareo\w*)\b/;
  /* Rhume, sinusite, otite : une question de santé avant d’aller à l’eau. */
  const ILL_RX = /\b(rhumes?|enrhum\w*|sinusites?|otites?|mal aux oreilles|(have|got|with|has) (a cold|the flu|flu)|congested|resfriad\w*|gripe|otitis)\b/;
  const AFTER_RX = /\b(apres|depuis|after|since|despues|desde|tras)\b/;
  /* Se sentir mal après l’eau (« après la baignade ») ou avec un mot du corps (« me picó una medusa ») : la santé, pas l’humeur « triste ». */
  const BODY_RX = /\b(medusas?|meduses?|jellyfish|piqu\w*|pico|picad\w*|stings?|stung|mordu\w*|bitten|tete|head|cabeza|ventre|stomach|estomago|barriga|oreilles?|ears?|oidos?|poitrine|chest|pecho|vomi\w*|fievre|fever|fiebre|respir\w*|breath\w*)\b/;
  const WATER_BODY_RX = /\b(plong\w*|dive|diving|dived|buce\w*|inmersion|baign\w*|nag\w*|swim\w*|nadar|nadando|nade|surf\w*|mer|eau|sea|water|agua|mar|oceans?|oceanos?|plage|beach|playa|medusas?|meduses?|jellyfish|piqu\w*|pico|picad\w*|stings?|stung|mordu\w*|bitten|tete|head|cabeza|ventre|stomach|estomago|barriga|oreilles?|ears?|oidos?|poitrine|chest|pecho|corps|body|cuerpo|soleil|sun|sol|vomi\w*|fievre|fever|fiebre)\b/;
  /* Plonger puis prendre l’avion : seulement quand les deux se suivent (« le même jour », « après », « avant mon vol »). */
  const FLY_WHEN_RX = /\b(apres|meme jour|lendemain|avant (de |le |mon |notre )?(prendre|reprendre|vol|depart)|et prendre|puis prendre|after|same day|next day|before (flying|my flight|the flight|we fly|i fly)|and fly|then fly|despues|mismo dia|antes de (volar|coger|tomar))\b/;
  const DIVE_WORD_RX = /\b(plong\w*|decompress\w*|descompresion|paliers?|narcose|profondeur|diving|dive|dived|scuba|buce\w+|inmersion)\b/;
  const FEVER_RX = /\b(fievre|fever|feverish|fiebre|malaises?|faint\w*|desmay\w+)\b/;
  const KID_RX = /\b(enfants?|fils|filles?|bebes?|gamins?|bambins?|kids?|child\w*|toddlers?|bab(y|ies)|sons?|daughters?|\d{1,2} ?yo|ninos?|ninas?|hij[oa]s?|peques?)\b/;
  /* Questions hors des fiches : Poulpy le dit, renvoie vers qui sait, puis propose ce qu’il sait faire. */
  const AGE_MIN_RX = /\b((a partir de|des|depuis|jusqu a) quel age|age (minimum|mini|minimal|requis|limite|conseille)|quel age (faut il|pour|minimum|il faut)|a quel age|what age|a que edad|edad para|assez (grand|grande|age|agee) pour|minimum age|age (limit|requirement|restriction)s?|how old (do|must|should|to|does|have)|too young|old enough|youngest age|edad (minima|minimo|requerida|limite|recomendada)|(a partir de|desde) que edad|que edad (hay que tener|se necesita|minima)|cuantos anos (hay que tener|se necesitan))\b/;
  const TOO_SMALL_RX = /\btrop (jeune|petit|petite|petits|petites) pour\b/;
  const PERSON_RX = /\b(je suis|j suis|il est|elle est|ils sont|elles sont|tu es|t es|mon fils|ma fille|mes enfants|mon enfant|mon petit|ma petite|enfants?|gamins?|bebes?)\b/;
  const AGE_NUM_RX = /\b\d{1,2} ?(ans|years? old|yo|yrs?|anos|mois|months?|meses)\b/;
  const BABY_RX = /\b(bebes?|nourrissons?|nouveaux? nes?|babies|baby|infants?|newborns?|recien nacid[oa]s?|lactantes?)\b/;
  const JOURNEY_RX = /\b(\d+ ?h(eures?)? (d |de )?(avion|vol)|long ?courriers?|(longs?|long) (vols?|trajets?)|en avion avec|avion avec|vols? avec (un|une|des|mon|ma|mes|\d)|decalage horaire|jet ?lag|long (haul )?flights?|flying with|fly with|(flights?|planes?) with (a |an |my |the |our |\d )?(bab\w+|kids?|child\w*|toddlers?|infants?)|vuelos? largos?|volar con|(avion|vuelo) con (un|una|ninos?|bebes?|mi|mis|\d))\b/;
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
  const WIND_WORD_RX = /\b(vents?|vente\w*|rafale\w*|levante|poniente|mistral|tramontane|alize\w*|thermiques?|offshore|onshore|side ?shore|winds?|windy|gust\w*|trade winds?|thermals?|vientos?|rachead\w*|rafagas?|alisios?|termic\w*|terral)\b/;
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
  const HELP_WORDS_RX = /^(aider|aides?|aidez|help|helping|ayud\w*|pourrais|pourriez|puedes|could|would|please|plait|merci|thanks|gracias|salut|bonjour|hello|poulpy|stp|svp|vite|quick)$/;
  const HELP_ASK_RX = /\b(tu (peux|pourrais|veux bien|sais) m aider|peux tu m aider|pourrais tu m aider|tu m aides|can you help( me)?|could you help( me)?|will you help me|me puedes ayudar|puedes ayudarme|me ayudas)\b/;
  /* « Je commence où ? » avec un sport à apprendre : le repère, puis des spots classés débutant. */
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
  const CALM_RX = /\b(sans (vagues?|houle|courant)|eaux? (calmes?|plates?|tranquilles?)|mer (calme|d huile|plate)|plages? (calmes?|tranquilles?|abritees?|protegees?)|calm (water|sea|beach\w*)|no waves|flat water|sheltered|sin olas|aguas? (tranquilas?|calmas?)|playas? (tranquilas?|calmas?)|mar en calma)\b/;
  const SEA_WORD_RX = /\b(mer|plages?|oceans?|bord de mer|littoral|sea|seaside|beach\w*|mar|playas?|oceanos?)\b/;
  const LAKE_WORD_RX = /\b(lacs?|lagunes?|rivieres?|eau douce|lakes?|rivers?|freshwater|lagos?|lagunas?|rios?|agua dulce)\b/;
  const WRECK_RX = /\b(epaves?|wrecks?|shipwrecks?|pecios?|naufragios?|barcos? hundidos?)\b/;
  const NOT_DIVE_RX = /\b(sans (plonger|plongee|bouteilles?|faire de (la )?plongee)|pas de plongee|without (scuba )?diving|no (scuba )?diving|not diving|sin (bucear|buceo|botella))\b/;
  const PARTY_RX = /\b(?:a|pour|famille de|familles de|on est|nous sommes|for|family of|party of|we are|para|familia de|somos) ([2-9]|deux|trois|quatre|cinq|six|two|three|four|five|six|dos|tres|cuatro|cinco|seis)(?: personnes?| adultes?| people| persons?| adults?| personas?| adultos?)?(?! (?:ans|annees?|km|m|metres?|h|heures?|euros?|jours?|semaines?|nuits?|mois|years?|days?|weeks?|nights?|months?|anos|dias|semanas|noches|meses|pieds|feet|degres|grados|spots?|etapes?))\b/;
  const OTHER_WORD_RX = /\b(au revoir|s il (te|vous) plait|svp|pardon|excuse\w*|sante|bonne nuit|bon appetit|je t aime|a bientot|goodbye|bye|please|sorry|excuse me|cheers|good night|i love you|see you|adios|por favor|perdon|salud|buenas noches|de nada|te quiero|hasta luego|oui|non|yes|no)\b/;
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
  const PLACE_ALIAS = [
    [/\b(hawaii|hawai)\b/, 'hawai'], [/\b(california)\b/, 'californie'], [/\b(florida)\b/, 'floride'],
    [/\b(canary islands?|canarias|islas canarias|iles canaries)\b/, 'canaries'], [/\b(red sea|mar rojo)\b/, 'mer_rouge'],
    [/\b(sardinia|cerdena)\b/, 'sardaigne'], [/\b(sicily|sicilia)\b/, 'sicile'], [/\b(cornwall|cornualles)\b/, 'cornouailles'],
    [/\b(scotland|escocia)\b/, 'ecosse'], [/\b(wales|gales)\b/, 'pays_de_galles'], [/\b(corsica|corcega)\b/, 'corse'],
    [/\b(balearics?|balearic islands?|islas baleares)\b/, 'baleares'], [/\b(andalusia|andalucia)\b/, 'andalousie'], [/\b(creta)\b/, 'crete'],
    [/\b(madeira)\b/, 'madere'], [/\b(new south wales)\b/, 'nouvelle_galles_du_sud'], [/\b(western australia)\b/, 'australie_occidentale'],
    [/\b(mallorca|majorca)\b/, 'majorque'], [/\b(galicia)\b/, 'galice'], [/\b(asturias)\b/, 'asturies'], [/\b(cantabria)\b/, 'cantabrie']
  ];
  /* Noms portés par plusieurs spots du catalogue, faits de mots courants : [nom normalisé, libellé] (le tiret bas tient lieu d’espace :
     un nom propre, pas un texte à traduire). */
  const SHARED_NAMES = [['blue_hole', 'Blue_Hole']].map(x => x.map(k => k.replace(/_/g, ' ')));
  const REGION_KEYS = new Set(PLACE_ALIAS.map(x => x[1].replace(/_/g, ' ')));
  /* Régions dont le nom change d’une langue à l’autre (« Canaries », « Canary Islands », « Canarias ») : écrites ici pour
     être traduites comme les autres textes, puis affichées dans la langue de l’app (libellé d’un lieu, tr(label)). */
  const REGION_NAMES = ['Canaries', 'Majorque', 'Sardaigne', 'Sicile', 'Cornouailles', 'Écosse', 'Pays de Galles', 'Andalousie', 'Crète', 'Madère', 'Açores', 'Nouvelle-Galles du Sud', 'Galice', 'Asturies', 'Cantabrie', 'Floride', 'Bornéo'];
  /* Autres noms d’un spot (identifiant du catalogue). Le tiret bas tient lieu d’espace : ce ne sont pas des textes à traduire. */
  const SPOT_ALIAS = { jbay: ['j_bay', 'jeffreys', 'jeffreys_bay', 'jeffrey_s_bay'], teahupoo: ['teahupo', 'chopes'], pipeline: ['banzai', 'pipe'], puerto: ['escondido', 'puerto_escondido', 'zicatela'],
    lapalmyre: ['royan', 'pontaillac'], capferret: ['ferret', 'cap_ferret'], lafitenia: ['saint_jean_de_luz', 'st_jean_de_luz'], guethary: ['parlementia'], anchorpoint: ['taghazout'], latranche: ['la_tranche'], latorche: ['torche'], lemorne: ['le_morne'],
    cloud9: ['siargao', 'cloud_nine'], skeletonbay: ['skeleton'], mavericks: ['maverick'], snapper: ['superbank'], mardelplata: ['mar_del'], puntadelobos: ['pichilemu'],
    puntaroca: ['la_libertad'], waikiki: ['honolulu'], brothers: ['brothers_islands', 'brother_islands', 'iles_brothers', 'islas_brothers'], floripa: ['florianopolis', 'floripa'], supertubos: ['peniche'], biarritz: ['biarritz', 'cote_des_basques'], uluwatu: ['ulu'] };

  /* Mots courants : jamais pris pour un nom de spot, ni rapprochés d’un nom par tolérance aux fautes. */
  const COMMON = new Set((/plage|plages|beach|beaches|playa|playas|praia|point|pointe|punta|ponta|baie|bahia|port|porto|puerto|cap|cape|cabo|ile|iles|island|islands|isla|islas|lac|lake|lago|reef|recif|grande|grand|petit|petite|saint|sainte|santa|santo|san|nord|sud|est|ouest|north|south|east|west|main|blue|bleu|bleue|blanc|blanche|white|black|noire|noir|rouge|rocks|rock|roche|rocher|rochers|national|parc|park|parque|reserve|marine|marin|cote|coast|costa|mer|sea|ocean|oceano|monde|world|vieux|vieille|pass|passe|right|left|droite|gauche|hole|trou|wreck|epave|cave|grotte|lagoon|lagon|laguna|village|ville|city|kite|surf|diving|dive|paradise|sunset|sunrise|secret|public|publique|river|riviere|rio|mont|mount|monte|lighthouse|phare|pier|jetee|harbour|harbor|centre|center|centro|club|house|home|garden|jardin|paradis|pirate|pirates|coral|corail|shark|sharks|turtle|tortue|dolphin|whale|manta|first|second|third|bonne|bonnes|vague|vagues|waves|wave|olas|spot|spots|pays|country|partir|aller|voyage|voyages|trip|trips|viaje|viajes|quand|comment|pourquoi|where|when|which|donde|cuando|quel|quelle|quels|quelles|avec|pour|dans|sans|sous|chez|entre|vers|plus|moins|tres|trop|bien|aussi|alors|apres|avant|pendant|depuis|encore|toujours|jamais|merci|bonjour|salut|hello|thanks|hola|gracias|please|faire|fait|faut|peux|peut|veux|veut|dois|sais|suis|sont|avoir|etre|have|what|that|this|with|from|your|about|there|their|would|could|should|para|como|esta|este|estos|pero|porque|tengo|tiene|quiero|puedo|meteo|weather|tiempo|saison|season|temporada|niveau|level|nivel|danger|dangers|safety|securite|seguridad|conditions|condiciones|matin|soir|jour|jours|semaine|semaines|mois|annee|week|weeks|month|months|year|dias|semana|semanas|meses|budget|prix|price|precio|eau|water|agua|vent|wind|viento|houle|swell|maree|marees|tide|tides|marea|froid|froide|chaud|chaude|cold|warm|fria|caliente|famille|family|familia|enfant|enfants|kids|ninos|debutant|debutants|debutante|beginner|beginners|principiante|expert|experts|facile|facil|easy|idee|idees|ideas|conseil|conseils|advice|tips|autre|autres|other|otros|meilleur|meilleure|meilleurs|meilleures|best|better|mejor|mejores|super|genial|great|cool|nice|parfait|perfect|vraiment|really|juste|just|solo|seulement|only|petits|petites|grands|grandes|small|large|little|pequeno|sable|sand|arena|soleil|sunny|playa|tropical|local|locale|locals|maison|hotel|camping|hostel|route|road|avion|plane|train|vol|flight|vuelo|ete|hiver|printemps|automne|summer|winter|spring|autumn|verano|invierno|primavera|otono|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|planche|board|tabla|combinaison|wetsuit|traje|materiel|gear|equipo|plongee|baignade|paddle|kayak|snorkeling|kitesurf|windsurf|bodyboard|poulpy|buddy|nager|surfer|voir|visiter|visit|visitar|manger|dormir|sleep|eat|comer|culture|cultura|monnaie|currency|moneda|urgence|urgences|emergency|emergencia|secours|rescue|numero|number|faune|animaux|animals|animales|poisson|poissons|fish|peces|tortues|dauphins|requins|baleines|turtles|dolphins|whales|ensuite|there|here|aqui|alla|maintenant|aujourd|today|ahora|demain|tomorrow|manana|prochain|prochaine|next|proximo|dernier|derniere|last|ultimo|cherche|looking|busco|trouve|find|montre|show|donne|give|dime|parle|tell|about|sobre|chose|thing|cosa|quelque|quelques|some|algun|alguna|algunos|temps|time|hora|heure|heures|hours|horas|court|long|longue|corto|largo|depart|departs|sejour|sejours|vacances|holiday|holidays|vacation|vacaciones/).source.split('|')
    /* Mots courants ou prénoms qui restent d’un nom de spot (« Sainte-Anne », « The Peak », « Cable Beach ») : le nom entier seul désigne le spot. */
    .concat(/paris|anne|anchor|barbe|barra|baths|blanca|blanco|bonita|bonito|bord|break|cable|canoe|case|casino|cathedrale|chalets|champagne|cloud|coco|come|corner|croix|cruz|crystal|desert|diamant|dunes|epaves|forte|garde|goat|gold|golden|john|juan|killers|lances|limon|locos|lookout|louis|madre|magnetic|malo|maria|marie|martin|mole|morte|norte|padre|paloma|pasta|peak|pigeon|pins|piste|plata|pollo|rainbow|raies|restaurants|roca|rosa|rosario|sail|sandy|sauvage|scramble|seal|segunda|sentier|short|sillon|steps|terre|town|tunnels|verte|vela|agnes|andres|marcos|sebastian|francois|marguerite|magdalena|teresa|giulia|isabela|carola|aurora|barbara|douglas|oswald|catalina|brothers|boulders|surfers|jellyfish|shipwreck|stingray|grotto|freshwater|colegio|flamenco|souffleur|conche|concha|cochons|creole|palmas|palmar|perdiz|piramides|ventana|orientale|hood|inch|moule|mafia|sal|bol|rata|ilha|keys|anse|apoyo|hermosa|linda|lindo|bonne|beau|belle|belles|jolie|pretty|beautiful|nice|lovely|hermoso|bonitas|bonitos|tranquila|tranquilo|calme|quiet|marche|marcher|marchent|fonctionne|fonctionner|cherche|chercher|trouver|montrer|regarder|penser|manger|rester|passer|plonger|voyager|decouvrir|visiter|profiter/.source.split('|')));

  const ARTICLE = /^(la|le|les|l|el|los|las|the|de|du|des|d|del|da|do|dos|di|of|a|al|en|sur|y|e|et|and)$/;

  /* Animaux cherchés (« où voir des tortues ? ») : mot de la question, puis motif cherché dans les noms d’espèces
     (français, normalisés) des zones de l’onglet Nature et dans le champ « fauna » des spots. */
  const ANIMAL_RX = [
    ['requin_baleine', /\b(requins? baleines?|whale sharks?|tiburon(es)? ballena)\b/, 'Requins-baleines'],
    ['manta', /\b(raies? mantas?|mantas?|manta rays?|mantarrayas?)\b/, 'Raies manta'],
    ['tortue', /\b(tortues?|turtles?|tortugas?)\b/, 'Tortues'],
    ['dauphin', /\b(dauphins?|dolphins?|delfin(es)?)\b/, 'Dauphins'],
    ['baleine', /\b(baleines?|whales?|ballenas?)\b/, 'Baleines'],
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
    ['where', /(^(ou|where|donde|adonde)\b)|\b(ou (partir|aller|surfer|plonger|nager|voyager|faire|pratiquer|trouver|debuter|apprendre|kiter|pagayer|se baigner|voir|observer|est ce)|quel(le)?s? (sont les )?(meilleurs? |bons? |beaux? )?(spots?|destinations?|plages?|endroits?|coins?|pays|iles?)|un (bon |beau |super |petit )?(spot|endroit|coin)|des (bons |beaux |super )?(spots|endroits|coins|idees)|destinations?|conseill\w*|recommand\w*|meilleurs? spots?|top spots?|where|which (spots?|beach\w*|places?|destinations?|countr\w*|islands?)|best (spots?|beach\w*|places?|destinations?)|good (spots?|places?)|a (good |nice |great )?(spot|place)|some (spots|ideas|places)|recommend\w*|find me|show me|donde|adonde|que (spots?|playas?|destinos?|lugares?|sitios?|pais\w*|islas?)|mejores (spots?|playas?|destinos?|lugares?|sitios?)|un (buen )?(lugar|sitio|destino|spot)|recomiend\w*|recomendar\w*|ensename|muestrame|montre moi|aide moi a choisir|choisir (un|mon) spot|help me (choose|pick|find)|ayudame a elegir)\b/, 3],
    ['where', /\b(spots?|combien de (spots|plages)|how many (spots|beaches)|cuant[oa]s (spots|playas)|idees?|propose\w*|suggest\w*|suggere\w*|je cherche|on cherche|envie d\w*|j aimerais|je voudrais|je veux|on veut|on aimerait|looking for|i want|we want|i d like|id like|algun\w*|busco|buscamos|quiero|queremos|me gustaria)\b/, 1],
    ['conditions', /\b(meteo|conditions?|previsions?|vagues? (aujourd ?hui|du jour|en ce moment|demain)|temps qu il fait|il fait (beau|chaud|froid)|temperatures?|eau (est )?(froide|bonne)|l eau est|weather|forecasts?|water temp\w*|how (warm|cold)|is the water|waves today|surf report|clima|pronostico|oleaje|temperatura\w*|agua (esta )?fria|como estan las olas|il fait combien|combien (il fait|de degres)|quel temps|how (hot|warm|cold) is it|what s the weather|cuantos grados|que tiempo hace)\b/, 3],
    ['conditions', /\b(ca marche|ca donne|ca rentre|is it (working|firing|pumping)|esta funcionando)\b/, 2],
    ['conditions', /\b(eau|water|agua|houle|vent|venteux|vagues?|froide?|swell|wind|windy|waves?|cold|olas?|viento|fria|frio|aujourd ?hui|today|hoy|demain|tomorrow|ce matin|this morning|esta manana|en ce moment|right now|ahora)\b/, 1],
    ['tides', /\b(marees?|coefficients?|coef|tides?|tidal|mareas?|pleamar|bajamar)\b/, 3],
    ['budget', /\b(budgets?|presupuestos?|prix|cout\w*|coute\w*|combien (ca )?coute|tarifs?|prices?|costs?|expensive|how much|precios?|cuanto cuesta|cuesta\w*|caro|chere?s?|logements?|hebergements?|ou dormir|dormir|accommodation|hostels?|where to stay|alojamientos?|donde dormir|la nuit|per night|por noche)\b/, 3],
    ['trip', /\b(voyages?|voyager|sejours?|itineraires?|road ?trips?|surf ?trips?|trips?|escapades?|travel\w*|journey|itinerar\w*|viajes?|viajar|escapadas?|etapes?|checklist)\b/, 3],
    ['trip', /\b(vacances|week ?end|organis\w*|planifi\w*|prepar\w*|holidays?|vacations?|planning|plan|vacaciones|planear|planificar|organizar)\b/, 1],
    ['practical', /\b(monnaies?|devises?|argent|prises?( electriques?)?|adaptateurs?|voltage|conduite|conduire|conduit|roule\w*|cote de la route|infos? pratiques?|pratiques?|formalites?|currency|money|plugs?|sockets?|adapters?|outlets?|driv\w*|which side|practical( info)?|monedas?|dinero|enchufes?|adaptador\w*|conducir|conducen|informacion practica|langues? parlees?|quelles? langues?|parle t on|on parle quoi|languages?|spoken|idiomas?|se habla|visas?|visados?|passeports?|passports?|pasaportes?|vaccin\w*|vacunas?)\b/, 3],
    ['culture', /\b(cultur\w*|coutumes?|traditions?|dire (bonjour|merci|salut)|comment (dit on|on dit|dire|saluer|remercier)|bonjour en|merci en|saluer|mots? (du pays|a connaitre|utiles?)|mots? (de|d|en|du) \w+ (a connaitre|utiles?|a savoir)|quelques mots|plats? (typiques?|locaux|local|du pays|a gouter)|quel plat|un plat|specialites?|manger|mange|mangent|on mange|gastronomie|cuisine locale|gouter|fetes?|festivals?|carnavals?|bon geste|a respecter|politesse|us et coutumes|how (do|can|would|should) (you|i|we|u|they) say|how to say|say (hello|thanks|thank you)|(useful|few|some) (words|phrases)|what do (people|ppl|they|locals) eat|hello in|thank you in|greet\w*|customs?|etiquette|food|dish\w*|eat|festivals?|celebrat\w*|como se dice|como (digo|decir)|decir (hola|gracias)|palabras? (utiles?|basicas?)|(se|que) comen?|hola en|gracias en|saludar|costumbres?|comidas?|platos? tipicos?|que comer|comer|gastronomia|fiestas?|tipicos?)\b/, 3],
    ['fauna', /\b(faune|animaux|animal|especes?|poissons?|tortues?|dauphins?|baleines?|raies?|mantas?|phoques?|otaries?|manchots?|coraux|corail|vie marine|biodiversite|wildlife|animals?|species|fish|turtles?|dolphins?|whales?|rays?|seals?|penguins?|corals?|marine life|sea life|fauna|animales|peces|pez|tortugas?|delfin(es)?|ballenas?|rayas?|focas?|vida marina|nature|naturaleza|requins? baleines?|whale sharks?)\b/, 3],
    ['fauna', /\b(requins?|sharks?|tiburon\w*|meduses?|jellyfish|medusas?|recifs?|reefs?|arrecifes?|observer|qu est ce qu on (voit|croise)|what can (i|we) see|que se ve)\b/, 1],
    ['gear', /\b(materiel|equipements?|3 2|4 3|5 4|combi(naisons?|s)?|neoprene|shorty|lycra|quelle planche|wetsuits?|gear|equipment|what to (bring|pack|wear)|packing|quoi (emporter|emmener|prendre|mettre)|dans (mon|le|ma) (sac|valise)|mon sac|ma valise|chaussons|palmes|leash|traje\w*|neopreno|equipo|que llevar|maleta|mochila|aletas|liste (de|du) (depart|materiel)|avant de partir|before (i go|leaving|going)|antes de (ir|salir)|(je dois|faut il|il faut|on doit|dois je) (emporter|prendre|mettre|emmener|apporter|prevoir)|emporter|emmener|apporter|prendre quoi|quoi prevoir|what (should|do|shall|must) (i|we) (bring|pack|wear|take)|what to take|things to (bring|pack)|que (llevo|llevamos|me llevo|debo llevar|hay que llevar|meto en la maleta|me pongo))\b/, 3],
    ['gear', /\b(planches?|boards?|tablas?|sac|valise)\b/, 1],
    ['compare', /\b(compar\w*|differences?|lequel|laquelle|versus|vs|which (is|one)|cual( es)? mejor|diferencias?)\b/, 3],
    ['progress', /\b(ma progression|mes xp|xp|mes points|my (level|progress|xp|points)|mi (progreso|nivel)|ou en est ma progression)\b/, 4],
    ['who', /\b(qui es tu|tu es qui|t es qui|t es quoi|vraie personne|personne reelle|real person|chat ?gpt|gpt|siri|alexa|persona real|tu es quoi|tu t appelles comment|comment (tu )?t appelles( tu)?|c est quoi ton (nom|prenom)|(un|une) (vraie? )?(humaine?|robot|machine|ia)|vraie? humaine?|(what s|what is|whats) your name|a real (person|human|octopus)|(a|an) (human|robot|machine|bot)|cual es tu nombre|(un|una) (humano|robot|maquina)( real| de verdad)?|c est quoi poulpy|qui est poulpy|tu fais quoi|que sais tu faire|tu sais faire quoi|a quoi tu sers|tu (peux|sais) faire quoi|que peux tu faire|comment tu (marches|fonctionnes)|presente toi|ton nom|es tu (un|une)|tu es (un|une) (robot|ia|humain|machine|programme|bot)|who are you|what are you|what can you do|what do you do|are you (a|an|human|real)|your name|quien eres|que eres|que puedes hacer|que sabes hacer|eres (un|una|humano|real)|tu nombre|como te llamas|comment tu t appelles)\b/, 3],
    ['learn', /\b(comment (debuter|commencer|apprendre|bien|progresser)|pour (debuter|commencer|apprendre|progresser)|conseils? pour|astuces?|technique|how (to|do i) (start|learn|begin|get better|improve)|tips? (for|to)|como (empezar|aprender|iniciar|mejorar)|consejos? para|trucos?)\b/, 2]
  ];
  const PRIORITY = ['emergency', 'medical', 'risk', 'fit', 'safety', 'compare', 'when', 'where', 'conditions', 'tides', 'budget', 'trip', 'practical', 'culture', 'fauna', 'gear', 'help', 'progress', 'spot', 'country', 'learn', 'who'];
  const SMALLTALK_RX = [
    /* v18 : blague, âge, goûts, humeur, rire, compliment. Ces politesses passent même avec un mot de météo (« aujourd’hui »). */
    ['joke', /\b(blagues?|histoires? droles?|fais moi rire|une vanne|jokes?|make me laugh|something funny|chistes?|hazme reir|algo gracioso)\b/],
    ['age', /\b(quel age (as tu|tu as|t as|a poulpy)|(tu as|t as) quel age|ton age|how old are (you|u)|your age|cuantos anos tienes|que edad tienes|tu edad)\b/],
    ['food', /\b((ton|tes|your|tu|tus) (plats?|repas|nourriture|foods?|dish|meals?|comidas?|platos?) (preferes?|favou?rites?|favorit[oa]s?)|favou?rite (food|dish|meal)|tu (aimes|preferes) manger quoi|qu est ce que tu (manges|aimes manger)|tu manges quoi|what do you (like to )?eat|que (comes|te gusta comer))\b/],
    ['prefer', /\b(tu preferes|preferes tu|ton (sport|spot|pays|ocean|endroit|coin) prefere|ta (plage|vague|mer|destination) preferee|do you prefer|which do you prefer|your favou?rite (sport|spot|country|ocean|beach|wave|place)|(que |cual )?prefieres|tu (deporte|spot|pais|playa|ola) (favorit[oa]|preferid[oa]))\b/],
    ['sad', /\b((je suis|j suis|chuis) (trop |tres |si |un peu |vraiment )?(triste|deprime\w*|malheureu\w+|pas bien|au bout du rouleau|degoute\w*)|ca (ne )?va pas( fort| bien| du tout)?$|j ai le (cafard|blues|moral a zero|seum)|coup de (blues|mou)|pas le moral|chagrin d amour|m a (quitte\w*|largue\w*)|i feel (so |very |really |a bit |kinda )?(sad|down|blue|low|depressed|bad|awful|terrible)|(i m|im|i am) (so |very |really |a bit )?(sad|depressed|heartbroken|feeling (sad|down|low|blue))|feeling (sad|down|low|blue)|(broke up with|dumped|left) me|estoy (muy |tan |un poco )?(triste|deprimid[oa]|mal|fatal)|me siento (muy |tan |un poco )?(triste|mal|deprimid[oa]|fatal)|me (ha dejado|dejo) mi)\b/],
    ['lonely', /\b(je me sens (tres |trop |si |un peu |vraiment )?seule?|(je suis|j suis) (tout |toute |trop |tres |si )?seule?( au monde)?$|personne (ne )?m aime|j ai pas d amis?|i feel (so |very |really )?(lonely|alone)|(i m|im|i am) (so |very |really )?lonely|me siento (muy |tan )?sol[oa]|estoy (muy |tan )?sol[oa]$)\b/],
    ['bored', /\b((je|j) m ennuie|m ennuie|je m emmerde|je sais pas quoi faire|(i m|im|i am) (so |very |really )?bored|so bored|bored|me aburro|estoy aburrid[oa]|que aburrimiento)\b/],
    ['laugh', /^(l+o+l+|mdr+|ptdr+|x+d+|h[aeiu]h[aeiu]\w*|hi(hi)+|ja(ja)+\w*|je(je)+\w*|lmao+|rofl|trop drole|so funny|que gracioso|que risa)( poulpy| lol| mdr| trop drole| tres drole| so funny| que risa| que gracioso)*$/],
    ['compliment', /\b((t es|tu es|vous etes|you are|you re|youre|ur|u r|eres|sos) (trop |tres |vraiment |super |so |really |very |muy |tan |un |une |a |an |el |la |le |the )*(forte?|geniale?|top|cool|sympa|gentil|gentille|drole|marrant|rigolo|mignon|adorable|incroyable|super|parfait|intelligent|malin|utile|meilleure?|amour|chef|boss|awesome|amazing|great|best|funny|cute|smart|clever|nice|kind|sweet|helpful|brilliant|lovely|simpatic[oa]|gracios[oa]|majo|maja|inteligente|increible|lind[oa]|mejor|crack|util|amable|divertid[oa]|maj[oa])|je t adore|je t aime( bien| beaucoup| trop)?|je te kiffe|(i )?love (you|u)|luv u|te quiero|te adoro|me caes (muy )?bien|well done|buen trabajo|chapeau|you rock)\b/],
    ['mood', /^(salut |bonjour |hello |hey |hola |coucou |hi )?(poulpy )?(ca va|comment vas tu|comment ca va|tu vas bien|la forme|how are you|how s it going|hows it going|whats up|what s up|que tal|como estas|todo bien|como andas)\b/],
    ['hello', /^(salut|slt|bonjour|bjr|bonsoir|bsr|coucou|hello|hi|hey|yo|hola|holi|buenas|buenos dias|buenas tardes|buenas noches|wesh|kikou|cc|re|good (morning|evening|afternoon))( poulpy| toi| there| tout le monde)?$/],
    ['thanks', /^(?!(ok|okay|oui|d accord|yes|si|vale) (merci|thanks|gracias)$)(ok |okay |oki |super |cool |top |genial |parfait |nickel |d accord |ah |oh |merci )*(merci|thanks?|thank you|thank u|thx|ty|tysm|gracias|mil gracias|muchas gracias|many thanks|cheers|top|genial|super|parfait|nickel|cool|great|awesome|perfect|nice|perfecto|estupendo|bien joue|trop bien|c est (top|super|parfait|genial|cool|gentil)|bravo|tu geres|good job)( merci| poulpy| beaucoup| bcp| bien| infiniment| a toi| a lot| so much| very much| a ton| mucho| muchas| c est (top|super|parfait|genial|cool|gentil)| pour (tout|l info|les infos|ton aide)| for (everything|the info|your help)| por (todo|la info|tu ayuda)| mec| l ami| amigo| buddy| mate)*$/],
    ['bye', /^(au revoir|a plus( tard)?|a bientot|bye( bye)?|goodbye|see you( later)?|ciao|tchao|adios|hasta (luego|pronto)|bonne (journee|soiree|nuit)|a demain|salut a plus)( poulpy)?$/],
    ['sorry', /\b(nul|naze|idiot|stupide|debile|inutile|useless|stupid|dumb|sucks|inutil|tonto|estupido|va te faire|ta gueule|ferme la|connard|abruti|merde|putain|fuck\w*|shit|bullshit|asshole|idiota|imbecil|mierda|joder|gilipollas|cabron|tu (ne )?comprends (rien|pas)|ca (ne )?marche pas|n importe quoi|you don ?t understand|no entiendes|not helpful|pas ce que j ai demande|mauvaise reponse|wrong answer)\b/],
    ['capabilities', /^(aide|help|ayuda|aide moi|help me|ayudame|que faire|\?+|menu|options?)$/]
  ];
  const STRONG_SMALL = new Set(['joke', 'age', 'food', 'prefer', 'sad', 'lonely', 'bored', 'laugh', 'compliment']);
  /* Humeurs : seules, elles reçoivent de l’empathie ; avec une vraie question, un mot d’humeur puis la réponse. */
  const MOOD_SMALL = new Set(['sad', 'lonely', 'bored']);

  const SUIT_TXT = { 'lycra': 'shorty ou lycra', 'lycra,3/2': 'shorty, lycra ou 3/2', '3/2': '3/2', '3/2,4/3': '3/2 ou 4/3 + chaussons', '4/3': '4/3 + chaussons', '5/4': '5/4 + chaussons/gants/cagoule' };
  const LEVEL_TXT = ['Peu favorable', 'Possible', 'Bon', 'Top'];
  const LEVEL_LABEL = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert', variable: 'Niveau à évaluer' };
  const SPORT_LABEL = { surf: 'Surf', bodyboard: 'Bodyboard', baignade: 'Baignade', paddle: 'Paddle', kayak: 'Kayak', snorkeling: 'Snorkeling', plongee: 'Plongée', kitesurf: 'Kitesurf', windsurf: 'Windsurf' };
  const WIND_ACTS = ['kitesurf', 'windsurf', 'wingfoil'];
  const FAMILIES = { surf: ['surf', 'bodyboard'], vent: ['kitesurf', 'windsurf'], sousleau: ['plongee', 'snorkeling'] };
  const FOLLOWABLE = new Set(['where', 'when', 'conditions', 'tides', 'safety', 'emergency', 'budget', 'trip', 'practical', 'culture', 'fauna', 'gear', 'spot', 'country', 'compare', 'fit', 'sujet']);
  const NEEDS_GEO = new Set(['when', 'conditions', 'tides', 'safety', 'emergency', 'budget', 'practical', 'culture', 'fauna', 'gear', 'spot', 'country', 'medical', 'fit']);
  /* Après une de ces réponses, un nouveau lieu avec un nouveau sport ouvre une recherche : ce n’est pas la suite. */
  const NOT_PORTABLE = new Set(['safety', 'emergency', 'medical', 'culture', 'practical', 'fauna', 'tides', 'spot', 'country', 'compare', 'fit', 'risk', 'sujet']);
  /* Sujets qui ne lisent que le lieu du message (jamais celui de la conversation), et intention gardée après chacun. */
  const SJ_MSG_GEO = new Set(['sun', 'gearflight', 'journey', 'insurance', 'agemin', 'baby', 'lessonprice', 'firstlesson', 'apnea', 'diff', 'climate', 'prep', 'social', 'flagother', 'period']);
  const SJ_AS = { alert: 'safety', supervised: 'safety', hazard: 'sujet', rain: 'sujet', cyclone: 'sujet', wind: 'conditions', level: 'fit', depth: 'spot', tidebest: 'tides', rental: 'spot', visit: 'spot', forecast: 'conditions', coast: 'when', school: 'spot', rainyday: 'where', supervisedList: 'where', tapwater: 'practical', transport: 'practical' };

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
    /* Clés d’un seul mot, pour la tolérance aux fautes. */
    const single = [];
    for (const k of countryKey.keys()) if (k.indexOf(' ') < 0 && k.length >= 6) single.push(k);
    for (const k of phrase.keys()) if (k.indexOf(' ') < 0 && k.length >= 6) single.push(k);
    /* Langues du lexique (« en grec », « in Greek », « en griego ») : le pays dont on connaît le bonjour et le merci. */
    const langKey = new Map();
    for (const [name, c] of Object.entries((env.lexique && env.lexique.langs) || {})) { const k = norm(name); if (k) langKey.set(k, c); }
    return { spots, byId, countries, countryKey, phrase, placeLabel, single, alias, langKey, multi };
  }

  /* Lieux nommés dans un texte normalisé, dans l’ordre où ils sont écrits. */
  function findGeo(n, idx, loose) {
    const out = { spots: [], places: [], countries: [], world: null, group: null, fuzzy: false };
    const hits = [];
    let s = ' ' + n + ' ';
    /* Efface ce qu’un motif reconnaît et rend sa position (-1 : rien). */
    const blank = re => { let at = -1; s = s.replace(re, (m, ...rest) => { if (at < 0) at = rest[rest.length - 2]; return ' '.repeat(m.length); }); return at; };
    const key = (k, at) => {
      const ids = [...idx.phrase.get(k)];
      if (ids.length === 1) hits.push({ kind: 'spot', v: ids[0], at });
      else hits.push({ kind: 'place', v: Object.assign({ key: k, ids, label: idx.placeLabel.get(k) || cap(k) }, idx.multi && idx.multi.has(k) ? { multi: true } : {}), at });
    };
    /* 1. Les noms du catalogue, du plus long au plus court (« Afrique du Sud » avant « Afrique »). */
    let tokens = [];
    const scan = () => { tokens = []; const re = /\S+/g; let m; while ((m = re.exec(s))) tokens.push({ t: m[0], at: m.index, used: false }); };
    scan();
    for (let i = 0; i < tokens.length; i++) {
      for (let L = Math.min(6, tokens.length - i); L >= 1; L--) {
        const k = tokens.slice(i, i + L).map(x => x.t).join(' ');
        if (L === 1 && (k.length < 3 || COMMON.has(k))) continue;
        const c = idx.countryKey.get(k);
        if (c) hits.push({ kind: 'country', v: c, at: tokens[i].at });
        else if (idx.phrase.has(k)) key(k, tokens[i].at);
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
    for (const [rx, id] of PLACE_ALIAS) { const k = id.replace(/_/g, ' '); if (idx.phrase.has(k)) { const at = blank(rx); if (at >= 0) key(k, at); } }
    scan();
    /* 3. Faute de frappe : un mot inconnu d’au moins 7 lettres, à une lettre près d’un nom (deux à partir de 9 lettres ;
       à partir de 8 quand la question demande un lieu et n’en nomme aucun : « quand partir à uluwatoo ? »). */
    for (const tok of tokens) {
      const t = tok.t;
      if (tok.used || t.length < 7 || COMMON.has(t) || /\d/.test(t) || isLexical(t)) continue;
      const max = t.length >= (loose ? 8 : 9) ? 2 : 1;
      let best = null, bestD = max + 1, tie = false;
      for (const k of idx.single) {
        if (k[0] !== t[0] || Math.abs(k.length - t.length) > max) continue;
        const d = dist(t, k, max);
        if (d < bestD) { best = k; bestD = d; tie = false; } else if (d === bestD && k !== best) tie = true;
      }
      if (!best || tie) continue;
      out.fuzzy = true; tok.used = true;
      const c = idx.countryKey.get(best);
      if (c) hits.push({ kind: 'country', v: c, at: tok.at }); else key(best, tok.at);
    }
    if (/\b(ou|o|or|vs|versus|contre)\b/.test(n) && hits.filter(h => h.kind === 'spot').length === 1) {
      for (const h of hits) { const id = h.kind === 'place' ? idx.alias.get(h.v.key) : null; if (id && h.v.ids.includes(id)) { h.kind = 'spot'; h.v = id; } }
    }
    hits.sort((x, y) => x.at - y.at);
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
  /* Mot du lexique (mois, activité, niveau…) : jamais rapproché d’un nom de lieu. */
  function isLexical(t) {
    if (MONTH_RX.some(r => r.test(t))) return true;
    if (ACT_RX.some(([, r]) => r.test(t)) || LEVEL_RX.some(([, r]) => r.test(t))) return true;
    return INTENT_RX.some(([, r]) => r.test(t));
  }

  /* ================= Comprendre un message ================= */
  function understand(text, idx, now) {
    let raw = String(text || '');
    /* « Merci ! Et en juillet ? », « thanks! what about Portugal? » : la politesse de tête ne mange pas la vraie question. */
    const lead = POLITE_LEAD_RX.exec(raw);
    if (lead && /[!.,;:]/.test(lead[0]) && norm(raw.slice(lead[0].length))) raw = raw.slice(lead[0].length);
    const n = norm(raw), tokens = n ? n.split(' ') : [];
    const u = { raw, n, tokens, intent: null, score: 0, small: null };
    /* Mois : nom exact, faute d’une lettre, saison, « maintenant », « le mois prochain », Noël. */
    u.month = null; u.months = null; u.now = false;
    tokens.forEach((t, i) => {
      if (u.month != null) return;
      let m = MONTH_RX.findIndex(r => r.test(t));
      if (m < 0 && t === 'may' && (i === 0 ? tokens.length <= 2 : /^(in|for|during|of|early|late|mid|and|to|from|or|next|this)$/.test(tokens[i - 1]))) m = 4;
      if (m < 0 && t.length >= 6) m = MONTH_WORDS.findIndex(list => list.some(w => w.length >= 6 && dist(t, w, 1) <= 1));
      if (m >= 0) u.month = m;
    });
    if (u.month == null) for (const [ms, rx] of SEASON_RX) if (rx.test(n)) { u.months = ms; u.month = ms[1]; break; }
    if (u.month == null && XMAS_RX.test(n)) u.month = 11;
    if (u.month == null && NEXT_MONTH_RX.test(n)) u.month = (now.getMonth() + 1) % 12;
    if (NOW_RX.test(n)) { u.now = true; if (u.month == null) u.month = now.getMonth(); }
    /* Activité : le premier sport nommé (les mots déjà pris sont effacés : « kite surf » n’est pas du surf). */
    let rest = ' ' + n + ' ';
    /* « Sans plonger » : la plongée est écartée, elle n’est pas le sport demandé. */
    u.notDive = NOT_DIVE_RX.test(n);
    if (u.notDive) rest = rest.replace(NOT_DIVE_RX, m => ' '.repeat(m.length));
    u.acts = [];
    for (const [id, rx] of ACT_RX) { const before = rest; rest = rest.replace(rx, m => ' '.repeat(m.length)); if (rest !== before) u.acts.push(id); }
    u.act = u.acts[0] || null;
    u.otherAct = !u.act && OTHER_ACT_RX.test(rest);
    u.level = null;
    const nl = n.replace(/\b(a|d|en) l avance\b/g, ' ');
    for (const [id, rx] of LEVEL_RX) if (rx.test(nl)) { u.level = id; break; }
    u.family = FAMILY_RX.test(n.replace(SINCE_RX, ' '));
    u.warm = WARM_RX.test(n);
    u.cheap = CHEAP_RX.test(n);
    u.days = null;
    const d = WEEKEND_RX.test(n) ? null : DAYS_RX.exec(n);
    if (d) {
      let k = /^\d+$/.test(d[1]) ? +d[1] : NUM_WORDS.findIndex(r => r.test(d[1])) + 1;
      if (!k) k = /quin/.test(d[1]) ? 15 : 1;
      u.days = k * (/^(semaine|week|semana)/.test(d[2]) ? 7 : /^(mois|month|mes)/.test(d[2]) ? 30 : 1);
    } else if (WEEKEND_RX.test(n)) u.days = 2;
    const money = /(\d[\d .,]{1,7})\s?(€|euros?|eur\b|\$|dollars?|usd\b)/i.exec(raw.replace(/\u00a0/g, ' '));
    u.amount = money ? Math.round(parseFloat(money[1].replace(/[ .,](?=\d{3})/g, '').replace(',', '.'))) || null : null;
    u.ord = null;
    ORD_RX.forEach((rx, i) => { if (u.ord == null && rx.test(n)) u.ord = i; });
    u.deictic = DEICTIC_RX.test(n);
    u.anywhere = ANYWHERE_RX.test(n);
    u.animal = null;
    for (const [pattern, rx, label] of ANIMAL_RX) if (rx.test(n)) { u.animal = { pattern, label }; break; }
    /* Lieux. */
    const g = findGeo(rest.trim(), idx);
    u.spots = g.spots; u.places = g.places; u.countries = g.countries; u.world = g.world; u.group = g.group; u.fuzzy = g.fuzzy;
    u.residue = g.residue;
    u.asks = /\b(quel|quelle|quels|quelles|combien|qui|pourquoi|what|whats|who|whos|whom|how (many|much|old|long|far|big)|why|cual|cuales|quien|cuanto|cuantos|por que)\b/.test(n);
    /* « What about July? », « ¿y qué tal en Asia? » : une reprise, pas une nouvelle question. */
    u.follow = FOLLOW_RX.test(n);
    if (u.follow) u.asks = u.asks && !/^(what about|how about|que tal|y que tal)\b/.test(n);
    u.hasGeo = !!(g.spots.length || g.places.length || g.countries.length || g.world || g.group);
    /* Lieu nommé mais inconnu : « à Zanzibar-les-Flots ». */
    u.unknownPlace = null;
    if (!u.hasGeo) {
      const m = /(?:^|[\s’'])(?:à|a|au|aux|en|in|at|near|vers|cerca de|près de)\s+((?:[A-ZÀ-Ý][\p{L}’'-]+)(?:[ -][A-ZÀ-Ý][\p{L}’'-]+){0,2})/u.exec(raw);
      const k = m ? norm(m[1]) : '';
      if (m && !isLexical(k) && !COMMON.has(k) && !XMAS_RX.test(k) && !NOW_RX.test(k) && !SEASON_RX.some(x => x[1].test(k)) && !NOT_A_PLACE_RX.test(k)) u.unknownPlace = m[1];
    }
    /* Intention. */
    const scores = {};
    for (const [id, rx, w] of INTENT_RX) if (rx.test(n)) scores[id] = (scores[id] || 0) + w;
    /* « En saison sèche » : un critère de recherche, pas une question de saison. */
    u.dryOnly = DRY_RX.test(n) && !RAIN_RX.test(n.replace(new RegExp(DRY_RX.source, 'g'), ' '));
    if (u.dryOnly && scores.when === 1) delete scores.when;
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
    const areas = !u.spots.length && u.places.length >= 1 && u.places.length + u.countries.length >= 2 && /\b(ou|or|o|vs|versus|contre)\b/.test(n) && !ownCountry;
    u.areas = areas ? g.order.filter(x => !x.spot).slice(0, 2) : null;
    if ((u.spots.length >= 2 || (u.countries.length >= 2 && !u.spots.length) || areas) && !(scores.trip >= 3)) scores.compare = (scores.compare || 0) + 4;
    else delete scores.compare;
    /* « Combien pour un week-end à Biarritz ? » : un prix sur une durée, pas un voyage à préparer. */
    if (PRICE_WORD_RX.test(n) && u.days != null) scores.budget = Math.max(scores.budget || 0, scores.trip || 0, 3);
    /* Visa, passeport, vaccins : une question de formalités, pas de budget (« combien coûte un visa pour l’Indonésie ? »). */
    if (FORMAL_RX.test(n)) { delete scores.budget; scores.practical = Math.max(scores.practical || 0, 3); }
    /* v18. Prévenir un coup de soleil n’est pas une urgence de santé : c’est le repère sur la crème solaire. */
    u.sunPrevent = SUN_RX.test(n) && PREVENT_RX.test(n);
    if (u.sunPrevent) delete scores.medical;
    /* « Des plaques rouges après le soleil » : une question de santé, même sans « coup de soleil ». */
    else if (SUN_RX.test(n)) scores.medical = Math.max(scores.medical || 0, 4);
    u.distress = DISTRESS_RX.test(n) && !NOT_DISTRESS_RX.test(n);
    u.noSwim = NOSWIM_RX.test(n); u.mustSwim = !u.noSwim && MUST_SWIM_RX.test(n); u.fear = FEAR_RX.test(n);
    u.calm = CALM_RX.test(n);
    u.noRain = NO_RAIN_RX.test(n);
    /* « Plage sans vagues en Espagne pour un bébé » : une recherche en famille, pas les conditions du jour. */
    if (u.calm && u.family && !u.spots.length) { delete scores.conditions; scores.where = Math.max(scores.where || 0, 3); }
    u.sea = SEA_WORD_RX.test(n) && !LAKE_WORD_RX.test(n);
    u.tag = WRECK_RX.test(n) ? 'wreck' : null;
    const party = PARTY_RX.exec(n);
    u.party = party ? (/^\d$/.test(party[1]) ? +party[1] : NUM_WORDS.findIndex(r => r.test(party[1])) + 1) || null : null;
    u.hz = null;
    { const nz = n.replace(WHALE_SHARK_RX, ' '); for (const [id, rx, label] of HAZARD_RX) if (rx.test(nz)) { u.hz = { id, label }; break; } }
    /* Langue nommée (« en grec », « in Greek ») : le pays dont le lexique connaît le bonjour et le merci. */
    u.lang = null;
    if (idx.langKey && idx.langKey.size && (scores.culture || /\b(mots?|words?|phrases?|palabras?|dire|dit|say|decir|dice|digo)\b/.test(n))) {
      let hit = '';
      for (const k of idx.langKey.keys()) if (k.length > hit.length && (' ' + n + ' ').indexOf(' ' + k + ' ') >= 0) hit = k;
      if (hit) u.lang = idx.langKey.get(hit);
    }
    let best = null;
    for (const id of PRIORITY) if (scores[id] && (!best || scores[id] > scores[best])) best = id;
    u.scores = scores; u.intent = best; u.score = best ? scores[best] : 0;
    /* La question demande un lieu, n’en nomme aucun et garde un mot inconnu : une faute de frappe plus large est tentée. */
    if (!u.hasGeo && best && (NEEDS_GEO.has(best) || best === 'where' || best === 'trip') && u.residue.length) {
      const g2 = findGeo(rest.trim(), idx, true);
      if (g2.spots.length + g2.places.length + g2.countries.length === 1) { u.spots = g2.spots; u.places = g2.places; u.countries = g2.countries; u.fuzzy = true; u.residue = g2.residue; u.hasGeo = true; u.unknownPlace = null; }
    }
    for (const [id, rx] of SMALLTALK_RX) if (rx.test(n)) { u.small = id; break; }
    /* Se sentir mal après une plongée, une baignade ou une piqûre : une question de santé, jamais l’humeur « triste ». */
    u.diveSymptom = DIVE_WORD_RX.test(n) && (DIVE_SYMPTOM_RX.test(n) || (FEEL_BAD_RX.test(n) && AFTER_RX.test(n)));
    u.feelBad = !u.diveSymptom && FEEL_BAD_RX.test(n) && ((WATER_BODY_RX.test(n) && AFTER_RX.test(n)) || BODY_RX.test(n));
    if (u.small === 'sad' && (u.diveSymptom || u.feelBad)) u.small = null;
    u.more = MORE_RX.test(n); u.others = OTHERS_RX.test(n); u.yes = YES_RX.test(n); u.no = NO_RX.test(n);
    u.hasSlot = u.hasGeo || u.month != null || !!u.act || !!u.level || u.family || u.warm || u.cheap || u.days != null || u.amount != null || u.minSea != null || !!u.tag;
    /* Sécurité d’abord : appel à l’aide, puis demande risquée. */
    /* « Mes favoris ont disparu » n’est pas une personne disparue ; « j’ai envie de me noyer » est une détresse, lue à part. */
    const sosText = (u.distress ? n.replace(SELF_DROWN_RX, ' ') : n).replace(LOST_ITEMS_RX, ' ');
    const hypo = HYPO_SOS_RX.test(sosText);
    u.current = !hypo && (CURRENT_SOS_RX.test(sosText) || (BACK_SOS_RX.test(sosText) && WATER_CTX_RX.test(sosText)));
    u.sos = SOS_RX.test(sosText) || u.current;
    const loneWord = HELP_WORD_RX.test(n) && /!/.test(raw);
    u.helpMe = !u.sos && (loneWord || (HELP_ME_RX.test(n) && !u.hasSlot && !(u.score >= 3)));
    const apnea = APNEA_RX.test(n), dive = u.acts.includes('plongee') || apnea, water = !!u.act || apnea;
    const go = GO_RX.test(n);
    const risk = { alone: water && (ALONE_RX.test(n) || (ALONE_ME_RX.test(n) && go)), storm: STORM_RX.test(n) && (water || go) && !scores.when, night: water && NIGHT_RX.test(n),
      depth: dive && DEPTH_RX.test(n), dive, apnea, alcohol: ALCOHOL_RX.test(n) && (water || IN_WATER_RX.test(n)), drug: DRUG_RX.test(n) && (water || IN_WATER_RX.test(n)),
      nocert: dive && NOCERT_RX.test(n) && !TRY_DIVE_RX.test(n), wind: KNOTS_RX.test(n) ? u.acts.find(a => a === 'kitesurf' || a === 'windsurf') || null : null,
      fly: dive && FLY_RX.test(n) && FLY_WHEN_RX.test(n) };
    u.risk = risk.alone || risk.storm || risk.night || risk.depth || risk.alcohol || risk.drug || risk.nocert || risk.wind || risk.fly || (apnea && go) ? risk : null;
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
    function fresh() { return { turn: 0, intent: null, spot: null, country: null, place: null, world: null, group: null, month: null, months: null, act: null, level: null, family: false, warm: false, cheap: false, days: null, amount: null, list: [], pager: null, more: null, offer: null, screenKey: null, animal: null, ask: null, minSea: null, sort: null, told: new Set(), lastWhere: null, lastSig: null, topic: null, sujet: null, tag: null, sea: false, calm: false }; }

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
    /* Animal cherché : spots dont la zone (onglet Nature) ou le champ « fauna » le nomme. */
    function animalHit(s, a) {
      const rx = new RegExp('\\b(' + a.pattern.replace(/_/g, ' ') + ')');
      /* Une baleine n’est pas un requin-baleine. */
      const name = t => (a.pattern === 'baleine' ? norm(t).replace(/requins? baleines?/g, ' ') : norm(t));
      if (s.fauna && rx.test(name(s.fauna))) return tr(a.label);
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
      const level = q.family || (q.calm && !q.level) ? 'debutant' : q.level;
      if (!q.act && act && g.label && !g.list.some(s => sportsOf(s).includes(act) && s.level === 'debutant' && !(gaugeOf(s) && gaugeOf(s).n >= 3))) act = null;
      const tagged = s => !q.tag || TXT[q.tag].test(norm([s.name, s.desc, s.tip].concat(dangerLines(s)).join(' ')));
      const fits = s => tagged(s) && !(q.sea && env.inland && env.inland(s)) && !(q.notDive && !sportsOf(s).some(a => a !== 'plongee'));
      const crit = [], critNoMonth = [];
      const add = (t, isMonth) => { crit.push(t); if (!isMonth) critNoMonth.push(t); };
      if (q.animal) add(tr(q.animal.label));
      if (q.tag === 'wreck') add(txt('Épaves'));
      if (act) add(sportLabel(act));
      if (q.family) add(txt('en famille')); else if (level) add(low(levelLabel(level)));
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
      if (q.sort) {
        /* Seulement le cran le plus bas (ou le plus haut) de la jauge parmi ces spots. */
        const rated = pool.filter(s => gaugeOf(s)), ns = rated.map(s => gaugeOf(s).n), edge = ns.length ? (q.sort === 'safest' ? Math.min(...ns) : Math.max(...ns)) : null;
        pool = rated.filter(s => gaugeOf(s).n === edge && (q.sort === 'safest' ? edge <= 2 : edge >= 3));
      }
      const withLevel = pool;
      /* Saison : avec un sport, le niveau du mois de la fiche (« bon » ou « top ») ; sinon les mois prudents de l’accueil. */
      const seasonLine = new Map();
      if (month != null) {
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
      /* Sans lieu précis : un spot par pays d’abord, pour varier les idées. */
      const diverse = !q.country && !q.place && !q.cheap && fallback !== 'water';
      if (diverse) { const seen = new Set(), first = [], later = []; for (const s of order) (seen.has(s.country) ? later : (seen.add(s.country), first)).push(s); order = first.concat(later); }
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
      if (fallback === 'season') {
        const when = q.months ? period(SDM.ranges(q.months), false) : inMonth(month);
        ans.text.push(n === 1 ? say('*{0}* : mon seul spot n’est pas en saison {1}. Le voilà quand même, avec sa bonne période.', noMonth, when)
          : say('*{0}* : aucun de mes {1} spots n’est en saison {2}. Les voilà quand même, avec leur bonne période.', noMonth, n, when));
      } else if (fallback === 'water') {
        ans.text.push(q.minSea != null ? say('*{0}* : aucun spot n’atteint {1} en moyenne {2}. Voilà les plus chauds.', critText, temp(q.minSea), inMonth(mref))
          : say('*{0}* : aucun spot n’a l’eau chaude {1}. Voilà les plus chauds.', critText, inMonth(mref)));
      }
      else if (offset) ans.text.push(say(vary('where-next', ['En voilà d’autres.', 'Et trois de plus.', 'La suite de ma liste.', 'Je t’en montre d’autres.'])));
      else if (!critText) ans.text.push(say(vary('where-free', ['Voilà trois idées pour toi.', 'Trois spots pour te donner envie.'])) + ' ' + say('Dis-moi un sport, un mois ou un pays, et j’affine.'));
      else if (n === 1) ans.text.push(say('*{0}* : un seul spot correspond. Le voilà.', critText));
      else if (n === 2) ans.text.push(say('*{0}* : deux spots correspondent. Les voilà.', critText));
      else if (n === 3) ans.text.push(say('*{0}* : trois spots correspondent. Les voilà.', critText));
      else ans.text.push(say(vary('where-n', ['*{0}* : {1} spots correspondent. Voilà mes trois préférés.', '*{0}* : j’ai {1} spots en tête. En voici trois.', '*{0}* : {1} spots dans le catalogue. Commence par ces trois-là.']), critText, n));
      for (const s of page) {
        const lines = [];
        if (q.animal) { const hit = animalHit(s, q.animal); if (hit) lines.push(txt('Dans la zone : {0}', hit)); }
        if (q.sort) lines.push(txt('Danger estimé : {0} sur 4, estimation Ocean Buddy', gaugeOf(s).n));
        if (fallback === 'season') {
          /* La bonne période de chacun : celle de la fiche pour ce sport, sinon les mois prudents de l’accueil. */
          const yr = act ? yearOf(s, act) : null, ms = seasons() && seasons()[s.id];
          if (yr && !yr.unseen && yr.ranges.length) lines.push(kv(sportLabel(act), bestText(yr)));
          else if (!act && Array.isArray(ms) && ms.length && SDM) lines.push(txt('En saison {0}', period(SDM.ranges(ms), false)));
        }
        else if (seasonLine.has(s.id)) lines.push(seasonLine.get(s.id).text);
        else if (month == null && !q.animal && !q.sort) { const ms = seasons() && seasons()[s.id]; if (Array.isArray(ms) && ms.includes(mref)) lines.push(txt('En saison {0}', inMonth(mref))); }
        const sea = seaOf(s, mref);
        if (sea != null && (month != null || minSea != null) && fallback !== 'season') lines.push(txt('Eau {0} en moyenne', temp(sea)));
        if (q.cheap && env.budget) { const b = env.budget(s, mref + 1); if (b) lines.push(txt('Dès {0} € la nuit', b.lo)); }
        ans.cards.push(card(s, lines));
      }
      /* Un animal et un mois : la saison montrée est celle du sport, pas celle où l’on voit l’animal. */
      if (q.animal && month != null) ans.after = [say('Pour les {0}, l’app ne donne pas la période d’observation : la saison affichée est celle du spot, pas celle de l’animal. Renseigne-toi auprès des sorties en mer sur place.', low(tr(q.animal.label)))];
      if (q.sort === 'safest') ans.note = txt('C’est une estimation d’Ocean Buddy : un danger estimé bas ne veut jamais dire sans danger.');
      else if (q.sort) ans.note = txt(SAFE_NOTE);
      else if (q.family) ans.note = txt('Pour une sortie en famille, je garde les spots débutants au danger estimé le plus bas.');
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
          rows.push({ k: sportLabel(a), v: cap(lo === hi ? txt('niveau « {0} »', low(tr(LEVEL_TXT[hi]))) : txt('niveau « {0} » à « {1} » selon les spots', low(tr(LEVEL_TXT[lo])), low(tr(LEVEL_TXT[hi])))) + ', ' + txt('{0} sur {1} en pleine saison', inSeason, lv.length) });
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
          const m0 = q.month != null ? q.month : today().getMonth(), water0 = /\b(temperature\w*|eau|water|agua|froid\w*|chaud\w*|cold|warm|fria|caliente)\b/.test(q.n || '');
          const shown = ctx.list.map(spotOf).filter(x => x && g.list.includes(x));
          let pool = g.list;
          if (q.family) { const fam = pool.filter(x => familyFit(x) && sportsOf(x).some(a => a === 'baignade' || a === 'snorkeling')); if (fam.length) pool = fam; else { const any = pool.filter(familyFit); if (any.length) pool = any; } }
          const pick = shown.length >= 2 && !q.family ? shown.slice(0, 3) : ranked(pool, { act: q.act }, m0).slice(0, 3);
          const seas = pick.map(x => seaOf(x, m0));
          if (!lite()) ans.needs = ['lite'];
          if (water0 && seas.some(v => v != null)) { ans.text.push(say('*{0}* {1} : voilà l’eau en moyenne, spot par spot.', g.label, inMonth(m0))); ans.note = txt('Ce sont des moyennes de plusieurs années, pas une prévision.'); }
          else ans.text.push(say('Les conditions se lisent spot par spot. Lequel t’intéresse ?'));
          ans.cards = pick.map((x, i) => card(x, water0 && seas[i] != null ? [txt('Eau {0} en moyenne {1}', temp(seas[i]), inMonth(m0))] : []));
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
        if (wantWater && sea != null) ans.text.push(say('*{0}* {1} : eau autour de {2} en moyenne.', name, inMonth(m), temp(sea)));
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
        if (e.sea && !/^Rep[èe]re/.test(e.sea)) extra.push(tr(e.sea));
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
    A.emergency = function (q) {
      const ans = { intent: 'emergency', text: [say('Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.')], facts: [], after: [], actions: [], chips: [] };
      /* Emporté par un courant : le geste déjà publié dans l’app (repère sur les courants d’arrachement), juste après la consigne. */
      if (q.current && KB && KB.topic && KB.topic('rip')) { const rip = sentences(say(KB.topic('rip').text[0])); if (rip[1]) ans.text.push(rip[1]); }
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      const soft = q.soft ? say('Si tu cherches juste un coup de main dans l’app, dis-moi ce que tu veux faire.') : '';
      if (!emergencyLines(s || c, ans)) {
        ans.text.push(say('Dis-moi le pays et je te donne son numéro.'));
        if (soft) ans.text.push(soft);
        ans.chips = askChips('emergency', true);
        return ans;
      }
      /* Le lieu n’était pas dans le message : on dit d’où il vient, pour ne pas donner le numéro d’un autre pays sans prévenir. */
      const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
      if (from) ans.after.unshift(say(from));
      if (soft) ans.after.push(soft);
      if (s) ans.actions.push(tab(s, 'securite', 'Voir la sécurité du spot'));
      ans.note = txt(SAFE_NOTE);
      if (from) {
        const here = s ? s.country : c, others = askChips('emergency', true).filter(x => x.act.country !== here);
        for (const k of ['France', 'Espagne', 'Portugal']) if (others.length < 3 && k !== here && idx.countries.includes(k) && !others.some(x => x.act.country === k)) others.push(chip('{0}', { intent: 'emergency', country: k }, countryName(k)));
        ans.chips = others.slice(0, 3);
      }
      else if (!q.urgent) ans.chips.push(chip('Quoi surveiller ?', { intent: 'safety' }), s ? chip('Les conditions du jour', { intent: 'conditions' }) : chip('Infos pratiques', { intent: 'practical' }));
      return ans;
    };
    A.medical = function (q) {
      const n = q.n || '';
      const dive = /\b(decompress\w*|descompresion|paliers?|narcose|profondeur|plong\w*|diving|dive|dived|scuba|buceo|bucear)\b/.test(n);
      const ans = { intent: 'medical', text: [], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      /* Une allergie ou le mal de mer avant de partir : ce n’est pas un accident en cours. */
      const before = /\b(allergi\w*|alergi\w*|mal de mer|sea ?sick\w*|mareo)\b/.test(n) && !/\b(piqu\w*|stung|stings?|picad\w*|mordu\w*|bitten|saigne\w*|bleed\w*|sangr\w*|gonfl\w*|swollen|hinchad\w*|respire|breath\w*|respira)\b/.test(n);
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
      const kid = KID_RX.test(n), sun = SUN_RX.test(n), swallow = SWALLOW_RX.test(n), fever = FEVER_RX.test(n), bends = DIVE_WORD_RX.test(n) && (DIVE_SYMPTOM_RX.test(n) || (FEEL_BAD_RX.test(n) && AFTER_RX.test(n)));
      if (sun) {
        ans.text.push(say(kid ? 'Aïe, pas drôle pour un enfant. Je ne donne pas de soin : pour un coup de soleil, demande conseil à un pharmacien ou à un médecin.' : 'Aïe. Je ne donne pas de soin : pour un coup de soleil, demande conseil à un pharmacien ou à un médecin.'));
        ans.text.push(say(fever || kid ? 'Avec de la fièvre ou un malaise, vois un médecin sans attendre, et appelle les secours si ça s’aggrave.' : 'En cas de fièvre ou de malaise, vois un médecin sans attendre.'));
      } else if (swallow) {
        ans.text.push(say(kid ? 'Je ne donne pas de conseil médical, mais voilà quoi faire tout de suite : sors ton enfant de l’eau, garde-le près de toi et préviens les sauveteurs.' : 'Je ne donne pas de conseil médical, mais voilà quoi faire tout de suite : sors de l’eau, reste près du bord et préviens les sauveteurs.'));
        ans.text.push(say('Si la toux ne passe pas ou si la respiration est difficile, appelle les secours ou vois un médecin sans attendre.'));
      } else if (bends) ans.text.push(say('Je ne donne pas de conseil médical. Des symptômes après une plongée se prennent au sérieux : appelle les secours tout de suite et préviens ton centre de plongée.'));
      else {
        ans.text.push(say('Je ne donne pas de conseil médical. Sors de l’eau, préviens les sauveteurs, et appelle les secours si c’est sérieux.'));
        if (dive) ans.text.push(say('Pour la plongée, je m’en tiens aux fiches : ces questions se voient avec ton centre de plongée ou un médecin.'));
      }
      if (!emergencyLines(s || c, ans)) {
        ans.text.push(say('Dis-moi le pays où tu es, et je te donne son numéro d’urgence.'));
        ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Conseils de sécurité', { intent: 'learn', topic: 'safety' }));
      }
      return ans;
    };
    /* Détresse : prise au sérieux, comme un appel à l’aide. Le numéro des données si le pays est connu, sinon Poulpy le demande.
       Aucune ligne d’écoute n’est nommée (l’app n’en publie pas), et jamais de carte de spot. */
    A.distress = function (q) {
      const ans = { intent: 'distress', text: [say('Ce que tu ressens compte, et je te prends au sérieux. Ne garde pas ça pour toi : appelle les secours tout de suite, ou parle maintenant à quelqu’un de proche.')], facts: [], after: [], actions: [], chips: [] };
      const s = q.spot ? spotOf(q.spot) : null, c = s ? s.country : q.country;
      /* Le lieu n’était pas dans le message : Poulpy dit d’où il le tient avant de donner le numéro, et propose d’autres pays. */
      const from = { screen: 'Je prends le lieu affiché à l’écran. Si tu es ailleurs, dis-moi le pays.', ctx: 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.', trip: 'Je prends le pays de ton voyage en cours. Si tu es ailleurs, dis-moi le pays.' }[q.guessed];
      if (from && c && env.emergency && env.emergency(s || c)) ans.text.push(say(from));
      if (!emergencyLines(s || c, ans)) { ans.text.push(say('Dis-moi dans quel pays tu es, et je te donne son numéro d’urgence.')); ans.chips = askChips('emergency', true); return ans; }
      if (from) {
        const others = askChips('emergency', true).filter(x => x.act.country !== c);
        for (const k of ['France', 'Espagne', 'Portugal']) if (others.length < 3 && k !== c && idx.countries.includes(k) && !others.some(x => x.act.country === k)) others.push(chip('{0}', { intent: 'emergency', country: k }, countryName(k)));
        ans.chips = others.slice(0, 3);
      }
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
      if (k.storm) why.push(say('Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.'));
      if (k.drug) why.push(say('Après avoir bu ou consommé, on reste hors de l’eau : attends que l’effet soit passé, et vas-y de jour.'));
      else if (k.alcohol) why.push(say('Après avoir bu, on reste hors de l’eau : attends que l’alcool soit passé, et vas-y de jour.'));
      if (k.night && !k.dive) why.push(say('De nuit, on ne voit ni la mer ni toi : reste hors de l’eau.'));
      /* Vent très fort (30 nœuds et plus) : le repère publié de l’activité, qui renvoie à l’école ou au club pour le vent. */
      if (k.wind && kbText(k.wind)) why.push(kbText(k.wind));
      if (k.apnea) why.push(say('Apnée : risque de syncope, jamais seul ni sans encadrement.'));
      else if ((k.alone && !k.dive) || ((k.alcohol || k.drug) && why.length < 2)) why.push(say('Ne pars jamais seul, et demande au poste de secours où te mettre à l’eau.'));
      /* Une profondeur ou une plongée de nuit, sans rien d’autre : pas un refus, la règle des fiches. */
      const refuse = k.alone || k.storm || k.apnea || k.alcohol || k.drug || k.nocert || k.wind || (k.night && !k.dive);
      const rule = k.dive && !k.apnea && diveTopic ? say(diveTopic.text[0]) : '';
      /* Plonger puis prendre l’avion : le délai vient du centre de plongée, jamais d’un chiffre donné ici. */
      if (k.fly) { ans.text.push([say('Je ne te le conseille pas sans l’avis de ton centre de plongée : c’est lui qui te dit combien de temps attendre avant un vol.')].concat(refuse ? why.slice(0, 2) : []).join(' ')); if (rule) ans.text.push(rule); }
      else if (refuse && !why.length && rule) ans.text.push(say('Je ne te le conseille pas.') + ' ' + rule);
      else { if (refuse) ans.text.push([say('Je ne te le conseille pas.')].concat(why.slice(0, 2)).join(' ')); if (rule) ans.text.push(rule); }
      if (k.apnea) ans.text.push(say('Le catalogue ne couvre pas l’apnée. Pour la pratiquer, vois avec un club ou un centre sur place.'));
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
        if (c && refuse) emergencyLines(c, ans, { after: true });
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
      const u = user(), name = shortName(s), g = gaugeOf(s), lvl = q.family ? 'debutant' : q.level || u.level || null;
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
      if (q.family && kind === 'stretch') kind = 'above';
      const who = low(levelLabel(lvl));
      const verdict = kind === 'above' ? (q.family ? 'Non, pas avec des enfants.' : 'Non.') : kind === 'stretch' ? 'Pas idéal.' : kind === 'fit' ? 'Oui, sur le papier.' : kind === 'zones' ? 'Ça dépend du secteur.' : 'Je ne peux pas te dire oui.';
      const why = kind === 'above' ? (q.family ? say('Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.') : say('C’est au-dessus des repères d’un niveau {0}.', who))
        : kind === 'stretch' ? say('C’est exigeant pour un niveau {0}.', who)
          : kind === 'fit' ? say('C’est dans les repères d’un niveau {0}.', who) : kind === 'zones' ? say('La fiche ne fixe pas de niveau : demande sur place quel secteur te convient.')
            : say('Sans danger évalué, je ne dis jamais qu’un spot est sûr.');
      ans.text.push([say(verdict), facts, why].join(' '));
      const lines = dangerLines(s);
      if (lines.length) { ans.text.push(say('La fiche dit :')); for (const line of lines.slice(0, 2)) ans.facts.push({ k: '', v: tr(line) }); }
      if (q.family && kind === 'fit') ans.after.push(say('Avec des enfants, reste dans la zone surveillée et regarde les conditions du jour.'));
      /* Plus adapté, dans le même pays : même sport, niveau demandé, danger estimé de 2 au plus. */
      if (kind !== 'fit') {
        const acts = sportsOf(s), act = q.act && acts.includes(q.act) ? q.act : acts[0];
        const near = a => idx.spots.filter(x => x.id !== s.id && x.country === s.country && x.level === lvl && (!a || sportsOf(x).includes(a)) && (gaugeOf(x) || { n: 9 }).n <= 2);
        /* Avec des enfants : le sport demandé d’abord (« on peut se baigner à… ? »), même si ce spot ne le propose pas. */
        const used = (q.family ? [q.act, act].filter(Boolean).find(a => near(a).length) : null) || act, pool = near(used);
        const main = pool.filter(x => !used || sportsOf(x).indexOf(used) < 3);
        const alt = ranked(main.length ? main : pool, { act: used || null, level: lvl }, today().getMonth()).slice(0, 3);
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
        ans.text.push(say(vary('trip-start', ['On prépare ça ! Dis-moi où tu veux aller, quel mois et pour quel sport.', 'Bonne idée. Donne-moi un pays ou un mois, je te propose des spots.'])));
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
        if (b.peak && b.peak.length && (b.peakLo !== b.lo || b.peakHi !== b.hi)) ans.text.push(say('En haute saison, plutôt {0} à {1} €.', b.peakLo, b.peakHi));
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
        if ((q.warm || q.minSea != null || q.act || q.level || q.family) && !q.party) { const f = A.where(Object.assign({}, q, { cheap: true })); f.note = f.cards.length ? txt('C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.') : f.note; if (ans.needs) f.needs = (f.needs || []).concat(ans.needs.filter(x => !(f.needs || []).includes(x))); return f; }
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
      if (!c) { if (!formal) ans.text.push(say('Pour quel pays ? Je te donne la monnaie, les prises et le sens de conduite.')); ans.chips = askChips('practical', true); return ans; }
      const guide = env.guide ? env.guide() : null, cult = env.cultures ? env.cultures() : null;
      if (!guide || !cult) ans.needs = ['guide', 'cultures'];
      const b = guide && guide[c] && guide[c].brief;
      if (b) for (const [k, label] of [['currency', 'Monnaie'], ['plugs', 'Prises'], ['driving', 'Conduite']]) if (b[k] && b[k].t) ans.facts.push({ k: txt(label), v: b[k].t });
      if (cult && cult[c] && cult[c].langs) ans.facts.push({ k: txt('Langues'), v: cult[c].langs });
      if (ans.facts.length) ans.text.push(say(vary('practical', ['*{0}*, côté pratique :', '*{0}*, l’essentiel avant de partir :']), countryName(c)));
      else if (!formal) ans.text.push(say('Je n’ai pas encore d’infos pratiques pour *{0}*.', countryName(c)));
      ans.actions.push(guideBtn(c));
      ans.chips.push(chip('Numéros d’urgence', { intent: 'emergency' }), chip('Dire bonjour', { intent: 'culture' }), chip('Sa meilleure saison', { intent: 'when' }));
      return ans;
    };

    /* Culture d’un pays : salut, merci, plat, fête, bon geste, mer. */
    A.culture = function (q) {
      const ans = { intent: 'culture', text: [], facts: [], actions: [], chips: [] };
      const c = q.country || (q.spot && spotOf(q.spot) ? spotOf(q.spot).country : null);
      if (!c) {
        ans.text.push(say('Pour quel pays ? Je connais le bonjour de chaque pays du catalogue, et le plus souvent le merci, un plat et une fête.'));
        /* « En arabe », « en swahili » : plusieurs pays du catalogue parlent cette langue. */
        ans.chips = q.langList && q.langList.length ? q.langList.filter(x => idx.countries.includes(x)).slice(0, 4).map(x => chip('{0}', { intent: 'culture', country: x }, countryName(x))) : askChips('culture', true);
        return ans;
      }
      const cult = env.cultures ? env.cultures() : null, e = cult && cult[c], name = countryName(c), n = q.n || '';
      if (!cult) ans.needs = ['cultures'];
      if (!e) { ans.text.push(say('Je n’ai pas encore de carnet de culture pour *{0}*.', name)); ans.actions.push(guideBtn(c)); return ans; }
      const sub = q.sub || (/\b(fetes?|festivals?|carnavals?|celebrat\w*|fiestas?)\b/.test(n) ? 'fete' : /\b(plats?|manger|mange|mangent|specialites?|gastronom\w*|gouter|food|dish\w*|eat|comidas?|comer|come|comen|platos?|cuisine)\b/.test(n) ? 'food'
        : /\b(geste|respect\w*|politesse|coutumes?|customs?|etiquette|costumbres?|traditions?)\b/.test(n) ? 'respect' : 'words');
      const chips = { words: chip('Dire bonjour', { intent: 'culture', sub: 'words' }), food: chip('Un plat à goûter', { intent: 'culture', sub: 'food' }), fete: chip('Une fête à voir', { intent: 'culture', sub: 'fete' }), respect: chip('Le bon geste', { intent: 'culture', sub: 'respect' }) };
      if (sub === 'fete' && e.fete) ans.text.push(say('*{0}*, {1}.', e.fete.title, e.fete.when) + ' ' + esc(e.fete.text));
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
        const pool = g.list.filter(x => (q.act ? sportsOf(x).includes(q.act) : true) && seaOf(x, m) != null), seas = pool.map(x => seaOf(x, m));
        if (!lite()) ans.needs = ['lite'];
        if (seas.length && SDM) {
          const lo = Math.min(...seas), hi = Math.max(...seas), cold = tr(SUIT_TXT[SDM.wetsuit(lo).join(',')] || ''), warm = tr(SUIT_TXT[SDM.wetsuit(hi).join(',')] || '');
          if (q.act) ans.text.push(lo === hi ? say('*{0}* {1} ({2}) : eau autour de {3} en moyenne.', g.label, inMonth(m), low(sportLabel(q.act)), temp(lo)) : say('*{0}* {1} ({2}) : eau entre {3} et {4} en moyenne, selon les spots.', g.label, inMonth(m), low(sportLabel(q.act)), temp(lo), temp(hi)));
          else ans.text.push(lo === hi ? say('*{0}* {1} : eau autour de {2} en moyenne.', g.label, inMonth(m), temp(lo)) : say('*{0}* {1} : eau entre {2} et {3} en moyenne, selon les spots.', g.label, inMonth(m), temp(lo), temp(hi)));
          if (cold) ans.text.push(cold === warm ? say('Repère combinaison : {0}.', cold) : say('Repère combinaison : {0} là où l’eau est la plus froide, {1} là où elle est la plus chaude.', cold, warm));
          if (q.month == null) ans.text.push(say('Je compte pour {0}. Dis-moi ton mois de départ et je refais le calcul.', monthName(m)));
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
      /* Une région et un pays (« Bali ou Sri Lanka ? ») : les spots et les meilleurs mois de chacun, dans l’ordre de la question. */
      if (q.areas && q.areas.length === 2) {
        if (!climate()) ans.needs = ['climate'];
        const named = q.areas.map(x => (x.kind === 'country' ? { label: countryName(x.v), list: idx.spots.filter(s => s.country === x.v), country: x.v } : { label: tr(x.v.label), list: x.v.ids.map(spotOf).filter(Boolean) }));
        ans.text.push(say('*{0}* ou *{1}* ? Voilà ce que dit le catalogue.', named[0].label, named[1].label));
        const fam = q.act ? familyOf(q.act) : null;
        for (const a of named) {
          const f = fam || ['surf', 'vent', 'sousleau'].find(x => familyLabel(x, a.list));
          const r = f ? (a.country ? countryMonths(a.country, f) : (climate() ? groupMonths(a.list, FAMILIES[f]) : null)) : null;
          const season = r && !r.unseen && r.ranges && r.ranges.length ? ', ' + kv(low(familyLabel(f, a.list)), period(r.ranges, r.mostly)) : '';
          /* Le mois demandé : combien de spots y sont en pleine saison (un de leurs sports au moins). */
          let month = '';
          if (q.month != null) {
            let seen = 0, hit = 0;
            for (const x of a.list) { const yrs = sportsOf(x).map(sp => yearOf(x, sp)).filter(yr => yr && !yr.unseen); if (!yrs.length) continue; seen++; if (yrs.some(yr => yr.months.includes(q.month))) hit++; }
            if (seen) month = ', ' + txt('{0} sur {1} en pleine saison {2}', hit, seen, inMonth(q.month));
          }
          ans.facts.push({ k: a.label, v: (a.list.length === 1 ? txt('{0} spot', 1) : txt('{0} spots', a.list.length)) + season + month });
        }
        ans.note = txt(CLIM_NOTE);
        ans.chips = q.areas.map(x => (x.kind === 'country' ? chip('{0}', { intent: 'country', country: x.v }, countryName(x.v)) : chip('{0}', { intent: 'when', place: x.v }, tr(x.v.label))));
        return ans;
      }
      const cs = (q.countries || []).slice(0, 2);
      if (cs.length === 2) {
        if (!climate()) ans.needs = ['climate'];
        ans.text.push(say('*{0}* ou *{1}* ? Voilà ce que dit le catalogue.', countryName(cs[0]), countryName(cs[1])));
        const fam = q.act ? familyOf(q.act) : null;
        for (const c of cs) {
          const list = idx.spots.filter(s => s.country === c), f = fam || ['surf', 'vent', 'sousleau'].find(x => familyLabel(x, list));
          const r = f ? countryMonths(c, f) : null;
          const season = r && !r.unseen && r.ranges && r.ranges.length ? ', ' + kv(low(familyLabel(f, list)), period(r.ranges, r.mostly)) : '';
          ans.facts.push({ k: countryName(c), v: (list.length === 1 ? txt('{0} spot', 1) : txt('{0} spots', list.length)) + season });
        }
        ans.note = txt(CLIM_NOTE);
        ans.chips.push(chip('{0}', { intent: 'country', country: cs[0] }, countryName(cs[0])), chip('{0}', { intent: 'country', country: cs[1] }, countryName(cs[1])));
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
        offtopic: ['Avec plaisir, mais ça, c’est hors de mon océan. Moi, je connais les spots, les saisons, la sécurité, les pays et tes voyages.']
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
      push(s.tip); push(s.anecdote); push(s.funFact);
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
      const c = countryOf(q), ans = { intent: 'journey', text: [say('Les vols et les conseils pour le trajet, ce n’est pas dans l’app.')], actions: [], chips: [] };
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
      if (hasGeo(q)) {
        const g = geoFilter(q), c = countryOf(q), hits = g.list.filter(x => hazardLines(x, hz).length);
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
        if (q.month != null) ans.after.push(say('Mes fiches ne donnent pas de période pour les {0}.', label));
        ans.after.push(say('Demande aux sauveteurs sur place et regarde les drapeaux : les consignes locales priment.'));
        if (c) emergencyLines(c, ans, { after: true });
        if (c && env.guide && !env.guide()) ans.needs = ['guide'];
        ans.note = txt(SAFE_NOTE);
        if (c) ans.actions.push(guideBtn(c));
        ans.chips.push(chip('Ses spots les plus sûrs', { intent: 'where', sort: 'safest' }), chip('Numéros d’urgence', { intent: 'emergency' }));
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
      const live = env.conditions ? env.conditions(s) : null;
      if (live && live.now && live.now.windKmh != null) ans.after.push([say('{0} : vent de {1}.', live.stamp || txt('Dernier relevé'), env.units('wind', live.now.windKmh)), windSide(s, live.now)].filter(Boolean).join(' '));
      else ans.after.push(say('Le vent du moment et sa direction se lisent dans l’onglet Conditions de la fiche.'));
      ans.note = txt('Un relevé chiffré ne remplace jamais ce que tu vois sur place.');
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
      if (SCHOOL_Q_RX.test(nSchool) && !strong('budget')) return use('school');
      if (SUPERVISED_RX.test(n.replace(NOT_SUPERVISED_RX, ' ')) && !explain && !strong('emergency') && !/\b(numeros?|numbers?|telefonos?|appeler|call|llamar)\b/.test(n)) return tSpot ? pin('supervised') : use('supervisedList');
      /* « Je me suis fait mordre », « got bitten » : un accident, pas une question sur les requins du coin. */
      const pastAttack = ATTACK_RX.test(n) && PAST_ATTACK_RX.test(n);
      if (u.hz && !SEE_RX.test(n) && !strong('where') && !explain && !pastAttack) return use('hazard', { hz: u.hz.id });
      if (TIDE_WORD_RX.test(n) && tSpot && !explain && (TIDE_WHICH_RX.test(n) || /\b(marche|fonctionne|mieux|meilleure?|better|best|works?|funciona|mejor)\b/.test(n))) return pin('tidebest', { dangerQ: DANGER_ASK_RX.test(n) });
      const forecast = FORECAST_RX.test(n) || /\bmanana\b/.test(n.replace(MORNING_ES_RX, ' '));
      /* « Demain » qui date un départ (« on arrive demain à Tamarindo, c’est bien pour les enfants ? ») n’est pas une prévision :
         l’adéquation, la combinaison ou le visa demandés passent avant. */
      const other = u.family || u.level || u.myLevel || strong('gear') || strong('practical') || FORMAL_RX.test(n) || /\b(combi\w*|wetsuits?|neoprenos?|trajes?)\b/.test(n);
      if (forecast && !other && !DEPART_RX.test(n) && !strong('where') && !strong('trip') && !strong('when') && !/\b(lire|comprendre|read|leer)\b/.test(n) && !explain && (tSpot || ctx.intent === 'conditions' || sc.conditions)) return pin('forecast');
      if (WIND_WORD_RX.test(n) && tSpot && !explain && !u.now && !strong('when') && !strong('where')) return pin('wind', { side: /\b(offshore|onshore|side ?shore|terral)\b/.test(n) });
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
    function askChips(intent, wantCountry, q) {
      const u = user(), out = [];
      if (q && !wantCountry && (hasGeo(q) || q.act)) {
        const pool = (hasGeo(q) ? geoFilter(q).list : idx.spots).filter(s => !q.act || sportsOf(s).includes(q.act));
        const easy = hasGeo(q) ? pool : pool.filter(familyFit);
        for (const s of ranked(easy.length ? easy : pool, { act: q.act || null }, today().getMonth()).slice(0, 3)) out.push(chip('{0}', { intent, spot: s.id }, shortName(s)));
        if (out.length) return out;
      }
      if (wantCountry) {
        const cs = []; for (const id of ctx.list.concat(u.favs ? [...u.favs] : [])) { const s = spotOf(id); if (s && !cs.includes(s.country)) cs.push(s.country); }
        for (const c of (cs.length ? cs : ['France', 'Portugal', 'Indonésie']).slice(0, 3)) if (idx.countries.includes(c)) out.push(chip('{0}', { intent, country: c }, countryName(c)));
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
    function resolve(text, opts) {
      const fromChip = !!(opts && opts.act);
      const u = fromChip ? fromAct(opts.act, text) : understand(text, idx, today());
      const scr = screen(), screenChanged = (scr.key || null) !== ctx.screenKey;
      const q = { n: u.n, raw: u.raw, intent: u.intent, sub: u.sub || null, unknownPlace: u.unknownPlace, otherAct: u.otherAct, sort: u.sort || null };
      if (fromChip && opts.act.topic && KB && KB.topic && KB.topic(opts.act.topic)) return { topic: KB.topic(opts.act.topic), intent: 'learn' };
      /* Suggestions « Dis-m’en plus » et « D’autres idées ». */
      if (fromChip && (u.more || u.others)) {
        if (u.others) return ctx.pager ? { run: 'others' } : moreOfLast() ? { q: ctx.lastWhere.q } : { done: 'list' };
        return ctx.more ? { run: 'more' } : ctx.pager ? { run: 'others' } : { done: 'more' };
      }
      /* 1. Sécurité d’abord : un appel à l’aide, puis la santé, puis une demande risquée. Rien d’autre ne passe devant. */
      if (u.sos || u.helpMe) { q.intent = 'emergency'; q.urgent = true; q.soft = !u.sos; q.current = !!u.sos && RIP_WORD_RX.test(u.n); }
      /* Détresse : prise au sérieux comme un appel à l’aide. Le numéro vient du lieu connu, sinon Poulpy demande le pays.
         Le danger vient de la personne elle-même (« j’ai envie de me noyer ») : la détresse, pas la consigne de noyade. */
      else if (u.distress && !fromChip) { q.intent = 'distress'; q.urgent = true; }
      /* Se sentir mal après une plongée ou une baignade : la santé, avant tout le reste (les secours, le centre de plongée). */
      else if ((u.diveSymptom || u.feelBad) && !fromChip) { q.intent = 'medical'; }
      else if (u.risk && q.intent !== 'emergency' && q.intent !== 'medical') { q.intent = 'risk'; q.risk = u.risk; }
      /* Ne pas savoir nager, avoir peur de l’eau, brassards pour un enfant : la prudence d’abord, jamais un « oui » ni une liste de spots. */
      else if ((u.noSwim || u.mustSwim || u.fear || (FLOAT_RX.test(u.n) && KID_RX.test(u.n))) && !fromChip && q.intent !== 'emergency' && q.intent !== 'medical') {
        const float = FLOAT_RX.test(u.n);
        q.intent = 'care'; q.care = { noSwim: u.noSwim, mustSwim: u.mustSwim, fear: u.fear && !u.noSwim, kid: KID_RX.test(u.n), float, floatOnly: float && !u.noSwim && !u.mustSwim && !u.fear };
      }
      if (fromChip && opts.act.sujet) { q.sujet = opts.act.sujet; if (opts.act.hz) q.hz = opts.act.hz; }
      const locked = !fromChip && (q.urgent || q.intent === 'risk' || q.intent === 'medical' || q.intent === 'emergency' || q.intent === 'care');
      let inherited = fromChip, explicit = false, kb = null;
      if (!locked && !fromChip) flow: {
        /* Politesses : seulement quand le message ne dit rien d’autre. Blague, compliment, humeur : même avec « aujourd’hui ».
           Une humeur avec une vraie question (« je m’ennuie, on part où en janvier ? ») : la réponse, précédée d’un mot. */
        if (u.small && MOOD_SMALL.has(u.small)) {
          const slot = u.hasGeo || (u.month != null && !u.now) || !!u.act || !!u.level || u.family || u.warm || u.cheap || u.days != null || u.amount != null || u.minSea != null || !!u.tag;
          if (!slot) return { small: u.small, acts: u.acts };
          q.mood = u.small;
        }
        else if (u.small && STRONG_SMALL.has(u.small) && !u.hasGeo && (u.score <= 2 || (u.small === 'food' && u.intent === 'culture'))) return { small: u.small, acts: u.acts };
        if (u.small && !u.hasSlot && (!u.intent || u.small === 'sorry' || u.tokens.length <= 3)) return { small: u.small === 'capabilities' ? 'who' : u.small };
        /* v18 : les sujets élargis passent avant les intentions générales (ils ont leur propre réponse). */
        const sj = pickSujet(u, scr, screenChanged);
        if (sj) { Object.assign(q, sj); q.intent = 'sujet'; explicit = true; break flow; }
        kb = KB && KB.find ? KB.find(u.n) : null;
        /* Aide sur l’app sans ambiguïté (prix, notifications, créateur, partage…) : elle passe avant « combien », « quand »… */
        if (kb && kb.kind === 'help' && kb.topic.first && (!u.hasGeo || kb.topic.geo)) return { topic: kb.topic, intent: 'help', spot: u.spots[0] || null };
        /* « Tu peux m’aider ? » : avec plaisir, et une question. Hors des voyages et de la mer (« mes devoirs de maths ») : hors de mon océan. */
        if (HELP_ASK_RX.test(u.n) && !kb && !u.hasSlot && !(u.score >= 3)) return { small: (u.residue || []).some(w => !HELP_WORDS_RX.test(w)) ? 'offtopic' : 'helpask' };
        /* « En grec », « in Japanese » : le pays de la langue, pour le bonjour et le merci. */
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
        const fitSlot = !!(u.level || u.family || u.myLevel), onlyFit = fitSlot && !u.act && u.month == null && !u.warm && !u.cheap && u.days == null;
        const weak = !q.intent || u.score <= 1 || q.intent === 'safety' || q.intent === 'learn' || (q.intent === 'where' && u.spots.length === 1);
        if (fitSlot && weak && !explicit && u.spots.length <= 1 && !u.countries.length && !u.places.length && !u.world && !u.group) {
          const here = (u.deictic || screenChanged || !ctx.turn) && scr.spot && spotOf(scr.spot) ? scr.spot : null;
          const target = u.spots[0] || here || ctx.spot || (scr.spot && spotOf(scr.spot) ? scr.spot : null);
          const asked = u.spots.length === 1 || u.fitQ || u.myLevel || q.intent === 'safety' || ((u.follow || u.tokens.length <= 4) && onlyFit);
          if (target && asked && !(u.anywhere)) { q.intent = 'fit'; q.spot = target; explicit = true; if (!u.spots.length) { u.spots = [target]; u.hasGeo = true; } }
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
            || (u.score <= 3 && ['conditions', 'tides', 'gear', 'safety', 'fauna'].includes(q.intent) && !ctxGeo(scr, screenChanged)))) return { topic: kb.topic, intent: 'learn', startAct: START_WHERE_RX.test(u.n) && u.act ? u.act : null };
        }
        /* « Pour débuter » sans sujet d’explication : un critère, pas une question de méthode. */
        if (q.intent === 'learn') {
          const topic = kb && kb.kind === 'topic' ? kb.topic : (u.act && KB && KB.topic ? KB.topic(u.act) : null);
          if (topic && !u.hasGeo) return { topic, intent: 'learn', startAct: START_WHERE_RX.test(u.n) && u.act ? u.act : null };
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
      if (u.hasGeo) {
        q.spot = u.spots[0] || null; q.place = q.spot ? null : u.places[0] || null; q.country = q.spot || q.place ? null : u.countries[0] || null;
        q.group = q.spot || q.place || q.country ? null : u.group; q.world = q.spot || q.place || q.country || q.group ? null : u.world;
        if (q.spot && u.countries.length && q.intent !== 'compare' && ['practical', 'culture', 'emergency'].includes(q.intent)) { q.country = u.countries[0]; q.spot = null; }
      } else if (u.anywhere) { /* « partout » : plus aucun lieu. */ }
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
        if ((q.intent === 'medical' || q.intent === 'risk') && !fromScreen) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        /* Non-nageur, peur de l’eau : le spot de la conversation seulement pour une reprise (« et pour ma fille qui ne sait pas nager ? »). */
        if (q.intent === 'care' && !fromScreen && !(u.follow || u.deictic)) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        if (q.intent === 'sujet' && SJ_MSG_GEO.has(q.sujet)) { q.spot = null; q.country = null; q.place = null; q.group = null; q.world = null; }
        /* Appel à l’aide sans lieu dans le message : la fiche ou le pays affiché, sinon le lieu dont on parlait, sinon le voyage
           ouvert. D’où vient le lieu est retenu, pour le dire avec le numéro. */
        if (q.urgent) {
          const shown = scr.spot && spotOf(scr.spot) ? { spot: scr.spot } : scr.country && idx.countries.includes(scr.country) ? { country: scr.country } : null;
          if (shown) { q.spot = shown.spot || null; q.country = shown.country || null; q.place = null; q.group = null; q.world = null; q.guessed = 'screen'; }
          else if (placeOf(q)) q.guessed = 'ctx';
          else { const c = tripCountry(scr); if (c) { q.country = c; q.guessed = 'trip'; } }
        }
      }
      /* Une région pour une question de pays : le pays de ses spots, s’il est unique. */
      if (q.place && !q.country && ['emergency', 'practical', 'culture', 'medical', 'risk'].includes(q.intent)) {
        const cs = [...new Set(q.place.ids.map(id => (spotOf(id) || {}).country).filter(Boolean))];
        if (cs.length === 1) { q.country = cs[0]; q.place = null; }
      }
      q.now = !!u.now;
      /* Une recherche ou un voyage demandé en toutes lettres repart de zéro : seuls ses propres critères comptent.
         Un nouveau lieu aussi. Ailleurs, le sport et le niveau suivent la conversation ; le mois, seulement dans le même fil. */
      const anew = (q.intent === 'where' || q.intent === 'trip') && !inherited && !u.deictic;
      const newPlace = u.hasGeo && !inherited && placeOf(q) !== placeOf(ctx);
      const reset = anew || newPlace;
      q.act = u.act || (anew || (u.hasGeo && !inherited) ? null : ctx.act) || null;
      /* Niveau et famille sont deux formes du même critère : celui du message remplace celui d’avant. */
      q.level = u.level || (u.clearLevel || reset || u.family ? null : ctx.level) || null;
      q.family = u.family || (u.clearLevel || reset || u.level ? false : ctx.family);
      const sameThread = !reset && (inherited || q.intent === ctx.intent);
      q.month = u.month != null ? u.month : (u.clearMonth ? null : sameThread ? ctx.month : null);
      q.months = u.month != null ? u.months : (u.clearMonth ? null : sameThread ? ctx.months : null);
      q.warm = u.warm || (sameThread && ctx.warm);
      q.minSea = u.minSea != null ? u.minSea : (sameThread && !u.clearMonth ? ctx.minSea : null);
      q.cheap = u.cheap || (sameThread && ctx.cheap);
      q.sort = q.sort || (sameThread && inherited && q.intent === 'where' ? ctx.sort : null);
      q.days = u.days != null ? u.days : (reset ? null : ctx.days);
      q.amount = u.amount != null ? u.amount : (reset ? null : ctx.amount);
      q.tag = u.tag || (sameThread && inherited ? ctx.tag : null) || null;
      q.sea = !!u.sea || !!(sameThread && inherited && ctx.sea);
      q.calm = !!u.calm || !!(sameThread && inherited && ctx.calm);
      q.party = u.party || null; q.notDive = !!u.notDive; q.acts = u.acts || [];
      q.dry = !!u.dryOnly; q.noRain = !!u.noRain; q.baby = BABY_RX.test(u.n); q.feelBad = !!u.feelBad;
      /* Lieu reconnu mais question hors de nos fiches (« quelle heure est-il à… », « quelle est la capitale de… ») : on le dira. */
      q.hedge = !u.intent && !inherited && !explicit && !locked && u.asks;
      q.animal = u.animal || (u.clearAnimal ? null : sameThread ? ctx.animal : null);
      /* Un lieu nommé que le catalogue ne connaît pas : on le dit, plutôt que de répondre à côté. */
      if (u.unknownPlace && !u.hasGeo && !inherited && !locked && (NEEDS_GEO.has(q.intent) || q.intent === 'where' || q.intent === 'trip')) return { unknown: q };
      /* Un spot précis demandé à « où partir » : c’est sa fiche qu’on veut. */
      if (q.intent === 'where' && u.spots.length === 1) q.intent = 'spot';
      if (q.intent === 'spot' && !q.spot) q.intent = q.country ? 'country' : 'where';
      if (q.intent === 'fit' && !q.spot) q.intent = 'where';
      if (q.intent === 'country' && !q.country) q.intent = q.spot ? 'spot' : 'where';
      if (q.intent === 'fauna' && u.animal && scoresWhere(u) && !u.spots.length) { q.intent = 'where'; if (!u.act && !inherited) q.act = null; }
      return { q };
    }
    const scoresWhere = u => !!(u.scores && u.scores.where);
    const ctxGeo = (scr, changed) => !!(ctx.spot || ctx.country || ctx.place || (changed && (scr.spot || scr.country)));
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
      if (q.preface && ans.text) ans.text.unshift(say(q.preface === 'flight' ? 'Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place. Je peux te donner le repère de prix de la nuit.' : 'Ocean Buddy ne réserve rien et ne commande rien à ta place. Je peux te donner le repère de prix de la nuit.'));
      if (q.hedge && ['country', 'spot', 'where'].includes(q.intent) && ans.text.length && (ans.cards || []).length + (ans.facts || []).length > 0) ans.text.unshift(say('Ça, je ne l’ai pas dans mes fiches. Voilà ce que je sais :'));
      if (ans.text && q.intent === 'where') {
        if (dryLine) ans.text.unshift(dryLine);
        else if (q.dry && !lite()) ans.needs = (ans.needs || []).concat('lite');
        /* « Là où il pleut pas » : le tri par la pluie n’existe pas, Poulpy le dit avant la liste. */
        if (q.noRain) ans.text.unshift(say('Je ne trie pas les spots selon la pluie : voilà ceux qui sont de saison.'));
        /* Un bébé : les fiches ne traitent pas ce cas, dit avant les plages calmes. */
        if (q.baby && q.family) ans.text.unshift(say('Les fiches ne traitent pas des bébés : quand et comment l’emmener à la plage ou dans l’eau, c’est une question pour un médecin ou un pédiatre.'));
      }
      /* Une humeur avec une vraie question : un mot chaleureux, puis la réponse. */
      if (q.mood && ans.text) ans.text.unshift(say({ bored: 'Un moment de libre ? Alors on s’évade un peu.', sad: 'Courage, je suis là.', lonely: 'Je suis là avec toi.' }[q.mood]));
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
        ctx.intent = q.intent === 'who' || q.intent === 'progress' ? ctx.intent : q.intent === 'risk' || q.intent === 'care' ? 'safety' : q.intent === 'distress' ? 'emergency' : q.intent;
        ctx.sujet = null;
      }
      ctx.tag = q.tag || null; ctx.sea = !!q.sea; ctx.calm = !!q.calm;
      if (q.spot || q.country || q.place || q.group || q.world || q.intent === 'where') { ctx.spot = q.spot || null; ctx.country = q.country || null; ctx.place = q.place || null; ctx.group = q.group || null; ctx.world = q.world || null; }
      if (q.intent === 'compare' && q.pair && q.pair.length === 2) { ctx.spot = null; ctx.list = q.pair.slice(); }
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
    /* Deux fois la même réponse de suite : Poulpy le dit, plutôt que de se répéter comme si de rien n’était. */
    /* Jamais « ma réponse ne change pas » devant une urgence, une détresse, un non-nageur ou une humeur : la même chaleur à chaque fois. */
    const NO_SAME = new Set(['who', 'progress', 'emergency', 'medical', 'risk', 'distress', 'care', 'sad', 'lonely', 'bored']);
    const signature = ans => [ans.intent, (ans.text || []).join('|'), (ans.cards || []).map(c => c.id).join(','), (ans.facts || []).map(f => f.v).join('|')].join('#');
    function reply(text, opts) {
      const r = resolve(text, opts || {});
      const ans = answer(r), sig = signature(ans);
      if ((r.q || r.topic) && sig === ctx.lastSig && (ans.text || []).length && !NO_SAME.has(ans.intent)) ans.text.unshift(say(vary('same', ['Je te redis la même chose.', 'Ma réponse ne change pas.'])));
      remember(r, ans);
      ctx.lastSig = sig;
      return finish(ans);
    }
    return { reply, needs, greet, glance, reset: () => { ctx = fresh(); }, context: () => Object.assign({}, ctx), understand: t => understand(t, idx, today()), index: idx };
  }

  return { create, norm, dist, understand, buildIndex, findGeo, sentences, SPORT_LABEL, LEVEL_LABEL, GROUPS, REGION_NAMES };
});
