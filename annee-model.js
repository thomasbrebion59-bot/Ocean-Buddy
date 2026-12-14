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
    let total=0,first=null,last=null;
    for(const s of Array.isArray(sessions)?sessions:[]){
      if(!s||typeof s.ts!=='number'||!Number.isFinite(s.ts)||s.ts>now)continue;
      const d=new Date(s.ts);if(d.getFullYear()!==year)continue;
      total++;months[d.getMonth()]++;days.add(d.getMonth()*32+d.getDate());
      if(first===null||s.ts<first)first=s.ts;if(last===null||s.ts>last)last=s.ts;
      const spot=(typeof s.id==='string'&&byId.get(s.id))||byName.get(short(s.spot))||null,key=spot?spot.id:'~'+short(s.spot);
      const p=places.get(key)||{id:spot?spot.id:null,name:spot?short(spot.name):short(s.spot),country:spot&&spot.country||'',count:0,months:Array(12).fill(0),sports:new Map(),last:0};
      p.count++;p.months[d.getMonth()]++;p.last=Math.max(p.last,s.ts);
      if(typeof s.act==='string'&&s.act){p.sports.set(s.act,(p.sports.get(s.act)||0)+1);sports.set(s.act,(sports.get(s.act)||0)+1);}
      places.set(key,p);
      if(p.country)countries.set(p.country,(countries.get(p.country)||0)+1);
    }
    const rank=(a,b)=>b.count-a.count||b.last-a.last;
    const placeList=[...places.values()].sort(rank).map(p=>({id:p.id,name:p.name,country:p.country,count:p.count,runs:runs(p.months),sport:[...p.sports].sort((a,b)=>b[1]-a[1])[0]?.[0]||null}));
    const sportList=[...sports].map(([id,count])=>({id,count})).sort((a,b)=>b.count-a.count||(a.id<b.id?-1:1));
    const countryList=[...countries].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(([name])=>name);
    const max=Math.max(...months),bestMonth=max>0?months.indexOf(max):null,ties=max>0?months.filter(n=>n===max).length:0;
    /* Voyages de l’année : datés, commencés dans l’année et déjà commencés aujourd’hui ; jamais l’exemple ni les archivés. */
    const today=new Date(now),iso=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
    const tripList=[];let tripKm=0,tripDays=0;
    for(const t of Array.isArray(trips)?trips:[]){
      if(!t||t.example||t.archived||typeof t.start!=='string'||typeof t.end!=='string'||!t.start.startsWith(year+'-')||t.start>iso)continue;
      const steps=(t.steps||[]).filter(s=>byId.has(s.spotId));if(!steps.length)continue;
      let dist=0,legs=0,prev=null;
      for(const s of steps){const c=point(byId.get(s.spotId));if(c&&prev){dist+=km(prev,c);legs++;}prev=c;}
      const length=Math.round((Date.parse(t.end+'T12:00:00Z')-Date.parse(t.start+'T12:00:00Z'))/86400000)+1;
      tripList.push({id:t.id,name:t.name,start:t.start,end:t.end,days:length>0?length:null,steps:steps.length,km:legs?Math.round(dist):null,spotId:steps[0].spotId});
      if(legs)tripKm+=dist;if(length>0)tripDays+=length;
    }
    tripList.sort((a,b)=>a.start<b.start?-1:1);
    /* La suite : les favoris qui sont dans leur meilleure période le mois qui vient (janvier quand le bilan sort). */
    const nextMonth=(today.getMonth()+1)%12,next=[];
    if(table)for(const id of favs){
      const spot=byId.get(id),entry=spot&&table[id];if(!entry)continue;
      const sport=(spot.sports||[]).find(sp=>Array.isArray(entry[sp])&&typeof entry[sp][1]==='number'&&(entry[sp][1]>>nextMonth&1));
      if(sport)next.push({id,sport});
    }
    const top=placeList[0]&&placeList[0].count>=2?placeList[0]:null;
    return {year,total,days:days.size,first,last,months,activeMonths:months.filter(Boolean).length,bestMonth,bestCount:max>0?max:0,bestShared:ties>1,
      places:placeList,countries:countryList,sports:sportList,topSpot:top,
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
    list.push('share');
    return list;
  }
  /* Photo de fond de chaque carte : toujours un spot du carnet de la personne, et une photo différente d’une carte à l’autre
     tant qu’il en reste. Le spot de l’année garde sa carte et l’image à partager ; la couverture prend le suivant. */
  function backdrops(S,list){
    const visited=S.places.filter(p=>p.id),top=S.topSpot&&S.topSpot.id||null;
    const pool=[...visited.map(p=>p.id),...S.trips.map(t=>t.spotId)].filter((id,i,a)=>a.indexOf(id)===i),out={};
    if(!pool.length)return out;
    const used=new Set(),pick=wanted=>{const all=[...wanted,...pool].filter(Boolean),id=all.find(x=>!used.has(x))||all[0];used.add(id);return id;};
    if(list.includes('spot')){out.spot=top;used.add(top);}
    const inMonth=m=>visited.filter(p=>p.runs.some(([a,b])=>m>=a&&m<=b)).map(p=>p.id);
    for(const card of list){
      if(card==='spot')continue;
      out[card]=card==='share'?top||pool[0]
        :card==='cover'?pick(pool.filter(id=>id!==top))
        :card==='sport'?pick(visited.filter(p=>p.sport===S.sports[0].id).map(p=>p.id))
        :card==='month'?pick(inMonth(S.bestMonth))
        :card==='trips'?pick(S.trips.map(t=>t.spotId))
        :pick([]);
    }
    return out;
  }
  return {MIN_SESSIONS,season,stats,cards,backdrops,runs};
});
