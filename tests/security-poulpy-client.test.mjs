/* Poulpy answers on the device: the chat never calls the network and never mentions an AI service.
   Depuis le 3 déc. 2026, la discussion est faite de poulpy-assistant.js (interface, chargé avec la page), poulpy-brain.js,
   poulpy-knowledge.js et assets/data/poulpy-lexique.js (chargés à la première ouverture). Les mêmes garanties tiennent,
   vérifiées ici sur les vrais fichiers, dans un faux DOM où tout appel réseau est noté et refusé. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const H=require('./poulpy-helpers.cjs');
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CHAT_FILES=['poulpy-assistant.js','poulpy-brain.js','poulpy-knowledge.js','poulpy-config.js','assets/data/poulpy-lexique.js'];

/* Élément factice du test des réglages (privacy.js), inchangé. */
function element(){return {textContent:'',innerHTML:'',disabled:false,hidden:true,value:'',maxLength:0,dataset:{},className:'',classList:{contains:()=>false,add(){},remove(){},toggle(){}},listeners:{},setAttribute(){},removeAttribute(){},before(){},after(){},append(){},prepend(){},replaceChildren(){},addEventListener(k,f){this.listeners[k]=f},querySelector:()=>null,querySelectorAll:()=>[],focus(){},remove(){}};}

/* Faux DOM : juste ce que la discussion utilise. */
function makeDom(onScript){
  const byId=new Map();
  class El{
    constructor(tag){this.tagName=String(tag).toUpperCase();this.children=[];this.parent=null;this.attrs={};this.listeners={};this.style={};this.dataset={};this._cls='';this._text='';this._html='';this.hidden=false;this.scrollTop=0;this.value='';}
    get className(){return this._cls;} set className(v){this._cls=String(v);}
    get classList(){const e=this,list=()=>e._cls.split(/\s+/).filter(Boolean);return {add:(...c)=>{e._cls=[...new Set(list().concat(c))].join(' ');},remove:(...c)=>{e._cls=list().filter(x=>!c.includes(x)).join(' ');},contains:c=>list().includes(c)};}
    get id(){return this._id||'';} set id(v){this._id=v;byId.set(v,this);}
    get textContent(){return this._text+this.children.map(c=>c.textContent).join('');} set textContent(v){this.children=[];this._text=String(v);}
    get innerHTML(){return this._html;} set innerHTML(v){this.children=[];this._html=String(v);this._text=String(v).replace(/<[^>]+>/g,'');}
    get childNodes(){return this.children;}
    append(...nodes){for(const n of nodes){const c=typeof n==='string'?Object.assign(new El('#text'),{_text:n}):n;c.parent=this;this.children.push(c);if(this===head&&c.tagName==='SCRIPT')onScript(c);}}
    replaceChildren(...nodes){for(const c of this.children)c.parent=null;this.children=[];this._text='';this._html='';this.append(...nodes);}
    remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}if(this._id&&byId.get(this._id)===this)byId.delete(this._id);}
    setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return k in this.attrs?this.attrs[k]:null;} hasAttribute(k){return k in this.attrs;}
    addEventListener(k,f){(this.listeners[k]=this.listeners[k]||[]).push(f);}
    click(){const e={target:this,stopPropagation(){},preventDefault(){}};for(const f of this.listeners.click||[])f(e);if(typeof this.onclick==='function')this.onclick(e);}
    querySelector(){return null;} querySelectorAll(){return [];} closest(){return null;}
    scrollTo(o){this.scrollTop=o.top;} focus(){doc.activeElement=this;}
    get offsetTop(){return 0;} get offsetHeight(){return 10;} get clientHeight(){return 400;} get scrollHeight(){return 800;}
    /* Tous les descendants (pour chercher une classe). */
    all(){return this.children.flatMap(c=>[c,...c.all()]);}
    find(cls){return this.all().filter(e=>e.classList.contains(cls));}
  }
  const head=new El('head'),body=new El('body');
  body.className='ocean-v2 reduce-motion';body.dataset.screen='home';
  const doc={head,body,activeElement:null,listeners:{},
    createElement:t=>new El(t),createTextNode:t=>Object.assign(new El('#text'),{_text:String(t)}),
    querySelector:s=>(s[0]==='#'?byId.get(s.slice(1))||null:null),querySelectorAll:()=>[],
    addEventListener(k,f){(this.listeners[k]=this.listeners[k]||[]).push(f);}};
  const mk=(tag,id,cls)=>{const e=new El(tag);e.id=id;if(cls)e.className=cls;return e;};
  const sheet=mk('div','chatSheet','chat-sheet'),msgs=mk('div','chatMsgs','chat-msgs'),quick=mk('div','chatQuick','chat-quick'),input=mk('input','chatInput'),reset=mk('button','chatReset'),status=mk('div','chatStatus');
  sheet.append(status,reset,msgs,quick,input);body.append(sheet);
  return {doc,El,byId,sheet,msgs,quick,input,reset,status};
}

/* L’app autour de la discussion : vraies données et vrais modèles, écrans notés au lieu d’être ouverts. */
function chat(opts={}){
  const D=H.data(),network=[],scripts=[],opened=[];
  const blocked=name=>function(...args){network.push([name,...args.map(String)]);throw Error('network call: '+name);};
  let ctx;
  const dom=makeDom(script=>{
    scripts.push(script.src);
    setTimeout(()=>{try{vm.runInContext(read(script.src.split('?')[0]),ctx);script.onload&&script.onload();}catch(e){script.onerror&&script.onerror(e);}},0);
  });
  const env=H.makeEnv({lang:'fr'});
  ctx=vm.createContext({document:dom.doc,console,setTimeout,clearTimeout,Promise,Intl,Date,Math,JSON,Object,Array,Set,Map,String,Number,RegExp,Error,
    fetch:blocked('fetch'),XMLHttpRequest:blocked('XMLHttpRequest'),WebSocket:blocked('WebSocket'),EventSource:blocked('EventSource'),Image:blocked('Image'),
    navigator:{sendBeacon:blocked('sendBeacon')},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},matchMedia:()=>({matches:false}),
    SPOTS:D.spots,chosenLevel:opts.level||null,activeSport:null,userName:'Explorateur',favs:new Set(),xp:120,currentSpot:null,spotCountry:null,
    BIOZONE:D.app.BIOZONE,SPOT_ZONE:D.app.SPOT_ZONE,dangerGauge:D.app.dangerGauge,countryEmergency:D.app.countryEmergency,isInland:env.inland,
    openChat(){dom.sheet.classList.add('open');},closeChat(){dom.sheet.classList.remove('open');opened.push(['close']);},toast:m=>opened.push(['toast',m]),octoTag:()=>'<svg></svg>',
    spotPhotoUrl:id=>'assets/spots/thumbs/'+id+'.webp',openSpot:id=>opened.push(['spot',id]),showDetailCat:t=>opened.push(['tab',t]),go:s=>opened.push(['screen',s]),openSettings:()=>opened.push(['settings']),
    SpotDataModel:H.SDM,SpotRank:H.Rank,SpotFitModel:H.Fit,ConditionsModel:H.CondModel,CulturesModel:H.CM,OCEAN_SEASONS:D.seasons,OCEAN_PHOTO_SCORES:D.photoScores,
    /* Chargeurs de l’app (fichiers locaux) : ici, ils posent les données sans réseau. */
    OceanSpotData:{load:k=>{if(k==='lite')ctx.OCEAN_CLIMATE_LITE=D.lite;if(k==='climate')ctx.OCEAN_CLIMATE={spots:D.climate};return Promise.resolve();}},
    OceanCultures:{ensure:()=>Promise.resolve({load:()=>Promise.resolve(D.cultures.fr),loadGuide:()=>Promise.resolve(D.guide.fr),open:c=>{opened.push(['country',c]);return Promise.resolve();}}),guideLink:c=>'Le guide : '+c},
    OceanTrips:{list:()=>[],route:()=>({selected:null}),fromSpot:id=>opened.push(['trip-add',id]),openTrip:id=>opened.push(['trip',id])},
    OceanSpotGuide:{ready:()=>true,load:()=>Promise.resolve(),estimate:s=>env.budget(s)},
    OceanFieldGuide:{checklist:()=>[{label:'Lire les conditions',copy:'Consulter la hauteur et la période de la houle, le sens du vent (offshore ou onshore) et la marée avant de partir.'}]}});
  ctx.window=ctx;
  for(const name of ['poulpy-config.js','poulpy-assistant.js'])vm.runInContext(read(name),ctx);
  const bots=()=>dom.msgs.children.filter(m=>m.classList.contains('bot')&&!m.classList.contains('typing'));
  /* Attend la réponse suivante de Poulpy. */
  const answer=async(count)=>{for(let i=0;i<200;i++){if(bots().length>=count&&!dom.byId.has('typingMsg'))return bots()[count-1];await sleep(10);}throw Error('pas de réponse de Poulpy');};
  return {ctx,dom,network,scripts,opened,bots,answer};
}

test('every question is answered by the built-in guide without any network call',async()=>{
  const a=chat();
  /* Avant l’ouverture : rien n’est chargé ni affiché. */
  assert.deepEqual(a.scripts,[]);assert.equal(a.ctx.PoulpyBrain,undefined);assert.equal(a.dom.msgs.children.length,0);
  a.ctx.openChat();
  const hello=await a.answer(1);
  assert.match(hello.textContent,/Moi c’est Poulpy, le guide d’Ocean Buddy|Ici Poulpy, le guide d’Ocean Buddy/);
  /* Les trois fichiers de la discussion, et eux seuls, avec leur empreinte. */
  const v=/const POULPY_V = '([0-9a-f]+)';/.exec(read('poulpy-assistant.js'))[1];
  assert.deepEqual(a.scripts.slice().sort(),['assets/data/poulpy-lexique.js','poulpy-brain.js','poulpy-knowledge.js'].map(f=>f+'?v='+v).sort());
  a.ctx.chatSend('Quel spot pour débuter à Biarritz ?');
  const r1=await a.answer(2);
  a.ctx.chatSend('Comment observer les dauphins ?');
  const r2=await a.answer(3);
  a.ctx.chatSend('Quand partir à Hossegor ?');
  const r3=await a.answer(4);
  assert.deepEqual(a.network,[],'aucun appel réseau');
  assert.equal(a.dom.msgs.children.filter(m=>m.classList.contains('user')).length,3);
  assert.ok(r1.textContent.length>20&&r2.textContent.length>20);
  assert.match(r3.textContent,/Hossegor \(surf\).*de septembre à octobre/s,'la réponse vient des données de l’app');
  /* Le bouton d’une réponse ouvre un écran de l’app, jamais une adresse. */
  const act=r3.find('pc-act')[0];
  assert.equal(act.textContent,'Voir les saisons');act.click();
  assert.deepEqual(a.opened.slice(-3),[['close'],['spot','hossegor'],['tab','saisons']]);
  assert.deepEqual(a.network,[]);
});

test('the chat shows a typing line, then the answer, then suggestions that are always understood',async()=>{
  const a=chat({level:'debutant'});
  a.ctx.openChat();await a.answer(1);
  const chips=()=>a.dom.quick.children.map(c=>c.textContent);
  assert.ok(chips().length>=3&&chips().includes('Un spot pour débuter'));
  a.ctx.chatSend('Où partir en février pour plonger ?');
  assert.equal(a.dom.msgs.children.at(-1).textContent,'Où partir en février pour plonger ?','la question s’affiche tout de suite');
  assert.equal(a.dom.quick.children.length,0,'les anciennes suggestions disparaissent');
  await Promise.resolve();await Promise.resolve();
  assert.ok(a.dom.byId.has('typingMsg'),'« Poulpy écrit… » pendant la réponse');
  assert.equal(a.dom.byId.get('typingMsg').getAttribute('aria-hidden'),'true','l’indicateur n’est pas annoncé');assert.equal(a.dom.msgs.getAttribute('aria-busy'),'true');
  assert.match(a.dom.byId.get('typingMsg').textContent,/Poulpy écrit…/);
  const r=await a.answer(2);
  assert.ok(!a.dom.byId.has('typingMsg'));assert.equal(a.dom.msgs.getAttribute('aria-busy'),'false');
  const cards=r.find('pc-card');
  assert.equal(cards.length,3);
  /* Le nom de la carte est son contenu entier, précédé de « Ouvrir la fiche : » : aucun aria-label ne le remplace. */
  for(const c of cards){assert.equal(c.tagName,'BUTTON');assert.equal(c.getAttribute('aria-label'),null);assert.match(c.textContent,/^Ouvrir la fiche : .+ en février/);assert.equal(c.find('sr-only').length,1);assert.match(c.find('pc-card-ph')[0].children[0].src,/^assets\/spots\/thumbs\//);}
  cards[0].click();assert.equal(a.opened.at(-1)[0],'spot');
  /* Une suggestion touchée est envoyée avec son intention : elle est toujours comprise. */
  const next=a.dom.quick.children.find(c=>c.textContent==='D’autres idées');
  assert.ok(next,'suggestions après la réponse : '+chips().join(' | '));
  for(const c of a.dom.quick.children){assert.equal(c.tagName,'BUTTON');assert.equal(c.getAttribute('translate'),'no');}
  next.click();
  const more=await a.answer(3);
  assert.equal(more.find('pc-card').length,3);
  assert.notDeepEqual(more.find('pc-card').map(c=>c.textContent),cards.map(c=>c.textContent));
  /* Nouvelle discussion : tout repart de l’accueil. */
  a.dom.reset.click();
  for(let i=0;i<100&&a.bots().length!==1;i++)await sleep(10);
  assert.equal(a.dom.msgs.children.length,1);assert.match(a.dom.msgs.children[0].textContent,/le guide d’Ocean Buddy/);
  assert.deepEqual(a.network,[]);
});

test('what the user types is shown as text, never as markup, and is never re-translated',async()=>{
  const a=chat();
  a.ctx.openChat();await a.answer(1);
  const evil='<img src=x onerror=alert(1)> Hossegor';
  a.ctx.chatSend(evil);
  const r=await a.answer(2);
  const bubble=a.dom.msgs.children.filter(m=>m.classList.contains('user'))[0].children[0];
  assert.equal(bubble.textContent,evil);assert.equal(bubble.innerHTML,'','posé par textContent, pas par innerHTML');
  assert.equal(bubble.getAttribute('translate'),'no');assert.ok(bubble.hasAttribute('data-no-i18n'));
  for(const e of a.dom.msgs.all())assert.doesNotMatch(e.innerHTML,/<img|onerror|<script/i);
  assert.equal(r.find('pc-stack')[0].getAttribute('translate'),'no','une réponse déjà écrite dans la langue n’est pas retraduite');
  /* Question trop longue : refusée, rien n’est envoyé. */
  const before=a.dom.msgs.children.length;
  a.ctx.chatSend('a'.repeat(501));
  assert.equal(a.dom.msgs.children.length,before);assert.deepEqual(a.opened.at(-1),['toast','Raccourcis ta question à 500 caractères.']);
  /* Saisie : envoyée puis vidée. */
  a.dom.input.value='merci';a.ctx.chatSendInput();assert.equal(a.dom.input.value,'');
  await a.answer(3);
  assert.deepEqual(a.network,[]);
});

/* v19, dernières corrections : une réponse de sécurité est souvent plus haute que la zone visible (jusqu’à 519 px pour 322 px visibles
   à 375 × 667) ; son bouton d’appel se place dans la bulle, juste sous la première phrase (sous la consigne pour le repli prudent),
   pour être vu sans défiler. Les autres boutons restent à la fin ; une réponse ordinaire garde les siens à la fin. */
test('safety answers show their call button right under their first sentence',async()=>{
  const a=chat();
  a.ctx.openChat();await a.answer(1);
  const early=(r,after)=>{
    const bubble=r.find('bubble2')[0],kids=bubble.children,i=kids.findIndex(k=>k.classList.contains('pc-call-early'));
    assert.equal(i,after,'le bouton d’appel suit la phrase '+after);
    assert.ok(kids.slice(0,i).every(k=>k.tagName==='P'));
    const call=kids[i].children[0];assert.equal(call.tagName,'A');assert.match(call.getAttribute('href')||call.href,/^tel:\d+/);
    /* Le bouton d’appel n’est pas répété en bas de la réponse. */
    for(const row of r.find('pc-actions').filter(x=>!x.classList.contains('pc-call-early')))assert.ok(!row.find('is-call').length);
  };
  a.ctx.chatSend('mon frère se noie');early(await a.answer(2),1);
  a.ctx.chatSend('ma grand-mère s’étouffe à Málaga');early(await a.answer(3),1);
  a.ctx.chatSend('j’ai écrit des lettres pour ma famille');early(await a.answer(4),1);
  a.ctx.chatSend('il y a eu un accident devant l’hôtel');early(await a.answer(5),2);
  /* Une réponse ordinaire : ses boutons restent à la fin, aucun bouton d’appel dans la bulle. */
  a.ctx.chatSend('Quand partir à Hossegor ?');const r=await a.answer(6);
  assert.equal(r.find('pc-call-early').length,0);assert.ok(r.find('pc-actions').length);
  assert.match(read('poulpy-chat.css'),/\.bubble2 \.pc-call-early\{margin:10px 0 2px\}/);
  assert.deepEqual(a.network,[]);
});

test('no consent card, no service address and no AI wording in the chat code',()=>{
  const a=chat();
  assert.ok(!a.dom.sheet.all().some(e=>e.className==='ai-consent'));
  assert.equal(a.ctx.POULPY_CONFIG.endpoint,'');
  for(const name of [...CHAT_FILES,'privacy.js']){
    const code=read(name);
    assert.doesNotMatch(code,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|import\(|netlify\.app|openai|anthropic|api\.[a-z-]+\.(com|ai|io)/i,name);
    /* Les mots que Poulpy doit comprendre (« tu es une IA ? ») sont des motifs ; aucun texte affiché ne parle d’IA. */
    const shown=code.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/(?![*\/])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^\/\\\n])+\/[a-z]*/g,'');
    assert.doesNotMatch(shown,/Poulpy IA|\bIA\b|\bAI\b|intelligence artificielle|artificial intelligence|inteligencia artificial|chatbot|\bGPT\b|\bLLM\b/,name);
  }
  /* L’adresse des fichiers chargés à la demande est locale, et leur empreinte est celle de scripts/version-assets.py. */
  const assistant=read('poulpy-assistant.js'),h=createHash('sha256');
  for(const f of ['poulpy-brain.js','poulpy-knowledge.js','assets/data/poulpy-lexique.js']){h.update(f.split('/').pop());h.update(readFileSync(new URL('../'+f,import.meta.url)));}
  assert.match(assistant,new RegExp("const POULPY_V = '"+h.digest('hex').slice(0,12)+"';"),'relancer python3 scripts/version-assets.py');
  assert.doesNotMatch(assistant,/inject\('https?:/);
});

test('the AI choice is gone from the settings and only the local erase remains',()=>{
  /* « Effacer » se range sous « Réinitialiser ma progression » (rubrique « Mes données ») : after, sinon before. */
  const added=[];const doc={querySelector:()=>({before:e=>added.push(e),after:e=>added.push(e)}),createElement:()=>element()};
  vm.runInNewContext(read('privacy.js'),{document:doc,window:{},localStorage:{length:0},toast(){}});
  assert.deepEqual(added.map(e=>e.textContent),['Effacer toutes mes données sur cet appareil']);
});
