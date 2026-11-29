#!/usr/bin/env node
/* Guide des pays : assemble les fiches relues (un fichier par pays, { "Pays": {reviewed, brief, sports} }) en
   data/country-guide.json, au format de la partie 5 de FICHE-EN-PAGES-ET-GUIDE-PAYS.md. Seul le dossier donné est lu
   (pas ses sous-dossiers : les brouillons « pilote/ » restent dehors). Validation stricte (cultures-model.js,
   validateGuide) : trois langues, sources https, familles conformes aux sports du catalogue, ni tiret long ni point
   médian. Une erreur arrête tout. Les fichiers lus par l’app sont ensuite écrits par scripts/build-cultures.cjs.

     node scripts/assemble-country-guide.cjs <dossier des fiches vérifiées>
     node scripts/assemble-country-guide.cjs <dossier> --verifier   # valide seulement, n’écrit rien */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const M=require('../cultures-model.js');

function assemble(root,dir,{checkOnly=false}={}){
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/catalog.json'),'utf8'));
  const files=fs.readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()&&f.name.endsWith('.json')).map(f=>f.name).sort();
  const countries={},errors=[];
  for(const file of files){
    let d;try{d=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));}catch(e){errors.push(`${file} : JSON illisible (${e.message})`);continue;}
    for(const [name,e] of Object.entries(d||{})){
      if(countries[name]){errors.push(`${file} : ${name} déjà fourni par un autre fichier`);continue;}
      countries[name]=e;
    }
  }
  const sorted={};for(const k of Object.keys(countries).sort((a,b)=>a.localeCompare(b,'fr')))sorted[k]=countries[k];
  const guide={about:'Guide des pays : en bref et sports, chaque phrase sourcée. Assemblé par scripts/assemble-country-guide.cjs depuis les fiches relues ; ne pas modifier à la main.',countries:sorted};
  errors.push(...M.validateGuide(guide,catalog));
  if(errors.length){const err=Error(`Guide des pays invalide (${errors.length}) :\n  - `+errors.join('\n  - '));err.list=errors;throw err;}
  if(!checkOnly)fs.writeFileSync(path.join(root,'data/country-guide.json'),JSON.stringify(guide,null,1)+'\n');
  return {files,countries:Object.keys(sorted)};
}
module.exports={assemble};

if(require.main===module){
  const args=process.argv.slice(2),dir=args.find(a=>!a.startsWith('--'));
  if(!dir){console.error('Usage : node scripts/assemble-country-guide.cjs <dossier des fiches vérifiées> [--verifier]');process.exit(1);}
  try{
    const r=assemble(path.resolve(__dirname,'..'),path.resolve(dir),{checkOnly:args.includes('--verifier')});
    console.log(`${r.files.length} fichier(s), ${r.countries.length} pays : ${r.countries.join(', ')}.`);
    if(!args.includes('--verifier'))console.log('Écrit : data/country-guide.json (lancer ensuite node scripts/build-cultures.cjs).');
  }catch(e){console.error(e.message);process.exit(1);}
}
