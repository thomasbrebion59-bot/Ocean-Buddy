/* « Ton année d’océan » : le calcul, sans écran (14 déc. 2026).
   Tout vient du téléphone : le carnet de sessions, les voyages et les favoris. Rien n’est estimé ni arrondi vers le haut ;
   une carte sans matière n’est pas montrée. Une session sans date complète (anciennes versions) n’est pas comptée, plutôt
   que d’être rangée dans la mauvaise année. Les gestes pour l’océan n’ont pas d’année dans le carnet : ils n’y figurent pas. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanYearModel=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const MIN_SESSIONS=3;
  /* Fenêtre d’affichage : du 10 décembre au 15 janvier. Le bilan porte sur l’année qui s’achève. */
  function season(now){
    const d=new Date(now),m=d.getMonth(),day=d.getDate(),y=d.getFullYear();
    if(m===11&&day>=10)return {open:true,year:y};
    if(m===0&&day<=15)return {open:true,year:y-1};
    return {open:false,year:m===0?y-1:y};
  }
  const short=name=>String(name||'').split(' — ')[0].trim();
  /* Le nombre de pays compte les départements et collectivités d’outre-mer avec la France (décision du 15 déc. 2026) ;
     les noms montrés, eux, ne changent pas (« Martinique » reste écrit). */
  const OVERSEAS=new Set(['martinique','guadeloupe','guyane','guyane-francaise','la-reunion','reunion','mayotte','polynesie-francaise','nouvelle-caledonie','saint-martin','saint-barthelemy']);
  const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[\s\u2011-]+/g,'-');
  const nation=country=>OVERSEAS.has(fold(country))?'France':String(country||'');
  const km=(a,b)=>{const r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLon=(b.lon-a.lon)*r,x=Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLon/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));};
  const point=s=>{const c=s&&s.coords;if(!c)return null;const lat=Number(c.lat),lon=Number(c.lon??c.lng);return Number.isFinite(lat)&&Number.isFinite(lon)?{lat,lon}:null;};
  /* Suites de mois consécutifs (0 à 11) où il y a eu au moins une session : [[0,3],[7,8]]. Pas de boucle sur décembre-janvier :
     c’est une année civile. */
  function runs(months){
    const out=[];let from=-1;
    for(let m=0;m<12;m++){if(months[m]>0){if(from<0)from=m;}else if(from>=0){out.push([from,m-1]);from=-1;}}
    if(from>=0)out.push([from,11]);
    return out;
  }
  function stats(input){
    const {year,sessions=[],trips=[],favs=[],spots=[],table=null,now=Date.now()}=input||{};
    const byId=new Map(spots.map(s=>[s.id,s])),byName=new Map(spots.map(s=>[short(s.name),s]));
    const months=Array(12).fill(0),days=new Set(),places=new Map(),sports=new Map(),countries=new Map();
    let total=0,first=null,last=null,undated=0;
    /* Les jours (AAAA-MM-JJ, heure du téléphone) où une session datée a été notée, toutes années confondues : ils prouvent qu’un voyage a eu lieu. */
    const noted=new Set(),isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    for(const s of Array.isArray(sessions)?sessions:[]){
      /* Une session notée avant que l’app n’enregistre la date complète n’a pas d’année : elle n’est pas comptée, et on le dit. */
      if(s&&(typeof s.ts!=='number'||!Number.isFinite(s.ts))){undated++;continue;}
      if(!s||s.ts>now)continue;
      const d=new Date(s.ts);noted.add(isoOf(d));if(d.getFullYear()!==year)continue;
      total++;months[d.getMonth()]++;days.add(d.getMonth()*32+d.getDate());
      if(first===null||s.ts<first)first=s.ts;if(last===null||s.ts>last)last=s.ts;
      const spot=(typeof s.id==='string'&&byId.get(s.id))||byName.get(short(s.spot))||null,key=spot?spot.id:'~'+short(s.spot);
      const p=places.get(key)||{id:spot?spot.id:null,name:spot?short(spot.name):short(s.spot),country:spot&&spot.country||'',count:0,months:Array(12).fill(0),sports:new Map(),last:0,dates:[]};
      p.count++;p.months[d.getMonth()]++;p.last=Math.max(p.last,s.ts);p.dates.push(s.ts);
      if(typeof s.act==='string'&&s.act){p.sports.set(s.act,(p.sports.get(s.act)||0)+1);sports.set(s.act,(sports.get(s.act)||0)+1);}
      places.set(key,p);
      if(p.country)countries.set(p.country,(countries.get(p.country)||0)+1);
    }
    const rank=(a,b)=>b.count-a.count||b.last-a.last;
    const placeList=[...places.values()].sort(rank).map(p=>({id:p.id,name:p.name,country:p.country,count:p.count,months:p.months,dates:p.dates.sort((a,b)=>a-b),runs:runs(p.months),sport:[...p.sports].sort((a,b)=>b[1]-a[1])[0]?.[0]||null}));
    const sportList=[...sports].map(([id,count])=>({id,count})).sort((a,b)=>b.count-a.count||(a.id<b.id?-1:1));
    const countryList=[...countries].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(([name])=>name);
    /* Les pays comptés, chacun avec les lieux du carnet qui en font partie : [['Maroc'], ['France', 'Martinique']]. Dans
       l’ordre de la liste (le plus de sessions d’abord) ; le nom du pays lui-même en tête de son groupe. Un lieu seul de
       son pays garde son nom (['Martinique']) ; deux lieux d’outre-mer sans la métropole se rangent sous la France
       (['France', 'Martinique', 'Guadeloupe']), jamais « Martinique (Guadeloupe) », qui ferait de l’une une partie de
       l’autre. Leur nombre est celui qu’on affiche : la liste et le chiffre ne peuvent pas se contredire.
       homes : pour chaque pays, la métropole en fait-elle partie (Hossegor avec la Martinique) ? La ligne écrit alors
       « France (dont Martinique) », jamais « France (Martinique) », qui se lirait « la France, c’est-à-dire la Martinique ». */
    const groups=new Map();
    for(const name of countryList){const k=nation(name);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(name);}
    const nations=[...groups].map(([k,names])=>names.includes(k)?[k,...names.filter(n=>n!==k)]:names.length>1?[k,...names]:names);
    const homes=[...groups].map(([k,names])=>names.includes(k)&&names.length>1);
    const countryCount=nations.length;
    const max=Math.max(...months),bestMonth=max>0?months.indexOf(max):null,ties=max>0?months.filter(n=>n===max).length:0;
    /* Voyages de l’année : tous ceux que l’onglet Voyages dit « En cours » ou « Terminé » et qui ont commencé dans l’année ;
       jamais l’exemple, ni un voyage archivé ou supprimé, ni un voyage pas encore commencé (consigne v11 : le chiffre est
       celui de la liste, juste sous la bannière). Un voyage sans aucune session notée entre ses dates compte donc aussi,
       ses jours et ses kilomètres avec lui ; logged le dit (la carte écrit alors « aucune session notée »). Un voyage dont
       aucune étape n’est au catalogue compte aussi, sans étape ni distance.
       Les jours comptés sont ceux déjà vécus, dans l’année : un voyage en cours ne compte pas ses jours à venir, un voyage
       à cheval sur le 31 décembre ne compte pas ses jours de janvier. */
    const today=new Date(now),iso=isoOf(today),lived=[...noted];
    const tripList=[];let tripKm=0,tripDays=0;
    for(const t of Array.isArray(trips)?trips:[]){
      if(!t||t.example||t.archived||t.deleted||typeof t.start!=='string'||!/^\d{4}-\d\d-\d\d$/.test(t.start)||!t.start.startsWith(year+'-')||t.start>iso)continue;
      /* Sans date de fin, l’onglet prend la date de départ (trip-model.js, countdown) : le bilan aussi. */
      const end=typeof t.end==='string'&&/^\d{4}-\d\d-\d\d$/.test(t.end)&&t.end>=t.start?t.end:t.start;
      const steps=(t.steps||[]).filter(s=>s&&byId.has(s.spotId));
      let dist=0,legs=0,prev=null;
      for(const s of steps){const c=point(byId.get(s.spotId));if(c&&prev){dist+=km(prev,c);legs++;}prev=c;}
      const until=[end,iso,year+'-12-31'].sort()[0];
      const length=Math.round((Date.parse(until+'T12:00:00Z')-Date.parse(t.start+'T12:00:00Z'))/86400000)+1;
      tripList.push({id:t.id,name:t.name,start:t.start,end,days:length>0?length:null,ongoing:end>iso,steps:steps.length,km:legs?Math.round(dist):null,spotId:steps[0]?steps[0].spotId:null,stepIds:steps.map(x=>x.spotId),logged:lived.some(d=>d>=t.start&&d<=end)});
      /* La distance d’un voyage encore en cours n’est pas encore parcourue : elle n’entre pas dans le total. */
      if(legs&&end<=iso)tripKm+=dist;if(length>0)tripDays+=length;
    }
    tripList.sort((a,b)=>a.start<b.start?-1:1);
    /* La suite : les favoris qui sont dans leur meilleure période le mois qui vient. En janvier (fin de la fenêtre du
       bilan), c’est janvier lui-même : la carte parle de maintenant, pas de février. */
    const nextMonth=today.getMonth()===0?0:(today.getMonth()+1)%12,next=[];
    /* L’année de ce mois-là : janvier qui suit décembre est l’année d’après (« Janvier 2027 », jamais un mois passé). */
    const nextYear=today.getFullYear()+(today.getMonth()===11&&nextMonth===0?1:0);
    /* sport : le premier sport du spot dans sa meilleure période ce mois-là ; sports : tous ceux qui le sont (la photo du
       spot peut en montrer un autre, annee.js choisit alors celui-là). */
    if(table)for(const id of favs){
      const spot=byId.get(id),entry=spot&&table[id];if(!entry)continue;
      const inSeason=(spot.sports||[]).filter(sp=>Array.isArray(entry[sp])&&typeof entry[sp][1]==='number'&&(entry[sp][1]>>nextMonth&1));
      if(inSeason.length)next.push({id,sport:inSeason[0],sports:inSeason});
    }
    const top=placeList[0]&&placeList[0].count>=2?placeList[0]:null;
    /* Égalités : jamais tranchées en silence. Le spot ou le sport « de l’année » est alors présenté comme l’un d’eux, avec les autres. */
    const spotTies=top?placeList.slice(1).filter(p=>p.count===top.count&&p.name!==top.name).map(p=>p.name):[];
    const sportTies=sportList.length?sportList.slice(1).filter(s=>s.count===sportList[0].count).map(s=>s.id):[];
    const sportTotal=sportList.reduce((n,s)=>n+s.count,0);
    /* La légende des sports nomme au plus trois sports, et ne coupe jamais un groupe à égalité : si le troisième est à
       égalité avec le quatrième, la liste s’arrête avant eux et tout le groupe passe dans « Autres sports ». */
    let sportShown=Math.min(3,sportList.length);
    while(sportShown>1&&sportList[sportShown]&&sportList[sportShown].count===sportList[sportShown-1].count)sportShown--;
    /* Le spot du mois le plus actif : seulement s’il domine vraiment ce mois-là (au moins deux sessions, et plus que tout autre). */
    const inBest=bestMonth===null||ties>1?[]:placeList.filter(p=>p.months[bestMonth]>0).sort((a,b)=>b.months[bestMonth]-a.months[bestMonth]);
    const monthSpot=inBest[0]&&inBest[0].months[bestMonth]>=2&&(!inBest[1]||inBest[0].months[bestMonth]>inBest[1].months[bestMonth])?{id:inBest[0].id,name:inBest[0].name,count:inBest[0].months[bestMonth]}:null;
    return {year,total,undated,days:days.size,first,last,months,activeMonths:months.filter(Boolean).length,bestMonth,bestCount:max>0?max:0,bestShared:ties>1,
      places:placeList,countries:countryList,nations,homes,countryCount,sports:sportList,sportTotal,sportShown,sportTies,topSpot:top,spotTies,monthSpot,
      trips:tripList,tripKm:Math.round(tripKm),tripDays,nextMonth,nextYear,next,
      /* Assez pour un bilan : quelques sessions, ou un voyage pendant lequel une session a été notée. Des voyages sans
         aucune session nulle part n’ouvrent pas de bilan (il n’aurait que des zéros à fêter) ; une fois ouvert, tous
         comptent. */
      enough:total>=MIN_SESSIONS||tripList.some(t=>t.logged)};
  }
  /* Les cartes à montrer, dans l’ordre. Une carte n’existe que si elle a quelque chose de vrai à dire. */
  function cards(S){
    if(!S||!S.enough)return [];
    const list=['cover'];
    if(S.total>=1)list.push('numbers');
    if(S.total>=MIN_SESSIONS&&S.sports.length)list.push('sport');
    if(S.topSpot)list.push('spot');
    if(S.total>=MIN_SESSIONS&&S.bestMonth!==null&&!S.bestShared)list.push('month');
    if(S.trips.length)list.push('trips');
    if(S.next.length)list.push('next');
    list.push('share');
    return list;
  }
  /* Une liste longue (voyages, favoris) : tout jusqu’à quatre ; au-delà, trois et un lien vers la liste complète, qui
     cache donc toujours au moins deux éléments (jamais « et 1 autre »). */
  const shown=n=>n<=4?n:3;
  /* La ligne des pays, sous les chiffres : une entrée par pays compté ; un lieu seul de son pays garde son nom
     (« Martinique ») ; de l’outre-mer sans la métropole se range sous la France, entre parenthèses (« France (Martinique,
     Guadeloupe) ») ; avec la métropole, « France (dont Martinique) » : jamais « France, dont Martinique », qui, dans une
     liste à virgules, mettrait l’Espagne en France. Même règle que les listes : tout jusqu’à quatre, sinon trois et « +N »,
     qui compte des pays, jamais des lieux. Entrées montrées + N = le nombre de pays affiché.
     name : la traduction d’un nom ; incl(pays, lieux) : la tournure « dont » dans la langue (annee.js). */
  function countryLine(S,name,incl){
    const tx=typeof name==='function'?name:x=>x,dont=typeof incl==='function'?incl:(k,places)=>k+' (dont '+places.join(', ')+')',homes=S&&S.homes||[];
    const all=(S&&S.nations||[]).map((g,i)=>g.length<2?tx(g[0]):homes[i]?dont(tx(g[0]),g.slice(1).map(tx),g.slice(1)):tx(g[0])+' ('+g.slice(1).map(tx).join(', ')+')');
    const n=shown(all.length);
    return {shown:all.slice(0,n),more:all.length-n};
  }
  /* Photos des cartes : toujours des spots du carnet de la personne, et jamais deux fois la même dans tout le bilan.
     Exceptions : l’image à partager reprend la photo du spot de l’année si elle est vive (c’est son sujet, et c’est un
     aperçu), sinon celle de la couverture (la plus vive de l’année ; l’image nomme alors son lieu) ; un carnet qui n’a
     qu’une photo la montre en couverture et sur la carte de son spot.
     D’abord le spot de l’année, puis la couverture (la photo de la bannière : du carnet seulement, une grande photo
     — 1 million de points au moins —, la plus vive, un spot visité de préférence ; une photo prise sous l’eau seulement s’il
     n’y en a pas d’autre : souvent voilée, et son bleu gonfle l’éclat ; aucune grande photo : pas de photo), puis les photos qui sont le sujet de leur carte : les favoris en saison montrés (passent
     devant ceux dont la photo est libre et montre un sport de la saison), une étape par voyage montré, le spot du mois. Une
     tuile dont la photo est déjà prise est notée (bare) : l’écran y met une autre grande photo du même spot, sinon la même
     (jamais une case vide). Puis le décor, choisi par éclat et par taille : la grande photo des voyages (une étape de
     préférence ; aucune ne convient : fond uni), la mosaïque des chiffres (les grandes photos libres les plus vives, du
     carnet puis des favoris, celles prises sous l’eau en dernier : 4 cases quand le carnet en a moins de 9, 6 au plus ;
     une seule : seule ; une grande photo terne plutôt que rien).
     Une petite photo ne passe jamais en grand (couverture, voyages, chiffres, cases de la mosaïque) : seulement en vignette.
     opts.pixels(id) : nombre de points de la photo (0 = pas de photo) ; sans lui, toutes se valent (et comptent pour grandes).
     opts.under(id) : la photo est prise sous l’eau (le catalogue le dit) ; sans lui, aucune.
     opts.vivid(id) : éclat de la photo (couleur et contraste, de 0 à 100 environ) ; null = pas encore mesurée, elle vaut le seuil.
     opts.shows(id) : le sport que montre la photo quand le catalogue le dit, sinon null. */
  const VIVID=45,BIG=1e6;
  function backdrops(S,list,opts){
    const o=opts||{},px=typeof o.pixels==='function'?o.pixels:()=>BIG,vivid=typeof o.vivid==='function'?o.vivid:()=>null,shows=typeof o.shows==='function'?o.shows:()=>null,under=typeof o.under==='function'?o.under:()=>false;
    const has=id=>!!id&&px(id)>0,on=c=>list.includes(c),uniq=a=>a.filter((id,i)=>has(id)&&a.indexOf(id)===i);
    const used=new Set(),free=id=>has(id)&&!used.has(id),take=id=>{if(id)used.add(id);return id||undefined;};
    const lively=id=>{const v=vivid(id);return v==null||v>=VIVID;},sized=id=>px(id)>=BIG,grand=id=>sized(id)&&lively(id);
    /* Par éclat, puis par taille, puis dans l’ordre donné. En grand (couverture, voyages) : les photos prises sous l’eau
       après les autres. */
    const rank=ids=>ids.map((id,i)=>({id,i,v:vivid(id)??VIVID,n:px(id)})).sort((a,b)=>b.v-a.v||b.n-a.n||a.i-b.i).map(x=>x.id);
    const wide=ids=>{const r=rank(ids);return [...r.filter(id=>!under(id)),...r.filter(under)];};
    const steps=t=>t.stepIds||[t.spotId],top=S.topSpot&&S.topSpot.id||null;
    const visited=uniq(S.places.filter(p=>p.id).map(p=>p.id)),legs=uniq(S.trips.flatMap(steps)),carnet=uniq([...visited,...legs]);
    const pool=uniq([...carnet,...S.next.map(n=>n.id)]),out={mosaic:[]};
    if(!pool.length)return out;
    if(on('spot')&&has(top))out.spot=take(top);
    /* La couverture ensuite : c’est la photo de la bannière de Voyages, qui grandit jusqu’à elle à l’ouverture. Elle ne
       dépend donc que du carnet (spots visités, puis étapes des voyages), jamais des favoris : la table des saisons qui
       les choisit n’arrive qu’à l’ouverture, et la bannière doit déjà montrer la bonne photo. */
    if(on('cover')){const pick=ok=>wide(visited.filter(id=>free(id)&&ok(id)))[0]||wide(legs.filter(id=>free(id)&&ok(id)))[0];out.cover=take(pick(grand)||pick(sized))||(sized(out.spot)?out.spot:undefined);}
    /* Favoris : ceux dont la photo est libre et montre un sport de la saison d’abord. Les vignettes des voyages passent
       entre les deux tours : elles évitent les favoris qui seront montrés, sauf si le voyage n’a pas d’autre étape. */
    const off=n=>{const s=shows(n.id);return !!s&&!(n.sports||[n.sport]).includes(s);};
    const order=()=>S.next.map((n,i)=>({id:n.id,i,c:(has(n.id)?0:1000)+(used.has(n.id)?100:0)+(off(n)?10:0)})).sort((a,b)=>a.c-b.c||a.i-b.i).map(x=>x.id);
    const tiles=on('next')?new Set(order().slice(0,shown(S.next.length))):new Set();
    if(on('trips')){out.thumbs={};for(const t of S.trips.slice(0,shown(S.trips.length))){const c=steps(t).filter(free);out.thumbs[t.id]=take(rank(c.filter(id=>!tiles.has(id)))[0]||rank(c)[0])||null;}}
    if(on('next')){
      out.next=order();out.bare=[];
      for(const id of out.next.slice(0,shown(out.next.length))){if(free(id))take(id);else if(has(id))out.bare.push(id);}
    }
    if(on('month')&&S.monthSpot&&free(S.monthSpot.id))out.month=take(S.monthSpot.id);
    /* L’image à partager : la photo du spot de l’année seulement si elle atteint l’éclat voulu (Hossegor, terne et voilée,
       mesure 40) ; sinon celle de la couverture, et la photo terne seulement s’il n’y en a pas d’autre. */
    if(on('share'))out.share=out.spot&&(lively(out.spot)||!out.cover)?out.spot:out.cover||out.spot;
    if(on('trips'))out.trips=take(wide(legs.filter(id=>free(id)&&grand(id)))[0]);
    /* Chiffres : les plus vives d’abord, celles du carnet puis celles des favoris ; chaque case est une grande photo (un
       million de points au moins : elle reste nette en bande), celles prises sous l’eau passent après toutes les autres.
       Deux et plus : la mosaïque (4 cases quand le carnet a moins de 9 photos, 6 au plus). Sinon une photo seule : une
       grande seulement, vive de préférence, terne plutôt que rien, prise sous l’eau en dernier ; aucune grande : les
       chiffres seuls, au milieu de la carte (annee.js). */
    if(on('numbers')){
      const dry=a=>[...a.filter(id=>!under(id)),...a.filter(under)];
      const all=[...rank(carnet.filter(free)),...rank(pool.filter(id=>free(id)&&!carnet.includes(id)))],live=dry(all.filter(id=>lively(id)&&sized(id))).slice(0,carnet.length<9?4:6);
      const one=dry([...live,...all].filter(sized));
      if(live.length>=2)out.mosaic=live.map(take);else out.numbers=take(one[0]);
    }
    /* Repli des voyages : une autre grande photo vive du carnet, jamais une photo prise sous l’eau (une statue sous-marine
       n’illustre pas des voyages) ; sinon fond uni et tuiles (annee.js). */
    if(on('trips')&&!out.trips)out.trips=take(rank(pool.filter(id=>free(id)&&grand(id)&&!under(id)))[0]);
    for(const k of Object.keys(out))if(out[k]===undefined)delete out[k];
    return out;
  }
  return {MIN_SESSIONS,VIVID,season,stats,cards,backdrops,runs,shown,nation,countryLine};
});
