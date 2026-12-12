/* « Ce qu'on en dit en ligne » : chargement paresseux, aucun bloc sans avis, liens https seulement, rendu échappé. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const ROOT=path.join(__dirname,'..');
const M=require('../avis-en-ligne-model.js');
const DATA=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/spots/retours-en-ligne.json'),'utf8'));
const GLUE=fs.readFileSync(path.join(ROOT,'avis-en-ligne.js'),'utf8');
const MODEL_SRC=fs.readFileSync(path.join(ROOT,'avis-en-ligne-model.js'),'utf8');
const avecAvis=Object.keys(DATA).find(k=>DATA[k].length>=3);
const sansAvis=Object.keys(DATA).find(k=>!DATA[k].length);
const flush=()=>new Promise(r=>setTimeout(r,0));

/* Page minimale : juste ce que lit avis-en-ligne.js (aperçu d'Explorer, page Conditions de la fiche, événements). */
function page(){
  const fetches=[],listeners={},poses=[];
  const el=()=>{const e={attrs:{},dataset:{},children:[],innerHTML:'',hidden:false,
    setAttribute(k,v){this.attrs[k]=v;},append(c){this.children.push(c);poses.push(c);},remove(){this.removed=true;},
    querySelector(sel){if(sel==='[data-ael-tous]')return /data-ael-tous/.test(this.innerHTML)?{addEventListener(){}}:null;return null;}};return e;};
  const card=el();card.dataset.spot='';
  card.querySelector=sel=>{
    if(sel==='.ael-carte')return poses.find(b=>b.className==='ael-carte'&&!b.removed)||null;
    if(sel==='.omap-card-actions')return {before(b){poses.push(b);}};
    return null;
  };
  const meteo=el();
  const document={documentElement:{lang:'fr'},
    createElement:()=>el(),
    getElementById:id=>id==='dEnLigne'?poses.find(b=>b.id==='dEnLigne'&&!b.removed)||null:null,
    querySelector:sel=>/meteo/.test(sel)?meteo:null,
    addEventListener:(n,f)=>{(listeners[n]=listeners[n]||[]).push(f);}};
  const json=JSON.stringify(DATA);
  const window={document,OB_I18N:{lang:'fr'}};
  const ctx={window,document,console,URL,Promise,setTimeout,requestAnimationFrame:f=>f(),
    fetch:u=>{fetches.push(u);return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve(JSON.parse(json))});}};
  window.fetch=ctx.fetch;
  vm.createContext(ctx);
  vm.runInContext(MODEL_SRC,ctx);
  vm.runInContext(GLUE,ctx);
  const emit=(n,detail)=>(listeners[n]||[]).forEach(f=>f({detail}));
  return {ctx,api:window.OceanAvisEnLigne,card,meteo,fetches,poses,emit};
}

test('chargement paresseux : rien au démarrage, une seule lecture ensuite',async()=>{
  const p=page();
  await flush();
  assert.equal(p.fetches.length,0,'aucune lecture au chargement du script');
  p.card.dataset.spot=avecAvis;p.api.carte(p.card,avecAvis);
  p.emit('ocean:fiche',{id:avecAvis});
  p.emit('ocean:fiche',{id:sansAvis});
  await flush();await flush();
  assert.equal(p.fetches.length,1,'une seule lecture pour plusieurs demandes');
  assert.match(p.fetches[0],/^assets\/spots\/retours-en-ligne\.json\?v=[0-9a-f]{12}$/);
  /* Ni index.html, ni le service worker, ni le démarrage ne lisent le fichier. */
  for(const f of ['index.html','sw.js','app.js','home-feed.js'])assert.ok(!fs.readFileSync(path.join(ROOT,f),'utf8').includes('retours-en-ligne'),f);
});

test('chargeur : promesse gardée, échec oublié',async()=>{
  let n=0,ok=false;
  const c=M.chargeur(()=>{n++;return Promise.resolve(ok?{ok:true,json:()=>Promise.resolve({a:[{phrase:'x',theme:'danger',sources:[],date:null}]})}:{ok:false,status:503});},'u');
  assert.equal(n,0);
  assert.deepEqual(await c.pour('a'),[]);
  assert.equal(n,1);
  ok=true;
  assert.equal((await c.pour('a')).length,1);
  await c.pour('a');await c.pour('b');
  assert.equal(n,2,'relu une fois après l’échec, puis plus jamais');
});

test('aucun bloc sans avis, ni dans Explorer ni dans la fiche',async()=>{
  assert.ok(sansAvis,'le fichier a des spots sans avis');
  assert.equal(M.carteHtml([],'fr'),'');
  assert.equal(M.sectionHtml([],'fr'),'');
  const p=page();
  p.card.dataset.spot=sansAvis;p.api.carte(p.card,sansAvis);
  p.card.dataset.spot='inconnu';p.api.carte(p.card,'inconnu');
  p.emit('ocean:fiche',{id:sansAvis});
  await flush();await flush();
  assert.equal(p.poses.length,0);
  /* Avec avis : un bloc dans l'aperçu, une section dans la fiche, rien en double. */
  p.card.dataset.spot=avecAvis;p.api.carte(p.card,avecAvis);p.api.carte(p.card,avecAvis);
  p.emit('ocean:fiche',{id:avecAvis});
  await flush();await flush();
  assert.equal(p.poses.filter(b=>b.className==='ael-carte').length,1);
  assert.equal(p.poses.filter(b=>b.id==='dEnLigne').length,1);
  /* L'aperçu a changé de spot pendant la lecture : rien n'est posé sur l'autre spot. */
  const q=page();q.card.dataset.spot=avecAvis;q.api.carte(q.card,avecAvis);q.card.dataset.spot=sansAvis;
  await flush();await flush();
  assert.equal(q.poses.length,0);
  assert.ok(!/0 avis/.test(M.carteHtml(M.points(DATA[avecAvis]),'fr')));
});

test('aperçu : un ou deux points, chacun avec sa source et sa date, puis « Voir les N avis »',()=>{
  const pts=M.points(DATA[avecAvis]);
  const h=M.carteHtml(pts,'fr');
  const n=(h.match(/class="ael-point"/g)||[]).length;
  assert.ok(n>=1&&n<=2);
  assert.match(h,/Ce qu&#39;on en dit en ligne/);
  assert.match(h,new RegExp(`Voir les ${pts.length} avis`));
  assert.match(h,/Résumé par l&#39;équipe d&#39;après/);
  assert.equal(M.voirTous('fr',1),"Voir l'avis");
  assert.equal(M.voirTous('en',4),'See all 4 reviews');
  assert.equal(M.voirTous('es',4),'Ver las 4 opiniones');
  for(const k of ['titre','voirN','voir1','dapres',...M.THEMES.map(x=>'th.'+x)])for(const l of M.LANGS)assert.ok(M.TXT[l][k],`${l} ${k}`);
  assert.equal(M.dateClair('2025-12','fr'),'décembre 2025');
  assert.equal(M.dateClair('2025-12','en'),'December 2025');
  assert.equal(M.dateClair('2023','es'),'2023');
  assert.equal(M.dateClair(null,'fr'),'');
});

test('fiche : tous les points, groupés par thème',()=>{
  for(const id of Object.keys(DATA)){
    const pts=M.points(DATA[id]);if(!pts.length)continue;
    const h=M.sectionHtml(pts,'fr');
    assert.equal((h.match(/class="ael-point"/g)||[]).length,DATA[id].length,id);
    assert.equal((h.match(/class="ael-groupe"/g)||[]).length,new Set(pts.map(p=>p.theme)).size,id);
  }
});

test('liens : https seulement',()=>{
  for(const bad of ['http://a.fr','javascript:alert(1)','data:text/html,x','//a.fr','https:/a','ftp://a',' javascript:x','',null,42])assert.equal(M.urlSure(bad),'',String(bad));
  assert.equal(M.urlSure('https://exemple.fr/a?b=1'),'https://exemple.fr/a?b=1');
  const pts=M.points([{phrase:'P',theme:'danger',date:null,sources:[{titre:'T1',auteur:'A1',url:'http://x.fr'},{titre:'T2',auteur:'A2',url:'javascript:alert(1)'},{titre:'T3',auteur:'A3',url:'https://ok.fr'}]}]);
  const h=M.sectionHtml(pts,'fr');
  const hrefs=[...h.matchAll(/href="([^"]*)"/g)].map(m=>m[1]);
  assert.deepEqual(hrefs,['https://ok.fr/']);
  assert.match(h,/T1, A1/,'une source sans https reste lisible, sans lien');
  /* Tout le fichier : chaque lien produit commence par https:// et s'ouvre hors de l'app. */
  for(const id of Object.keys(DATA)){
    const h2=M.sectionHtml(M.points(DATA[id]),'fr')+M.carteHtml(M.points(DATA[id]),'fr');
    for(const m of h2.matchAll(/<a [^>]*>/g)){assert.match(m[0],/href="https:\/\//,id);assert.match(m[0],/target="_blank"/);assert.match(m[0],/rel="noopener noreferrer"/);}
  }
});

test('rendu échappé : aucune donnée brute dans le HTML',()=>{
  const pts=M.points([{phrase:'<img src=x onerror=alert(1)> & co',theme:'<b>',date:'2025-01',sources:[{titre:'"><script>x</script>',auteur:"O'Neil <i>",url:'https://a.fr/?q="><svg onload=1>'}]}]);
  for(const h of [M.carteHtml(pts,'fr'),M.sectionHtml(pts,'fr')]){
    /* Seule image permise : le pictogramme du thème, posé par le modèle (chemin fixe, jamais une donnée). */
    assert.ok(!/<img(?! class="ael-picto" src="assets\/pictos\/)|<script|<svg|<i>|onerror=alert\(1\)>/.test(h),h);
    assert.match(h,/&lt;img src=x onerror=alert\(1\)&gt; &amp; co/);
    assert.match(h,/O&#39;Neil &lt;i&gt;/);
  }
  /* Le thème inconnu retombe sur « conseil » : jamais injecté. */
  assert.equal(pts[0].theme,'conseil');
  /* Seuls les gabarits échappés du modèle passent par innerHTML dans avis-en-ligne.js. */
  const sets=[...GLUE.matchAll(/innerHTML\s*=\s*([^;]+);/g)].map(m=>m[1].trim());
  assert.deepEqual(sets,['M.carteHtml(pts,lang())','M.sectionHtml(pts,lang())']);
  /* Résumés de l'équipe : pas de guillemets ajoutés autour des phrases, la phrase garde lang="fr". */
  const h=M.sectionHtml(M.points(DATA[avecAvis]),'en');
  assert.ok(!/[«»“”]/.test(h.replace(/<a [^>]*>[^<]*<\/a>/g,'')));
  assert.match(h,/<p class="ael-phrase" lang="fr">/);
});

test('Explorer : seul l’aperçu reçoit le bloc, home-feed.js et le globe ne changent pas',()=>{
  const map=fs.readFileSync(path.join(ROOT,'ocean-map.js'),'utf8');
  assert.equal((map.match(/OceanAvisEnLigne/g)||[]).length,1);
  const css=fs.readFileSync(path.join(ROOT,'avis-en-ligne.css'),'utf8');
  assert.ok(css.startsWith('/* @creme-tokens */'));
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/body\.reduce-motion/);
});

test('sources : nom seul dans l’aperçu, jamais « site, site » dans la fiche',()=>{
  const pts=M.points([{phrase:'Récif coupant.',theme:'danger',date:'2025-06',sources:[{titre:'exemple.com',auteur:'exemple.com',url:'https://exemple.com/a'},{titre:'Guide du spot',auteur:'Office du tourisme',url:'https://exemple.org/b'}]}]);
  const fiche=M.sectionHtml(pts,'fr'),carte=M.carteHtml(pts,'fr');
  assert.ok(!/exemple\.com, exemple\.com/.test(fiche),'titre et auteur identiques : écrits une seule fois');
  assert.match(fiche,/Guide du spot, Office du tourisme/,'la fiche garde le titre complet');
  assert.ok(!/Guide du spot/.test(carte),'l’aperçu ne montre que la première source');
  assert.match(carte,/>exemple\.com<\/a>, <span class="ael-date">juin 2025/,'aperçu : le nom de la source puis la date');
});

test('pictogrammes : un par thème, fichiers présents, un par avis dans l’aperçu',()=>{
  const fs=require('node:fs'),path=require('node:path');
  for(const th of M.THEMES){assert.ok(M.PICTOS[th],th);assert.ok(fs.existsSync(path.join(__dirname,'..',M.PICTOS[th])),M.PICTOS[th]);}
  const pts=M.points([{phrase:'A.',theme:'danger',sources:[]},{phrase:'B.',theme:'acces',sources:[]}]);
  assert.equal((M.carteHtml(pts,'fr').match(/class="ael-picto"/g)||[]).length,2);
  assert.equal((M.sectionHtml(pts,'fr').match(/class="ael-picto"/g)||[]).length,2);
});
