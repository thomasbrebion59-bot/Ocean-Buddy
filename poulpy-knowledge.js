/* Ce que Poulpy sait sans ouvrir une fiche : les repères généraux (marées, houle, vent, courants, matériel, gestes) et
   l’aide sur l’app. Chaque texte reprend ce que l’app dit déjà (conseils de sécurité, listes « Avant de partir », guide des
   pays, réglages) : aucun fait nouveau, aucun conseil médical ni de plongée au-delà des fiches.
   Chargé à la première ouverture de la discussion (poulpy-assistant.js), lu par poulpy-brain.js. Sans DOM ni réseau.
   Les motifs s’appliquent au texte normalisé (minuscules, sans accents) et reconnaissent le français, l’anglais et l’espagnol.
   Les textes sont en français, avec *…* pour le gras ; ils sont traduits à la main dans locales/translations. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PoulpyKnowledge = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* Repères généraux : { id, re, text: [paragraphes], more: [suite], note, chips: [[libellé, intention]] }.
     always : le sujet est une explication en soi (« quelle planche ? ») ; sans lui, une question sur un spot dont on parle
     (« et les marées ? ») reste une question sur ce spot. */
  const TOPICS = [
    { id: 'baine', re: /\b(baines?)\b/,
      text: ['Une baïne est un bassin qui crée un courant vers le large. Si un courant t’emporte, ne lutte pas de face : reste calme, fais signe, puis nage parallèlement à la plage pour en sortir.'],
      more: ['Avant d’entrer, observe la mer cinq minutes : les zones où l’eau repart vers le large sont à éviter. Pour la baignade, reste dans la zone surveillée et respecte les drapeaux.'],
      note: 'Les conditions réelles et les consignes locales priment toujours.' },
    { id: 'rip', re: /\b(rip ?currents?|rips?|rip ?tides?|courants? d arrachement|courants? de retour|arrachement|(emporte|pris|prise|aspire) (par|dans) (le|un) courant|caught in a (rip|current)|corrientes? de (resaca|retorno)|resaca)\b/,
      text: ['Un courant d’arrachement tire l’eau de la plage vers le large. Si un courant t’emporte, ne lutte pas de face : reste calme, fais signe, puis nage parallèlement à la plage pour en sortir.'],
      more: ['Avant d’entrer, observe la mer cinq minutes : les zones où l’eau repart vers le large sont à éviter. Pour la baignade, reste dans la zone surveillée et respecte les drapeaux.'],
      note: 'Les conditions réelles et les consignes locales priment toujours.' },
    { id: 'flags', always: true, re: /\b(drapeaux?( (vert|jaune|orange|rouge|violet|noir)s?)?|flammes?( rouges?| vertes?| jaunes?| orange)?|couleurs? des drapeaux|(beach|swimming|red|yellow|green|purple) flags?|flags?|banderas?( (roja|amarilla|verde|morada)s?)?)\b/,
      text: ['En France, le drapeau vert dit que la baignade est surveillée sans danger apparent, le jaune qu’elle est surveillée avec un danger limité ou marqué, le rouge qu’elle est interdite. Les règles changent selon le pays et le lieu.'],
      more: ['Avant d’entrer, observe la mer cinq minutes : les zones où l’eau repart vers le large sont à éviter. Pour la baignade, reste dans la zone surveillée et respecte les drapeaux.'],
      note: 'Les conditions réelles et les consignes locales priment toujours.' },
    { id: 'safety', re: /\b(conseils? de securite|regles? de securite|safety (tips?|rules?|advice)|consejos? de seguridad|rester prudent|stay safe)\b/,
      text: ['Avant d’entrer, observe la mer cinq minutes et repère les zones où l’eau repart vers le large. Ne pars jamais seul, et demande au poste de secours où te mettre à l’eau.'],
      more: ['Pris dans un courant, ne lutte pas de face : nage parallèlement à la plage pour en sortir. Et préviens toujours un proche de ton heure de retour.'] },
    { id: 'tide', re: /\b(marees?|coefficients?|tides?|tidal|mareas?|pleamar|bajamar)\b/,
      text: ['Les marées viennent de l’attraction de la Lune et du Soleil. Beaucoup de spots ne marchent qu’à une certaine marée : la fiche l’indique quand on la connaît.'],
      more: ['À la pleine lune et à la nouvelle lune, les marées sont plus fortes. Plus le coefficient est haut, plus la mer monte et descend vite, et plus les courants sont forts.'] },
    { id: 'swell', re: /\b(houle|periode de (la )?houle|sets?|series? de vagues|swell|wave period|oleaje|mar de fondo|comment (se forment|naissent) les vagues|how (are )?waves form\w*)\b/,
      text: ['Une bonne houle a une longue période, de 12 à 16 secondes : des vagues espacées, propres et puissantes. Une période courte donne du clapot.'],
      more: ['La houle naît du vent au large et voyage sur des milliers de kilomètres. Les vagues arrivent par séries, avec des accalmies entre deux.'] },
    { id: 'wind', re: /\b(offshore|onshore|side ?shore|vent de (terre|mer)|sens du vent|viento (de tierra|terral|de mar)|land breeze)\b/,
      text: ['Le vent de terre, dit offshore, lisse et creuse les vagues. Le vent de mer, dit onshore, hache la surface.'],
      more: ['En paddle et en kayak, méfie-toi du vent de terre : il peut t’emporter au large.'] },
    { id: 'forecast', re: /\b(lire (la |une |les )?(meteo|previsions?|houle|conditions)|comprendre (la |les )?(meteo|previsions?)|read (a |the )?(forecast|surf report|conditions)|leer (el |la |un )?(pronostico|parte|prevision))\b/,
      text: ['Pour lire une prévision, regarde ensemble la hauteur et la période de la houle, sa direction, le vent et la marée.'],
      more: ['Une prévision aide à décider. Elle ne remplace jamais ce que tu vois sur place ni les consignes des sauveteurs.'] },
    { id: 'priority', always: true, re: /\b(priorites?|regles? de priorite|qui passe|taxer|etiquette (du|au) surf|right of way|priority rules?|drop ?in|surf etiquette|prioridad(es)?|saltar la ola)\b/,
      text: ['À l’eau, le surfeur le plus proche du pic a la priorité. On ne lui coupe pas la vague, et on ne lâche jamais sa planche.'] },
    { id: 'breaks', always: true, re: /\b(beach ?breaks?|reef ?breaks?|point ?breaks?|types? de (spots?|vagues?|fonds?)|types? of (breaks?|waves?)|tipos? de (olas?|rompientes?|fondos?))\b/,
      text: ['Trois grands types de spots : le beach break sur fond de sable, le reef break sur récif ou sur roche, précis mais coupant, et le point break, où la vague déroule le long d’une pointe.'] },
    { id: 'board', always: true, re: /\b((ma |la |cette |une )?planche (est |serait )?(trop |un peu trop )?(petite|grande|courte|longue|fine)|board (is |seems )?too (small|big|short|thin)|tabla (es )?(demasiado )?(pequena|grande|corta)|quelle planche|choisir (une|sa|ma) planche|taille de planche|which (surf)?board|what (surf)?board|board size|que tabla|elegir (una |la )?tabla)\b/,
      text: ['Pour débuter : une planche en mousse ou un mini-malibu de 7 à 8 pieds, large et volumineux. En intermédiaire : une évolutive, autour de 7 pieds. Confirmé : un shortboard, autour de 6 pieds.'],
      more: ['Plus tu progresses, moins tu mets de volume. Pour une planche adaptée à ton gabarit, demande conseil à une école ou à un magasin sur place.'] },
    { id: 'wetsuit', re: /\b(quelle (combi|combinaison)|epaisseur\w*|combi(naisons?|s)?|neoprene|which wetsuit|what wetsuit|wetsuit thickness|que (traje|neopreno)|grosor)\b/,
      text: ['Repères selon l’eau : au-dessus de 22 °C, shorty ou lycra. De 17 à 21 °C, une 3/2. De 13 à 17 °C, une 4/3 avec chaussons. Sous 13 °C, une 5/4 avec chaussons, gants et cagoule.'] },
    { id: 'eco', always: true, re: /\b(ecolo\w*|ecologie|geste\w* (ecolo\w*|pour l ocean)|proteger (l ocean|la mer|le spot|les oceans|les coraux|le corail|les recifs?)|plastique|dechets?|pollution|eco ?friendly|protect\w* (the )?(oceans?|seas?|reefs?|corals?|coral reefs?)|plastic|litter|ecologico|proteger (el |los )?(oceano|mar|corales|arrecifes)|basura|creme solaire|sunscreen|protector solar|reef ?safe)\b/,
      text: ['Pour protéger le spot : garde tes distances avec la faune, ne touche pas les coraux, rapporte tes déchets et évite le plastique à usage unique.'],
      more: ['Choisis une crème solaire sans filtres nocifs pour les coraux, viens avec une gourde, et ramasse trois déchets à chaque session.'] },
    { id: 'takeoff', always: true, re: /\b(take ?off|me lever|se lever sur la planche|pop ?up|me mettre debout|stand up on (the|a) board|ponerme de pie)\b/,
      text: ['Le take-off : rame fort, mains sous les épaules, pousse en amenant le pied arrière puis le pied avant d’un coup, et regarde devant toi, jamais tes pieds.'] },
    { id: 'duckdive', always: true, re: /\b(canard|duck ?dive|passer (la barre|les vagues|sous la vague)|(faire|fais|fait|faisant) (la|une) tortue|(technique|manoeuvre) de la tortue|la tortue en (surf|longboard)|turtle roll|pasar la rompiente|hacer el pato|hacer la tortuga)\b/,
      text: ['Le canard, pour passer sous la vague : enfonce l’avant avec les bras, puis l’arrière avec le genou ou le pied, et ressors derrière. En longboard, retourne la planche : c’est la tortue.'] },
    { id: 'gauge', always: true, re: /\b(jauge( de danger)?|danger estime|points? de danger|danger (gauge|rating|score|dots)|estimated danger|indicador de peligro|peligro estimado)\b/,
      text: ['La jauge de danger va de 1 à 4. C’est une estimation d’Ocean Buddy, tirée des lignes de danger de la fiche. Sans ligne de danger, la fiche dit « non évalué », jamais « sans danger ».'] },
    { id: 'sources', always: true, re: /\b(d ou viennent (tes|les|vos) (donnees|infos|informations|chiffres)|tes sources|quelles? sources?|sources? (des|de tes) donnees|where (does|do) (your|the) data come|your sources|data sources?|de donde (vienen|salen) (tus|los) datos|tus fuentes)\b/,
      text: ['La météo et les marées viennent d’Open-Meteo. Les températures de l’eau sont des moyennes de la NOAA, l’air et le vent des moyennes de la NASA.',
        'Chaque fiche et chaque page de pays cite ses sources. Les photos viennent de Wikimedia Commons, de Flickr et d’Unsplash, avec leurs auteurs dans l’app.'] },
    /* Débuter une activité (identifiant = identifiant du sport). */
    { id: 'surf', always: true, re: /\b((debuter|commencer|apprendre) (le |en |a faire du )?surf|apprendre a surfer|learn(ing)? to surf|start(ing)? surf\w*|aprender a surfear|empezar (a|con el) surf\w*)\b/,
      text: ['Pour débuter le surf : une plage aux vagues douces, une grande planche en mousse, et tu commences dans la mousse. Une école au début, c’est l’idéal pour la sécurité.'],
      chips: [['Un spot pour débuter', { intent: 'where', act: 'surf', level: 'debutant' }], ['Quelle planche ?', { intent: 'gear' }]] },
    { id: 'bodyboard', always: true, re: /\b((debuter|commencer|apprendre) (le |en )?bodyboard|learn(ing)? (to )?bodyboard\w*|aprender bodyboard)\b/,
      text: ['Bodyboard : avec des palmes pour ramer, tu attrapes les vagues facilement. Avant d’entrer, repère les courants, les sorties et les autres pratiquants.'] },
    { id: 'snorkeling', always: true, re: /\b((debuter|commencer|apprendre|faire) (le |du |en )?snorkeling|conseils? (de |pour le )?snorkeling|snorkel\w* tips?|learn(ing)? to snorkel|consejos? (de|para) (hacer )?snorkel)\b/,
      text: ['Snorkeling : reste en surface, ne touche jamais le corail, et ne pars ni seul ni par mer agitée. Demande sur place les zones autorisées et les points de sortie.'] },
    { id: 'plongee', always: true, re: /\b((debuter|commencer|apprendre) (la |en )?plongee|bapteme de plongee|brevet de plongee|learn(ing)? to (scuba )?dive|start(ing)? diving|try dive|aprender a bucear|bautismo de buceo)\b/,
      text: ['Pour la plongée, je m’en tiens aux fiches : le site, la profondeur et le niveau requis se confirment avec un centre de plongée. On plonge toujours en binôme, avec les consignes de l’encadrant.'] },
    { id: 'kitesurf', always: true, re: /\b((debuter|commencer|apprendre) (le |en |au )?kite\w*|learn(ing)? (to )?kite\w*|start(ing)? kite\w*|aprender (a hacer )?kite\w*)\b/,
      text: ['Kitesurf : commence avec une école, l’aile est puissante. Vérifie le vent avec l’école ou le club local, et repère les zones autorisées de décollage, de navigation et de retour.'] },
    { id: 'windsurf', always: true, re: /\b((debuter|commencer|apprendre) (le |en |la )?(windsurf|planche a voile)|learn(ing)? (to )?windsurf\w*|aprender windsurf)\b/,
      text: ['Windsurf : débute en eau plane, avec peu de vent et une grande planche stable. Quelques cours accélèrent beaucoup la progression.'] },
    { id: 'paddle', always: true, re: /\b((debuter|commencer|apprendre) (le |en |au )?paddle|conseils? (de |pour le )?paddle|learn(ing)? (to )?(paddle|sup)|paddle ?board\w* tips?|aprender paddle)\b/,
      text: ['Paddle : porte le leash, ta planche est ton flotteur de sécurité. Repère le départ, le retour et les sorties possibles, et méfie-toi du vent de terre.'] },
    { id: 'kayak', always: true, re: /\b((debuter|commencer|apprendre) (le |en |au )?kayak|conseils? (de |pour le )?kayak|learn(ing)? (to )?kayak|kayak\w* tips?|aprender kayak)\b/,
      text: ['Kayak : porte un gilet ou une aide à la flottabilité, vérifie le vent et l’état du plan d’eau, reste près de la côte et donne ton heure de retour à quelqu’un.'] },
    { id: 'baignade', always: true, re: /\b(se baigner en securite|baignade (sure|en securite|surveillee)|nager en (mer|securite)|swim(ming)? safely|safe swimming|nadar (seguro|con seguridad))\b/,
      text: ['Baignade : reste dans la zone surveillée, entre les drapeaux, et lis les consignes affichées sur la plage. Repère un accès pour sortir, et reste attentif à l’évolution de la mer.'] }
  ];

  /* Aide sur l’app : { id, re, text, action: {label, do, …} }.
     first : la question porte sans ambiguïté sur l’app (prix, notifications, créateur, partage…) ; elle passe avant les
     intentions générales (« combien », « quand »). geo : elle reste valable avec un spot nommé (« une alerte pour Hossegor ? »). */
  const HELP = [
    { id: 'tour', first: true, re: /^(comment (ca|elle) (marche|fonctionne)|ca marche comment|comment on fait|how does (it|this) work|how do(es)? it work|como funciona( esto)?)$|\b((expliquer|explique|explique moi|comprends? (rien|pas)|pige (rien|pas)) .{0,6}(app\w*|appli\w*|application|ocean buddy)|how (do i|to|do you|can i) use (the app|this app|your app|ocean buddy|it)|como se usa|como (usar|uso) (la|esta) app\w*|comment (ca |elle )?(marche|fonctionne) (l app\w*|ocean buddy|cette app\w*|le site)|comment (utiliser|se servir de|on utilise|on se sert de) (l app\w*|ocean buddy|cette app\w*)|(l app\w*|ocean buddy) (comment ca marche|ca marche comment)|tour de l app\w*|visite guidee|how (does|do) (this|the|that|your) app work|how (do i|to|can i) use (this|the|your) app|how does ocean buddy work|app tour|como (funciona|se usa|uso|usar|utilizo|se utiliza) (la|esta|tu) app\w*|como funciona ocean buddy)\b/,
      text: ['Petit tour de l’app. Sur l’accueil, la barre « Où veux-tu aller ? » cherche un spot, une région ou un pays.',
        'Explorer s’ouvre sur la planète : fais-la tourner et touche une région pour voir ses spots. Une fiche de spot a six onglets : Conditions, Le coin, Nature, Sécurité, Saisons et Préparer.',
        'Dans Voyages, tu ranges tes étapes, tes dates et ta checklist. Dans Profil, tu retrouves tes favoris, ton niveau, le quiz et les réglages.'],
      action: { label: 'Ouvrir Explorer', do: 'screen', screen: 'spots' },
      actions: [{ label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' }, { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' }] },
    { id: 'apropos', first: true, re: /\b(c est quoi (ocean buddy|cette app\w*|l app\w*|ce site)|qu est ce que (c est )?(ocean buddy|cette app\w*|l app\w*)|a quoi sert (ocean buddy|l app\w*|cette app\w*)|ocean buddy c est quoi|(what is|what s|whats) (ocean buddy|this app|the app)|what does (this app|the app|ocean buddy) do|que es (ocean buddy|esta app\w*|la app\w*)|para que sirve (ocean buddy|la app\w*|esta app\w*))\b/,
      text: ['Ocean Buddy, c’est ton guide des spots de mer : surf, plongée, snorkeling, kitesurf, baignade, paddle et kayak. Tu y trouves les saisons, la sécurité, le guide de chaque pays et tes voyages.',
        'Moi, c’est Poulpy, son guide : demande-moi un spot, un pays ou un mois, et on commence.'],
      action: { label: 'Ouvrir Explorer', do: 'screen', screen: 'spots' } },
    /* v18, seconde passe : supprimer, restaurer ou renommer un voyage, revente des données, changement de téléphone (textes de
       support.html, privacy.html et de l’écran Voyages). */
    { id: 'supprimer-voyage', first: true, re: /\b((supprim\w*|effac\w*|enlev\w*|delete|deleting|remove|removing|erase|borrar|eliminar|quitar|restaur\w*|restore|undelete|recuper\w*) .{0,25}\b(voyages?|trips?|viajes?)|(voyages?|trips?|viajes?) .{0,15}\b(supprime\w*|efface\w*|deleted|removed|borrad[oa]s?|eliminad[oa]s?)|corbeille|trash|papelera)\b/,
      text: ['Dans ton voyage, touche « Supprimer ce voyage », sous « Le carnet de bord ». La suppression le place dans la corbeille : tu peux le restaurer depuis Voyages, rubrique Corbeille.',
        'L’effacement définitif est confirmé à part.'],
      action: { label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' } },
    { id: 'renommer-voyage', first: true, re: /^(?=.*\b(voyages?|trips?|viajes?)\b).*\b(renomm\w*|rebaptis\w*|changer (le |son )?nom|nom du voyage|modifier|changer (les |ses )?dates|rename|edit|change (the |its )?(name|dates)|renombrar|cambiar (el |su )?nombre|editar|cambiar (las |sus )?fechas)\b/,
      text: ['Dans ton voyage, touche « Modifier le voyage » : tu y changes son nom, sa destination et ses dates.'],
      action: { label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' } },
    { id: 'revente', first: true, re: /\b(revend\w*|vend\w* (mes|les|tes|nos) (donnees|infos)|sell\w* (my|your|our|user) (data|info\w*)|data (is |are )?(sold|for sale)|venden? (mis|tus|los|sus) datos|vend\w* mis datos|publicite ciblee|targeted ads)\b/,
      text: ['Non : tes données ne sont jamais vendues et ne servent à aucune publicité. Sans compte, elles restent sur ton appareil.',
        'La discussion n’est pas enregistrée : elle s’efface quand tu la relances ou quand tu fermes l’app.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'changer-appareil', first: true, re: /\b(chang\w* (de |d )(telephone|portable|tel|iphone|smartphone|appareil|mobile)|nouveau (telephone|portable|tel|iphone|smartphone)|new (phone|iphone|device)|(switch|chang)\w* (phones?|devices?)|another (phone|device)|autre (telephone|appareil)|cambi\w* de (movil|telefono|iphone|dispositivo)|(nuevo|otro) (movil|telefono|iphone|dispositivo)|perdre (mes|tous mes) (voyages|donnees|favoris)|lose (my|all my) (trips|data|favou?rites)|perder (mis|todos mis) (viajes|datos|favoritos)|transferer (mes|les) (donnees|voyages)|transfer (my|the) (data|trips))\b/,
      text: ['Tes voyages sont enregistrés sur cet appareil. Un compte gratuit et facultatif permet de sauvegarder ton activité et de la retrouver sur un autre appareil : il se trouve dans Réglages, sous Mon compte et sauvegarde, quand il est proposé.',
        'Pour garder une copie d’un voyage, le bouton « Exporter mon carnet (.json) » est dans le voyage, sous « Le carnet de bord ».'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'prix', first: true, re: /\b(c est (payant|gratuit)|(l app\w*|ocean buddy|cette app\w*|le compte) (est (elle |il )?|c est )?(payant\w*|gratuit\w*)|abonnements?|(combien|prix|tarif|cout\w*)\b.*\b(l app\w*|ocean buddy|abonnement)|(l app\w*|ocean buddy)\b.*\b(coute|prix|payant\w*|gratuit\w*)|faut (il )?payer|version (premium|payante|pro)|premium|subscriptions?|(is|are) (this|the|it|ocean buddy)( app)? free|free app|(how much|price|cost)\b.*\b(app|ocean buddy|subscription)|(app|ocean buddy)\b.*\b(cost|price|free|paid)|do i (have|need) to pay|in ?app purchases?|achats? integres?|compras (integradas|dentro de la app\w*)|suscripci\w+|(cuanto|precio)\b.*\b(app\w*|aplicacion|ocean buddy|suscripcion)|(la app\w*|la aplicacion|ocean buddy)\b.*\b(cuesta|gratis|gratuita|de pago)|es (gratis|gratuita|de pago)|hay que pagar)\b/,
      text: ['Le compte est gratuit et facultatif. Sans compte, l’app reste entièrement utilisable et tes données restent sur ton appareil.',
        'Pour le prix de l’app elle-même, regarde sa page sur l’App Store : je n’ai pas cette info dans mes fiches.'] },
    { id: 'notifications', first: true, geo: true, re: /\b(notifs?|notifications?|push notifications?|notifications? push|alerte moi|alertez moi|previens moi|prevenez moi|m alerter|me prevenir|m avertir|(envoyer|envoie|envoies|recevoir|avoir|mettre|creer|programmer) (moi )?(une |des )?(alertes?|notif\w*)|(une|des) alertes? (quand|si|pour|des que)|alert me|notify me|let me know when|(send|get|set|set up|receive) (me )?(an |any )?(alerts?|notifications?)|alerts? (when|if|for)|avis(a|as|ame|ar)|me avisas|notifica\w*|(una|unas|recibir|mandame|enviarme) (una )?alertas?|alertas? (cuando|si|para))\b/,
      text: ['Je ne peux pas t’envoyer d’alerte : je réponds seulement quand tu m’écris.',
        'Les conditions du jour se lisent dans l’onglet Conditions de chaque fiche, et tes spots favoris se retrouvent dans Profil, sous Mes spots.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'createur', first: true, re: /\b(qui (a|as) (cree|fait|developpe|code|invente|fabrique|concu|lance) (cette |l |ton |votre |le )?(app\w*|ocean buddy|site)|qui est (derriere|le createur|la creatrice|le fondateur|l auteur|le developpeur)|(createur|fondateur|developpeurs?|auteur|equipe) (de l app\w*|d ocean buddy|du site)|qui t a (cree|fait|invente|fabrique|code)|ton (createur|papa|pere)|c est qui thomas|qui est thomas|thomas c est qui|who (made|created|built|makes|develops|developed|founded|is behind) (this|the|ocean buddy|you|u)|who are the (developers?|creators?|founders?|makers)|who is (the )?(developer|creator|founder|thomas)|your (creator|maker|developer)|quien (creo|hizo|ha creado|ha hecho|desarrollo|fundo|esta detras de) (la |esta |tu )?(app\w*|aplicacion|ocean buddy)|quien es (el creador|el fundador|el desarrollador|thomas)|quien te (creo|hizo|ha creado|ha hecho))\b/,
      text: ['Ocean Buddy est créé par Thomas. Il lit chaque message envoyé par Parle-nous, et c’est avec eux qu’il choisit les prochaines nouveautés.',
        'Pour lui écrire, ouvre Parle-nous : c’est facultatif et sans compte.'],
      action: { label: 'Ouvrir Parle-nous', do: 'screen', screen: 'community' } },
    { id: 'partage-voyage', first: true, re: /\b(partag\w+ (mon|un|le|ce|mes|notre) (voyages?|itineraire|carnet)|exporter? (mon|un|le|mes|ce) (voyages?|carnet|itineraire)|envoyer (mon|un|le) (voyage|itineraire) a|share (my|a|the|our) (trip|itinerary)|export (my|a|the) (trip|itinerary|logbook)|send (my|a|the) trip|compart\w* (mi|un|el|nuestro) (viaje|itinerario)|exportar (mi|un|el) (viaje|cuaderno|itinerario))\b/,
      text: ['Dans un voyage, sous « Le carnet de bord », le bouton « Exporter mon carnet (.json) » crée un fichier avec ses étapes, ses dates et ses notes.',
        'Tu choisis ensuite si tu veux l’envoyer, et à qui. Ton voyage, lui, reste enregistré sur ton appareil.'],
      action: { label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' } },
    { id: 'partage-spot', first: true, geo: true, re: /\b(partag\w+ (un|ce|le|mon|des|les) spots?|envoyer (un|ce|le) spot|share (a|this|the|my) spot|send (a|this|the) spot|compart\w* (un|este|el|mi|los|mis|unos) spots?)\b/,
      text: ['Ouvre la fiche du spot : le bouton « Partager ce spot » est en haut de la photo, près du cœur.',
        'Pour un voyage entier, le bouton « Exporter mon carnet (.json) » se trouve dans le voyage, sous « Le carnet de bord ».'],
      action: { label: 'Ouvrir Explorer', do: 'screen', screen: 'spots' } },
    { id: 'carnet-sessions', first: true, re: /\b(carnet de sessions?|mes sessions?|noter (une|ma) session|j ai surfe ici|session (log|journal)|my sessions?|log (a|my) session|mis sesiones|registrar (una|mi) sesion|diario de sesiones)\b/,
      text: ['« Mon carnet de sessions » est dans Profil. Pour y noter une session, ouvre la fiche d’un spot et touche le bouton « J’ai surfé ici » (ou « J’ai plongé ici », « J’ai nagé ici »… selon le sport).'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'carnet', first: true, re: /\b(carnet de (voyages?|bord)|c est quoi le carnet|(travel|trip) (journal|logbook|notebook)|logbook|cuaderno de (viaje|bitacora)|bitacora)\b/,
      text: ['Dans un voyage, « Le carnet de bord » garde tes idées, tes bonnes adresses et tes envies. Il est enregistré sur ton appareil, et « Exporter mon carnet (.json) » en fait une copie.',
        'Sur une fiche de spot, « Ton carnet » garde une note perso : un accès à repérer, une adresse à essayer.'],
      action: { label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' } },
    { id: 'widget', first: true, re: /\b(widgets?|home ?screen widget|ecran verrouille|lock ?screen|apple watch|montre connectee|carplay)\b/,
      text: ['Je n’ai pas d’info sur un widget dans mes fiches. Tes favoris sont dans Profil, et les conditions du jour sur chaque fiche.',
        'Si l’idée te plaît, propose-la dans Parle-nous : chaque message est lu.'],
      action: { label: 'Ouvrir Parle-nous', do: 'screen', screen: 'community' } },
    { id: 'supprimer-compte', first: true, re: /\b((supprimer|effacer) (toutes |tout )?(mes|les) donnees|(delete|erase|remove) (all )?my data|(borrar|eliminar) (todos )?mis datos|(supprimer|effacer|fermer|cloturer) (mon|le|un|ton) compte|suppression (de|du) (mon )?compte|(delete|remove|close|erase) (my|the|an) account|(eliminar|borrar|cerrar) (mi|la|una) cuenta)\b/,
      text: ['Dans Profil, ouvre Réglages, puis Mon compte et sauvegarde : touche « Supprimer mon compte », puis confirme. Un nouveau code envoyé par e-mail peut t’être demandé.',
        'Ton compte et les données sauvegardées sont effacés. Les données de ton appareil restent en place, sauf si tu choisis aussi de les effacer.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'noter', first: true, re: /\b(note[rz]? (l app\w*|ocean buddy|cette app\w*)|laisser (une note|un avis sur l app ?store|des etoiles)|mettre (une note|des etoiles|5 etoiles)|(rate|review) (the|this|your) app|rate ocean buddy|write a review|leave a (review|rating)|(valorar|calificar|puntuar) (la|esta) app\w*|dejar una (resena|valoracion))\b/,
      text: ['Sur iPhone, le lien « Noter sur l’App Store » se trouve dans Parle-nous, et dans les Réglages sous À propos. Merci d’y penser !'],
      action: { label: 'Ouvrir Parle-nous', do: 'screen', screen: 'community' } },
    { id: 'poulpy-langues', first: true, re: /\b(tu parles (quelles?|combien de) langues?|quelles? langues? (tu parles|parles tu|comprends tu|tu comprends)|parles tu (anglais|espagnol|francais)|tu parles (anglais|espagnol|francais)|tu comprends (l anglais|l espagnol|le francais)|(what|which) languages? (do|can) you (speak|understand)|do you speak (english|french|spanish)|can you speak (english|french|spanish)|que idiomas (hablas|entiendes)|hablas (ingles|frances|espanol)|en que idiomas (hablas|puedo))\b/,
      text: ['Je comprends le français, l’anglais et l’espagnol, quelle que soit la langue de l’app.',
        'Pour changer la langue de l’app : dans Profil, ouvre Réglages puis Langue.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'favoris', first: true, re: /\b(favoris?|favs?|favou?rites?|favorit[oa]s?|mettre un coeur|(ajouter|retrouver|voir) mes spots|que j ai (likes?|aimes?|mis en favori)|spots? likes?|j ai like|(spots|places) i (liked|saved|hearted)|liked spots|saved spots|spots guardados|que (he )?guardado|que me gustaron)\b/,
      text: ['Touche le cœur d’un spot, sur sa carte ou sur sa fiche. Tes favoris se rangent dans Profil, sous Mes spots.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'voyages', re: /\b((comment|how|como)\b.*\b(voyage|trip|viaje)|creer un voyage|nouveau voyage|ajouter (au|a un|a mon) voyage|create a trip|new trip|add to (a|my) trip|crear un viaje|nuevo viaje|anadir (al|a un|a mi) viaje)\b/,
      text: ['Ouvre l’onglet Voyages et crée ton voyage : tu y ajoutes tes spots en étapes, tes dates et ta checklist. Depuis une fiche, le bouton « Ajouter à un voyage » fait la même chose.'],
      action: { label: 'Ouvrir mes voyages', do: 'screen', screen: 'trips' } },
    { id: 'langue', first: true, re: /\b((changer|change|mettre|passer|choisir|switch|set|cambiar|cambio|cambia|cambiarlo|poner|pongo)\b.*\b(langue|language|idioma|anglais|english|espagnol|spanish|espanol|francais|french|ingles|frances)|(langue|language|idioma) (de l app\w*|of the app|de la app\w*)|app (in|en) (english|french|spanish|anglais|francais|espagnol|ingles|frances|espanol))\b/,
      text: ['Dans Profil, ouvre Réglages puis Langue : français, anglais ou espagnol. L’app se recharge dans la langue choisie.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'unites', re: /\b(unites?|noeuds|fahrenheit|celsius|en pieds|units?|knots|in feet|unidades|nudos|en pies)\b/,
      text: ['Dans Réglages, sous Unités, tu choisis le vent en nœuds, la houle en pieds et les températures en °F.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'niveau', re: /\b((changer|modifier|regler|change|set|update|cambiar|cambio|modificar)\b.*\b(niveau|sport|activite|level|activity|nivel|deporte|actividad))\b/,
      text: ['Dans Profil, la rubrique Mon niveau règle ton sport et ton niveau. L’app s’adapte tout de suite, et moi aussi.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    /* Onglet Pays (3 déc. 2026) : « countries » ouvre l’onglet (poulpy-assistant.js) ; la vue Pays d’Explorer reste. */
    { id: 'pays', re: /\b((ou|where|donde)\b.*\b(pays|countr\w+|paises)|(liste|list|lista) (des|of|de) (pays|countries|paises)|tous les pays|all (the )?countries|todos los paises|onglet( des)? pays|countries tab|pestana (de )?paises)\b/,
      text: ['Les pays ont leur onglet, Pays : cherche un pays ou garde ceux qui sont en saison ce mois-ci. Chaque pays a sa page, avec son guide et ses spots.'],
      action: { label: 'Voir les pays', do: 'countries' } },
    { id: 'tampons', re: /\b(tampons?|stamps?|sellos?|(mon|my|mi) (passeport|passport|pasaporte)|carnet de tampons)\b/,
      text: ['Ouvrir la page d’un pays te donne son tampon. Ton passeport et tes tampons sont dans Profil.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'horsligne', re: /\b(hors (connexion|ligne)|sans (reseau|internet|connexion|wifi)|offline|no (internet|network|signal)|without (internet|network)|sin (conexion|internet|red|cobertura)|mode avion|airplane mode|modo avion)\b/,
      text: ['Sans réseau, je réponds quand même : tout est sur ton appareil. Les conditions du jour, elles, ont besoin du réseau. Sinon l’app montre le dernier relevé gardé, avec son heure.'] },
    { id: 'compte', re: /\b((?<!\b(je|j|on|tu|il|elle|nous|ne|n) )(?<!\b(je|j|on|tu|il|elle) ne )compte(?! (pas|plus|bien|vraiment|y|aller|partir|faire|rester|revenir|rentrer|nager|surfer|plonger)\b)|sauvegard\w*|me connecter|connexion|inscription|account|sign (in|up)|log ?in|backup|cuenta|copia de seguridad|iniciar sesion|registr\w+)\b/,
      text: ['Le compte est gratuit et facultatif. Sans compte, l’app reste entièrement utilisable et tes données restent sur ton appareil. Quand il est proposé, il se trouve dans Réglages, sous Mon compte et sauvegarde.'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    { id: 'avis', re: /\b(donner (mon|un) avis|ton avis|feedback|un bug|des bugs|bugs?|signaler (un|une)|report (a|an) (bug|issue|problem)|suggestion|sugerencia|(dar|doy|dejar|dejo|dando) (mi|una) opinion|opinar|un error|parle nous|contacter|contact)\b/,
      text: ['Une idée, un bug, un coup de cœur ? Dans Profil, touche « Donne ton avis », ou ouvre Parle-nous. C’est facultatif et sans compte.'],
      action: { label: 'Ouvrir Parle-nous', do: 'screen', screen: 'community' } },
    { id: 'confidentialite', re: /\b(confidentialite|vie privee|donnees personnelles|mes donnees|privacy|personal data|my data|privacidad|mis datos|(mes|my|mis) (messages|mensajes)|tu (gardes|enregistres|lis|stockes)|do you (store|keep|save|read)|guardas|tu te souviens|te souviens tu|tu te rappelles|tu as retenu|do you remember|remember what i|te acuerdas|recuerdas lo que|ce que j (ecris|tape)|what i (type|write)|lo que escribo|(is|it s|its) (this|it|that|the chat|my chat|what i type\w*)? ?private|c est prive|est ce prive|es privado)\b/,
      text: ['Je réponds sur ton appareil, à partir des fiches d’Ocean Buddy. Tes messages ne sont envoyés nulle part.',
        'La discussion n’est pas enregistrée : elle s’efface quand tu la relances ou quand tu fermes l’app.'] },
    { id: 'jouer', re: /\b(quiz|defis?|trophees?|badges?|mini ?jeux?|challenges?|trophies|mini ?games?|desafios?|retos?|trofeos?|minijuegos?)\b/,
      text: ['Le quiz, le mini-jeu et les défis sont dans Profil, sous Jouer. Tu y gagnes des XP.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'recherche', re: /\b(barre de recherche|rechercher un spot|chercher un spot|comment (chercher|rechercher|trouver un spot)|search (bar|for a spot)|how (do i|to) (search|find a spot)|buscar un spot|como busc\w+)\b/,
      text: ['Sur l’accueil, la barre « Où veux-tu aller ? » cherche un spot, une région ou un pays. Dans Explorer, tu filtres aussi par sport et par niveau.'],
      action: { label: 'Ouvrir Explorer', do: 'screen', screen: 'spots' } },
    { id: 'planete', re: /\b(planete|globe|la carte|map|planet|mapa|planeta|(onglet|ecran|page|menu|tab|screen|pestana|pantalla) explor\w+|explor\w+ (tab|screen)|a quoi sert explorer)\b/,
      text: ['Explorer s’ouvre sur la planète : fais-la tourner et touche une région pour voir ses spots. Tu peux aussi passer en Liste ou en Pays.'],
      action: { label: 'Ouvrir Explorer', do: 'screen', screen: 'spots' } },
    { id: 'fiche', re: /\b(onglets?|tabs?|pestanas?|que contient (une|la) fiche|what s (in|on) a spot page)\b/,
      text: ['Une fiche de spot a six onglets : Conditions, Le coin, Nature, Sécurité, Saisons et Préparer.'] },
    { id: 'style', re: /\b((changer|choisir|change|cambiar)\b.*\b(poulpy|tenue|style|look|outfit|aspecto)|tenues? de poulpy|ton (look|style)|your (look|outfit))\b/,
      text: ['Dans Profil, touche Poulpy en haut de l’écran : tu choisis son style parmi sept personnages, ou tu le laisses suivre ton activité.'],
      action: { label: 'Ouvrir mon profil', do: 'screen', screen: 'profile' } },
    { id: 'reglages', re: /\b(reglages?|parametres?|settings|ajustes|configuracion|reduire les animations|reduce (motion|animations)|reducir (las )?animaciones|(changer|change|cambiar) (mon |my |mi )?(prenom|name|nombre))\b/,
      text: ['Les Réglages sont dans Profil : ton prénom, ton sport et ton niveau, la langue, les unités et l’option « Réduire les animations ».'],
      action: { label: 'Ouvrir les réglages', do: 'settings' } },
    /* En dernier : les sujets précis passent d’abord (« télécharger pour le hors connexion » reste le sujet hors ligne). */
    { id: 'appareils', re: /\b(android|iphone|ipad|ios|windows|macos|linux|play store|google play|app ?store|tablettes?|tablets?|ordinateurs?|computers?|pc|sur (un |mon )?mac|on (a |my )?mac|telecharger|download\w*|installer|install\w*|descargar|instalar|(quel|which|que) (telephone|phone|telefono)|sur (mon|un|quel) (telephone|portable|ordi)|on my (phone|laptop)|en mi (telefono|movil|ordenador))\b/,
      text: ['Ocean Buddy se télécharge sur l’App Store. Sur un autre appareil, le site oceanbuddy.app s’ouvre dans un navigateur.'] }
  ];

  const byId = new Map(TOPICS.map(t => [t.id, t]));
  /* Question d’explication : « c’est quoi une baïne ? », « comment lire la météo ? », « what is a rip current? ». */
  const EXPLAIN = /\b(c est quoi|qu est ce qu\w*|ca veut dire|definition|explique\w*|comment|a quoi sert|what is|what s|whats|what are|what does|explain\w*|how (does|do|can|to)|que es|que son|que significa|explica\w*|como)\b/;
  function find(n) {
    const text = String(n || '');
    if (!text) return null;
    const help = HELP.find(t => t.re.test(text));
    if (help) return { kind: 'help', topic: help, explain: EXPLAIN.test(text) };
    const topic = TOPICS.find(t => t.re.test(text));
    return topic ? { kind: 'topic', topic, explain: EXPLAIN.test(text) } : null;
  }
  return {
    version: 3,
    topics: TOPICS, help: HELP, find, topic: id => byId.get(id) || null
  };
});
