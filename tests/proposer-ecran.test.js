'use strict';
// « Proposer un spot » : écran (proposer.js, contrib.css), point d'entrée dans « Parle-nous » (community.js), page.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const code=f=>read(f).replace(/\/\*[\s\S]*?\*\//g,'');

/* contrib.js + proposer.js dans un DOM minimal, avec un faux serveur. */
function monde({href='https://oceanbuddy.app/',etat={ouvert:false},panne=false}={}){
  const u=new URL(href),appels=[];
  const noeud=()=>({hidden:false,innerHTML:'',dataset:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},setAttribute(){},addEventListener(){},append(){},remove(){},querySelector:()=>null,querySelectorAll:()=>[]});
  const document={documentElement:{lang:'fr'},body:{classList:{contains:()=>false},append(){}},activeElement:null,addEventListener(){},dispatchEvent(){},
    createElement:()=>noeud(),querySelector:()=>null,querySelectorAll:()=>[]};
  const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
  const ctx={document,location:{protocol:u.protocol,hostname:u.hostname,search:u.search},sessionStorage:store(),localStorage:store(),console,URL,Intl,Promise,setTimeout,
    crypto:{getRandomValues:b=>b},encodeURIComponent,CustomEvent:class{constructor(t){this.type=t;}},
    fetch:async(url,o)=>{appels.push((o&&o.method||'GET')+' '+url);if(panne)throw Error('réseau');const d=url.endsWith('/propositions/etat')?etat:null;return {status:d?200:404,json:async()=>d};}};
  ctx.window=ctx;ctx.globalThis=ctx;
  vm.createContext(ctx);
  for(const f of ['community-model.js','apports-model.js','propositions-model.js','profil-model.js','contrib.js','proposer.js'])vm.runInContext(read(f),ctx);
  return {ctx,appels};
}

test('fermé par défaut : hors du site, de l’app ou de l’essai, aucune question au serveur',async()=>{
  for(const href of ['https://ocean-buddy.pages.dev/','http://localhost:9851/','capacitor://localhost/','https://example.com/?apports=essai']){
    const m=monde({href,etat:{ouvert:true}});
    assert.equal(await m.ctx.OceanContrib.propositionsPossibles(),false,href);
    assert.equal(await m.ctx.OceanContrib.proposerSpot(),false);
    assert.deepEqual(m.appels,[],href);
  }
});

test('une seule question par visite ; ouvert:true exactement ; panne passagère jamais retenue',async()=>{
  for(const etat of [{ouvert:false},null,{ouvert:'true'}]){
    const m=monde({etat});
    assert.equal(await m.ctx.OceanContrib.propositionsPossibles(),false);
    assert.equal(await m.ctx.OceanContrib.propositionsPossibles(),false);
    assert.deepEqual(m.appels,['GET /api/v1/propositions/etat']);
  }
  const m=monde({etat:{ouvert:true}});
  assert.equal(await m.ctx.OceanContrib.propositionsPossibles(),true);
  assert.equal(await m.ctx.OceanContrib.propositionsPossibles(),true);
  assert.equal(m.appels.length,1);
  const p=monde({etat:{ouvert:true},panne:true});
  assert.equal(await p.ctx.OceanContrib.propositionsPossibles(),false);
  assert.equal(await p.ctx.OceanContrib.propositionsPossibles(),false);
  assert.equal(p.appels.length,1,'au plus un nouvel essai par minute');
});

test('feuilles : cadre partagé, erreurs annoncées, position au toucher seulement, brouillon en mémoire seulement',()=>{
  const js=code('proposer.js');
  assert.match(js,/const \{raw,api,passager,frame,fermer,ouverte,radios,radio,IC,esc,o,NO,dire,octets,avecProfil\}=C\.outils;/);
  assert.equal((js.match(/class="avis-err" role="alert"/g)||[]).length,4,'nom, pays, lieu (gabarit commun), activités, origine, description');
  assert.equal((js.match(/role="alert"/g)||[]).length,8);
  for(const id of ['${id}Err','cpActErr','cpOriErr','cpDescErr'])assert.ok(js.includes('aria-describedby="'+id+'"'),id);
  /* La position n'est demandée que dans le geste du bouton, et arrondie tout de suite. */
  assert.equal((js.match(/getCurrentPosition\(/g)||[]).length,1);
  assert.match(js,/if\(!e\.target\.closest\('\[data-cp-pos-on\]'\)\)return;/);
  assert.match(js,/st\.position=\{lat:M\.arrondi\(c\.latitude\),lon:M\.arrondi\(c\.longitude\)\}/);
  assert.match(js,/enableHighAccuracy:false/);
  /* Jamais de stockage, jamais d'IA, la feuille du compte remplace celle-ci. */
  /* Stockage : seulement le drapeau « j'ai déjà proposé » ('1') et la lecture de l'état du compte ; jamais un texte. */
  assert.ok(!/sessionStorage/.test(js));
  assert.deepEqual([...js.matchAll(/localStorage\.(\w+)\(([^,)]*)/g)].map(x=>x[1]+' '+x[2]),
    ['getItem DRAPEAU','setItem DRAPEAU','removeItem DRAPEAU',"getItem 'oceanbuddy_sync_v1'"]);
  assert.match(js,/localStorage\.setItem\(DRAPEAU,'1'\)/);
  assert.ok(!/\bIA\b|intelligence artificielle/.test(read('proposer.js')));
  assert.match(js,/let brouillon=null;/);
  assert.match(js,/\[data-ct-compte\]'\)\)\{fermer\(true\);try\{window\.OceanAccount\.open\(\);/);
  /* « Existe peut-être déjà » : l'envoi suivant porte confirme:true, rien n'est enregistré avant. */
  assert.match(js,/if\(e\.target\.closest\('\[data-cp-confirme\]'\)\)\{st\.confirme=true;/);
  assert.match(js,/if\(lu&&lu\.etat==='proche'\)/);
});

test('tout texte venu du serveur ou d’un membre passe par esc(), sans traduction ; aucun texte en dur',()=>{
  const js=code('proposer.js');
  for(const m of js.matchAll(/\$\{([^{}]*\b(?:nom|pays|lieu|texte|titre|message|libelle|detail|intro|prive|regles|placeholder|envoyer|voir|bouton|aide|question)\b[^{}]*)\}/g))
    assert.ok(/esc\(/.test(m[1])||/^c\.placeholder\?/.test(m[1].trim())||m[1]==='nom'||/^champ\('/.test(m[1]),'non échappé : '+m[0].slice(0,90)); /* ${nom} : nom de champ du gabarit, jamais une donnée */
  assert.ok(!/innerHTML\s*=\s*[a-z.]*\.(texte|message|nom)\b/.test(js));
  assert.ok(!/>[A-ZÀ-Ý][a-zà-ÿ]+ [a-zà-ÿ]+[^<$]*</.test(js),'texte en dur dans un gabarit');
  /* Chaque nœud de texte des feuilles est marqué translate="no" data-no-i18n (le modèle a déjà traduit). */
  for(const m of js.matchAll(/<(p|h2|h3|label|legend|span class="ct-state[^"]*"|button type="button" class="(?:avis|cp)[^"]*"[^>]*)\b[^>]*>\$\{esc\(/g))assert.ok(/\$\{NO\}|translate="no"/.test(m[0]),m[0]);
});

test('Parle-nous : une seule ligne, visible seulement si le service est ouvert ; rien dans Explorer, l’accueil ni la fiche pays',()=>{
  const c=code('community.js');
  assert.match(c,/<span class="pn-propose-slot" data-pn-propose-slot hidden><\/span>/);
  assert.match(c,/if\(!ok\)\{slot\.hidden=true;slot\.innerHTML='';slot\.remove\(\);return;\}/);
  assert.match(c,/esc\(t\('entree'\)\)/);assert.match(c,/esc\(t\('entreeAide'\)\)/);
  for(const f of ['app.js','home-feed.js','explore-list.js','cultures.js'])assert.ok(!read(f).includes('proposerSpot')&&!read(f).includes('OceanPropositions'),f);
  const html=read('index.html'),at=f=>html.indexOf('<script src="'+f);
  assert.ok(at('apports-model.js')<at('propositions-model.js')&&at('propositions-model.js')<at('profil-model.js'));
  assert.ok(at('contrib.js')<at('proposer.js')&&at('proposer.js')<at('community.js'));
});

test('styles : jetons du thème, 13 px au moins, cibles de 40 px, mouvement réduit',()=>{
  const css=code('contrib.css');
  for(const m of css.matchAll(/font:[^;}]*?(\d+(?:\.\d+)?)px/g))assert.ok(parseFloat(m[1])>=13,'texte sous 13 px : '+m[0]);
  assert.match(css,/\.cp-pos-btn\{[^}]*min-height:44px/);
  assert.match(css,/\.cp-pos-btn\.is-soft\{[^}]*min-height:40px/);
  assert.match(css,/\.ct-prop input\[type=text\]\{[^}]*min-height:48px/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{[^}]*\.cp-pos-btn/);
  assert.match(css,/body\.reduce-motion :is\([^)]*\.cp-pos-btn\)\{transition:none\}/);
});

/* ---------- pour de bon : les feuilles tournent dans un DOM minimal (tests/mini-dom.cjs), avec un faux serveur ---------- */
const {creerDocument,Event:Ev,CustomEvent:CEv}=require('./mini-dom.cjs');
const tick=async(n=8)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};
function mondeDom({href='https://oceanbuddy.app/',routes={},natif=null,stock={}}={}){
  const u=new URL(href),appels=[],corps=[];
  const document=creerDocument();document.body.classList.add('reduce-motion');
  const store=init=>{const m=new Map(Object.entries(init));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const ctx={document,location:{protocol:u.protocol,hostname:u.hostname,search:u.search},sessionStorage:store({}),localStorage:store(stock),console,URL,Intl,Promise,setTimeout,clearTimeout,
    crypto:require('node:crypto').webcrypto,encodeURIComponent,Event:Ev,CustomEvent:CEv,navigator:{},requestAnimationFrame:f=>setTimeout(f,0),
    fetch:async(url,o)=>{const k=(o&&o.method||'GET')+' '+url;appels.push(k);const b=o&&o.body?JSON.parse(o.body):null;if(b)corps.push(b);
      const f=routes[k];const [status,data]=f?f(b):[404,{error:'not_found'}];return {status,json:async()=>data};}};
  if(natif)ctx.OceanMobile=natif;
  ctx.window=ctx;ctx.globalThis=ctx;
  vm.createContext(ctx);
  for(const f of ['community-model.js','apports-model.js','propositions-model.js','contrib.js','proposer.js'])vm.runInContext(read(f),ctx);
  const $=s=>document.querySelector(s);
  const ecrire=(s,v)=>{const i=$(s);i.value=v;i.dispatchEvent(new Ev('input',{bubbles:true}));};
  const remplir=()=>{ecrire('#cpNom','Pointe des Ancres');ecrire('#cpPays','Maroc');$('[data-cp-acts] [data-v=surf]').click();$('[data-cp-g="origine"] [data-v=local]').click();
    ecrire('#cpDesc','Une petite pointe au nord du village, à vingt minutes à pied.');};
  return {ctx,C:ctx.OceanContrib,document,$,ecrire,remplir,appels,corps};
}
const PROCHE={id:'anchor-point',nom:'Anchor Point'};
const routesOuvert=()=>({'GET /api/v1/propositions/etat':()=>[200,{ouvert:true}],
  'POST /api/v1/propositions':b=>b.confirme===true?[201,{id:b.id,etat:'attente',proche:PROCHE}]:[200,{enregistre:false,proche:PROCHE}]});

test('pour de bon : « existe peut-être déjà », puis la confirmation envoie la même proposition, avec confirme:true', async()=>{
  const m=mondeDom({routes:routesOuvert()});
  assert.equal(await m.C.proposerSpot(),true);
  assert.ok(m.$('.ct-wrap .ct-prop'),'le formulaire est ouvert');
  m.remplir();
  m.$('.ct-prop .avis-send').click();await tick();
  assert.equal(m.corps.length,1);assert.equal(m.corps[0].confirme,undefined,'pas de confirmation au premier envoi');
  const box=m.$('.ct-prop .avis-alert');
  assert.equal(box.hidden,false);assert.match(box.textContent,/existe peut-être déjà : Anchor Point/);
  assert.equal(m.$('.ct-prop .avis-send').hidden,true,'un seul bouton « envoyer » à la fois');
  assert.equal(m.ctx.localStorage.getItem('ob_propositions_miennes'),null,'rien d’enregistré : pas de drapeau');
  m.$('[data-cp-confirme]').click();await tick();
  assert.equal(m.corps.length,2);
  assert.equal(m.corps[1].confirme,true);assert.equal(m.corps[1].id,m.corps[0].id,'même identifiant : jamais de doublon');
  assert.deepEqual({...m.corps[1],confirme:undefined},{...m.corps[0],confirme:undefined});
  assert.ok(m.$('.ct-wrap .avis-merci'),'merci');
  assert.equal(m.ctx.localStorage.getItem('ob_propositions_miennes'),'1');
  // Une modification après le rappel le retire et rend le bouton du formulaire.
  const n=mondeDom({routes:routesOuvert()});await n.C.proposerSpot();n.remplir();n.$('.ct-prop .avis-send').click();await tick();
  n.ecrire('#cpNom','Pointe des Ancres Nord');
  assert.equal(n.$('.ct-prop .avis-alert').hidden,true);assert.equal(n.$('.ct-prop .avis-send').hidden,false);
});

test('pour de bon : le brouillon revient après fermeture (mêmes champs, même identifiant), en mémoire seulement', async()=>{
  const m=mondeDom({routes:routesOuvert()});
  await m.C.proposerSpot();m.remplir();
  m.$('.ct-prop .avis-send').click();await tick();
  const id=m.corps[0].id;
  m.$('[data-ct-close]').click();
  assert.equal(m.$('.ct-wrap'),null,'feuille fermée');
  await m.C.proposerSpot();
  assert.equal(m.$('#cpNom').value,'Pointe des Ancres');assert.equal(m.$('#cpPays').value,'Maroc');
  assert.match(m.$('#cpDesc').value,/vingt minutes/);
  assert.equal(m.$('[data-cp-acts] [data-v=surf]').getAttribute('aria-checked'),'true');
  assert.equal(m.$('[data-cp-g="origine"] [data-v=local]').getAttribute('aria-checked'),'true');
  m.$('.ct-prop .avis-send').click();await tick();
  assert.equal(m.corps[1].id,id);
  // Envoyée : le brouillon est oublié.
  m.$('[data-cp-confirme]').click();await tick();m.$('[data-ct-close]').click();
  await m.C.proposerSpot();
  assert.equal(m.$('#cpNom').value,'');
});

test('pour de bon, app iPhone : un 422 est montré sous le champ visé par le serveur', async()=>{
  const natif={native:true,capabilities:{account:true},account:{request:async(path,o)=>{
    if(path==='/propositions/etat')return {ouvert:true};
    if(path==='/propositions')throw Object.assign(new Error('texte_refuse'),{code:'texte_refuse',status:422,raison:'court',champ:'pays'});
    throw Object.assign(new Error('not_found'),{code:'not_found',status:404});}}};
  const m=mondeDom({href:'capacitor://localhost/',natif});
  assert.equal(await m.C.proposerSpot(),true);
  m.remplir();m.$('.ct-prop .avis-send').click();await tick();
  assert.equal(m.$('[data-err="pays"]').hidden,false,'sous « Pays »');
  assert.equal(m.$('[data-err="description"]').hidden,true,'pas sous la description');
  assert.equal(m.$('#cpPays').getAttribute('aria-invalid'),'true');
});

test('« Mes propositions » : compte connecté + drapeau local, même service fermé, aucun appel avant le geste', async()=>{
  const LIEE={oceanbuddy_sync_v1:JSON.stringify({linked:true}),ob_propositions_miennes:'1'};
  const liste=[{id:'n_0001abcdefabcdef',nom:'Plage de Mirleft',pays:'Maroc',lieu:'Tiznit',etat:'retenue',activites:['surf'],origine:'local',description:'Trois petites plages.',creeLe:'2026-12-01'}];
  let retiree=false;
  const routes={'GET /api/v1/propositions/etat':()=>[200,{ouvert:false}],
    'GET /api/v1/propositions/miennes':()=>[200,{ouvert:false,propositions:retiree?[]:liste}],
    'POST /api/v1/propositions/retirer':()=>{retiree=true;return [200,{ok:true,etat:'retiree'}];}};
  for(const [stock,href,attendu] of [[LIEE,'https://oceanbuddy.app/',true],[{oceanbuddy_sync_v1:LIEE.oceanbuddy_sync_v1},'https://oceanbuddy.app/',false],
    [{ob_propositions_miennes:'1'},'https://oceanbuddy.app/',false],[{oceanbuddy_sync_v1:'{"linked":false}',ob_propositions_miennes:'1'},'https://oceanbuddy.app/',false],[LIEE,'https://ocean-buddy.pages.dev/',false]]){
    const m=mondeDom({stock,href,routes});
    assert.equal(m.C.miennesPossibles(),attendu,JSON.stringify([stock,href]));
    assert.equal(m.C.mesPropositions(),attendu);
    if(!attendu)assert.deepEqual(m.appels,[],'aucun appel');
  }
  const m=mondeDom({stock:LIEE,routes});
  assert.deepEqual(m.appels,[],'rien au chargement');
  assert.equal(m.C.miennesPossibles(),true);assert.deepEqual(m.appels,[],'la question ne coûte aucun appel');
  let evts=0;m.document.addEventListener('ob:propositions-miennes',()=>evts++);
  m.C.mesPropositions();await tick();
  assert.deepEqual(m.appels,['GET /api/v1/propositions/miennes'],'ni état du service, ni profil');
  assert.match(m.$('.cp-list').textContent,/Plage de Mirleft/);
  m.$('[data-cp-retirer]').click();m.$('[data-cp-oui]').click();await tick();
  assert.deepEqual(m.appels.slice(1),['POST /api/v1/propositions/retirer','GET /api/v1/propositions/miennes']);
  assert.equal(m.ctx.localStorage.getItem('ob_propositions_miennes'),null,'liste vide : le drapeau tombe');
  assert.equal(evts,1);assert.equal(m.C.miennesPossibles(),false);
  // community.js : la ligne est rendue sans appel, et suit le drapeau.
  const c=code('community.js');
  assert.match(c,/\$\{miennesRow\(\)\}/);
  assert.match(c,/if\(!C\|\|typeof C\.miennesPossibles!=='function'\|\|!PM\|\|!C\.miennesPossibles\(\)\)return '';/);
  assert.match(c,/if\(e\.target\.closest\('\[data-pn-miennes\]'\)\)\{window\.OceanContrib\?\.mesPropositions\?\.\(\);return;\}/);
  assert.match(c,/document\.addEventListener\('ob:propositions-miennes'/);
});
