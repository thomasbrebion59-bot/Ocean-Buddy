/* « Apprendre » (lecons-model.js) : forme convenue avec l'interface, tailles, sources, clés de schéma lues dans les VRAIS
   fichiers (spot-immersion.js, spot-immersion-model.js, field-guide.js), cohérence avec VisLeAvantModel.combi, langues. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../lecons-model.js');
const V=require('../vis-le-avant-model.js');
const IM=require('../spot-immersion-model.js');

const IDS=['securite-et-signaux','courants-et-baines','lire-une-vague','le-vent','la-maree','etiquette-line-up','respecter-les-locaux','choisir-sa-combinaison'];
const toutes=M.liste();

test('huit leçons, forme convenue avec l’interface', () => {
  assert.deepEqual(toutes.map(l=>l.id).sort(),[...IDS].sort());
  for(const l of toutes){
    for(const k of ['id','titre','niveau','sports','illustration','brief','duree','etapes','astuces','source'])assert.ok(k in l,l.id+' '+k);
    assert.ok(M.NIVEAUX.includes(l.niveau),l.id);
    assert.ok(Array.isArray(l.sports)&&l.sports.length,l.id);
    assert.equal(l.illustration.illustree,true,l.id);
    assert.equal(l.illustration.alt,'Scène illustrée',l.id);
    assert.ok(fs.existsSync(path.join(__dirname,'..',l.illustration.url)),l.id+' : image absente');
    assert.match(l.duree,/^\d+ min$/,l.id);
    assert.ok(Array.isArray(l.astuces),l.id);
    assert.ok(typeof l.brief==='string'&&l.brief.length>20&&!/[àâçéèêëîïôûù’]/i.test(l.brief),l.id+' brief en anglais');
    assert.deepEqual(M.lecon(l.id),l,l.id);
  }
  assert.equal(M.lecon('inconnue'),null);
});

test('4 à 6 étapes par leçon, 160 caractères au plus, aucune étape vide', () => {
  for(const l of toutes){
    assert.ok(l.etapes.length>=M.ETAPES_MIN&&l.etapes.length<=M.ETAPES_MAX,l.id+' '+l.etapes.length);
    for(const e of l.etapes){
      assert.ok(e.titre&&e.titre.trim(),l.id);
      assert.ok(e.texte&&e.texte.trim().length>=20,l.id+' '+e.titre);
      assert.ok(e.texte.length<=M.TEXTE_MAX,l.id+' '+e.titre+' '+e.texte.length);
      assert.ok(!(e.schema&&e.media),l.id+' schéma ou média, pas les deux');
    }
    for(const a of l.astuces)assert.ok(a.trim()&&a.length<=M.TEXTE_MAX,l.id);
  }
});

test('sources présentes, en https, datées du 8 déc. 2026, et chaque référence pointe sur une source', () => {
  for(const l of toutes){
    const s=Array.isArray(l.source)?l.source:[l.source];
    assert.ok(s.length,l.id);
    for(const x of s){
      assert.ok(x.publisher&&x.publisher.trim(),l.id);
      assert.match(x.url,/^https:\/\/[^\s]+$/,l.id);
      assert.equal(x.consulted,'2026-12-08',l.id);
    }
    const vues=new Set();
    for(const e of l.etapes)for(const r of e.refs||[]){assert.ok(Number.isInteger(r)&&r>=0&&r<s.length,l.id+' '+e.titre);vues.add(r);}
    assert.equal(vues.size,s.length,l.id+' : chaque source sert au moins une étape');
    assert.ok(l.etapes.filter(e=>(e.refs||[]).length).length>=Math.ceil(l.etapes.length/2),l.id+' : la plupart des étapes sont sourcées');
  }
  /* Faits de sécurité : toujours sourcés. */
  const securite=/112|196|911|drapeau|courant|baïne|vent de terre|leash|interdit|froid/i;
  for(const l of toutes)for(const e of l.etapes)if(securite.test(e.texte))assert.ok((e.refs||[]).length,l.id+' : '+e.texte);
  const orgs=new Set(Object.values(M.SOURCES).map(s=>s.publisher));
  for(const o of ['Les Sauveteurs en Mer (SNSM)','National Weather Service (NOAA)','Ministère des Sports','Météo-France'])assert.ok(orgs.has(o),o);
});

test('clés de schéma : seulement celles qui existent dans spot-immersion et field-guide', () => {
  const immersionSrc=read('spot-immersion.js'),guide=read('field-guide.js');
  const topics=IM.topics.map(([id])=>id);
  const vagues=[...immersionSrc.matchAll(/wave==='(\w+)'/g)].map(m=>m[1]);
  assert.ok(vagues.includes('height')&&vagues.includes('period'));
  const blocObjet=nom=>{const m=new RegExp('const '+nom+'=\\{([\\s\\S]*?)\\};').exec(guide);assert.ok(m,nom);return m[1];};
  const clesDe=nom=>new Set([...blocObjet(nom).matchAll(/(?:^|[,{\s])([a-z]+):\s*\[/g)].map(m=>m[1]));
  const checks=clesDe('checks'),bed=clesDe('BED');
  const sac=new Set([...blocObjet('SAC_LABEL').matchAll(/([a-z]+):'/g)].map(m=>m[1]));
  assert.ok(checks.has('surf')&&bed.has('recif')&&sac.has('combinaison'));
  const ok={
    immersion:cle=>{const [t,v]=cle.split('.');if(!topics.includes(t))return false;if(v===undefined)return true;
      if(t==='vent')return Object.prototype.hasOwnProperty.call(IM.winds,v)&&typeof IM.winds[v].name==='string';if(t==='houle')return vagues.includes(v);return false;},
    fieldGuide:cle=>{const [g,v]=cle.split('.');
      if(g==='checks')return checks.has(v);if(g==='bed')return bed.has(v);if(g==='sac')return sac.has(v);if(g==='vest')return v===undefined&&/const VEST=/.test(guide);return false;}
  };
  let n=0;
  for(const l of toutes)for(const e of l.etapes)if(e.schema){
    n++;
    assert.ok(ok[e.schema.module],l.id+' module '+e.schema.module);
    assert.ok(ok[e.schema.module](e.schema.cle),l.id+' clé '+e.schema.module+':'+e.schema.cle);
  }
  assert.ok(n>=8,'des schémas sont cités');
  /* Une clé héritée d'Object (toString, constructor) n'est pas un vent. */
  assert.ok(!ok.immersion('vent.toString')&&!ok.immersion('vent.constructor'));
  /* Le schéma montre ce que dit l'étape : pas de liste « baignade » sous « Prévenir un proche », pas de texte de fond
     (BED, titre et texte, pas un schéma) sous « La nature d'ici ». */
  const etape=(id,titre)=>M.lecon(id).etapes.find(e=>e.titre===titre);
  assert.equal(etape('securite-et-signaux','Prévenir un proche').schema,undefined);
  assert.equal(etape('respecter-les-locaux','La nature d’ici').schema,undefined);
  for(const l of toutes)for(const e of l.etapes)if(e.schema)assert.notEqual(e.schema.cle.split('.')[0],'bed',l.id+' '+e.titre);
  /* Le panneau de chaque thème cité existe bien dans spot-immersion.js. */
  for(const t of ['vent','houle','maree','eau'])assert.ok(immersionSrc.includes(`topic==='${t}'`),t);
});

test('combinaisons : mêmes paliers et mêmes mots que VisLeAvantModel.combi', () => {
  for(const p of M.PALIERS_COMBI){
    assert.equal(V.combi(p.exemple),p.combi,String(p.exemple));
    if(p.de!==null)assert.equal(V.combi(p.de),p.combi,'début '+p.de);
    if(p.a!==null)assert.equal(V.combi(p.a),p.combi,'fin '+p.a);
  }
  /* Les paliers couvrent toute l'échelle, au dixième près. */
  for(let t=0;t<=320;t++){const v=t/10,n=M.PALIERS_COMBI.filter(p=>(p.de===null||v>=p.de)&&(p.a===null||v<=p.a));assert.equal(n.length,1,String(v));assert.equal(n[0].combi,V.combi(v),String(v));}
  /* palier() classe une valeur BRUTE comme combi (22,04, 16,95, 12,96… tombaient entre deux paliers), au centième près. */
  for(const v of [22.04,16.95,12.96,21.02,17.04,21.05,12.949])assert.equal(M.palier(v).combi,V.combi(v),String(v));
  for(let t=-200;t<=3500;t++){const v=t/100;assert.equal(M.palier(v).combi,V.combi(v),String(v));}
  for(const v of [NaN,null,undefined,'20',Infinity])assert.equal(M.palier(v),null,String(v));
  const l=M.lecon('choisir-sa-combinaison'),texte=l.etapes.map(e=>e.texte).join(' ');
  for(const p of M.PALIERS_COMBI)assert.ok(texte.includes(p.combi),p.combi);
  /* Tous les sports de la fiche (SPORTS_COMBI de vis-le-avant-model.js), plus paddle et kayak : l'étape « Paddle et
     kayak » (gilet, repère des 18 °C en eau intérieure) doit être vue de ceux à qui elle parle. */
  const m=/const SPORTS_COMBI=(\[[^\]]*\])/.exec(read('vis-le-avant-model.js'));
  const fiche=JSON.parse(m[1].replace(/'/g,'"'));
  assert.deepEqual(M.SPORTS_COMBI,fiche);
  assert.deepEqual(l.sports,[...fiche,'paddle','kayak']);
  for(const sp of ['paddle','kayak'])assert.ok(M.liste({sport:sp}).some(x=>x.id==='choisir-sa-combinaison'),sp);
  /* Le repère des 18 °C est celui du paddle en eau intérieure (ministère des Sports), pas un seuil général. */
  const paddle=l.etapes.find(e=>/18 °C/.test(e.texte));
  assert.match(paddle.texte,/paddle sur un lac ou une rivière/);assert.match(paddle.texte,/gilet/);
  /* Choc du froid : pas de « seulement 10 à 15 °C » ; il existe jusqu'à 25 °C (NWS). */
  const choc=l.etapes.find(e=>e.titre==='Le choc du froid');
  assert.match(choc.texte,/25 °C/);assert.doesNotMatch(choc.texte,/Entre progressivement/);
  /* Seuils écrits dans les étapes : ceux de combi. */
  assert.match(texte,/Au-dessus de 22 °C : shorty ou lycra/);
  assert.match(texte,/Sous 13 °C : 5\/4 \+ chaussons\/gants\/cagoule/);
});

test('aucune mention d’IA', () => {
  const tout=JSON.stringify(M.LECONS);
  assert.doesNotMatch(tout,/\b(IA|AI)\b|intelligence artificielle|artificial intelligence|\bgénér(é|ée)s? par\b/i);
});

test('liste : filtre par sport et niveau, sécurité d’abord', () => {
  assert.equal(toutes[0].id,'securite-et-signaux');
  assert.deepEqual(toutes.map(l=>l.id),M.ORDRE);
  const baignade=M.liste({sport:'baignade'}).map(l=>l.id);
  assert.ok(!baignade.includes('etiquette-line-up')&&!baignade.includes('choisir-sa-combinaison')&&baignade.includes('courants-et-baines'));
  const kite=M.liste({sport:'kitesurf'}).map(l=>l.id);
  assert.ok(kite.includes('le-vent')&&kite.includes('choisir-sa-combinaison')&&!kite.includes('lire-une-vague'));
  assert.equal(M.liste({sport:'inconnu'}).length,8);
  /* Chaque sport de l'app (dont le wingfoil, des sports de vent et de combinaison) reçoit la sécurité, les courants,
     la marée et le respect du lieu ; les sports de vent reçoivent le vent. Avant : le wingfoil n'avait que la combinaison. */
  for(const sp of [...new Set([...M.TOUS_SPORTS,...M.SPORTS_COMBI])]){
    const ids=M.liste({sport:sp}).map(l=>l.id);
    for(const id of ['securite-et-signaux','courants-et-baines','la-maree','respecter-les-locaux'])assert.ok(ids.includes(id),sp+' '+id);
  }
  for(const sp of M.SPORTS_COMBI)assert.ok(M.TOUS_SPORTS.includes(sp),sp);
  for(const sp of ['kitesurf','windsurf','wingfoil','paddle','kayak'])assert.ok(M.liste({sport:sp}).some(l=>l.id==='le-vent'),sp);
  const wing=M.liste({sport:'wingfoil'}).map(l=>l.id);
  assert.deepEqual(wing,['securite-et-signaux','courants-et-baines','le-vent','la-maree','respecter-les-locaux','choisir-sa-combinaison']);
  /* Plongée, kite, windsurf : la leçon sur les courants aussi (une chute, une remontée loin du bateau). */
  for(const sp of ['plongee','kitesurf','windsurf'])assert.ok(M.liste({sport:sp}).some(l=>l.id==='courants-et-baines'),sp);
  /* Niveaux, sur des leçons d'essai : une leçon au-dessus de ton niveau est masquée, celles d'en dessous passent après. */
  const essai=[{id:'x-expert',niveau:'expert',sports:['surf']},{id:'x-inter',niveau:'intermediaire',sports:['surf']},
    {id:'x-tous',niveau:'tous',sports:['surf']},{id:'x-deb',niveau:'debutant',sports:['surf']}];
  const ids=o=>M.filtrer(essai,o).map(l=>l.id);
  assert.deepEqual(ids({niveau:'debutant'}),['x-tous','x-deb']);
  assert.deepEqual(ids({niveau:'intermediaire'}),['x-inter','x-tous','x-deb']);
  assert.deepEqual(ids({niveau:'expert'}),['x-expert','x-tous','x-inter','x-deb']);
  assert.deepEqual(ids({}),['x-expert','x-inter','x-tous','x-deb']);
  assert.deepEqual(M.filtrer(null),[]);
  /* Un expert voit tout, les leçons pour débutants à la fin ; un débutant n'a pas de leçon au-dessus de son niveau. */
  const expert=M.liste({sport:'surf',niveau:'expert'}).map(l=>l.id);
  assert.equal(expert.at(-1),'lire-une-vague');assert.equal(expert[0],'securite-et-signaux');
  const debutant=M.liste({sport:'surf',niveau:'debutant'}).map(l=>l.id);
  assert.ok(debutant.includes('lire-une-vague'));assert.equal(debutant[0],'securite-et-signaux');
  /* Les leçons rendues sont des copies : les modifier ne touche pas le modèle. */
  const c=M.lecon('le-vent');c.etapes[0].texte='x';assert.notEqual(M.lecon('le-vent').etapes[0].texte,'x');
});

test('langues : chaque texte est une clé de fr.json, traduite en anglais et en espagnol', () => {
  const fr=new Set(JSON.parse(read('locales/source/fr.json')));
  const dict={en:JSON.parse(read('locales/translations/en.json')),es:JSON.parse(read('locales/translations/es.json'))};
  for(const s of M.textes()){
    assert.ok(fr.has(s),'fr.json : '+s);
    for(const l of ['en','es']){assert.ok(typeof dict[l][s]==='string'&&dict[l][s].trim(),l+' : '+s);assert.doesNotMatch(dict[l][s],/\b(IA|AI)\b/,l);}
  }
  /* options.traduire rend la langue demandée ; sans traduction, le français reste. */
  for(const lang of ['en','es']){
    const l=M.lecon('la-maree',{lang,traduire:(s,lg)=>dict[lg][s]});
    assert.equal(l.lang,lang);
    assert.equal(l.etapes[0].texte,dict[lang]['La marée fait monter et descendre le niveau de la mer, sous l’effet de la Lune et du Soleil.']);
    assert.equal(l.titre,dict[lang]['La marée']);
    assert.equal(l.source[l.sourcesLangue[0]].langue,'en');
  }
  const fr2=M.lecon('la-maree',{lang:'fr',traduire:()=>null});
  assert.equal(fr2.titre,'La marée');
  assert.equal(fr2.source[fr2.sourcesLangue[0]].langue,'fr');
  assert.equal(M.lecon('la-maree',{lang:'de'}).lang,'fr');
  /* Une traduction qui lève une exception ne casse pas la liste : le français reste. */
  const sur=M.liste({lang:'en',traduire:()=>{throw new Error('panne');}});
  assert.equal(sur.length,8);assert.equal(sur[0].titre,'La sécurité et les signaux');
  assert.equal(M.lecon('la-maree',{lang:'en',traduire:()=>'  '}).titre,'La marée');
  /* Mêmes mots que la fiche en espagnol (traje corto, pas shorty), eau « cálida », titre anglais cohérent (cross-shore). */
  const es=dict.es,en=dict.en;
  assert.ok(es['Au-dessus de 22 °C : shorty ou lycra. Au-dessus de 21 °C et jusqu’à 22 °C : shorty, lycra ou 3/2.'].includes(es['shorty ou lycra']));
  assert.ok(es['Au-dessus de 22 °C : shorty ou lycra. Au-dessus de 21 °C et jusqu’à 22 °C : shorty, lycra ou 3/2.'].includes(es['shorty, lycra ou 3/2']));
  assert.equal(es['Eau chaude'],'Agua cálida');
  assert.match(en['Le vent : offshore, onshore, side'],/cross-shore/);
});

/* La prochaine extraction (scripts/i18n-extract.cjs) garde chaque texte des leçons (dont « 2 min » et « 3 min », que le
   filtre des mesures écartait) et n'ajoute ni les briefs anglais ni les éditeurs des sources. Lancée sur une copie. */
test('extraction i18n : les textes des leçons restent, briefs et éditeurs n’entrent pas', () => {
  const os=require('node:os'),{execFileSync}=require('node:child_process');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lecons-extract-'));
  try{
    for(const d of ['scripts','mobile','data','locales/source'])fs.mkdirSync(path.join(tmp,d),{recursive:true});
    for(const f of fs.readdirSync(root))if(/\.(js|html)$/.test(f)&&fs.statSync(path.join(root,f)).isFile())fs.copyFileSync(path.join(root,f),path.join(tmp,f));
    for(const f of ['scripts/i18n-extract.cjs','mobile/client.js','data/culture-zones.json'])fs.copyFileSync(path.join(root,f),path.join(tmp,f));
    execFileSync(process.execPath,[path.join(tmp,'scripts','i18n-extract.cjs')],{stdio:'ignore'});
    const out=new Set(JSON.parse(fs.readFileSync(path.join(tmp,'locales','source','fr.json'),'utf8')));
    for(const s of M.textes())assert.ok(out.has(s),'extrait : '+s);
    assert.ok(out.has('2 min')&&out.has('3 min'));
    for(const l of M.LECONS)assert.ok(!out.has(l.brief),'brief : '+l.id);
    for(const p of ['Les Sauveteurs en Mer (SNSM)','National Weather Service (NOAA)','Surfrider Foundation','Ministère de la Mer','NOAA National Ocean Service'])assert.ok(!out.has(p),p);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
