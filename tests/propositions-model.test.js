'use strict';
// « Proposer un spot » : modèle pur (propositions-model.js), d'après server/ob-api/PROPOSITIONS-CONTRAT.md.
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../propositions-model.js');
const C=require('../community-model.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ID='n_'+'0123456789abcdef';
const OK={id:ID,nom:' Plage  des Essais ',pays:'Maroc',lieu:'',activites:['bodyboard','surf'],niveau:'',origine:'jy_etais',description:'Une petite baie abritée, des vagues douces.'};

test('identifiant n_ (préfixe du socle) ; activités, niveaux, origines et motifs du contrat',()=>{
  assert.ok(C.PREFIXES.includes('n'));
  assert.match(M.nouvelId(crypto.randomBytes),/^n_[0-9a-f]{16}$/);
  assert.deepEqual(M.ACTIVITES,['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle']);
  const cat=read('scripts/build-ai-catalog.cjs').match(/allowedSports=new Set\(\[([^\]]+)\]\)/)[1];
  assert.deepEqual(JSON.parse('['+cat.replace(/'/g,'"')+']').sort(),[...M.ACTIVITES].sort());
  assert.deepEqual(M.ORIGINES,require('../apports-model.js').ORIGINES);
  assert.deepEqual(M.ETATS,['attente','retenue','refusee','retiree']);
  /* Mêmes listes que le serveur. */
  const srv=read('server/ob-api/src/propositions.js');
  for(const [nom,l] of [['ACTIVITES',M.ACTIVITES],['NIVEAUX',M.NIVEAUX],['ORIGINES',M.ORIGINES],['ETATS',M.ETATS]])
    assert.ok(srv.includes(`export const ${nom} = ${JSON.stringify(l).replace(/,/g,', ')};`),nom);
  assert.ok(srv.includes(`export const MOTIFS_REFUS = ${JSON.stringify(M.MOTIFS.filter(m=>m!=='sans_reponse')).replace(/,/g,', ')};`));
});

test('fermé par défaut : seul ouvert:true exactement ouvre ; bornes jamais au-delà du contrat',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},{ouvert:1},[],'ouvert'])assert.deepEqual(M.lireEtat(d),{ouvert:false});
  assert.deepEqual(M.lireEtat({ouvert:true,ageMin:12,descriptionMax:9000,parJour:99,enAttenteMax:'x'}),{ouvert:true,relecture:true,ageMin:15,descriptionMax:500,parJour:3,enAttenteMax:10});
});

test('corps : textes nettoyés, activités rangées, niveau facultatif, position arrondie AVANT l’envoi',()=>{
  const c=M.corpsProposition({...OK,position:{lat:31.123456,lon:-7.98765}});
  assert.equal(c.ok,true);
  assert.deepEqual(c.corps,{id:ID,nom:'Plage des Essais',pays:'Maroc',activites:['surf','bodyboard'],origine:'jy_etais',description:'Une petite baie abritée, des vagues douces.',position:{lat:31.123,lon:-7.988}});
  assert.deepEqual(M.corpsProposition({...OK,niveau:'expert',lieu:'Agadir',confirme:true}).corps.niveau,'expert');
  assert.equal(M.corpsProposition({...OK,confirme:true}).corps.confirme,true);
  assert.equal(M.corpsProposition({...OK,confirme:'oui'}).corps.confirme,undefined);
  assert.deepEqual(M.corpsProposition({...OK,position:{lat:-0.0001,lon:0.0004}}).corps.position,{lat:0,lon:0});
  assert.equal(M.arrondi(43.48765),43.488);
  /* Erreurs champ par champ. */
  const e=M.corpsProposition({id:ID,nom:'x',pays:'',lieu:'a'.repeat(81),activites:['ski'],origine:'internet',description:'court',niveau:'pro',position:{lat:95,lon:0}});
  assert.deepEqual(e,{ok:false,erreurs:{nom:'court',pays:'vide',lieu:'long',activites:'activite',niveau:'format',origine:'origine',description:'court',position:'format'}});
  assert.deepEqual(M.corpsProposition({...OK,id:'c_'+'0'.repeat(16)}),{ok:false,erreurs:{general:'champ_invalide'}});
  assert.deepEqual(M.corpsProposition({...OK,description:'🌊'.repeat(500)}).ok,true,'un émoji compte pour un caractère');
  assert.deepEqual(M.corpsRetirer(ID),{ok:true,corps:{id:ID}});
  assert.equal(M.corpsRetirer('n_x').ok,false);
});

test('messages : erreurs de champ, refus du serveur avec le champ, codes du contrat',()=>{
  assert.equal(M.messageErreur('nom','court'),'2 caractères au moins.');
  assert.equal(M.messageErreur('pays','vide'),'À remplir.');
  assert.equal(M.messageErreur('description','long'),'500 caractères au plus.');
  assert.equal(M.messageErreur('activites','activite'),'Choisis au moins une activité.');
  assert.equal(M.messageErreur('origine','origine'),'Dis-nous d’où tu le sais.');
  assert.equal(M.messageErreur('description','lien'),'Les liens ne sont pas acceptés.');
  assert.equal(M.champRefuse({error:'texte_refuse',raison:'lien',champ:'pays'}),'pays');
  assert.equal(M.champRefuse({champ:'constructor'}),null);
  assert.equal(M.issue(409,{error:'deja_propose'}).message,'Tu as déjà proposé ce spot.');
  assert.equal(M.issue(503,{error:'propositions_fermees'}).etat,'ferme');
  assert.equal(M.issue(503,{error:'file_pleine'}).etat,'plein');
  assert.equal(M.issue(503,{error:'propositions_pleines'}).etat,'plein');
  assert.equal(M.issue(404,{error:'introuvable'}).message,'Cette proposition n’est plus disponible.');
  assert.equal(M.issue(403,{error:'profil_requis'}).etat,'profil');
  for(const c of ['constructor','toString','__proto__'])assert.equal(typeof M.issue(409,{error:c}).message,'string');
  /* Traduction : le français est la clé. */
  assert.equal(M.libelle('titre',{traduire:s=>s==='Proposer un spot'?'Suggest a spot':s}),'Suggest a spot');
  assert.equal(M.vueProche({id:'hossegor',nom:'Hossegor'},{}).titre,'Ce spot existe peut-être déjà : Hossegor');
});

test('envoi : « existe peut-être déjà » sans rien d’enregistré ; réponse illisible = null',()=>{
  assert.deepEqual(M.lireEnvoi({enregistre:false,proche:{id:'hossegor',nom:'Hossegor'}}),{etat:'proche',proche:{id:'hossegor',nom:'Hossegor'}});
  assert.equal(M.lireEnvoi({enregistre:false,proche:{id:'A B',nom:'x'}}),null);
  assert.equal(M.lireEnvoi({enregistre:false}),null);
  assert.deepEqual(M.lireEnvoi({id:ID,etat:'attente',proche:null}),{etat:'attente',id:ID,proche:null});
  assert.deepEqual(M.lireEnvoi({id:ID,etat:'attente',proche:{id:'hossegor',nom:'Hossegor'}}).proche,{id:'hossegor',nom:'Hossegor'});
  for(const d of [null,{},{id:'c_'+'0'.repeat(16),etat:'attente'},{id:ID,etat:'publiee'}])assert.equal(M.lireEnvoi(d),null);
});

test('mes propositions : champs contrôlés, textes rendus tels quels, état et motif lisibles',()=>{
  const x={id:ID,nom:'<b>Baie</b>',pays:'Maroc',lieu:null,position:{lat:31.1234567,lon:-7.9},activites:['surf','ski'],niveau:'pro',origine:'local',description:'Texte',
    etat:'refusee',motif:'lieu_interdit',creeLe:'2026-12-14',decideLe:'2026-12-15',user_id:'u',email:'x@example.com'};
  const l=M.lireMiennes({ouvert:true,propositions:[x,{...x},{id:'n_bad'},{...x,id:'n_'+'1'.repeat(16),nom:''}]});
  assert.equal(l.ok,true);assert.equal(l.propositions.length,1);
  const p=l.propositions[0];
  assert.deepEqual(p,{id:ID,nom:'<b>Baie</b>',pays:'Maroc',lieu:null,position:{lat:31.123,lon:-7.9},activites:['surf'],niveau:null,origine:'local',description:'Texte',
    etat:'refusee',motif:'lieu_interdit',creeLe:'2026-12-14',decideLe:'2026-12-15'});
  assert.deepEqual(M.etatAffiche(p),{etat:'refusee',libelle:'Refusée',detail:'Lieu privé ou interdit d’accès.',retirable:false});
  assert.deepEqual(M.etatAffiche({etat:'retenue'}),{etat:'retenue',libelle:'Retenue',detail:'L’équipe s’en sert pour préparer une fiche.',retirable:true});
  assert.deepEqual(M.etatAffiche({etat:'attente'}).retirable,true);
  assert.deepEqual(M.etatAffiche({etat:'retiree'}),{etat:'retiree',libelle:'Retirée',detail:null,retirable:false});
  assert.equal(M.etatAffiche({etat:'refusee',motif:'sans_reponse'}).detail,'Pas relue à temps. Tu peux la proposer à nouveau.');
  assert.equal(M.etatAffiche({etat:'refusee',motif:'inconnu'}).detail,'Pas retenue par l’équipe.');
  /* Service fermé depuis : ses propositions restent lisibles ; réponse sans liste = illisible. */
  assert.deepEqual(M.lireMiennes({ouvert:false,propositions:[]}),{ok:true,ouvert:false,propositions:[]});
  for(const d of [null,{},{ouvert:true}])assert.deepEqual(M.lireMiennes(d),{ok:false});
});

test('textes : aucun « IA », tutoiement, une ligne d’accroche courte',()=>{
  for(const s of M.textes()){assert.ok(!/\bIA\b/.test(s),s);assert.ok(!/\bvous\b|\bvotre\b/i.test(s),s);}
  assert.equal(M.TEXTES.entree,'Il manque un spot ? Propose-le');
  assert.ok(!read('propositions-model.js').includes('@')||!/[\w.]+@[\w.]+/.test(read('propositions-model.js').replace(/\/\*[\s\S]*?\*\//g,'')));
});
