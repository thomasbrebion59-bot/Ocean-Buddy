/* Note App Store native (1.6.0) : règles pures (review-prompt-model.js), branche dans l’app (review-prompt.js, chargé
   tel quel dans un contexte vm avec faux Capacitor, faux DOM et horloge simulée) et plugin Swift OceanReview. */
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read}=require('./src-extract.cjs');
const M=require('../review-prompt-model.js');

const S=1e3,H=3600e3,J=24*H;
const T0=Date.UTC(2026,11,2,10,0,0);
/* État d’un appareil installé depuis `jours` jours, avec `usage` jours d’usage. */
const st=(jours=10,extra={})=>({...M.etatNeuf(T0-jours*J),jours:5,jour:M.jourLocal(T0),...extra});
const calmCtx=(now,extra={})=>({now,depuisLancementMs:60*S,ecran:'spots',attendu:'spots',visible:true,calme:true,depuisGesteMs:5*S,...extra});
const armed=(s,now,pourquoi='session')=>({...s,arme:{pourquoi,le:now-60*S}});

test('lire : stockage abîmé ou inconnu, état neuf ; état valide relu tel quel, sans champ en plus',()=>{
  for(const raw of [null,'',"{oops",'[]','{"v":2,"debut":5}','{"v":1}',42,'null'])assert.deepEqual(M.lire(raw,T0),M.etatNeuf(T0),String(raw));
  const s={v:1,debut:T0-9*J,jours:6,jour:'2026-12-01',arme:{pourquoi:'voyage',le:T0-H},demandes:[T0-200*J,T0-400*J,T0-300*J,T0-10*J],avis:T0-J,email:'x@y.z',note:5};
  const r=M.lire(JSON.stringify(s),T0);
  assert.deepEqual(Object.keys(r).sort(),['arme','avis','debut','demandes','jour','jours','v']);
  assert.deepEqual(r.demandes,[T0-300*J,T0-200*J,T0-10*J],'triées, 3 au plus');
  assert.deepEqual(r.arme,{pourquoi:'voyage',le:T0-H});
  assert.equal(M.lire(JSON.stringify({...s,arme:{pourquoi:'note',le:T0}}),T0).arme,null,'moment inconnu ignoré');
  assert.equal(M.lire(JSON.stringify({...s,debut:T0+30*J}),T0).debut,T0,'début dans le futur ramené à maintenant');
});

test('jours d’usage : un de plus seulement quand la date locale change',()=>{
  let s=M.etatNeuf(T0);
  s=M.ouverture(s,T0);assert.equal(s.jours,1);
  s=M.ouverture(s,T0+H);assert.equal(s.jours,1,'même jour');
  s=M.ouverture(s,T0+J);assert.equal(s.jours,2);
  s=M.ouverture(s,T0+3*J);assert.equal(s.jours,3);
});

test('moments réussis : 2e session, voyage qui atteint 2 spots, fiche à partir du 5e jour d’usage',()=>{
  const s=st();
  assert.equal(M.reussite(s,'session',{total:1},T0).arme,null);
  assert.deepEqual(M.reussite(s,'session',{total:2},T0).arme,{pourquoi:'session',le:T0});
  assert.equal(M.reussite(s,'session',{total:'beaucoup'},T0).arme,null);
  assert.equal(M.reussite(s,'session',null,T0).arme,null);
  assert.equal(M.reussite({...s,jours:4},'fiche',null,T0).arme,null);
  assert.deepEqual(M.reussite({...s,jours:5},'fiche',null,T0).arme,{pourquoi:'fiche',le:T0});
  assert.equal(M.reussite(s,'note',{total:9},T0).arme,null,'moment inconnu');
  assert.equal(M.reussite(s,'voyage',{avant:[],apres:[{id:'a',steps:[1,2]}]},T0).arme.pourquoi,'voyage');
});

test('voyage prêt : seulement un voyage actif qui gagne des spots et en a au moins 2',()=>{
  const t=(id,n,o={})=>({id,steps:Array.from({length:n},(_,i)=>({id:id+i})),...o});
  assert.equal(M.voyagePret([],[t('a',2)]),true,'créé avec 2 spots');
  assert.equal(M.voyagePret([],[t('a',1)]),false,'créé avec 1 spot');
  assert.equal(M.voyagePret([t('a',1)],[t('a',2)]),true,'1 puis 2');
  assert.equal(M.voyagePret([t('a',2)],[t('a',3)]),true,'2 puis 3');
  assert.equal(M.voyagePret([t('a',3)],[t('a',2)]),false,'étape retirée');
  assert.equal(M.voyagePret([t('a',2)],[t('a',2,{name:'Nouveau nom'})]),false,'renommé');
  assert.equal(M.voyagePret([t('a',1)],[t('a',2,{archived:true})]),false,'archivé');
  assert.equal(M.voyagePret([t('a',1)],[t('a',2,{deleted:true})]),false,'à la corbeille');
  assert.equal(M.voyagePret([t('a',2),t('b',0)],[t('a',2),t('b',1)]),false);
  assert.equal(M.voyagePret(null,undefined),false);
  assert.equal(M.voyagePret([null],[null,{id:'x'}]),false);
});

test('pret : jamais dans les 7 premiers jours, moment frais mais pas immédiat, 48 h après un avis',()=>{
  assert.equal(M.pret(st(),T0).raison,'pas_arme');
  assert.equal(M.pret(armed(st(6.9),T0),T0).raison,'premiers_jours');
  assert.equal(M.pret(armed(st(7),T0),T0).ok,true);
  assert.equal(M.pret({...st(),arme:{pourquoi:'session',le:T0-5*S}},T0).raison,'trop_tot_apres_succes');
  assert.equal(M.pret({...st(),arme:{pourquoi:'session',le:T0-73*H}},T0).raison,'arme_perime');
  assert.equal(M.pret(armed(M.avisEnvoye(st(),T0-47*H),T0),T0).raison,'apres_avis');
  assert.equal(M.pret(armed(M.avisEnvoye(st(),T0-49*H),T0),T0).ok,true);
});

test('fréquence : 120 jours au moins entre deux demandes et 3 au plus sur 365 jours',()=>{
  const base=st(1000);
  assert.equal(M.pret(armed({...base,demandes:[T0-119*J]},T0),T0).raison,'ecart_120j');
  assert.equal(M.pret(armed({...base,demandes:[T0-121*J]},T0),T0).ok,true);
  assert.equal(M.pret(armed({...base,demandes:[T0-360*J,T0-240*J,T0-120*J]},T0),T0).raison,'trois_par_an');
  assert.equal(M.pret(armed({...base,demandes:[T0-366*J,T0-240*J,T0-120*J]},T0),T0).ok,true);
  /* Deux ans simulés : un moment réussi et un moment calme chaque jour ; on compte les demandes. */
  let s=M.etatNeuf(T0);const asked=[];
  for(let d=0;d<730;d++){const now=T0+d*J+12*H;s=M.ouverture(s,now);s=M.reussite(s,'session',{total:5},now-10*60*S);
    if(M.decider(s,calmCtx(now)).ok){s=M.demandeFaite(s,now);asked.push(now);}}
  assert.ok(asked.length>=2&&asked.length<=7,String(asked.length));
  assert.ok(asked[0]-T0>=7*J,'pas dans les 7 premiers jours');
  for(let i=1;i<asked.length;i++)assert.ok(asked[i]-asked[i-1]>=120*J,'écart de 120 jours');
  for(const t of asked)assert.ok(asked.filter(x=>x>t-365*J&&x<=t).length<=3,'3 au plus sur 365 jours');
});

test('decider : jamais au lancement, seulement sur un écran principal resté affiché, visible, calme, sans geste récent',()=>{
  const s=armed(st(),T0);
  assert.deepEqual(M.decider(s,calmCtx(T0)),{ok:true,raison:'ok'});
  assert.equal(M.decider(s,calmCtx(T0,{depuisLancementMs:29*S})).raison,'lancement');
  assert.equal(M.decider(s,calmCtx(T0,{depuisLancementMs:undefined})).raison,'lancement');
  for(const ecran of ['detail','surf','challenges','community',undefined])assert.equal(M.decider(s,calmCtx(T0,{ecran,attendu:ecran})).raison,'ecran',String(ecran));
  for(const ecran of M.ECRANS_CALMES)assert.equal(M.decider(s,calmCtx(T0,{ecran,attendu:ecran})).ok,true,ecran);
  assert.equal(M.decider(s,calmCtx(T0,{ecran:'home',attendu:'spots'})).raison,'ecran','écran changé entre-temps');
  assert.equal(M.decider(s,calmCtx(T0,{visible:false})).raison,'cache');
  assert.equal(M.decider(s,calmCtx(T0,{calme:false})).raison,'pas_calme');
  assert.equal(M.decider(s,calmCtx(T0,{calme:'oui'})).raison,'pas_calme');
  assert.equal(M.decider(s,calmCtx(T0,{depuisGesteMs:400})).raison,'geste');
  assert.equal(M.decider(s,undefined).raison,'horloge');
  assert.equal(M.decider(st(),undefined).raison,'pas_arme');
  for(const r of M.PASSAGERES)assert.ok(['pas_calme','geste','lancement'].includes(r));
});

test('jamais selon la note donnée dans un avis : aucune fonction ne la lit',()=>{
  const s=armed(st(),T0);
  for(const note of [1,2,3,4,5,null]){
    assert.deepEqual(M.reussite(st(),'session',{total:2,note},T0),M.reussite(st(),'session',{total:2},T0));
    assert.deepEqual(M.decider(s,{...calmCtx(T0),note}),M.decider(s,calmCtx(T0)));
    assert.deepEqual(M.avisEnvoye(st(),T0,{note}),M.avisEnvoye(st(),T0));
  }
  assert.equal(M.avisEnvoye.length,2,'avisEnvoye(état, maintenant) : rien d’autre');
  const code=read('review-prompt-model.js').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');
  assert.doesNotMatch(code,/\bnote\b|\brating\b|\bgenre\b/,'aucun champ de l’avis dans le code du modèle');
  const glue=read('review-prompt.js').replace(/\/\*[\s\S]*?\*\//g,'');
  assert.doesNotMatch(glue,/\.note\b|\bnote:|\brating\b/,'la branche ne lit aucune note');
});

test('demandeFaite : le moment est consommé, la date gardée, 3 dates au plus, rien de plus d’un an',()=>{
  const s=M.demandeFaite(armed({...st(),demandes:[T0-400*J,T0-300*J,T0-200*J]},T0),T0);
  assert.equal(s.arme,null);
  assert.deepEqual(s.demandes,[T0-300*J,T0-200*J,T0]);
  assert.deepEqual(M.desarmer(armed(st(),T0)).arme,null);
});

/* ---------- Branche dans l’app (vm) ---------- */
function env({platform='ios',plugin=true,demandes=true,allowed=true,answer={demande:true},stored,lifted=true,makeDemandes=null}={}){
  let now=T0,id=0;const queue=new Map();
  const clock={setTimeout(f,ms=0){queue.set(++id,{f,at:now+ms});return id;},clearTimeout(i){queue.delete(i);},
    advance(ms){const end=now+ms;for(;;){let next=null;for(const [i,t] of queue)if(t.at<=end&&(!next||t.at<next.t.at))next={i,t};if(!next)break;
      now=Math.max(now,next.t.at);queue.delete(next.i);next.t.f();}now=end;},pending:()=>queue.size};
  const listeners={window:new Map(),document:new Map()};
  const on=where=>(type,f)=>{if(!listeners[where].has(type))listeners[where].set(type,[]);listeners[where].get(type).push(f);};
  const fire=(where,type,e={})=>{for(const f of listeners[where].get(type)||[])f({type,...e});};
  const store=new Map();if(stored)store.set(M.KEY,JSON.stringify(stored));
  const writes=[];
  const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{writes.push(k);store.set(k,String(v));},removeItem:k=>store.delete(k)};
  const dom={open:false,typing:false,screen:'home',hidden:false};
  const cls=()=>({contains:()=>false});
  const document={get hidden(){return dom.hidden;},documentElement:{classList:cls()},
    body:{classList:cls(),get dataset(){return {screen:dom.screen};}},
    get activeElement(){return dom.typing?{tagName:'INPUT'}:null;},
    querySelector:()=>dom.open?{}:null,getElementById:()=>null,addEventListener:on('document')};
  const calls={request:0,peut:[],noter:[]};
  const Capacitor=platform==='web'?undefined:{isNativePlatform:()=>true,getPlatform:()=>platform,
    isPluginAvailable:n=>plugin&&n==='OceanReview',Plugins:{},
    registerPlugin:n=>({request:()=>{calls.request++;return typeof answer==='function'?answer():Promise.resolve(answer);}})};
  const OceanDemandes=makeDemandes?makeDemandes(()=>now,calls):demandes?{peutDemander:k=>{calls.peut.push(k);return allowed;},noter:k=>{calls.noter.push(k);}}:undefined;
  const boot={after:f=>{boot.f=f;}};
  class FakeDate extends Date{static now(){return now;}}
  const ctx=vm.createContext({console,Date:FakeDate,localStorage,document,Capacitor,OceanDemandes,OceanBoot:boot,
    setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout,addEventListener:on('window'),Promise});
  ctx.window=ctx;ctx.ReviewPromptModel=M;
  vm.runInContext(read('review-prompt.js'),ctx,{filename:'review-prompt.js'});
  const flush=()=>new Promise(r=>setImmediate(r));
  if(lifted&&boot.f)boot.f();
  return {ctx,clock,dom,calls,writes,flush,
    nav:s=>{dom.screen=s;fire('window','ocean:navigate',{detail:s});},
    gesture:()=>fire('window','pointerdown'),
    hide:v=>{dom.hidden=v;fire('document','visibilitychange');},
    state:()=>JSON.parse(store.get(M.KEY)||'null'),
    api:()=>ctx.window.OceanNoteApp};
}
const old=(extra={})=>({...M.etatNeuf(T0-30*J),jours:6,jour:M.jourLocal(T0-J),...extra});

test('sans plugin OceanReview (site, Android, apps 1.4 et 1.5) : rien, pas même une écriture',()=>{
  for(const o of [{platform:'web'},{platform:'android'},{plugin:false}]){
    const e=env({...o,stored:old()});
    assert.equal(e.api(),undefined,JSON.stringify(o));
    e.nav('spots');e.clock.advance(60*S);
    assert.deepEqual(e.writes,[]);assert.equal(e.calls.request,0);
  }
});

test('sans OceanDemandes : aucune demande ni aucune écriture',async()=>{
  const e=env({demandes:false,stored:old()});
  e.api().reussite('session',{total:3});e.clock.advance(60*S);e.nav('spots');e.clock.advance(10*S);await e.flush();
  assert.equal(e.calls.request,0);assert.deepEqual(e.writes,[]);
});

test('parcours complet : 2e session, puis retour calme sur Explorer, demande 2,5 s après, comptée une fois',async()=>{
  const e=env({stored:old()});
  e.clock.advance(40*S);
  e.api().reussite('session',{total:2});
  assert.equal(e.state().arme.pourquoi,'session');
  e.nav('profile');e.clock.advance(5*S);await e.flush();
  assert.equal(e.calls.request,0,'pas dans la foulée du geste qui a réussi');
  e.clock.advance(30*S);
  e.nav('spots');
  assert.equal(e.calls.request,0,'jamais dans le gestionnaire de navigation');
  e.clock.advance(2400);await e.flush();assert.equal(e.calls.request,0);
  e.clock.advance(200);await e.flush();
  assert.equal(e.calls.request,1);
  assert.deepEqual(e.calls.peut,['note']);assert.deepEqual(e.calls.noter,['note']);
  const s=e.state();assert.equal(s.arme,null);assert.equal(s.demandes.length,1);
  e.api().reussite('session',{total:3});e.clock.advance(60*S);e.nav('home');e.clock.advance(10*S);await e.flush();
  assert.equal(e.calls.request,1,'pas de 2e demande avant 120 jours');
});

test('jamais au lancement ni avant 7 jours ; OceanDemandes peut refuser',async()=>{
  const e1=env({stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  e1.nav('spots');e1.clock.advance(10*S);await e1.flush();
  assert.equal(e1.calls.request,0,'moins de 30 s après la levée du rideau');
  const e2=env({stored:{...old(),debut:T0-3*J,arme:{pourquoi:'session',le:T0-60*S}}});
  e2.clock.advance(60*S);e2.nav('spots');e2.clock.advance(10*S);await e2.flush();
  assert.equal(e2.calls.request,0,'installée depuis 3 jours');
  const e3=env({allowed:false,stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  e3.clock.advance(60*S);e3.nav('spots');e3.clock.advance(10*S);await e3.flush();
  assert.deepEqual(e3.calls.peut,['note']);assert.equal(e3.calls.request,0);assert.deepEqual(e3.calls.noter,[]);
  assert.equal(e3.state().arme.pourquoi,'session','le moment reste armé pour plus tard');
});

test('fenêtre ouverte ou geste récent : on attend, quelques essais seulement ; écran quitté : on abandonne',async()=>{
  const e=env({stored:old({arme:{pourquoi:'voyage',le:T0-60*S}})});
  e.clock.advance(60*S);e.dom.open=true;e.nav('trips');
  e.clock.advance(2500+3000*2);await e.flush();assert.equal(e.calls.request,0);
  e.dom.open=false;e.clock.advance(3000);await e.flush();assert.equal(e.calls.request,1,'demande quand la fenêtre se ferme');
  const g=env({stored:old({arme:{pourquoi:'voyage',le:T0-60*S}})});
  g.clock.advance(60*S);g.nav('home');g.clock.advance(2000);g.gesture();g.clock.advance(500);await g.flush();
  assert.equal(g.calls.request,0,'toucher il y a 0,5 s');
  g.clock.advance(3000);await g.flush();assert.equal(g.calls.request,1);
  const q=env({stored:old({arme:{pourquoi:'voyage',le:T0-60*S}})});
  q.clock.advance(60*S);q.dom.open=true;q.nav('home');q.clock.advance(60*S);await q.flush();
  assert.equal(q.calls.request,0);assert.equal(q.clock.pending(),0,'plus aucune minuterie après 4 essais');
  const n=env({stored:old({arme:{pourquoi:'voyage',le:T0-60*S}})});
  n.clock.advance(60*S);n.nav('home');n.clock.advance(1000);n.nav('detail');n.clock.advance(10*S);await n.flush();
  assert.equal(n.calls.request,0,'fiche ouverte entre-temps');
  const h=env({stored:old({arme:{pourquoi:'voyage',le:T0-60*S}})});
  h.clock.advance(60*S);h.nav('home');h.clock.advance(1000);h.hide(true);h.clock.advance(10*S);await h.flush();
  assert.equal(h.calls.request,0,'app passée en arrière-plan');
});

test('Apple ne demande pas (scène inactive) ou le plugin échoue : rien n’est compté',async()=>{
  const e=env({answer:{demande:false},stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  e.clock.advance(60*S);e.nav('spots');e.clock.advance(3*S);await e.flush();
  assert.equal(e.calls.request,1);assert.deepEqual(e.calls.noter,[]);
  assert.equal(e.state().demandes.length,0);assert.equal(e.state().arme.pourquoi,'session');
  const f=env({answer:()=>Promise.reject(new Error('x')),stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  f.clock.advance(60*S);f.nav('spots');f.clock.advance(3*S);await f.flush();
  assert.equal(f.state().demandes.length,0);assert.equal(f.state().arme,null,'désarmé après une erreur');
});

test('avis envoyé : pas de demande de note dans les 48 h, quelle que soit sa note',async()=>{
  const e=env({stored:old()});
  e.clock.advance(60*S);e.api().avisEnvoye({note:5});e.api().reussite('session',{total:4});
  e.clock.advance(60*S);e.nav('spots');e.clock.advance(5*S);await e.flush();
  assert.equal(e.calls.request,0);
});

test('fiche ouverte à partir du 5e jour d’usage : moment réussi détecté sans accroche',async()=>{
  const e=env({stored:old({jours:4,jour:M.jourLocal(T0-J)})});
  assert.equal(e.state().jours,5,'la levée du rideau compte le jour');
  e.clock.advance(60*S);e.nav('detail');
  assert.equal(e.state().arme.pourquoi,'fiche');
  e.clock.advance(60*S);e.nav('spots');e.clock.advance(3*S);await e.flush();
  assert.equal(e.calls.request,1);
  const young=env({stored:old({jours:2,jour:M.jourLocal(T0-J)})});
  young.nav('detail');assert.equal(young.state().arme,null);
  assert.equal(young.api().reussite('fiche'),undefined);assert.equal(young.state().arme,null,'« fiche » ne s’arme pas de l’extérieur');
});

test('avec le vrai demandes.js : la note compte comme la demande du jour, et cède la place à une autre demande',async()=>{
  const D=require('../demandes.js');
  const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
  const real=store=>(now,calls)=>{const d=D.create({storage:store,now});
    return {peutDemander:k=>{calls.peut.push(k);return d.peutDemander(k);},noter:k=>{calls.noter.push(k);return d.noter(k);},etat:d.etat,jourDUsage:d.jourDUsage};};
  /* Appareil connu de demandes.js depuis 30 jours. */
  const seed=store=>{const d=D.create({storage:store,now:()=>T0-30*J});d.jourDUsage();return store;};
  const s1=seed(mem());
  const e=env({makeDemandes:real(s1),stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  e.clock.advance(60*S);e.nav('spots');e.clock.advance(3*S);await e.flush();
  assert.equal(e.calls.request,1);
  const st1=D.create({storage:s1,now:()=>T0}).etat();
  assert.equal(st1.note,D.dayOf(T0));assert.deepEqual(st1.derniere,{jour:D.dayOf(T0),type:'note'});
  /* Une autre demande (la question rapide) a déjà eu lieu aujourd’hui : pas de note. */
  const s2=seed(mem());D.create({storage:s2,now:()=>T0}).noter('question');
  const q=env({makeDemandes:real(s2),stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  q.clock.advance(60*S);q.nav('spots');q.clock.advance(3*S);await q.flush();
  assert.deepEqual(q.calls.peut,['note']);assert.equal(q.calls.request,0);
  /* Avis envoyé aujourd’hui : pas de note, quel que soit l’avis. */
  const s3=seed(mem());D.create({storage:s3,now:()=>T0}).avisEnvoye();
  const a=env({makeDemandes:real(s3),stored:old({arme:{pourquoi:'session',le:T0-60*S}})});
  a.clock.advance(60*S);a.nav('spots');a.clock.advance(3*S);await a.flush();
  assert.equal(a.calls.request,0);
});

test('plugin Swift OceanReview : StoreKit sur la scène active, une seule réponse { demande }, enregistré et compilé',()=>{
  const swift=read('ios/App/App/OceanReview.swift');
  assert.match(swift,/@objc\(OceanReviewPlugin\)/);
  assert.match(swift,/public let jsName = "OceanReview"/);
  assert.match(swift,/CAPPluginMethod\(name: "request", returnType: CAPPluginReturnPromise\)/);
  assert.equal((swift.match(/CAPPluginMethod\(name:/g)||[]).length,1,'une seule méthode');
  assert.match(swift,/import StoreKit/);
  assert.match(swift,/AppStore\.requestReview\(in: scene\)/);
  assert.match(swift,/SKStoreReviewController\.requestReview\(in: scene\)/,'repli');
  assert.match(swift,/activationState == \.foregroundActive/);
  assert.match(swift,/DispatchQueue\.main\.async/);
  const answers=[...swift.matchAll(/call\.resolve\(([^)]*)\)/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(answers)].sort(),['["demande": false]','["demande": true]']);
  assert.doesNotMatch(swift,/\b(print|NSLog|os_log|Logger)\b/,'aucun journal');
  assert.doesNotMatch(swift,/URLSession|URLRequest|UserDefaults/,'aucun réseau ni stockage');
  assert.match(read('ios/App/App/OceanGlass.swift'),/bridge\?\.registerPluginInstance\(OceanReviewPlugin\(\)\)/);
  const pbx=read('ios/App/App.xcodeproj/project.pbxproj');
  assert.match(pbx,/OceanReview\.swift \*\/ = \{isa = PBXFileReference; lastKnownFileType = sourcecode\.swift; path = OceanReview\.swift;/);
  assert.equal((pbx.match(/OceanReview\.swift in Sources/g)||[]).length,2,'déclaré et compilé');
  assert.equal((pbx.match(/\/\* OceanReview\.swift \*\/,/g)||[]).length,1,'dans le groupe App');
});
