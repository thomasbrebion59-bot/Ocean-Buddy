'use strict';
// « Ajouté par les membres » sur la fiche d'un spot : écran (contrib.js, contrib.css), crochet (community.js), chemins de l'app iPhone.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const code=f=>read(f).replace(/\/\*[\s\S]*?\*\//g,'');

/* contrib.js dans un DOM minimal : une boîte #spotFeedback, un faux serveur, une adresse au choix. */
function monde({href='https://oceanbuddy.app/',etat={ouvert:false},liste=null,mobile,panne=false}={}){
  const u=new URL(href),appels=[];
  const noeud=()=>({id:'',hidden:false,innerHTML:'',parentNode:null,dataset:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},setAttribute(){},addEventListener(){},append(){},remove(){},querySelector:()=>null,querySelectorAll:()=>[]});
  const box=noeud();box.firstChild=null;box.prepend=n=>{n.parentNode=box;box.firstChild=n;};
  let apports=null;
  const document={documentElement:{lang:'fr'},body:{classList:{contains:()=>false},append(){}},activeElement:null,addEventListener(){},
    createElement:()=>noeud(),querySelector:s=>s==='#spotApports'?apports:s==='#spotFeedback'?box:null,querySelectorAll:()=>[]};
  const origPrepend=box.prepend;box.prepend=n=>{origPrepend(n);if(n.id==='spotApports')apports=n;};
  const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
  const ctx={document,location:{protocol:u.protocol,hostname:u.hostname,search:u.search},sessionStorage:store(),localStorage:store(),console,URL,Intl,Promise,setTimeout,
    crypto:{getRandomValues:b=>b},encodeURIComponent,
    fetch:async(url,o)=>{appels.push((o&&o.method||'GET')+' '+url);if(panne)throw Error('réseau');const d=url.endsWith('/apports/etat')?etat:url.includes('/apports?spot=')?liste:null;
      return {status:d?200:404,json:async()=>d};}};
  ctx.window=ctx;ctx.globalThis=ctx;if(mobile)ctx.OceanMobile=mobile;
  vm.createContext(ctx);
  for(const f of ['community-model.js','apports-model.js','profil-model.js','contrib.js'])vm.runInContext(read(f),ctx);
  return {ctx,box,appels,get noeud(){return apports;}};
}
const attendre=()=>new Promise(r=>setTimeout(r,20));

test('fermé par défaut : aucun appel hors du site, de l’app avec compte ou de l’essai local',async()=>{
  for(const href of ['https://ocean-buddy.pages.dev/','https://thomasbrebion59-bot.github.io/Ocean-Buddy/','http://oceanbuddy.app/','http://localhost:9851/','http://127.0.0.1:9851/?avis=essai','https://example.com/?apports=essai','capacitor://localhost/']){
    const m=monde({href});
    assert.equal(m.ctx.OceanContrib.possible(),false,href);
    await m.ctx.OceanContrib.mountSpot('hossegor',m.box);await attendre();
    assert.deepEqual(m.appels,[],href);
    assert.equal(m.noeud.hidden,true);assert.equal(m.noeud.innerHTML,'');
  }
  for(const href of ['https://oceanbuddy.app/','http://localhost:9851/?apports=essai','http://127.0.0.1:9851/?spot=hossegor&apports=essai'])
    assert.equal(monde({href}).ctx.OceanContrib.possible(),true,href);
  /* App iPhone : seulement avec la capacité « account » (plugin natif) ; les apps plus anciennes ne demandent rien. */
  assert.equal(monde({href:'capacitor://localhost/',mobile:{native:true,capabilities:{account:true},account:{request:async()=>({ouvert:false})}}}).ctx.OceanContrib.possible(),true);
  assert.equal(monde({href:'capacitor://localhost/',mobile:{native:true,capabilities:{account:false}}}).ctx.OceanContrib.possible(),false);
});

test('serveur fermé : une seule question par visite, rien d’affiché, aucune liste demandée',async()=>{
  for(const etat of [{ouvert:false},null,{ouvert:'true'},{}]){
    const m=monde({etat});
    await m.ctx.OceanContrib.mountSpot('hossegor',m.box);await attendre();
    await m.ctx.OceanContrib.mountSpot('biarritz',m.box);await attendre();
    assert.deepEqual(m.appels,['GET /api/v1/apports/etat'],JSON.stringify(etat));
    assert.equal(m.noeud.hidden,true);assert.equal(m.noeud.innerHTML,'');
  }
});

test('panne passagère : rien d’affiché, pas de réponse retenue pour la visite, au plus un nouvel essai par minute',async()=>{
  const m=monde({etat:{ouvert:true},panne:true});
  await m.ctx.OceanContrib.mountSpot('hossegor',m.box);await attendre();
  assert.deepEqual(m.appels,['GET /api/v1/apports/etat']);
  assert.equal(m.noeud.hidden,true);
  /* Dans la minute : aucune nouvelle demande, quelle que soit la fiche. */
  await m.ctx.OceanContrib.mountSpot('biarritz',m.box);await attendre();
  await m.ctx.OceanContrib.mountSpot('hossegor',m.box);await attendre();
  assert.equal(m.appels.length,1);
  const js=code('contrib.js');
  assert.match(js,/const passager=s=>s===0\|\|s===429\|\|\(s>=500&&s!==503\);/);
  assert.match(js,/if\(passager\(r\.status\)\)\{etatP=null;etatApres=Date\.now\(\)\+60000;\}/);
});

test('codes d’erreur : jamais une propriété héritée ; l’app iPhone transmet la raison d’un texte refusé',()=>{
  const A=require('../apports-model.js');
  for(const c of ['constructor','toString','__proto__','hasOwnProperty']){
    for(const s of [400,403,404,409,422,503]){const i=A.issue(s,{error:c});assert.equal(typeof i.message,'string',c+' '+s);assert.ok(i.message.length>3);}
  }
  const src=read('mobile/client.js');
  assert.match(src,/if\(out&&typeof out\.raison==='string'&&\/\^\[a-z_\]\{1,40\}\$\/\.test\(out\.raison\)\)e\.raison=out\.raison;/);
  assert.match(code('contrib.js'),/typeof e\.raison==='string'\?\{raison:e\.raison\}/);
});

test('feuilles : jamais deux à la fois, erreurs annoncées, brouillon en mémoire seulement',()=>{
  const js=code('contrib.js');
  /* La feuille du compte s'ouvre APRÈS la fermeture de celle-ci (elle serait cachée derrière sinon). */
  assert.match(js,/\[data-ct-compte\]'\)\)\{fermer\(true\);try\{window\.OceanAccount\.open\(\);/);
  assert.equal((js.match(/class="avis-err" role="alert"/g)||[]).length,9,'+ explication et bonne foi du signalement « Contenu illégal », + question d’âge');
  assert.match(js,/aria-describedby="ctTexteErr"/);assert.match(js,/ta\.setAttribute\('aria-invalid','true'\)/);
  for(const g of ['aria-label="${esc(question)}"','aria-label="${esc(f.titre)}"','aria-labelledby="ctSheetT"'])assert.ok(js.includes('role="radiogroup" '+g),g);
  assert.match(js,/let brouillon=null;/);
  assert.ok(!/Storage\.setItem\([^)]*(texte|brouillon)/.test(js),'le brouillon ne quitte pas la mémoire');
  assert.match(js,/opener&&opener\.isConnected\?opener:/);
});

test('serveur ouvert : la section s’affiche, les textes des membres sont échappés, rien sans date de vérification',async()=>{
  const A={id:'c_'+'a'.repeat(16),type:'commentaire',rubrique:null,nature:null,origine:null,texte:'<img src=x onerror=alert(1)> beau spot',
    auteur:{h:'0f1e2d3c4b5a69788796',pseudo:null,verifie:false},date:'2026-12-13',verifieLe:'2026-12-14',mercis:0,monMerci:false,mien:false};
  const m=monde({etat:{ouvert:true},liste:{spot:'hossegor',ouvert:true,total:{info:0,commentaire:2},apports:[A,{...A,id:'c_'+'b'.repeat(16),texte:'Jamais relu',verifieLe:null}],suite:null}});
  await m.ctx.OceanContrib.mountSpot('hossegor',m.box);await attendre();
  assert.deepEqual(m.appels,['GET /api/v1/apports/etat','GET /api/v1/apports?spot=hossegor']);
  assert.equal(m.noeud.hidden,false);
  const html=m.noeud.innerHTML;
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; beau spot'),'texte échappé');
  assert.ok(!html.includes('<img'),'aucune balise venue d’un membre');
  assert.ok(!html.includes('Jamais relu'),'pas d’apport sans vérification');
  assert.ok(html.includes('Ajouté par les membres')&&html.includes('Vérifié le 14 déc. 2026')&&html.includes('Un membre'));
  assert.equal((html.match(/class="ct-card"/g)||[]).length,1);
  /* Liste vide : l'invitation, jamais « 0 ». */
  const v=monde({etat:{ouvert:true},liste:{spot:'biarritz',ouvert:true,total:{info:0,commentaire:0},apports:[],suite:null}});
  await v.ctx.OceanContrib.mountSpot('biarritz',v.box);await attendre();
  assert.ok(v.noeud.innerHTML.includes('Tu connais ce spot ?')&&v.noeud.innerHTML.includes('Compléter ou corriger cette fiche'));
  assert.ok(!/>\s*0\s*</.test(v.noeud.innerHTML));
  /* Réponse d'un autre spot, ou serveur en panne sur la liste : rien. */
  const x=monde({etat:{ouvert:true},liste:{spot:'biarritz',ouvert:true,apports:[A]}});
  await x.ctx.OceanContrib.mountSpot('hossegor',x.box);await attendre();
  assert.equal(x.noeud.hidden,true);
});

test('écran : tout texte venu du serveur passe par esc(), aucun stockage du texte, aucune mention d’IA',()=>{
  const js=code('contrib.js');
  /* Chaque interpolation d'un champ rendu par le serveur (ou par le modèle à partir de lui) est échappée. */
  for(const m of js.matchAll(/\$\{([^{}]*\b(?:texte|auteurNom|marque|etiquette|verifie|message|titre|libelle|detail)\b[^{}]*)\}/g))
    assert.ok(/esc\(/.test(m[1])||/^v\.(infos|commentaires|voirPlus)\?/.test(m[1].trim()),'non échappé : '+m[0].slice(0,90));
  assert.ok(!/innerHTML\s*=\s*[a-z.]*\.(texte|message)\b/.test(js));
  assert.deepEqual([...js.matchAll(/(?:local|session)Storage\.setItem\('([^']+)'/g)].map(m=>m[1]).sort(),['ob_apports_essai','ob_apports_miens','ob_signalements_miens']);
  assert.ok(!/\bIA\b|intelligence artificielle/.test(read('contrib.js')));
  /* Les libellés viennent du modèle (traduits et vérifiés par tests/community-model.test.js), pas de chaînes en dur. */
  assert.ok(!/>[A-ZÀ-Ý][a-zà-ÿ]+ [a-zà-ÿ]+[^<$]*</.test(js),'texte en dur dans un gabarit');
});

test('page : feuille de style et scripts chargés dans l’ordre, crochet unique dans community.js, jetons du thème',()=>{
  const html=read('index.html'),at=f=>html.indexOf('<script src="'+f);
  for(const f of ['community-model.js','apports-model.js','profil-model.js','contrib.js','community.js'])assert.ok(at(f)>0,f);
  assert.ok(at('community-model.js')<at('apports-model.js')&&at('apports-model.js')<at('profil-model.js')&&at('profil-model.js')<at('contrib.js')&&at('contrib.js')<at('community.js'));
  /* profil-model.js juste avant contrib.js. */
  assert.match(html,/<script src="profil-model\.js[^"]*"><\/script>\n<script src="contrib\.js/);
  assert.match(html,/<link rel="stylesheet" href="contrib\.css/);
  assert.match(html,/<link rel="stylesheet" href="avis\.css/,'la feuille reprend le cadre d’avis.css');
  const c=code('community.js');
  /* Crochets : la fiche (mountSpot), et dans Parle-nous le bloc « Tes contributions » (proposer.js : « Proposer un spot »,
     « Mes propositions » ; suivi.js : « Mes décisions », « Mes signalements », pastille ; un clic par ligne). */
  assert.equal((c.match(/OceanContrib/g)||[]).length,10);
  assert.match(c,/try\{window\.OceanContrib\?\.mountSpot\(id,box\);\}catch/);
  assert.match(c,/const C=window\.OceanContrib,PM=window\.OceanPropositionsModel;/);
  assert.match(c,/if\(p\)\{window\.OceanContrib\?\.proposerSpot\?\.\(p\);return;\}/);
  assert.ok(!code('app.js').includes('OceanContrib'),'aucun crochet dans app.js');
  const css=read('contrib.css');
  assert.ok(css.startsWith('/* @creme-tokens */'));
  for(const m of code('contrib.css').matchAll(/font:[^;}]*?(\d+(?:\.\d+)?)px/g))assert.ok(parseFloat(m[1])>=13,'texte sous 13 px : '+m[0]);
});

test('app iPhone : liste fermée des chemins, paramètres seulement pour lire les apports d’un spot',()=>{
  const src=read('mobile/client.js');
  const a=src.match(/const ACCOUNT_PATH=(\/.*\/);/),q=src.match(/const APPORTS_QUERY=(\/.*\/);/),f=src.match(/function accountPathOk\(path\)\{[\s\S]*?\n\}/);
  assert.ok(a&&q&&f);
  const ok=vm.runInNewContext(`const ACCOUNT_PATH=${a[1]},APPORTS_QUERY=${q[1]};${f[0]};accountPathOk`);
  for(const p of ['/health','/me','/sync/pull','/account','/account/export','/auth/otp/request','/apports','/apports/etat','/apports/miens','/apports/retirer','/apports/merci','/apports/signaler','/blocages',
    '/propositions','/propositions/etat','/propositions/miennes','/propositions/retirer','/decisions','/decisions/lues','/signalements',
    '/apports?spot=hossegor','/apports?spot=hossegor&type=info','/apports?spot=hossegor&apres=c_0123456789abcdef&n=10','/profil/moi'])assert.equal(ok(p),true,p);
  for(const p of ['/moderation','/moderation/page','/apports/publier','/apports/','/apports?','/apports?spot=','/apports?spot=a b','/apports?spot=a&x=1','/apports?spot=../etat','/apports?spot=a%2F..','/apports/etat?spot=a','/me?x=1',
    '/account?spot=a','/apports?spot=a&type=b&apres=c&n=1&n=2','//evil.example/apports','/apports#x',null,undefined,42,'/questions',
    '/profil','/profil/','/profil/moi/','/profil/moi?x=1','/profil?pseudo=Lea_surf','/profil/public','/profil/moix','/retours','/retours/photos',
    '/propositions/retenues','/propositions/','/propositions/etat?x=1','/propositions?pays=maroc','/propositions/mienne','/propositions/miennes/',
    '/decisions/','/decisions/lu','/decisions?x=1','/signalements/','/signalements?id=1','/retours/signaler'])assert.equal(ok(p),false,String(p));
  /* La méthode passe telle quelle à la requête native : PUT /profil/moi part avec son corps JSON. */
  assert.match(src,/async function accountRequest\(path,\{method='GET',body\}=\{\}\)/);
  assert.match(src,/CapacitorHttp\.request\(\{url:ACCOUNT_API\+path,method,headers,data,/);
  assert.match(src,/if\(!accountPathOk\(path\)\)throw accountError\('not_found',404\);/);
});

test('profil public : feuille ouverte une fois par visite depuis « Contribuer », et depuis le refus du serveur ; cases jamais cochées',()=>{
  const js=code('contrib.js');
  /* « Contribuer » passe par contribuer() : une seule question GET /profil/moi par visite (sauf panne passagère). */
  assert.match(js,/if\(open\)\{contribuer\(spot,open\.dataset\.ctOpen\|\|null,open\);return;\}/);
  assert.match(js,/if\(!P\|\|profilDemande\)return suite\(\);/);
  assert.match(js,/if\(lu\.etat!=='passager'\)profilDemande=true;/);
  assert.match(js,/if\(P\.aDemander\(lu\)\)return ouvrirProfil\(lu,suite\);/);
  assert.equal((js.match(/api\('GET','\/profil\/moi'\)/g)||[]).length,1,'un seul endroit demande le profil');
  assert.match(js,/api\('PUT','\/profil\/moi',c\.corps\)/);
  /* Refus profil_requis / regles_requises : bouton dans le message, puis retour au formulaire (brouillon en mémoire). */
  assert.match(js,/i\.etat==='profil'&&P\?`<button type="button" class="avis-btn is-soft" data-ct-profil/);
  assert.match(js,/revenir=\(\)=>ouvrirFormulaire\(spot,f\.type\)/);
  assert.match(js,/if\(P\.aDemander\(lu\)\)return ouvrirProfil\(lu,revenir\);/);
  /* Cases obligatoires jamais cochées d'avance ; erreurs liées aux champs ; Tab atteint le bloc des règles. */
  assert.ok(!/name="(age15|accord)"[^>]*checked/.test(js));
  for(const id of ['ctPseudoErr','ctAgeErr','ctAccordErr'])assert.ok(js.includes('aria-describedby="'+(id==='ctPseudoErr'?'ctPseudoAide ctPseudoErr':id)+'"'),id);
  assert.match(js,/<details class="ct-regles"><summary/);
  assert.match(js,/textarea,summary',wrap\)/);
  /* Le pseudo venu du serveur est échappé, sans traduction. */
  assert.match(js,/value="\$\{esc\(v\.pseudo\.valeur\)\}"/);
  assert.match(js,/<li \$\{NO\}>\$\{esc\(t\)\}<\/li>/);
});

test('profil public : styles (jetons, 13 px au moins, 40 px pour toucher, mouvement réduit)',()=>{
  const css=code('contrib.css');
  for(const m of css.matchAll(/--(?!t-|ui-wash|ct-mix|body)[a-z][\w-]*/g))assert.fail('jeton hors thème : '+m[0]);
  assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(css),'aucune couleur en dur');
  assert.match(css,/\.ct-regles summary\{[^}]*min-height:48px/);
  assert.match(css,/\.ct-oblig\{[^}]*min-height:44px/);
  assert.match(css,/\.ct-profil input\[type=text\]\{[^}]*min-height:48px/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{[^}]*\.ct-regles summary::after\{transition:none\}/);
  assert.match(css,/body\.reduce-motion \.ct-regles summary::after\{transition:none\}/);
});
