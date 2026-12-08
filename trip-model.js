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
  /* Contrat moteur M2 (8 déc. 2026) : les voyages peuvent porter en plus, seulement s'ils existent, « conseils » (notes
     ajoutées par OceanTrips.addNote), « modifie » (horodatage de la dernière écriture) et « historique » (la version perdante
     d'un conflit). Ces champs sont FACULTATIFS : le carnet reste écrit en version 1, la seule que lisent les versions
     déjà installées de l'app (elles refusent toute autre version, puis bloquent l'écriture) et celle que réécrit la
     synchronisation du compte (account-sync-model.js). Une ancienne version garde ces champs quand elle réécrit un voyage
     (edit recopie le voyage entier). La version 2, écrite par un essai de cette branche, reste lue. */
  const VERSION=1,VERSIONS=[1,2];
  function save(storage,trips){storage.setItem(KEY,JSON.stringify({version:VERSION,trips}));}
  function load(storage,knownIds){
    const raw=storage.getItem(KEY);if(!raw)return[];const data=JSON.parse(raw);
    if(!data||!VERSIONS.includes(data.version)||!Array.isArray(data.trips))throw Error('Le carnet de voyages ne peut pas être lu.');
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
      if('conseils' in t)base.conseils=cleanNotes(t.conseils);
      if('modifie' in t){if(Number.isFinite(t.modifie)&&t.modifie>0)base.modifie=t.modifie;else delete base.modifie;}
      if('historique' in t)base.historique=cleanHistory(t.historique);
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
  /* ---------- Écritures publiques (contrat moteur M2) ----------
     Fonctions pures : elles reçoivent la liste complète des voyages et rendent {ok:true, trips, id…} ou {ok:false, erreur}.
     Elles ne lèvent jamais d'erreur sur une donnée de travers et ne modifient jamais la liste reçue. */
  const NOTES_MAX=200,HISTORY_MAX=5,DAY=/^\d{4}-\d{2}-\d{2}$/;
  /* Poids d'un voyage : la synchronisation du compte refuse un élément de plus de 32 768 octets (account-sync-model.js,
     LIMITS.itemBytes). Un voyage reste sous 24 000 octets, marge comprise : conseils et historique compris. */
  const OCTETS_MAX=24000;
  function poids(v){
    let j='';try{j=JSON.stringify(v)||'';}catch(_){return Infinity;}
    if(typeof TextEncoder!=='undefined')return new TextEncoder().encode(j).length;
    if(typeof Buffer!=='undefined')return Buffer.byteLength(j);
    return j.length*3;
  }
  /* Retire l'historique le plus ancien tant que le voyage dépasse le poids permis. */
  function alleger(t){
    let h=Array.isArray(t.historique)?t.historique.slice():null,out=t;
    while(h&&h.length&&poids(out)>OCTETS_MAX){h=h.slice(1);out={...t,historique:h};}
    return out;
  }
  const list=v=>Array.isArray(v)?v.filter(t=>t&&typeof t==='object'&&typeof t.id==='string'):[];
  const ids=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
  const live=(trips,id)=>typeof id==='string'&&id?list(trips).find(t=>t.id===id&&!t.archived&&!t.deleted)||null:null;
  const stamp=(t,now)=>({...t,modifie:Number.isFinite(now)?now:Date.now()});
  const swap=(trips,next)=>list(trips).map(t=>t.id===next.id?next:t);
  /* Une date du contrat : vide (null, undefined, '') ou AAAA-MM-JJ réelle. */
  const dateOk=v=>v==null||v===''||typeof v==='string'&&DAY.test(v)&&validDate(v);
  function cleanNotes(v){
    if(!Array.isArray(v))return[];
    return v.filter(n=>n&&typeof n==='object'&&typeof n.id==='string'&&text(n.texte,1000)).slice(-NOTES_MAX).map(n=>{
      const out={id:text(n.id,80),texte:text(n.texte,1000)};
      if(typeof n.spotId==='string'&&text(n.spotId,80))out.spotId=text(n.spotId,80);
      if(typeof n.source==='string'&&text(n.source,40))out.source=text(n.source,40);
      if(Number.isFinite(n.ajoute))out.ajoute=n.ajoute;
      return out;
    });
  }
  function cleanHistory(v){
    if(!Array.isArray(v))return[];
    return v.filter(h=>h&&typeof h==='object'&&h.voyage&&typeof h.voyage==='object').slice(-HISTORY_MAX)
      .map(h=>{const voyage={...h.voyage};delete voyage.historique;return {remplace:Number.isFinite(h.remplace)?h.remplace:0,voyage};});
  }
  /* OceanTrips.create : un nom est requis (pas de « Mon voyage » inventé), dates facultatives. */
  function creer(trips,fields,spotIds,knownIds,opts){
    try{
      const f=fields&&typeof fields==='object'?fields:{},name=text(f.name,70);
      if(!name)return {ok:false,erreur:'nom_requis'};
      if(!dateOk(f.start)||!dateOk(f.end)||f.start&&f.end&&f.end<f.start)return {ok:false,erreur:'dates_invalides'};
      const wanted=spotIds==null?[]:Array.isArray(spotIds)?spotIds:null,known=ids(knownIds);
      if(!wanted||wanted.some(id=>typeof id!=='string'||!known.includes(id)))return {ok:false,erreur:'spot_inconnu'};
      const trip=stamp(create({name,destination:typeof f.destination==='string'?f.destination:'',start:f.start||'',end:f.end||''},wanted,{sport:opts&&opts.sport}),opts&&opts.maintenant);
      return {ok:true,id:trip.id,trips:[...list(trips),trip]};
    }catch(_){return {ok:false,erreur:'stockage'};}  /* dates et spots déjà contrôlés : une exception ici est imprévue */
  }
  function ajouterEtape(trips,id,spotId,knownIds,maintenant){
    const t=live(trips,id);if(!t)return {ok:false,erreur:'introuvable'};
    if(typeof spotId!=='string'||!ids(knownIds).includes(spotId))return {ok:false,erreur:'spot_inconnu'};
    try{return {ok:true,id,trips:swap(trips,stamp(addStep({...t,steps:Array.isArray(t.steps)?t.steps:[]},spotId,ids(knownIds)),maintenant))};}
    catch(_){return {ok:false,erreur:'stockage'};}  /* spot déjà contrôlé : une exception ici est imprévue */
  }
  /* stepIds : toutes les étapes du voyage, chacune une fois, dans le nouvel ordre. */
  function reordonner(trips,id,stepIds,maintenant){
    const t=live(trips,id);if(!t)return {ok:false,erreur:'introuvable'};
    const steps=Array.isArray(t.steps)?t.steps:[],order=Array.isArray(stepIds)?stepIds:null;
    if(!order||order.length!==steps.length||new Set(order).size!==order.length||order.some(x=>!steps.some(s=>s&&s.id===x)))return {ok:false,erreur:'etapes_differentes'};
    return {ok:true,id,trips:swap(trips,stamp({...t,steps:order.map(x=>steps.find(s=>s.id===x))},maintenant))};
  }
  /* Une date vide retire la date. Une étape déjà datée hors des nouvelles dates rend aussi dates_invalides. */
  function changerDates(trips,id,start,end,maintenant){
    const t=live(trips,id);if(!t)return {ok:false,erreur:'introuvable'};
    if(!dateOk(start)||!dateOk(end)||start&&end&&end<start)return {ok:false,erreur:'dates_invalides'};
    try{return {ok:true,id,trips:swap(trips,stamp(edit(t,{start:start||'',end:end||''}),maintenant))};}
    catch(_){return {ok:false,erreur:'dates_invalides'};}
  }
  /* « Ajouter ce conseil à mon voyage ». Un spot hors catalogue n'est pas gardé (le conseil, si). « plein » : 200 conseils,
     ou un voyage qui dépasserait OCTETS_MAX même après avoir retiré son historique le plus ancien. */
  function ajouterConseil(trips,id,note,knownIds,maintenant){
    const t=live(trips,id);if(!t)return {ok:false,erreur:'introuvable'};
    const n=note&&typeof note==='object'?note:{},texte=typeof n.texte==='string'?text(n.texte,1000):'';
    if(!texte)return {ok:false,erreur:'texte_vide'};
    const notes=cleanNotes(t.conseils);if(notes.length>=NOTES_MAX)return {ok:false,erreur:'plein'};
    const at=Number.isFinite(maintenant)?maintenant:Date.now(),out={id:'c_'+uid(),texte,ajoute:at};
    if(typeof n.spotId==='string'&&ids(knownIds).includes(n.spotId))out.spotId=n.spotId;
    if(typeof n.source==='string'&&text(n.source,40))out.source=text(n.source,40);
    const next=alleger(stamp({...t,conseils:[...notes,out]},at));
    if(poids(next)>OCTETS_MAX)return {ok:false,erreur:'plein'};
    return {ok:true,id,noteId:out.id,trips:swap(trips,next)};
  }
  /* Ce qui a changé entre deux listes enregistrées : {raison:'cree'|'modifie'|'supprime'|'archive'|'restaure', id}. */
  function changement(before,next){
    const a=list(before),b=list(next),old=new Map(a.map(t=>[t.id,t]));
    const created=b.find(t=>!old.has(t.id));if(created)return {raison:'cree',id:created.id};
    for(const t of b){const o=old.get(t.id);if(o===t)continue;
      if(!o.deleted&&t.deleted)return {raison:'supprime',id:t.id};
      if(o.deleted&&!t.deleted)return {raison:'restaure',id:t.id};
      if(!o.archived&&t.archived)return {raison:'archive',id:t.id};
      if(o.archived&&!t.archived)return {raison:'restaure',id:t.id};}
    const gone=a.find(t=>!b.some(x=>x.id===t.id));if(gone)return {raison:'supprime',id:gone.id};
    const changed=b.find(t=>old.get(t.id)!==t);
    return {raison:'modifie',id:changed?changed.id:null};
  }
  /* Horodate les voyages réécrits (objet différent de l'ancien) : sert à la règle de conflit. */
  function horodater(before,next,maintenant){
    const old=new Map(list(before).map(t=>[t.id,t])),at=Number.isFinite(maintenant)?maintenant:Date.now();
    return Array.isArray(next)?next.map(t=>t&&typeof t==='object'&&old.get(t.id)!==t?{...t,modifie:at}:t):[];
  }
  /* Règle de conflit : la dernière modification gagne, l'autre version va dans son historique (5 au plus, le plus ancien
     sort d'abord, et l'historique ne fait jamais dépasser OCTETS_MAX). Sans horodatage des deux côtés, le voyage local gagne.
     fusionnerDetail rend {voyage, garde} : garde vaut false si la version perdante n'a pas pu entrer dans l'historique (voyage
     trop lourd) ; la synchronisation la garde alors en copie dans la Corbeille. Branchée dans account-sync-model.js (merge). */
  function fusionnerDetail(local,distant){
    const ok=t=>t&&typeof t==='object'&&typeof t.id==='string';
    if(!ok(local))return {voyage:ok(distant)?distant:null,garde:true};if(!ok(distant)||local===distant)return {voyage:local,garde:true};
    const tl=Number.isFinite(local.modifie)?local.modifie:0,td=Number.isFinite(distant.modifie)?distant.modifie:0;
    const [win,lose]=td>tl?[distant,local]:[local,distant];
    const strip=t=>{const c={...t};delete c.historique;return c;};
    if(JSON.stringify(strip(win))===JSON.stringify(strip(lose)))return {voyage:win,garde:true};
    const entree={remplace:Number.isFinite(win.modifie)?win.modifie:0,voyage:strip(lose)};
    const voyage=alleger({...win,historique:[...cleanHistory(win.historique),...cleanHistory(lose.historique),entree].slice(-HISTORY_MAX)});
    const h=voyage.historique;
    return {voyage,garde:poids(voyage)<=OCTETS_MAX&&h.length>0&&h[h.length-1]===entree};
  }
  function fusionner(local,distant){return fusionnerDetail(local,distant).voyage;}
  /* Copie détachée d'un voyage (OceanTrips.get) : modifier la copie ne change rien au carnet. */
  function copie(trips,id){
    const t=typeof id==='string'&&id?list(trips).find(x=>x.id===id&&!x.deleted):null;
    if(!t)return null;try{return JSON.parse(JSON.stringify(t));}catch(_){return null;}
  }
  return {KEY,VERSION,OCTETS_MAX,poids,uid,creer,ajouterEtape,reordonner,changerDates,ajouterConseil,changement,horodater,fusionner,fusionnerDetail,copie,create,edit,addStep,replaceStep,editStep,moveStep,removeTrip,restoreTrip,load,save,duration,countdown,nextTrip,progress,stepNights,lodging,defaultChecklist,checklistFor};
});
