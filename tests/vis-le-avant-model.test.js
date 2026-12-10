/* « Vis-le avant » (vis-le-avant-model.js) : la story d'un spot construite sur les VRAIS fichiers de l'app, chargés
   comme dans le navigateur (photo-catalog.js, catalog-runtime.js, assets/data/*.js, dangerGauge et BIOZONE d'app.js),
   puis lus par VisLeAvantModel.collecterSources. Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md § 4. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const { appSource } = require('./src-extract.cjs');
const M=require('../vis-le-avant-model.js');
const RM=require('../spot-retours-model.js');

/* ---------- l'environnement du navigateur ---------- */
const win={};win.window=win;vm.createContext(win);
for(const f of ['photo-catalog.js','legacy-spots.js','catalog-runtime.js','spot-scenes.js','spot-panoramas.js','spot-fit-model.js','poulpy-icons.js',
  'assets/data/spot-guides.js','assets/data/spot-guides.en.js','assets/data/spot-guides.es.js','assets/data/culture-zones.js','assets/data/culture-zones.en.js',
  'assets/data/culture-zones.es.js','assets/data/spot-climate.js','assets/data/spot-climate-lite.js','assets/data/spot-wildlife.js','assets/data/spot-access.js'])
  vm.runInContext(read(f),win,{filename:f});
const app=appSource();
const morceau=(debut,fin)=>{const i=app.indexOf(debut);assert.ok(i>=0,debut);const j=app.indexOf(fin,i);assert.ok(j>i,fin);return app.slice(i,j);};
vm.runInContext(morceau('var DANGER_GAUGE','function spotCard'),win);
vm.runInContext(morceau('var BIOZONE=','\n')+'\n'+morceau('var SPOT_ZONE=','\n'),win);
win.OCEAN_SEASONS=JSON.parse(read('data/seasons.json'));
const extras=lang=>({viewpoints:JSON.parse(read('assets/voyage/viewpoints.json')),cultures:JSON.parse(read(`assets/data/cultures.${lang}.json`)),
  countryGuide:JSON.parse(read(`assets/data/country-guide.${lang}.json`))});
const SRC=M.collecterSources(win,extras('fr'));
const CAT=win.OCEAN_CATALOG;
const byId=Object.fromEntries(CAT.map(s=>[s.id,s]));
const MAINTENANT=Date.parse('2026-12-08T10:00:00Z');
const opts=(o={})=>({mois:11,niveau:'intermediaire',lang:'fr',maintenant:MAINTENANT,...o});
const story=(id,o,src=SRC)=>M.construire(byId[id],src,opts(o));
const CUSTOM={id:'custom-ma-crique',name:'Ma crique',loc:'Finistère',world:'fr',coords:{lat:48.1,lon:-4.3},sports:['surf'],level:'variable',
  desc:'Spot personnel non vérifié.',dangers:[],tip:'Vérifie les règles locales et les conditions avant toute sortie.',sky:'#c9dfed',sky2:'#8bbbd7',
  sea:'#2c789b',sea2:'#17486e',wind:'—',swell:'—',temp:'—',tide:'—',danger:0,custom:true};

/* ---------- contrôles communs à toute story ---------- */
const ORDRE=['lieu','arrivee','eau','culture','moment','surprises','ils-y-etaient'];
const TYPES=['photo','pano','scene','vue','video'];
const PAS_UN_NOM=/:{2,}|=UT=|https?:|\b\d{4,5}\b|Plouzan|@|^\(c\)|[|[\]]|Thank you|rights reserved|Erlaubnis|Mutter|^Nom\b|www\.|^Photo(?:graph)? by|\bfrom [A-Z]|uploader|Wikipedia$|^NOTE/;
const CLES_MEDIA=['type','url','alt','credit','licence','page','illustree','mode'];
function verifier(o,etiquette){
  assert.ok(o&&Array.isArray(o.chapitres),etiquette);
  const ids=o.chapitres.map(c=>c.id);
  assert.deepEqual(ids,ORDRE.filter(id=>ids.includes(id)),etiquette+' : ordre');
  assert.equal(new Set(ids).size,ids.length,etiquette+' : doublon');
  assert.equal(o.resume.etapes,o.chapitres.length,etiquette);
  for(const c of o.chapitres){
    const at=etiquette+' / '+c.id;
    assert.ok(['plein','leger'].includes(c.etat),at);
    assert.ok(typeof c.titre==='string'&&c.titre,at);
    assert.ok(typeof c.texte==='string'&&c.texte.length<=M.TEXTE_MAX,at+' : texte '+c.texte.length);
    /* Aucun chapitre vide : au moins un média, un fait, une phrase, un fond ou (Ils y étaient) l'invitation à raconter. */
    assert.ok(c.medias.length||c.faits.length||c.texte||c.fond||(c.retours&&c.retours.length),at+' : vide');
    for(const m of c.medias){
      assert.ok(TYPES.includes(m.type),at+' : type '+m.type);
      /* Contrat : toutes les clés sur chaque média, illustree booléen, mode chaîne ou null. */
      for(const k of CLES_MEDIA)assert.ok(k in m,at+' : clé '+k+' absente ('+m.type+')');
      assert.equal(typeof m.illustree,'boolean',at);assert.ok(m.mode===null||typeof m.mode==='string',at);
      if(m.type==='scene')assert.equal(m.alt,'Scène illustrée',at+' : alt d’une scène');
      assert.ok(typeof m.url==='string'&&m.url,at+' : url');
      if(m.type==='scene'){assert.equal(m.illustree,true,at+' : scène sans illustree');assert.equal(m.credit,null,at);}
      if(m.illustree)assert.equal(m.type,'scene',at);
      if(m.credit!==null){assert.ok(typeof m.credit==='string'&&m.credit.length>=2&&m.credit.length<=80,at+' : '+m.credit);assert.doesNotMatch(m.credit,PAS_UN_NOM,at+' : '+m.credit);}
      if(m.type==='photo'&&!m.illustree)assert.ok(m.licence,at+' : licence perdue '+m.url);
      if(m.type==='vue'&&m.mode==='google')assert.equal(m.credit,'Vue Google',at);
    }
    for(const f of c.faits){
      assert.ok(win.PoulpyIcons.has(f.ic),at+' : picto inconnu '+f.ic);
      assert.ok(typeof f.label==='string'&&f.label,at);
      assert.ok(typeof f.valeur==='string'&&f.valeur&&f.valeur.length<=130,at+' : valeur '+f.valeur);
    }
  }
  for(const a of o.fin.actions){assert.ok(a.id&&a.label,etiquette);assert.ok(win.PoulpyIcons.has(a.ic),etiquette+' : picto '+a.ic);}
  assert.ok(o.fin.actions.some(a=>a.id==='securite'),etiquette+' : lien Sécurité');
  /* La jauge de danger est TOUJOURS le premier fait de « À quoi t'attendre », même sans jauge connue. */
  const s=o.chapitres.find(c=>c.id==='surprises');
  assert.ok(s,etiquette+' : surprises');assert.match(s.faits[0].label,/^Jauge de danger/,etiquette+' : jauge en premier');
  assert.equal(s.faits.filter(f=>/^Jauge/.test(f.label)).length,1,etiquette);
  /* Jamais le mot IA, ni « généré », à l'écran. */
  const visible=JSON.stringify(o,(k,v)=>['url','page'].includes(k)?undefined:v);
  assert.doesNotMatch(visible,/\bIA\b|\bAI\b/,etiquette+' : mot interdit');
  assert.doesNotMatch(visible,/intelligence artificielle|artificial intelligence|inteligencia artificial|\bimage g[ée]n[ée]r[ée]e|\bg[ée]n[ée]r[ée]e? par\b/i,etiquette+' : mot interdit');
}

test('collecterSources lit les vrais globals du navigateur et les fichiers chargés à la demande',()=>{
  for(const [k,g] of [['photos','SPOT_PHOTOS'],['galeries','SPOT_GALLERIES'],['panoramas','OCEAN_PANORAMAS'],['scenes','OCEAN_SCENES'],['guide','OCEAN_SPOT_GUIDES'],
    ['guideEn','OCEAN_SPOT_GUIDES_EN'],['cultureZones','OCEAN_CULTURE_ZONES'],['climat','OCEAN_CLIMATE'],['climatLite','OCEAN_CLIMATE_LITE'],['saisons','OCEAN_SEASONS'],
    ['faune','OCEAN_WILDLIFE'],['biozones','BIOZONE'],['spotZone','SPOT_ZONE'],['acces','OCEAN_ACCESS'],['spotFit','SpotFitModel'],['dangerGauge','dangerGauge']])
    assert.equal(SRC[k],win[g],k+' ← '+g);
  assert.ok(SRC.viewpoints.s.uluwatu,'viewpoints.json');
  assert.ok(SRC.cultures.countries['Indonésie'],'cultures.fr.json');
  assert.equal(SRC.retoursLecture,null);
  const vide=M.collecterSources({});
  assert.deepEqual(vide.photos,{});assert.equal(vide.dangerGauge,null);assert.equal(vide.viewpoints,null);
  assert.equal(M.construire(byId.uluwatu,vide,opts()).chapitres[0].id,'lieu');
  assert.equal(M.construire(null,SRC,opts()),null);
});

test('Uluwatu : 6 chapitres dans l’ordre, crédit brouillé retiré, scènes illustrées, culture de la zone',()=>{
  const o=story('uluwatu');verifier(o,'uluwatu');
  assert.deepEqual(o.chapitres.map(c=>c.id),['lieu','arrivee','eau','culture','moment','surprises']);
  assert.deepEqual(o.spot,{id:'uluwatu',nom:'Uluwatu — Bali',lieu:'Indonésie'});
  const lieu=o.chapitres[0],photo=lieu.medias[0];
  assert.equal(photo.type,'photo');assert.equal(photo.credit,null,'« ::::=UT=:::: » n’est pas un nom');
  assert.equal(photo.licence,'CC BY-SA 3.0');assert.equal(photo.page,'https://commons.wikimedia.org/wiki/File:Uluwatu_-_panoramio_(2).jpg');
  assert.match(lieu.texte,/^Au bout de la péninsule calcaire du Bukit/);
  assert.deepEqual(o.accroche.media,photo);
  assert.equal(o.accroche.titre,'Uluwatu — Bali');
  assert.equal(o.accroche.sousTitre,`6 étapes · ${o.resume.vues360} vues sur place`);
  for(const [id,i] of [['lieu',1],['arrivee',0],['eau',2]]){
    const c=o.chapitres.find(x=>x.id===id),sc=c.medias.find(m=>m.url===`assets/scenes/uluwatu-${i+1}.webp`);
    assert.ok(sc,id);assert.equal(sc.type,'scene');assert.equal(sc.illustree,true);assert.equal(sc.alt,'Scène illustrée');
  }
  const culture=o.chapitres.find(c=>c.id==='culture');
  assert.equal(culture.zone,'Uluwatu et Padang Padang');
  assert.deepEqual(culture.faits.slice(0,3).map(f=>[f.label,f.valeur]),[['Bonjour','Om Swastiastu'],['Merci','Terima kasih'],['À goûter','Le babi guling']]);
  const eau=o.chapitres.find(c=>c.id==='eau');
  assert.deepEqual(eau.faits.slice(0,2),[{ic:'temperature',label:'Eau, moyenne du mois',valeur:'29 °C'},{ic:'materiel',label:'Combinaison conseillée',valeur:'shorty ou lycra'}]);
  assert.ok(eau.medias.filter(m=>m.espece).length>=3&&eau.medias.filter(m=>m.espece).length<=5);
  for(const m of eau.medias.filter(m=>m.espece)){assert.match(m.page,/^https:\/\/www\.inaturalist\.org\/taxa\/\d+$/);assert.match(m.licence,/^CC/);assert.ok(m.legende);}
  const moment=o.chapitres.find(c=>c.id==='moment');
  assert.equal(moment.faits[0].valeur,'D’avril à octobre');
  assert.equal(moment.texte,'Dans 4 mois, c’est la pleine saison ici.');
  assert.equal(moment.annee.length,12);assert.equal(moment.annee.filter(m=>m.saison).length,7);assert.equal(moment.annee.find(m=>m.courant).mois,11);
  const s=o.chapitres.find(c=>c.id==='surprises');
  assert.deepEqual(s.faits[0],{ic:'vigilance',label:'Jauge de danger',valeur:'3 sur 4'});
  assert.deepEqual(s.faits.slice(1,3).map(f=>f.valeur),['Confirmé','Exigeant pour ton niveau']);
  assert.deepEqual(s.prudence,{kind:'stretch',danger:3,fermable:false});
  assert.equal(s.lien.id,'securite');assert.equal(s.verification,'Fiche en cours de vérification');
  assert.deepEqual(o.fin.actions.map(a=>a.id),['ajouter-voyage','partager-tribu','pepites','explorer-360','securite']);
});

test('Hossegor : faits illustrés de la zone, jauge en tête, pas de « Bonjour : Bonjour » en français',()=>{
  const o=story('hossegor');verifier(o,'hossegor');
  assert.equal(o.chapitres.length,6);
  const culture=o.chapitres.find(c=>c.id==='culture');
  assert.equal(culture.zone,'Hossegor, Seignosse et Capbreton');
  assert.ok(culture.medias.length>=1&&culture.medias.length<=3);
  for(const m of culture.medias){assert.equal(m.type,'scene');assert.equal(m.illustree,true);assert.match(m.url,/^assets\/fiche\/faits\/fr-landes-hossegor--[a-z0-9-]+\.webp$/);assert.ok(fs.existsSync(path.join(root,m.url)),m.url);}
  assert.ok(!culture.faits.some(f=>f.label==='Bonjour'||f.label==='Merci'));
  assert.ok(culture.faits.some(f=>f.label==='À goûter'&&f.valeur==='Le pastis landais'));
  const s=o.chapitres.find(c=>c.id==='surprises');
  assert.match(s.faits[0].label,/^Jauge de danger/);assert.equal(s.faits[0].valeur,'3 sur 4');
  assert.equal(o.chapitres.find(c=>c.id==='moment').faits[0].valeur,'Septembre et octobre');
  const arr=o.chapitres.find(c=>c.id==='arrivee');
  assert.ok(arr.medias.every(m=>m.type==='vue'&&m.mode==='google'));
  assert.ok(arr.faits.some(f=>f.label==='Aéroport le plus proche'&&/^Biarritz \(BIQ\) · 22 km$/.test(f.valeur)));
});

test('Teahupo’o : l’adresse postale de l’auteur disparaît, la licence et la page restent',()=>{
  const o=story('teahupoo');verifier(o,'teahupoo');
  const p=o.chapitres[0].medias.find(m=>m.type==='photo');
  assert.equal(p.credit,'Olivier Dugornay (IFREMER)');
  assert.equal(p.licence,'CC BY 4.0');assert.match(p.page,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:Vague_de_Teahupoo/);
  const culture=o.chapitres.find(c=>c.id==='culture');
  assert.deepEqual(culture.faits.slice(0,2).map(f=>f.valeur),['Ia ora na','Māuruuru']);
  assert.ok(culture.medias.every(m=>m.illustree===true));
  const eau=o.chapitres.find(c=>c.id==='eau');
  assert.doesNotMatch(eau.texte,/[\u{1F000}-\u{1FAFF}]/u,'pas d’émoji dans le texte');
  assert.ok(o.chapitres.find(c=>c.id==='arrivee').texte.length<=200);
});

test('spot pauvre en données (Arta Plage) : pas de chapitre Dans l’eau, le lieu tient sur son dégradé, rien de vide',()=>{
  const o=story('artaplage');verifier(o,'artaplage');
  assert.deepEqual(o.chapitres.map(c=>c.id),['lieu','arrivee','culture','moment','surprises']);
  const lieu=o.chapitres[0];
  assert.deepEqual(lieu.medias,[]);assert.deepEqual(lieu.fond,{ciel:byId.artaplage.sky,mer:byId.artaplage.sea});assert.equal(lieu.etat,'leger');
  assert.equal(o.accroche.media,null);assert.deepEqual(o.accroche.fond,lieu.fond);assert.equal(o.accroche.sousTitre,'5 étapes');
  const arr=o.chapitres.find(c=>c.id==='arrivee');
  assert.deepEqual(arr.carte,{lat:byId.artaplage.coords.lat,lon:byId.artaplage.coords.lon},'repli : la carte du secteur');
  assert.ok(!o.fin.actions.some(a=>a.id==='explorer-360'),'pas de 360° : pas de bouton');
  const culture=o.chapitres.find(c=>c.id==='culture');
  assert.notEqual(culture.texte,o.chapitres.find(c=>c.id==='surprises').texte,'le conseil n’est pas répété');
});

test('spot privé (custom) : seulement ce que la personne a saisi, ni culture ni retours',()=>{
  const o=M.construire(CUSTOM,SRC,opts({retoursOuverts:true}));verifier(o,'custom');
  assert.deepEqual(o.chapitres.map(c=>c.id),['lieu','surprises']);
  assert.equal(o.chapitres[0].texte,'Spot personnel non vérifié.');
  assert.deepEqual(o.chapitres[1].faits,[{ic:'vigilance',label:'Jauge de danger',valeur:'Non évaluée'}],'non évalué, jamais « sans danger »');
  assert.ok(!o.fin.actions.some(a=>['pepites','explorer-360','raconter'].includes(a.id)));
});

test('Ils y étaient : absent quand les retours sont fermés, même si le serveur répond',()=>{
  assert.ok(!story('hossegor').chapitres.some(c=>c.id==='ils-y-etaient'),'option absente : fermé');
  assert.ok(!story('hossegor',{retoursOuverts:'1'}).chapitres.some(c=>c.id==='ils-y-etaient'),'seul true ouvre');
  const ouvertCote=RM.lireLecture({ouvert:true,synthese:{retours:0},recents:[]});
  assert.ok(!story('hossegor',{retoursOuverts:false},{...SRC,retoursLecture:ouvertCote}).chapitres.some(c=>c.id==='ils-y-etaient'));
  for(const ferme of [RM.lireLecture(null),RM.lireLecture({ouvert:'true'}),RM.lireLecture({ouvert:true,ferme:true})]){
    const o=story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:ferme});
    assert.ok(!o.chapitres.some(c=>c.id==='ils-y-etaient'));assert.ok(!o.fin.actions.some(a=>a.id==='raconter'));
  }
});

test('Ils y étaient : ouverts mais aucun retour, une invitation à raconter (jamais « 0 retour » ni faux membre)',()=>{
  const lect=RM.lireLecture({ouvert:true,synthese:{retours:0},recents:[],recents24h:[]});
  const o=story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:lect});verifier(o,'hossegor ouvert');
  const c=o.chapitres.at(-1);
  assert.equal(c.id,'ils-y-etaient');assert.deepEqual(c.retours,[]);assert.equal(c.total,null,'jamais 0');assert.equal(c.etat,'leger');
  assert.equal(c.texte,'Personne n’a encore raconté ce spot.');assert.deepEqual(c.action,{id:'raconter',label:'Raconte ta session'});
  assert.doesNotMatch(JSON.stringify(c),/\b0 retour/);
  assert.equal(o.fin.actions.at(-1).id,'raconter');
  /* Lecture pas encore arrivée (null) ou en échec : on ne sait rien, le chapitre n'existe pas (pas de « Personne… »). */
  for(const x of [null,undefined]){
    const sans=story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:x});
    assert.ok(!sans.chapitres.some(c=>c.id==='ils-y-etaient'),String(x));assert.ok(!sans.fin.actions.some(a=>a.id==='raconter'));
    assert.doesNotMatch(JSON.stringify(sans),/Personne n’a encore raconté/);
  }
  assert.ok(!o.chapitres.find(c=>c.id==='surprises').faits.some(f=>f.label==='Foule'),'pas de foule sans retours');
});

/* Retours de DÉMONSTRATION écrits pour ce test seulement (forme du contrat RETOURS-CONTRAT.md) : rien n'est livré. */
const demo=(i,jours,foule,extra={})=>({id:'r_demo'+String(i).padStart(14,'0'),auteur:{h:(i.toString(16)+'0'.repeat(20)).slice(0,20),pseudo:i===1?'lea_demo':null,niveau:'intermediaire',fondateur:i===1},
  date:new Date(MAINTENANT-jours*864e5).toISOString().slice(0,10),moment:'matin',activite:'surf',note:4,ressenti:'cordes',choix:{foule,taille:'epaule'},
  points:['eau_claire','vagues_propres','beau_cadre'],alertes:['baine'],conseil:'Entre par le nord à marée montante.',photos:[{url:'/api/v1/retours/photo?id=p_demo00000000000001'}],mercis:2,...extra});
test('Ils y étaient : 3 retours au format OBUI.retourCard, total, foule seulement avec 3 retours récents',()=>{
  const lect=RM.lireLecture({ouvert:true,synthese:{retours:7,note:4.2},recents:[demo(1,3,'monde'),demo(2,10,'bonde'),demo(3,20,'monde'),demo(4,40,'quelques'),demo(5,200,'bonde')]});
  const o=story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:lect});verifier(o,'hossegor démo');
  const c=o.chapitres.at(-1);
  assert.equal(c.total,7);assert.equal(c.retours.length,3);assert.equal(c.etat,'plein');assert.equal(c.texte,'');
  const r=c.retours[0];
  assert.deepEqual(Object.keys(r).sort(),['activite','alertes','auteur','conseil','date','id','mercis','moment','monMerci','photos','points','ressenti'].sort(),'sans grille de choix (§ 5b)');
  assert.equal(r.monMerci,false);
  assert.deepEqual(r.auteur,{h:demo(1,3).auteur.h,pseudo:'lea_demo',niveau:'intermediaire',fondateur:true});
  assert.equal(r.points.length,2,'2 étiquettes au plus (§ 5b)');assert.deepEqual(r.photos,[{id:'p_demo00000000000001',url:'/api/v1/retours/photo?id=p_demo00000000000001'}]);
  assert.ok(r.conseil.length<=140);
  const s=o.chapitres.find(x=>x.id==='surprises');
  assert.match(s.faits[0].label,/^Jauge de danger/,'un retour ne passe jamais devant la jauge');
  /* 4 retours de moins de 90 jours (le plus ancien ignoré) : monde, bondé, monde, quelques → « Du monde » par 2 voix sur 4. */
  assert.deepEqual(s.faits.find(f=>f.label==='Foule'),{ic:'affluence',label:'Foule',valeur:'Du monde',n:2,sur:4});
  /* Deux retours récents seulement : pas de foule. */
  const deux=RM.lireLecture({ouvert:true,synthese:{retours:2},recents:[demo(1,3,'bonde'),demo(2,100,'bonde'),demo(3,5,'bonde')].slice(0,2)});
  assert.ok(!story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:deux}).chapitres.find(x=>x.id==='surprises').faits.some(f=>f.label==='Foule'));
  /* Égalité : la plus forte (la plus prudente). */
  const egal=RM.lireLecture({ouvert:true,synthese:{retours:4},recents:[demo(1,1,'quelques'),demo(2,2,'bonde'),demo(3,3,'quelques'),demo(4,4,'bonde')]});
  assert.equal(story('hossegor',{retoursOuverts:true},{...SRC,retoursLecture:egal}).chapitres.find(x=>x.id==='surprises').faits.find(f=>f.label==='Foule').valeur,'Bondé');
});

test('crédits : seuls des noms, jamais une adresse, un lien nu ni une signature brouillée',()=>{
  const n=M.nettoyerCredit;
  assert.equal(n('::::=UT=::::'),null);
  assert.equal(n('Olivier Dugornay (IFREMER, Pôle Images, Centre Bretagne - ZI de la Pointe du Diable - CS 10070 - 29280 Plouzané, France)'),'Olivier Dugornay (IFREMER)');
  assert.equal(n('https://www.flickr.com/photos/josimon/'),'josimon');
  assert.equal(n('https://www.flickr.com/people/37244380@N00/'),null);
  assert.equal(n('http://en.wikipedia.org/wiki/User_talk:Canoepunkie'),'Canoepunkie');
  assert.equal(n('Filipe Rocha,user:sacavem (pt) http://pt.wikipedia.org/wiki/Usu%C3%A1rio:Sacavem'),'Filipe Rocha');
  assert.equal(n('Soica2001 (talk)'),'Soica2001');
  assert.equal(n('Daniel VILLAFRUELA.'),'Daniel VILLAFRUELA');
  assert.equal(n('Jan Ebr &amp; Ivana Ebrová'),'Jan Ebr & Ivana Ebrová');
  assert.equal(n(''),null);assert.equal(n(null),null);
  assert.deepEqual(M.creditEspece('(c) William Stephens (CC BY)'),{credit:'William Stephens',licence:'CC BY'});
  assert.deepEqual(M.creditEspece('(c) Emanuele Santarelli (CC BY-SA), yükleyen: Emanuele Santarelli'),{credit:'Emanuele Santarelli',licence:'CC BY-SA'});
  assert.equal(M.creditEspece(''),null,'sans licence lisible, la photo n’est pas reprise');
  /* Sur tout le catalogue : chaque photo réelle garde sa licence et sa page, même quand le crédit est retiré. */
  for(const [id,p] of Object.entries(win.SPOT_PHOTOS)){
    if(/-ia\.webp$/.test(p.src)||!byId[id])continue;
    const m=M.construire(byId[id],SRC,opts()).chapitres[0].medias.find(x=>x.url===p.src);
    if(!m)continue;
    assert.equal(m.licence,p.license,id);assert.equal(m.page,p.source,id);
    if(m.credit)assert.doesNotMatch(m.credit,PAS_UN_NOM,id);
  }
});

test('textes : 200 caractères au plus, coupés à la phrase ; mois en clair',()=>{
  const long='Première phrase assez longue pour remplir. '.repeat(8);
  const c=M.court(long);assert.ok(c.length<=200);assert.match(c,/\.$/);
  const mot=M.court('mot '.repeat(80));assert.ok(mot.length<=200);assert.match(mot,/…$/);
  assert.equal(M.court('Court.'),'Court.');
  assert.equal(M.moisEnClair([3,4,5,6,7,8,9],'fr'),'d’avril à octobre');
  assert.equal(M.moisEnClair([10,11,0,1,2],'fr'),'de novembre à mars');
  assert.equal(M.moisEnClair([8,9],'fr'),'septembre et octobre');
  assert.equal(M.moisEnClair([4,6,7],'fr'),'mai, juillet et août');
  assert.equal(M.moisEnClair([3,4,5,6,7,8,9],'en'),'April to October');
  assert.equal(M.moisAvant([8,9],11),9);assert.equal(M.moisAvant([11,0],11),0);assert.equal(M.moisAvant([],3),null);
  assert.equal(M.combi(26),'shorty ou lycra');assert.equal(M.combi(17),'3/2 ou 4/3 + chaussons');assert.equal(M.combi(12),'5/4 + chaussons/gants/cagoule');assert.equal(M.combi(null),null);
  assert.equal(M.combi(12.6),'5/4 + chaussons/gants/cagoule','valeur brute : 12,6 °C n’est pas 13 °C');
});

test('langues : noms d’espèces et carnet dans la langue demandée, libellés en français (clés de window.obT)',()=>{
  const en=M.construire(byId.teahupoo,M.collecterSources(win,extras('en')),opts({lang:'en'}));verifier(en,'teahupoo en');
  const eau=en.chapitres.find(c=>c.id==='eau');
  assert.ok(eau.medias.filter(m=>m.espece).every(m=>m.legende===win.OCEAN_WILDLIFE.taxa[m.page.split('/').pop()].en));
  assert.equal(eau.titre,'Dans l’eau');
  assert.ok(en.chapitres.find(c=>c.id==='moment').faits[0].valeur.startsWith('May to September'));
  const es=M.construire(byId.hossegor,M.collecterSources(win,extras('es')),opts({lang:'es'}));verifier(es,'hossegor es');
  assert.notEqual(es.chapitres[0].texte,story('hossegor').chapitres[0].texte,'ambiance traduite');
});

test('balayage de TOUT le catalogue, sans exception : aucun chapitre vide, ordre, scènes, crédits, textes',t=>{
  const repartition={},parChapitre={},sansEau=[];
  let medias=0,scenes=0,credits=0;
  const lectVide=RM.lireLecture({ouvert:true,synthese:{retours:0},recents:[]});
  for(const s of CAT){
    for(const ouvert of [false,true]){
      const o=M.construire(s,ouvert?{...SRC,retoursLecture:lectVide}:SRC,opts({retoursOuverts:ouvert,niveau:ouvert?'debutant':'intermediaire'}));
      verifier(o,s.id+(ouvert?' (ouverts)':''));
      assert.equal(o.chapitres[0].id,'lieu',s.id);
      assert.ok(o.chapitres.some(c=>c.id==='surprises'),s.id+' : surprises');
      assert.equal(o.chapitres.some(c=>c.id==='ils-y-etaient'),ouvert,s.id);
      if(ouvert)continue;
      const n=o.chapitres.length;repartition[n]=(repartition[n]||0)+1;
      for(const c of o.chapitres){parChapitre[c.id]=(parChapitre[c.id]||0)+1;medias+=c.medias.length;scenes+=c.medias.filter(m=>m.type==='scene').length;credits+=c.medias.filter(m=>m.credit).length;}
      if(!o.chapitres.some(c=>c.id==='eau'))sansEau.push(s.id);
    }
  }
  t.diagnostic(`${CAT.length} spots · chapitres par spot ${JSON.stringify(repartition)} · par chapitre ${JSON.stringify(parChapitre)} · ${medias} médias dont ${scenes} scènes illustrées, ${credits} crédits`);
  assert.equal(Object.values(repartition).reduce((a,b)=>a+b,0),CAT.length);
  assert.ok(CAT.length>=774);
  assert.equal(parChapitre.lieu,CAT.length);assert.equal(parChapitre.surprises,CAT.length);
  assert.ok(Math.min(...Object.keys(repartition).map(Number))>=4,'au moins 4 chapitres pour un spot du catalogue');
  assert.ok(parChapitre.culture>=CAT.length*0.95,'culture : zone ou pays');
  assert.ok(sansEau.length<CAT.length*0.15,'eau : vue, photo sous l’eau, espèces ou faune du milieu');
});

/* ---------- relectures adverses du 8 déc. : un test par défaut corrigé ---------- */
const avecLecture=(lect,o={})=>story('hossegor',{retoursOuverts:true,...o},{...SRC,retoursLecture:lect});
const ilsYEtaient=o=>o.chapitres.find(c=>c.id==='ils-y-etaient');

test('Ils y étaient : des retours comptés mais aucun affichable, jamais « Personne n’a encore raconté »',()=>{
  const c=ilsYEtaient(avecLecture(RM.lireLecture({ouvert:true,synthese:{retours:4},recents:[]})));
  assert.equal(c.total,4);assert.deepEqual(c.retours,[]);
  assert.notEqual(c.texte,'Personne n’a encore raconté ce spot.');assert.equal(c.texte,'Aucun retour récent à afficher.');
});

test('Ils y étaient : un auteur masqué disparaît des cartes ET de la foule',()=>{
  const l=RM.lireLecture({ouvert:true,synthese:{retours:4},recents:[demo(1,1,'bonde'),demo(2,2,'bonde'),demo(3,3,'calme'),demo(4,4,'bonde')]});
  const h=demo(1,1).auteur.h;
  const o=avecLecture(l,{masques:[h]}),c=ilsYEtaient(o);
  assert.ok(!c.retours.some(r=>r.auteur.h===h),'auteur masqué absent');
  assert.ok(!o.chapitres.find(x=>x.id==='surprises').faits.some(f=>f.label==='Foule'),'2 retours visibles : pas de foule');
  assert.ok(ilsYEtaient(avecLecture(l)).retours.some(r=>r.auteur.h===h),'sans masque, il est là');
  /* Tous masqués : aucune carte, et pas « Personne n’a raconté ». */
  const tous=ilsYEtaient(avecLecture(l,{masques:new Set([1,2,3,4].map(i=>demo(i,1).auteur.h))}));
  assert.deepEqual(tous.retours,[]);assert.equal(tous.texte,'Aucun retour récent à afficher.');
});

test('Ils y étaient : photo affichable dans l’app et en démo (urlPhoto), id gardé, « Merci » déjà donné',()=>{
  const l=RM.lireLecture({ouvert:true,synthese:{retours:1},recents:[demo(1,1,'monde')]});
  const app=ilsYEtaient(avecLecture(l,{urlPhoto:p=>'https://oceanbuddy.app'+p.url,mesMercis:[demo(1,1).id]})).retours[0];
  assert.deepEqual(app.photos,[{id:'p_demo00000000000001',url:'https://oceanbuddy.app/api/v1/retours/photo?id=p_demo00000000000001'}]);
  assert.equal(app.monMerci,true);
  /* En démo, l'interface retrouve la photo par son id ; une photo introuvable (adresse vide) n'est pas gardée. */
  const d=ilsYEtaient(avecLecture(l,{urlPhoto:p=>p.id==='p_demo00000000000001'?'assets/demo/p1.webp':''})).retours[0];
  assert.equal(d.photos[0].url,'assets/demo/p1.webp');
  assert.deepEqual(ilsYEtaient(avecLecture(l,{urlPhoto:()=>''})).retours[0].photos,[]);
  assert.ok(!('choix' in d),'la grille Vagues/Vent/Eau/Foule quitte la carte');
});

test('foule : « Personne » et « Quelques-uns » comptent ensemble pour « Calme »',()=>{
  const l=RM.lireLecture({ouvert:true,synthese:{retours:7},recents:[demo(1,1,'personne'),demo(2,2,'personne'),demo(3,3,'quelques'),demo(4,4,'quelques'),
    demo(5,5,'monde'),demo(6,6,'monde'),demo(7,7,'monde')]});
  assert.deepEqual(avecLecture(l).chapitres.find(c=>c.id==='surprises').faits.find(f=>f.label==='Foule'),{ic:'affluence',label:'Foule',valeur:'Calme',n:4,sur:7});
});

test('jauge de danger : toujours en tête, « Non évaluée » quand dangerGauge manque ou échoue',()=>{
  for(const g of [null,()=>{throw new Error('x');},()=>null]){
    const s=M.construire(byId.uluwatu,{...SRC,dangerGauge:g},opts()).chapitres.find(c=>c.id==='surprises');
    assert.deepEqual(s.faits[0],{ic:'vigilance',label:'Jauge de danger',valeur:'Non évaluée'});
  }
  const vide=M.construire(byId.uluwatu,M.collecterSources({}),opts());verifier(vide,'sources vides');
});

test('crédits relevés par la relecture : un nom ou rien',()=>{
  const n=M.nettoyerCredit;
  for(const [brut,attendu] of [['Thomei08 20px|ich bin ein Kiwi / Thomei08 at German Wikipedia','Thomei08'],['[//commons.wikimedia.org/wiki/ Trantuonglam]','Trantuonglam'],
    ['(c) Bernard DUPONT, some rights reserved (CC BY-SA)','Bernard DUPONT'],['(c) jeyre, some rights reserved (CC BY)','jeyre'],
    ['Prayitno / Thank you for (12 millions +) view from Los Angeles, USA','Prayitno'],['Meine Mutter (Erlaubnis liegt vor)',null],['Barbacha|Nicolas BOUTHORS','Barbacha'],
    ['Nom (Ackles29 (talk))','Ackles29'],['Photograph by Mike Peel (www.mikepeel.net)','Mike Peel'],['Luis Ascenso from Lisbon, Portugal','Luis Ascenso'],
    ['The original uploader was Triki-wiki at English Wikipedia.','Triki-wiki'],['Konstantinos Stampoulis (el:User:Geraki)','Konstantinos Stampoulis'],
    ['User: (WT-shared) Inas at wts wikivoyage','Inas'],['NOTE: This image is a panorama consisting of multiple frames',null]])
    assert.equal(n(brut),attendu,brut);
  /* Toutes les photos, galeries, panoramas et vues du dépôt. */
  const vp=SRC.viewpoints.s,auteurs=new Set();
  for(const p of Object.values(win.SPOT_PHOTOS))auteurs.add(p.author);
  for(const g of Object.values(win.SPOT_GALLERIES))for(const p of g)auteurs.add(p.author);
  for(const l of Object.values(win.OCEAN_PANORAMAS))for(const p of l)auteurs.add(p.author);
  for(const d of Object.values(vp))for(const r of d.p||[])auteurs.add(r[8]);
  for(const a of auteurs){const c=n(a);if(c)assert.doesNotMatch(c,PAS_UN_NOM,String(a));}
});

test('Les gens d’ici : pas de « fête du pays » donnée pour locale ; scènes en « Scène illustrée », titre en légende',()=>{
  for(const id of ['hossegor','uluwatu','pipeline','biarritz']){
    if(!byId[id])continue;
    const c=story(id).chapitres.find(x=>x.id==='culture');
    assert.ok(!c.faits.some(f=>f.label==='La fête du pays'),id);
    assert.doesNotMatch(JSON.stringify(c.faits),/Dunkerque|Nouvelle-Orléans|Bau Nyale/,id);
  }
  const h=story('hossegor').chapitres.find(x=>x.id==='culture');
  assert.ok(h.medias.length);for(const m of h.medias){assert.equal(m.alt,'Scène illustrée');assert.ok(m.legende);}
});

test('zone de culture : la traduction suit le fait d’origine, même quand un fait est écarté',()=>{
  const sp={id:'z1',name:'Z',country:'France'};
  const src={cultureZones:{spots:{z1:'zz'},zones:{zz:{n:'Zone',f:[['inconnu','X','x'],['gout','Crêpe','c'],['fete','Fête du port','f',[7]]]}}},
    cultureZonesEn:{zones:{zz:{n:'Zone',f:[['Unknown','u'],['Crepe','c'],['Harbour festival','f']]}}}};
  const c=M.construire(sp,src,opts({lang:'en'})).chapitres.find(x=>x.id==='culture');
  assert.equal(c.faits.find(f=>f.label==='À goûter').valeur,'Crepe');
  assert.equal(c.faits.find(f=>f.label==='La fête').valeur,'Harbour festival · July');
});

test('accroche : jamais sans image ni fond (spots dont le lieu n’a que des vues Google)',()=>{
  const p=story('pounta').accroche;
  assert.equal(p.media,null);assert.deepEqual(p.fond,{ciel:byId.pounta.sky,mer:byId.pounta.sea});
  for(const s of CAT){const a=M.construire(s,SRC,opts()).accroche;assert.ok(a.media||a.fond,s.id);}
});

test('pictogrammes de danger : « approche », « proche » ne sont pas des rochers',()=>{
  const ic=id=>story(id).chapitres.find(c=>c.id==='surprises').faits.filter(f=>/^À savoir/.test(f.label));
  assert.ok(ic('oludeniz').filter(f=>/approche/.test(f.valeur)).every(f=>f.ic!=='rocher'));
  assert.equal(ic('vauville').find(f=>/raz Blanchard/.test(f.valeur)).ic,'repli_attention');
});

test('combinaison : sur la valeur brute, comme la fiche ; jamais pour un spot baignade ou kayak seulement',()=>{
  const SD=require('../spot-data-model.js');
  const SUIT={'lycra':'shorty ou lycra','lycra,3/2':'shorty, lycra ou 3/2','3/2':'3/2','3/2,4/3':'3/2 ou 4/3 + chaussons','4/3':'4/3 + chaussons','5/4':'5/4 + chaussons/gants/cagoule'};
  const eauH=story('hossegor',{mois:0}).chapitres.find(c=>c.id==='eau');
  assert.equal(win.OCEAN_CLIMATE.spots.hossegor.sea[0],12.6);
  assert.deepEqual(eauH.faits.slice(0,2).map(f=>f.valeur),['13 °C','5/4 + chaussons/gants/cagoule']);
  /* Tout le catalogue, tous les mois : la story dit ce que dit la fiche (SpotDataModel.wetsuit). */
  for(const s of CAT)for(let m=0;m<12;m++){
    const c=M.construire(s,SRC,opts({mois:m})).chapitres.find(x=>x.id==='eau'),f=c&&c.faits.find(x=>x.label==='Combinaison conseillée');
    if(!f)continue;
    const brut=win.OCEAN_CLIMATE.spots[s.id]?.sea?.[m]??win.OCEAN_CLIMATE_LITE[s.id]?.[0]?.[m];
    assert.equal(f.valeur,SUIT[SD.wetsuit(brut).join(',')],s.id+' '+m);
    assert.ok(s.sports.some(x=>SD.SUIT_ACTS.includes(x)),s.id+' : combinaison sans sport de glisse');
  }
  assert.ok(!story('polignano').chapitres.find(c=>c.id==='eau').faits.some(f=>f.label==='Combinaison conseillée'),'baignade seulement');
});

test('source du chapitre Dans l’eau : seulement les sources en jeu',()=>{
  for(const s of CAT){
    const c=M.construire(s,SRC,opts()).chapitres.find(x=>x.id==='eau');if(!c)continue;
    const g=c.medias.some(m=>m.mode==='google'),w=c.medias.some(m=>(m.type==='vue'&&m.mode==='sphere')||(m.type==='photo'&&!m.espece));
    assert.equal(/Google Street View/.test(c.source),g,s.id);assert.equal(/Wikimedia Commons/.test(c.source),w,s.id);
  }
});

test('vues : alt = libellé français seul (clé de window.obT), nom du lieu en légende',()=>{
  const VUES=['Le parking','Autour du spot','La plage','Le point de vue','Sur la jetée','Au bord de l’eau','Panorama 360°','Dans l’eau','Sous l’eau'];
  const vues=story('uluwatu').chapitres.flatMap(c=>c.medias).filter(m=>m.type==='vue');
  assert.ok(vues.length);for(const v of vues)assert.ok(VUES.includes(v.alt),v.alt);
  assert.ok(vues.some(v=>v.legende));
});

test('360° : une vue annoncée dans le sous-titre a toujours son bouton « Explorer en 360° »',()=>{
  for(const s of CAT){const o=M.construire(s,SRC,opts());assert.equal(o.fin.actions.some(a=>a.id==='explorer-360'),o.resume.vues360>0,s.id);}
  assert.ok(story('somo').fin.actions.some(a=>a.id==='explorer-360'));
});

test('mois par défaut : le mois LOCAL de maintenant, comme AttenteModel',()=>{
  const courant=d=>M.construire(byId.hossegor,SRC,{lang:'fr',maintenant:d}).chapitres.find(c=>c.id==='moment').annee.find(m=>m.courant).mois;
  assert.equal(courant(new Date(2026,11,31,23,30)),11);assert.equal(courant(new Date(2027,0,1,0,30)),0);
});

test('langues : les textes du catalogue sont traduits EN ENTIER avant d’être coupés (options.traduire = window.obT)',()=>{
  const obT=lang=>{
    const noop=()=>{},doc={documentElement:{},readyState:'complete',getElementById:()=>null,addEventListener:noop,body:{},currentScript:null,write:noop,createTreeWalker:()=>({nextNode:()=>null}),querySelectorAll:()=>[],querySelector:()=>null};
    const w={document:doc,location:{search:'?lang='+lang,href:'http://x/'},localStorage:{getItem:()=>null,setItem:noop},navigator:{languages:[lang]},
      MutationObserver:function(){this.observe=noop;},NodeFilter:{},URLSearchParams,setTimeout,console};
    w.window=w;w.OB_I18N_DICT=JSON.parse(read(`locales/translations/${lang}.json`));vm.createContext(w);vm.runInContext(read('i18n.js'),w);
    return s=>w.obT(s);
  };
  for(const lang of ['en','es']){
    const t=obT(lang),src=M.collecterSources(win,extras(lang));
    let vus=0;
    for(const s of CAT){
      for(const d of (s.dangers||[]).filter(d=>Array.isArray(d)&&typeof d[1]==='string'&&d[1].trim()).slice(0,3)){
        if(!Array.isArray(d)||typeof d[1]!=='string'||d[1].trim().length<=120||t(d[1].trim())===d[1].trim())continue;
        const f=M.construire(s,src,opts({lang,traduire:t})).chapitres.find(c=>c.id==='surprises').faits.find(x=>x.ic&&/^À savoir/.test(x.label)&&x.valeur.startsWith(M.court(t(d[1].trim()),120).slice(0,40)));
        assert.ok(f,`${lang} ${s.id} : danger long traduit puis coupé`);vus++;
      }
    }
    assert.ok(vus>=20,lang+' : '+vus);
    /* Le même spot sans traduire : le français coupé (ce que l'interface ne pourrait plus traduire). */
    /* Conseil long (texte de « À quoi t'attendre ») : la traduction entière, puis coupée. */
    const longs=CAT.filter(s=>typeof s.tip==='string'&&s.tip.trim().length>200&&t(s.tip.trim())!==s.tip.trim());
    assert.ok(longs.length>=3,lang+' : conseils longs traduits');
    for(const sp of longs){
      const x=M.construire(sp,src,opts({lang,traduire:t})).chapitres.find(c=>c.id==='surprises').texte;
      assert.equal(x,M.court(t(sp.tip.trim())),sp.id);assert.notEqual(x,M.court(sp.tip),sp.id);
    }
  }
  /* En français, traduire n'est jamais appelé. */
  let appels=0;M.construire(byId.hossegor,SRC,opts({traduire:s=>{appels++;return s;}}));assert.equal(appels,0);
});

test('manquantes : liste les globals chargés à la demande qui ne sont pas encore là',()=>{
  assert.deepEqual(M.manquantes(SRC,'fr'),[]);
  const m=M.manquantes(M.collecterSources({}),'en');
  for(const g of ['OCEAN_SPOT_GUIDES','OCEAN_SPOT_GUIDES_EN','OCEAN_CULTURE_ZONES','OCEAN_CULTURE_ZONES_EN','OCEAN_CLIMATE','OCEAN_CLIMATE_LITE','OCEAN_ACCESS','OCEAN_WILDLIFE','dangerGauge','viewpoints.json'])
    assert.ok(m.includes(g),g);
});

test('moment : mois numérotés de 1 à 12 pour la frise, rien de déduit (Uluwatu réel)',()=>{
  const M=require('../vis-le-avant-model.js');
  const cat=require('../data/catalog.json');const spots=cat.spots||cat;
  const S=M.collecterSources({OCEAN_SEASONS:require('../data/seasons.json'),OCEAN_CLIMATE:require('../data/climate.json')});
  const v=M.construire(spots.find(x=>x.id==='uluwatu'),S,{mois:11,lang:'fr'});
  const ch=v.chapitres.find(c=>c.id==='moment');
  assert.deepEqual(ch.mois.meilleurs,[4,5,6,7,8,9,10]);
  assert.deepEqual(ch.mois.possibles,[]);assert.deepEqual(ch.mois.aEviter,[]);
  assert.equal(ch.mois.courant,12);
  assert.equal(ch.eauParMois.length,12);
});

test('culture : illustrations d une zone voisine (même région, sinon même pays à 600 km au plus), légendées avec leur zone',()=>{
  const M=require('../vis-le-avant-model.js');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
  const w={};w.window=w;vm.createContext(w);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','assets/data/culture-zones.js'),'utf8'),w);
  const cat=require('../data/catalog.json');const spots=cat.spots||cat;
  const S=M.collecterSources({OCEAN_CULTURE_ZONES:w.OCEAN_CULTURE_ZONES,OCEAN_CATALOG:spots});
  const ch=id=>M.construire(spots.find(x=>x.id===id),S,{mois:11,lang:'fr'}).chapitres.find(c=>c.id==='culture');
  /* Uluwatu a désormais sa propre illustration (Melasti) : on cherche un spot illustré par une zone voisine. */
  const voisin=spots.map(s=>({s,c:ch(s.id)})).find(x=>x.c&&x.c.medias.some(m=>/\(.+\)$/.test(m.legende)));
  assert.ok(voisin,'au moins un spot illustré par une zone voisine');
  for(const m of voisin.c.medias.filter(m=>/\(.+\)$/.test(m.legende)))assert.equal(m.illustree,true);
  for(const m of ch('uluwatu').medias)assert.doesNotMatch(m.legende,/\(/);
  /* Une zone illustrée garde ses propres images, sans légende de zone. */
  for(const m of ch('hossegor').medias)assert.doesNotMatch(m.legende,/\(/);
});
