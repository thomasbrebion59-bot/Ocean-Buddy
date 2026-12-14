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
  assert.ok(!/(local|session)Storage/.test(js));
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
  assert.match(c,/if\(!ok\)\{slot\.hidden=true;slot\.innerHTML='';return;\}/);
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
