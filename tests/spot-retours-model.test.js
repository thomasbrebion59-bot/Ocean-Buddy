'use strict';
// « Ils y étaient » : modèle pur, règles de prudence, textes et branchement dans la fiche.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../spot-retours-model.js');
const ROOT=path.join(__dirname,'..');
const lire=f=>fs.readFileSync(path.join(ROOT,f),'utf8');

const H='0123456789abcdef0123';
const retour=(o={})=>({id:'r_'+'a'.repeat(16),auteur:{h:H,pseudo:'lea',niveau:'intermediaire',fondateur:true},date:'2026-12-07',moment:'matin',
  activite:'surf',choix:{taille:'epaule'},note:4,ressenti:'cordes',points:[],alertes:[],conseil:null,photos:[],mercis:2,...o});
const lecture=(synth,recents=[retour()])=>M.lireLecture({ouvert:true,synthese:synth,recents,recents24h:[]});

test('fermé par défaut : tout ce qui n est pas ouvert:true reste fermé',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},{ouvert:1},[],'ouvert'])assert.deepEqual(M.lireLecture(d),{ouvert:false});
  assert.equal(M.lireEtat({}).ouvert,false);
  assert.equal(M.lireEtat({ouvert:true}).ouvert,true);
  assert.equal(M.vueChapitre(M.lireLecture(null)).etat,'ferme');
  assert.equal(M.vueChapitre(M.lireLecture({ouvert:true,ferme:true})).etat,'spot_ferme');
});

test('pas de moyenne sous 5 retours',()=>{
  assert.equal(M.synthese({retours:4,note:4.4}).note,null);
  assert.equal(M.synthese({retours:5,note:4.44}).note,4.4);
  const c=M.chiffres(M.synthese({retours:3,note:4}),'surf');
  assert.ok(!c.some(x=>x.id==='note'));
});

test('bandeau « Au-dessus de tes repères » : jamais fermable, ordre de prudence',()=>{
  const p=M.prudence({fitKind:'above',gaugeN:3,userLevel:'debutant'});
  assert.equal(p.bandeau.fermable,false);assert.equal(p.inverse,true);assert.equal(p.niveauRessenti,'debutant');
  assert.equal(M.prudence({fitKind:'stretch',gaugeN:2,userLevel:'intermediaire'}).bandeau.fermable,false);
  assert.equal(M.prudence({fitKind:'fit',gaugeN:1,userLevel:'expert'}).bandeau,null);
  assert.equal(M.prudence({fitKind:'fit',gaugeN:3,userLevel:'debutant'}).inverse,true);
  const v=M.vueChapitre(lecture({retours:6,note:4,alertes:[{id:'baine',n:2}]}),{fitKind:'above',gaugeN:4,userLevel:'debutant'});
  assert.equal(v.etat,'plein');assert.deepEqual(v.blocs.slice(0,2),['alertes','ressenti']);
  const n=M.vueChapitre(lecture({retours:6,note:4}),{fitKind:'fit',gaugeN:1,userLevel:'expert'});
  assert.equal(n.blocs[0],'chiffres');
});

test('un retour n ajoute que de la prudence : aucun champ de niveau, de jauge ou de verdict',()=>{
  const v=M.vueChapitre(lecture({retours:6,note:5}),{fitKind:'above',gaugeN:4,userLevel:'debutant'});
  for(const k of ['niveau','jauge','verdict','danger','fit'])assert.ok(!(k in v),k);
  assert.equal(v.bandeau.danger,4);
});

test('écran jamais vide : état « vide » quand aucun retour',()=>{
  const v=M.vueChapitre(lecture({retours:0},[]),{});
  assert.equal(v.etat,'vide');
  for(const l of M.LANGS)assert.ok(M.t(l,'vide').length>3);
  assert.equal(M.t('fr','vide'),'Sois le premier à raconter');
  assert.equal(M.carte24h(lecture({retours:2})),null);
  assert.equal(M.carte24h(lecture({retours:2,jour:{n:3,taille:'tete'}})).n,3);
});

test('retour public validé champ par champ, photos seulement validées',()=>{
  assert.equal(M.retourPublic(retour({id:'x'})),null);
  assert.equal(M.retourPublic(retour({auteur:{h:'zz',niveau:'expert'}})),null);
  const r=M.retourPublic(retour({photos:[{url:'/api/v1/retours/photo?id=p_'+'b'.repeat(16)},{url:'https://exemple.com/a.jpg'},{url:'/api/v1/retours/photo?id=../x'}]}));
  assert.equal(r.photos.length,1);
  assert.equal(M.retourPublic(retour({auteur:{h:H,pseudo:'<b>',niveau:'expert',fondateur:true}})).auteur.fondateur,false);
});

test('masques et filtre de niveau',()=>{
  const a=M.retourPublic(retour()),b=M.retourPublic(retour({id:'r_'+'c'.repeat(16),auteur:{h:'f'.repeat(20),niveau:'debutant'}}));
  assert.deepEqual(M.sansMasques([a,b],[H]).map(r=>r.id),[b.id]);
  assert.deepEqual(M.parNiveau([a,b],'debutant').map(r=>r.id),[b.id]);
  assert.equal(M.parNiveau([a,b],'tous').length,2);
  assert.equal(M.filtreDefaut('expert'),'expert');assert.equal(M.filtreDefaut(null),'tous');
  assert.equal(M.ajouterPage([a],[a,b]).length,2);
});

test('passeport et profil : âge exigé à la création, pseudo contrôlé',()=>{
  const p=M.lirePasseport({pseudo:'lea_x',activites:['surf','hack'],niveau:'expert',fondateur:true,membreDepuis:'2026-12',retours:3,spots:[{id:'hossegor',n:2},{id:'../x',n:1}]});
  assert.deepEqual(p.activites,['surf']);assert.equal(p.spots.length,1);assert.equal(p.fondateur,true);
  assert.equal(M.lirePasseport({pseudo:'a'}),null);
  assert.equal(M.corpsProfil({pseudo:'lea_x',cree:false}).erreur,'age_requis');
  assert.equal(M.corpsProfil({pseudo:'é é',cree:true}).erreur,'pseudo_format');
  const ok=M.corpsProfil({pseudo:'lea_x',cree:false,age:true,activites:['surf']});
  assert.equal(ok.ok,true);assert.equal(ok.corps.age15,true);
  assert.equal(M.corpsProfil({pseudo:'',cree:true}).corps.pseudo,null);
});

test('textes fr, en, es : mêmes clés, sans tiret long, point médian, flèche ni IA, ni mot rassurant',()=>{
  const fr=Object.keys(M.TEXTES.fr);
  for(const l of ['en','es'])for(const k of fr)assert.ok(k in M.TEXTES[l],l+' '+k);
  for(const l of M.LANGS)for(const [k,v] of Object.entries(M.TEXTES[l])){
    assert.ok(!/[—·→←]/.test(v),l+' '+k+' : '+v);
    assert.ok(!/\b(IA|AI)\b/.test(v)&&!/intelligen(ce|cia) artifici/i.test(v),l+' '+k);
    assert.ok(!/\b(sans danger|sûr pour|aucun risque|safe for|no risk|sin peligro|seguro para)\b/i.test(v),l+' '+k+' : '+v);
  }
  assert.equal(M.t('de','titre'),M.t('en','titre'));
});

test('branchement : index.html charge le module, jamais la démo ; fiche.css reste la dernière feuille',()=>{
  const html=lire('index.html');
  for(const f of ['spot-retours-model.js','spot-retours.js','spot-retours.css','ui-tribu.js','ui-tribu.css'])assert.ok(html.includes(f+'?v='),f);
  assert.ok(!html.includes('spot-retours-demo'));
  const js=lire('spot-retours.js');
  assert.match(js,/localhost|127\.0\.0\.1/);
  assert.match(js,/retours=demo|'demo'/);
  assert.match(lire('spot-retours.css'),/@creme-tokens/);
  assert.match(lire('tests/fixtures/spot-retours-demo.js'),/DÉMO LOCALE SEULEMENT/);
});

test('fiche : le chapitre s ajoute à l exécution sans toucher les six chapitres de base',()=>{
  const app=require('./src-extract.cjs').appSource(); /* lot 0a : la fiche vit dans fiche-app.js */
  assert.match(app,/function detailChapterSet\(cat,title,after\)/);
  assert.match(app,/\['meteo','infos','faune','securite','saisons','activites','previsions','preserver'\]\.indexOf\(cat\)>=0\)return/);
  assert.match(app,/\(window\.OceanSpotRetours\|\|window\.OceanCommunity\)\?\.mountSpot\(id\)/);
});

test('effacement des données : les anciennes et nouvelles clés partent',()=>{
  const p=lire('privacy.js');
  for(const k of ['ob_retours_cache_v1','ob_retours_ouvert_vue','ob_retours_demo','ob_community_session_v1','ob_community_name_v1'])assert.ok(p.includes(k),k);
  const js=lire('spot-retours.js');
  for(const k of ['oceanbuddy_retours_masques_v1','oceanbuddy_retours_mercis_v1'])assert.ok(js.includes(k),k);
});

test('OceanSpotRetours.lecture est exposée pour la story et ne lève jamais',()=>{
  const src=lire('spot-retours.js');
  assert.match(src,/async function lecture\(spot,niveau\)\{try\{return await lire\(spot,niveau\);\}catch\(_\)\{return \{ouvert:false\};\}\}/);
  assert.match(src,/window\.OceanSpotRetours=\{[^}]*\blecture,/);
});
