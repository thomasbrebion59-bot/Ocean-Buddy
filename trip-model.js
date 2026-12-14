/* Trips are independent of XP and existing profile storage. */
(function(root,factory){const legacy=typeof module==='object'&&module.exports?require('./legacy-spots.js'):root.OceanLegacySpots;const api=factory(legacy);if(typeof module==='object'&&module.exports)module.exports=api;else root.TripModel=api})(typeof window!=='undefined'?window:this,function(legacy){
  'use strict';
  const KEY='oceanbuddy_trips_v1';
  const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  const text=(v,max=200)=>String(v??'').trim().slice(0,max);
  const newStep=spotId=>({id:uid(),spotId,date:'',notes:'',budget:'',accommodation:'',transport:''});
  const validBudget=v=>!v||(/^\d+(?:[.,]\d{1,2})?$/.test(v)&&Number(v.replace(',','.'))<=10000000);
  const validDate=v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v);
  function dates(start,end){if(!validDate(start)||!validDate(end))throw Error('Choisis des dates valides.');if(start&&end&&end<start)throw Error('La date de retour doit suivre la date de départ.');}
  function stepDate(date,trip){if(!validDate(date))throw Error('Choisis une date valide pour cette étape.');if(date&&((trip.start&&date<trip.start)||(trip.end&&date>trip.end)))throw Error('Cette étape doit être comprise dans les dates du voyage.');}
  /* Case « matériel » de la liste « Avant de partir » : selon le sport du premier spot (le surf garde « planche, leash et
     combinaison » ; un plongeur ou un kayakiste ne prépare pas une planche). Sans sport connu : le surf, comme avant. */
  const EQUIPMENT={surf:'Préparer planche, leash et combinaison',bodyboard:'Préparer bodyboard, palmes et leash',plongee:'Préparer ton matériel de plongée',snorkeling:'Préparer masque, tuba et palmes',paddle:'Préparer paddle, pagaie et aide à la flottabilité',kayak:'Préparer kayak, pagaie et aide à la flottabilité',baignade:'Préparer maillot et serviette',kitesurf:'Préparer aile, lignes et systèmes de sécurité',windsurf:'Préparer planche et gréement'};
  const checklistFor=sport=>defaultChecklist.map((l,i)=>i===1&&EQUIPMENT[sport]?EQUIPMENT[sport]:l);
  const defaultChecklist=['Vérifier les conditions et l’accès aux spots','Préparer planche, leash et combinaison','Prévoir les transports','Choisir les hébergements','Préparer documents et assurance','Emporter gourde et protection solaire'];
  function create(fields={},spotIds=[],opts={}){
    const trip={id:uid(),name:text(fields.name,70)||'Mon voyage',destination:text(fields.destination,100),start:text(fields.start,10),end:text(fields.end,10),notes:'',accommodation:'',transport:'',budget:'',steps:[],checklist:checklistFor(opts&&opts.sport).map(label=>({id:uid(),label,done:false})),archived:false,deleted:false};
    /* Voyage d’exemple (onglet Voyages vide) : étiqueté, jamais compté comme un voyage de la personne ; le modifier le lui donne. */
    if(opts&&opts.example)trip.example=true;
    dates(trip.start,trip.end);spotIds.forEach(id=>trip.steps.push(newStep(id)));return trip;
  }
  function edit(trip,fields){
    const out={...trip};for(const k of ['name','destination','start','end','notes','accommodation','transport','budget'])if(k in fields)out[k]=text(fields[k],k==='name'?70:k==='destination'?100:2000);
    if(!out.name)throw Error('Donne un nom à ton voyage.');dates(out.start,out.end);
    if(!validBudget(out.budget))throw Error('Le budget doit être un montant positif.');
    out.steps.forEach(s=>stepDate(s.date,out));return out;
  }
  function addStep(trip,spotId,knownIds){if(!knownIds.includes(spotId))throw Error('Ce spot ne figure pas dans le catalogue.');return {...trip,steps:[...trip.steps,newStep(spotId)]};}
  function replaceStep(trip,id,spotId,knownIds){
    if(!knownIds.includes(spotId))throw Error('Ce spot ne figure pas dans le catalogue.');
    if(!trip.steps.some(s=>s.id===id))throw Error('Cette étape est introuvable.');
    return {...trip,steps:trip.steps.map(s=>s.id===id?{id:s.id,spotId,date:s.date,notes:s.notes,budget:s.budget||'',accommodation:s.accommodation||'',transport:s.transport||''}:s)};
  }
  function editStep(trip,id,fields){
    const current=trip.steps.find(s=>s.id===id);if(!current)return trip;
    const date='date' in fields?text(fields.date,10):current.date;stepDate(date,trip);
    const budget='budget' in fields?text(fields.budget,40):current.budget||'';
    if(!validBudget(budget))throw Error('Le budget de cette étape doit être un montant positif.');
    return {...trip,steps:trip.steps.map(s=>s.id===id?{...s,date,
      notes:'notes' in fields?text(fields.notes,1000):s.notes,
      budget,accommodation:'accommodation' in fields?text(fields.accommodation,1000):s.accommodation||'',
      transport:'transport' in fields?text(fields.transport,1000):s.transport||''}:s)};
  }
  function moveStep(trip,id,delta){const steps=trip.steps.slice(),i=steps.findIndex(s=>s.id===id),j=i+delta;if(i<0||j<0||j>=steps.length)return trip;[steps[i],steps[j]]=[steps[j],steps[i]];return {...trip,steps};}
  function removeTrip(trips,id){
    const target=trips.find(t=>t.id===id&&!t.deleted);
    if(!target)throw Error('Ce voyage est introuvable ou déjà dans la corbeille.');
    return trips.map(t=>t.id===id?{...t,deleted:true}:t);
  }
  function restoreTrip(trips,id){
    const target=trips.find(t=>t.id===id&&t.deleted);
    if(!target)throw Error('Ce voyage ne figure pas dans la corbeille.');
    return trips.map(t=>t.id===id?{...t,deleted:false}:t);
  }
  function save(storage,trips){storage.setItem(KEY,JSON.stringify({version:1,trips}));}
  function load(storage,knownIds){
    const raw=storage.getItem(KEY);if(!raw)return[];const data=JSON.parse(raw);
    if(data.version!==1||!Array.isArray(data.trips))throw Error('Le carnet de voyages ne peut pas être lu.');
    return data.trips.map(t=>{
      if(!t||typeof t.id!=='string'||!Array.isArray(t.steps)||!Array.isArray(t.checklist))throw Error('Le carnet de voyages est incomplet.');
      const steps=t.steps.filter(s=>s&&typeof s.spotId==='string'&&typeof s.id==='string').map(s=>{
        const original=s.spotId,canonical=legacy?.canonicalId(original),spotId=canonical&&knownIds.includes(canonical)?canonical:original;
        const step={id:text(s.id),spotId,date:text(s.date,10),notes:text(s.notes,1000),
          budget:text(s.budget,40),accommodation:text(s.accommodation,1000),transport:text(s.transport,1000)};
        if(!knownIds.includes(spotId)){
          const archive=legacy?.archive(original)||s.legacy;
          step.legacy={name:text(archive?.name||'Spot indisponible',100),loc:text(archive?.loc||'',100),world:text(archive?.world||'',10)};
        }
        return step;
      });
      const base={...t,steps,checklist:t.checklist.filter(c=>c&&typeof c.id==='string').map(c=>({id:text(c.id),label:text(c.label,160),done:!!c.done})),archived:!!t.archived,deleted:!!t.deleted};
      if(t.example===true)base.example=true;else delete base.example;
      return edit(base,base);
    });
  }
  function duration(t){return t.start&&t.end?Math.round((Date.parse(t.end+'T12:00:00Z')-Date.parse(t.start+'T12:00:00Z'))/86400000)+1:null;}
  /* Où en est un voyage par rapport à aujourd’hui (date locale AAAA-MM-JJ). */
  function countdown(t,today){
    if(!t.start)return {state:'undated',days:null};
    const days=Math.round((Date.parse(t.start+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);
    if(days>0)return {state:'upcoming',days};
    const last=t.end||t.start;
    if(today<=last)return {state:'ongoing',days:Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(t.start+'T12:00:00Z'))/86400000)+1};
    return {state:'past',days:null};
  }
  /* Le voyage à mettre en avant : en cours, puis le prochain départ, puis un voyage sans dates. */
  function nextTrip(trips,today){
    const live=trips.filter(t=>!t.archived&&!t.deleted).map(t=>({trip:t,when:countdown(t,today)}));
    const rank={ongoing:0,upcoming:1,undated:2};
    return live.filter(x=>x.when.state in rank).sort((a,b)=>rank[a.when.state]-rank[b.when.state]||(a.when.days??0)-(b.when.days??0))[0]||null;
  }
  /* Nuits passées à chaque étape : écart avec la date de l’étape suivante (ou la fin du voyage).
     Sans aucune date d’étape, les nuits du voyage sont réparties à parts égales. */
  function stepNights(t){
    const day=d=>Date.parse(d+'T12:00:00Z')/86400000;
    const steps=t.steps||[],dated=steps.some(s=>validDate(s.date)&&s.date);
    if(!dated){
      const d=duration(t);if(!d||!steps.length)return steps.map(()=>({nights:null,basis:null}));
      const total=Math.max(0,d-1),base=Math.floor(total/steps.length),extra=total%steps.length;
      return steps.map((_,i)=>({nights:base+(i<extra?1:0),basis:'split'}));
    }
    return steps.map((s,i)=>{
      if(!s.date)return {nights:null,basis:null};
      const next=steps.slice(i+1).find(x=>x.date&&x.date>=s.date);
      const until=next?next.date:(t.end&&t.end>=s.date?t.end:'');
      return until?{nights:Math.round(day(until)-day(s.date)),basis:'dates'}:{nights:null,basis:null};
    });
  }
  /* Estimation d’hébergement d’un voyage. priceFor(spotId, mois 1-12 ou null) → {lo,hi} ou null. */
  function lodging(t,priceFor){
    const nights=stepNights(t),startMonth=/^\d{4}-(\d{2})/.exec(t.start||'');
    const steps=(t.steps||[]).map((s,i)=>{
      const m=/^\d{4}-(\d{2})/.exec(s.date||'')||startMonth,price=priceFor(s.spotId,m?Number(m[1]):null);
      const n=nights[i].nights;
      return {stepId:s.id,spotId:s.spotId,nights:n,basis:nights[i].basis,perNight:price||null,total:price&&n!==null?{lo:price.lo*n,hi:price.hi*n}:null};
    });
    const priced=steps.filter(s=>s.total);
    const total=priced.length?{lo:priced.reduce((a,s)=>a+s.total.lo,0),hi:priced.reduce((a,s)=>a+s.total.hi,0)}:null;
    const withPrice=steps.filter(s=>s.perNight);
    const cheapest=withPrice.length>1?withPrice.reduce((a,s)=>(s.perNight.lo+s.perNight.hi)<(a.perNight.lo+a.perNight.hi)?s:a):null;
    const uniqueSpots=new Set(withPrice.map(s=>s.spotId)).size;
    return {steps,total,nights:priced.reduce((a,s)=>a+s.nights,0),complete:steps.length>0&&priced.length===steps.length,
      cheapest:cheapest&&uniqueSpots>1?cheapest:null};
  }
  function progress(t){const total=t.checklist.length,done=t.checklist.filter(c=>c.done).length;return {done,total,pct:total?Math.round(done/total*100):0};}
  /* ---------- Où en est la préparation (14 déc. 2026) ----------
     Quatre choses du plan (au moins une étape, les deux dates, un hébergement, un transport : noté pour le voyage ou pour
     chaque étape) pèsent 60 % à parts égales ; la liste « Avant de partir » pèse 40 %, au prorata des cases cochées (sans
     liste, le plan pèse tout). Le budget ne compte pas : beaucoup de voyages n’en ont pas, on ne bloque pas le 100 % dessus.
     next : la première chose à faire, dans l’ordre où on prépare un voyage ; null quand tout est prêt. */
  function readiness(t){
    const steps=t.steps||[],n=steps.length,every=k=>n>0&&steps.every(s=>s[k]);
    const items=[{key:'steps',done:n>0},{key:'dates',done:!!(t.start&&t.end)},{key:'stay',done:!!t.accommodation||every('accommodation')},{key:'transport',done:!!t.transport||every('transport')}];
    const p=progress(t),plan=items.filter(i=>i.done).length/items.length;
    const pct=Math.round(p.total?plan*60+p.done/p.total*40:plan*100);
    const missing=items.find(i=>!i.done);
    return {pct,items,checklist:{done:p.done,total:p.total},next:missing?missing.key:(p.total&&p.done<p.total?'checklist':null)};
  }
  /* ---------- Saison d’un voyage ----------
     La table assets/data/spot-saisons.js (scripts/build-season-levels.cjs) donne, par spot et par sport, le niveau des douze
     mois et les meilleurs mois, calculés par le modèle des fiches : un voyage ne dit jamais autre chose qu’une fiche. */
  /* Mois (0-11) d’une étape : sa date, sinon le départ du voyage ; null sans date. */
  function stepMonth(t,s){const m=/^\d{4}-(\d{2})/.exec((s&&s.date)||(t&&t.start)||'');return m?Number(m[1])-1:null;}
  const own=(o,k)=>(o!=null&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined);
  /* Entrée de la table : {levels:[0 à 3 ou null, ×12], best:[mois], unseen}. unseen : sport de vent que nos moyennes ne voient pas. */
  function seasonEntry(table,spotId,sport){
    const v=own(own(table,spotId),sport);
    if(v==='u')return {levels:Array(12).fill(null),best:[],unseen:true};
    if(!Array.isArray(v)||typeof v[0]!=='string'||v[0].length!==12)return null;
    const levels=[...v[0]].map(ch=>(ch>='0'&&ch<='3'?Number(ch):null)),best=[];
    for(let m=0;m<12;m++)if(v[1]&(1<<m))best.push(m);
    return {levels,best,unseen:false};
  }
  /* Sport dont on lit la saison pour une étape : le sport voulu s’il est dans la table, sinon le premier sport du spot qui y est. */
  function seasonPick(table,spotId,sports,want){
    const list=[want,...(sports||[])].filter((a,i,all)=>a&&all.indexOf(a)===i);
    for(const sport of list){const entry=seasonEntry(table,spotId,sport);if(entry)return {sport,entry};}
    return null;
  }
  /* Le voyage mois par mois. entries : une entrée par étape (ou null). Pour chaque mois : combien d’étapes notées sont dans
     leurs meilleurs mois (best) et combien sont « peu favorable » (low). window : les mois où le plus d’étapes sont au mieux
     en même temps ; all : ces mois conviennent à toutes les étapes notées. Aucun classement : seulement ce que disent les fiches. */
  function tripSeason(entries){
    const rated=(entries||[]).filter(e=>e&&!e.unseen&&e.levels.some(v=>v!=null));
    const months=[];
    for(let m=0;m<12;m++)months.push({m,best:rated.filter(e=>e.best.includes(m)).length,low:rated.filter(e=>e.levels[m]===0).length});
    const max=Math.max(0,...months.map(x=>x.best));
    return {rated:rated.length,months,max,window:max>0?months.filter(x=>x.best===max).map(x=>x.m):[],all:max>0&&max===rated.length};
  }
  /* ---------- Ordre le plus court ----------
     points : [{id,lat,lon}] dans l’ordre des étapes. La première étape reste le départ ; le trajet ne revient pas au départ.
     Jusqu’à 9 étapes : toutes les permutations (40 320 au plus), puis l’ordre le plus naturel parmi les plus courts ;
     au-delà : plus proche voisin, puis échanges 2-opt.
     Rend l’ordre des identifiants et les deux longueurs à vol d’oiseau (km) ; null s’il manque une position ou sous 3 étapes. */
  function shortestOrder(points){
    const pts=points||[];
    if(pts.length<3||pts.some(p=>!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)))return null;
    const rad=Math.PI/180,km=(a,b)=>{const dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad,x=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));};
    const n=pts.length,d=pts.map(a=>pts.map(b=>km(a,b))),len=o=>o.reduce((sum,v,i)=>i?sum+d[o[i-1]][v]:0,0);
    const start=pts.map((_,i)=>i),before0=len(start);let bestOrder=start.slice(),bestLen=before0;
    if(n<=9){
      const rest=start.slice(1),used=Array(rest.length).fill(false),cur=[0];
      const search=(limit,found)=>(function walk(total){
        if(total>limit())return;
        if(cur.length===n){found(total);return;}
        for(let i=0;i<rest.length;i++){if(used[i])continue;used[i]=true;const last=cur[cur.length-1];cur.push(rest[i]);walk(total+d[last][rest[i]]);cur.pop();used[i]=false;}
      })(0);
      search(()=>bestLen-1e-9,total=>{bestLen=total;bestOrder=cur.slice();});
      /* Parmi les ordres à 3 % du plus court, celui qui garde les spots voisins ensemble (somme des racines des trajets la
         plus basse : beaucoup de petits sauts et peu de grands). Sans cela, avec une étape lointaine, deux spots à 6 km
         l’un de l’autre pouvaient être séparés par un aller-retour de 1 400 km pour deux kilomètres de gain. */
      const near=Math.min(bestLen*1.03,before0-1e-9),hops=o=>o.reduce((sum,v,i)=>i?sum+Math.sqrt(d[o[i-1]][v]):0,0);
      let calm=hops(bestOrder);
      search(()=>near,total=>{const k=hops(cur);if(k<calm-1e-9){calm=k;bestLen=total;bestOrder=cur.slice();}});
    }else{
      const left=new Set(start.slice(1)),o=[0];
      while(left.size){const last=o[o.length-1];let pick=null;for(const j of left)if(pick===null||d[last][j]<d[last][pick])pick=j;o.push(pick);left.delete(pick);}
      for(let improved=true,guard=0;improved&&guard<200;guard++){
        improved=false;
        for(let i=1;i<n-1;i++)for(let j=i+1;j<n;j++){const next=o.slice(0,i).concat(o.slice(i,j+1).reverse(),o.slice(j+1));if(len(next)<len(o)-1e-9){o.splice(0,n,...next);improved=true;}}
      }
      if(len(o)<bestLen-1e-9){bestLen=len(o);bestOrder=o;}
    }
    const before=len(start);
    return {order:bestOrder.map(i=>pts[i].id),before,after:bestLen,saved:before-bestLen,changed:bestOrder.some((v,i)=>v!==i)};
  }
  /* Applique un ordre d’identifiants d’étapes ; un ordre incomplet ou étranger laisse le voyage tel quel. */
  function reorder(trip,ids){
    const byId=new Map(trip.steps.map(s=>[s.id,s]));
    if(!Array.isArray(ids)||ids.length!==trip.steps.length||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id)))return trip;
    return {...trip,steps:ids.map(id=>byId.get(id))};
  }
  /* ---------- Lien de partage d’un voyage ----------
     Le lien porte le voyage lui-même, sans serveur : son nom, sa destination, les identifiants des spots et, seulement si
     la personne le demande, les deux dates. Jamais les notes, le budget, l’hébergement ni le transport. Forme : JSON compact
     {v,n,d,s,a,b} en UTF-8, encodé en base64 pour adresse (lettres, chiffres, tiret et tiret bas). */
  const SHARE_MAX=4000;
  const toB64=str=>{const bytes=new TextEncoder().encode(str);let bin='';for(const b of bytes)bin+=String.fromCharCode(b);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const fromB64=code=>{const bin=atob(code.replace(/-/g,'+').replace(/_/g,'/'));return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));};
  function shareCode(trip,opts={}){
    const ids=(trip&&trip.steps||[]).map(s=>s.spotId).filter(id=>typeof id==='string'&&/^[\w-]{1,80}$/.test(id));
    if(!ids.length||ids.length>30)throw Error('Ajoute entre 1 et 30 étapes pour partager ce voyage.');
    const data={v:1,n:text(trip.name,70),s:ids};
    if(trip.destination)data.d=text(trip.destination,100);
    if(opts.dates&&trip.start&&trip.end){data.a=trip.start;data.b=trip.end;}
    return toB64(JSON.stringify(data));
  }
  /* Lecture d’un lien reçu : rien n’y est tenu pour sûr. Les spots absents du catalogue sont laissés de côté (lien fait par
     une version plus récente) ; sans aucun spot connu, ou avec un code illisible, le lien est refusé. */
  function fromShareCode(code,knownIds){
    const bad=()=>Error('Ce lien de voyage ne peut pas être lu.');
    if(typeof code!=='string'||!/^[\w-]{8,}$/.test(code)||code.length>SHARE_MAX)throw bad();
    let data;try{data=JSON.parse(fromB64(code));}catch(_){throw bad();}
    if(!data||typeof data!=='object'||data.v!==1||!Array.isArray(data.s)||data.s.length>30)throw bad();
    const known=new Set(knownIds||[]),spotIds=data.s.filter(id=>typeof id==='string'&&known.has(id));
    if(!spotIds.length)throw bad();
    const str=(v,max)=>(typeof v==='string'?text(v,max):''),a=str(data.a,10),b=str(data.b,10),dated=!!a&&!!b&&validDate(a)&&validDate(b)&&b>=a;
    return {name:str(data.n,70)||'Voyage partagé',destination:str(data.d,100),start:dated?a:'',end:dated?b:'',spotIds,missing:data.s.length-spotIds.length};
  }
  return {KEY,uid,create,edit,addStep,replaceStep,editStep,moveStep,removeTrip,restoreTrip,load,save,duration,countdown,nextTrip,progress,stepNights,lodging,defaultChecklist,checklistFor,readiness,stepMonth,seasonEntry,seasonPick,tripSeason,shortestOrder,reorder,shareCode,fromShareCode};
});
