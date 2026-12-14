/* An explicit public bundle: never deploy credentials, Git metadata or server source. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dest=path.join(root,'.build/static');
fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
const declaredScripts=new Set([...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="([^\"]+)"[^>]*><\/script>/g)].map(match=>match[1].split('?')[0]).filter(src=>!src.includes('/')&&src.endsWith('.js')));
for(const item of fs.readdirSync(root,{withFileTypes:true})){
  if(item.isFile()&&(/\.(html|css|ico)$/.test(item.name)||declaredScripts.has(item.name)||['.nojekyll','sw.js','manifest.webmanifest','account-sync-model.js','account-sync.js','cultures-model.js','cultures.js','poulpy-brain.js','poulpy-knowledge.js','annee-model.js','annee.js'].includes(item.name)))fs.copyFileSync(path.join(root,item.name),path.join(dest,item.name));
}
fs.cpSync(path.join(root,'assets'),path.join(dest,'assets'),{recursive:true});
/* Données lues par l'app au démarrage (home-feed.js, cultures.js, poulpy) : les saisons et l'éclat des photos. Seulement
   ces deux fichiers : data/ contient aussi des sources et des scripts qui ne se publient pas. Sans eux, Cloudflare
   renvoyait la page HTML à leur place : plus de « Où partir », de « Pour toi » ni de filtre « En saison ». */
fs.mkdirSync(path.join(dest,'data'),{recursive:true});
for(const f of ['seasons.json','photo-scores.json'])fs.copyFileSync(path.join(root,'data',f),path.join(dest,'data',f));
fs.mkdirSync(path.join(dest,'locales'),{recursive:true});
for(const f of fs.readdirSync(path.join(root,'locales')))if(f.endsWith('.js'))fs.copyFileSync(path.join(root,'locales',f),path.join(dest,'locales',f));
fs.cpSync(path.join(root,'vendor/maplibre'),path.join(dest,'vendor/maplibre'),{recursive:true});
/* Polices du site (scripts/build-fonts.cjs), avec leurs licences. */
fs.cpSync(path.join(root,'vendor/fonts'),path.join(dest,'vendor/fonts'),{recursive:true});
// SEO pages: generated and committed (spot/, spots/), plus sitemap and robots.
for(const name of ['spot','spots']){const src=path.join(root,name);if(fs.existsSync(src))fs.cpSync(src,path.join(dest,name),{recursive:true});}
for(const name of ['sitemap.xml','robots.txt']){const src=path.join(root,name);if(fs.existsSync(src))fs.copyFileSync(src,path.join(dest,name));}
/* Pages publiques complètes : le jeu français copié ci-dessus est remplacé par le site généré (français avec hreflang, en/, es/, « où partir quand », plan du site de toutes les langues). Ces arbres ne sont pas commités. */
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'build-seo.cjs'),'--all','--out',dest],{stdio:'inherit'});
console.log('Static application ready in .build/static');
