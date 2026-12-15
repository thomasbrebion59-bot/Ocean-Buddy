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
    const max=Math.max(...months),bestMonth=max>0?months.indexOf(max):null,ties=max>0?months.filter(n=>n===max).length:0;
    /* Voyages de l’année : datés, commencés dans l’année et déjà commencés aujourd’hui ; jamais l’exemple ni les archivés.
       Un voyage daté est un plan, pas un départ : il ne compte (carte, jours, kilomètres) que si au moins une session a
       été notée entre ses dates.
       Les jours comptés sont ceux déjà vécus, dans l’année : un voyage en cours ne compte pas ses jours à venir, un voyage
       à cheval sur le 31 décembre ne compte pas ses jours de janvier. */
    const today=new Date(now),iso=isoOf(today),lived=[...noted];
    const tripList=[];let tripKm=0,tripDays=0;
    for(const t of Array.isArray(trips)?trips:[]){
      if(!t||t.example||t.archived||typeof t.start!=='string'||typeof t.end!=='string'||!t.start.startsWith(year+'-')||t.start>iso)continue;
      const steps=(t.steps||[]).filter(s=>byId.has(s.spotId));if(!steps.length)continue;
      if(!lived.some(d=>d>=t.start&&d<=t.end))continue;
      let dist=0,legs=0,prev=null;
      for(const s of steps){const c=point(byId.get(s.spotId));if(c&&prev){dist+=km(prev,c);legs++;}prev=c;}
      const until=[t.end,iso,year+'-12-31'].sort()[0];
      const length=Math.round((Date.parse(until+'T12:00:00Z')-Date.parse(t.start+'T12:00:00Z'))/86400000)+1;
      tripList.push({id:t.id,name:t.name,start:t.start,end:t.end,days:length>0?length:null,ongoing:t.end>iso,steps:steps.length,km:legs?Math.round(dist):null,spotId:steps[0].spotId,stepIds:steps.map(x=>x.spotId)});
      /* La distance d’un voyage encore en cours n’est pas encore parcourue : elle n’entre pas dans le total. */
      if(legs&&t.end<=iso)tripKm+=dist;if(length>0)tripDays+=length;
    }
    tripList.sort((a,b)=>a.start<b.start?-1:1);
    /* La suite : les favoris qui sont dans leur meilleure période le mois qui vient. En janvier (fin de la fenêtre du
       bilan), c’est janvier lui-même : la carte parle de maintenant, pas de février. */
    const nextMonth=today.getMonth()===0?0:(today.getMonth()+1)%12,next=[];
    if(table)for(const id of favs){
      const spot=byId.get(id),entry=spot&&table[id];if(!entry)continue;
      const sport=(spot.sports||[]).find(sp=>Array.isArray(entry[sp])&&typeof entry[sp][1]==='number'&&(entry[sp][1]>>nextMonth&1));
      if(sport)next.push({id,sport});
    }
    const top=placeList[0]&&placeList[0].count>=2?placeList[0]:null;
    /* Égalités : jamais tranchées en silence. Le spot ou le sport « de l’année » est alors présenté comme l’un d’eux, avec les autres. */
    const spotTies=top?placeList.slice(1).filter(p=>p.count===top.count&&p.name!==top.name).map(p=>p.name):[];
    const sportTies=sportList.length?sportList.slice(1).filter(s=>s.count===sportList[0].count).map(s=>s.id):[];
    const sportTotal=sportList.reduce((n,s)=>n+s.count,0);
    /* Le spot du mois le plus actif : seulement s’il domine vraiment ce mois-là (au moins deux sessions, et plus que tout autre). */
    const inBest=bestMonth===null||ties>1?[]:placeList.filter(p=>p.months[bestMonth]>0).sort((a,b)=>b.months[bestMonth]-a.months[bestMonth]);
    const monthSpot=inBest[0]&&inBest[0].months[bestMonth]>=2&&(!inBest[1]||inBest[0].months[bestMonth]>inBest[1].months[bestMonth])?{id:inBest[0].id,name:inBest[0].name,count:inBest[0].months[bestMonth]}:null;
    return {year,total,undated,days:days.size,first,last,months,activeMonths:months.filter(Boolean).length,bestMonth,bestCount:max>0?max:0,bestShared:ties>1,
      places:placeList,countries:countryList,sports:sportList,sportTotal,sportTies,topSpot:top,spotTies,monthSpot,
      trips:tripList,tripKm:Math.round(tripKm),tripDays,nextMonth,next,
      enough:total>=MIN_SESSIONS||tripList.length>0};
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
  /* Photos des cartes : toujours des spots du carnet de la personne. Une même photo ne revient pas sur deux cartes qui se
     suivent quand on peut l’éviter, ni deux fois sur une même carte ; à défaut, une photo pas encore vue ; et le spot de
     l’année, qui a sa carte et l’image à partager, n’est pas repris ailleurs s’il y a mieux.
     Fixes : le spot de l’année (sa carte, l’image à partager), la couverture (la plus grande photo des autres spots visités).
     Choisies ensuite, dans l’ordre : la mosaïque des chiffres (sans la couverture, sans le spot de l’année quand cinq autres
     photos existent ; jamais la couverture, sa voisine), l’ordre des favoris en saison (ceux qu’on vient de voir passent après),
     les voyages (une vignette par ligne prise parmi ses étapes, et une grande photo qui n’est pas en ligne), la vignette du spot du mois (seulement si la carte
     voisine ne la montre pas déjà).
     opts.pixels(id) : nombre de points de la photo d’un spot (0 = pas de photo) ; sans lui, toutes se valent. */
  function backdrops(S,list,opts){
    const px=opts&&typeof opts.pixels==='function'?opts.pixels:()=>1,has=id=>!!id&&px(id)>0;
    const uniq=a=>a.filter((id,i)=>has(id)&&a.indexOf(id)===i);
    const visited=S.places.filter(p=>p.id).map(p=>p.id),top=S.topSpot&&S.topSpot.id||null,steps=t=>t.stepIds||[t.spotId];
    const pool=uniq([...visited,...S.trips.flatMap(steps),...S.next.map(n=>n.id)]),out={};
    /* seen : 2 pour une photo déjà vue en grand (fond d’une carte), 1 pour une vignette ou une case de la mosaïque. */
    const shown={},seen=new Map(),show=(card,ids,small)=>{ids=ids.filter(Boolean);shown[card]=(shown[card]||[]).concat(ids);ids.forEach(id=>seen.set(id,Math.max(seen.get(id)||0,small?1:2)));};
    const near=card=>{const i=list.indexOf(card),s=new Set();for(const c of [list[i-1],list[i+1]])for(const id of shown[c]||[])s.add(id);return s;};
    /* Le meilleur candidat : jamais deux fois sur la carte, puis pas sur une carte voisine, puis pas le spot de l’année, puis
       (extra) un sujet de la carte plutôt qu’un autre spot, puis pas déjà vu (en grand, c’est pire qu’en petit). */
    const best=(cands,card,here=new Set(),extra=()=>0)=>{const n=near(card);let pick=null,low=Infinity;
      for(const id of uniq(cands)){const score=(here.has(id)?1000:0)+(n.has(id)?100:0)+(id===top?10:0)+extra(id)+(seen.get(id)||0);if(score<low){low=score;pick=id;}}return pick;};
    const big=ids=>ids.map((id,i)=>({id,i,n:px(id)})).sort((a,b)=>b.n-a.n||a.i-b.i).map(o=>o.id);
    const vis=visited.filter(has),others=vis.filter(id=>id!==top);
    if(list.includes('spot')&&has(top)){out.spot=top;show('spot',[top]);}
    if(!pool.length){out.mosaic=[];return out;}
    if(list.includes('cover')){out.cover=[...big(others),...big(pool.filter(id=>id!==top)),...pool][0];show('cover',[out.cover]);}
    if(list.includes('share')){out.share=out.spot||out.cover;show('share',[out.share]);}
    const rest=vis.filter(id=>id!==out.cover),lean=rest.filter(id=>id!==top);
    out.mosaic=(lean.length>=5?lean:rest).slice(0,6);
    if(list.includes('numbers')){if(out.mosaic.length>=3)show('numbers',out.mosaic,true);else{out.numbers=best(pool,'numbers');show('numbers',[out.numbers]);}}
    /* Les favoris en saison sont le contenu de leur carte : choisis avant les voyages, en laissant aux voyages leurs étapes. */
    if(list.includes('next')){
      const n=near('next'),legs=new Set(list.includes('trips')?S.trips.slice(0,3).flatMap(steps):[]);
      const rank=id=>(has(id)?0:1000)+(n.has(id)?100:0)+(id===top?10:0)+(legs.has(id)?5:0)+(seen.get(id)||0);
      out.next=S.next.map((x,i)=>({id:x.id,i,r:rank(x.id)})).sort((a,b)=>a.r-b.r||a.i-b.i).map(o=>o.id);
      show('next',out.next.slice(0,3).filter(has),true);
    }
    if(list.includes('trips')){
      const here=new Set();out.thumbs={};
      for(const t of S.trips.slice(0,3)){const id=best(steps(t),'trips',here);out.thumbs[t.id]=id;if(id)here.add(id);}
      const legs=new Set(S.trips.flatMap(steps));
      out.trips=best([...legs,...pool],'trips',here,id=>legs.has(id)?0:3);show('trips',[out.trips]);show('trips',[...here],true);
    }
    if(list.includes('month')&&S.monthSpot&&has(S.monthSpot.id)&&!near('month').has(S.monthSpot.id))out.month=S.monthSpot.id;
    return out;
  }
  return {MIN_SESSIONS,season,stats,cards,backdrops,runs};
});
