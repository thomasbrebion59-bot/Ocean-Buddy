'use strict';
// Contenu des gens, lot (a) côté app (server/ob-api/GENS-CONTRAT.md § 2, § 3.1) : la fiche et ses feuilles (contrib.js)
// exécutées pour de bon dans tests/mini-dom.cjs, avec un faux serveur. Les membres et textes ci-dessous n'existent que
// dans ce test.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {creerDocument,Event:Ev,CustomEvent:CEv}=require('./mini-dom.cjs');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const tick=async(n=12)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};

const C1='c_0123456789abcdef',C2='c_fedcba9876543210';
const APPORT={id:C1,type:'commentaire',rubrique:null,nature:null,origine:null,texte:'Très beau spot au lever du jour, peu de monde.',
  auteur:{h:'0f1e2d3c4b5a69788796',pseudo:null,verifie:false},date:'2026-12-13',verifieLe:'2026-12-14',monMerci:false,mien:false};
const LISTE={spot:'hossegor',ouvert:true,total:{info:0,commentaire:1},apports:[APPORT],suite:null};
const PROFIL={pseudo:'Lea_surf',activites:[],niveau:null,fondateur:false,regles:'2027-01',restreint:false};
/* GET /profil/moi du serveur du lot (a) : règles 2027-01, seuils, réponse d'âge. */
const moi=(d={})=>({ouvert:true,profil:PROFIL,regles:'2027-01',aJour:true,ageMin:15,ageRelation:18,age18:true,majeur:true,relationSuspendue:false,...d});

function monde({routes={},lang=null}={}){
  const appels=[],corps=[],toasts=[];
  const enAttente=[];const minuteur=(f,ms,...a)=>ms>=50?(enAttente.push(()=>f(...a)),0):setTimeout(f,ms,...a);
  const document=creerDocument();document.body.classList.add('reduce-motion');
  const store=init=>{const m=new Map(Object.entries(init));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const ctx={document,location:{protocol:'https:',hostname:'oceanbuddy.app',search:''},sessionStorage:store({}),localStorage:store({oceanbuddy_sync_v1:JSON.stringify({linked:true})}),
    console,URL,Intl,Promise,setTimeout:minuteur,clearTimeout,crypto:require('node:crypto').webcrypto,encodeURIComponent,Event:Ev,CustomEvent:CEv,navigator:{},
    requestAnimationFrame:f=>setTimeout(f,0),addEventListener(){},toast:m=>toasts.push(m),SPOTS:[{id:'hossegor',name:'Hossegor — La Gravière'}],
    OceanAccount:{state:()=>({linked:true}),open(){}},
    fetch:async(url,o)=>{const k=(o&&o.method||'GET')+' '+url;appels.push(k);const b=o&&o.body?JSON.parse(o.body):null;if(b)corps.push([k,b]);
      const f=routes[k];const [status,data]=f?f(b):[404,{error:'not_found'}];return {status,json:async()=>data};}};
  if(lang)ctx.OB_I18N={lang};
  ctx.window=ctx;ctx.globalThis=ctx;
  vm.createContext(ctx);
  for(const f of ['community-model.js','apports-model.js','profil-model.js','contrib.js'])vm.runInContext(read(f),ctx);
  const $=s=>document.querySelector(s);
  return {ctx,document,$,appels,corps,toasts,envois:k=>corps.filter(([x])=>x===k).map(([,b])=>b)};
}
const ouvert=(extra={})=>({'GET /api/v1/apports/etat':()=>[200,{ouvert:true}],'GET /api/v1/apports?spot=hossegor':()=>[200,LISTE],
  'GET /api/v1/apports/miens':()=>[200,{ouvert:true,apports:[]}],...extra});
async function fiche(opts){
  const m=monde(opts);
  const box=m.document.createElement('section');box.setAttribute('id','spotFeedback');m.document.body.append(box);
  await m.ctx.OceanContrib.mountSpot('hossegor',box);await tick();
  return m;
}
/* « Contribuer » → « Laisser un commentaire » → le formulaire. */
async function formulaire(m){
  m.$('[data-ct-open]').click();await tick();
  if(m.$('[data-ct-pick=commentaire]'))m.$('[data-ct-pick=commentaire]').click();
  return m.$('.ct-form');
}

test('point 1 : POST /apports porte la langue de l’interface (fr, en, es), pour chaque envoi',async()=>{
  for(const lang of [null,'fr','en','es']){
    const m=await fiche({lang,routes:ouvert({'GET /api/v1/profil/moi':()=>[200,moi()],'POST /api/v1/apports':b=>[201,{id:b.id,etat:'attente',relecture:'normale'}]})});
    await formulaire(m);
    m.$('#ctTexte').value='Le parking du nord est gratuit avant 9 h.';
    m.$('.ct-form .avis-send').click();await tick();
    const [b]=m.envois('POST /api/v1/apports');
    assert.ok(b,'envoi parti ('+lang+')');
    assert.equal(b.langue,lang||'fr',String(lang));
    assert.deepEqual(Object.keys(b).sort(),['id','langue','signe','spot','texte','type']);
  }
});

test('point 4 : le bouton « Merci » n’affiche aucun nombre ; seul son état change',async()=>{
  /* Un serveur plus ancien renverrait encore un nombre : il ne s'affiche pas. */
  const liste={...LISTE,apports:[{...APPORT,mercis:12},{...APPORT,id:C2,texte:'Courant fort à marée descendante.',mercis:3,monMerci:true}],total:{info:0,commentaire:2}};
  const m=await fiche({routes:ouvert({'GET /api/v1/apports?spot=hossegor':()=>[200,liste],'POST /api/v1/apports/merci':b=>[200,{ok:true,merci:b.merci}]})});
  const boutons=()=>m.document.querySelectorAll('[data-ct-merci]');
  assert.equal(boutons().length,2);
  for(const b of boutons())assert.ok(!/\d/.test(b.textContent),'aucun chiffre : '+b.textContent);
  assert.ok(!/<b>\d+<\/b>/.test(m.$('#spotApports').innerHTML));
  assert.deepEqual(boutons().map(b=>b.getAttribute('aria-pressed')),['false','true']);
  boutons()[0].click();await tick();
  assert.deepEqual(m.envois('POST /api/v1/apports/merci'),[{apport:C1,merci:true}]);
  assert.deepEqual(boutons().map(b=>b.getAttribute('aria-pressed')),['true','true'],'réponse {ok, merci} sans nombre : le bouton suit');
  for(const b of boutons())assert.ok(!/\d/.test(b.textContent));
});

test('point 2 : la feuille du profil pose « As-tu 18 ans ou plus ? » (Oui / Non, rien d’avance) et envoie age18 avec regles 2027-01',async()=>{
  let profil=moi({profil:null,aJour:false,age18:null,majeur:false});
  const m=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,profil],
    'PUT /api/v1/profil/moi':b=>{profil=moi({age18:b.age18,majeur:b.age18});return [200,profil];}})});
  m.$('[data-ct-open]').click();await tick();
  assert.equal(m.$('#ctSheetT').textContent,'Ton profil public');
  const q=m.$('[data-ct-age18]');
  assert.equal(q.hidden,false);
  assert.equal(q.querySelector('legend').textContent,'As-tu 18 ans ou plus ?');
  const choix=q.querySelectorAll('[role=radio]');
  assert.deepEqual(choix.map(b=>[b.textContent,b.getAttribute('aria-checked')]),[['Oui','false'],['Non','false']],'aucune réponse choisie d’avance');
  /* Rien dans la feuille ne dit ce que la réponse ouvre. */
  assert.ok(!/signer|pseudo visible|tribu|réservé/i.test(q.textContent));
  /* Sans réponse : rien ne part, le message est sous la question. */
  m.$('[name=age15]').checked=true;m.$('[name=accord]').checked=true;
  m.$('.ct-profil .avis-send').click();await tick();
  assert.deepEqual(m.envois('PUT /api/v1/profil/moi'),[]);
  assert.equal(m.$('#ctAge18Err').textContent,'Réponds à cette question pour continuer.');assert.equal(m.$('#ctAge18Err').hidden,false);
  /* « Non » choisi : il part tel quel, avec la version des règles. */
  q.querySelector('[data-v=non]').click();
  assert.equal(m.$('#ctAge18Err').hidden,true);
  m.$('.ct-profil .avis-send').click();await tick();
  const [b]=m.envois('PUT /api/v1/profil/moi');
  assert.equal(b.age18,false);assert.equal(b.regles,'2027-01');assert.equal(b.age15,true,'15 ans pour publier : inchangé');
  /* Ensuite, signer est réservé : la case est éteinte, avec le libellé du contrat. */
  m.$('[data-ct-pick=commentaire]').click();
  const signe=m.$('.ct-form [name=signe]');
  assert.equal(signe.disabled,true);
  assert.equal(m.$('#ctSigneAide').textContent,'Réservé aux membres qui ont confirmé avoir 18 ans ou plus.');
  assert.ok(!/majeur|vérifiés/i.test(m.$('.ct-form').textContent));
});

test('point 2 : réponse « Non » déjà donnée : l’envoi part sans signature ; « Oui » : la case reste libre',async()=>{
  const m=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,moi({age18:false,majeur:false})],'POST /api/v1/apports':b=>[201,{id:b.id,etat:'attente'}]})});
  await formulaire(m);
  const signe=m.$('.ct-form [name=signe]');
  assert.equal(signe.disabled,true);signe.checked=true;
  m.$('#ctTexte').value='Le parking du nord est gratuit avant 9 h.';
  m.$('.ct-form .avis-send').click();await tick();
  assert.equal(m.envois('POST /api/v1/apports')[0].signe,false);
  const o=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,moi()],'POST /api/v1/apports':b=>[201,{id:b.id,etat:'attente'}]})});
  await formulaire(o);
  assert.equal(o.$('.ct-form [name=signe]').disabled,false);assert.equal(o.$('#ctSigneAide'),null);
  o.$('.ct-form [name=signe]').checked=true;o.$('#ctTexte').value='Le parking du nord est gratuit avant 9 h.';
  o.$('.ct-form .avis-send').click();await tick();
  assert.equal(o.envois('POST /api/v1/apports')[0].signe,true);
});

test('point 2 : signer sans avoir répondu : la question d’abord (feuille du profil), puis le formulaire revient avec le texte',async()=>{
  let profil=moi({age18:null,majeur:false});
  const m=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,profil],
    'PUT /api/v1/profil/moi':b=>{profil=moi({age18:b.age18});return [200,profil];},'POST /api/v1/apports':b=>[201,{id:b.id,etat:'attente'}]})});
  await formulaire(m);
  /* Profil à jour : pas de feuille avant d'écrire ; la case est libre tant qu'on ne signe pas. */
  assert.equal(m.$('.ct-form [name=signe]').disabled,false);
  m.$('.ct-form [name=signe]').checked=true;m.$('#ctTexte').value='Le parking du nord est gratuit avant 9 h.';
  m.$('.ct-form .avis-send').click();await tick();
  assert.deepEqual(m.envois('POST /api/v1/apports'),[],'rien ne part avant la réponse');
  assert.equal(m.$('#ctSheetT').textContent,'Ton profil public');
  assert.equal(m.$('.ct-intro').textContent,'Vérifie ton profil public avant de continuer.');
  assert.equal(m.$('[data-ct-age18]').hidden,false);
  m.$('[data-ct-age18] [data-v=oui]').click();m.$('[name=age15]').checked=true;m.$('[name=accord]').checked=true;
  m.$('.ct-profil .avis-send').click();await tick();
  assert.deepEqual(m.envois('PUT /api/v1/profil/moi').map(b=>[b.age18,b.regles]),[[true,'2027-01']]);
  /* Le formulaire revient avec le texte et la case ; l'envoi part signé. */
  assert.equal(m.$('#ctTexte').value,'Le parking du nord est gratuit avant 9 h.');
  assert.equal(m.$('.ct-form [name=signe]').checked,true);
  m.$('.ct-form .avis-send').click();await tick();
  const [b]=m.envois('POST /api/v1/apports');
  assert.equal(b.signe,true);assert.equal(b.langue,'fr');
});

test('point 3 : les nouveaux refus du serveur s’affichent en français simple, et le bouton du profil suit « age_requis »',async()=>{
  const cas=[[403,'compte_banni','Ce compte ne peut plus écrire sur Ocean Buddy. Écris-nous si tu penses que c’est une erreur.'],
    [403,'compte_ferme','Ce compte est fermé : il ne peut plus rien publier.'],[403,'type_ferme','Ce type d’ajout n’est pas encore ouvert.'],
    [400,'lieu_inconnu','Ce lieu n’est pas dans le catalogue.'],[400,'lien_requis','Coche la case « Je n’ai aucun lien avec cet établissement » pour envoyer.'],
    [403,'autopromotion','Tu ne peux ni recommander ni critiquer un établissement auquel tu es lié (ton travail, un proche, un paiement).'],
    [403,'age_requis','Réponds d’abord à la question sur ton âge, dans ton profil public.'],
    [403,'regles_requises','Les règles ont changé : relis-les et accepte-les pour continuer.']];
  for(const [s,code,message] of cas){
    const m=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,moi()],'POST /api/v1/apports':()=>[s,{error:code}]})});
    await formulaire(m);
    m.$('#ctTexte').value='Le parking du nord est gratuit avant 9 h.';
    m.$('.ct-form .avis-send').click();await tick();
    const box=m.$('.ct-form .avis-alert');
    assert.equal(box.hidden,false,code);assert.equal(box.querySelector('p').textContent,message,code);
    const bouton=box.querySelector('[data-ct-profil]');
    if(code==='age_requis'||code==='regles_requises')assert.equal(bouton&&bouton.textContent,'Mettre à jour mon profil',code);
    else assert.equal(bouton,null,code);
  }
});

test('point 2 : le serveur attend la réponse (403 age_requis) alors que la question était cachée : elle s’affiche',async()=>{
  let n=0;
  const m=await fiche({routes:ouvert({'GET /api/v1/profil/moi':()=>[200,moi({aJour:false,age18:true})],
    'PUT /api/v1/profil/moi':()=>(++n===1?[403,{error:'age_requis'}]:[200,moi({age18:true})])})});
  m.$('[data-ct-open]').click();await tick();
  assert.equal(m.$('[data-ct-age18]').hidden,true,'déjà répondu : jamais reposée');
  m.$('[name=age15]').checked=true;m.$('[name=accord]').checked=true;
  m.$('.ct-profil .avis-send').click();await tick();
  assert.equal(m.$('[data-ct-age18]').hidden,false);
  assert.equal(m.$('#ctAge18Err').textContent,'Réponds à cette question pour continuer.');
  m.$('[data-ct-age18] [data-v=oui]').click();
  m.$('.ct-profil .avis-send').click();await tick();
  assert.deepEqual(m.envois('PUT /api/v1/profil/moi').map(b=>b.age18),[undefined,true]);
});
