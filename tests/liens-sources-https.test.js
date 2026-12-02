/* Liens des sources (guide des pays, fiche) : seule une adresse https devient un lien actif, avec rel="noopener noreferrer".
   Les données sont contrôlées à la construction (cultures-model.js) ; ce garde-fou vaut si un fichier de données était altéré
   (relecture de sécurité des PR #1 à #4, 2 déc. 2026). */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

for(const f of ['cultures.js','spot-guide.js']){
  const src=read(f);
  const line=src.split('\n').find(l=>/^\s*const escUrl=/.test(l));
  const escLine=src.split('\n').find(l=>/^\s*const esc=/.test(l));
  test(`${f} : escUrl n'accepte que https`,()=>{
    assert.ok(line&&escLine,'esc et escUrl définis');
    const ctx={};vm.createContext(ctx);vm.runInContext(escLine+'\n'+line+'\nthis.escUrl=escUrl;',ctx);
    const u=ctx.escUrl;
    assert.equal(u('https://www.gov.uk/foreign-travel-advice/greece/getting-help'),'https://www.gov.uk/foreign-travel-advice/greece/getting-help');
    assert.equal(u('https://x.org/a?b=1&c="d"'),'https://x.org/a?b=1&amp;c=&quot;d&quot;');
    for(const bad of ['javascript:alert(1)',' JavaScript:alert(1)','data:text/html,<b>x</b>','http://example.org','//evil.example','vbscript:x','',null,undefined])
      assert.equal(u(bad),'about:blank',String(bad));
  });
  test(`${f} : aucun lien de source ne passe par esc() seul`,()=>{
    for(const m of src.matchAll(/href="\$\{esc\(([^)]*)\)/g))
      assert.fail(`${f} : href="\${esc(${m[1]})}" ; utiliser escUrl pour une adresse venue des données`);
  });
}

test('cultures.js : les liens des sources envoient noreferrer',()=>{
  const src=read('cultures.js');
  for(const m of src.matchAll(/href="\$\{escUrl\([^)]*\)\}"[^>]*>/g)) assert.match(m[0],/rel="noopener noreferrer"/,m[0]);
});
