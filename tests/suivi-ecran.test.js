'use strict';
// « Tes contributions » dans Parle-nous (community.js), feuilles « Mes décisions » et « Mes signalements » (suivi.js),
// signalement « Contenu illégal » et gestes sans compte (contrib.js). Exécutés pour de bon dans tests/mini-dom.cjs, avec un
// faux serveur. Les membres et textes ci-dessous n'existent que dans ce test.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {creerDocument,Event:Ev,CustomEvent:CEv}=require('./mini-dom.cjs');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const code=f=>read(f).replace(/\/\*[\s\S]*?\*\//g,'');
const tick=async(n=12)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};

const LIEE=JSON.stringify({linked:true});
const M1='m_0123456789abcdef',M2='m_fedcba9876543210',S1='s_0123456789abcdef01234567',S2='s_89abcdef0123456789abcdef';
const C1='c_0123456789abcdef';
const EXPOSE={version:1,decision:{code:'refus',cible:'apport',texte:'Ton apport à la fiche n’est pas publié.',portee:'Seul ce texte est concerné ; ton compte ne change pas.'},
  faits:'Le texte cite <img src=x onerror=alert(1)> un code d’accès privé.',automatisation:{code:'aucune',texte:'Aucun outil automatique n’a pris ni préparé cette décision : Thomas l’a prise lui-même.'},
  regle:{code:'danger',motif:'danger',source:'regles',texte:'Ce qui est interdit : les conseils dangereux.',lien:'https://oceanbuddy.app/community-rules.html#interdit'},
  recours:{texte:'…',contact:'oceanbuddy.contact@gmail.com',delaiMois:6,juge:true,lien:'https://oceanbuddy.app/community-rules.html#recours'}};
const DECISIONS={decisions:[{id:M1,cible:{type:'apport',id:C1,spot:'hossegor'},decision:'refus',motif:'danger',automatique:'aucune',expose:EXPOSE,creeLe:'2026-12-14T09:00:00.000Z',lu:false},
  {id:M2,cible:{type:'apport',id:'c_1111111111111111',spot:'hossegor'},decision:'mise_en_retrait',motif:'signalements',automatique:'decision',expose:null,creeLe:'2026-12-12T09:00:00.000Z',lu:false}],nonLues:2};
const SIGNALEMENTS={signalements:[{id:S1,cible:{type:'apport',id:C1},motif:'illegal',recuLe:'2026-12-14T08:00:00.000Z',etat:'en_examen',texte:'Nous avons bien reçu ton signalement de ce contenu (apport à une fiche).',decision:null,decideLe:null,expose:null},
  {id:S2,cible:{type:'apport',id:'c_2222222222222222'},motif:'faux',recuLe:'2026-12-10T08:00:00.000Z',etat:'decide',texte:'…',decision:'retire',decideLe:'2026-12-11T08:00:00.000Z',
    expose:{...EXPOSE,decision:{code:'retire',texte:'Thomas a examiné ton signalement : le contenu signalé n’est plus visible.',portee:'La décision porte seulement sur ce contenu.'},faits:'Ton signalement a été examiné.'}}]};

/* contrib.js, proposer.js, suivi.js et community.js dans un DOM minimal. */
function monde({href='https://oceanbuddy.app/',routes={},stock={},compte=true,ecran='community'}={}){
  const u=new URL(href),appels=[],corps=[],toasts=[];let comptes=0;
  /* Minuteurs longs de l’écran (focus posé 60 ms après l’ouverture d’une feuille) : gardés ici et lancés par le test
     (tardifs()), jamais par l’horloge. Sur un Mac très chargé, celui de l’ouverture tombait au milieu du test et
     reprenait le focus au champ en erreur (échec vu le 14 déc. 2026 sous une charge de 90, vert trois fois seul). */
  const enAttente=[];const minuteur=(f,ms,...a)=>ms>=50?(enAttente.push(()=>f(...a)),0):setTimeout(f,ms,...a);
  const document=creerDocument();document.body.classList.add('reduce-motion');
  /* Écran affiché (app.js, go() : body.dataset.screen) ; « Parle-nous » ouvert par défaut. */
  if(ecran)document.body.dataset.screen=ecran;
  const host=document.createElement('div');host.setAttribute('id','communityContent');document.body.append(host);
  const store=init=>{const m=new Map(Object.entries(init));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const ctx={document,location:{protocol:u.protocol,hostname:u.hostname,search:u.search},sessionStorage:store({}),localStorage:store(stock),console,URL,Intl,Promise,setTimeout:minuteur,clearTimeout,
    crypto:require('node:crypto').webcrypto,encodeURIComponent,Event:Ev,CustomEvent:CEv,navigator:{},requestAnimationFrame:f=>setTimeout(f,0),addEventListener(){},
    toast:m=>toasts.push(m),SPOTS:[{id:'hossegor',name:'Hossegor — La Gravière'}],
    fetch:async(url,o)=>{const k=(o&&o.method||'GET')+' '+url;appels.push(k);const b=o&&o.body?JSON.parse(o.body):null;if(b)corps.push([k,b]);
      const f=routes[k];const [status,data]=f?f(b):[404,{error:'not_found'}];return {status,json:async()=>data};}};
  if(compte)ctx.OceanAccount={state:()=>({linked:compte===true}),open:()=>{comptes++;}};
  ctx.window=ctx;ctx.globalThis=ctx;
  vm.createContext(ctx);
  for(const f of ['community-model.js','apports-model.js','propositions-model.js','suivi-model.js','profil-model.js','contrib.js','proposer.js','suivi.js','community.js'])vm.runInContext(read(f),ctx);
  const $=s=>document.querySelector(s);
  return {ctx,C:ctx.OceanContrib,document,$,appels,corps,toasts,comptes:()=>comptes,tardifs:()=>{const l=enAttente.splice(0);l.forEach(f=>f());return l.length;}};
}
const ouvert=(extra={})=>({'GET /api/v1/apports/etat':()=>[200,{ouvert:true}],'GET /api/v1/propositions/etat':()=>[200,{ouvert:false}],...extra});
const ferme=(extra={})=>({'GET /api/v1/apports/etat':()=>[200,{ouvert:false}],'GET /api/v1/propositions/etat':()=>[200,{ouvert:false}],...extra});

test('Parle-nous, service fermé : aucun appel hors des questions d’état ; rien sans compte ni drapeau ; le drapeau suffit pour relire',async()=>{
  /* Hors du site : aucun appel du tout, aucun bloc. */
  const hors=monde({href:'https://ocean-buddy.pages.dev/',routes:ouvert({'GET /api/v1/decisions':()=>[200,DECISIONS]}),stock:{oceanbuddy_sync_v1:LIEE,ob_apports_miens:'1'}});
  await tick();assert.deepEqual(hors.appels,[]);assert.equal(hors.$('[data-pn-contrib]').hidden,true);
  /* Fermé, connecté, sans drapeau : seulement les questions d’état, une fois chacune, même après un nouvel affichage. */
  const a=monde({routes:ferme(),stock:{oceanbuddy_sync_v1:LIEE}});
  await tick();a.ctx.OceanCommunity.render();await tick();
  assert.deepEqual(a.appels.sort(),['GET /api/v1/apports/etat','GET /api/v1/propositions/etat']);
  assert.equal(a.$('[data-pn-decisions]'),null);assert.equal(a.$('[data-pn-contrib]').hidden,true,'bloc caché sans ligne');
  /* Fermé, drapeau « j’ai contribué », pas connecté : rien, et aucune question de plus que l’état des propositions. */
  const b=monde({routes:ferme(),stock:{ob_apports_miens:'1'},compte:'non'});
  await tick();
  assert.equal(b.$('[data-pn-decisions]'),null);assert.deepEqual(b.appels,['GET /api/v1/propositions/etat']);
  /* Fermé, connecté, drapeau : les deux lignes, sans compteur (service fermé), sans appel aux listes. */
  for(const k of ['ob_apports_miens','ob_propositions_miennes','ob_signalements_miens']){
    const c=monde({routes:ferme({'GET /api/v1/decisions':()=>[200,DECISIONS]}),stock:{oceanbuddy_sync_v1:LIEE,[k]:'1'}});
    await tick();
    assert.ok(c.$('[data-pn-decisions]')&&c.$('[data-pn-signalements]'),k);
    assert.equal(c.$('[data-pn-contrib]').hidden,false);
    assert.equal(c.$('.pn-badge'),null);
    assert.ok(!c.appels.some(x=>/decisions|signalements/.test(x)),'aucun appel avant le toucher : '+c.appels.join(', '));
    assert.equal(c.$('#pnContribT').textContent,'Tes contributions');
  }
});

test('Parle-nous, service ouvert : lignes pour un compte connecté, un seul compteur par visite, pastille, ordre des lignes',async()=>{
  let n=0;
  const m=monde({routes:ouvert({'GET /api/v1/decisions':()=>{n++;return [200,DECISIONS];},'GET /api/v1/propositions/etat':()=>[200,{ouvert:true}]}),
    stock:{oceanbuddy_sync_v1:LIEE,ob_propositions_miennes:'1'}});
  await tick();
  assert.equal(n,1);
  assert.equal(m.$('[data-pn-decisions] .pn-badge').textContent,'2');
  assert.equal(m.$('[data-pn-decisions] small').textContent,'2 nouvelles décisions');
  const ordre=[...m.$('[data-pn-contrib-list]').children].filter(x=>x.matches('.pv-row')).map(x=>Object.keys(x.dataset).find(k=>k.startsWith('pn')));
  assert.deepEqual(ordre,['pnMiennes','pnDecisions','pnSignalements','pnPropose']);
  assert.equal(m.$('[data-pn-contrib-list] .pn-slot'),m.$('[data-pn-miennes-slot]'),'seul l’emplacement de tête reste (caché)');
  m.ctx.OceanCommunity.render();await tick();
  assert.equal(n,1,'une seule question par visite');
  assert.equal(m.$('[data-pn-decisions] .pn-badge').textContent,'2','la pastille revient sans nouvelle question');
  /* Non connecté : rien, même service ouvert, et aucune question sur les décisions. */
  const x=monde({routes:ouvert({'GET /api/v1/decisions':()=>[200,DECISIONS]}),stock:{ob_apports_miens:'1'},compte:'non'});
  await tick();
  assert.equal(x.$('[data-pn-decisions]'),null);assert.ok(!x.appels.some(a=>/decisions|apports\/etat/.test(a)));
});

test('Parle-nous caché au démarrage : ni l’état des apports ni les décisions avant l’ouverture de l’écran',async()=>{
  let n=0;
  const m=monde({routes:ouvert({'GET /api/v1/decisions':()=>{n++;return [200,DECISIONS];}}),stock:{oceanbuddy_sync_v1:LIEE},ecran:'home'});
  await tick();
  assert.ok(!m.appels.some(a=>/apports\/etat|decisions/.test(a)),'pendant le rideau : '+m.appels.join(', '));
  assert.equal(m.$('[data-pn-decisions]'),null);assert.equal(n,0);
  /* Un signalement fait depuis une fiche (ob:suivi) n’en pose pas non plus tant que l’écran est caché. */
  m.document.dispatchEvent(new CEv('ob:suivi'));await tick();
  assert.equal(n,0);
  /* Ouverture de l’écran (go('community') pose data-screen puis envoie ocean:navigate, qui refait le rendu). */
  m.document.body.dataset.screen='community';m.ctx.OceanCommunity.render();await tick();
  assert.ok(m.appels.includes('GET /api/v1/apports/etat'));assert.equal(n,1);
  assert.equal(m.$('[data-pn-decisions] .pn-badge').textContent,'2');
});

test('« Mes décisions » : au toucher, exposé complet échappé, contester une seule fois en bas, décisions marquées lues, pastille retirée',async()=>{
  const m=monde({routes:ouvert({'GET /api/v1/decisions':()=>[200,DECISIONS],'POST /api/v1/decisions/lues':b=>[200,{ok:true,nonLues:0,b}]}),stock:{oceanbuddy_sync_v1:LIEE}});
  await tick();
  assert.equal(m.$('.pn-badge').textContent,'2');
  m.$('[data-pn-decisions]').click();await tick();
  const w=m.$('.ct-wrap');assert.ok(w&&w.getAttribute('role')==='dialog'&&w.getAttribute('aria-modal')==='true');
  assert.equal(m.$('#ctSheetT').textContent,'Mes décisions');
  assert.equal(w.querySelectorAll('.sv-card').length,2);
  const html=w.innerHTML;
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;')&&!/<img src=x/.test(html),'texte du serveur échappé');
  const c=w.querySelector('.sv-card');
  assert.match(c.textContent,/Refusé/);assert.match(c.textContent,/Nouveau/);assert.match(c.textContent,/Ton apport à la fiche n’est pas publié\./);
  assert.match(c.textContent,/Contenu visé : Ton ajout à une fiche · Hossegor/);
  assert.match(c.textContent,/Motif : Conseil dangereux/);assert.match(c.textContent,/Référence : m_0123456789abcdef/);
  assert.equal(c.querySelector('.sv-link').getAttribute('href'),'community-rules.html#interdit');
  /* Chaque texte du serveur est marqué pour ne pas être retraduit. */
  for(const el of w.querySelectorAll('.sv-card h3, .sv-card p'))assert.equal(el.getAttribute('translate'),'no');
  assert.equal(w.querySelectorAll('.sv-recours').length,1,'contester : une seule fois');
  assert.equal(w.querySelector('.sv-mail').getAttribute('href'),'mailto:oceanbuddy.contact@gmail.com?subject='+encodeURIComponent('Contester une décision'));
  assert.match(w.querySelector('.sv-recours').textContent,/6 mois/);
  assert.deepEqual(m.corps,[['POST /api/v1/decisions/lues',{ids:[M1,M2]}]]);
  assert.equal(m.$('.pn-badge'),null,'pastille retirée');
  assert.equal(m.$('[data-pn-decisions] small').textContent,'Ce que l’équipe a décidé sur tes ajouts, et pourquoi.');
  /* Échap ferme et rend le focus. */
  w.dispatchEvent(new Ev('keydown',{bubbles:true}));
  const esc=new Ev('keydown',{bubbles:true});esc.key='Escape';w.dispatchEvent(esc);
  assert.equal(m.$('.ct-wrap'),null);
});

test('« Mes décisions » vide, en panne, sans compte ; « Mes signalements » rempli et vide',async()=>{
  const v=monde({routes:ferme({'GET /api/v1/decisions':()=>[200,{decisions:[],nonLues:0}]}),stock:{oceanbuddy_sync_v1:LIEE,ob_apports_miens:'1'}});
  await tick();v.$('[data-pn-decisions]').click();await tick();
  assert.match(v.$('.sv-vide').textContent,/Aucune décision/);assert.equal(v.$('.sv-recours'),null);
  assert.ok(!v.appels.includes('POST /api/v1/decisions/lues'),'rien à marquer');
  const p=monde({routes:ferme({'GET /api/v1/decisions':()=>[200,'<html>']}),stock:{oceanbuddy_sync_v1:LIEE,ob_apports_miens:'1'}});
  await tick();p.$('[data-pn-decisions]').click();await tick();
  assert.equal(p.$('.ct-wrap .avis-alert').hidden,false);assert.equal(p.$('.sv-vide'),null,'jamais une liste vide inventée');
  const a=monde({routes:ferme({'GET /api/v1/decisions':()=>[401,{error:'unauthenticated'}],'POST /api/v1/auth/refresh':()=>[401,{}]}),stock:{oceanbuddy_sync_v1:LIEE,ob_apports_miens:'1'}});
  await tick();a.$('[data-pn-decisions]').click();await tick();
  a.$('.ct-wrap [data-ct-compte]').click();
  assert.equal(a.comptes(),1);assert.equal(a.$('.ct-wrap'),null,'la feuille du compte remplace celle-ci');
  const s=monde({routes:ferme({'GET /api/v1/signalements':()=>[200,SIGNALEMENTS]}),stock:{oceanbuddy_sync_v1:LIEE,ob_signalements_miens:'1'}});
  await tick();s.$('[data-pn-signalements]').click();await tick();
  const cartes=s.document.querySelectorAll('.sv-card');
  assert.equal(cartes.length,2);
  assert.match(cartes[0].textContent,/Reçu, en cours d’examen/);assert.match(cartes[0].textContent,/Un ajout à une fiche · Contenu illégal/);
  assert.match(cartes[1].textContent,/Contenu retiré/);assert.match(cartes[1].textContent,/n’est plus visible/);assert.match(cartes[1].textContent,/Ce qui est interdit/);
  assert.equal(s.document.querySelectorAll('.sv-recours').length,1);
  assert.match(s.$('.sv-note').textContent,/sans compte/);
  assert.deepEqual(s.appels.filter(x=>/signalements|decisions/.test(x)),['GET /api/v1/signalements']);
  const sv=monde({routes:ferme({'GET /api/v1/signalements':()=>[200,{signalements:[]}]}),stock:{oceanbuddy_sync_v1:LIEE,ob_signalements_miens:'1'}});
  await tick();sv.$('[data-pn-signalements]').click();await tick();
  assert.match(sv.$('.sv-vide').textContent,/rien signalé/);
});

/* La fiche : une carte d’apport ouverte, pour signaler. */
const APPORT={id:C1,type:'commentaire',rubrique:null,nature:null,origine:null,texte:'Le portail du parking privé s’ouvre avec le code 1234.',
  auteur:{h:'0f1e2d3c4b5a69788796',pseudo:null,verifie:false},date:'2026-12-13',verifieLe:'2026-12-14',mercis:0,monMerci:false,mien:false};
const LISTE={spot:'hossegor',ouvert:true,total:{info:0,commentaire:1},apports:[APPORT],suite:null};
async function fiche(opts){
  const m=monde(opts);
  const box=m.document.createElement('section');box.setAttribute('id','spotFeedback');m.document.body.append(box);
  await m.C.mountSpot('hossegor',box);await tick();
  return m;
}

test('signaler « Contenu illégal » : sans compte, le bouton pour se connecter et rien ne part ; avec compte, erreurs puis envoi',async()=>{
  let recu=null;
  const routes=ouvert({'GET /api/v1/apports?spot=hossegor':()=>[200,LISTE],
    'POST /api/v1/apports/signaler':b=>{recu=b;return [202,{ok:true,accuse:{id:S1,cible:{type:'apport',id:C1},motif:'illegal',recuLe:'2026-12-14T08:00:00.000Z',etat:'en_examen',texte:'…'}}];}});
  /* Sans compte. */
  const a=await fiche({routes,compte:'non'});
  a.$('[data-ct-more]').click();
  a.$('[role=radiogroup] [data-v=illegal]').click();
  assert.equal(a.$('[data-ct-illegal-compte]').hidden,false);assert.equal(a.$('[data-ct-illegal]').hidden,true);
  assert.match(a.$('[data-ct-illegal-compte]').textContent,/connecte ton compte/);
  assert.equal(a.$('.ct-signal .avis-send').disabled,true);
  a.$('.ct-signal .avis-send').click();a.$('form.ct-signal').requestSubmit();await tick();
  assert.equal(recu,null,'rien ne part sans compte');
  a.$('[data-ct-illegal-compte] [data-ct-compte]').click();
  assert.equal(a.comptes(),1);assert.equal(a.$('.ct-wrap'),null);
  /* Un autre motif : la précision revient, l’explication disparaît. */
  const b=await fiche({routes});
  b.$('[data-ct-more]').click();
  assert.ok(b.tardifs()>=1,'à l’ouverture, le focus est posé dans la feuille');assert.notEqual(b.document.activeElement,null);
  b.$('[role=radiogroup] [data-v=illegal]').click();
  assert.equal(b.$('[data-ct-illegal]').hidden,false);assert.equal(b.$('[data-ct-prec]').hidden,true);
  assert.equal(b.$('[name=bonneFoi]').hasAttribute('checked'),false,'case jamais cochée d’avance');
  b.$('#ctExpl').value='court';b.$('#ctExpl').dispatchEvent(new Ev('input',{bubbles:true}));
  b.$('.ct-signal .avis-send').click();await tick();
  assert.equal(recu,null);
  assert.equal(b.$('#ctExplErr').hidden,false);assert.equal(b.$('#ctExplErr').textContent,'Explique en 10 caractères au moins.');
  assert.equal(b.$('#ctFoiErr').textContent,'Coche cette case pour envoyer.');
  assert.equal(b.$('#ctExpl').getAttribute('aria-invalid'),'true');assert.equal(b.$('#ctExplErr').getAttribute('role'),'alert');
  assert.equal(b.document.activeElement,b.$('#ctExpl'),'le focus va au premier champ en erreur');
  b.$('#ctExpl').value='Ce commentaire publie le code d’accès d’un parking privé.';b.$('#ctExpl').dispatchEvent(new Ev('input',{bubbles:true}));
  assert.equal(b.$('#ctExplErr').hidden,true);
  assert.equal(b.$('.ct-illegal .avis-count').textContent,'57 / 1000');
  b.$('[name=bonneFoi]').checked=true;
  b.$('.ct-signal .avis-send').click();await tick();
  assert.deepEqual(recu,{apport:C1,motif:'illegal',explication:'Ce commentaire publie le code d’accès d’un parking privé.',bonneFoi:true});
  assert.equal(b.$('.ct-wrap'),null);
  assert.equal(b.ctx.localStorage.getItem('ob_signalements_miens'),'1','la ligne « Mes signalements » viendra');
  assert.match(b.toasts.at(-1),/« Mes signalements »/);
  b.$('[data-ct-more]').click();b.$('[role=radiogroup] [data-v=faux]').click();
  assert.equal(b.$('[data-ct-prec]').hidden,false);assert.equal(b.$('[data-ct-illegal]').hidden,true);assert.equal(b.$('.ct-signal .avis-send').disabled,false);
});

test('signaler « Contenu illégal » : le refus du serveur s’affiche sous le bon champ ; un 401 rend le bouton pour se connecter',async()=>{
  let reponse=[400,{error:'bonne_foi_requise'}];
  const routes=ouvert({'GET /api/v1/apports?spot=hossegor':()=>[200,LISTE],'POST /api/v1/apports/signaler':()=>reponse,'POST /api/v1/auth/refresh':()=>[401,{}]});
  const m=await fiche({routes});
  m.$('[data-ct-more]').click();m.$('[role=radiogroup] [data-v=illegal]').click();
  m.$('#ctExpl').value='Ce commentaire publie un code d’accès privé.';m.$('[name=bonneFoi]').checked=true;
  m.$('.ct-signal .avis-send').click();await tick();
  assert.equal(m.$('#ctFoiErr').textContent,'Coche cette case pour envoyer.');assert.equal(m.$('#ctFoiErr').hidden,false);
  reponse=[400,{error:'explication_trop_longue'}];
  m.$('.ct-signal .avis-send').click();await tick();
  assert.equal(m.$('#ctExplErr').textContent,'1 000 caractères au plus.');
  reponse=[401,{error:'compte_requis'}];
  m.$('.ct-signal .avis-send').click();await tick();
  assert.equal(m.$('[data-ct-illegal-compte]').hidden,false);assert.equal(m.$('.ct-signal .avis-send').disabled,true);
  assert.equal(m.ctx.localStorage.getItem('ob_signalements_miens'),null);
});

test('sans compte : « Merci » et « Masquer cet auteur » proposent « Connecter mon compte » ; compte restreint : « Voir mes décisions »',async()=>{
  const routes=ouvert({'GET /api/v1/apports?spot=hossegor':()=>[200,LISTE],'POST /api/v1/apports/merci':()=>[401,{error:'unauthenticated'}],
    'POST /api/v1/blocages':()=>[401,{error:'unauthenticated'}],'POST /api/v1/auth/refresh':()=>[401,{}],
    'GET /api/v1/decisions':()=>[200,DECISIONS],'POST /api/v1/decisions/lues':()=>[200,{ok:true,nonLues:0}],
    'GET /api/v1/profil/moi':()=>[200,{ouvert:true,profil:{pseudo:null,activites:[],niveau:null,fondateur:false,regles:'2026-12',restreint:true},regles:'2026-12',aJour:true,ageMin:15}],
    'POST /api/v1/apports':()=>[403,{error:'compte_restreint'}]});
  const m=await fiche({routes,compte:'non'});
  m.$('[data-ct-merci]').click();await tick();
  assert.match(m.$('#ctSheetT').textContent,/Connecte ton compte/);
  m.$('.ct-wrap [data-ct-compte]').click();assert.equal(m.comptes(),1);assert.equal(m.$('.ct-wrap'),null);
  m.$('[data-ct-more]').click();m.$('[data-ct-masquer]').click();await tick();
  const box=m.$('.ct-wrap .avis-alert');
  assert.equal(box.hidden,false);assert.ok(box.querySelector('[data-ct-compte]'),'« Connecter mon compte » sous le message');
  box.querySelector('[data-ct-compte]').click();assert.equal(m.comptes(),2);
  /* Compte restreint en écrivant : le message dit où lire la décision, et le bouton l’ouvre. */
  const r=await fiche({routes,stock:{oceanbuddy_sync_v1:LIEE}});
  const origine=r.$('[data-ct-open]');origine.focus();
  origine.click();await tick();r.tardifs();
  r.$('[data-ct-pick=commentaire]').click();
  r.$('#ctTexte').value='Très beau spot au lever du jour.';
  r.$('.ct-form .avis-send').click();await tick();
  const b=r.$('.ct-form .avis-alert');
  assert.match(b.textContent,/Tu trouveras pourquoi dans « Mes décisions »/);
  b.querySelector('[data-ct-decisions]').click();await tick();
  assert.equal(r.$('#ctSheetT').textContent,'Mes décisions');assert.equal(r.document.querySelectorAll('.sv-card').length,2);
  assert.equal(r.document.querySelectorAll('.ct-wrap').length,1,'une seule feuille');
  /* À la fermeture, le focus revient au bouton qui a ouvert la première feuille, pas sur <body>. */
  r.tardifs();r.$('.ct-wrap [data-ct-close]').click();
  assert.equal(r.$('.ct-wrap'),null);
  assert.equal(r.document.activeElement,origine,'focus rendu à « '+origine.textContent.trim()+' »');
});

test('code : textes du serveur échappés, aucun stockage de texte, aucun appel au chargement, scripts dans l’ordre, styles du thème',()=>{
  const js=code('suivi.js');
  for(const m of js.matchAll(/\$\{([^{}]*\b(?:texte|titre|libelle|message|intro|vide|reference|date|contenu|motif|bouton|recu|decide|aide|portee|sansCompte|nouveau)\b[^{}]*)\}/g))
    assert.ok(/esc\(/.test(m[1])||/^x\.(regle|nouveau|texte|portee|date|decide|motif)\?|^v\.(etat|sansCompte)|^bloc\(|^lien\(/.test(m[1].trim())||/^b\.texte\?/.test(m[1].trim()),'non échappé : '+m[0].slice(0,90));
  assert.ok(!/Storage\.setItem/.test(js),'suivi.js ne stocke rien');
  assert.ok(!/\bIA\b|intelligence artificielle/.test(read('suivi.js')+read('suivi-model.js')));
  assert.ok(!/>[A-ZÀ-Ý][a-zà-ÿ]+ [a-zà-ÿ]+[^<$]*</.test(js),'texte en dur dans un gabarit');
  /* Les listes ne sont demandées qu’au toucher (mesDecisions, mesSignalements) ; le compteur passe par serviceOuvert(). */
  assert.deepEqual([...js.matchAll(/api\('(GET|POST)','([^']+)'/g)].map(m=>m[1]+' '+m[2]),['GET /decisions','POST /decisions/lues']);
  assert.match(js,/nonLuesP=serviceOuvert\(\)\.then\(ok=>ok\?api\('GET','\/decisions'\)/);
  assert.match(js,/if\(!C\.possible\(\)\|\|!connecte\(\)\)return Promise\.resolve\(false\);/);
  const html=read('index.html'),at=f=>html.indexOf('<script src="'+f);
  assert.ok(at('propositions-model.js')<at('suivi-model.js')&&at('suivi-model.js')<at('contrib.js'));
  assert.ok(at('proposer.js')<at('suivi.js')&&at('suivi.js')<at('community.js'));
  const css=code('contrib.css');
  for(const m of css.matchAll(/font:[^;}]*?(\d+(?:\.\d+)?)px/g))assert.ok(parseFloat(m[1])>=13,'texte sous 13 px : '+m[0]);
  assert.match(css,/\.sv-link\{[^}]*min-height:40px/);
});
