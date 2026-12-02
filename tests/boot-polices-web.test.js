/* Accueil prêt (home-feed.js, settle) : sur le site web, la fin du fil ne dépend plus de la fin de lecture du HTML.
   document.fonts.ready reste en attente tant que le document « is still loading » (CSS Font Loading) ; les 76 scripts
   bloquants du site repoussaient donc la levée du rideau jusqu'à DOMContentLoaded (npm run check:boot, web-returning,
   2 déc. 2026). Pendant la lecture, settle() attend les polices déjà demandées par la mise en page (statut « loading »). */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const src=fs.readFileSync(path.join(__dirname,'..','home-feed.js'),'utf8');
const start=src.indexOf('function settle(){');
const end=src.indexOf('\n  }\n',src.indexOf('return Promise.race([Promise.all(jobs),wait(1500)]);',start));
const settleSrc=src.slice(start,end+4);
const never=()=>new Promise(()=>{});
const tick=ms=>new Promise(r=>setTimeout(r,ms));

function run({readyState,faces}){
  const document={readyState,fonts:{load:()=>Promise.resolve([]),ready:never(),[Symbol.iterator]:function*(){yield*faces;}}};
  const ctx={document,home:{querySelectorAll:()=>[],querySelector:()=>null},V2:true,wait:never,Promise,setTimeout};
  vm.createContext(ctx);
  vm.runInContext(settleSrc,ctx);
  let done=false;
  ctx.settle().then(()=>{done=true;});
  return ()=>done;
}

test('settle() est bien extrait de home-feed.js', () => {
  assert.ok(start>0&&end>start, 'function settle introuvable');
  assert.match(settleSrc, /document\.readyState==='loading'/);
});

test('HTML encore en lecture : settle() n’attend pas document.fonts.ready, seulement les polices en cours de chargement', async () => {
  let resolveFace;const face={status:'loading',loaded:new Promise(r=>{resolveFace=r;})};
  const isDone=run({readyState:'loading',faces:[face,{status:'unloaded',loaded:never()},{status:'loaded',loaded:Promise.resolve()}]});
  await tick(20);
  assert.equal(isDone(), false, 'une police demandée par la mise en page est encore en chargement');
  resolveFace();
  await tick(20);
  assert.equal(isDone(), true, 'polices chargées : l’accueil est prêt sans attendre DOMContentLoaded');
});

test('HTML entièrement lu : settle() attend toujours document.fonts.ready (natif inchangé)', async () => {
  const isDone=run({readyState:'complete',faces:[]});
  await tick(30);
  assert.equal(isDone(), false);
});
