/* Ocean Buddy : « Ton prochain départ », modèle PUR (aucun accès au DOM ni au réseau).
   Le compte à rebours J-x de l'accueil et la ligne qui change avec lui.
   Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md, section 2 (Accueil, « Ton prochain départ ») et section 8.
   Règles tenues ici, vérifiées par tests/attente-model.test.js :
   - seuls les voyages du carnet (trips.js, format de trip-model.js) qui ont une date comptent ; sans voyage daté, rien ;
   - J-30 et plus : la saison ; J-7 : le sac ; J-3 : la salutation locale ; J-1 : la météo prévue, seulement si elle
     est fournie. Entre deux paliers, la ligne du palier précédent reste (J-12 : la saison, J-5 : le sac, J-2 : la
     salutation, le jour même : la météo) ;
   - une ligne n'est jamais vide ni inventée : sans donnée pour son palier, on reprend le palier d'avant ; sans rien du
     tout, null. Le français est la clé de window.obT ; les données (mois, mots locaux) sont dans la langue demandée. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AttenteModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const JOUR_MS=864e5;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
  const num=v=>typeof v==='number'&&Number.isFinite(v);
  /* Date du carnet : « AAAA-MM-JJ » réelle (même contrôle que trip-model.js, validDate). */
  const dateValide=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
  /* Jour civil local de « maintenant » (le départ se compte en jours du calendrier, pas en heures). */
  function aujourdhui(maintenant){
    const d=maintenant instanceof Date?maintenant:new Date(num(maintenant)?maintenant:Date.now());
    if(Number.isNaN(d.getTime()))return null;
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  const ecart=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/JOUR_MS);

  /* trips : la liste de OceanTrips.list() (voyages actifs) ou le carnet entier (TripModel.load) ; les voyages archivés ou
     dans la corbeille sont ignorés. Un départ = la date d'une étape (son spot) ou la date de début du voyage (le spot de
     sa première étape). Le plus proche à venir, aujourd'hui compris. Rend {voyage:{id,nom}, spotId, date, jours} ou null. */
  function prochainDepart(trips,maintenant){
    const jour=aujourdhui(maintenant);if(!jour||!Array.isArray(trips))return null;
    let best=null;
    for(const t of trips){
      if(!isObj(t)||t.archived||t.deleted||typeof t.id!=='string')continue;
      const steps=Array.isArray(t.steps)?t.steps.filter(s=>isObj(s)&&typeof s.spotId==='string'&&s.spotId):[];
      const departs=[];
      for(const s of steps)if(dateValide(s.date))departs.push({date:s.date,spotId:s.spotId});
      if(dateValide(t.start)&&steps.length){
        /* Au début du voyage, le spot est celui de la première étape datée ce jour-là, sinon la première étape. */
        const ce=steps.find(s=>s.date===t.start)||steps.find(s=>!dateValide(s.date)||s.date>=t.start)||steps[0];
        departs.push({date:t.start,spotId:ce.spotId});
      }
      for(const d of departs){
        if(d.date<jour)continue;
        if(!best||d.date<best.date)best={voyage:{id:t.id,nom:str(t.name)||null},spotId:d.spotId,date:d.date,jours:ecart(jour,d.date)};
      }
    }
    return best;
  }

  /* ---------- la ligne du moment ---------- */
  const MOIS={fr:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],
    en:['January','February','March','April','May','June','July','August','September','October','November','December'],
    es:['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']};
  const moisValide=m=>Number.isInteger(m)&&m>=0&&m<=11;
  /* Mois du départ : sources.date (AAAA-MM-JJ), sinon sources.mois (0 = janvier), sinon maintenant + jours. */
  function moisDuDepart(jours,sources){
    if(dateValide(sources.date))return Number(sources.date.slice(5,7))-1;
    if(moisValide(sources.mois))return sources.mois;
    const base=num(sources.maintenant)?sources.maintenant:sources.maintenant instanceof Date?sources.maintenant.getTime():null;
    return base!==null&&num(jours)?new Date(base+jours*JOUR_MS).getMonth():null;
  }
  function eauDuMois(id,s,m){
    const c=isObj(s.climat)&&isObj(s.climat.spots)?s.climat.spots[id]:null;
    if(c&&Array.isArray(c.sea)&&num(c.sea[m]))return c.sea[m];
    const l=isObj(s.climatLite)?s.climatLite[id]:null;
    return Array.isArray(l)&&Array.isArray(l[0])&&num(l[0][m])?l[0][m]:null;
  }
  /* Seuils de spot-data-model.js (wetsuit), sur la valeur BRUTE de l'eau (12,6 °C : une 5/4), comme la fiche.
     La fiche ajoute des chaussons dès 17 °C et moins (spot-data.js, SUIT_TXT) : la ligne aussi. */
  function combi(t){
    const v=Math.round(t*10)/10;
    if(v>22)return {txt:'un lycra',chaussons:false};if(v>21)return {txt:'un lycra ou une 3/2',chaussons:false};
    if(v>17)return {txt:'une combinaison 3/2',chaussons:false};if(v===17)return {txt:'une combinaison 3/2 ou 4/3',chaussons:true};
    return v>=13?{txt:'une combinaison 4/3',chaussons:true}:{txt:'une combinaison 5/4',chaussons:true};
  }
  /* Combinaison seulement pour les sports où la fiche la conseille (SpotDataModel.SUIT_ACTS), comme vis-le-avant-model.js. */
  const SPORTS_COMBI=['surf','bodyboard','kitesurf','windsurf','wingfoil'];
  /* Fond dur d'après les dangers du catalogue. « roch » et « lave » en début de mot : « approche », « proche » et
     « enclave » ne disent rien du fond. */
  const RECIF=/r[ée]cif|corail|oursin|(?<!\p{L})roch|galet|(?<!\p{L})lave\b/iu;

  function ligneSaison(spot,s,m,lang){
    const saison=isObj(s.saisons)&&Array.isArray(s.saisons[spot.id])?s.saisons[spot.id].filter(moisValide):[];
    if(saison.length&&moisValide(m)){
      if(saison.includes(m))return {etape:'saison',ic:'saison',texte:'Tu arrives en pleine saison.',source:'saisons Ocean Buddy'};
      const n=Math.min(...saison.map(x=>(x-m+12)%12));
      return {etape:'saison',ic:'saison',texte:n===1?'Pleine saison un mois après ton arrivée.':`Pleine saison ${n} mois après ton arrivée.`,source:'saisons Ocean Buddy'};
    }
    const t=moisValide(m)?eauDuMois(spot.id,s,m):null;
    if(num(t))return {etape:'saison',ic:'temperature',texte:`Eau à ${Math.round(t)} °C en moyenne en ${MOIS[lang][m]}.`,source:'NOAA OISST, normales 1991-2020'};
    return null;
  }
  function ligneSac(spot,s,m){
    const t=moisValide(m)?eauDuMois(spot.id,s,m):null;
    const sports=Array.isArray(spot.sports)?spot.sports:[];
    const dangers=(Array.isArray(spot.dangers)?spot.dangers:[]).map(d=>Array.isArray(d)?str(d[1]):'').join(' ');
    const fondDur=RECIF.test(dangers);
    if(num(t)&&sports.some(x=>SPORTS_COMBI.includes(x))){
      const c=combi(t),ch=c.chaussons||fondDur,e=Math.round(t);
      return {etape:'sac',ic:'materiel',texte:ch?`Dans ton sac : ${c.txt} et des chaussons (eau à ${e} °C).`:`Dans ton sac : ${c.txt} (eau à ${e} °C).`,source:'NOAA OISST et catalogue Ocean Buddy'};
    }
    /* Sans combinaison : les chaussons seulement quand le catalogue nomme un fond dur (récif, corail, oursins, rochers). */
    if(fondDur)return {etape:'sac',ic:'materiel',texte:'Dans ton sac : des chaussons (récif, rochers ou oursins signalés).',source:'catalogue Ocean Buddy'};
    return null;
  }
  function ligneSalutation(spot,s,lang){
    const g=isObj(s.guide)?s.guide:{},sp=isObj(g.spots)?g.spots[spot.id]:null,pays=isObj(g.countries)?g.countries[spot.country]:null;
    const h=(isObj(sp)&&(sp.h||sp.hello))||(isObj(pays)&&pays.hello);
    const mot=Array.isArray(h)?str(h[0]):'';
    /* « Bonjour » et « Merci » n'apprennent rien en français seulement : en anglais ou en espagnol, ils restent. */
    if(mot&&!(lang==='fr'&&/^bonjour$/i.test(mot)))return {etape:'salutation',ic:'g-speech',texte:`Sur place, on dit « ${mot} ».`,mot,source:'carnet Ocean Buddy'};
    const c=isObj(s.cultures)?(isObj(s.cultures.countries)?s.cultures.countries:s.cultures):null,merci=c&&isObj(c[spot.country])&&isObj(c[spot.country].thanks)?str(c[spot.country].thanks.word):'';
    if(merci&&!(lang==='fr'&&/^merci$/i.test(merci)))return {etape:'salutation',ic:'g-speech',texte:`Merci se dit « ${merci} ».`,mot:merci,source:'fiche pays sourcée'};
    return null;
  }
  /* Météo prévue : seulement ce que l'appelant fournit (prévision déjà chargée), jamais une normale déguisée. */
  function ligneMeteo(s){
    const m=s.meteo;
    const texte=typeof m==='string'?str(m):isObj(m)?str(m.texte):'';
    if(!texte)return null;
    return {etape:'meteo',ic:'soleil',texte:`Prévu sur place : ${texte.slice(0,120)}`,source:isObj(m)&&str(m.source)?str(m.source):'prévision du jour'};
  }

  /* jours : nombre de jours avant le départ (prochainDepart().jours). spot : le spot du catalogue.
     sources : {saisons (OCEAN_SEASONS), climat (OCEAN_CLIMATE), climatLite (OCEAN_CLIMATE_LITE), guide (OCEAN_SPOT_GUIDES),
     cultures (assets/data/cultures.<langue>.json), meteo (texte ou {texte, source}), date ou mois, maintenant, lang}.
     Rend {etape:'saison'|'sac'|'salutation'|'meteo', ic, texte, source, mot?} ou null. */
  function ligneDuMoment(jours,spot,sources){
    if(!num(jours)||jours<0||!isObj(spot)||typeof spot.id!=='string')return null;
    const s=isObj(sources)?sources:{},lang=['fr','en','es'].includes(s.lang)?s.lang:'fr',m=moisDuDepart(jours,s);
    const paliers=[()=>ligneSaison(spot,s,m,lang),()=>ligneSac(spot,s,m),()=>ligneSalutation(spot,s,lang),()=>ligneMeteo(s)];
    const palier=jours<=1?3:jours<=3?2:jours<=7?1:0;
    for(let i=palier;i>=0;i--){const l=paliers[i]();if(l&&l.texte)return l;}
    return null;
  }

  return {prochainDepart,ligneDuMoment,aujourdhui};
});
