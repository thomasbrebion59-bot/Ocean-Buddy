/* Bundle local web content only: no remote website, credentials or server code. */
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'..'),dest=path.join(root,'mobile/www');
function copyLocales(dest){fs.mkdirSync(path.join(dest,'locales'),{recursive:true});for(const f of fs.readdirSync(path.join(root,'locales')))if(f.endsWith('.js'))fs.copyFileSync(path.join(root,'locales',f),path.join(dest,'locales',f));}
/* Fichiers sources de la marque (gros PNG et JPG de travail, dont la source de l’icône Poulpy) : inutiles dans l’app, exclus du paquet.
   Photos grand écran du site (assets/spots/hd/, 2560 et 1920 px, photo.hd) : jamais dans l’app ni dans ses mises à jour
   directes (app-update/ est fait depuis mobile/www) ; spot-photos.js ne les propose pas dans l’app native. */
const brandSource=/^(manta-[^/]*-source\.[a-z]+|manta-app-icon-[^/]*\.png|poulpy-app-icon-source\.png)$/;
const hdDir=path.join(root,'assets','spots','hd');
/* Photos de spots que rien n'appelle (remplacées sous un autre nom, anciennes couvertures) : le site les garde, l'app ne
   les emporte plus. Une photo est appelée quand son chemin assets/spots/… est écrit dans un fichier que l'app lit :
   scripts, styles et pages de la racine, données de assets/data/, data/seasons.json et data/photo-scores.json. Aucun
   chemin de photo n'est fabriqué par morceaux (tests/photos-hd.test.js le vérifie). Les fichiers qui ne sont pas des
   images (sources des photos) restent copiés comme avant. */
const spotsDir=path.join(root,'assets','spots'),spotImage=/\.(?:webp|jpe?g|png|avif|gif|svg)$/i;
let spotRefs=null;
function referencedSpotFiles(){
  if(spotRefs)return spotRefs;
  const files=fs.readdirSync(root).filter(f=>/\.(?:js|css|html)$/.test(f)).map(f=>path.join(root,f));
  (function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.(?:js|json|css)$/.test(e.name))files.push(p);}})(path.join(root,'assets','data'));
  for(const f of ['seasons.json','photo-scores.json'])files.push(path.join(root,'data',f));
  spotRefs=new Set();
  for(const f of files)for(const m of fs.readFileSync(f,'utf8').matchAll(/assets\/spots\/([^"'`\s)?#,\\]+)/g))spotRefs.add(m[1]);
  return spotRefs;
}
function keepAsset(src){
  if(src===hdDir||src.startsWith(hdDir+path.sep))return false;
  if(src.startsWith(spotsDir+path.sep)&&spotImage.test(src))return referencedSpotFiles().has(path.relative(spotsDir,src).split(path.sep).join('/'));
  return !(path.dirname(src)===path.join(root,'assets','brand')&&brandSource.test(path.basename(src)));
}
async function main(){
  fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
  const declaredScripts=new Set([...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="([^\"]+)"[^>]*><\/script>/g)].map(match=>match[1].split('?')[0]).filter(src=>!src.includes('/')&&src.endsWith('.js')));
  for(const item of fs.readdirSync(root,{withFileTypes:true}))if(item.isFile()&&(/\.(html|css|ico)$/.test(item.name)||declaredScripts.has(item.name)||['account-sync-model.js','account-sync.js','cultures-model.js','cultures.js','poulpy-brain.js','poulpy-knowledge.js'].includes(item.name)))fs.copyFileSync(path.join(root,item.name),path.join(dest,item.name));
  fs.cpSync(path.join(root,'assets'),path.join(dest,'assets'),{recursive:true,filter:keepAsset});
  /* Données de l’accueil (home-feed.js) : saisons des spots et éclat des photos, comme sur le site. */
  fs.mkdirSync(path.join(dest,'data'),{recursive:true});
  for(const f of ['seasons.json','photo-scores.json'])fs.copyFileSync(path.join(root,'data',f),path.join(dest,'data',f));
  /* Le téléphone n’utilise que les textures 4K du globe (pas de 8K ni d’emblèmes) ; photos de spots allégées pour l’app (le site garde les originaux). */
  for(const f of ['earth-8k.webp','earth-day-8k.webp','relief-8k.webp','emblems.webp','countries.json'])fs.rmSync(path.join(dest,'assets/globe',f),{force:true});
  const shrink=require('node:child_process').spawnSync('python3',[path.join(root,'scripts/compress-mobile-images.py'),path.join(dest,'assets/spots')],{stdio:'inherit'});
  if(shrink.status!==0)console.warn('Photos non allégées (Python + Pillow requis) : originaux conservés.');
  copyLocales(dest);
  fs.mkdirSync(path.join(dest,'vendor'),{recursive:true});
  fs.cpSync(path.join(root,'vendor/maplibre'),path.join(dest,'vendor/maplibre'),{recursive:true});
  fs.cpSync(path.join(root,'vendor/three'),path.join(dest,'vendor/three'),{recursive:true});
  /* Polices locales : les mêmes fichiers que le site (vendor/fonts, scripts/build-fonts.cjs), refaits depuis @fontsource. */
  const {writeFonts,PRELOAD}=require('./build-fonts.cjs');
  writeFonts(path.join(dest,'vendor/fonts'));
  fs.copyFileSync(path.join(root,'mobile/native.css'),path.join(dest,'native.css'));
  // Numéro du contenu embarqué : les mises à jour directes (scripts/publish-app-update.cjs) le comparent à app-update/latest.json.
  const seq=Number(process.env.OB_BUNDLE_SEQ)||Number(new Date().toISOString().replace(/\D/g,'').slice(0,12));
  /* Les mises à jour directes exécutent du code : leur adresse est toujours en HTTPS et se termine par « / ». */
  /* Adresse publique unique (scripts/site-base.cjs) ; OB_UPDATE_BASE reste accepté pour un essai ponctuel.
     Secours : GitHub Pages (app-update/ y est toujours publié pour les apps déjà installées). */
  const site=require('./site-base.cjs');
  const updateBase=process.env.OB_UPDATE_BASE||site.OB_UPDATE_BASE, updateFallback=site.LEGACY_UPDATE_BASE;
  for(const base of [updateBase,updateFallback])if(!/^https:\/\/[^/?#\s]+\/[^?#\s]*\/$/.test(base))throw Error('OB_UPDATE_BASE doit être une adresse https:// terminée par « / » : '+base);
  /* API du compte (app 1.5.0 et plus, plugin OceanAccount) : toujours https://oceanbuddy.app/api/v1, même domaine que le site.
     OB_ACCOUNT_API ne sert qu'à l'essai LOCAL (scripts/compte-essai.mjs, simulateur) : http://localhost ou 127.0.0.1 seulement,
     et le paquet est alors marqué « accountApi: essai-local » dans bundle.json. Jamais pour une version publiée. */
  const accountApi=process.env.OB_ACCOUNT_API||site.OB_SITE_BASE+'api/v1';
  const localAccountApi=!!process.env.OB_ACCOUNT_API;
  if(!/^https:\/\/[^/?#\s]+\/[^?#\s]*[^/?#\s]$/.test(accountApi)&&!(localAccountApi&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^?#\s]*[^/?#\s]$/.test(accountApi)))throw Error('API du compte invalide (https://…/api/v1, ou http://localhost pour l’essai local) : '+accountApi);
  if(localAccountApi)console.warn('ATTENTION : paquet d’ESSAI LOCAL, API du compte = '+accountApi+' (ne jamais publier ce paquet).');
  await esbuild.build({entryPoints:[path.join(root,'mobile/client.js')],outfile:path.join(dest,'native.js'),bundle:true,minify:true,format:'iife',target:['safari15','chrome100'],define:{__OB_BUNDLE__:JSON.stringify({seq}),__OB_UPDATE_BASE__:JSON.stringify(updateBase),__OB_UPDATE_FALLBACK__:JSON.stringify(updateFallback===updateBase?'':updateFallback),__OB_SITE_BASE__:JSON.stringify(site.OB_SITE_BASE),__OB_ACCOUNT_API__:JSON.stringify(accountApi)}});
  let html=fs.readFileSync(path.join(dest,'index.html'),'utf8');
  html=html.replace(/<link[^>]+https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g,'');
  /* Manifeste d’application web : inutile dans l’app (et absent du paquet). */
  html=html.replace(/<link rel="manifest"[^>]*>\n?/,'');
  /* Polices des titres préchargées (Barlow Condensed des grands titres, Figtree du grand titre d’accueil) : pas de changement de police visible après le rideau. */
  /* index.html les déclare déjà (site et app) : ajoutées ici seulement pour une ancienne page qui ne les aurait pas. */
  const preload=/vendor\/fonts\/fonts\.css/.test(html)?'':PRELOAD.map(f=>`<link rel="preload" href="vendor/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('')+'<link rel="stylesheet" href="vendor/fonts/fonts.css">';
  html=html.replace('</head>',preload+'<link rel="stylesheet" href="native.css"></head>');
  /* Dictionnaire de langue : dans l’app, i18n.js l’écrit tout de suite dans le <head> (fichiers locaux, aucun temps
     réseau) ; le relais i18n-dict.js du site ne servirait à rien (les scripts de l’app sont insérés plus tard). */
  html=html.replace(/(<script src="i18n\.js[^"]*") data-dict="later"/,'$1');
  if(/data-dict=/.test(html))throw Error('i18n.js garde data-dict="later" : le dictionnaire ne serait jamais chargé dans l’app');
  const scripts=[];html=html.replace(/<script src="([^\"]+)"[^>]*><\/script>/g,(tag,src)=>{const file=src.split('?')[0];if(file==='i18n.js')return tag;if(file==='i18n-dict.js')return '';scripts.push(src);return '';});
  /* Scripts insérés d’un coup avec async=false : téléchargés en parallèle, exécutés dans l’ordre du HTML.
     appReady() suit le dernier script, sans attendre le rideau de démarrage (OceanBoot). */
  const loader=`<script src="native.js"></script><script>OceanMobile.boot().then(()=>new Promise((resolve,reject)=>{let last;for(const src of ${JSON.stringify(scripts)}){const s=document.createElement('script');s.src=src;s.async=false;s.onerror=reject;document.body.append(s);last=s;}last.onload=resolve;})).then(()=>OceanMobile.appReady()).catch(()=>{document.body.innerHTML='<main class="native-load-error"><h1>Ocean Buddy</h1><p>L’application n’a pas pu démarrer.</p><button onclick="location.reload()">Réessayer</button></main>'});</script>`;
  html=html.replace('</body>',loader+'</body>');fs.writeFileSync(path.join(dest,'index.html'),html);
  if(/https:\/\/(fonts\.|unpkg\.com)/.test(html))throw Error('Remote boot dependencies remain');
  fs.writeFileSync(path.join(dest,'bundle.json'),JSON.stringify(localAccountApi?{seq,accountApi:'essai-local'}:{seq})+'\n');
  console.log(`Mobile bundle ${seq} ready: ${scripts.length} local scripts, fonts and map engine included.`);
}
module.exports={keepAsset};
if(require.main===module)main().catch(error=>{console.error(error);process.exit(1)});
