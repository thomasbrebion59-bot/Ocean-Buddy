/* Fluidité de l'ouverture d'une fiche (14 déc. 2026) : les pages cachées de la fiche (Le coin, Nature, Sécurité, Saisons,
   Préparer) se construisent au repos (app.js, detailLater), ou tout de suite quand une page s'ouvre. Ces tests exécutent
   le vrai code d'app.js dans un petit faux navigateur : ordre, une seule fois, remplacement par clé, vidage à l'ouverture
   d'une page, abandon à l'ouverture d'un autre spot. Puis go() : les lectures de style avant toute écriture. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
function functionSource(start,end){const i=app.indexOf(start);assert.ok(i>=0,start);const j=app.indexOf(end,i);assert.ok(j>i,end);return app.slice(i,j);}

function load({idle=true}={}){
  const timers=[];let tid=0;
  const detail={dataset:{}},body={dataset:{screen:'detail'}};
  const ctx={
    console:{warn(){ctx.warned=(ctx.warned||0)+1;}},
    document:{body,getElementById:id=>id==='detail'?detail:null},
    setTimeout:(fn,ms)=>{timers.push({id:++tid,fn,ms,kind:'t'});return tid;},
    clearTimeout:id=>{const i=timers.findIndex(t=>t.id===id&&t.kind==='t');if(i>=0)timers.splice(i,1);},
  };
  ctx.window=ctx;
  if(idle){
    ctx.requestIdleCallback=(fn,o)=>{timers.push({id:++tid,fn,ms:o&&o.timeout,kind:'i'});return tid;};
    ctx.cancelIdleCallback=id=>{const i=timers.findIndex(t=>t.id===id&&t.kind==='i');if(i>=0)timers.splice(i,1);};
  }
  vm.runInNewContext(functionSource('const DETAIL_LATER_WAIT','/* Ouvre une page')+';this.later=detailLater;this.flush=detailLaterFlush;this.drop=detailLaterDrop;this.setOpening=v=>{detailOpening=v;};this.rearm=()=>{detailLaterCancel();detailLaterArm(DETAIL_LATER_WAIT);};',ctx);
  /* Fait passer le temps : chaque minuterie ou rappel de repos en attente, dans l'ordre (le repos dit « pas le temps »). */
  ctx.tick=()=>{let n=0;while(timers.length&&n<100){const t=timers.shift();n++;t.kind==='i'?t.fn({didTimeout:false,timeRemaining:()=>0}):t.fn();}return n;};
  ctx.timers=timers;ctx.detail=detail;ctx.body=body;
  return ctx;
}

test('un travail de page attend le repos : rien pendant l’ouverture, puis une seule fois, dans l’ordre', () => {
  const c=load(),runs=[];
  c.setOpening(true);
  c.later('a',()=>runs.push('a'));c.later('b',()=>runs.push('b'));c.later('c',()=>runs.push('c'));
  c.setOpening(false);
  assert.deepEqual(runs,[],'rien de construit pendant la tâche d’ouverture');
  assert.equal(c.OceanDetailLater.pending(),3);
  /* La première attente laisse passer le glissé d'arrivée. */
  assert.equal(c.timers[0].ms,360);
  c.tick();
  assert.deepEqual(runs,['a','b','c']);
  assert.equal(c.OceanDetailLater.pending(),0);
  c.tick();c.flush();
  assert.deepEqual(runs,['a','b','c'],'jamais deux fois');
});

test('repos sans requestIdleCallback (WebView ancienne) : repli setTimeout, même résultat', () => {
  const c=load({idle:false}),runs=[];
  c.later('a',()=>runs.push('a'));c.later('b',()=>runs.push('b'));
  assert.deepEqual(runs,[]);
  c.tick();
  assert.deepEqual(runs,['a','b']);
});

test('une page qui s’ouvre fait tout ce qui reste tout de suite, et le repos ne le refait pas', () => {
  const c=load(),runs=[];
  c.later('autour',()=>runs.push('autour'));c.later('saisons',()=>runs.push('saisons'));
  c.flush();
  assert.deepEqual(runs,['autour','saisons']);
  assert.equal(c.timers.length,0,'le rappel de repos est annulé');
  c.tick();
  assert.deepEqual(runs,['autour','saisons']);
});

test('une clé ne garde que son dernier travail (deux mises à jour du même bloc : la plus récente)', () => {
  const c=load(),runs=[];
  c.later('saisons',()=>runs.push('ancien'));c.later('autre',()=>runs.push('autre'));c.later('saisons',()=>runs.push('récent'));
  c.tick();
  assert.deepEqual(runs,['autre','récent']);
});

test('page déjà à l’écran (hors ouverture d’un spot) : mise à jour immédiate ; pendant une ouverture : attente', () => {
  const c=load(),runs=[];
  c.detail.dataset.page='infos';
  c.later('a',()=>runs.push('a'));
  assert.deepEqual(runs,['a'],'changement de sport depuis la page Préparer : la page suit tout de suite');
  /* Ouverture d'un voisin depuis la page « Le coin » : la fiche repart sur son accueil, rien d'immédiat. */
  c.setOpening(true);c.later('b',()=>runs.push('b'));c.setOpening(false);
  assert.deepEqual(runs,['a']);
  /* Autre écran que la fiche : jamais immédiat. */
  c.body.dataset.screen='home';c.later('c',()=>runs.push('c'));
  assert.deepEqual(runs,['a']);
  c.tick();
  assert.deepEqual(runs,['a','b','c']);
});

test('un autre spot ouvert abandonne les travaux de la fiche précédente', () => {
  const c=load(),runs=[];
  c.later('autour',()=>runs.push('vieux spot'));
  c.drop();
  assert.equal(c.OceanDetailLater.pending(),0);
  c.later('autour',()=>runs.push('nouveau spot'));
  c.tick();
  assert.deepEqual(runs,['nouveau spot']);
});

test('un travail qui échoue n’arrête pas les suivants', () => {
  const c=load(),runs=[];
  c.later('a',()=>{throw new Error('panne');});c.later('b',()=>runs.push('b'));
  c.flush();
  assert.deepEqual(runs,['b']);
  assert.equal(c.warned,1);
});

test('openSpot : les blocs des pages passent par detailLater, le haut de fiche reste immédiat', () => {
  const open=functionSource('function openSpot','function renderSpotSource');
  for(const k of ['urgences','fiche','faune','dangers','autour'])assert.match(open,new RegExp(`detailLater\\('${k}'`),k);
  /* Les urgences passent avant « fiche » : une erreur dans « fiche » ne laisse jamais le numéro du spot d'avant. */
  assert.ok(open.indexOf("detailLater('urgences'")<open.indexOf("detailLater('fiche'"));
  /* L'ouverture vide la file de la fiche précédente et la marque « en ouverture » jusqu'à go(). */
  assert.match(open,/detailLaterDrop\(\);detailOpening=true;/);
  /* Drapeau baissé dans un finally (une erreur pendant l'ouverture ne le laisse pas levé), puis la minuterie de la file
     repart de go() : les travaux ne tombent pas pendant le glissé (revue du 15 déc.). */
  assert.match(open,/\}finally\{detailOpening=false;\}\n[\s\S]*detailLaterCancel\(\);detailLaterArm\(DETAIL_LATER_WAIT\);\n  go\('detail'\);\n\}\n?$/);
  /* Les repères du haut (niveau, sport) restent écrits tout de suite. */
  const facts=functionSource('function renderDetailFacts','function carnetTag');
  assert.match(facts,/e\.innerHTML=h;\n/);
  assert.match(facts,/detailLater\('terrain'/);
  /* Toute page qui s'ouvre vide d'abord la file. */
  assert.match(functionSource('function showDetailCat','/* Échap'),/^function showDetailCat\(cat,shouldScroll=true\)\{\n  detailLaterFlush\(\);/);
  assert.match(functionSource('function detailShowPage','function detailOpenPage'),/page=DETAIL_CHAPTERS\.indexOf\(page\)>=0\?page:'';\n[^\n]*\n  if\(page\)detailLaterFlush\(\);/);
});

test('go() : les lectures de style du glissé passent avant toute écriture', () => {
  const go=functionSource('function go(s){','function countUp(el)');
  const read=go.indexOf('readGoBox(wrap,cur):null'),write=go.indexOf('document.body.dataset.screen=s');
  assert.ok(read>0&&write>read,'lecture avant data-screen');
  /* Une seule autre lecture, en repli, quand un glissé était déjà en cours. */
  assert.equal((go.match(/getComputedStyle/g)||[]).length,0);
  assert.match(go,/const box=goBox\|\|readGoBox\(wrap,cur\)/);
  const box=vm.runInNewContext(functionSource('function readGoBox','function go(s){')+';readGoBox',{getComputedStyle:el=>el.cs});
  assert.deepEqual({...box({cs:{paddingTop:'8px',paddingLeft:'18px',paddingRight:'18px'}},{cs:{maxWidth:'none'}})},{padT:'8px',padL:'18px',padR:'18px',maxC:'none'});
});

test('data-page de #detail : un seul point d’écriture dans tout le code, et il vide la file avant', () => {
  /* Le CSS n'affiche une page qu'à travers #detail[data-page] : tant que ce seul endroit vide la file d'abord, une page
     ne peut jamais s'afficher avec le contenu du spot précédent. Test de source assumé : il garde l'unicité. */
  const writers=[];
  for(const f of fs.readdirSync(root).filter(n=>n.endsWith('.js'))){
    const src=fs.readFileSync(path.join(root,f),'utf8');
    for(const m of src.matchAll(/(?:\bdetail|getElementById\(['"]detail['"]\)|\$\(['"]#detail['"]\))\??\.dataset\.page\s*=(?!=)|delete\s+detail\.dataset\.page|['"]data-page['"]\s*,/g))writers.push(f+':'+m[0]);
  }
  assert.deepEqual(writers.sort(),['app.js:delete detail.dataset.page','app.js:detail.dataset.page='],'écritures trouvées : '+writers.join(' | '));
  const show=functionSource('function detailShowPage','function detailOpenPage');
  const flush=show.indexOf('if(page)detailLaterFlush();'),write=show.indexOf('if(page)detail.dataset.page=page;else delete detail.dataset.page;');
  assert.ok(flush>0&&write>flush,'vidage avant l’écriture');
});

test('replis : « Le spot » se recalcule quand le travail « fiche » écrit au repos (ligne « Le savais-tu ? » à jour)', () => {
  /* Ordre qui compte : ocean:navigate (mount) passe avant le travail « fiche » qui masque l'anecdote absente ; c'est
     l'observateur des blocs qui doit recalculer les têtes de « Le spot », comme celles des autres pages. */
  const replis=fs.readFileSync(path.join(root,'replis.js'),'utf8');
  assert.match(replis,/queueMicrotask\(\(\) => \{ queued = false; mount\(\); for \(const cat in TAB_GROUPS\) mountTab\(cat\);/);
  assert.match(functionSource("detailLater('fiche',function(){",'renderDetailFacts(s,act);'),/anecBlock\.style\.display=/);
});

test('la minuterie de la file repart de go() : un travail posé tôt dans l’ouverture attend quand même 360 ms après le glissé', () => {
  const c=load(),runs=[];
  c.setOpening(true);
  c.later('pays',()=>runs.push('pays'));          /* posé au tout début d'openSpot */
  const first=c.timers.map(t=>t.id);
  c.later('fiche',()=>runs.push('fiche'));
  c.setOpening(false);
  c.rearm();                                        /* juste avant go('detail') */
  assert.equal(c.timers.length,1,'une seule minuterie en attente');
  assert.ok(!first.includes(c.timers[0].id),'l’ancienne minuterie est annulée');
  assert.equal(c.timers[0].ms,360);
  assert.deepEqual(runs,[]);
  c.tick();
  assert.deepEqual(runs,['pays','fiche']);
});

test('une erreur pendant l’ouverture ne laisse pas le drapeau levé : une page à l’écran est de nouveau mise à jour tout de suite', () => {
  /* Le vrai corps d'openSpot n'est pas exécutable ici ; on rejoue sa forme (try/finally) avec le vrai drapeau. */
  const c=load(),runs=[];
  c.detail.dataset.page='saisons';
  vm.runInContext('this.ouvre=fn=>{detailLaterDrop();detailOpening=true;try{fn();}finally{detailOpening=false;}};',c);
  assert.throws(()=>c.ouvre(()=>{throw new Error('panne');}));
  c.later('saisons',()=>runs.push('saisons'));
  assert.deepEqual(runs,['saisons'],'page à l’écran : faite tout de suite, pas 360 ms plus tard');
});
