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

/* Lot 0a (DIRECTION.md § 3) : polices embarquées. Le premier affichage ne dépend plus de Google Fonts (le premier
   lancement hors ligne ne retombe plus sur Georgia) ; deux préchargements au plus, et seulement de polices que le
   premier affichage emploie : Figtree romain, et Barlow Condensed 800 que le rideau attend (home-feed.js) pour la
   rangée des cultures. Fraunces romain n'est pas préchargé tant que l'accueil n'a aucun titre en Fraunces (§ 12 :
   il revient avec le lot A) ; l'italique de Fraunces jamais préchargé ; chaque police en font-display:swap, donc settle() ne bloque jamais sur
   un fichier absent ; les fichiers préchargés sont ceux que déclare ob-type.css (même adresse, pas de double
   téléchargement) et le service worker les garde. */
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('polices locales : aucune police distante, deux préchargements au plus, mêmes fichiers que ob-type.css', () => {
  const html = read('index.html'), type = read('ob-type.css');
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  const pre = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font" type="font\/woff2" crossorigin>/g)].map(m => m[1]);
  assert.ok(pre.length <= 2, 'deux préchargements au plus');
  assert.deepEqual(pre, ['assets/fonts/figtree-latin-wght-normal.woff2', 'assets/fonts/barlow-condensed-latin-800-normal.woff2']);
  /* Chaque police préchargée est bien attendue par le rideau de l'accueil (sinon elle concurrence la photo du héros). */
  const feed = read('home-feed.js');
  assert.match(feed, /const FIG='700 16px "Figtree"'/);
  assert.match(feed, /'800 24px "Barlow Condensed"'\]/, 'le rideau attend Barlow Condensed 800');
  assert.doesNotMatch(html, /rel="preload"[^>]*italic/, 'l’italique de Fraunces n’est pas préchargé');
  for (const f of pre) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
    assert.ok(type.includes(`url('${f}')`), f + ' déclaré par ob-type.css à la même adresse');
  }
  const faces = [...type.matchAll(/@font-face\{([^}]*)\}/g)].map(m => m[1]);
  assert.ok(faces.length >= 6);
  for (const f of faces) {
    assert.match(f, /font-display:swap/);
    const url = /url\('([^']+)'\)/.exec(f)[1];
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), url);
  }
  /* ob-type.css est la première feuille : les @font-face sont connues avant toute règle qui les demande. */
  assert.ok(html.indexOf('href="ob-type.css') > 0 && html.indexOf('href="ob-type.css') < html.indexOf('href="base.css'));
  const sw = read('sw.js');
  for (const f of pre) assert.ok(sw.includes(`'${f}'`), 'précaché : ' + f);
  assert.match(sw, /\/assets\/fonts\//);
});
