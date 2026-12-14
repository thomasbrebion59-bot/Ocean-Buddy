'use strict';
// « Questions à ceux qui y étaient » : modèle pur (questions-model.js), d'après TRIBU-CONTRAT.md partie A.
const test=require('node:test');
const assert=require('node:assert/strict');
const Q=require('../questions-model.js');

/* Exemples de tests seulement (contrat § 0.4 : aucun faux contenu servi). */
const H1='0f1e2d3c4b5a69788796',H2='a1b2c3d4e5f6a7b8c9d0',H3='b'.repeat(20);
const QID='q_3c9e0a7d1f2b4c58',AID='a_7a1b2c3d4e5f6071',AID2='a_'+'c'.repeat(16),AID3='a_'+'d'.repeat(16);
const rep=(o={})=>({id:AID,texte:'Oui, de 9 h à 19 h. Le parking du bout est gratuit.',auteur:{h:H2,pseudo:'Lea_surf',yEtait:true,verifie:false},date:'2026-11-29',mercis:3,monMerci:false,mienne:false,...o});
const quest=(o={})=>({id:QID,texte:'Le parking est-il payant en juillet ?',auteur:{h:H1,pseudo:null},date:'2026-11-28',close:false,mienne:false,reponses:[rep()],...o});
const liste=(o={})=>({spot:'hossegor',ouvert:true,questions:[quest()],suite:null,...o});

test('fermé par défaut : serveur fermé, injoignable ou douteux = rien à afficher',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},{ouvert:1},[],'ouvert',{spot:'hossegor',ouvert:false,questions:[quest()]}])
    assert.deepEqual(Q.lireListe(d,'hossegor'),{ouvert:false});
  assert.deepEqual(Q.lireListe(liste({spot:'biarritz'}),'hossegor'),{ouvert:false},'réponse d un autre spot');
  assert.deepEqual(Q.lireEtat({}),{ouvert:false});
  assert.deepEqual(Q.lireMiennes(null),{ouvert:false});
  assert.equal(Q.vue(Q.lireListe(null)).etat,'ferme');
  assert.deepEqual(Object.keys(Q.vue(Q.lireListe(null))),['etat'],'fermé : aucune partie du service');
});

test('état du service : bornes du contrat, âge jamais sous 15 ans, relecture supposée active',()=>{
  const e=Q.lireEtat({ouvert:true,ageMin:12,questionMax:500,reponseMax:280,reponsesParQuestion:20});
  assert.equal(e.ageMin,15);assert.equal(e.questionMax,140);assert.equal(e.reponseMax,280);assert.equal(e.relecture,true);
  assert.equal(Q.lireEtat({ouvert:true,relecture:false}).relecture,false);
});

test('lecture champ par champ : rien d inventé, rien de plus que le contrat',()=>{
  const l=Q.lireListe(liste(),'hossegor');
  assert.equal(l.ouvert,true);assert.equal(l.questions.length,1);
  const q=l.questions[0];
  assert.deepEqual(Object.keys(q).sort(),['auteur','close','date','id','mienne','reponses','texte']);
  assert.deepEqual(q.auteur,{h:H1,pseudo:null,verifie:false});
  const r=q.reponses[0];
  assert.deepEqual(Object.keys(r).sort(),['auteur','date','id','mercis','mienne','monMerci','texte']);
  assert.deepEqual(r.auteur,{h:H2,pseudo:'Lea_surf',verifie:false,yEtait:true});
  /* Champs étrangers ignorés : aucun user_id, e-mail, date de retour ni lien vers le retour. */
  const x=Q.lireListe(liste({questions:[quest({user_id:'u1',reponses:[rep({retour:'r_'+'a'.repeat(16),dateRetour:'2026-08-01',auteur:{h:H2,pseudo:'Lea_surf',yEtait:true,email:'a@b.c'}})]})]}),'hossegor');
  const s=JSON.stringify(x);
  for(const k of ['user_id','retour','dateRetour','email'])assert.ok(!s.includes('"'+k+'"'),k);
  /* Contenus mal formés écartés. */
  assert.equal(Q.lireListe(liste({questions:[quest({id:'x'}),quest({id:'q_'+'e'.repeat(16),texte:'a'.repeat(141)}),quest({id:'q_'+'f'.repeat(16),auteur:{h:'zz'}})]})).questions.length,0);
  assert.equal(Q.lireListe(liste({questions:[quest({reponses:[rep({texte:'a'.repeat(281)})]})]})).questions[0].reponses.length,0);
  assert.equal(Q.lireListe(liste({questions:[quest(),quest()]})).questions.length,1,'pas de doublon');
});

test('réponses classées par « Merci », puis les plus récentes ; 20 au plus',()=>{
  const l=Q.lireListe(liste({questions:[quest({reponses:[rep({id:AID,mercis:1,date:'2026-12-01'}),rep({id:AID2,mercis:5,date:'2026-11-01'}),rep({id:AID3,mercis:1,date:'2026-12-05'})]})]}));
  assert.deepEqual(l.questions[0].reponses.map(r=>r.id),[AID2,AID3,AID]);
  const beaucoup=Array.from({length:25},(_,i)=>rep({id:'a_'+String(i).padStart(16,'0')}));
  assert.equal(Q.lireListe(liste({questions:[quest({reponses:beaucoup})]})).questions[0].reponses.length,20);
});

test('« Merci » appliqué : compteur du serveur, reclassement, copie',()=>{
  const l=Q.lireListe(liste({questions:[quest({reponses:[rep({id:AID,mercis:2}),rep({id:AID2,mercis:3})]})]}));
  const m=Q.appliquerMerci(l,AID,{ok:true,merci:true,mercis:4});
  assert.deepEqual(m.questions[0].reponses.map(r=>[r.id,r.mercis,r.monMerci]),[[AID,4,true],[AID2,3,false]]);
  assert.equal(l.questions[0].reponses[0].id,AID2,'la lecture d origine ne change pas');
  assert.equal(Q.appliquerMerci(l,AID,{ok:false}),l);
});

test('masquer cet auteur : ses questions et ses réponses disparaissent',()=>{
  const l=Q.lireListe(liste({questions:[quest(),quest({id:'q_'+'1'.repeat(16),auteur:{h:H3,pseudo:null}})]}));
  const v=Q.vue(l,{masques:[H2,H3]});
  assert.equal(v.questions.length,1);assert.equal(v.questions[0].reponses.length,0);
});

test('vue : jamais « 0 », invitation quand rien, « Y était » sans date',()=>{
  const vide=Q.vue(Q.lireListe(liste({questions:[]})));
  assert.equal(vide.etat,'vide');assert.equal(vide.invitation.bouton,'Poser une question');
  assert.ok(!JSON.stringify(vide).match(/\b0\b/));
  const v=Q.vue(Q.lireListe(liste()));
  assert.equal(v.etat,'plein');
  assert.equal(v.questions[0].auteurNom,'Un membre');
  assert.equal(v.questions[0].reponses[0].marque,'Y était');
  assert.equal(v.questions[0].reponses[0].auteurNom,'Lea_surf');
  const sans=Q.vue(Q.lireListe(liste({questions:[quest({reponses:[],close:true})]})));
  assert.equal(sans.questions[0].sansReponse,'Pas encore de réponse.');assert.equal(sans.questions[0].fermee,'Question close');
  assert.equal(Q.vue(Q.lireListe({ouvert:true,ferme:true,spot:'x'})).etat,'spot_ferme');
  const en=Q.vue(Q.lireListe(liste()),{lang:'en',traduire:s=>({'Y était':'Was there'})[s]});
  assert.equal(en.questions[0].reponses[0].marque,'Was there');
});

test('envois : corps exacts du contrat, texte contrôlé avant l envoi',()=>{
  assert.deepEqual(Q.corpsQuestion({id:QID,spot:'hossegor',texte:' Le parking est-il payant ? ',signe:true}),{ok:true,corps:{id:QID,spot:'hossegor',texte:'Le parking est-il payant ?',signe:true}});
  assert.equal(Q.corpsQuestion({id:QID,spot:'hossegor',texte:'a'.repeat(141)}).erreur,'texte_refuse');
  assert.equal(Q.corpsQuestion({id:'q_x',spot:'hossegor',texte:'Bonjour ?'}).erreur,'champ_invalide');
  assert.equal(Q.corpsQuestion({id:QID,spot:'../x',texte:'Bonjour ?'}).erreur,'spot_inconnu');
  assert.equal(Q.corpsQuestion({id:QID,spot:'hossegor',texte:'Bonjour ?',signe:true,aPseudo:false}).erreur,'pseudo_requis');
  assert.deepEqual(Q.corpsReponse({id:AID,question:QID,texte:'Oui, gratuit le matin.'}),{ok:true,corps:{id:AID,question:QID,texte:'Oui, gratuit le matin.',signe:false}});
  assert.equal(Q.corpsReponse({id:AID,question:QID,texte:'a'.repeat(281)}).erreur,'texte_refuse');
  assert.deepEqual(Q.corpsMerci(AID,true),{ok:true,corps:{reponse:AID,merci:true}});
  assert.deepEqual(Q.corpsSignalement(QID,'insulte','  trop  '),{ok:true,corps:{cible:QID,motif:'insulte',precision:'trop'}});
  assert.equal(Q.corpsSignalement(QID,'local').ok,false,'motifs des questions seulement');
  assert.deepEqual(Q.corpsClore(QID),{ok:true,corps:{id:QID}});
  assert.equal(Q.corpsRetirerReponse(QID).ok,false);
  assert.deepEqual(Q.lireEnvoi({id:QID,etat:'attente'},'q'),{id:QID,etat:'attente'});
  assert.equal(Q.lireEnvoi({id:QID,etat:'publie'},'q'),null);
});

test('erreurs du contrat : texte conseillé pour « pas_de_retour »',()=>{
  const e=Q.issue(403,{error:'pas_de_retour'});
  assert.equal(e.etat,'refuse');
  assert.equal(e.message,'Seuls ceux qui y sont allés peuvent répondre. Raconte ta session d’abord.');
  for(const c of ['propre_question','propre_reponse','question_ouverte','question_close','deja_repondu','reponses_completes'])
    assert.equal(Q.issue(c.startsWith('propre')?403:409,{error:c}).message,Q.MESSAGES[c]);
  assert.equal(Q.issue(404,{error:'introuvable'}).message,'Cette question n’est plus disponible.');
});

test('mes questions et réponses : état, motif, jamais l heure exacte',()=>{
  const m=Q.lireMiennes({ouvert:true,questions:[{id:QID,spot:'hossegor',texte:'Le parking ?',signe:false,etat:'refuse',motif:'delai',close:false,nReponses:2,nouvelles:1,creeLe:1795000000000}],
    reponses:[{id:AID,question:QID,spot:'hossegor',texte:'Oui.',signe:true,etat:'attente',motif:null,mercis:0,creeLe:'2026-12-01'}]});
  assert.equal(m.questions[0].creeLe,'2026-11-18');assert.equal(m.questions[0].nReponses,2);
  const e=Q.etatAffiche(m.questions[0]);
  assert.equal(e.libelle,'Refusée');assert.equal(e.detail,'Pas relue à temps. Tu peux la reposer.');
  assert.equal(Q.etatAffiche(m.reponses[0]).libelle,'En relecture');
});
