'use strict';
// « Ton profil public » : modèle pur (profil-model.js), d'après server/ob-api/RETOURS-CONTRAT.md § 7.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const P=require('../profil-model.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

/* Réponses d'exemple de ce test seulement. */
const SANS={ouvert:true,profil:null,regles:'2026-12',aJour:false,ageMin:15};
const AVEC={ouvert:true,profil:{pseudo:'Lea_surf',activites:['surf','plongee'],niveau:'intermediaire',fondateur:true,regles:'2026-12',restreint:false,creeLe:1},regles:'2026-12',aJour:true,ageMin:15};

test('lecture de GET /profil/moi : fermé, douteux ou en panne = rien à demander',()=>{
  for(const [s,d] of [[200,null],[200,{}],[200,{...SANS,ouvert:false}],[200,{...SANS,ouvert:'true'}],[200,{...SANS,regles:''}],[200,{...SANS,regles:'a b'}],[503,{error:'retours_fermes'}],[404,null],[403,null]])
    assert.equal(P.lireProfilMoi(s,d).etat,'ferme',JSON.stringify([s,d]));
  assert.equal(P.lireProfilMoi(401,{error:'unauthenticated'}).etat,'compte');
  for(const s of [0,429,500,502])assert.equal(P.lireProfilMoi(s,null).etat,'passager');
  for(const [s,d] of [[200,null],[401,null],[0,null],[503,null]])assert.equal(P.aDemander(P.lireProfilMoi(s,d)),false);
});

test('à créer, à relire, à jour : la feuille ne s’ouvre que s’il manque le profil ou l’accord',()=>{
  const a=P.lireProfilMoi(200,SANS);
  assert.deepEqual(a,{etat:'a_creer',regles:'2026-12',ageMin:15,ageRelation:18,age18:null,ageQuestion:false,profil:null});
  assert.equal(P.aDemander(a),true);
  const b=P.lireProfilMoi(200,{...AVEC,aJour:false});
  assert.equal(b.etat,'a_relire');assert.equal(P.aDemander(b),true);
  const c=P.lireProfilMoi(200,AVEC);
  assert.equal(c.etat,'a_jour');assert.equal(P.aDemander(c),false);
  assert.deepEqual(c.profil,{pseudo:'Lea_surf',activites:['surf','plongee'],niveau:'intermediaire',restreint:false});
  /* aJour doit être exactement true ; champs hors du contrat écartés ; âge jamais sous 15 ans. */
  assert.equal(P.lireProfilMoi(200,{...AVEC,aJour:'true'}).etat,'a_relire');
  const x=P.lireProfilMoi(200,{...AVEC,ageMin:12,profil:{...AVEC.profil,pseudo:'<b>x</b>',activites:['surf','surf','parapente'],niveau:'pro',email:'x@example.com'}});
  assert.deepEqual(x.profil,{pseudo:null,activites:['surf'],niveau:null,restreint:false});
  assert.equal(x.ageMin,15);
});

test('pseudo : mêmes règles de format que le serveur, facultatif',()=>{
  for(const ok of ['Lea_surf','abc','Ines.glisse','a-b_c.d','A'.repeat(20),'surf12345'])assert.equal(P.verifierPseudo(ok).ok,true,ok);
  for(const ko of ['ab','a b','éric','_lea','A'.repeat(21),'lea@surf','lea123456','06.12.34.56.78'])assert.deepEqual(P.verifierPseudo(ko),{ok:false,raison:'format'},ko);
  for(const vide of ['',' ',null,undefined])assert.deepEqual(P.verifierPseudo(vide),{ok:true,pseudo:null});
  assert.deepEqual(P.verifierPseudo('  Lea_surf '),{ok:true,pseudo:'Lea_surf'});
});

test('corps de PUT /profil/moi : âge et accord obligatoires, jamais devinés ; pseudo envoyé seulement s’il change',()=>{
  const lu=P.lireProfilMoi(200,SANS);
  assert.deepEqual(P.corpsProfil(lu,{}),{ok:false,erreurs:{age15:'age_requis',accord:'regles_requises'}});
  assert.deepEqual(P.corpsProfil(lu,{age15:'true',accord:1}).erreurs,{age15:'age_requis',accord:'regles_requises'});
  assert.deepEqual(P.corpsProfil(lu,{pseudo:'a b',age15:true,accord:true}),{ok:false,erreurs:{pseudo:'format'}});
  assert.deepEqual(P.corpsProfil(lu,{age15:true,accord:true}),{ok:true,corps:{regles:'2026-12',age15:true,activites:[],niveau:null}});
  assert.deepEqual(P.corpsProfil(lu,{pseudo:' Nina ',activites:['surf','kayak','surf','vol'],niveau:'expert',age15:true,accord:true}).corps,
    {regles:'2026-12',age15:true,activites:['surf','kayak'],niveau:'expert',pseudo:'Nina'});
  assert.equal(P.corpsProfil(lu,{niveau:'pro',age15:true,accord:true}).corps.niveau,null);
  /* Profil existant : même pseudo = pas de champ pseudo (pas de changement compté) ; vidé = null (retiré). */
  const a=P.lireProfilMoi(200,{...AVEC,aJour:false});
  assert.ok(!('pseudo' in P.corpsProfil(a,{pseudo:'Lea_surf',age15:true,accord:true}).corps));
  assert.equal(P.corpsProfil(a,{pseudo:'',age15:true,accord:true}).corps.pseudo,null);
  assert.equal(P.corpsProfil(a,{pseudo:'Lea2',age15:true,accord:true}).corps.pseudo,'Lea2');
  /* Sans version des règles lue au serveur : rien ne part. */
  assert.equal(P.corpsProfil(null,{age15:true,accord:true}).ok,false);
  assert.equal(P.corpsProfil({regles:''},{age15:true,accord:true}).ok,false);
});

test('réponses de PUT /profil/moi : erreur posée sous le bon champ, message clair',()=>{
  assert.deepEqual(P.issueProfil(200,AVEC),{ok:true,etat:'ok',message:null});
  const pris=P.issueProfil(409,{error:'pseudo_pris'});
  assert.deepEqual([pris.etat,pris.champ,pris.message],['champ','pseudo','Ce pseudo est déjà pris. Essaie une variante.']);
  assert.equal(P.issueProfil(400,{error:'pseudo_refuse',raison:'mot'}).message,'Ce pseudo n’est pas accepté. Choisis-en un autre.');
  assert.equal(P.issueProfil(400,{error:'pseudo_refuse',raison:'reserve'}).message,'Ce pseudo est réservé. Choisis-en un autre.');
  assert.equal(P.issueProfil(400,{error:'pseudo_refuse',raison:'constructor'}).message,'3 à 20 caractères : lettres sans accent, chiffres, point, tiret ou tiret bas.');
  /* L'app envoie toujours age15:true : un 403 age_requis vise la question « As-tu 18 ans ou plus ? » (GENS-CONTRAT.md § 3.1). */
  assert.deepEqual([P.issueProfil(403,{error:'age_requis'}).champ,P.issueProfil(403,{error:'age_requis'}).message],['age18','Réponds à cette question pour continuer.']);
  assert.equal(P.messageErreur('age15','age_requis'),'Il faut avoir 15 ans ou plus pour contribuer.','15 ans pour publier sans signer : inchangé');
  assert.equal(P.issueProfil(403,{error:'regles_requises'}).champ,'accord');
  assert.equal(P.issueProfil(400,{error:'regles_perimees'}).etat,'perime');
  assert.equal(P.issueProfil(401,{error:'unauthenticated'}).etat,'compte');
  assert.equal(P.issueProfil(503,{error:'retours_fermes'}).etat,'ferme');
  assert.equal(P.issueProfil(429,{error:'limite'}).etat,'limite');
  assert.equal(P.issueProfil(0,null).etat,'reseau');
  for(const c of ['constructor','toString','__proto__'])assert.ok(P.issueProfil(400,{error:c}).message.length>3);
});

test('la feuille : cases jamais cochées d’avance, règles lisibles sur place, libellés traduits',()=>{
  assert.deepEqual(P.vue(P.lireProfilMoi(503,null)),{etat:'ferme'});
  const v=P.vue(P.lireProfilMoi(200,SANS));
  assert.equal(v.titre,'Ton profil public');assert.equal(v.envoyer,'Créer mon profil');
  assert.equal(v.age.libelle,'J’ai 15 ans ou plus');
  assert.equal(v.age.coche,false);assert.equal(v.accord.coche,false);
  assert.deepEqual(v.activites.choix.map(c=>c.v),P.ACTIVITES);
  assert.deepEqual(v.niveau.choix.map(c=>[c.v,c.on]),[['',true],['debutant',false],['intermediaire',false],['expert',false]]);
  assert.equal(v.regles.points.length,8);
  assert.ok(v.regles.points.at(-1).endsWith('oceanbuddy.contact@gmail.com'));
  assert.ok(v.regles.points.some(t=>/relu/.test(t))&&v.regles.points.some(t=>/signaler/.test(t))&&v.regles.points.some(t=>/publicité/.test(t)));
  /* Profil existant, règles changées : ses valeurs reprises, les cases toujours vides. */
  const r=P.vue(P.lireProfilMoi(200,{...AVEC,aJour:false}));
  assert.equal(r.pseudo.valeur,'Lea_surf');assert.equal(r.envoyer,'Accepter et continuer');
  assert.deepEqual(r.activites.choix.filter(c=>c.on).map(c=>c.v),['surf','plongee']);
  assert.equal(r.niveau.choix.find(c=>c.on).v,'intermediaire');
  assert.equal(r.age.coche,false);assert.equal(r.accord.coche,false);
  /* Traduction : le français est la clé ; {0} rempli après. */
  const en=P.vue(P.lireProfilMoi(200,SANS),{traduire:s=>s==='J’ai {0} ans ou plus'?'I am {0} or older':s});
  assert.equal(en.age.libelle,'I am 15 or older');
  assert.equal(P.messageErreur('pseudo','pris'),'Ce pseudo est déjà pris. Essaie une variante.');
});

test('modèle pur : ni DOM, ni réseau, ni stockage ; aucune adresse autre que le contact public',()=>{
  const src=read('profil-model.js').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const interdit of ['document.','window.','fetch(','XMLHttpRequest','localStorage','sessionStorage','innerHTML','navigator.'])assert.ok(!src.includes(interdit),interdit);
  assert.deepEqual([...new Set(read('profil-model.js').match(/[\w.+-]+@[\w-]+\.[\w.]+/g))],['oceanbuddy.contact@gmail.com']);
  assert.ok(!/\bIA\b/.test(read('profil-model.js')));
  for(const s of P.textes())assert.ok(!/oceanbuddy\.contact/.test(s),'l’adresse n’est pas dans une clé de traduction : '+s);
});

/* ---------- Contenu des gens, lot (a) : « As-tu 18 ans ou plus ? » (server/ob-api/GENS-CONTRAT.md § 3.1) ---------- */
const R27={ouvert:true,profil:null,regles:'2027-01',aJour:false,ageMin:15,ageRelation:18,age18:null,majeur:false,relationSuspendue:false};

test('point 2, question d’âge : posée avec les règles, Oui / Non sans réponse choisie d’avance, sans dire ce qu’elle ouvre',()=>{
  const lu=P.lireProfilMoi(200,R27);
  assert.deepEqual([lu.age18,lu.ageQuestion,lu.ageRelation,P.questionAge(lu)],[null,true,18,true]);
  const v=P.vue(lu);
  assert.deepEqual(v.age18,{question:'As-tu 18 ans ou plus ?',oui:'Oui',non:'Non',visible:true});
  /* Rien ne dit ce que la réponse ouvre (ni pseudo, ni signer, ni tribu) ; la case des 15 ans reste. */
  assert.ok(!/pseudo|sign|tribu|débloqu|accès/i.test(v.age18.question+v.intro),v.age18.question);
  assert.equal(v.age.libelle,'J’ai 15 ans ou plus');
  /* Pas de réponse : rien ne part. Oui ou Non : age18 et la version des règles partent (PUT /profil/moi). */
  assert.deepEqual(P.corpsProfil(lu,{age15:true,accord:true}),{ok:false,erreurs:{age18:'age_requis'}});
  for(const x of [null,undefined,'true','oui',1])assert.equal(P.corpsProfil(lu,{age15:true,accord:true,age18:x}).erreurs.age18,'age_requis',String(x));
  assert.deepEqual(P.corpsProfil(lu,{age15:true,accord:true,age18:true}).corps,{regles:'2027-01',age15:true,activites:[],niveau:null,age18:true});
  assert.equal(P.corpsProfil(lu,{age15:true,accord:true,age18:false}).corps.age18,false);
  assert.equal(P.messageErreur('age18','age_requis'),'Réponds à cette question pour continuer.');
  /* Déjà répondu (Oui ou Non) : jamais reposée, rien n'est renvoyé. Serveur plus ancien (pas de clé age18) : pas de question. */
  for(const d of [{...R27,age18:true},{...R27,age18:false},{...R27,age18:undefined},(({age18,...x})=>x)(R27)]){
    const l=P.lireProfilMoi(200,d);
    assert.equal(P.questionAge(l),false,JSON.stringify(d.age18));assert.equal(P.vue(l).age18.visible,false);
    assert.ok(!('age18' in P.corpsProfil(l,{age15:true,accord:true,age18:true}).corps));
  }
  /* Seuil lu au serveur, jamais sous 18. */
  assert.equal(P.lireProfilMoi(200,{...R27,ageRelation:16}).ageRelation,18);
  assert.equal(P.vue(P.lireProfilMoi(200,{...R27,ageRelation:21})).age18.question,'As-tu 21 ans ou plus ?');
  /* Réponses du serveur. */
  assert.deepEqual([P.issueProfil(409,{error:'age_verrouille'}).champ,P.issueProfil(409,{error:'age_verrouille'}).message],['age18','Ta réponse ne peut pas changer pour l’instant. Écris-nous si c’est une erreur.']);
});

test('point 2, signer (pseudo visible) : réservé aux membres qui ont confirmé avoir 18 ans ou plus ; publier sans signer reste à 15 ans',()=>{
  const de=d=>P.signature(P.lireProfilMoi(200,{...R27,aJour:true,profil:{pseudo:'Lea_surf',activites:[],niveau:null,regles:'2027-01',restreint:false},...d}));
  assert.equal(de({age18:true}),'libre');
  assert.equal(de({age18:false}),'reserve');
  assert.equal(de({age18:null}),'a_confirmer','pas encore répondu : la question d’abord');
  assert.equal(P.signature(P.lireProfilMoi(200,AVEC)),'libre','serveur plus ancien : il décide');
  assert.equal(P.signature(null),'libre');assert.equal(P.signature({etat:'compte'}),'libre');
  /* Le libellé du contrat, mot pour mot ; jamais « majeurs » ni « vérifiés ». */
  const r=P.reserve(P.lireProfilMoi(200,{...R27,age18:false}));
  assert.equal(r,'Réservé aux membres qui ont confirmé avoir 18 ans ou plus.');
  for(const s of [...P.textes(),r])assert.ok(!/majeur|vérifiés|verifies/i.test(s),s);
  /* Profil à jour mais question en attente : la feuille dit seulement de vérifier son profil. */
  const v=P.vue(P.lireProfilMoi(200,{...R27,aJour:true,profil:{pseudo:'Lea_surf',activites:[],niveau:null}}));
  assert.deepEqual([v.etat,v.intro,v.age18.visible,v.envoyer],['a_jour','Vérifie ton profil public avant de continuer.',true,'Accepter et continuer']);
});
