/* Contrat M3 (docs/interface/CONTRAT-MOTEUR.md) : façade window.OceanRecits (recits.js) et son modèle pur (recits-model.js). */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const M=require('../recits-model.js');
const {creer}=require('../recits.js');

const RACINE=path.join(__dirname,'..');
const RECIT={id:'r_8f2c41d09a7b4e6f',spot:'hossegor',date:'2026-11-24',moment:'matin',activite:'surf',niveau:'intermediaire',
  choix:{taille:'epaule'},note:4,ressenti:'cordes',points:[],alertes:[],signe:false,conseil:null};
const H='a1b2c3d4e5f6a7b8c9d0';
const PUBLIC={id:'r_8f2c41d09a7b4e6f',spot:'hossegor',auteur:{h:H,pseudo:null,niveau:'intermediaire',fondateur:false},date:'2026-11-24',
  moment:'matin',activite:'surf',choix:{taille:'epaule'},note:4,ressenti:'cordes',points:['vagues_propres'],alertes:['courant_fort'],conseil:null,photos:[],mercis:2};
const SRM=require('../spot-retours-model.js');
const lectureOuverte=(recents=[PUBLIC])=>SRM.lireLecture({spot:'hossegor',ouvert:true,synthese:{retours:recents.length},recents24h:[],recents,suite:null});

function memoire(){
  const d=new Map();
  return {d,getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>{d.set(k,String(v));},removeItem:k=>{d.delete(k);}};
}
/* Faux moteur : mêmes fonctions que OceanSpotRetours.moteur ; réponses données par le test. */
function fauxMoteur({ouvert=true,lie=true,reponses={},lecture=null}={}){
  const appels=[];
  return {appels,ouvert,
    etatServeur:async function(){return this.ouvert?{ouvert:true,photos:false,regles:'2026-12'}:{ouvert:false,photos:false};},
    appel:async(p,o={})=>{appels.push({p,o});const r=reponses[p];return typeof r==='function'?r(o):r||{status:0,data:null};},
    lire:async()=>lecture,compteLie:()=>lie,oublierLectures:()=>{appels.push({p:'oublier'});},
    cles:{masques:M.CLE_MASQUES,attente:M.CLE_ATTENTE,etat:'ob_retours_ouvert_vue'}};
}
function facade({moteur=fauxMoteur(),enLigne=true,stockage=memoire(),session=memoire(),now=Date.parse('2026-12-08T10:00:00Z'),compte=null}={}){
  const etat={enLigne,now,compte};
  const R=creer({modele:()=>M,moteur:()=>moteur,stockage:()=>stockage,session:()=>session,enLigne:()=>etat.enLigne,maintenant:()=>etat.now,compte:()=>etat.compte});
  return {R,moteur,stockage,session,etat};
}

/* ---------- modèle pur ---------- */
test('normaliser : le format de POST /retours, et champ_invalide sinon', ()=>{
  const n=M.normaliser(RECIT);
  assert.equal(n.ok,true);
  assert.deepEqual(Object.keys(n.recit),['id','spot','date','moment','activite','niveau','choix','note','ressenti','points','alertes','signe','conseil']);
  assert.deepEqual(M.normaliser({...RECIT,choix:{taille:null,vent:'leger'}}).recit.choix,{vent:'leger'});
  for(const [k,v] of [['id','x'],['spot','Hossegor!'],['date','2026-02-30'],['moment','nuit'],['activite','ski'],['niveau','pro'],['note',6],
    ['ressenti','facile'],['choix',{inconnu:'x'}],['points',['a','b']],['alertes',['courant_fort','courant_fort']],['signe','oui'],['conseil','ok']])
    assert.deepEqual(M.normaliser({...RECIT,[k]:v}),{ok:false,erreur:'champ_invalide',champ:k},k);
  for(const x of [null,undefined,42,'r',[],{}])assert.equal(M.normaliser(x).ok,false);
  assert.equal(M.normaliser({...RECIT,conseil:'  Le parking   du nord est gratuit avant 9 h. '}).recit.conseil,'Le parking du nord est gratuit avant 9 h.');
});

test('stock : lecture tolérante, remplacement par id, 200 récits au plus', ()=>{
  for(const x of [null,'{pas du json','[]',{},{recits:'x'},42])assert.deepEqual(M.lireStock(x),{v:1,recits:[],envois:{}});
  assert.equal(M.lireStock(JSON.stringify([RECIT,{id:'mauvais'}])).recits.length,1, 'forme du bouchon local : simple tableau');
  let s=M.garderDans(null,RECIT);
  s=M.garderDans(s,{...RECIT,note:2});
  assert.equal(s.recits.length,1);assert.equal(s.recits[0].note,2);
  for(let i=0;i<210;i++)s=M.garderDans(s,{...RECIT,id:'r_'+String(i).padStart(16,'0')});
  assert.equal(s.recits.length,200);
  assert.equal(M.garderDans(s,{id:'faux'}).recits.length,200);
});

test('file d\'envoi : 5 au plus, le plus ancien redevient privé', ()=>{
  let s=null;
  for(let i=0;i<7;i++){const id='r_'+String(i).padStart(16,'a');s=M.garderDans(s,{...RECIT,id});s=M.marquerEnvoi(s,id,{etat:'file',raison:'reseau'},1000+i);}
  const file=M.aEnvoyer(s);
  assert.equal(file.length,5);
  assert.equal(file[0].id,'r_'+String(2).padStart(16,'a'));
  assert.deepEqual(s.envois['r_'+String(0).padStart(16,'a')],{etat:'prive',raison:'file_pleine',le:1005});
  assert.deepEqual(M.marquerEnvoi(s,'r_inconnu0000000000',{etat:'file'},1),M.lireStock(s));
  assert.deepEqual(M.aEnvoyer(null),[]);
});

test('issueEnvoi : la forme de OceanSessionRetourModel', ()=>{
  assert.deepEqual(M.issueEnvoi(201,{id:'r_x',etat:'visible',conseil:'aucun'}),{etat:'envoye'});
  assert.deepEqual(M.issueEnvoi(0,null),{etat:'file',raison:'reseau'});
  assert.deepEqual(M.issueEnvoi(503,{error:'retours_fermes'}),{etat:'prive',raison:'retours_fermes'});
  assert.deepEqual(M.issueEnvoi(503,{error:'retours_pleins'}),{etat:'file',raison:'retours_pleins'});
  assert.deepEqual(M.issueEnvoi(409,{error:'deja_publie'}),{etat:'refuse',raison:'deja_publie'});
  assert.deepEqual(M.issueEnvoi(422,{error:'conseil_refuse',raison:'lien'}),{etat:'prive',raison:'conseil_refuse',detail:'lien'});
  assert.deepEqual(M.issueEnvoi('x',undefined),{etat:'file',raison:'reseau'});
});

test('vueListe : fermé par défaut, vide, plein ; jamais une liste vide présentée comme réelle', ()=>{
  for(const x of [null,undefined,{},{ouvert:'true'},{ouvert:1},SRM.lireLecture({ouvert:false})])assert.deepEqual(M.vueListe(x,[]),{etat:'ferme'});
  assert.deepEqual(M.vueListe(SRM.lireLecture({ouvert:true,ferme:true}),[]),{etat:'ferme',raison:'spot_ferme'});
  assert.deepEqual(M.vueListe(lectureOuverte([]),[]),{etat:'vide'});
  const v=M.vueListe(lectureOuverte(),[]);
  assert.equal(v.etat,'plein');assert.equal(v.recits.length,1);assert.equal(v.recits[0].auteur.h,H);
  assert.deepEqual(M.vueListe(lectureOuverte(),[H]),{etat:'vide'},'auteur masqué : rien de faux');
  assert.deepEqual(M.vueListe({ouvert:true,recents:[{id:'r_mauvais'}],recents24h:'x'},null),{etat:'vide'});
  const double=M.vueListe({ouvert:true,recents24h:[PUBLIC],recents:[PUBLIC]},[]);
  assert.equal(double.recits.length,1,'un récit des 24 h n\'apparaît pas deux fois');
});

test('signaler et masquer : motifs, cibles et réponses', ()=>{
  assert.deepEqual(M.MOTIFS,['danger','faux','insulte','perso','pub','autre']);
  assert.equal(M.corpsSignalement(RECIT.id,'spam'),null);
  assert.equal(M.corpsSignalement('x','danger'),null);
  assert.deepEqual(M.corpsSignalement(RECIT.id,'danger','  trop   près '),{retour:RECIT.id,motif:'danger',precision:'trop près'});
  assert.equal(M.corpsSignalement(RECIT.id,'autre','x'.repeat(400)).precision.length,300);
  assert.deepEqual(M.issueSignaler(202,{ok:true}),{ok:true});
  assert.deepEqual(M.issueSignaler(0),{ok:false,erreur:'reseau'});
  assert.deepEqual(M.issueSignaler(404,{error:'introuvable'}),{ok:false,erreur:'introuvable'});
  assert.deepEqual(M.cibleMasque(RECIT.id,{[RECIT.id]:H}),{id:RECIT.id,h:H});
  assert.deepEqual(M.cibleMasque(H),{id:null,h:H});
  assert.deepEqual(M.cibleMasque(PUBLIC),{id:PUBLIC.id,h:H});
  for(const x of [null,'',42,'r_court',{}])assert.equal(M.cibleMasque(x),null);
  assert.deepEqual(M.issueMasquer(200,{auteurs:[]}),{ok:true});
  assert.deepEqual(M.issueMasquer(404,{error:'introuvable'}),{ok:false,erreur:'introuvable'});
  assert.deepEqual(M.issueMasquer(0),{ok:true,enAttente:true});
  assert.equal(M.ajouterMasque(Array(600).fill(0).map((_,i)=>i.toString(16).padStart(20,'0')),H).length,500);
});

test('etatDepuis : la réponse la plus récente, fermé sans rien de lisible', ()=>{
  assert.deepEqual(M.etatDepuis(null,1),{etat:'ferme',perime:true,t:0});
  assert.equal(M.etatDepuis(['{pas json',{t:5,v:{ouvert:'true'}}],10).etat,'ferme');
  const l=M.etatDepuis([{t:100,v:{ouvert:true}},JSON.stringify({t:50,v:{ouvert:false}})],200);
  assert.equal(l.etat,'ouvert');assert.equal(l.perime,false);
  assert.equal(M.etatDepuis([{t:100,v:{ouvert:true}},{t:150,v:{ouvert:false}}],200).etat,'ferme');
  assert.equal(M.etatDepuis([{t:100,v:{ouvert:true}}],100+M.FRAIS_MS).perime,true);
});

/* ---------- façade ---------- */
test('etat() : fermé tant que rien n\'est lu, puis la dernière réponse', async ()=>{
  const {R}=facade();
  assert.equal(R.etat(),'ferme');
  assert.equal(await R.actualiser(),'ouvert');
  assert.equal(R.etat(),'ouvert');
  const sans=creer({});
  assert.equal(sans.etat(),'ferme');
  const ferme=facade({moteur:fauxMoteur({ouvert:false})});
  assert.equal(await ferme.R.actualiser(),'ferme');assert.equal(ferme.R.etat(),'ferme');
  const session=memoire();session.setItem('ob_retours_ouvert_vue',JSON.stringify({t:Date.parse('2026-12-08T09:59:00Z'),v:{ouvert:true}}));
  assert.equal(facade({session,moteur:null}).R.etat(),'ouvert','réponse gardée par spot-retours.js');
});

test('garder() : privé, même hors ligne et fermé ; champ_invalide ; stockage', ()=>{
  const {R,stockage}=facade({moteur:null,enLigne:false});
  assert.deepEqual(R.garder(RECIT),{ok:true,id:RECIT.id});
  assert.equal(JSON.parse(stockage.getItem('ob_recits_v1')).recits[0].id,RECIT.id);
  assert.deepEqual(R.garder({...RECIT,note:9}),{ok:false,erreur:'champ_invalide'});
  assert.deepEqual(R.garder(null),{ok:false,erreur:'champ_invalide'});
  const plein={getItem:()=>null,setItem:()=>{throw new Error('QuotaExceeded');}};
  assert.deepEqual(facade({stockage:plein}).R.garder(RECIT),{ok:false,erreur:'stockage'});
});

test('envoyer() : fermé → privé ; hors ligne → file ; envoyé ; refus du serveur', async ()=>{
  const ferme=facade({moteur:fauxMoteur({ouvert:false})});
  assert.deepEqual(await ferme.R.envoyer(RECIT),{etat:'prive',raison:'retours_fermes'});
  assert.equal(ferme.moteur.appels.length,0,'rien ne part quand c\'est fermé');
  assert.equal(ferme.R.gardes()[0].id,RECIT.id,'le récit reste gardé');

  const reponses={};
  const f=facade({moteur:fauxMoteur({reponses})});await f.R.actualiser();f.etat.enLigne=false;
  assert.deepEqual(await f.R.envoyer(RECIT),{etat:'file',raison:'reseau'});
  assert.equal(f.R.gardes()[0].envoi.etat,'file');
  assert.equal(f.moteur.appels.length,0,'rien ne part hors ligne');
  f.etat.enLigne=true;
  reponses['/retours']={status:201,data:{id:RECIT.id,etat:'visible',conseil:'aucun'}};
  assert.equal(await f.R.vider(),1,'la file se vide au retour du réseau');
  assert.equal(f.R.gardes()[0].envoi.etat,'envoye');
  const post=f.moteur.appels.find(a=>a.p==='/retours');
  assert.equal(post.o.method,'POST');assert.equal(post.o.body.id,RECIT.id);assert.equal(post.o.body.regles,'2026-12');

  const ok=facade({moteur:fauxMoteur({reponses})});
  assert.deepEqual(await ok.R.envoyer(RECIT),{etat:'envoye'});
  assert.ok(ok.moteur.appels.some(a=>a.p==='oublier'),'la lecture du spot sera relue');

  const deja=facade({moteur:fauxMoteur({reponses:{'/retours':{status:409,data:{error:'deja_publie'}}}})});
  assert.deepEqual(await deja.R.envoyer(RECIT),{etat:'refuse',raison:'deja_publie'});
  const compte=facade({moteur:fauxMoteur({reponses:{'/retours':{status:401,data:{error:'non_connecte'}}}})});
  assert.deepEqual(await compte.R.envoyer(RECIT),{etat:'prive',raison:'compte'});
  const panne=facade({moteur:fauxMoteur()});
  assert.deepEqual(await panne.R.envoyer(RECIT),{etat:'file',raison:'reseau'});
  assert.deepEqual(await panne.R.envoyer({...RECIT,activite:'ski'}),{etat:'refuse',raison:'champ_invalide'});
  const casse=facade({moteur:{...fauxMoteur(),appel:()=>{throw new Error('x');}}});
  assert.deepEqual(await casse.R.envoyer(RECIT),{etat:'file',raison:'reseau'});
  assert.deepEqual(await creer({}).envoyer(RECIT),{etat:'prive',raison:'retours_fermes'});
});

test('liste() : ferme, vide, plein ; jamais d\'exception', async ()=>{
  assert.deepEqual(await facade({moteur:fauxMoteur({ouvert:false,lecture:lectureOuverte()})}).R.liste('hossegor'),{etat:'ferme'});
  assert.deepEqual(await facade({moteur:fauxMoteur({lecture:lectureOuverte([])})}).R.liste('hossegor'),{etat:'vide'});
  assert.deepEqual(await facade({moteur:fauxMoteur({lecture:{ouvert:false}})}).R.liste('hossegor'),{etat:'ferme'});
  assert.deepEqual(await facade({moteur:fauxMoteur({lecture:lectureOuverte()})}).R.liste(null),{etat:'ferme'});
  const v=await facade({moteur:fauxMoteur({lecture:lectureOuverte()})}).R.liste('hossegor');
  assert.equal(v.etat,'plein');assert.equal(v.recits[0].id,PUBLIC.id);
  const casse=facade({moteur:{...fauxMoteur(),lire:()=>{throw new Error('x');}}});
  assert.deepEqual(await casse.R.liste('hossegor'),{etat:'ferme'});
  assert.deepEqual(await creer({}).liste('hossegor'),{etat:'ferme'});
});

test('signaler() : motif hors liste, fermé, envoyé', async ()=>{
  const reponses={'/retours/signaler':{status:202,data:{ok:true}}};
  const f=facade({moteur:fauxMoteur({reponses})});
  assert.deepEqual(await f.R.signaler(PUBLIC.id,'spam'),{ok:false,erreur:'champ_invalide'});
  assert.deepEqual(await f.R.signaler(PUBLIC.id,'danger','Courant très fort'),{ok:true});
  assert.deepEqual(f.moteur.appels.at(-1).o.body,{retour:PUBLIC.id,motif:'danger',precision:'Courant très fort'});
  assert.deepEqual(await facade({moteur:fauxMoteur({ouvert:false,reponses})}).R.signaler(PUBLIC.id,'faux'),{ok:false,erreur:'retours_fermes'});
  assert.deepEqual(await facade({moteur:fauxMoteur({reponses:{'/retours/signaler':{status:404,data:{error:'introuvable'}}}})}).R.signaler(PUBLIC.id,'pub'),{ok:false,erreur:'introuvable'});
});

test('masquer() : tout de suite sur l\'appareil, puis au serveur ou à la connexion', async ()=>{
  const reponses={'/blocages':{status:200,data:{auteurs:['k']}}};
  const f=facade({moteur:fauxMoteur({reponses,lecture:lectureOuverte()})});
  await f.R.liste('hossegor');
  assert.deepEqual(await f.R.masquer(PUBLIC.id),{ok:true});
  assert.deepEqual(JSON.parse(f.stockage.getItem(M.CLE_MASQUES)),[H],'empreinte retrouvée depuis la liste lue');
  assert.deepEqual(f.moteur.appels.find(a=>a.p==='/blocages').o.body,{retour:PUBLIC.id,masque:true});
  assert.deepEqual(await f.R.liste('hossegor'),{etat:'vide'},'le récit masqué disparaît tout de suite');

  const sansCompte=facade({moteur:fauxMoteur({lie:false,reponses})});
  assert.deepEqual(await sansCompte.R.masquer(PUBLIC),{ok:true,enAttente:true});
  assert.deepEqual(JSON.parse(sansCompte.stockage.getItem(M.CLE_ATTENTE)),[PUBLIC.id],'envoyé par spot-retours.js à la connexion');
  assert.equal(sansCompte.moteur.appels.some(a=>a.p==='/blocages'),false);

  const absent=facade({moteur:fauxMoteur({reponses:{'/blocages':{status:404,data:{error:'introuvable'}}}})});
  assert.deepEqual(await absent.R.masquer(PUBLIC.id),{ok:false,erreur:'introuvable'});
  assert.deepEqual(await absent.R.masquer('n importe quoi'),{ok:false,erreur:'champ_invalide'});
  assert.deepEqual(await facade({moteur:fauxMoteur({ouvert:false})}).R.masquer(PUBLIC.id),{ok:false,erreur:'retours_fermes'});
  const seul=facade({moteur:fauxMoteur({reponses})});
  assert.deepEqual(await seul.R.masquer(H),{ok:true});
  assert.equal(seul.moteur.appels.length,0,'une empreinte seule reste sur l\'appareil');
});

/* ---------- dans la page ---------- */
test('recits.js pose window.OceanRecits (figée) sans réseau au chargement', ()=>{
  let fetches=0;const ecoutes=[];
  const win={localStorage:memoire(),sessionStorage:memoire(),navigator:{onLine:true},fetch:()=>{fetches++;},
    addEventListener:(t)=>{ecoutes.push(t);}};
  win.globalThis=win;
  const ctx=vm.createContext(win);
  for(const f of ['session-retour-model.js','spot-retours-model.js','recits-model.js','recits.js'])
    vm.runInContext(fs.readFileSync(path.join(RACINE,f),'utf8'),ctx,{filename:f});
  const R=win.OceanRecits;
  assert.ok(R&&Object.isFrozen(R));
  for(const k of ['etat','garder','envoyer','liste','signaler','masquer'])assert.equal(typeof R[k],'function',k);
  assert.equal(R.etat(),'ferme','sans spot-retours.js : fermé');
  assert.equal(JSON.stringify(R.garder(RECIT)),JSON.stringify({ok:true,id:RECIT.id}));
  assert.equal(fetches,0);
  assert.deepEqual(ecoutes,['online','load'],'sans OBKit : inscription refaite une fois la page chargée');
});

test('spot-retours.js expose le moteur utilisé par la façade', ()=>{
  const src=fs.readFileSync(path.join(RACINE,'spot-retours.js'),'utf8');
  assert.match(src,/const moteur=Object\.freeze\(\{appel,etatServeur,compteLie,serveurPossible,lire,auteurDe,oublierLectures:/);
  assert.match(src,/window\.OceanSpotRetours=\{mountSpot,ouvrirPasseport,ouvrirMonProfil,demonter,lecture,moteur,/);
  assert.match(src,/MASQUES_KEY='oceanbuddy_retours_masques_v1',ATTENTE_KEY='oceanbuddy_retours_masques_attente_v1'/);
});

test('aucun texte visible ni mot « IA » dans la façade', ()=>{
  for(const f of ['recits.js','recits-model.js']){
    const src=fs.readFileSync(path.join(RACINE,f),'utf8');
    assert.doesNotMatch(src,/innerHTML|document\.|toast|\bIA\b/,f);
  }
});

/* ---------- relecture adverse du 8 déc. : défauts corrigés ---------- */
test('« Effacer toutes mes données » et l\'effacement après suppression du compte retirent ob_recits_v1', ()=>{
  assert.equal(M.CLE,'ob_recits_v1');
  /* privacy.js : la liste des clés ob_ effacées, exécutée sur un faux stockage. */
  const priv=fs.readFileSync(path.join(RACINE,'privacy.js'),'utf8');
  const liste=priv.match(/\[('ob_community_session_v1'[^\]]*)\]\.includes\(key\)/);
  assert.ok(liste,'liste des clés ob_ de privacy.js');
  assert.ok(eval('['+liste[1]+']').includes('ob_recits_v1'));
  const sync=fs.readFileSync(path.join(RACINE,'account-sync.js'),'utf8');
  const liste2=sync.match(/k\.startsWith\('oceanbuddy_'\)\|\|\[([^\]]*)\]\.includes\(k\)/);
  assert.ok(liste2,'liste des clés de account-sync.js');
  assert.ok(eval('['+liste2[1]+']').includes('ob_recits_v1'));
});

test('file d\'envoi liée au compte : un récit mis en file par A ne part jamais sous le compte de B', async ()=>{
  const reponses={'/retours':{status:201,data:{id:RECIT.id,etat:'visible',conseil:'aucun'}}};
  const f=facade({moteur:fauxMoteur({reponses}),compte:'sidcompteA0001'});
  await f.R.actualiser();f.etat.enLigne=false;
  assert.deepEqual(await f.R.envoyer(RECIT),{etat:'file',raison:'reseau'});
  assert.equal(f.R.gardes()[0].envoi.compte,'sidcompteA0001','la file retient le compte');
  /* A se déconnecte, B se connecte (nouvelle marque), le réseau revient. */
  f.etat.compte='sidcompteB0002';f.etat.enLigne=true;
  assert.equal(await f.R.vider(),0);
  assert.equal(f.moteur.appels.some(a=>a.p==='/retours'),false,'rien n\'est publié sous le compte de B');
  assert.deepEqual(f.R.gardes()[0].envoi,{etat:'prive',raison:'compte_change',le:f.etat.now},'le récit reste gardé, privé');
  assert.equal(f.R.gardes()[0].id,RECIT.id);
  /* Sans compte au moment de la file, puis un compte : même règle. */
  const g=facade({moteur:fauxMoteur({reponses})});
  await g.R.actualiser();g.etat.enLigne=false;await g.R.envoyer(RECIT);
  g.etat.compte='sidcompteB0002';g.etat.enLigne=true;
  assert.equal(await g.R.vider(),0);assert.equal(g.moteur.appels.some(a=>a.p==='/retours'),false);
  /* Même compte : la file part. */
  const h=facade({moteur:fauxMoteur({reponses}),compte:'sidcompteA0001'});
  await h.R.actualiser();h.etat.enLigne=false;await h.R.envoyer(RECIT);h.etat.enLigne=true;
  assert.equal(await h.R.vider(),1);assert.equal(h.R.gardes()[0].envoi.etat,'envoye');
  /* Modèle : marque invalide = sans compte ; isolerFile ne touche que la file des autres comptes. */
  let s=M.garderDans(null,RECIT);s=M.marquerEnvoi(s,RECIT.id,{etat:'file',raison:'reseau'},5,'<script>');
  assert.equal(s.envois[RECIT.id].compte,null);
  assert.deepEqual(M.aEnvoyer(s,null).map(r=>r.id),[RECIT.id]);
  assert.deepEqual(M.aEnvoyer(s,'sidcompteA0001'),[]);
  assert.deepEqual(M.isolerFile(s,null,9),M.lireStock(s));
  assert.equal(M.isolerFile(s,'sidcompteA0001',9).envois[RECIT.id].raison,'compte_change');
});

test('account-sync.js : une marque de session neuve à chaque connexion, effacée à la déconnexion', ()=>{
  const src=fs.readFileSync(path.join(RACINE,'account-sync.js'),'utf8');
  assert.match(src,/patch\(\{linked:true,sid:newSid\(\)\}\);await afterLogin\(\);/,'connexion par code');
  assert.match(src,/api\('\/me'\)\.then\(r=>\{me=r;patch\(\{linked:true,sid:newSid\(\)\}\);/,'connexion par lien');
  assert.match(src,/if\(load\(\)\.linked&&typeof load\(\)\.sid!=='string'\)patch\(\{sid:newSid\(\)\}\);/,'compte déjà connecté');
  /* Déconnexion, oubli, suppression : l'état repart de freshState, sans marque. */
  assert.equal(src.match(/save\(\{\.\.\.M\.freshState\(\),invite:load\(\)\.invite,linked:false\}\)/g).length,3);
  assert.equal('sid' in require('../account-sync-model.js').freshState(),false);
  const rec=fs.readFileSync(path.join(RACINE,'recits.js'),'utf8');
  assert.match(rec,/s&&s\.linked===true&&typeof s\.sid==='string'\?s\.sid:null/);
});

test('masquer(r_…) masque tout de suite un récit lu par la fiche ou la story (lectures de spot-retours.js)', async ()=>{
  const reponses={'/blocages':{status:200,data:{auteurs:['k']}}};
  const mo={...fauxMoteur({lie:false,reponses}),auteurDe:id=>id===PUBLIC.id?H:null};
  const f=facade({moteur:mo});
  assert.deepEqual(await f.R.masquer(PUBLIC.id),{ok:true,enAttente:true});
  assert.deepEqual(JSON.parse(f.stockage.getItem(M.CLE_MASQUES)),[H],'empreinte posée sans passer par liste()');
  /* Dans spot-retours.js : auteurDe lit les lectures en mémoire puis le cache hors ligne. */
  const src=fs.readFileSync(path.join(RACINE,'spot-retours.js'),'utf8');
  const corps=src.slice(src.indexOf('function auteurDe(id){'),src.indexOf('const moteur=Object.freeze'));
  const auteurDe=new Function('M','lectures','readJSON','CACHE_KEY',corps+'\nreturn auteurDe;');
  const lect=new Map([['hossegor|tous|',{t:1,v:lectureOuverte()}]]);
  assert.equal(auteurDe(SRM,lect,()=>({}),'c')(PUBLIC.id),H);
  assert.equal(auteurDe(SRM,new Map(),()=>({'hossegor|tous|':{t:1,v:{spot:'hossegor',ouvert:true,synthese:{retours:1},recents24h:[],recents:[PUBLIC],suite:null}}}),'c')(PUBLIC.id),H);
  assert.equal(auteurDe(SRM,lect,()=>({}),'c')('r_0000000000000000'),null);
  assert.equal(auteurDe(SRM,lect,()=>({}),'c')('pas un id'),null);
});

test('recits.js s\'inscrit auprès de OBKit.envois, même chargé avant lui', ()=>{
  const ecoutes={};const traites=[];
  const win={localStorage:memoire(),sessionStorage:memoire(),navigator:{onLine:true},addEventListener:(t,f)=>{ecoutes[t]=f;}};
  win.globalThis=win;
  const ctx=vm.createContext(win);
  for(const f of ['session-retour-model.js','spot-retours-model.js','recits-model.js','recits.js'])
    vm.runInContext(fs.readFileSync(path.join(RACINE,f),'utf8'),ctx,{filename:f});
  win.OBKit={envois:{traiter:(type,fn)=>traites.push([type,typeof fn])}};
  ecoutes.load();ecoutes.load();
  assert.deepEqual(traites,[['recit','function']],'une seule inscription');
});

test('index.html charge la façade après ses dépendances', ()=>{
  const html=fs.readFileSync(path.join(RACINE,'index.html'),'utf8');
  const pos=f=>html.search(new RegExp('<script src="'+f.replace('.','\\.')+'\\?v=[0-9a-f]{12}"></script>'));
  for(const f of ['spot-retours-model.js','session-retour-model.js','spot-retours.js','recits-model.js','recits.js'])assert.ok(pos(f)>0,f);
  assert.ok(pos('recits-model.js')>pos('spot-retours.js')&&pos('recits.js')>pos('recits-model.js'));
});

test('ocean:retour-envoye : un seul salut par geste (gardé, file, envoyé, privé), aucun sur refus', async ()=>{
  const vus=[];
  const mk=o=>{const f=facade(o);const R=creer({modele:()=>M,moteur:()=>f.moteur,stockage:()=>f.stockage,session:()=>f.session,enLigne:()=>f.etat.enLigne,maintenant:()=>f.etat.now,compte:()=>f.etat.compte,annoncer:e=>vus.push(e)});return {...f,R};};
  const a=mk();assert.equal(a.R.garder(RECIT).ok,true);assert.deepEqual(vus,['garde']);
  vus.length=0;assert.equal(a.R.garder({}).ok,false);assert.deepEqual(vus,[],'rien si le récit est refusé');
  const ferme=mk({moteur:fauxMoteur({ouvert:false})});await ferme.R.envoyer(RECIT);assert.deepEqual(vus,['prive'],'gardé privé : un salut, pas deux');
  vus.length=0;const f=mk({moteur:fauxMoteur({reponses:{'/retours':{status:201,data:{id:RECIT.id,etat:'visible',conseil:'aucun'}}}})});await f.R.actualiser();
  f.etat.enLigne=false;await f.R.envoyer(RECIT);assert.deepEqual(vus,['file']);
  vus.length=0;f.etat.enLigne=true;await f.R.envoyer(RECIT);assert.deepEqual(vus,['envoye']);
  vus.length=0;await f.R.envoyer({});assert.deepEqual(vus,[]);
  assert.doesNotThrow(()=>creer({modele:()=>M,stockage:()=>memoire(),annoncer:()=>{throw Error('x');}}).garder(RECIT));
});

test('effacement : chaque clé ob_ / ob. gardée en localStorage est effacée, et le cache d\'images ob-gardes-v1 aussi', ()=>{
  const lire=f=>fs.readFileSync(path.join(RACINE,f),'utf8');
  const priv=lire('privacy.js'),sync=lire('account-sync.js');
  const lp=eval('['+priv.match(/\[('ob_community_session_v1'[^\]]*)\]\.includes\(key\)/)[1]+']');
  const ls=eval('['+sync.match(/k\.startsWith\('oceanbuddy_'\)\|\|\[([^\]]*)\]\.includes\(k\)/)[1]+']');
  /* Clés de travail ou de session, jamais des données de l'utilisateur en localStorage. */
  const HORS=new Set(['ob_account_after','ob_account_dev','ob_state','ob_retours_ouvert','ob_retours_ouvert_vue','ob_retours_essai','ob_retours_demo','ob_avis_essai','ob_tribu_rubrique','ob_rt','ob_at']);
  const cles=new Set();
  for(const f of fs.readdirSync(RACINE).filter(f=>f.endsWith('.js')))for(const m of lire(f).matchAll(/['"](ob_[a-z0-9_]+|ob\.[a-z0-9_.]+v\d+)['"]/g))if(!HORS.has(m[1]))cles.add(m[1]);
  for(const k of cles)assert.ok(lp.includes(k)||priv.includes("key==='"+k+"'"),k+' absente de « Effacer toutes mes données » (privacy.js)');
  for(const k of ['ob_recits_v1','ob_envois_v1','ob_images_cache_v1','ob.plan.v1'])assert.ok(ls.includes(k),k+' absente de l\'effacement après suppression du compte');
  assert.match(priv,/caches\?\.delete\('ob-gardes-v1'\)/);assert.match(sync,/caches\?\.delete\('ob-gardes-v1'\)/);
});
