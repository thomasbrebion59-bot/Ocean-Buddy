'use strict';
// « Tribu de voyage partagée » : modèle pur (tribu-voyage-model.js), d'après TRIBU-CONTRAT.md partie C.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const T=require('../tribu-voyage-model.js');
const A=require('../attente-model.js');

/* Exemples de tests seulement (contrat § 0.4 : aucun faux contenu servi). */
const TID='t_9a8b7c6d5e4f3a2b',ML='4c5d6e7f8091a2b3c4d5',MT='9f8e7d6c5b4a39281706',O1='o_'+'a'.repeat(16),O2='o_'+'b'.repeat(16);
const SIG='A'.repeat(43);
const tribu=(o={})=>({id:TID,nom:'Portugal entre potes',debut:'2027-04-10',fin:'2027-04-17',role:'membre',
  membres:[{m:ML,surnom:'Léa',role:'createur',moi:false},{m:MT,surnom:'Tom',role:'membre',moi:true}],
  spots:[{spot:'ericeira-ribeira-dilhas',pour:2,contre:0,monVote:1,ajoutePar:ML}],
  dispos:[{m:ML,debut:'2027-04-08',fin:'2027-04-20'}],datesCommunes:[{debut:'2027-04-10',fin:'2027-04-17',membres:2}],
  sac:[{id:O1,cle:'gourde',libelle:null,quantite:1,prisPar:MT,coche:false}],pepites:['g_'+'1'.repeat(16)],rev:14,...o});
const jour=(s,h=10)=>new Date(s+'T'+String(h).padStart(2,'0')+':00:00').getTime();

test('fermé par défaut : serveur fermé, injoignable ou douteux = rien à afficher',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},[],{ouvert:false,tribus:[{id:TID,nom:'x'}]}])assert.deepEqual(T.lireListe(d),{ouvert:false});
  assert.deepEqual(T.lireEtat(null),{ouvert:false});
  assert.deepEqual(T.vueListe(T.lireListe(null)),{etat:'ferme'});
  assert.equal(T.lireTribu(null),null);
  assert.equal(T.vue(null).etat,'introuvable');
});

test('lecture d une tribu : forme du contrat, champ par champ, rien du compte des autres',()=>{
  const t=T.lireTribu({tribu:{...tribu(),membres:[{m:ML,surnom:'Léa',role:'createur',moi:false,pseudo:'Lea_surf',user_id:'u1'},{m:MT,surnom:'Tom',role:'membre',moi:true}]}});
  assert.equal(t.id,TID);assert.equal(t.membres.length,2);
  assert.deepEqual(Object.keys(t.membres[0]).sort(),['m','moi','role','surnom']);
  assert.ok(!JSON.stringify(t).includes('Lea_surf')&&!JSON.stringify(t).includes('user_id'));
  assert.deepEqual(T.lireTribu(tribu()),t,'avec ou sans enveloppe {tribu}');
  assert.equal(T.lireTribu(tribu({membres:[]})),null);
  assert.equal(T.lireTribu(tribu({membres:Array.from({length:9},(_,i)=>({m:String(i).repeat(20),surnom:'M'+i,role:'membre'}))})),null,'9 membres');
  assert.equal(T.lireTribu(tribu({nom:''})),null);
  /* Une disponibilité ou un objet d un inconnu est écarté ; un vote hors bornes revient à 0. */
  const x=T.lireTribu(tribu({dispos:[{m:'f'.repeat(20),debut:'2027-04-01',fin:'2027-04-02'}],spots:[{spot:'a-b',pour:2,contre:0,monVote:5,ajoutePar:'f'.repeat(20)}],
    sac:[{id:O1,cle:null,libelle:null,quantite:1},{id:O2,cle:'wax',quantite:99,prisPar:'f'.repeat(20)}]}));
  assert.equal(x.dispos.length,0);assert.equal(x.spots[0].monVote,0);assert.equal(x.spots[0].ajoutePar,null);
  assert.deepEqual(x.sac,[{id:O2,cle:'wax',libelle:null,quantite:1,prisPar:null,coche:false,ajoutePar:null}]);
  /* Clé du sac : la règle du serveur (chiffres et tirets permis) ; ajoutePar recopié s'il est un membre. */
  const y=T.lireTribu(tribu({sac:[{id:O1,cle:'combi-3-2',quantite:1,ajoutePar:MT},{id:O2,cle:'4x4',quantite:1,ajoutePar:'f'.repeat(20)}]}));
  assert.deepEqual(y.sac.map(o=>[o.cle,o.ajoutePar]),[['combi-3-2',MT],['4x4',null]]);
  assert.equal(T.lireTribu(tribu({debut:'2027-04-10',fin:'2027-04-01'})).fin,null,'une fin avant le début ne compte pas');
});

test('liste des tribus et relecture par « rev »',()=>{
  const avant=T.lireListe({ouvert:true,tribus:[{id:TID,nom:'Portugal',membres:2,role:'createur',debut:null,fin:null,rev:3}]});
  const apres=T.lireListe({ouvert:true,tribus:[{id:TID,nom:'Portugal',membres:2,role:'createur',rev:4},{id:'t_'+'c'.repeat(16),nom:'Bali',membres:3,role:'membre',rev:0}]});
  assert.deepEqual(T.aRelire(avant,apres),[TID,'t_'+'c'.repeat(16)]);
  assert.deepEqual(T.aRelire(apres,apres),[]);
  const vide=T.vueListe(T.lireListe({ouvert:true,tribus:[]}));
  assert.equal(vide.etat,'vide');assert.equal(vide.invitation.bouton,'Créer une tribu');
});

test('votes : pouce haut, bas ou retiré ; classement par pouces',()=>{
  const t=T.lireTribu(tribu({spots:[{spot:'a-1',pour:1,contre:0,monVote:1},{spot:'b-2',pour:2,contre:1,monVote:0},{spot:'c-3',pour:2,contre:0,monVote:0}]}));
  assert.deepEqual(T.classerSpots(t).map(s=>s.spot),['c-3','b-2','a-1'],'à score égal, le plus de « pour »');
  const v=T.voter(t,'a-1',-1);
  assert.deepEqual(v.spots[0],{spot:'a-1',pour:0,contre:1,monVote:-1,ajoutePar:null});
  assert.deepEqual(T.voter(v,'a-1',0).spots[0],{spot:'a-1',pour:0,contre:0,monVote:0,ajoutePar:null});
  assert.equal(t.spots[0].monVote,1,'copie');
  assert.deepEqual(T.appliquerVote(t,{spot:'b-2',pour:3,contre:1,monVote:1}).spots[1],{spot:'b-2',pour:3,contre:1,monVote:1,ajoutePar:null});
  assert.deepEqual(T.corpsVote(TID,'a-1',0),{ok:true,corps:{tribu:TID,spot:'a-1',pouce:0}});
  assert.equal(T.corpsVote(TID,'a-1',2).ok,false);
});

test('sac commun : mêmes objets et mêmes mots que « Dans ton sac » (field-guide.js)',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','field-guide.js'),'utf8');
  const bloc=nom=>{const m=src.match(new RegExp('const '+nom+'=([\\s\\S]*?);\\n'));assert.ok(m,nom);return JSON.parse(JSON.stringify(vm.runInNewContext('('+m[1]+')')));};
  assert.deepEqual(T.SAC,bloc('SAC'));
  assert.deepEqual(T.SAC_ALL,bloc('SAC_ALL'));
  assert.deepEqual(T.SAC_LABEL,bloc('SAC_LABEL'));
  assert.match(src,/const sacItems=act=>\[\.\.\.\(SAC\[act\]\|\|\[\]\),\.\.\.SAC_ALL\];/,'même règle que sacItems');
  assert.deepEqual(T.sacItems('surf'),['planche','leash','combinaison','gourde','creme']);
});

test('sac commun : suggestions, « Je l apporte », progression, corps du contrat',()=>{
  const t=T.lireTribu(tribu());
  assert.deepEqual(T.sacSuggestions(['surf','bodyboard'],t).map(x=>x.cle),['planche','leash','combinaison','creme','bodyboard','palmes']);
  assert.equal(T.sacSuggestions(['surf'],t)[0].libelle,'Planche');
  assert.deepEqual(T.sacSuggestions([],T.lireTribu(tribu({sac:[]}))).map(x=>x.cle),['gourde','creme']);
  const o=T.objetsSac(t);
  assert.equal(o[0].nom,'Gourde');assert.equal(o[0].apporte,'Apporté par Tom');assert.equal(o[0].parMoi,true);
  assert.equal(T.objetsSac(T.lireTribu(tribu({sac:[{id:O1,cle:null,libelle:'Wax froide',quantite:2,prisPar:null}]})))[0].apporte,'Personne ne l’apporte encore');
  assert.deepEqual(T.progressionSac(t),{total:1,coches:0,pris:1});
  assert.deepEqual(T.corpsSac('ajouter',{tribu:TID,cle:'creme'}),{ok:true,corps:{tribu:TID,action:'ajouter',cle:'creme',quantite:1}});
  assert.deepEqual(T.corpsSac('ajouter',{tribu:TID,libelle:' Wax  froide ',quantite:2}),{ok:true,corps:{tribu:TID,action:'ajouter',libelle:'Wax froide',quantite:2}});
  assert.equal(T.corpsSac('ajouter',{tribu:TID,libelle:'a'.repeat(41)}).erreur,'texte_refuse');
  assert.equal(T.corpsSac('ajouter',{tribu:TID,cle:'creme',quantite:21}).erreur,'champ_invalide');
  assert.deepEqual(T.corpsSac('prendre',{tribu:TID,id:O1}),{ok:true,corps:{tribu:TID,action:'prendre',id:O1}});
  assert.equal(T.corpsSac('voler',{tribu:TID,id:O1}).ok,false);
  assert.equal(T.appliquerSac(t,{sac:[]}).sac.length,0);
});

test('J-x commun : AttenteModel sur les dates arrêtées, rien sans date',()=>{
  const t=T.lireTribu(tribu());
  const j=T.compteARebours(t,jour('2027-04-01'));
  assert.deepEqual(j,{etat:'avant',libelle:'J-9',jours:9,date:'2027-04-10',spotId:'ericeira-ribeira-dilhas'});
  const viaAttente=A.prochainDepart([{id:TID,name:t.nom,start:t.debut,steps:[{spotId:'ericeira-ribeira-dilhas',date:''}]}],jour('2027-04-01'));
  assert.equal(j.jours,viaAttente.jours);
  assert.equal(T.compteARebours(t,jour('2027-04-10')).etat,'jour_j');
  assert.equal(T.compteARebours(t,jour('2027-04-10')).libelle,'Jour J');
  assert.equal(T.compteARebours(t,jour('2027-04-12')).etat,'pendant');
  assert.equal(T.compteARebours(t,jour('2027-04-18')).etat,'fini');
  assert.equal(T.compteARebours(T.lireTribu(tribu({debut:null,fin:null})),jour('2027-04-01')).etat,'sans_date');
  assert.equal(T.compteARebours(T.lireTribu(tribu({spots:[]})),jour('2027-04-01')).jours,9,'sans spot, le même compte');
  /* La ligne du moment vient d AttenteModel : rien d inventé sans données. */
  assert.equal(T.ligneDuMoment(t,{id:'ericeira-ribeira-dilhas',sports:['surf']},{},jour('2027-04-01')),null);
  const l=T.ligneDuMoment(t,{id:'ericeira-ribeira-dilhas',country:'pt'},{guide:{countries:{pt:{hello:['Olá']}}}},jour('2027-04-08'));
  assert.equal(l.etape,'salutation');assert.equal(l.mot,'Olá');
  assert.equal(T.ligneDuMoment(t,{id:'autre-spot'},{},jour('2027-04-08')),null);
});

test('dates : 3 plages au plus, la fin suit le début ; dates communes du serveur',()=>{
  assert.deepEqual(T.corpsDispos(TID,[{debut:'2027-04-08',fin:'2027-04-20'}]),{ok:true,corps:{tribu:TID,dispos:[{debut:'2027-04-08',fin:'2027-04-20'}]}});
  assert.equal(T.corpsDispos(TID,[{debut:'2027-04-20',fin:'2027-04-08'}]).erreur,'dates_invalides');
  assert.equal(T.corpsDispos(TID,[{debut:'2027-02-30',fin:'2027-03-02'}]).erreur,'dates_invalides');
  assert.equal(T.corpsDispos(TID,Array(4).fill({debut:'2027-04-08',fin:'2027-04-09'})).ok,false);
  assert.deepEqual(T.corpsDispos(TID,[]).corps.dispos,[],'0 plage : retirer les siennes');
  assert.deepEqual(T.lireDatesCommunes({datesCommunes:[{debut:'2027-04-10',fin:'2027-04-17',membres:2},{debut:'x',fin:'y',membres:1}]}),[{debut:'2027-04-10',fin:'2027-04-17',membres:2}]);
  assert.equal(T.vue(T.lireTribu(tribu())).datesCommunes[0].ligne,'2 membres libres sur 2');
});

test('lien d invitation : jeton lu dans le fragment, jamais vérifié côté app',()=>{
  const jeton='v1.i_'+'e'.repeat(16)+'.1807000000.'+SIG;
  assert.equal(T.jetonDepuisLien('https://oceanbuddy.app/tribu/#i='+jeton),jeton);
  assert.equal(T.jetonDepuisLien(jeton),jeton);
  assert.equal(T.jetonDepuisLien('https://oceanbuddy.app/tribu/?i='+jeton),null,'pas dans la requête');
  assert.equal(T.jetonDepuisLien('https://oceanbuddy.app/tribu/#i=v1.i_x.1.abc'),null);
  assert.equal(T.jetonDepuisLien('https://oceanbuddy.app/tribu/#i='+jeton+'<script>'),null);
  assert.equal(T.jetonExpire(jeton,1806999999000),false);assert.equal(T.jetonExpire(jeton,1807000000000),true);
  assert.equal(T.jetonExpire('n importe quoi',0),true);
  const inv=T.lireInvitation({id:'i_'+'e'.repeat(16),lien:'https://oceanbuddy.app/tribu/#i='+jeton,expireLe:1807000000000,places:3});
  assert.equal(inv.jeton,jeton);
  assert.equal(T.lireInvitation({id:'i_'+'f'.repeat(16),lien:'https://oceanbuddy.app/tribu/#i='+jeton,places:3}),null,'jeton d une autre invitation');
  assert.equal(T.lireInvitation({id:'i_'+'e'.repeat(16),lien:'https://ailleurs.example/tribu/#i='+jeton,places:3}),null);
  assert.deepEqual(T.corpsInvitation({tribu:TID,places:2}),{ok:true,corps:{tribu:TID,jours:3,places:2}});
  assert.deepEqual(T.corpsInvitation({tribu:TID}),{ok:true,corps:{tribu:TID,jours:3}},'places facultatif : le serveur prend les places libres');
  assert.equal(T.corpsInvitation({tribu:TID,places:3,libres:2}).erreur,'tribu_complete');
  assert.equal(T.corpsInvitation({tribu:TID,libres:0}).erreur,'tribu_complete');
  assert.equal(T.corpsInvitation({tribu:TID,places:2,libres:2}).ok,true);
  assert.equal(T.corpsInvitation({tribu:TID,jours:8,places:2}).ok,false);
  assert.equal(T.corpsInvitation({tribu:TID,places:8}).ok,false);
  assert.deepEqual(T.corpsRejoindre(jeton,' Tom '),{ok:true,corps:{jeton,surnom:'Tom'}});
  assert.equal(T.corpsRejoindre(jeton,'a'.repeat(21)).erreur,'surnom_refuse');
  assert.equal(T.corpsApercu('faux').erreur,'lien_invalide');
  /* Aperçu : le nom et le nombre de membres, rien d autre. */
  const ap=T.lireApercu({nom:'Portugal entre potes',membres:3,places:2,membresListe:['Léa']});
  assert.deepEqual(Object.keys(ap).sort(),['ligne','membres','nom','places']);
  assert.equal(ap.ligne,'Portugal entre potes · 3 membres');
});

test('rôles : dates et exclusion réservées au créateur, avant même l envoi',()=>{
  const membre=T.lireTribu(tribu()),createur=T.lireTribu(tribu({role:'createur'}));
  assert.equal(T.corpsModification(membre,{debut:'2027-05-01'}).erreur,'role_requis');
  assert.deepEqual(T.corpsModification(membre,{nom:'Portugal'}),{ok:true,id:TID,corps:{nom:'Portugal'}});
  assert.deepEqual(T.corpsModification(createur,{debut:'2027-05-01',fin:'2027-05-08'}).corps,{debut:'2027-05-01',fin:'2027-05-08'});
  assert.equal(T.corpsModification(createur,{debut:'2027-05-08',fin:'2027-05-01'}).erreur,'dates_invalides');
  assert.equal(T.corpsExclure(membre,ML).erreur,'role_requis');
  assert.deepEqual(T.corpsExclure(createur,MT),{ok:true,corps:{tribu:TID,membre:MT}});
  assert.deepEqual(T.corpsCreation({id:TID,nom:'Portugal',surnom:'Tom'}),{ok:true,corps:{id:TID,nom:'Portugal',surnom:'Tom'}});
  assert.equal(T.corpsCreation({id:TID,nom:'a'.repeat(41),surnom:'Tom'}).erreur,'texte_refuse');
  assert.deepEqual(T.corpsSignalement(TID,'insulte'),{ok:true,corps:{tribu:TID,motif:'insulte'}});
  assert.equal(T.corpsSignalement(TID,'danger').ok,false);
  assert.deepEqual(T.versVoyage(T.lireTribu(tribu())),{fields:{name:'Portugal entre potes',start:'2027-04-10',end:'2027-04-17'},spotIds:['ericeira-ribeira-dilhas']});
});

test('erreurs du contrat : jamais de confirmation d existence (404), lien expiré ou révoqué',()=>{
  assert.equal(T.issue(404,{error:'introuvable'}).message,'Cette tribu n’est plus disponible.');
  assert.equal(T.issue(410,{error:'lien_expire'}).message,'Ce lien d’invitation a expiré. Demande-en un nouveau.');
  assert.equal(T.issue(410,{error:'lien_revoque'}).message,'Ce lien d’invitation n’est plus actif.');
  assert.equal(T.issue(409,{error:'tribu_complete'}).message,'Cette tribu est complète : 8 membres au plus.');
  assert.equal(T.issue(403,{error:'role_requis'}).message,'Seul le créateur de la tribu peut faire ça.');
});

test('vue : sections vides = invitations, jamais « 0 »',()=>{
  const v=T.vue(T.lireTribu(tribu({spots:[],sac:[],dispos:[],datesCommunes:[]})),{maintenant:jour('2027-04-01')});
  assert.equal(v.videSpots,'Ajoutez les spots qui vous tentent, puis votez.');
  assert.equal(v.videSac,'Le sac commun est vide. Ajoute ce que tu apportes.');
  assert.equal(v.videDispos,'Indique tes dates libres : les dates communes apparaîtront ici.');
  assert.equal(v.jx.libelle,'J-9');
  assert.equal(v.membres[0].libelle,'Créateur');
});

test('sac : retirer un objet seulement si on l a ajouté ou si on est le créateur (règle du serveur)',()=>{
  const t=T.lireTribu(tribu({sac:[{id:O1,cle:'gourde',quantite:1,ajoutePar:MT},{id:O2,cle:'creme',quantite:1,ajoutePar:ML}]}));
  assert.deepEqual(T.objetsSac(t).map(o=>o.peutRetirer),[true,false],'Tom (membre) : le sien seulement');
  assert.deepEqual(T.objetsSac({...t,role:'createur'}).map(o=>o.peutRetirer),[true,true]);
});

test('tribu fermée par la modération : liste (ids) et vue avec le message du contrat § C.6',()=>{
  const l=T.lireListe({ouvert:true,tribus:[],fermees:['t_'+'d'.repeat(16),'pas-un-id']});
  assert.deepEqual(l.fermees,['t_'+'d'.repeat(16)]);
  assert.deepEqual(T.vueListe(l).fermees,[{id:'t_'+'d'.repeat(16),message:'Cette tribu a été fermée par la modération.'}]);
  assert.deepEqual(T.vueFermee(),{etat:'fermee',message:'Cette tribu a été fermée par la modération.'});
  assert.equal(T.issue(410,{error:'tribu_fermee'}).message,'Cette tribu a été fermée par la modération.');
});
