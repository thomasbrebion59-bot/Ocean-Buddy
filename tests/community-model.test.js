'use strict';
// Socle de la communauté, étape 2 (community-model.js) et textes des modèles (questions, pépites, tribus, apports).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const C=require('../community-model.js');
const Q=require('../questions-model.js');
const P=require('../pepites-model.js');
const T=require('../tribu-voyage-model.js');
const A=require('../apports-model.js');
const PR=require('../profil-model.js');
const PS=require('../propositions-model.js');
const SV=require('../suivi-model.js');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const MODELES=[['community-model.js',C],['questions-model.js',Q],['pepites-model.js',P],['tribu-voyage-model.js',T],['apports-model.js',A],['profil-model.js',PR],['propositions-model.js',PS],['suivi-model.js',SV]];

test('identifiants donnés par l appareil : préfixe et 16 caractères hexadécimaux',()=>{
  for(const p of C.PREFIXES){
    const id=C.nouvelId(p,crypto.randomBytes);
    assert.match(id,new RegExp('^'+p+'_[0-9a-f]{16}$'));
    assert.ok(C.idValide(p,id));
  }
  assert.equal(C.nouvelId('x',crypto.randomBytes),null);
  assert.ok(!C.idValide('q','a_'+'0'.repeat(16)));
  assert.ok(!C.idValide('q','q_'+'0'.repeat(15)));
  assert.ok(!C.idValide('q','q_'+'A'.repeat(16)));
  assert.match(Q.nouvelId(crypto.randomBytes),/^q_/);assert.match(Q.nouvelIdReponse(crypto.randomBytes),/^a_/);
  assert.match(P.nouvelId(crypto.randomBytes),/^g_/);assert.match(P.nouvelIdDemande(crypto.randomBytes),/^d_/);
  assert.match(T.nouvelId(crypto.randomBytes),/^t_/);assert.match(A.nouvelId(crypto.randomBytes),/^c_/);
});

test('texte d un membre : texte brut, contrôle des longueurs en caractères',()=>{
  assert.deepEqual(C.verifierTexte('  Le  parking\n est payant ?  ',{max:140}),{ok:true,texte:'Le parking est payant ?'});
  assert.deepEqual(C.verifierTexte('ab',{max:140}),{ok:false,raison:'longueur'});
  assert.deepEqual(C.verifierTexte(42,{max:140}),{ok:false,raison:'format'});
  assert.equal(C.verifierTexte('é'.repeat(90),{max:90}).ok,true);
  assert.equal(C.verifierTexte('🌊'.repeat(90),{max:90}).ok,true,'un émoji compte pour un caractère');
  assert.equal(C.verifierTexte('a'.repeat(91),{max:90}).ok,false);
  assert.equal(C.texteRecu('<b>x</b>',1,20),'<b>x</b>','rendu tel quel, comme du texte : jamais interprété');
  assert.equal(C.texteRecu('a'.repeat(300),1,280),null);
});

test('auteur public : empreinte et pseudo seulement, badge vérifié lié au pseudo',()=>{
  assert.deepEqual(C.auteurPublic({h:'0123456789abcdef0123',pseudo:'Lea_surf',verifie:true,email:'x@y.z',user_id:'u'}),{h:'0123456789abcdef0123',pseudo:'Lea_surf',verifie:true});
  assert.deepEqual(C.auteurPublic({h:'0123456789abcdef0123',pseudo:null,verifie:true}),{h:'0123456789abcdef0123',pseudo:null,verifie:false});
  assert.equal(C.auteurPublic({h:'xyz'}),null);
});

test('issue : un 503 ferme le service, le réseau n est jamais une liste vide',()=>{
  assert.equal(C.issue(0,null).etat,'reseau');
  assert.equal(C.issue(502,null).etat,'reseau');
  assert.equal(Q.issue(503,{error:'questions_fermees'}).etat,'ferme');
  assert.equal(Q.issue(503,{error:'questions_pleines'}).etat,'plein');
  assert.equal(Q.issue(503,{}).etat,'ferme');
  assert.equal(P.issue(503,{error:'file_pleine'}).message,'Beaucoup de pépites attendent la relecture. Réessaie dans quelques jours.');
  assert.equal(T.issue(503,{error:'tribus_fermees'}).etat,'ferme');
  assert.equal(C.issue(401,{error:'auth_required'}).etat,'compte');
  assert.equal(C.issue(403,{error:'profil_requis'}).etat,'profil');
  assert.equal(C.issue(403,{error:'regles_requises'}).code,'regles_requises');
  assert.equal(C.issue(403,{error:'compte_restreint'}).etat,'restreint');
  assert.equal(C.issue(429,{error:'rate_limited'}).etat,'limite');
  const t=Q.issue(422,{error:'texte_refuse',raison:'lien'});
  assert.equal(t.etat,'texte');assert.equal(t.raison,'lien');assert.equal(t.message,'Les liens ne sont pas acceptés.');
  assert.equal(C.issue(422,{error:'texte_refuse',raison:'<script>'}).raison,'format');
  assert.equal(C.issue(201,{}).ok,true);
  assert.equal(C.issue(418,{error:'inconnu'}).message,'Ça n’a pas marché. Réessaie plus tard.');
  /* Traduction : le français est la clé ; une traduction vide ou en erreur garde le français. */
  assert.equal(C.issue(0,null,{traduire:s=>s==='Pas de connexion. Réessaie plus tard.'?'No connection.':s}).message,'No connection.');
  assert.equal(C.issue(0,null,{traduire:()=>{throw Error('x');}}).message,'Pas de connexion. Réessaie plus tard.');
});

test('langues : chaque texte des modèles de la communauté est une clé de fr.json, traduite en anglais et en espagnol',()=>{
  const fr=new Set(JSON.parse(read('locales/source/fr.json')));
  const en=JSON.parse(read('locales/translations/en.json')),es=JSON.parse(read('locales/translations/es.json'));
  for(const [f,M] of MODELES)for(const s of M.textes()){
    assert.ok(fr.has(s),f+' fr.json : '+s);
    assert.ok(typeof en[s]==='string'&&en[s].trim(),f+' en : '+s);
    assert.ok(typeof es[s]==='string'&&es[s].trim(),f+' es : '+s);
    for(const m of s.match(/\{\d\}/g)||[]){assert.ok(en[s].includes(m),'en '+m+' : '+s);assert.ok(es[s].includes(m),'es '+m+' : '+s);}
  }
});

/* La prochaine extraction (scripts/i18n-extract.cjs) retrouve chaque texte des modèles dans leur code. Lancée sur une copie. */
test('extraction i18n : les textes des modèles de la communauté restent',()=>{
  const os=require('node:os'),{execFileSync}=require('node:child_process');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'communaute-extract-'));
  try{
    for(const d of ['scripts','mobile','data','locales/source'])fs.mkdirSync(path.join(tmp,d),{recursive:true});
    for(const f of fs.readdirSync(root))if(/\.(js|html)$/.test(f)&&fs.statSync(path.join(root,f)).isFile())fs.copyFileSync(path.join(root,f),path.join(tmp,f));
    for(const f of ['scripts/i18n-extract.cjs','mobile/client.js','data/culture-zones.json'])fs.copyFileSync(path.join(root,f),path.join(tmp,f));
    execFileSync(process.execPath,[path.join(tmp,'scripts','i18n-extract.cjs')],{stdio:'ignore'});
    const out=new Set(JSON.parse(fs.readFileSync(path.join(tmp,'locales','source','fr.json'),'utf8')));
    for(const [f,M] of MODELES)for(const s of M.textes())assert.ok(out.has(s),f+' extrait : '+s);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

test('modèles purs : ni DOM, ni réseau, ni stockage, ni données d exemple',()=>{
  for(const [f] of MODELES){
    const src=read(f).replace(/\/\*[\s\S]*?\*\//g,'');
    for(const interdit of ['document.','window.','fetch(','XMLHttpRequest','localStorage','sessionStorage','innerHTML','navigator.'])assert.ok(!src.includes(interdit),f+' : '+interdit);
  }
});

test('point 3, erreurs communes à toutes les écritures (GENS-CONTRAT.md § 3.1, § 3.7) ; tribus à 18 ans ou plus',()=>{
  for(const [c,m] of [['compte_banni','Ce compte ne peut plus écrire sur Ocean Buddy. Écris-nous si tu penses que c’est une erreur.'],
    ['compte_ferme','Ce compte est fermé : il ne peut plus rien publier.'],
    ['age_requis','Réponds d’abord à la question sur ton âge, dans ton profil public.'],
    ['regles_requises','Les règles ont changé : relis-les et accepte-les pour continuer.']])
    for(const M of [C,Q,P,T,A,PS])assert.equal(M.issue(403,{error:c}).message,m,c);
  /* Tribus : 18 ans ou plus, avec le libellé du contrat (jamais « majeurs » ni « vérifiés »). */
  assert.equal(T.issue(403,{error:'age_18_requis'}).message,'Réservé aux membres qui ont confirmé avoir 18 ans ou plus.');
  assert.equal(C.AGE_RELATION,18);assert.equal(C.AGE_MIN,15);
  /* Publier sans signer reste à 15 ans. */
  assert.equal(C.issue(403,{error:'profil_requis'}).message,'Crée ton profil public pour continuer (15 ans ou plus).');
  for(const [,M] of MODELES)for(const s of M.textes())assert.ok(!/majeur|membres vérifiés/i.test(s),s);
});

test('relecture : le message « Réservé aux membres… » suit le seuil donné par le serveur, jamais sous 18 ans',()=>{
  assert.equal(C.issue(403,{error:'age_18_requis'},{ageRelation:21}).message,'Réservé aux membres qui ont confirmé avoir 21 ans ou plus.');
  assert.equal(C.issue(403,{error:'age_18_requis'},{ageRelation:16}).message,'Réservé aux membres qui ont confirmé avoir 18 ans ou plus.');
  assert.equal(C.issue(403,{error:'age_18_requis'},{ageRelation:'21'}).message,'Réservé aux membres qui ont confirmé avoir 18 ans ou plus.');
});
