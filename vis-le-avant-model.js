/* Ocean Buddy : « Vis-le avant », modèle PUR (aucun accès au DOM ni au réseau).
   Construit la story plein écran d'un spot : une liste de chapitres, chacun avec ses médias, ses faits et une phrase.
   Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md, section 4 (sources et replis) et ajouts du 8 déc. (C).
   Règles tenues ici, vérifiées par tests/vis-le-avant-model.test.js :
   - ordre et identifiants fixes : lieu, arrivee, eau, culture, moment, surprises, ils-y-etaient ;
   - un chapitre sans donnée n'est pas renvoyé (jamais d'écran vide) ; rien n'est inventé ni deviné ;
   - « surprises » : la jauge de danger est le premier fait ; un retour de membre ne retire jamais de prudence ;
   - « ils-y-etaient » : absent quand les retours sont fermés ; ouverts sans retour, une invitation à raconter ;
   - toute image générée est une scène (type « scene », illustree:true), annoncée seulement « Scène illustrée » (alt) ;
   - chaque média a les mêmes clés : type, url, alt, credit, licence, page, illustree (booléen), mode (chaîne ou null) ;
   - les crédits qui ne sont pas des noms (adresse postale, « ::::=UT=:::: », lien nu, modèle wiki, remerciement) sont
     nettoyés, la licence et la page source restent ;
   - texte de chapitre : 200 caractères au plus ; textes français (le français est la clé de window.obT), données dans
     la langue demandée quand elles existent (noms d'espèces, carnets et zones traduits). Les textes du catalogue
     (description, dangers, accès, conseil, faune) sont traduits par options.traduire (window.obT) AVANT d'être coupés :
     une phrase coupée n'est plus une clé de traduction.
   Sources (vrais globals du navigateur, lus par collecterSources) :
     SPOT_PHOTOS, SPOT_GALLERIES (photo-catalog.js) · OCEAN_PANORAMAS (spot-panoramas.js) · OCEAN_SCENES (spot-scenes.js)
     · BIOZONE, SPOT_ZONE, dangerGauge (app.js) · SpotFitModel (spot-fit-model.js) · OCEAN_SEASONS (home-feed.js).
   Globals qui ne sont PAS chargés au démarrage (aucun n'est dans index.html) : l'interface attend leur chargement avant
   d'appeler collecterSources, sinon des faits manquent (manquantes(sources) les liste) :
     · OCEAN_SPOT_GUIDES(_EN/_ES) : OceanSpotGuide.load() (spot-guide.js) ; OCEAN_CULTURE_ZONES(_EN/_ES) : chargés par
       spot-guide.js à l'ouverture d'une fiche (loadZones, interne : assets/data/culture-zones*.js) ;
     · OCEAN_CLIMATE, OCEAN_CLIMATE_LITE, OCEAN_ACCESS, OCEAN_WILDLIFE : OceanSpotData.load('climate'|'lite'|'access'|'wild')
       (spot-data.js).
   Chargés à la demande, sans global : assets/voyage/viewpoints.json (spot-voyage.js), assets/data/cultures.<langue>.json
   et country-guide.<langue>.json (cultures.js), la lecture des retours (OceanSpotRetoursModel.lireLecture) : l'interface
   les passe en second argument de collecterSources. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.VisLeAvantModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const ORDRE=['lieu','arrivee','eau','culture','moment','surprises','ils-y-etaient'];
  const TITRES={lieu:'Le lieu',arrivee:'Tu arrives',eau:'Dans l’eau',culture:'Les gens d’ici',moment:'Le bon moment',surprises:'À quoi t’attendre','ils-y-etaient':'Ils y étaient'};
  const TEXTE_MAX=200;
  const SCENE='Scène illustrée';
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
  /* Texte affiché sobre : sans émoji (le catalogue en glisse parfois dans ses phrases). */
  const sobre=v=>str(typeof v==='string'?v.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,''):v);
  const num=v=>typeof v==='number'&&Number.isFinite(v);
  const LANGS=['fr','en','es'];
  const langOf=l=>LANGS.includes(l)?l:'fr';

  /* ---------- textes courts ---------- */
  /* Coupe à la fin d'une phrase quand c'est possible, sinon au dernier mot, avec « … ». Jamais plus de max caractères. */
  function court(s,max=TEXTE_MAX){
    const t=sobre(s);if(!t)return '';
    if(t.length<=max)return t;
    const head=t.slice(0,max);
    const fin=Math.max(head.lastIndexOf('. '),head.lastIndexOf('! '),head.lastIndexOf('? '));
    if(fin>=max*0.5)return head.slice(0,fin+1).trim();
    /* Un point-virgule ferme aussi une idée : la phrase s'arrête là, avec un point. */
    const pv=Math.max(head.lastIndexOf(' ; '),head.lastIndexOf('; '));
    if(pv>=max*0.5)return head.slice(0,pv).trim().replace(/[\s,;:–—-]+$/,'')+'.';
    const sp=head.slice(0,max-1).lastIndexOf(' ');
    return (sp>max*0.5?head.slice(0,sp):head.slice(0,max-1)).replace(/[\s,;:–—-]+$/,'')+'…';
  }
  const majuscule=s=>s?s.charAt(0).toLocaleUpperCase('fr')+s.slice(1):s;
  /* Une valeur de donnée : chaîne, {t} (fichiers par langue) ou {fr,en,es} (sources). */
  function txt(v,lang){
    if(typeof v==='string')return str(v);
    if(!isObj(v))return '';
    if(typeof v.t==='string')return str(v.t);
    return str(v[lang])||str(v.fr)||'';
  }

  /* ---------- mois ---------- */
  const MOIS={fr:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],
    en:['January','February','March','April','May','June','July','August','September','October','November','December'],
    es:['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']};
  const moisValide=m=>Number.isInteger(m)&&m>=0&&m<=11;
  /* Mois 0-11 en clair : « septembre et octobre », « de novembre à mars », « mai, juillet et août ». */
  function moisEnClair(liste,lang){
    const l=[...new Set((liste||[]).filter(moisValide))].sort((a,b)=>a-b);if(!l.length)return '';
    const N=MOIS[langOf(lang)],ET=lang==='en'?' and ':lang==='es'?' y ':' et ';
    if(l.length===12)return lang==='en'?'all year round':lang==='es'?'todo el año':'toute l’année';
    const set=new Set(l),start=l.find(m=>!set.has((m+11)%12));
    if(start!==undefined){
      const run=[];let m=start;while(set.has(m)&&run.length<12){run.push(m);m=(m+1)%12;}
      if(run.length===l.length){
        if(run.length===1)return N[run[0]];
        if(run.length===2)return N[run[0]]+ET+N[run[1]];
        const a=N[run[0]],b=N[run[run.length-1]];
        return lang==='en'?a+' to '+b:lang==='es'?'de '+a+' a '+b:(/^[aeiouyéèêâîôûh]/i.test(a)?'d’':'de ')+a+' à '+b;
      }
    }
    const n=l.map(m=>N[m]);return n.slice(0,-1).join(', ')+ET+n[n.length-1];
  }
  /* Nombre de mois avant le prochain mois de saison (0 = ce mois-ci), null sans saison. */
  function moisAvant(saison,mois){
    if(!moisValide(mois))return null;
    const l=(saison||[]).filter(moisValide);if(!l.length)return null;
    return Math.min(...l.map(m=>(m-mois+12)%12));
  }

  /* ---------- crédits ---------- */
  /* Un crédit doit être un nom. On retire les adresses postales, les liens nus, les « (talk) » et les signatures
     brouillées (« ::::=UT=:::: ») ; un lien de profil donne le nom du compte quand il en contient un. */
  const ADRESSE=/\b\d{4,5}\b|\b(?:BP|CS|ZI|ZA|cedex|rue|avenue|boulevard|chemin|route|street|road)\b/i;
  /* Ce qui n'est pas un nom de personne ni d'organisme : une mention d'autorisation, un lien de parenté, l'anonymat. */
  const PAS_UN_NOM=/\b(?:erlaubnis|permission|mutter|vater|mother|father|unknown|inconnu|anonymous|anonyme|own work|travail personnel|eigenes werk)\b/i;
  function nettoyerCredit(v){
    let s=str(v);if(!s)return null;
    if(/:{2,}|=UT=|^[\W_]+$/.test(s))return null;
    s=s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
    /* Liens wiki : « [//commons… Nom] » et « [[Utilisateur:X|Nom]] » donnent leur libellé. */
    s=s.replace(/\[(?:https?:)?\/\/\S*\s+([^\]]+)\]/g,'$1').replace(/\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]/g,'$1');
    /* Modèle wiki (« Nom 20px|… ») et remerciement après « / » : seul le premier morceau est un nom. */
    if(s.includes('|'))s=s.split('|')[0];
    if(/\s\/\s/.test(s))s=s.split(/\s\/\s/)[0];
    s=s.replace(/\b\d+px\b/gi,' ').replace(/^\s*(?:\(c\)|©|copyright)\s*/i,'').replace(/,?\s*(?:some|all) rights reserved\b\.?/gi,' ')
      .replace(/\(\s*(?:CC[^)]*|public domain|domaine public)\)/gi,' ').replace(/\(\s*(?:https?:\/\/)?www\.[^)]*\)/gi,' ').replace(/(?<!\/\/)\bwww\.\S+/gi,' ')
      .replace(/^\s*(?:photo(?:graph|graphie)?\s+(?:by|de|par)|photo\s*:|by|par)\s+/i,'')
      /* Gabarits de Commons et de Flickr : « The original uploader was X at English Wikipedia », « X from Lisbon, Portugal »,
         « Flickr user: X », « (el:User:X) », « (WT-shared) X at wts wikivoyage ». */
      .replace(/^\s*(?:the )?original uploader was\s+/i,'').replace(/\s+at\s+(?:[A-Z][a-z]+\s+)?Wiki(?:pedia|media Commons|voyage)\b.*$/,'')
      .replace(/\s+at\s+wts wikivoyage\b.*$/i,'').replace(/^\s*(?:flickr\s+)?user\s*:\s*/i,'').replace(/\(\s*WT-shared\s*\)/gi,' ')
      .replace(/\([^()]*\b(?:User|Utilisateur|Usuario)\s*:[^()]*\)/gi,' ').replace(/\s+on flickr\s*$/i,'').replace(/\s+from\s+[^()]+$/,'');
    if(PAS_UN_NOM.test(s)||/^\s*note\s*:|\bthis (?:image|file|photo)\b/i.test(s))return null;
    const urls=s.match(/https?:\/\/\S+/g)||[];
    s=s.replace(/https?:\/\/\S+/g,' ').replace(/,?\s*user:\S+(?:\s*\([a-z]{2}\))?/gi,' ')
      .replace(/\((?:talk|discussion|discuter|disc\.)\)/gi,' ');
    /* Parenthèse avec une adresse postale : on garde le premier mot-clé (l'organisme), sans l'adresse. */
    s=s.replace(/\(([^()]*)\)/g,(m,inner)=>{
      if(!ADRESSE.test(inner))return m;
      const first=str(inner.split(/[,;]/)[0]);
      return first&&!ADRESSE.test(first)&&first.length<=40?'('+first+')':' ';
    });
    s=s.replace(/\s+/g,' ').replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g,'').replace(/\.$/,'').trim();
    /* « Nom (Ackles29) » : « Nom » est l'étiquette du formulaire, le nom est entre parenthèses. */
    const etiquette=/^(?:nom|name|auteur|author|autor)\s*(?:\(\s*([^()]+?)\s*\)|:\s*(.+))\s*$/i.exec(s.trim());
    if(etiquette)s=etiquette[1]||etiquette[2];
    if(!s&&urls.length){
      const u=urls[0];
      const m=/flickr\.com\/(?:photos|people)\/([A-Za-z][\w.-]{1,40})\/?/.exec(u)||/wiki\/(?:User|User_talk|Utilisateur|Usuario):([^/?#]+)/i.exec(u);
      if(m&&!/@/.test(m[1]))s=decodeURIComponent(m[1]).replace(/_/g,' ');
    }
    if(!s||s.length<2||(s.match(/[A-Za-zÀ-ÖØ-öø-ÿЀ-ӿ]/g)||[]).length<2||/@|:{2,}|[[\]|]/.test(s))return null;
    return s.length>80?court(s,80):s;
  }
  const licence=v=>{const s=str(v);return s&&!/^Illustration Ocean Buddy$/i.test(s)?s:null;};
  const page=v=>{const s=str(v);return /^https:\/\//i.test(s)?s:null;};

  /* ---------- médias ---------- */
  const estIllustration=p=>/-ia\.webp(?:[?#]|$)/i.test(str(p&&p.src))||/^Illustration Ocean Buddy$/i.test(str(p&&p.license));
  /* Toutes les clés du contrat, toujours présentes : illustree est un booléen, mode une chaîne ou null. */
  const media=(type,url,o)=>({type,url,alt:'',credit:null,licence:null,page:null,illustree:false,mode:null,...o});
  /* Une scène générée : alt « Scène illustrée », rien d'autre ; le titre éventuel va en légende. */
  function scene(url,legende){const m=media('scene',url,{alt:SCENE,illustree:true});if(str(legende))m.legende=str(legende);return m;}
  function mediaPhoto(p,nom){
    if(!isObj(p)||!str(p.src))return null;
    if(estIllustration(p))return scene(p.src);
    return media('photo',p.src,{alt:str(p.label)||str(p.caption)||nom||'',credit:nettoyerCredit(p.author),licence:licence(p.license),page:page(p.source)});
  }
  function photosDe(id,src){
    const seen=new Set(),main=isObj(src.photos)?src.photos[id]:null,gal=isObj(src.galeries)&&Array.isArray(src.galeries[id])?src.galeries[id]:[];
    return [main,...gal].filter(p=>isObj(p)&&str(p.src)&&!seen.has(p.src)&&seen.add(p.src));
  }
  const titreFichier=t=>str(t).replace(/\.(jpe?g|png|tiff?|webp)$/i,'').replace(/_/g,' ');
  function mediaPano(p){
    if(!isObj(p)||!/^https:\/\//.test(str(p.url)))return null;
    return media('pano',p.url,{alt:titreFichier(p.title),credit:nettoyerCredit(p.author),licence:licence(p.license),page:page(p.page),mode:p.mode==='sphere'?'sphere':'wide'});
  }
  /* Points de vue (assets/voyage/viewpoints.json) : [genre, lat, lon, cap, nom, source, chemin, largeur, auteur, licence]. */
  const VUES={parking:'Le parking',centre:'Autour du spot',plage:'La plage',vue:'Le point de vue',jetee:'Sur la jetée',bord:'Au bord de l’eau',pano:'Panorama 360°',eau:'Dans l’eau',sous:'Sous l’eau'};
  const VUES_ORDRE=Object.keys(VUES);
  function mediaVue(r){
    if(!Array.isArray(r)||!VUES[r[0]]||!num(r[1])||!num(r[2]))return null;
    /* alt : le libellé français seul (clé de window.obT) ; le nom propre du lieu va en légende, sans traduction. */
    const [k,lat,lon,cap,nom,src,chemin,largeur,auteur,lic]=r,alt=VUES[k],extra=str(nom)?{legende:str(nom)}:{};
    if(src==='g')return media('vue',`https://www.google.com/maps?layer=c&cbll=${lat},${lon}&cbp=12,${num(cap)?cap:0},0,0,0&output=svembed`,{alt,credit:'Vue Google',mode:'google',genre:k,...extra});
    if(typeof chemin!=='string'||!/^[0-9a-f]\/[0-9a-f]{2}\/[^/]+$/.test(chemin))return null;
    const file=encodeURIComponent(chemin.split('/').pop().replace(/ /g,'_')),dir=chemin.split('/').slice(0,2).join('/');
    const url=num(largeur)&&largeur>1920?`https://upload.wikimedia.org/wikipedia/commons/thumb/${dir}/${file}/1920px-${file}`:`https://upload.wikimedia.org/wikipedia/commons/${dir}/${file}`;
    return media('vue',url,{alt,credit:nettoyerCredit(auteur),licence:licence(lic),page:'https://commons.wikimedia.org/wiki/File:'+file,mode:'sphere',genre:k,...extra});
  }
  function vuesDe(id,src){
    const d=isObj(src.viewpoints)&&isObj(src.viewpoints.s)?src.viewpoints.s[id]:null;
    return (d&&Array.isArray(d.p)?d.p:[]).map(mediaVue).filter(Boolean).sort((a,b)=>VUES_ORDRE.indexOf(a.genre)-VUES_ORDRE.indexOf(b.genre));
  }
  const scenesDe=(id,src)=>isObj(src.scenes)&&Array.isArray(src.scenes[id])?src.scenes[id]:[];
  /* Les scènes des 10 spots illustrés : 0 « Arrivée », 1 « Au bord de l'eau », 2 « Dans l'eau ». */
  function sceneN(id,src,i){const s=scenesDe(id,src)[i];return isObj(s)&&str(s.src)?scene(s.src):null;}
  const sansDoublon=l=>{const vu=new Set();return l.filter(m=>m&&!vu.has(m.url)&&vu.add(m.url));};

  /* ---------- données du spot ---------- */
  function guideDe(spot,src,lang){
    const g=isObj(src.guide)?src.guide:{},tr=lang==='en'?src.guideEn:lang==='es'?src.guideEs:null;
    const base=isObj(g.spots)?g.spots[spot.id]:null,over=isObj(tr)&&isObj(tr.spots)?tr.spots[spot.id]:null;
    const pays=isObj(g.countries)?g.countries[spot.country]:null,paysTr=isObj(tr)&&isObj(tr.countries)?tr.countries[spot.country]:null;
    const pick=(o,courte,longue)=>isObj(o)?(o[courte]!==undefined?o[courte]:o[longue]):undefined;
    const champ=(courte,longue)=>pick(over,courte,longue)??pick(base,courte,longue);
    const champPays=k=>(isObj(paysTr)&&paysTr[k]!==undefined?paysTr[k]:isObj(pays)?pays[k]:undefined);
    return {ambiance:str(champ('v','vibe')),hello:champ('h','hello')||champPays('hello'),food:champ('f','food')||champPays('food'),
      respect:str(champ('r','respect'))||str(champPays('respect')),autour:pick(base,'a','around')};
  }
  function eauDuMois(id,src,mois){
    const c=isObj(src.climat)&&isObj(src.climat.spots)?src.climat.spots[id]:null;
    if(c&&Array.isArray(c.sea)&&num(c.sea[mois]))return c.sea[mois];
    const l=isObj(src.climatLite)?src.climatLite[id]:null;
    return Array.isArray(l)&&Array.isArray(l[0])&&num(l[0][mois])?l[0][mois]:null;
  }
  function eauAnnee(id,src){
    const c=isObj(src.climat)&&isObj(src.climat.spots)?src.climat.spots[id]:null;
    if(c&&Array.isArray(c.sea)&&c.sea.length===12&&c.sea.every(num))return c.sea.map(v=>Math.round(v));
    const l=isObj(src.climatLite)?src.climatLite[id]:null;
    return Array.isArray(l)&&Array.isArray(l[0])&&l[0].length===12&&l[0].every(num)?l[0].slice():null;
  }
  /* Combinaison selon l'eau du mois, sur la valeur BRUTE (12,6 °C donne une 5/4, pas une 4/3) : mêmes seuils que
     spot-data-model.js (wetsuit) et mêmes textes que la fiche (spot-data.js, SUIT_TXT), déjà clés de window.obT. */
  function combi(t){
    if(!num(t))return null;
    const v=Math.round(t*10)/10;
    if(v>22)return 'shorty ou lycra';if(v>21)return 'shorty, lycra ou 3/2';if(v>17)return '3/2';if(v===17)return '3/2 ou 4/3 + chaussons';
    return v>=13?'4/3 + chaussons':'5/4 + chaussons/gants/cagoule';
  }
  /* La fiche ne conseille une combinaison que pour ces sports (SpotDataModel.SUIT_ACTS) ; attente-model.js aussi. */
  const SPORTS_COMBI=['surf','bodyboard','kitesurf','windsurf','wingfoil'];
  const avecCombi=spot=>Array.isArray(spot.sports)&&spot.sports.some(x=>SPORTS_COMBI.includes(x));
  function saisonDe(id,src){
    const s=isObj(src.saisons)?src.saisons[id]:null;
    return Array.isArray(s)?[...new Set(s.filter(moisValide))].sort((a,b)=>a-b):[];
  }
  function aeroport(id,src){
    const a=isObj(src.acces)&&isObj(src.acces.spots)?src.acces.spots[id]:null,r=a&&Array.isArray(a.ap)?a.ap[0]:null;
    if(!Array.isArray(r)||!str(r[0])||!num(r[3]))return null;
    return {code:str(r[0]),ville:str(r[2])||str(r[1]),km:Math.round(r[3])};
  }
  const NIVEAUX={debutant:'Débutant',intermediaire:'Intermédiaire',expert:'Confirmé',variable:'Variable'};

  /* ---------- 1. Le lieu ---------- */
  function chapitreLieu(spot,src,ctx){
    const reelles=photosDe(spot.id,src).filter(p=>!estIllustration(p)&&p.view!=='underwater').map(p=>mediaPhoto(p,spot.name));
    const panos=(isObj(src.panoramas)&&Array.isArray(src.panoramas[spot.id])?src.panoramas[spot.id]:[]).map(mediaPano);
    const belvederes=ctx.vues.filter(v=>v.genre==='vue'||v.genre==='pano');
    const illus=photosDe(spot.id,src).filter(estIllustration).map(p=>mediaPhoto(p,spot.name));
    const bord=sceneN(spot.id,src,1);
    let medias=sansDoublon([...reelles,...panos,...belvederes]);
    /* Repli : la scène « Au bord de l'eau », puis l'illustration de couverture. Les spots illustrés gardent leur scène en bonus. */
    medias=sansDoublon(medias.length?[...medias,bord]:[bord,...illus]).slice(0,6);
    const texte=court(ctx.guide.ambiance||ctx.tr(spot.desc));
    const fond=str(spot.sky)&&str(spot.sea)?{ciel:spot.sky,mer:spot.sea}:null;
    if(!medias.length&&!texte&&!fond)return null;
    const sources=[];if(reelles.length||panos.length)sources.push('Wikimedia Commons');if(belvederes.some(v=>v.mode==='google'))sources.push('Google Street View');
    if(ctx.guide.ambiance)sources.push('carnet Ocean Buddy');
    const out={id:'lieu',titre:TITRES.lieu,etat:medias.some(m=>!m.illustree)&&texte?'plein':'leger',medias,faits:[],texte,source:sources.join(', ')||'Ocean Buddy'};
    if(!medias.length&&fond)out.fond=fond;
    return out;
  }

  /* ---------- 2. Tu arrives ---------- */
  function chapitreArrivee(spot,src,ctx){
    const vues=ctx.vues.filter(v=>['parking','centre','plage','jetee','bord'].includes(v.genre)).slice(0,4);
    const medias=sansDoublon([...vues,sceneN(spot.id,src,0)]);
    const visit=isObj(spot.visit)?spot.visit:{};
    const faits=[];
    const parking=isObj(visit.parking)?court(ctx.tr(visit.parking.t),110):'';
    if(parking)faits.push({ic:'carte',label:'Parking',valeur:parking});
    const ap=aeroport(spot.id,src);
    if(ap)faits.push({ic:'g-compass',label:'Aéroport le plus proche',valeur:`${ap.ville} (${ap.code}) · ${ap.km} km`});
    const brief=ctx.paysGuide&&isObj(ctx.paysGuide.brief)?ctx.paysGuide.brief:null,conduite=brief?txt(brief.driving,ctx.lang):'';
    if(conduite)faits.push({ic:'g-compass',label:'On roule',valeur:conduite});
    const texte=isObj(visit.access)?court(ctx.tr(visit.access.t)):'';
    if(!medias.length&&!faits.length&&!texte)return null;
    const out={id:'arrivee',titre:TITRES.arrivee,etat:medias.some(m=>!m.illustree)?'plein':'leger',medias,faits,texte,
      source:[vues.some(v=>v.mode==='google')?'Google Street View':'',vues.some(v=>v.mode==='sphere')?'Wikimedia Commons':'',ap?'OurAirports':'',texte||parking?'repères pratiques sourcés':''].filter(Boolean).join(', ')||'Ocean Buddy'};
    if(!vues.length&&spot.coords&&num(spot.coords.lat)&&num(spot.coords.lon))out.carte={lat:spot.coords.lat,lon:spot.coords.lon};
    return out;
  }

  /* ---------- 3. Dans l'eau ---------- */
  /* Crédit iNaturalist : « (c) Nom (CC BY) ». Sans licence lisible, la photo n'est pas reprise. */
  function creditEspece(c){
    const m=/^\(c\)\s*([\s\S]+?)\s*\((CC[^)]*|CC0)\)\s*(?:,.*)?$/.exec(str(c));
    return m?{credit:nettoyerCredit(m[1]),licence:m[2].trim()}:null;
  }
  function especes(spot,src,lang,max=5){
    const w=isObj(src.faune)?src.faune:null,s=w&&isObj(w.spots)?w.spots[spot.id]:null;
    if(!s||!Array.isArray(s.sp)||!isObj(w.taxa))return [];
    const out=[],autres=[];
    for(const [tid] of s.sp){
      const t=w.taxa[tid];if(!isObj(t)||!Array.isArray(t.p)||!/^https:\/\//.test(str(t.p[0])))continue;
      const cr=creditEspece(t.p[1]);if(!cr)continue;
      /* Nom dans la langue demandée d'abord (l'espagnol prend l'anglais) ; les autres complètent seulement s'il en manque. */
      const propre=str(lang==='fr'?t.fr:t.en),nom=propre||str(t.fr)||str(t.en)||str(t.s);if(!nom)continue;
      (propre?out:autres).push(media('photo',t.p[0],{alt:nom,credit:cr.credit,licence:cr.licence,page:'https://www.inaturalist.org/taxa/'+encodeURIComponent(tid),legende:nom,espece:true}));
      if(out.length>=max)break;
    }
    return out.concat(autres).slice(0,max);
  }
  /* Faune par zone biologique (app.js, BIOZONE et SPOT_ZONE), sans photo : « Typique de ce milieu ». Même règle que
     renderFaune : les espèces propres à Hawaï ne s'affichent que sur les spots hawaïens. */
  function fauneDuMilieu(spot,src){
    const z=isObj(src.biozones)&&isObj(src.spotZone)?src.biozones[src.spotZone[spot.id]]:null;
    if(!isObj(z)||!Array.isArray(z.sp))return [];
    const hawaii=/hawa/i.test(str(spot.loc)+' '+str(spot.name));
    return z.sp.filter(x=>Array.isArray(x)&&str(x[0])&&(hawaii||!/d['’]Hawa/i.test(x[0]))&&x[2]!=='a'&&x[2]!=='c').slice(0,3)
      .map(x=>({ic:x[2]==='m'?'mammifere':x[2]==='r'?'reptile':x[2]==='o'?'oiseau':x[2]==='i'?'invertebre':'poisson',label:'Typique de ce milieu',valeur:str(x[0])}));
  }
  function chapitreEau(spot,src,ctx){
    const vuesEau=ctx.vues.filter(v=>v.genre==='eau'||v.genre==='sous');
    const sousLeau=photosDe(spot.id,src).filter(p=>p.view==='underwater'&&!estIllustration(p)).map(p=>mediaPhoto(p,spot.name));
    const sc=sceneN(spot.id,src,2),esp=especes(spot,src,ctx.lang);
    const milieu=esp.length?[]:fauneDuMilieu(spot,src);
    if(!vuesEau.length&&!sousLeau.length&&!sc&&!esp.length&&!milieu.length)return null;
    const medias=sansDoublon([...vuesEau,...sousLeau,sc,...esp]);
    const faits=[];
    const t=moisValide(ctx.mois)?eauDuMois(spot.id,src,ctx.mois):null;
    if(num(t)){
      faits.push({ic:'temperature',label:'Eau, moyenne du mois',valeur:`${Math.round(t)} °C`});
      if(avecCombi(spot))faits.push({ic:'materiel',label:'Combinaison conseillée',valeur:combi(t)});
    }
    faits.push(...milieu);
    const fauna=str(ctx.tr(spot.fauna));
    const commons=sousLeau.length||vuesEau.some(v=>v.mode!=='google'),google=vuesEau.some(v=>v.mode==='google');
    const out={id:'eau',titre:TITRES.eau,etat:(vuesEau.length||sousLeau.length||esp.length)&&faits.length?'plein':'leger',medias,faits,
      texte:fauna?court(majuscule(fauna)):'',
      source:[esp.length?'iNaturalist':'',commons?'Wikimedia Commons':'',google?'Google Street View':'',num(t)?'NOAA OISST':'',milieu.length?'zones biologiques Ocean Buddy':''].filter(Boolean).join(', '),
      lien:{id:'comprendre',label:'Comprendre'}};
    if(esp.length)out.especes=esp.length;
    return out;
  }

  /* ---------- 4. Les gens d'ici ---------- */
  const ZONE_LABEL={gout:'À goûter',fete:'La fête',mot:'Le mot du coin',coutume:'La coutume',lieu:'À voir'};
  const ZONE_IC={gout:'g-food',fete:'g-calendar',mot:'g-speech',coutume:'g-respect',lieu:'g-patrimoine'};
  /* Zone de culture (OCEAN_CULTURE_ZONES compact : f = [genre, titre, texte, mois 1-12, url, éditeur, consulté, image]),
     titres et textes traduits quand la traduction existe. */
  function zoneDe(spot,src,lang){
    const d=isObj(src.cultureZones)?src.cultureZones:null,id=d&&isObj(d.spots)&&!spot.custom?d.spots[spot.id]:null,z=id&&isObj(d.zones)?d.zones[id]:null;
    if(!isObj(z)||!Array.isArray(z.f)||!z.f.length)return null;
    const tr=lang==='en'?src.cultureZonesEn:lang==='es'?src.cultureZonesEs:null,t=isObj(tr)&&isObj(tr.zones)?tr.zones[id]:null;
    /* La traduction est prise à l'index D'ORIGINE du fait (avant le filtre), sinon elle glisserait sur le fait suivant. */
    const faits=z.f.map((f,i)=>[f,i]).filter(([f])=>Array.isArray(f)&&ZONE_LABEL[f[0]]&&str(f[1])).map(([f,i])=>{
      const x=t&&Array.isArray(t.f)&&Array.isArray(t.f[i])&&str(t.f[i][0])&&str(t.f[i][1])?t.f[i]:null;
      return {genre:f[0],titre:x?str(x[0]):str(f[1]),texte:x?str(x[1]):str(f[2]),mois:Array.isArray(f[3])?f[3].filter(m=>Number.isInteger(m)&&m>=1&&m<=12):[],
        url:page(f[4]),editeur:str(f[5]),image:typeof f[7]==='string'&&/^[a-z0-9-]+$/.test(f[7])?f[7]:null};
    });
    return faits.length?{nom:str(t&&t.n)||str(z.n),faits}:null;
  }
  /* Illustrations des zones voisines : même région d'abord, puis même pays, à 600 km au plus, la plus proche en tête
     (distance mesurée par les spots de chaque zone, src.coords = COORDS). Sans position connue, la région seule compte. */
  const VOISIN_MAX_KM=600;
  function km(a,b){const r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r,x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(x)));}
  const pos=p=>isObj(p)&&num(p.lat)&&num(p.lon)?p:null;
  function illusVoisines(spot,src,lang){
    const d=isObj(src.cultureZones)?src.cultureZones:null;if(!d||!isObj(d.zones)||spot.custom)return [];
    const propre=isObj(d.spots)?d.spots[spot.id]:null,ici=propre&&isObj(d.zones[propre])?d.zones[propre]:null;
    const region=ici?str(ici.r):'',pays=(ici&&str(ici.c))||str(spot.country);
    const moi=pos(spot.coords)||(isObj(src.coords)?pos(src.coords[spot.id]):null);
    const spotsDe={};if(isObj(d.spots))for(const [s,z] of Object.entries(d.spots))(spotsDe[z]=spotsDe[z]||[]).push(s);
    const tr=lang==='en'?src.cultureZonesEn:lang==='es'?src.cultureZonesEs:null;
    const cand=[];
    for(const [id,z] of Object.entries(d.zones)){
      if(id===propre||!isObj(z)||!Array.isArray(z.f))continue;
      const memeRegion=!!region&&str(z.r)===region&&str(z.c)===pays,memePays=!!pays&&str(z.c)===pays;
      if(!memeRegion&&!memePays)continue;
      let dist=null;
      if(moi&&isObj(src.coords))for(const s of spotsDe[id]||[]){const p=pos(src.coords[s]);if(p){const k=km(moi,p);if(dist===null||k<dist)dist=k;}}
      if(!memeRegion&&(dist===null||dist>VOISIN_MAX_KM))continue;
      const t=isObj(tr)&&isObj(tr.zones)?tr.zones[id]:null;
      z.f.forEach((f,i)=>{if(Array.isArray(f)&&typeof f[7]==='string'&&/^[a-z0-9-]+$/.test(f[7])){
        const x=t&&Array.isArray(t.f)&&Array.isArray(t.f[i])&&str(t.f[i][0])?t.f[i]:null;
        cand.push({image:f[7],titre:x?str(x[0]):str(f[1]),zone:str(t&&t.n)||str(z.n),rang:memeRegion?0:1,dist:dist===null?0:dist});}});
    }
    return cand.sort((a,b)=>a.rang-b.rang||a.dist-b.dist);
  }
  function culturesPays(spot,src){
    const c=isObj(src.cultures)?(isObj(src.cultures.countries)?src.cultures.countries:src.cultures):null;
    return c&&isObj(c[spot.country])?c[spot.country]:null;
  }
  function chapitreCulture(spot,src,ctx){
    if(spot.custom)return null;
    const lang=ctx.lang,zone=zoneDe(spot,src,lang),pays=culturesPays(spot,src),g=ctx.guide;
    const faits=[],medias=[];
    const zf=k=>zone?zone.faits.find(f=>f.genre===k):null;
    const hello=Array.isArray(g.hello)?str(g.hello[0]):'';
    const mot=zf('mot');
    /* En français, « Bonjour : Bonjour » n'apprend rien : la carte est omise (elle reste utile dans les autres langues). */
    const inutile=(label,v)=>lang==='fr'&&v.toLocaleLowerCase('fr')===label.toLocaleLowerCase('fr');
    if(hello&&!inutile('Bonjour',hello))faits.push({ic:'g-speech',label:'Bonjour',valeur:hello});
    else if(mot)faits.push({ic:'g-speech',label:'Le mot du coin',valeur:mot.titre});
    const merci=pays&&isObj(pays.thanks)?str(pays.thanks.word):'';
    if(merci&&!inutile('Merci',merci))faits.push({ic:'g-speech',label:'Merci',valeur:merci});
    const gout=zf('gout'),plat=gout?gout.titre:Array.isArray(g.food)?str(g.food[0]):'';
    if(plat)faits.push({ic:'g-food',label:'À goûter',valeur:plat});
    const fete=zf('fete');
    /* Seulement la fête de la zone : la grande fête du pays (le carnaval de Dunkerque, Mardi Gras de La Nouvelle-Orléans)
       se tient souvent loin du spot et passerait pour locale. */
    if(fete)faits.push({ic:'g-calendar',label:'La fête',valeur:fete.mois.length?`${fete.titre} · ${moisEnClair(fete.mois.map(m=>m-1),lang)}`:fete.titre});
    for(const k of ['coutume','lieu']){const f=zf(k);if(f&&faits.length<5)faits.push({ic:ZONE_IC[k],label:ZONE_LABEL[k],valeur:f.titre});}
    if(zone)for(const f of zone.faits)if(f.image&&medias.length<3)medias.push(scene('assets/fiche/faits/'+f.image+'.webp',f.titre));
    /* Zone sans illustration : celles d'une zone voisine (même région d'abord, puis même pays), légendées avec le nom de
       cette zone pour ne jamais faire passer une scène d'ailleurs pour une scène du spot. */
    if(!medias.length)for(const v of illusVoisines(spot,src,lang))if(medias.length<3)medias.push(scene('assets/fiche/faits/'+v.image+'.webp',`${v.titre} (${v.zone})`));
    /* Le bon geste ; s'il redit le conseil du catalogue (déjà dans « À quoi t'attendre »), il n'est pas répété. */
    const texte=sobre(g.respect)&&sobre(g.respect)!==sobre(ctx.tr(spot.tip))&&sobre(g.respect)!==sobre(spot.tip)?court(g.respect):'';
    if(!faits.length&&!texte&&!medias.length)return null;
    const editeurs=zone?[...new Set(zone.faits.map(f=>f.editeur).filter(Boolean))].slice(0,3):[];
    return {id:'culture',titre:TITRES.culture,etat:faits.length>=2&&(medias.length||texte)?'plein':'leger',medias,faits:faits.slice(0,5),texte,
      source:zone?(editeurs.length?editeurs.join(', '):zone.nom):'carnet Ocean Buddy et fiches pays sourcées',
      zone:zone?zone.nom:null};
  }

  /* ---------- 5. Le bon moment ---------- */
  function chapitreMoment(spot,src,ctx){
    const saison=saisonDe(spot.id,src),eau=eauAnnee(spot.id,src);
    if(!saison.length&&!eau)return null;
    const lang=ctx.lang,faits=[];
    const annee=Array.from({length:12},(_,m)=>({mois:m,saison:saison.includes(m),eau:eau?eau[m]:null,courant:m===ctx.mois}));
    let texte='';
    if(saison.length){
      faits.push({ic:'saison',label:'Pleine saison',valeur:majuscule(moisEnClair(saison,lang))});
      const n=moisAvant(saison,ctx.mois);
      if(n===0)texte='C’est maintenant la pleine saison ici.';
      else if(n===1)texte='Dans 1 mois, c’est la pleine saison ici.';
      else if(num(n))texte=`Dans ${n} mois, c’est la pleine saison ici.`;
    }
    if(eau){
      const max=Math.max(...eau),min=Math.min(...eau),mMax=eau.indexOf(max),mMin=eau.indexOf(min);
      faits.push({ic:'temperature',label:'Eau la plus chaude',valeur:`${max} °C · ${MOIS[langOf(lang)][mMax]}`});
      if(max-min>=2)faits.push({ic:'temperature',label:'Eau la plus fraîche',valeur:`${min} °C · ${MOIS[langOf(lang)][mMin]}`});
      if(!saison.length)texte='Repère de l’eau mois par mois, d’après les normales.';
    }
    return {id:'moment',titre:TITRES.moment,etat:saison.length?'plein':'leger',medias:[],faits,texte:court(texte),
      source:[saison.length?'saisons Ocean Buddy (carnet et normales)':'',eau?'NOAA OISST, normales 1991-2020':''].filter(Boolean).join(', '),annee,
      /* Frise de 12 mois de l'interface : mois numérotés de 1 à 12. « possibles » et « aEviter » restent vides tant
         qu'aucune donnée sourcée ne les dit (jamais déduits). */
      mois:{meilleurs:saison.map(m=>m+1),possibles:[],aEviter:[],courant:num(ctx.mois)?ctx.mois+1:null},
      eauParMois:eau?eau.slice(0,12):null};
  }

  /* ---------- 6. À quoi t'attendre (surprises) ---------- */
  /* Pictogramme d'une ligne de danger, d'après ses mots (PoulpyIcons) ; « drapeau_attention » sinon. */
  /* « roch » en début de mot seulement : « approche », « proche » et « accroche » ne sont pas des rochers. */
  const DANGER_IC=[[/requin/i,'requin'],[/m[ée]duse|cubom/i,'meduse'],[/oursin/i,'oursin'],[/r[ée]cif|corail/i,'corail'],[/(?<!\p{L})roch|falaise|galet/iu,'rocher'],
    [/courant|ba[iï]ne|marée/i,'repli_attention'],[/vague|houle|shore/i,'wave'],[/vent|rafale/i,'vent'],[/bateau|jet|trafic/i,'bateau'],[/surveill|secours/i,'surveillance']];
  const icDanger=t=>(DANGER_IC.find(([re])=>re.test(t))||[0,'drapeau_attention'])[1];
  /* Les 4 réponses du formulaire tiennent en 3 valeurs affichées : on compte par valeur AFFICHÉE. */
  const FOULE={personne:'Calme',quelques:'Calme',monde:'Du monde',bonde:'Bondé'};
  const FOULE_ORDRE=['Calme','Du monde','Bondé'];
  const JOUR=/^\d{4}-\d{2}-\d{2}$/;
  /* Foule : seulement avec au moins 3 retours de moins de 90 jours qui la donnent ; la valeur la plus citée, à égalité la
     plus forte (la plus prudente). Rend {valeur, n (retours qui la donnent), sur (retours qui donnent une foule)}. */
  function foule(recents,maintenant){
    const limite=maintenant-90*864e5,c={};let sur=0;
    for(const r of recents){
      if(!isObj(r)||!JOUR.test(str(r.date))||Date.parse(r.date+'T12:00:00Z')<limite)continue;
      const f=isObj(r.choix)?FOULE[r.choix.foule]:null;if(!f)continue;c[f]=(c[f]||0)+1;sur++;
    }
    if(sur<3)return null;
    let best=null,bn=0;for(const v of FOULE_ORDRE)if((c[v]||0)>0&&c[v]>=bn){best=v;bn=c[v];}
    return best?{valeur:best,n:bn,sur}:null;
  }
  function chapitreSurprises(spot,src,ctx){
    const faits=[];
    let gauge=null;
    if(typeof src.dangerGauge==='function'){try{gauge=src.dangerGauge(spot);}catch(_){gauge=null;}}
    const g=isObj(gauge)&&num(gauge.n)?Math.max(1,Math.min(4,Math.round(gauge.n))):null;
    /* La jauge est TOUJOURS le premier fait : sans jauge lisible (app.js pas encore chargé, erreur), « Non évaluée ». */
    if(!isObj(gauge))faits.push({ic:'vigilance',label:'Jauge de danger',valeur:'Non évaluée'});
    else faits.push({ic:'vigilance',label:gauge.basis==='carnet'?'Jauge de danger (carnet non vérifié)':'Jauge de danger',valeur:g===null?'Non évaluée':`${g} sur 4`});
    const niveau=NIVEAUX[spot.level]?spot.level:null;
    let prudence=null;
    if(niveau&&!spot.custom){
      faits.push({ic:niveau==='variable'?'niveau':niveau,label:'Niveau du spot',valeur:NIVEAUX[niveau]});
      const fit=src.spotFit&&typeof src.spotFit.fit==='function'&&ctx.niveau?src.spotFit.fit(spot.level,g,ctx.niveau):null;
      const POUR={fit:'À ton niveau',stretch:'Exigeant pour ton niveau',above:'Au-dessus de ton niveau'};
      if(isObj(fit)&&POUR[fit.kind]){
        faits.push({ic:fit.kind==='fit'?ctx.niveau:'repli_attention',label:'Pour toi',valeur:POUR[fit.kind]});
        if(fit.kind!=='fit')prudence={kind:fit.kind,danger:g,fermable:false};
      }
    }
    const own=(Array.isArray(spot.dangers)?spot.dangers:[]).filter(d=>Array.isArray(d)&&str(d[1]));
    const carnet=!own.length&&isObj(spot.carnet)&&Array.isArray(spot.carnet.dangers)?spot.carnet.dangers.filter(d=>Array.isArray(d)&&str(d[1])):[];
    for(const d of (own.length?own:carnet).slice(0,3))faits.push({ic:icDanger(d[1]),label:own.length?'À savoir':'À savoir (carnet non vérifié)',valeur:court(ctx.tr(d[1]),120)});
    const visit=isObj(spot.visit)?spot.visit:{},acces=isObj(visit.access)?court(ctx.tr(visit.access.t),120):'';
    const ap=aeroport(spot.id,src);
    if(acces)faits.push({ic:'marche',label:'Accès',valeur:acces});
    else if(ap)faits.push({ic:'g-compass',label:'Accès',valeur:`${ap.km} km de l’aéroport de ${ap.ville} (${ap.code})`});
    const lect=lectureOuverte(src,ctx),f=lect?foule(recentsVisibles(lect,ctx),ctx.maintenant):null;
    if(f)faits.push({ic:'affluence',label:'Foule',valeur:f.valeur,n:f.n,sur:f.sur});
    const out={id:'surprises',titre:TITRES.surprises,etat:faits.length>=3?'plein':'leger',medias:[],faits,texte:court(ctx.tr(spot.tip)||(isObj(spot.carnet)?ctx.tr(spot.carnet.tip):'')),
      source:own.length?'catalogue Ocean Buddy':carnet.length?'carnet Ocean Buddy, non vérifié':'Ocean Buddy',lien:{id:'securite',label:'Voir la sécurité'}};
    if(spot.editorialStatus&&spot.editorialStatus!=='reviewed')out.verification='Fiche en cours de vérification';
    if(prudence)out.prudence=prudence;
    return out;
  }

  /* ---------- 7. Ils y étaient ---------- */
  /* La lecture n'existe que si le serveur l'a donnée, ouverte et non fermée, ET que l'interface dit les retours ouverts.
     Lecture absente (pas encore chargée, réseau en panne) : on ne sait rien, donc on ne dit rien. */
  function lectureOuverte(src,ctx){
    const l=src.retoursLecture;
    return ctx.retoursOuverts&&isObj(l)&&l.ouvert===true&&l.ferme!==true?l:null;
  }
  /* Les auteurs masqués sur cet appareil (options.masques) disparaissent partout : cartes ET foule. */
  function recentsVisibles(lect,ctx){
    const l=Array.isArray(lect.recents)?lect.recents.filter(r=>isObj(r)&&isObj(r.auteur)):[];
    return ctx.masques.size?l.filter(r=>!ctx.masques.has(r.auteur.h)):l;
  }
  /* Retour au format de OBUI.retourCard (ui-tribu.js), seulement des champs déjà contrôlés par lireLecture. Sans la
     grille des choix (VIS-LE-AVANT.md § 5b : elle reste dans la synthèse) et avec 2 étiquettes au plus (même section).
     Photo : options.urlPhoto(p) donne l'adresse affichable (adresse publique dans l'app, image du dépôt en démo, comme
     urlPhoto de spot-retours.js) ; sans elle, l'URL relative du serveur. L'id reste pour l'interface. */
  function carteRetour(r,ctx){
    if(!isObj(r)||typeof r.id!=='string'||!isObj(r.auteur))return null;
    const photo=p=>{
      let url=p.url;
      if(ctx.urlPhoto){try{url=ctx.urlPhoto(p);}catch(_){url='';}}
      if(typeof url!=='string'||!url)return null;
      const o={id:typeof p.id==='string'?p.id:null,url};
      if(Number.isInteger(p.l)&&p.l>0&&Number.isInteger(p.h)&&p.h>0){o.l=p.l;o.h=p.h;}
      return o;
    };
    return {id:r.id,auteur:{h:r.auteur.h,pseudo:r.auteur.pseudo||null,niveau:r.auteur.niveau,fondateur:r.auteur.fondateur===true},
      date:r.date,moment:r.moment||null,activite:r.activite,ressenti:r.ressenti||null,
      points:Array.isArray(r.points)?r.points.slice(0,2):[],alertes:Array.isArray(r.alertes)?r.alertes.slice():[],
      conseil:typeof r.conseil==='string'?r.conseil.slice(0,140):null,
      photos:Array.isArray(r.photos)?r.photos.filter(p=>isObj(p)&&typeof p.url==='string').slice(0,3).map(photo).filter(Boolean):[],
      mercis:Number.isInteger(r.mercis)&&r.mercis>=0?r.mercis:0,monMerci:ctx.mesMercis.has(r.id)};
  }
  function chapitreRetours(spot,src,ctx){
    if(spot.custom)return null;
    const lect=lectureOuverte(src,ctx);if(!lect)return null;
    const recents=recentsVisibles(lect,ctx).map(r=>carteRetour(r,ctx)).filter(Boolean);
    const s=isObj(lect.synthese)?lect.synthese:null;
    const n=Math.max(s&&Number.isInteger(s.retours)?s.retours:0,recents.length);
    const retours=recents.slice(0,3);
    /* « Personne n'a encore raconté » seulement quand le serveur compte 0 retour ; des retours existent mais aucun n'est
       affichable (auteurs masqués) : on le dit tel quel. total vaut null plutôt que 0 (jamais « 0 retour »). */
    const texte=retours.length?'':n?'Aucun retour récent à afficher.':'Personne n’a encore raconté ce spot.';
    return {id:'ils-y-etaient',titre:TITRES['ils-y-etaient'],etat:retours.length?'plein':'leger',medias:[],faits:[],
      texte,source:'retours des membres',retours,total:n>0?n:null,action:{id:'raconter',label:'Raconte ta session'}};
  }

  /* ---------- assemblage ---------- */
  const vide=c=>!c||(!(c.medias&&c.medias.length)&&!(c.faits&&c.faits.length)&&!c.texte&&!c.fond&&!(c.retours&&c.retours.length)&&!(c.id==='ils-y-etaient'));
  /* spot : un spot du catalogue (OCEAN_CATALOG) ou un spot privé (custom). sources : voir collecterSources.
     options : {mois (0 = janvier ; par défaut le mois LOCAL de maintenant, comme AttenteModel), niveau ('debutant'|
     'intermediaire'|'expert'), lang ('fr'|'en'|'es'), traduire (window.obT : textes du catalogue traduits avant d'être
     coupés, hors français), retoursOuverts (true seulement si le serveur dit ouvert), maintenant (ms ou Date, pour la foule),
     jours (J-x d'un voyage daté), masques (empreintes d'auteurs masqués, comme spot-retours.js), mesMercis (ids des
     retours que la personne a remerciés), urlPhoto (p → adresse affichable d'une photo de retour)}. */
  function construire(spot,sources,options){
    if(!isObj(spot)||typeof spot.id!=='string')return null;
    const src=isObj(sources)?sources:{},o=isObj(options)?options:{};
    const maintenant=num(o.maintenant)?o.maintenant:o.maintenant instanceof Date?o.maintenant.getTime():Date.now();
    const lang=langOf(o.lang);
    const ensemble=v=>new Set((v instanceof Set?[...v]:Array.isArray(v)?v:[]).filter(x=>typeof x==='string'));
    const traduire=lang!=='fr'&&typeof o.traduire==='function'?o.traduire:null;
    /* Texte du catalogue (français) : traduit EN ENTIER, avant sobre() et court(). */
    const tr=v=>{const t=typeof v==='string'?v.trim():'';if(!t||!traduire)return t;try{const r=traduire(t);return typeof r==='string'&&r.trim()?r:t;}catch(_){return t;}};
    const mDefaut=new Date(maintenant).getMonth();
    const ctx={lang,mois:moisValide(o.mois)?o.mois:moisValide(mDefaut)?mDefaut:0,niveau:['debutant','intermediaire','expert'].includes(o.niveau)?o.niveau:null,
      retoursOuverts:o.retoursOuverts===true,maintenant,vues:spot.custom?[]:vuesDe(spot.id,src),guide:spot.custom?{}:guideDe(spot,src,lang),
      tr,masques:ensemble(o.masques),mesMercis:ensemble(o.mesMercis),urlPhoto:typeof o.urlPhoto==='function'?o.urlPhoto:null};
    const cg=isObj(src.countryGuide)?(isObj(src.countryGuide.countries)?src.countryGuide.countries:src.countryGuide):null;
    ctx.paysGuide=cg&&!spot.custom&&isObj(cg[spot.country])?cg[spot.country]:null;
    const faire={lieu:chapitreLieu,arrivee:chapitreArrivee,eau:chapitreEau,culture:chapitreCulture,moment:chapitreMoment,surprises:chapitreSurprises,'ils-y-etaient':chapitreRetours};
    const chapitres=ORDRE.map(id=>{try{return faire[id](spot,src,ctx);}catch(_){return null;}}).filter(c=>!vide(c));
    const vues360=ctx.vues.length+(isObj(src.panoramas)&&Array.isArray(src.panoramas[spot.id])?src.panoramas[spot.id].filter(p=>isObj(p)&&p.mode==='sphere').length:0);
    const lieu=chapitres.find(c=>c.id==='lieu');
    /* Accroche : la première image du lieu (une vue Google est une page, pas une image) ; sans elle, le dégradé du spot. */
    const image=lieu?lieu.medias.find(m=>m.type!=='vue')||null:null;
    const fond=str(spot.sky)&&str(spot.sea)?{ciel:spot.sky,mer:spot.sea}:null;
    const sousTitre=vues360>1?`${chapitres.length} étapes · ${vues360} vues sur place`:vues360===1?`${chapitres.length} étapes · 1 vue sur place`:`${chapitres.length} étapes`;
    const actions=[{id:'ajouter-voyage',label:'Ajouter à un voyage',ic:'carte'},{id:'partager-tribu',label:'Partager à ma tribu',ic:'coeur'}];
    if(!spot.custom&&Array.isArray(ctx.guide.autour)&&ctx.guide.autour.length)actions.push({id:'pepites',label:'Voir les pépites du coin',ic:'etoile'});
    /* Même compte que le sous-titre : une vue sur place annoncée a toujours son bouton. */
    if(vues360>0)actions.push({id:'explorer-360',label:'Explorer en 360°',ic:'g-panorama'});
    actions.push({id:'securite',label:'Voir la sécurité',ic:'vigilance'});
    if(chapitres.some(c=>c.id==='ils-y-etaient'))actions.push({id:'raconter',label:'Raconte ta session',ic:'camera'});
    const fin={actions};
    if(Number.isInteger(o.jours)&&o.jours>=0)fin.jours=o.jours;
    return {spot:{id:spot.id,nom:str(spot.name),lieu:str(spot.loc)},
      accroche:{titre:str(spot.name),sousTitre,media:image,...(image||!fond?{}:{fond})},
      chapitres,fin,resume:{etapes:chapitres.length,vues360}};
  }

  /* ---------- lectures courtes (CONTRAT-MOTEUR.md, M1) ----------
     Au-dessus de construire, sans rien changer à sa sortie. Mêmes arguments que construire. Jamais d'exception. */
  /* Un id vide compte comme « pas d'id » (construire, lui, n'est pas changé). */
  function lire(spot,sources,options){if(!isObj(spot)||typeof spot.id!=='string'||!spot.id)return null;try{return construire(spot,sources,options);}catch(_){return null;}}
  /* construire(…).chapitres, ou [] (spot sans id, donnée de travers). */
  function chapitres(spot,sources,options){
    const r=lire(spot,sources,options);
    return r&&Array.isArray(r.chapitres)?r.chapitres:[];
  }
  /* {images, etapes, vues360} : 3 images au plus, dans l'ordre des chapitres, jamais deux fois la même adresse.
     Une vue Google (mode 'google') est une page à ouvrir, pas une image : elle n'est pas prise (comme l'accroche).
     etapes et vues360 viennent de resume. null si le spot n'a pas d'id. */
  function apercu(spot,sources,options){
    const r=lire(spot,sources,options);if(!r)return null;
    const images=[],vu=new Set();
    for(const c of Array.isArray(r.chapitres)?r.chapitres:[]){
      for(const m of isObj(c)&&Array.isArray(c.medias)?c.medias:[]){
        if(images.length>=3)break;
        if(!isObj(m)||!str(m.url)||m.mode==='google'||vu.has(m.url))continue;
        vu.add(m.url);images.push(m);
      }
      if(images.length>=3)break;
    }
    const res=isObj(r.resume)?r.resume:{};
    return {images,etapes:Number.isInteger(res.etapes)?res.etapes:0,vues360:Number.isInteger(res.vues360)?res.vues360:0};
  }
  /* Les titres des chapitres 'plein', 4 au plus, dans l'ordre : [{id, titre}] (titres français, clés de window.obT). */
  function promesses(spot,sources,options){
    return chapitres(spot,sources,options).filter(c=>isObj(c)&&c.etat==='plein'&&str(c.titre)).slice(0,4).map(c=>({id:c.id,titre:c.titre}));
  }

  /* Les vrais globals du navigateur. Les données chargées à la demande (sans global) passent par extras :
     {viewpoints (assets/voyage/viewpoints.json), cultures (assets/data/cultures.<langue>.json), countryGuide
     (assets/data/country-guide.<langue>.json), retoursLecture (OceanSpotRetoursModel.lireLecture)}. */
  /* Positions des spots (OCEAN_CATALOG, le catalogue chargé par l'app) : id → {lat, lon}. */
  function coordsDe(cat){const l=Array.isArray(cat)?cat:isObj(cat)&&Array.isArray(cat.spots)?cat.spots:null;if(!l)return null;
    const o={};for(const s of l)if(isObj(s)&&str(s.id)&&pos(s.coords))o[s.id]=s.coords;return o;}
  function collecterSources(w,extras){
    const g=isObj(w)||typeof w==='function'?w:{},x=isObj(extras)?extras:{};
    const get=k=>{try{return g[k];}catch(_){return undefined;}};
    return {photos:get('SPOT_PHOTOS')||{},galeries:get('SPOT_GALLERIES')||{},panoramas:get('OCEAN_PANORAMAS')||{},scenes:get('OCEAN_SCENES')||{},
      viewpoints:x.viewpoints||null,guide:get('OCEAN_SPOT_GUIDES')||null,guideEn:get('OCEAN_SPOT_GUIDES_EN')||null,guideEs:get('OCEAN_SPOT_GUIDES_ES')||null,
      cultureZones:get('OCEAN_CULTURE_ZONES')||null,coords:x.coords||coordsDe(get('OCEAN_CATALOG')),cultureZonesEn:get('OCEAN_CULTURE_ZONES_EN')||null,cultureZonesEs:get('OCEAN_CULTURE_ZONES_ES')||null,
      cultures:x.cultures||null,countryGuide:x.countryGuide||null,climat:get('OCEAN_CLIMATE')||null,climatLite:get('OCEAN_CLIMATE_LITE')||null,
      saisons:get('OCEAN_SEASONS')||null,faune:get('OCEAN_WILDLIFE')||null,biozones:get('BIOZONE')||null,spotZone:get('SPOT_ZONE')||null,
      acces:get('OCEAN_ACCESS')||null,dangerGauge:typeof get('dangerGauge')==='function'?get('dangerGauge'):null,spotFit:get('SpotFitModel')||null,
      retoursLecture:x.retoursLecture===undefined?null:x.retoursLecture,
      /* Catalogue (tableau de spots) : AttenteModel.ligneDuMoment(voyage, sources) y retrouve le spot d'un départ. */
      catalogue:Array.isArray(get('OCEAN_CATALOG'))||isObj(get('OCEAN_CATALOG'))?get('OCEAN_CATALOG'):null};
  }

  /* Les sources attendues qui manquent encore (globals chargés à la demande, voir l'en-tête) : [] quand tout est là.
     Les traductions (_EN/_ES) ne sont attendues que dans leur langue. */
  function manquantes(sources,lang){
    const src=isObj(sources)?sources:{},l=langOf(lang),out=[];
    const attendu={guide:'OCEAN_SPOT_GUIDES',cultureZones:'OCEAN_CULTURE_ZONES',climat:'OCEAN_CLIMATE',climatLite:'OCEAN_CLIMATE_LITE',acces:'OCEAN_ACCESS',
      faune:'OCEAN_WILDLIFE',saisons:'OCEAN_SEASONS',dangerGauge:'dangerGauge',viewpoints:'viewpoints.json',cultures:'cultures.'+l+'.json',countryGuide:'country-guide.'+l+'.json'};
    if(l!=='fr'){attendu['guide'+(l==='en'?'En':'Es')]='OCEAN_SPOT_GUIDES_'+l.toUpperCase();attendu['cultureZones'+(l==='en'?'En':'Es')]='OCEAN_CULTURE_ZONES_'+l.toUpperCase();}
    for(const [k,nom] of Object.entries(attendu))if(src[k]==null)out.push(nom);
    return out;
  }

  return {ORDRE,TITRES,TEXTE_MAX,construire,chapitres,apercu,promesses,collecterSources,manquantes,nettoyerCredit,court,moisEnClair,moisAvant,combi,creditEspece};
});
