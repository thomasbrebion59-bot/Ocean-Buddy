/* Accueil prêt (home-feed.js, settle) : sur le site web, la fin du fil ne dépend plus de la fin de lecture du HTML.
   document.fonts.ready reste en attente tant que le document « is still loading » (CSS Font Loading) ; les 76 scripts
   bloquants du site repoussaient donc la levée du rideau jusqu'à DOMContentLoaded (npm run check:boot, web-returning,
   2 déc. 2026). Pendant la lecture, settle() met la mise en page à jour puis attend les polices en cours de chargement,
   tant qu'il en reste ; en cas d'erreur, il revient à document.fonts.ready. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const src=fs.readFileSync(path.join(__dirname,'..','home-feed.js'),'utf8');
/* Corps de la fonction par équilibre des accolades (chaînes et commentaires ignorés), pour ne pas dépendre de l'indentation. */
function extract(name){
  const start=src.indexOf(`function ${name}(){`);
  if(start<0)return null;
  let depth=0,q=null;
  for(let i=src.indexOf('{',start);i<src.length;i++){
    const c=src[i];
    if(q){if(c==='\\')i++;else if(c===q)q=null;continue;}
    if(c==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i+2)+1;continue;}
    if(c==='/'&&src[i+1]==='/'){i=src.indexOf('\n',i);continue;}
    if(c==='"'||c==="'"||c==='`'){q=c;continue;}
    if(c==='{')depth++;
    else if(c==='}'&&--depth===0)return src.slice(start,i+1);
  }
  return null;
}
const settleSrc=extract('settle');
const never=()=>new Promise(()=>{});
const tick=ms=>new Promise(r=>setTimeout(r,ms));

function run({readyState,faces,iterThrows=false,body}){
  const fonts={load:()=>Promise.resolve([]),ready:never(),[Symbol.iterator]:function*(){if(iterThrows)throw Error('non itérable');yield*faces;}};
  const document={readyState,fonts,body:body||{offsetHeight:0}};
  const ctx={document,home:{querySelectorAll:()=>[],querySelector:()=>null},V2:true,wait:never,Promise,setTimeout};
  vm.createContext(ctx);
  vm.runInContext(settleSrc,ctx);
  let done=false;
  ctx.settle().then(()=>{done=true;});
  return ()=>done;
}

test('settle() est extrait de home-feed.js et compile', () => {
  assert.ok(settleSrc, 'function settle introuvable');
  assert.doesNotThrow(()=>new vm.Script(settleSrc));
  assert.match(settleSrc, /document\.readyState==='loading'/);
});

test('HTML encore en lecture : settle() n’attend pas document.fonts.ready, seulement les polices en cours de chargement', async () => {
  let resolveFace;const face={status:'loading',loaded:new Promise(r=>{resolveFace=r;})};
  const isDone=run({readyState:'loading',faces:[face,{status:'unloaded',loaded:never()},{status:'loaded',loaded:Promise.resolve()}]});
  await tick(20);
  assert.equal(isDone(), false, 'une police demandée par la mise en page est encore en chargement');
  face.status='loaded';resolveFace();
  await tick(20);
  assert.equal(isDone(), true, 'polices chargées : l’accueil est prêt sans attendre DOMContentLoaded');
});

test('HTML en lecture : une police demandée par la mise en page à jour est aussi attendue', async () => {
  let resolveFace;const face={status:'unloaded',loaded:new Promise(r=>{resolveFace=r;})};
  /* La lecture de offsetHeight met la mise en page à jour : elle demande alors la police du texte affiché. */
  const body={get offsetHeight(){if(face.status==='unloaded')face.status='loading';return 800;}};
  const isDone=run({readyState:'loading',faces:[face],body});
  await tick(20);
  assert.equal(isDone(), false, 'la police demandée par la mise en page est attendue');
  face.status='loaded';resolveFace();
  await tick(20);
  assert.equal(isDone(), true);
});

test('HTML en lecture, polices non itérables : retour à document.fonts.ready', async () => {
  const isDone=run({readyState:'loading',faces:[],iterThrows:true});
  await tick(30);
  assert.equal(isDone(), false, 'on attend document.fonts.ready (plafonné à 1,5 s dans l’app)');
});

test('HTML entièrement lu : settle() attend toujours document.fonts.ready (natif inchangé)', async () => {
  const isDone=run({readyState:'complete',faces:[]});
  await tick(30);
  assert.equal(isDone(), false);
});
