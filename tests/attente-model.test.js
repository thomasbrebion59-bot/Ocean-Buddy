/* « Ton prochain départ » (attente-model.js) : le J-x d'un voyage daté du carnet (format de trip-model.js) et la ligne
   qui change avec lui, sur les VRAIS fichiers de l'app. Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md § 2. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const A=require('../attente-model.js');
const TM=require('../trip-model.js');

const win={};win.window=win;vm.createContext(win);
for(const f of ['catalog-runtime.js','assets/data/spot-guides.js','assets/data/spot-climate.js','assets/data/spot-climate-lite.js'])vm.runInContext(read(f),win,{filename:f});
const CAT=win.OCEAN_CATALOG,byId=Object.fromEntries(CAT.map(s=>[s.id,s]));
const SRC={saisons:JSON.parse(read('data/seasons.json')),climat:win.OCEAN_CLIMATE,climatLite:win.OCEAN_CLIMATE_LITE,guide:win.OCEAN_SPOT_GUIDES,
  cultures:JSON.parse(read('assets/data/cultures.fr.json'))};
/* 8 décembre 2026, midi heure locale : le jour civil ne dépend pas du fuseau de la machine de test. */
const MAINTENANT=new Date(2026,11,8,12,0,0);

/* Voyages écrits avec trip-model.js lui-même : le vrai format du carnet. */
function voyage(nom,{start='',end='',steps=[]}={}){
  let t=TM.create({name:nom,start,end},steps.map(s=>s.spot),{sport:'surf'});
  t.steps.forEach((st,i)=>{if(steps[i].date)t=TM.editStep(t,st.id,{date:steps[i].date});});
  return t;
}

test('prochainDepart : le départ daté le plus proche, aujourd’hui compris ; rien sans date',()=>{
  const sansDate=voyage('Landes',{steps:[{spot:'hossegor'}]});
  assert.equal(A.prochainDepart([sansDate],MAINTENANT),null,'sans voyage daté, la carte n’existe pas');
  assert.equal(A.prochainDepart([],MAINTENANT),null);assert.equal(A.prochainDepart(null,MAINTENANT),null);
  const bali=voyage('Bali',{start:'2026-12-31',end:'2027-01-20',steps:[{spot:'uluwatu',date:'2027-01-02'},{spot:'padang',date:''}]});
  const landes=voyage('Landes',{start:'2027-03-01',end:'2027-03-10',steps:[{spot:'hossegor'}]});
  const passe=voyage('Passé',{start:'2026-11-01',end:'2026-11-10',steps:[{spot:'teahupoo',date:'2026-11-02'}]});
  const d=A.prochainDepart([landes,passe,bali],MAINTENANT);
  assert.deepEqual(d,{voyage:{id:bali.id,nom:'Bali'},spotId:'uluwatu',date:'2026-12-31',jours:23});
  /* Une étape datée avant le début déclaré : c'est elle le premier départ. */
  const etape=voyage('Tahiti',{start:'',end:'',steps:[{spot:'teahupoo',date:'2026-12-20'},{spot:'borabora',date:'2026-12-27'}]});
  assert.deepEqual(A.prochainDepart([bali,etape],MAINTENANT),{voyage:{id:etape.id,nom:'Tahiti'},spotId:'teahupoo',date:'2026-12-20',jours:12});
  /* Le jour même : J-0. */
  assert.equal(A.prochainDepart([voyage('Jour J',{start:'2026-12-08',end:'2026-12-09',steps:[{spot:'hossegor'}]})],MAINTENANT).jours,0);
  /* Archivé, dans la corbeille ou sans étape : ignoré. Date impossible : ignorée. */
  assert.equal(A.prochainDepart([{...bali,archived:true},{...landes,deleted:true}],MAINTENANT),null);
  assert.equal(A.prochainDepart([{id:'x',name:'Vide',start:'2027-01-01',steps:[]}],MAINTENANT),null);
  assert.equal(A.prochainDepart([{id:'y',name:'Faux',start:'2027-02-30',steps:[{id:'s',spotId:'hossegor',date:'2027-02-31'}]}],MAINTENANT),null);
  /* Le carnet tel que trips.js l'enregistre (TripModel.save / load). */
  const store={v:null,getItem(){return this.v;},setItem(k,v){this.v=v;}};
  TM.save(store,[landes,bali]);
  assert.equal(A.prochainDepart(TM.load(store,CAT.map(s=>s.id)),MAINTENANT).spotId,'uluwatu');
});

test('ligneDuMoment : J-30 et plus, la saison ; J-7 le sac ; J-3 la salutation ; J-1 la météo fournie',()=>{
  const ulu=byId.uluwatu,o={...SRC,maintenant:MAINTENANT.getTime()};
  /* Départ fin décembre : hors saison (avril à octobre), pleine saison 4 mois après. */
  assert.deepEqual(A.ligneDuMoment(40,ulu,{...o,date:'2027-01-17'}),{etape:'saison',ic:'saison',texte:'Pleine saison 3 mois après ton arrivée.',source:'saisons Ocean Buddy'});
  assert.equal(A.ligneDuMoment(45,ulu,{...o,date:'2027-05-10'}).texte,'Tu arrives en pleine saison.');
  assert.equal(A.ligneDuMoment(30,ulu,{...o,date:'2027-03-10'}).texte,'Pleine saison un mois après ton arrivée.');
  const sac=A.ligneDuMoment(7,ulu,{...o,date:'2026-12-15'});
  assert.equal(sac.etape,'sac');
  assert.equal(sac.texte,`Dans ton sac : un lycra et des chaussons (eau à ${Math.round(win.OCEAN_CLIMATE.spots.uluwatu.sea[11])} °C).`,'récif tranchant : chaussons');
  assert.deepEqual(A.ligneDuMoment(3,ulu,{...o,date:'2026-12-11'}),{etape:'salutation',ic:'g-speech',texte:'Sur place, on dit « Om Swastiastu ».',mot:'Om Swastiastu',source:'carnet Ocean Buddy'});
  const meteo=A.ligneDuMoment(1,ulu,{...o,date:'2026-12-09',meteo:{texte:'houle 1,6 m, vent de terre le matin',source:'Open-Meteo'}});
  assert.deepEqual(meteo,{etape:'meteo',ic:'soleil',texte:'Prévu sur place : houle 1,6 m, vent de terre le matin',source:'Open-Meteo'});
  /* Sans prévision fournie, jamais de météo inventée : la salutation reste. */
  assert.equal(A.ligneDuMoment(1,ulu,{...o,date:'2026-12-09'}).etape,'salutation');
  assert.equal(A.ligneDuMoment(0,ulu,{...o,date:'2026-12-08',meteo:''}).etape,'salutation');
  /* Entre deux paliers, la ligne du palier précédent. */
  assert.equal(A.ligneDuMoment(12,ulu,{...o,date:'2026-12-20'}).etape,'saison');
  assert.equal(A.ligneDuMoment(5,ulu,{...o,date:'2026-12-13'}).etape,'sac');
  assert.equal(A.ligneDuMoment(2,ulu,{...o,date:'2026-12-10'}).etape,'salutation');
});

test('ligneDuMoment : Hossegor (France) et Teahupo’o, sans « Bonjour » ni ligne vide',()=>{
  const o={...SRC,maintenant:MAINTENANT.getTime()};
  const h=byId.hossegor;
  const brut=win.OCEAN_CLIMATE.spots.hossegor.sea[2];
  /* Comme la fiche : seuils sur la valeur brute, chaussons dès 17 °C et moins. */
  assert.equal(A.ligneDuMoment(7,h,{...o,date:'2027-03-05'}).texte,`Dans ton sac : une combinaison ${Math.round(brut*10)/10>=13?'4/3':'5/4'} et des chaussons (eau à ${Math.round(brut)} °C).`);
  /* En France, « Bonjour » n'apprend rien : J-3 reprend le sac. */
  assert.equal(A.ligneDuMoment(3,h,{...o,date:'2027-03-01'}).etape,'sac');
  const t=byId.teahupoo;
  assert.equal(A.ligneDuMoment(3,t,{...o,date:'2027-03-01'}).texte,'Sur place, on dit « Ia ora na ».');
  assert.equal(A.ligneDuMoment(60,t,{...o,date:'2027-07-01'}).texte,'Tu arrives en pleine saison.');
});

test('ligneDuMoment : spot pauvre ou custom, null plutôt qu’une ligne inventée ; entrées invalides',()=>{
  const custom={id:'custom-ma-crique',name:'Ma crique',loc:'Finistère',country:'France',sports:['surf'],dangers:[],custom:true};
  for(const j of [0,1,3,7,30,90])assert.equal(A.ligneDuMoment(j,custom,{...SRC,mois:5}),null,'J-'+j);
  assert.equal(A.ligneDuMoment(-1,byId.uluwatu,SRC),null);
  assert.equal(A.ligneDuMoment(NaN,byId.uluwatu,SRC),null);
  assert.equal(A.ligneDuMoment(5,null,SRC),null);
  /* Sans saison connue : la normale de l'eau du mois, présentée comme une moyenne. */
  const sansSaison=CAT.find(s=>!Array.isArray(SRC.saisons[s.id])&&win.OCEAN_CLIMATE.spots[s.id]);
  const l=A.ligneDuMoment(40,sansSaison,{...SRC,mois:6});
  assert.equal(l.etape,'saison');assert.match(l.texte,/^Eau à \d+ °C en moyenne en juillet\.$/);
});

test('balayage du catalogue : chaque palier rend une ligne réelle ou null, jamais vide, jamais le mot IA',t=>{
  const compte={saison:0,sac:0,salutation:0,meteo:0,null:0};
  for(const s of CAT)for(const j of [45,7,3,1]){
    const l=A.ligneDuMoment(j,s,{...SRC,mois:6,meteo:j===1&&s.id==='hossegor'?'grand soleil':undefined});
    if(!l){compte.null++;continue;}
    compte[l.etape]++;
    assert.ok(typeof l.texte==='string'&&l.texte.length>5&&l.texte.length<=160,s.id);
    assert.doesNotMatch(l.texte,/\bIA\b|undefined|null|NaN/,s.id);
    assert.ok(['saison','temperature','materiel','g-speech','soleil'].includes(l.ic));
  }
  t.diagnostic(JSON.stringify(compte));
  assert.equal(compte.meteo,1,'la météo seulement quand elle est fournie');
  assert.ok(compte.null<CAT.length*0.05);
});

/* ---------- relectures adverses du 8 déc. ---------- */
test('ligneDuMoment : combinaison sur la valeur brute (Hossegor en janvier, 12,6 °C : une 5/4)',()=>{
  assert.equal(win.OCEAN_CLIMATE.spots.hossegor.sea[0],12.6);
  assert.equal(A.ligneDuMoment(7,byId.hossegor,{...SRC,mois:0}).texte,'Dans ton sac : une combinaison 5/4 et des chaussons (eau à 13 °C).');
  /* Même conseil que la fiche (SpotDataModel.wetsuit) sur tout le catalogue et toute l'année. */
  const SD=require('../spot-data-model.js');
  const MOT={'lycra':'un lycra','lycra,3/2':'un lycra ou une 3/2','3/2':'une combinaison 3/2','3/2,4/3':'une combinaison 3/2 ou 4/3','4/3':'une combinaison 4/3','5/4':'une combinaison 5/4'};
  for(const s of CAT)for(let m=0;m<12;m++){
    const l=A.ligneDuMoment(7,s,{...SRC,mois:m});if(!l||l.etape!=='sac'||!/combinaison|lycra/.test(l.texte))continue;
    const brut=win.OCEAN_CLIMATE.spots[s.id]?.sea?.[m]??win.OCEAN_CLIMATE_LITE[s.id]?.[0]?.[m];
    assert.ok(l.texte.startsWith('Dans ton sac : '+MOT[SD.wetsuit(brut).join(',')]),s.id+' '+m+' '+l.texte);
  }
});

test('ligneDuMoment : « approche » ou « proche » ne donnent pas de chaussons ; spot baignade ou kayak, aucune combinaison',()=>{
  const chaud={climat:{spots:{x:{sea:Array(12).fill(26)}}},mois:6};
  const courant={id:'x',country:'Danemark',sports:['surf'],dangers:[[2,'Courant très fort près de la jetée : ne t’en approche pas.']]};
  assert.equal(A.ligneDuMoment(7,courant,chaud).texte,'Dans ton sac : un lycra (eau à 26 °C).');
  const baignade={id:'x',country:'Italie',sports:['baignade'],dangers:[[2,'Courant fort à l’approche de la passe, reste proche du bord.']]};
  assert.equal(A.ligneDuMoment(7,baignade,chaud).etape,'saison','ni combinaison ni chaussons inventés : le palier d’avant');
  const recif={...baignade,dangers:[[3,'Récif tranchant à marée basse.']]};
  assert.equal(A.ligneDuMoment(7,recif,chaud).texte,'Dans ton sac : des chaussons (récif, rochers ou oursins signalés).');
  /* Sur le vrai catalogue. */
  for(const id of ['hvidesande','oludeniz','vauville']){
    const l=A.ligneDuMoment(7,byId[id],{...SRC,mois:7});
    if(l&&l.etape==='sac'&&/chaussons/.test(l.texte)&&!/r[ée]cif|corail|oursin|roch|galet|lave/i.test(byId[id].dangers.map(d=>d[1]).join(' '))){
      const brut=win.OCEAN_CLIMATE.spots[id]?.sea?.[7]??win.OCEAN_CLIMATE_LITE[id]?.[0]?.[7];
      assert.ok(Math.round(brut*10)/10<=17,id+' : chaussons seulement par l’eau froide');
    }
  }
  assert.equal(A.ligneDuMoment(7,byId.polignano,{...SRC,mois:6})?.etape==='sac'&&/combinaison|lycra/.test(A.ligneDuMoment(7,byId.polignano,{...SRC,mois:6}).texte),false);
});

test('ligneDuMoment : en anglais et en espagnol, « Bonjour » se montre aussi pour la France',()=>{
  const h=byId.hossegor;
  assert.equal(A.ligneDuMoment(2,h,{...SRC,mois:11,lang:'fr'}).etape,'sac');
  for(const lang of ['en','es']){const l=A.ligneDuMoment(2,h,{...SRC,mois:11,lang});assert.equal(l.etape,'salutation',lang);assert.equal(l.mot,'Bonjour');}
});
