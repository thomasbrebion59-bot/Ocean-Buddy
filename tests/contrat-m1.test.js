/* Contrat interface ↔ moteur, partie M1 (docs/interface/CONTRAT-MOTEUR.md) : les lectures courtes au-dessus de
   VisLeAvantModel.construire (chapitres, apercu, promesses), AttenteModel.pastilles et la seconde forme de
   AttenteModel.ligneDuMoment(voyage, sources). Sur les VRAIS fichiers de l'app, chargés comme dans le navigateur. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const V=require('../vis-le-avant-model.js');
const A=require('../attente-model.js');
const TM=require('../trip-model.js');

const win={};win.window=win;vm.createContext(win);
for(const f of ['photo-catalog.js','legacy-spots.js','catalog-runtime.js','spot-scenes.js','spot-panoramas.js','spot-fit-model.js','poulpy-icons.js',
  'assets/data/spot-guides.js','assets/data/culture-zones.js','assets/data/spot-climate.js','assets/data/spot-climate-lite.js',
  'assets/data/spot-wildlife.js','assets/data/spot-access.js'])
  vm.runInContext(read(f),win,{filename:f});
const app=require('./src-extract.cjs').appSource(); /* lot 0a : la fiche vit dans fiche-app.js */
const morceau=(debut,fin)=>{const i=app.indexOf(debut);assert.ok(i>=0,debut);const j=app.indexOf(fin,i);assert.ok(j>i,fin);return app.slice(i,j);};
vm.runInContext(morceau('var DANGER_GAUGE','function spotCard'),win);
vm.runInContext(morceau('var BIOZONE=','\n')+'\n'+morceau('var SPOT_ZONE=','\n'),win);
win.OCEAN_SEASONS=JSON.parse(read('data/seasons.json'));
const SRC=V.collecterSources(win,{viewpoints:JSON.parse(read('assets/voyage/viewpoints.json')),cultures:JSON.parse(read('assets/data/cultures.fr.json')),
  countryGuide:JSON.parse(read('assets/data/country-guide.fr.json'))});
const CAT=win.OCEAN_CATALOG,byId=Object.fromEntries(CAT.map(s=>[s.id,s]));
const MAINTENANT=new Date(2026,11,8,12,0,0);
const opts=(o={})=>({mois:11,niveau:'intermediaire',lang:'fr',maintenant:MAINTENANT.getTime(),...o});
const TRAVERS=[null,undefined,0,'',[],{},{id:42},{id:''},'uluwatu',NaN];

test('chapitres : exactement construire(…).chapitres, ou []',()=>{
  for(const id of ['uluwatu','hossegor','teahupoo',CAT[CAT.length-1].id]){
    const c=V.chapitres(byId[id],SRC,opts());
    assert.deepEqual(c,V.construire(byId[id],SRC,opts()).chapitres,id);
    assert.ok(c.length>0,id);
  }
  for(const x of TRAVERS)assert.deepEqual(V.chapitres(x,SRC,opts()),[]);
  /* Sources et options de travers : jamais d'exception. */
  assert.ok(Array.isArray(V.chapitres(byId.uluwatu,null,null)));
  assert.ok(Array.isArray(V.chapitres(byId.uluwatu,{saisons:42,climat:'x',viewpoints:{s:7}},{mois:99,lang:'de'})));
});

test('chapitres : construire ne change pas de sortie',()=>{
  const avant=JSON.stringify(V.construire(byId.uluwatu,SRC,opts()));
  V.chapitres(byId.uluwatu,SRC,opts());V.apercu(byId.uluwatu,SRC,opts());V.promesses(byId.uluwatu,SRC,opts());
  assert.equal(JSON.stringify(V.construire(byId.uluwatu,SRC,opts())),avant);
});

test('apercu : 3 images au plus, ordre des chapitres, sans doublon, sans vue Google ; etapes et vues360 de resume',()=>{
  let avecTrois=0;
  for(const spot of CAT){
    const r=V.construire(spot,SRC,opts()),a=V.apercu(spot,SRC,opts());
    assert.deepEqual(Object.keys(a).sort(),['etapes','images','vues360']);
    assert.equal(a.etapes,r.resume.etapes,spot.id);assert.equal(a.vues360,r.resume.vues360,spot.id);
    assert.ok(a.images.length<=3,spot.id);
    const urls=a.images.map(m=>m.url);
    assert.equal(new Set(urls).size,urls.length,spot.id+' : jamais deux fois la même image');
    for(const m of a.images){assert.ok(typeof m.url==='string'&&m.url,spot.id);assert.notEqual(m.mode,'google',spot.id);}
    /* Ordre : les mêmes médias que la lecture à plat des chapitres, filtrée de la même façon. */
    const attendu=[];
    for(const c of r.chapitres)for(const m of c.medias)if(m.mode!=='google'&&!attendu.some(x=>x.url===m.url))attendu.push(m);
    assert.deepEqual(a.images,attendu.slice(0,3),spot.id);
    if(a.images.length===3)avecTrois++;
  }
  assert.ok(avecTrois>10,'la plupart des spots ont 3 images');
  for(const x of TRAVERS)assert.equal(V.apercu(x,SRC,opts()),null);
  /* Sans aucune source : moins de 3 images, mais une forme complète. */
  const nu=V.apercu({id:'nu',name:'Nu'},{},{});
  assert.deepEqual(nu.images,[]);assert.ok(Number.isInteger(nu.etapes)&&Number.isInteger(nu.vues360));
});

test('apercu : doublons d’un chapitre à l’autre et vues Google écartés',()=>{
  const spot={id:'demo',name:'Démo',loc:'Ici',sky:'#000',sea:'#111'};
  const src={photos:{demo:{src:'a.jpg',author:'Jean Dupont'}},galeries:{demo:[{src:'b.jpg'},{src:'a.jpg'}]},
    viewpoints:{s:{demo:{p:[['parking',1,2,0,'P','g'],['plage',1,2,0,'Plage','g']]}}},scenes:{demo:[{src:'s0.webp'},{src:'a.jpg'},{src:'s2.webp'}]}};
  const a=V.apercu(spot,src,{lang:'fr'});
  assert.deepEqual(a.images.map(m=>m.url),['a.jpg','b.jpg','s0.webp']);
  assert.equal(a.vues360,2);
});

test('promesses : titres des chapitres pleins, 4 au plus, dans l’ordre',()=>{
  for(const spot of CAT.slice(0,60)){
    const c=V.chapitres(spot,SRC,opts()),p=V.promesses(spot,SRC,opts());
    assert.deepEqual(p,c.filter(x=>x.etat==='plein').slice(0,4).map(x=>({id:x.id,titre:x.titre})),spot.id);
    for(const x of p){assert.deepEqual(Object.keys(x),['id','titre']);assert.equal(x.titre,V.TITRES[x.id]);}
  }
  const p=V.promesses(byId.uluwatu,SRC,opts());
  assert.ok(p.length>=2&&p.length<=4);
  for(const x of TRAVERS)assert.deepEqual(V.promesses(x,SRC,opts()),[]);
  assert.deepEqual(V.promesses({id:'nu'},null,null).filter(x=>x.id!=='surprises'),[]);
});

/* ---------- AttenteModel.pastilles ---------- */
const ASRC={saisons:SRC.saisons,climat:SRC.climat,climatLite:SRC.climatLite,guide:SRC.guide,cultures:SRC.cultures};

test('pastilles : saison, eau, sac du mois ; chacune avec sa source',()=>{
  const ulu=byId.uluwatu;
  const p=A.pastilles(ulu,ASRC,{mois:11,lang:'fr'});
  assert.equal(p.length,3);
  assert.deepEqual(p.map(x=>x.ic),['saison','temperature','materiel']);
  for(const x of p){assert.deepEqual(Object.keys(x),['ic','texte','source']);assert.ok(x.texte&&x.source);assert.ok(!/undefined|NaN|null/.test(x.texte));}
  assert.equal(p[0].texte,'Dans 4 mois, c’est la pleine saison ici.');
  assert.equal(p[0].source,'saisons Ocean Buddy');
  assert.match(p[1].texte,/^Eau à \d+ °C en moyenne en décembre\.$/);
  assert.equal(p[1].source,'NOAA OISST, normales 1991-2020');
  assert.match(p[2].texte,/^Dans ton sac : /);
  /* En pleine saison, un mois avant. */
  assert.equal(A.pastilles(ulu,ASRC,{mois:6})[0].texte,'C’est maintenant la pleine saison ici.');
  assert.equal(A.pastilles(ulu,ASRC,{mois:2})[0].texte,'Dans 1 mois, c’est la pleine saison ici.');
  /* La sortie de VisLeAvantModel.collecterSources convient telle quelle. */
  assert.deepEqual(A.pastilles(ulu,SRC,{mois:11}),p);
  /* Le mois : date, puis maintenant (mois local). */
  assert.deepEqual(A.pastilles(ulu,ASRC,{date:'2026-12-20'}),p);
  assert.deepEqual(A.pastilles(ulu,ASRC,{maintenant:MAINTENANT}),p);
  assert.deepEqual(A.pastilles(ulu,{...ASRC,maintenant:MAINTENANT.getTime()},{}),p);
  /* Langue des données : le mois. */
  assert.match(A.pastilles(ulu,ASRC,{mois:11,lang:'en'})[1].texte,/en December\.$/);
});

test('pastilles : une source manquante retire seulement sa pastille ; données de travers, jamais d’exception',()=>{
  const ulu=byId.uluwatu;
  const sansSaison=A.pastilles(ulu,{...ASRC,saisons:null},{mois:11});
  assert.deepEqual(sansSaison.map(x=>x.ic),['temperature','materiel']);
  const sansEau=A.pastilles(ulu,{saisons:ASRC.saisons},{mois:11});
  assert.equal(sansEau[0].ic,'saison');
  assert.ok(sansEau.every(x=>x.ic!=='temperature'));
  /* Sans eau, le sac ne reste que s'il a un fond dur sourcé par le catalogue. */
  for(const x of sansEau.filter(x=>x.ic==='materiel'))assert.equal(x.source,'catalogue Ocean Buddy');
  for(const x of TRAVERS)assert.deepEqual(A.pastilles(x,ASRC,{mois:11}),[]);
  assert.deepEqual(A.pastilles(ulu,null,null).filter(x=>x.ic!=='materiel'),[]);
  assert.deepEqual(A.pastilles({id:'inconnu'},ASRC,{mois:11}),[]);
  assert.deepEqual(A.pastilles(ulu,{saisons:{uluwatu:'x'},climat:{spots:{uluwatu:{sea:'chaud'}}},climatLite:7},{mois:11}).filter(x=>x.ic!=='materiel'),[]);
  assert.deepEqual(A.pastilles({id:'plage',sports:['surf']},{saisons:{plage:'x'},climat:{spots:{plage:{sea:'chaud'}}},climatLite:7},{mois:11}),[]);
  assert.deepEqual(A.pastilles(ulu,ASRC,{maintenant:'pas une date',mois:44}).length,3,'mois invalide : celui de l’appareil');
  /* Aucun spot du catalogue ne casse, au plus 3 pastilles. */
  for(const spot of CAT){const p=A.pastilles(spot,ASRC,{mois:11});assert.ok(Array.isArray(p)&&p.length<=3,spot.id);for(const x of p)assert.ok(x.source,spot.id);}
});

/* ---------- AttenteModel.ligneDuMoment(voyage, sources) ---------- */
function voyage(nom,{start='',end='',steps=[]}={}){
  let t=TM.create({name:nom,start,end},steps.map(s=>s.spot),{sport:'surf'});
  t.steps.forEach((st,i)=>{if(steps[i].date)t=TM.editStep(t,st.id,{date:steps[i].date});});
  return t;
}

test('ligneDuMoment(voyage, sources) : même ligne que la forme (jours, spot, sources)',()=>{
  const bali=voyage('Bali',{start:'2026-12-31',end:'2027-01-20',steps:[{spot:'uluwatu'}]});
  const s={...ASRC,maintenant:MAINTENANT.getTime(),catalogue:CAT};
  const d=A.prochainDepart([bali],MAINTENANT);
  assert.deepEqual(A.ligneDuMoment(bali,s),A.ligneDuMoment(d.jours,byId.uluwatu,{...s,date:d.date}));
  assert.ok(A.ligneDuMoment(bali,s).texte);
  /* Le catalogue sous d'autres formes, ou le spot seul. */
  assert.deepEqual(A.ligneDuMoment(bali,{...s,catalogue:{spots:CAT}}),A.ligneDuMoment(bali,s));
  assert.deepEqual(A.ligneDuMoment(bali,{...s,catalogue:undefined,spot:byId.uluwatu}),A.ligneDuMoment(bali,s));
  /* J-3 : la salutation. */
  const proche=voyage('Bali',{start:'2026-12-11',end:'2026-12-20',steps:[{spot:'uluwatu'}]});
  assert.equal(A.ligneDuMoment(proche,s).etape,'salutation');
  /* L'ancienne forme reste valable. */
  assert.equal(A.ligneDuMoment(40,byId.uluwatu,{...s,date:'2027-01-17'}).etape,'saison');
  /* Sans départ à venir, sans spot connu ou sur une donnée de travers : null. */
  assert.equal(A.ligneDuMoment(voyage('Sans date',{steps:[{spot:'uluwatu'}]}),s),null);
  assert.equal(A.ligneDuMoment(bali,{...s,catalogue:[]}),null);
  assert.equal(A.ligneDuMoment(bali,null),null);
  assert.equal(A.ligneDuMoment({},s),null);
  assert.equal(A.ligneDuMoment({...bali,archived:true},s),null);
});

test('ligneDuMoment(voyage, sources) : la sortie de collecterSources suffit (catalogue lu dans OCEAN_CATALOG)',()=>{
  /* Relecture adverse du 8 déc. : sans clé « catalogue » dans collecterSources, la seconde forme rendait toujours null. */
  assert.equal(SRC.catalogue,win.OCEAN_CATALOG,'catalogue ← OCEAN_CATALOG');
  assert.equal(V.collecterSources({}).catalogue,null);
  assert.equal(V.collecterSources({OCEAN_CATALOG:'x'}).catalogue,null);
  const bali=voyage('Bali',{start:'2026-12-31',end:'2027-01-20',steps:[{spot:'uluwatu'}]});
  const s={...SRC,maintenant:MAINTENANT.getTime()};
  const d=A.prochainDepart([bali],MAINTENANT);
  const l=A.ligneDuMoment(bali,s);
  assert.ok(l&&l.texte,'une ligne, sans clé ajoutée à la main');
  assert.deepEqual(l,A.ligneDuMoment(d.jours,byId.uluwatu,{...s,date:d.date}));
  /* Exemple de la relecture : saisons et catalogue réduits, départ le 10/01/2027 vers hossegor. */
  const mini=V.collecterSources({OCEAN_SEASONS:{hossegor:[8,9]},OCEAN_CATALOG:[byId.hossegor]});
  const hoss=voyage('Landes',{start:'2027-01-10',end:'2027-01-12',steps:[{spot:'hossegor'}]});
  assert.equal(A.ligneDuMoment(hoss,{...mini,maintenant:MAINTENANT.getTime()}).etape,'saison');
});
