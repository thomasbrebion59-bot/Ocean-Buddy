/* Ocean Buddy : « Apprendre » (onglet Tribu), modèle PUR (aucun accès au DOM ni au réseau).
   Huit leçons courtes, chacune une mini-story de 4 à 6 étapes. Forme convenue avec la session interface :
     { id, titre, niveau:'tous'|'debutant'|'intermediaire'|'expert', sports:[…], illustration:{url,alt,illustree:true}|null,
       brief, duree:'2 min', etapes:[{ titre, texte (≤ 160), schema:{module:'immersion'|'fieldGuide', cle} | media:{…} | rien,
       refs:[index dans source] }], astuces:[…], source:[{ publisher, url, consulted, langue }] }
   Règles tenues ici, vérifiées par tests/lecons-model.test.js :
   - textes français (le français est la clé de window.obT) : options.traduire les rend dans la langue choisie ;
   - chaque fait de sécurité porte refs vers une page d'organisme reconnu, lue le 8 déc. 2026 (consulted) ;
   - schémas : seules des clés qui existent dans spot-immersion.js / spot-immersion-model.js (module 'immersion' :
     'terrain', 'vent.offshore', 'vent.onshore', 'vent.cross', 'houle.height', 'houle.period', 'maree', 'eau', 'niveau')
     et field-guide.js (module 'fieldGuide' : 'checks.<sport>', 'sac.<objet>', 'bed.<fond>', 'vest') ;
   - combinaisons : mêmes paliers et mêmes mots que VisLeAvantModel.combi (PALIERS_COMBI, recalculés dans les tests) ;
   - illustration : scène illustrée de assets/apprendre/<id>.webp ; brief = sujet commandé, en anglais ;
   - i18n : scripts/i18n-extract.cjs ne scanne pas ce fichier (briefs anglais, éditeurs) et ajoute textes() tels quels. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.LeconsModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const NIVEAUX=['tous','debutant','intermediaire','expert'];
  const RANG={debutant:1,intermediaire:2,expert:3};
  const LANGS=['fr','en','es'];
  const TEXTE_MAX=160;
  const ETAPES_MIN=4,ETAPES_MAX=6;
  const CONSULTE='2026-12-08';
  /* Mêmes sports que VisLeAvantModel (SPORTS_COMBI) et SpotDataModel.SUIT_ACTS : la fiche n'y conseille une combinaison que là.
     La leçon « Choisir sa combinaison » est aussi rendue en paddle et en kayak (choc du froid, gilet, repère des 18 °C). */
  const SPORTS_COMBI=['surf','bodyboard','kitesurf','windsurf','wingfoil'];
  const TOUS_SPORTS=['surf','bodyboard','baignade','paddle','kayak','snorkeling','plongee','kitesurf','windsurf','wingfoil'];
  const SPORTS_VENT=['kitesurf','windsurf','wingfoil'];

  /* ---------- sources (pages lues le 8 déc. 2026) ---------- */
  const src=(publisher,url,langue)=>Object.freeze({publisher,url,consulted:CONSULTE,langue});
  const S={
    snsmBaines:src('Les Sauveteurs en Mer (SNSM)','https://www.snsm.org/conseil/plage-et-baignade/phenomene-des-baines-et-recommandations-pour-ne-pas-se-laisser-entrainer-par-ces-courants/','fr'),
    snsmCourants:src('Les Sauveteurs en Mer (SNSM)','https://www.snsm.org/conseil/plage-et-baignade/comment-ne-pas-se-laisser-entrainer-par-les-courants/','fr'),
    snsmDrapeaux:src('Les Sauveteurs en Mer (SNSM)','https://www.snsm.org/conseil/plage-et-baignade/les-drapeaux-la-plage/','fr'),
    snsmConseils:src('Les Sauveteurs en Mer (SNSM)','https://www.snsm.org/conseil/plage-et-baignade/nos-conseils-pour-profiter-de-la-plage-en-securite/','fr'),
    servicePublic:src('Service-Public.fr (Premier ministre)','https://www.service-public.gouv.fr/particuliers/actualites/A15715?lang=fr','fr'),
    sports:src('Ministère des Sports','https://www.sports.gouv.fr/activites-nautiques-1225','fr'),
    mer:src('Ministère de la Mer','https://www.mer.gouv.fr/en/node/210','fr'),
    meteoFrance:src('Météo-France','https://meteofrance.com/actualites-et-dossiers/actualites/une-puissante-houle-entraine-des-vagues-de-4-5-metres-partir-de','fr'),
    shom:src('Shom','https://diffusion.shom.fr/portail-horaires-des-marees.html','fr'),
    nwsCourants:src('National Weather Service (NOAA)','https://www.weather.gov/safety/dangerous-currents','en'),
    nwsFroid:src('National Weather Service (NOAA)','https://www.weather.gov/safety/coldwater','en'),
    nwsHoule:src('National Weather Service (NOAA)','https://forecast.weather.gov/glossary.php?word=swell','en'),
    noaaVagues:src('NOAA','https://www.noaa.gov/jetstream/ocean/waves','en'),
    noaaCourantsMaree:src('NOAA National Ocean Service','https://oceanservice.noaa.gov/education/tutorial_tides/tides01_intro.html','en'),
    coastguardMaree:src('HM Coastguard (Maritime and Coastguard Agency, GOV.UK)','https://www.gov.uk/government/news/tide-warning-after-2-rescues-in-2-hours','en'),
    noaaMarees:src('NOAA National Ocean Service','https://oceanservice.noaa.gov/facts/tidescurrents.html','en'),
    surfrider:src('Surfrider Foundation','https://www.surfrider.org/news/keeping-our-beaches-clean-this-fourth-of-july-and-beyond','en')
  };

  /* ---------- combinaisons : paliers de VisLeAvantModel.combi (eau en °C, valeur arrondie au dixième) ---------- */
  const PALIERS_COMBI=Object.freeze([
    {de:22.1,a:null,exemple:24,combi:'shorty ou lycra'},
    {de:21.1,a:22,exemple:21.5,combi:'shorty, lycra ou 3/2'},
    {de:17.1,a:21,exemple:19,combi:'3/2'},
    {de:17,a:17,exemple:17,combi:'3/2 ou 4/3 + chaussons'},
    {de:13,a:16.9,exemple:15,combi:'4/3 + chaussons'},
    {de:null,a:12.9,exemple:10,combi:'5/4 + chaussons/gants/cagoule'}
  ].map(Object.freeze));

  /* ---------- leçons ---------- */
  const im=cle=>({module:'immersion',cle}),fg=cle=>({module:'fieldGuide',cle});
  const e=(titre,texte,o={})=>({titre,texte,...o});
  /* Illustration de chaque leçon : scène commandée d'après son brief, vérifiée à l'œil (assets/apprendre/<id>.webp,
     1080 × 810). Toujours marquée « Scène illustrée ». */
  const L=(o)=>({illustration:{url:'assets/apprendre/'+o.id+'.webp',alt:'Scène illustrée',illustree:true},...o});
  const LECONS=[
    L({id:'securite-et-signaux',titre:'La sécurité et les signaux',niveau:'tous',sports:TOUS_SPORTS,duree:'3 min',
      brief:'A lifeguard tower on a sandy European beach with green and red-and-yellow flags flying, realistic photo, calm summer morning.',
      source:[S.snsmDrapeaux,S.servicePublic,S.snsmConseils,S.mer,S.nwsCourants],
      etapes:[
        e('Les drapeaux','Vert : baignade surveillée, sans danger apparent. Jaune : surveillée, mais dangereuse. Rouge : baignade interdite.',{refs:[0,1]}),
        e('Les autres drapeaux','Violet : pollution ou espèces dangereuses. Damier : zone de surf, baignade risquée. Triangle rouge : baignade interdite près d’un danger, comme une baïne.',{refs:[0,1]}),
        e('Surveillée ou non','Rouge et jaune : la zone surveillée. Drapeau baissé : les sauveteurs interviennent, plus personne ne surveille. Sans drapeau, le poste est fermé.',{refs:[0,1,2]}),
        e('Prévenir un proche','Ne pars pas seul et donne ton heure de retour à quelqu’un resté à terre.',{refs:[2]}),
        e('Les numéros en France','Sur la plage, appelle le 112. En mer, le 196 joint directement le CROSS ; à bord d’un bateau, la VHF canal 16.',{refs:[2,3]}),
        e('Ailleurs','Le 112 sert dans toute l’Europe, le 911 aux États-Unis. Ailleurs, demande le numéro au poste de secours ou à l’office de tourisme, avant d’entrer dans l’eau.',{refs:[3,4]})
      ],
      astuces:['Préfère les zones surveillées et baigne-toi entre les drapeaux rouge et jaune.','Au poste de secours, demande les dangers du jour : courants, météo, température de l’eau.']}),
    L({id:'courants-et-baines',titre:'Les courants et les baïnes',niveau:'tous',sports:TOUS_SPORTS,duree:'3 min',
      brief:'A calm channel of water between breaking waves on a wide Atlantic sandy beach, seen from the dunes, realistic photo.',
      source:[S.snsmBaines,S.nwsCourants,S.sports,S.snsmCourants],
      etapes:[
        e('La baïne','Une baïne est un creux dans le sable le long de la plage. Quand elle déborde, l’eau repart vers le large en formant un courant.',{refs:[0]}),
        e('Un calme trompeur','Une zone calme entre les vagues peut cacher un courant de sortie. Les courants se forment aussi près des jetées et des pontons.',{refs:[0,1,3]}),
        e('Pris dans le courant','Ne lutte pas : il t’épuise, mais ne t’entraîne pas sous l’eau. Reste calme, flotte sur le dos, garde la tête hors de l’eau et lève un bras.',{refs:[0,1]}),
        e('En sortir','Laisse-toi porter ou nage parallèlement à la plage pour sortir du courant, puis rejoins le bord là où les vagues déferlent.',{refs:[0,1]}),
        e('Avec une planche','Reste sur ta planche : elle te fait flotter. N’essaie pas de rentrer à la nage contre le courant et agite les bras pour alerter.',{refs:[2]}),
        e('Si quelqu’un est pris','Ne va pas le chercher seul sans formation. Alerte les sauveteurs ou appelle le 196 ou le 112, garde-le en vue et lance-lui un objet qui flotte.',{refs:[0,1]})
      ],
      astuces:['Prends un repère fixe à terre, un rocher ou un bâtiment, pour voir si tu dérives.']}),
    L({id:'lire-une-vague',titre:'Lire une vague',niveau:'debutant',sports:['surf','bodyboard'],duree:'2 min',
      brief:'A surfer sitting on the sand at dawn, board beside them, watching sets of waves roll in, realistic photo.',
      source:[S.noaaVagues,S.meteoFrance,S.servicePublic,S.sports],
      etapes:[
        e('La houle vient de loin','La houle naît d’un vent lointain puis voyage jusqu’à la côte. Plus ce vent est fort, long et étendu, plus elle grossit.',{refs:[0,1]}),
        e('La hauteur annoncée','La hauteur prévue n’est pas la plus grande vague du jour : certaines seront plus hautes. Près du bord, le fond les fait encore grandir.',{refs:[0,1],schema:im('houle.height')}),
        e('La période','La période est le temps entre deux vagues. Plus elle est longue, plus la houle porte d’énergie et plus elle déferle fort.',{refs:[1],schema:im('houle.period')}),
        e('Les séries','La houle arrive par groupes réguliers. Observe dix minutes depuis la plage avant d’y aller : tu verras le rythme des séries.',{refs:[0],schema:fg('checks.surf')}),
        e('Le pic et le retour','Repère où les vagues déferlent, où attendent les surfeurs et par où revenir. Au moindre doute, demande au poste de secours.',{refs:[2,3],schema:im('terrain')})
      ],
      astuces:['Pour débuter, reste dans les mousses ou les petites vagues.']}),
    L({id:'le-vent',titre:'Le vent : offshore, onshore, side',niveau:'tous',sports:['surf','bodyboard',...SPORTS_VENT,'paddle','kayak'],duree:'2 min',
      brief:'Flags and a wind sock blowing over an empty beach, kitesurfers far out on the water, realistic photo.',
      source:[S.sports,S.snsmConseils,S.nwsHoule,S.mer],
      etapes:[
        e('D’où il vient','Un vent annoncé « nord » vient du nord. Compare sa direction à celle de la plage : il est de terre, de mer ou de côté.'),
        e('Offshore, vent de terre','Il souffle de la terre vers le large. L’eau paraît calme, mais il t’éloigne de la côte et le retour peut devenir difficile.',{refs:[0,1],schema:im('vent.offshore')}),
        e('Onshore, vent de mer','Il souffle du large vers la plage. Il lève des vagues locales, moins régulières que la houle venue de loin.',{refs:[2],schema:im('vent.onshore')}),
        e('Side, vent de côté','Il souffle le long du rivage et te décale peu à peu. Garde un repère fixe à terre pour voir si tu dérives.',{refs:[3],schema:im('vent.cross')}),
        e('En kite','Ne sors jamais par vent de terre : il t’éloigne de la côte, et le retour peut devenir difficile.',{refs:[0,1]}),
        e('En paddle et en kayak','Avant de partir, renseigne-toi sur le vent qui pousse vers le large : au retour, il souffle contre toi.',{refs:[0]})
      ],
      astuces:['Regarde le vent sur toute la durée de ta sortie, pas seulement au départ.']}),
    L({id:'la-maree',titre:'La marée',niveau:'tous',sports:TOUS_SPORTS,duree:'2 min',
      brief:'The same rocky cove photographed at low tide and at high tide, side by side, realistic photo.',
      source:[S.noaaMarees,S.snsmBaines,S.shom,S.noaaCourantsMaree,S.coastguardMaree],
      etapes:[
        e('L’eau monte et descend','La marée fait monter et descendre le niveau de la mer, sous l’effet de la Lune et du Soleil.',{refs:[0],schema:im('maree')}),
        e('Elle crée des courants','La marée déplace aussi l’eau à l’horizontale. Ces courants sont prévisibles, mais parfois forts à l’entrée d’un estuaire, dans un goulet ou une passe.',{refs:[0,3]}),
        e('Le rivage change','La mer qui monte peut te couper la route, par exemple au pied d’une falaise. Repère ton accès et ton chemin de retour avant de partir.',{refs:[4]}),
        e('Marée et baïnes','La baïne est dangereuse à marée montante comme descendante. À marée descendante, tu peux rester bloqué sur un banc de sable.',{refs:[1]}),
        e('Les horaires officiels','En France, le Shom publie les horaires officiels. La pression de l’air peut décaler le niveau réel de plusieurs dizaines de centimètres.',{refs:[2]})
      ],
      astuces:['Note l’heure de la marée haute et de la marée basse avant de partir.']}),
    L({id:'etiquette-line-up',titre:'L’étiquette au line-up',niveau:'tous',sports:['surf','bodyboard'],duree:'2 min',
      brief:'A few surfers waiting their turn in a calm line-up at sunrise while one rides a wave alone, realistic photo.',
      source:[S.sports,S.mer],
      etapes:[
        e('La priorité','Le surfeur le plus à l’intérieur du déferlement, au plus près du pic, est prioritaire. S’il y a déjà quelqu’un sur la vague, tu ne pars pas.',{refs:[0]}),
        e('Garde ta planche','Quand une vague arrive, ne lâche pas ta planche, même en passant dessous : lâchée, elle peut blesser quelqu’un derrière toi.',{refs:[0,1]}),
        e('Face à un surfeur','S’il s’élance vers toi, signale-toi, garde ta planche en main et rame à contre-sens du déferlement, vers la mousse, pour passer derrière lui.',{refs:[1]}),
        e('Le leash','Surfe toujours avec un leash attaché à la cheville : ta planche reste près de toi après une chute.',{refs:[0,1],schema:fg('sac.leash')}),
        e('Ta place','Tant que tu débutes, reste dans les mousses ou les petites vagues et choisis un spot peu fréquenté.',{refs:[0]}),
        e('Hors des baignades','Le surf est interdit dans la zone de baignade surveillée. Repère les zones autorisées avant d’entrer dans l’eau.',{refs:[1,0]})
      ],
      astuces:['Quand tu tombes, protège ta tête avec tes bras.']}),
    L({id:'respecter-les-locaux',titre:'Respecter les locaux et le lieu',niveau:'tous',sports:TOUS_SPORTS,duree:'2 min',
      brief:'A traveling surfer greeting local surfers on a sandy path near a small fishing village, realistic photo, warm and respectful.',
      source:[S.sports,S.servicePublic,S.mer,S.surfrider],
      etapes:[
        e('Tu es invité','Les habitués connaissent le spot mieux que toi. Observe, salue, attends ton tour : la convivialité fait partie des règles.',{refs:[0]}),
        e('Demande conseil','Les sauveteurs du poste de secours connaissent les pièges du coin : courants, rochers, zones interdites. Une école ou un club aussi.',{refs:[1,0]}),
        e('Chacun sa zone','Baigneurs, surfeurs et kites ont souvent des zones séparées. Renseigne-toi sur les zones autorisées et respecte-les.',{refs:[2,0]}),
        e('Rien ne reste','Tout ce que tu apportes sur la plage repart avec toi. Ramasser un déchet en partant laisse le lieu plus propre.',{refs:[3]}),
        e('La nature d’ici','Un drapeau violet peut signaler une zone marine protégée, aux récifs et à la faune fragiles. Observe sans toucher et ne nourris pas les animaux.',{refs:[1]})
      ],
      astuces:['Les gens du coin savent quand le spot est bon : demande-leur, simplement.']}),
    L({id:'choisir-sa-combinaison',titre:'Choisir sa combinaison',niveau:'tous',sports:[...SPORTS_COMBI,'paddle','kayak'],duree:'2 min',
      brief:'Several wetsuits of different thicknesses hanging to dry outside a beach hut, booties and gloves below, realistic photo.',
      source:[S.nwsFroid,S.sports,S.mer],
      etapes:[
        e('L’eau, pas l’air','Choisis ta combinaison d’après l’eau, pas l’air : la fiche du spot la donne quand elle est connue. En surf, néoprène et casque sont conseillés.',{refs:[0,2],schema:im('eau')}),
        e('Eau chaude','Au-dessus de 22 °C : shorty ou lycra. Au-dessus de 21 °C et jusqu’à 22 °C : shorty, lycra ou 3/2.'),
        e('Eau tempérée','Au-dessus de 17 °C et jusqu’à 21 °C : 3/2. À 17 °C pile : 3/2 ou 4/3 + chaussons.'),
        e('Eau fraîche','De 13 °C à moins de 17 °C : 4/3 + chaussons. Sous 13 °C : 5/4 + chaussons/gants/cagoule.',{schema:fg('sac.combinaison')}),
        e('Le choc du froid','Le choc du froid peut couper le souffle dès l’entrée, même dans une eau à 25 °C. Il est aussi dangereux entre 10 et 15 °C que dans une eau glacée.',{refs:[0]}),
        e('Paddle et kayak','Porte un gilet : il augmente nettement tes chances de survie. En paddle sur un lac ou une rivière, combinaison isotherme dès que l’eau passe sous 18 °C.',{refs:[0,1]})
      ],
      astuces:['Ces paliers sont indicatifs : si tu as vite froid, prends un cran plus épais.']})
  ];
  /* Ordre de lecture : la sécurité d'abord, puis la lecture du spot, puis la vie à l'eau. */
  const ORDRE=LECONS.map(l=>l.id);

  /* ---------- API ---------- */
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const clone=v=>JSON.parse(JSON.stringify(v));
  const langOf=l=>LANGS.includes(l)?l:'fr';
  /* Rend une leçon prête à afficher : copie profonde, textes passés par traduire, sources de la langue d'abord. */
  function rendre(l,options){
    const o=isObj(options)?options:{},lang=langOf(o.lang);
    /* Une traduction qui échoue (exception, vide, autre type) laisse le français : la leçon reste lisible. */
    const t=typeof o.traduire==='function'?s=>{let r;try{r=o.traduire(s,lang);}catch(_){r=null;}return typeof r==='string'&&r.trim()?r:s;}:s=>s;
    const c=clone(l);
    c.titre=t(c.titre);c.duree=t(c.duree);
    c.etapes=c.etapes.map(x=>({...x,titre:t(x.titre),texte:t(x.texte)}));
    c.astuces=c.astuces.map(t);
    /* Les sources gardent leur ordre (refs pointe dedans) ; sourcesLangue les classe pour l'affichage. */
    const rang=s=>s.langue===lang?0:s.langue==='en'?1:2;
    c.sourcesLangue=c.source.map((s,i)=>i).sort((a,b)=>rang(c.source[a])-rang(c.source[b])||a-b);
    c.lang=lang;
    return c;
  }
  /* options : { sport, niveau, lang, traduire }.
     - sport connu : seules les leçons de ce sport ; inconnu ou absent : toutes ;
     - niveau : une leçon 'tous' convient à chacun ; une leçon de niveau supérieur au tien n'est pas rendue ; celles d'un niveau
       inférieur restent, après les autres ; sans niveau, tout est rendu ;
     - tri : ORDRE (la sécurité d'abord). */
  /* Filtre et tri seuls, sur n'importe quel tableau de leçons (exporté pour les tests : aucune leçon actuelle n'est
     intermédiaire ni experte). Rend les objets reçus, sans copie. */
  function filtrer(lecons,options){
    const o=isObj(options)?options:{},ls=Array.isArray(lecons)?lecons:[];
    const sport=typeof o.sport==='string'&&ls.some(l=>l.sports.includes(o.sport))?o.sport:null;
    const r=RANG[o.niveau]||0;
    const rangLecon=l=>RANG[l.niveau]||0;
    const ordre=l=>{const i=ORDRE.indexOf(l.id);return i<0?ORDRE.length:i;};
    return ls
      .filter(l=>!sport||l.sports.includes(sport))
      .filter(l=>!r||rangLecon(l)<=r)
      .map((l,i)=>({l,i,bas:r&&rangLecon(l)&&rangLecon(l)<r?1:0}))
      .sort((a,b)=>a.bas-b.bas||ordre(a.l)-ordre(b.l)||a.i-b.i)
      .map(x=>x.l);
  }
  function liste(options){
    const o=isObj(options)?options:{};
    return filtrer(LECONS,o).map(l=>rendre(l,o));
  }
  /* Palier de combinaison d'une température d'eau BRUTE (°C) : arrondie au dixième comme VisLeAvantModel.combi, puis
     classée. Les bornes de PALIERS_COMBI sont au dixième : ne jamais y comparer une valeur brute (22,04 tomberait entre deux). */
  function palier(t){
    if(typeof t!=='number'||!Number.isFinite(t))return null;
    const v=Math.round(t*10)/10;
    return PALIERS_COMBI.find(p=>(p.de===null||v>=p.de)&&(p.a===null||v<=p.a))||null;
  }
  function lecon(id,options){
    const l=LECONS.find(x=>x.id===id);
    return l?rendre(l,options):null;
  }
  /* Toutes les chaînes françaises à traduire (clés de window.obT). */
  function textes(){
    const s=new Set();
    for(const l of LECONS){s.add(l.titre);s.add(l.duree);for(const x of l.etapes){s.add(x.titre);s.add(x.texte);}l.astuces.forEach(a=>s.add(a));}
    return [...s];
  }
  const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  freeze(LECONS);
  return Object.freeze({NIVEAUX,LANGS,TEXTE_MAX,ETAPES_MIN,ETAPES_MAX,CONSULTE,SPORTS_COMBI,TOUS_SPORTS,ORDRE,SOURCES:S,PALIERS_COMBI,LECONS,
    SPORTS_VENT,liste,lecon,textes,filtrer,palier});
});
