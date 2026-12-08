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
    assert.equal(l.illustration,null,l.id);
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
      if(t==='vent')return v in IM.winds&&immersionSrc.includes('M.winds[wind]');if(t==='houle')return vagues.includes(v);return false;},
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
  const l=M.lecon('choisir-sa-combinaison'),texte=l.etapes.map(e=>e.texte).join(' ');
  for(const p of M.PALIERS_COMBI)assert.ok(texte.includes(p.combi),p.combi);
  /* Mêmes sports que la fiche (SPORTS_COMBI de vis-le-avant-model.js). */
  const m=/const SPORTS_COMBI=(\[[^\]]*\])/.exec(read('vis-le-avant-model.js'));
  assert.deepEqual(l.sports,JSON.parse(m[1].replace(/'/g,'"')));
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
});
