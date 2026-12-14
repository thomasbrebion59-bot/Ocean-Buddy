/* Polices locales (Barlow Condensed et Figtree, licence SIL OFL 1.1) tirées du paquet @fontsource déjà installé
   (package.json). Mêmes fichiers pour le site (vendor/fonts, suivi dans le dépôt) et pour l’app iPhone
   (scripts/build-mobile.cjs les copie dans mobile/www/vendor/fonts). Rien n’est téléchargé.
   Lancer : node scripts/build-fonts.cjs (réécrit vendor/fonts). */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const FONTS=[['barlow-condensed','Barlow Condensed',[600,700,800,900]],['figtree','Figtree',[400,500,600,700,800]]];
/* Polices des titres préchargées (Barlow Condensed des grands titres, Figtree du grand titre d’accueil). */
const PRELOAD=['barlow-condensed-latin-900-normal','barlow-condensed-latin-800-normal','figtree-latin-700-normal'];
function writeFonts(dest){
  let css='/* Barlow Condensed et Figtree : SIL Open Font License 1.1 (fichiers *-LICENSE.txt à côté). */\n';
  fs.mkdirSync(dest,{recursive:true});
  for(const [pkg,family,weights] of FONTS){
    // Every subset the package ships (latin-ext for cs/pl/ro/tr/hu…, vietnamese, cyrillic, greek), each
    // limited by its unicode-range so a device only loads what the chosen language needs.
    for(const weight of weights){
      const faces=[...fs.readFileSync(path.join(root,'node_modules/@fontsource',pkg,`${weight}.css`),'utf8').matchAll(/url\(\.\/files\/([^)]+\.woff2)\)[^;]*;\s*unicode-range:\s*([^;]+);/g)];
      if(!faces.some(face=>face[1]===`${pkg}-latin-${weight}-normal.woff2`))throw Error(`Latin subset missing for ${pkg} ${weight}`);
      for(const [,filename,range] of faces){fs.copyFileSync(path.join(root,'node_modules/@fontsource',pkg,'files',filename),path.join(dest,filename));css+=`@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url('./${filename}') format('woff2');unicode-range:${range.trim()}}\n`;}
    }
    fs.copyFileSync(path.join(root,'node_modules/@fontsource',pkg,'LICENSE'),path.join(dest,pkg+'-LICENSE.txt'));
  }
  fs.writeFileSync(path.join(dest,'fonts.css'),css);
}
module.exports={writeFonts,PRELOAD};
if(require.main===module){writeFonts(path.join(root,'vendor/fonts'));console.log('Polices locales prêtes dans vendor/fonts');}
